// All inset cameras share one eye. Reproject only the affected rectangle
// during decode, including the nearest radial 16-bit sample. No change to
// any source outside the local re-bake, nor to the number of shader slots.
const plates=[
  // The bottom 9.7% of the standee inset can see the removed Codd necks.
  // Reuse the new empty-basket RGB and depth samples from the same eye.
  {key:'detail-ramune',targets:['detail-figurines'],rect:[.143,.869,.168,.643],transition:.028},
  {key:'detail-tea',targets:['px','detail-mouse','detail-sub','detail-artbooks'],rect:[.249,.751,.153,.966]},
  // Projected union of all nine static barometer meshes is [.348,.717] x
  // [.250,.764]. Include the former base shadow and a feather outside it.
  {key:'detail-stormglass',targets:['detail-portable','detail-shoLeft'],rect:[.274,.799,.18,.87]},
  // A handful of the highest tips also reached two peripheral cameras.
  // Use the clean sub-CRT inset for both. These original files stay locked.
  {key:'detail-sub',targets:['detail-shoRight','detail-artbooks'],rect:[.622,.993,.176,.651],transition:.019}
]
const byFace=new Map()
for(const plate of plates)for(const face of plate.targets){
  if(!byFace.has(face))byFace.set(face,[])
  byFace.get(face).push(plate)
}
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cache=new WeakMap()
function build(meta,{key:plate,rect:[L,R,U,B],transition}){
  const src=meta.insets[plate]
  const images=new Map(),tables=new Map()
  function map(face,n,depth){
    const key=face+'/'+n+'/'+depth
    if(tables.has(key))return tables.get(key)
    const f=meta.faces[face]||meta.insets[face],sz=depth?meta.detailDepthSize:meta.detailSize
    const half=f.half??1
    // Compute a tight destination rectangle by projecting all four corners.
    let x0=n,y0=n,x1=0,y1=0
    for(const x of [L,R])for(const y of [U,B]){
      const d=src.forward.map((c,j)=>c+src.half*((2*x-1)*src.right[j]+(1-2*y)*src.up[j]))
      const a=dot(d,f.forward)*half
      const u=(1+dot(d,f.right)/a)*n*.5,v=(1-dot(d,f.up)/a)*n*.5
      x0=Math.min(x0,Math.floor(u));x1=Math.max(x1,Math.ceil(u))
      y0=Math.min(y0,Math.floor(v));y1=Math.max(y1,Math.ceil(v))
    }
    const sx=Math.floor(L*sz)-1,sy=Math.floor(U*sz)-1,sw=Math.ceil(R*sz)-sx+1,sh=Math.ceil(B*sz)-sy+1
    const a=new Uint32Array(Math.max(0,x1-x0)*Math.max(0,y1-y0)*3)
    const ray=[0,0,0]
    let ix=0
    for(let y=Math.max(0,y0);y<Math.min(n,y1);y++)for(let x=Math.max(0,x0);x<Math.min(n,x1);x++){
      for(let j=0;j<3;j++)ray[j]=f.forward[j]+half*((2*(x+.5)/n-1)*f.right[j]+(1-2*(y+.5)/n)*f.up[j])
      const z=dot(ray,src.forward)*src.half
      const u=.5+.5*dot(ray,src.right)/z,v=.5-.5*dot(ray,src.up)/z
      if(u<L||u>=R||v<U||v>=B)continue
      const fade=smooth(Math.min((u-L)/(transition??.043),(R-u)/(transition??.043),(v-U)/(transition??.044),(B-v)/(transition??.054)))
      if(depth&&fade<.5)continue
      a[ix++]=(y*n+x)*(depth?2:4)
      a[ix++]=depth?2*(Math.floor(v*sz)*sz+Math.floor(u*sz)):
        4*((Math.floor(v*sz)-sy)*sw+Math.floor(u*sz)-sx)
      a[ix++]=Math.round(fade*255)
    }
    const out={list:a.subarray(0,ix),sx,sy,sw,sh}
    tables.set(key,out)
    return out
  }
  async function patch(face,n,k,bytes,fetchPlate){
    const depth=k===null,{list,sx,sy,sw,sh}=map(face,n,depth)
    if(!images.has(k))images.set(k,(async()=>{
      const image=await fetchPlate(plate)
      if(depth)return image
      try{
        const c=document.createElement('canvas')
        c.width=sw;c.height=sh
        const g=c.getContext('2d',{willReadFrequently:true})
        g.drawImage(image,-sx,-sy)
        const data=g.getImageData(0,0,sw,sh).data
        c.width=c.height=1
        return data
      }finally{image.close()}
    })())
    const clean=await images.get(k).catch(err=>{images.delete(k);throw err})
    for(let j=0;j<list.length;j+=3){
      const dest=list[j],source=list[j+1]
      if(depth){bytes[dest]=clean[source];bytes[dest+1]=clean[source+1];continue}
      const amount=list[j+2]/255
      for(let c=0;c<3;c++)bytes[dest+c]=Math.round(bytes[dest+c]*(1-amount)+clean[source+c]*amount)
    }
  }
  return patch
}
export async function fillSeam(meta,face,n,k,bytes,load){
  if(n<1024&&!meta.insets?.[face])return
  const targets=byFace.get(face)
  if(!targets)return
  if(!cache.has(meta))cache.set(meta,new Map())
  const patches=cache.get(meta)
  for(const plate of targets){
    if(!meta.insets?.[plate.key]||(!meta.teaGlass&&plate.key==='detail-tea'))continue
    if(!patches.has(plate))patches.set(plate,build(meta,plate))
    await patches.get(plate)(face,n,k,bytes,load)
  }
}
