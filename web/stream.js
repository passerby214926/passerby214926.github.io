import {fetchWithRetry,pause} from './network.js'
import {fillSeam} from './desk-underlay.js?v=8.7b17'
import * as T from './vendor/three.module.min.js'

// Blender face order is the same on the GPU, in the picking code and on disk.
// The 256 tier is CPU-readable too: the metal/glass probe samples this once.
export const faces=['nz','px','nx','py','ny','pz']
const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
// Retain depth cache keys across the two high-resolution WebP tiers.
const changed=/^(?:nz|detail-tea|detail-sub)(?:-|\.)/
const weather=/^(?:detail-stormglass|detail-scope)(?:-|\.)/
const soda=/^(?:nx|detail-ramune|detail-floorboxes)(?:-|\.)/
const texturePath=(meta,n,file)=>'data/'+n+'/'+file+'?bake='+encodeURIComponent(meta.bakeId)+(changed.test(file)?'-7b14':weather.test(file)?'-7b11':'')+(n>=1024&&file.endsWith('.webp')?'-7b16':'')+(soda.test(file)?'-7b17':'')
const ease=x=>x*x*(3-2*x)
const clamp=x=>Math.min(1,Math.max(0,x))
const file=(meta,n,key,decode)=>fetchWithRetry(texturePath(meta,n,key),
  {cache:meta.bakeId?'force-cache':'default',priority:'low'},decode)
async function radial(meta,n,depth,face){
  const u=await file(meta,n,face+'.r16',async r=>{
    const bytes=new Uint8Array(await r.arrayBuffer())
    if(bytes.length!==depth*depth*2)throw Error('深度图尺寸不匹配 '+face)
    return bytes
  })
  if(n>=1024)await fillSeam(meta,face,depth,null,u,plate=>radial(meta,meta.detailSize,meta.detailDepthSize,plate))
  return u
}
async function bitmap(blob,n,face,k){
  const img=await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'})
  if(img.width===n&&img.height===n)return img
  img.close();throw Error('光照层尺寸不匹配 '+face+' / '+k)
}
const layer=(meta,n,face,k)=>file(meta,n,face+'-'+k+'.'+meta.ext,async r=>bitmap(await r.blob(),n,face,k))
function unpack(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if(v.getUint32(0)!==0x4e535031||v.getUint32(4,true)!==42||v.getUint32(8,true)!==180||
     v.getUint32(176,true)!==bytes.length)throw Error('首屏包索引无效')
  return Array.from({length:42},(_,i)=>{
    const a=v.getUint32(8+4*i,true),b=v.getUint32(12+4*i,true)
    if(a>=b||b>bytes.length||(!(i%7)&&b-a!==131072))throw Error('首屏包长度无效')
    return bytes.subarray(a,b)
  })
}
async function parallel(items,count,apply){
  let next=0,failed
  const worker=async()=>{
    try{
      while(!failed&&next<items.length)await apply(items[next++])
    }catch(err){failed=err}
  }
  await Promise.all(Array.from({length:count},worker))
  if(failed)throw failed
}
function array(n,count,data,depth=false){
  const t=new T.DataArrayTexture(data,n,n,count)
  if(depth)t.format=T.RGFormat
  t.minFilter=t.magFilter=depth?T.NearestFilter:T.LinearFilter
  t.generateMipmaps=false
  // Late tiers use immutable WebGL2 storage with no full-size JS mirror.
  // Each decoded image is uploaded into a single array slice below.
  if(!data)t.source.dataReady=false
  t.needsUpdate=true
  return t
}

// Parallax needs a continuous displacement field; occlusion and picking need
// sharp first hits. A transparent shoji sometimes samples the distant sea
// instead of its paper. A nearer-of-four seed plus a compact separable tent
// prevents large jumps between those two depths as the mouse moves.
// Never modify the original little-endian depth or soften the GL depth test.
function motionField(depth,far){
  const z=depth.image.width, n=z>>1, count=n*n
  const src=depth.image.data,buf=new Uint8Array(count*12)
  const q=new Float32Array(count),tmp=new Float32Array(count)
  const radius=Math.max(1,Math.round(n/170)),w=1/(2*radius+1)
  function hit(i){return src[i]|(src[i+1]<<8)}
  function blur(a,b,stride,axis){
    for(let j=0;j<n;j++){
      const k=j*axis
      let value=radius*a[k]
      for(let d=0;d<=radius;d++)value+=a[k+d*stride]
      for(let x=0;x<n;x++){
        b[k+x*stride]=value*w
        value+=a[k+Math.min(n-1,x+radius+1)*stride]-a[k+Math.max(0,x-radius)*stride]
      }
    }
  }
  for(let face=0;face<6;face++){
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=2*(face*z*z+2*y*z+x*2),j=i+2*z
      const r=Math.min(hit(i),hit(i+2),hit(j),hit(j+2))
      q[y*n+x]=65535/(far*Math.max(1,r))
    }
    for(let run=0;run<2;run++){
      blur(q,tmp,1,n)
      blur(tmp,q,n,1)
    }
    for(let i=0;i<count;i++){
      const t=Math.round(Math.min(65535,65535/(far*Math.max(1/far,q[i]))))
      const k=2*(face*count+i)
      buf[k]=t&255;buf[k+1]=t>>8
    }
  }
  const map=array(n,6,buf,true)
  map.minFilter=map.magFilter=T.LinearFilter
  return map
}

export async function firstFrame(meta,progress,mobile){
  const n=meta.sizes[0],pixels=n*n,light=new Uint8Array(pixels*144),depth=new Uint8Array(pixels*12)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),tasks=[]
  let packed
  try{
    const bytes=await window.openingRead
    if(bytes)packed=unpack(bytes)
    else if(document.getElementById('openingPack')){
      const url=document.getElementById('openingPack').href
      packed=await fetchWithRetry(url,{cache:'reload'},async r=>unpack(new Uint8Array(await r.arrayBuffer())))
    }
  }catch{/* Mixed CDN versions can fall back to the original loose files. */}
  delete window.openingRead
  let decoded=0
  faces.forEach((face,f)=>{
    tasks.push(async()=>depth.set(packed?packed[f*7]:await radial(meta,n,n,face),f*pixels*2))
    meta.layers.forEach((group,i)=>tasks.push(async()=>{
      const loose=()=>layer(meta,n,face,group)
      const img=packed?await bitmap(new Blob([packed[f*7+i+1]],{type:'image/webp'}),n,face,group).catch(loose):await loose()
      try{
        ctx.drawImage(img,0,0)
        light.set(ctx.getImageData(0,0,n,n).data,(f*6+i)*pixels*4)
      }finally{img.close()}
    }))
  })
  await parallel(tasks,mobile?6:12,async f=>{await f();if(!packed)progress(18*++decoded/42)})
  canvas.width=canvas.height=1
  return {light:array(n,36,light),depth:array(n,6,depth,true)}
}

// Projected texture cache, separate from the primary panorama. A probe page
// is only visible after all six exposures and its own depth have been copied.
export function createStream({renderer,view,meta,camera,uniforms:u,opening,mobile,still,wake,notify}){
  const requested=Number(new URLSearchParams(location.search).get('max'))
  const max=requested>0?requested:(mobile?1024:2048)
  const tiers=meta.sizes.filter(n=>n<=max&&n>meta.sizes[0]&&(mobile||n!==640||max<1024))
  const limit=tiers.at(-1)||meta.sizes[0]
  const detailSize=meta.detailSize||(meta.sizes.includes(512)?512:0)
  const depthSize=meta.depthSize||limit,detailDepth=meta.detailDepthSize||detailSize
  const enabled=detailSize>0&&limit>=detailSize
  const slots=mobile?3:8
  const clips=Object.entries(meta.insets||{}).map(([key,fr],index)=>{
    const {half,up,right,forward}=fr
    return {key,index,half,score:0,slot:-1,fade:0,
      direction:new T.Vector3(...forward),radius:Math.sin(Math.atan(Math.SQRT2*half)+.036),
      basis:new T.Matrix3().set(...right.map(x=>x/half),...up.map(x=>-x/half),...forward)}
  })
  const readySlot=Array(slots).fill(null)
  const vec=new T.Vector3(),target=new T.Vector3()
  // A reusable CPU-backed surface keeps ANGLE from copying an accelerated
  // ImageBitmap back out of the current WebGL viewport on every new slice.
  const canvas=document.createElement('canvas')
  const pixels=canvas.getContext('2d',{willReadFrequently:true})
  const src=new T.DataTexture(null,1,1),bytes=new T.DataTexture(null,detailDepth,detailDepth,T.RGFormat)
  const label=(id,name)=>{const value=String(name);if(view.dataset[id]!==value)view.dataset[id]=value}
  const visible=[],order=[],failed=new Map()
  let generation=0,switching=true,upgrading=false,fadeStart=0
  let subject='',stableAt=0,busy=null,slotLight=null,slotDepth=null,sequence=0
  let former=null
  const firstMotion=motionField(opening.depth,meta.depthFar)
  Object.assign(u,{
    motionDepth:{value:firstMotion},
    lightMaps:{value:opening.light},extraLightMaps:{value:opening.light},
    depthMaps:{value:opening.depth},previousMaps:{value:opening.light},
    previewFace:{value:-1},previewSlice:{value:0},previewMix:{value:0},splitAtlas:{value:false},tierMix:{value:1},
    detailLightMaps:{value:opening.light},detailDepthMaps:{value:opening.depth},
    insetCount:{value:0},insetViews:{value:Array.from({length:slots},()=>new T.Matrix3())},
    insetLayer:{value:new Float32Array(slots)},insetMix:{value:new Float32Array(slots)}
  })
  function setTier(n){
    label('resolution',n)
    label('depthResolution',u.depthMaps.value.image.width)
    label('targetResolution',limit)
  }
  function makePage(n,layers,z=false){
    const texture=array(n,layers,null,z)
    renderer.initTexture(texture)
    return texture
  }
  async function place(bitmap,page,slice,face,k){
    const n=bitmap.width
    if(canvas.width!==n){canvas.width=canvas.height=n;src.image.width=src.image.height=n}
    pixels.drawImage(bitmap,0,0)
    const rgba=new Uint8Array(pixels.getImageData(0,0,n,n).data.buffer)
    if(n>=1024)await fillSeam(meta,face,n,k,rgba,plate=>layer(meta,meta.detailSize,plate,k))
    src.image.data=rgba
    try{renderer.copyTextureToTexture(src,page,null,target.set(0,0,slice))}
    finally{src.image.data=null}
  }
  // Decode only a few independent layers at once, not a 576 MiB CPU mirror
  // for a set of 36 full-resolution RGBA layers.
  async function mainTier(n,token,onLayer){
    const split=n>1024
    const currentDepth=u.depthMaps.value
    const z=Math.min(n,depthSize)
    const data=z===currentDepth.image.width?null:new Uint8Array(z*z*12)
    const head=makePage(n,split?18:36)
    const tail=split?makePage(n,18):head
    const tasks=[]
    const stale=()=>token!==generation
    let gate=Promise.resolve(),slices=0
    const direction=camera.getWorldDirection(new T.Vector3())
    const order=faces.map((face,f)=>({face,f,score:direction.dot(new T.Vector3(...meta.faces[face].forward))}))
      .sort((a,b)=>b.score-a.score)
    const first=order[0].f
    let count=0
    for(const {f,face} of order){
      if(data)tasks.push(async()=>data.set(await radial(meta,n,z,face),f*z*z*2))
      for(const [i,k] of meta.layers.entries())tasks.push(async()=>{
        const img=await layer(meta,n,face,k)
        try{
          // Limit decoded memory and avoid blocking a whole camera turn
          // with many copies submitted in a single animation frame.
          const idx=slices++
          if(idx%(n>1024?1:n>640?2:4)===0)gate=gate.then(frame)
          await gate
          if(stale())return
          const slot=f*6+i
          if(split&&slot>=18)await place(img,tail,slot-18,face,k)
          else await place(img,head,slot,face,k)
          if(f===first&&++count===6&&!stale()){
            // Only expose complete sets. The other five faces keep their old atlas.
            u.extraLightMaps.value=split&&first>=3?tail:head
            u.previewSlice.value=split?first%3:first
            u.previewFace.value=first
            label('frontResolution',n);label('frontFace',face)
            wake()
          }
        }finally{img.close()}
      })
    }
    let attached=false
    try{
      await parallel(tasks,mobile?6:12,async task=>{
        while(!stale()){
          try{await task();onLayer?.(tasks.length);return}
          catch(err){
            if(stale())return
            label('streamError',err.message)
            // Preserve uploaded siblings. Retry just the missing slice.
            await pause(15000)
          }
        }
      })
      label('streamError','')
      if(stale())return
      const depth=data?array(z,6,data,true):currentDepth
      if(data){
        renderer.initTexture(depth)
        const map=motionField(depth,meta.depthFar)
        renderer.initTexture(map)
        if(u.motionDepth.value!==firstMotion)u.motionDepth.value.dispose()
        u.motionDepth.value=map
      }
      if(depth!==currentDepth&&currentDepth!==opening.depth)currentDepth.dispose()
      // Only the last tier uses a split page. Its predecessor always has
      // 36 slices, allowing a single previous sampler in the crossfade.
      u.previewSlice.value=first;u.previewFace.value=-1;u.previewMix.value=0
      former=u.lightMaps.value
      u.previousMaps.value=former
      u.lightMaps.value=head;u.extraLightMaps.value=tail;u.depthMaps.value=depth
      u.splitAtlas.value=split
      attached=true
      u.tierMix.value=still?1:0
      fadeStart=performance.now()
      wake()
      do{
        const now=await frame()
        if(stale())return
        u.tierMix.value=still?1:ease(clamp((now-fadeStart)/175))
      }while(u.tierMix.value<1)
      u.previewSlice.value=-1
      u.previousMaps.value=opening.light
      if(former!==opening.light)former.dispose()
      former=null
      setTier(n)
    }finally{
      if(!attached){head.dispose();if(split)tail.dispose()}
    }
  }
  async function start(onLayer,beforeFull){
    const token=++generation
    setTier(meta.sizes[0])
    label('detailResolution',0);label('detailDepthResolution',0)
    label('loadedDetails','');label('activeDetails','')
    label('detailPending',enabled?1:0)
    label('streamError','')
    switching=true
    await frame()
    try{
      for(const n of tiers){
        if(token!==generation)return
        if(n>1024)await beforeFull?.()
        await mainTier(n,token,n<=1024?onLayer:null)
      }
    }catch(e){
      if(token===generation){
        label('streamError',e.message)
        notify('已保留当前画质，可刷新重试高清层')
      }
    }finally{
      if(token===generation){canvas.width=canvas.height=1;switching=false;wake()}
    }
  }
  function disposeDetails(){
    slotLight?.dispose();slotDepth?.dispose()
    slotLight=slotDepth=null
    readySlot.fill(null)
    u.insetCount.value=0
    u.detailLightMaps.value=opening.light
    u.detailDepthMaps.value=opening.depth
    for(const p of clips){p.slot=-1;p.fade=0}
    subject='';busy=null;failed.clear()
  }
  function contextLost(){
    generation++
    u.previewFace.value=-1;u.previewMix.value=0;u.previewSlice.value=-1
    switching=true
    const dispose=new Set([former,u.lightMaps.value,u.extraLightMaps.value,u.depthMaps.value])
    for(const texture of dispose)if(texture&&texture!==opening.light&&texture!==opening.depth)texture.dispose()
    former=null
    disposeDetails()
    u.lightMaps.value=u.extraLightMaps.value=u.previousMaps.value=opening.light
    u.depthMaps.value=opening.depth;u.splitAtlas.value=false;u.tierMix.value=1
    if(u.motionDepth.value!==firstMotion)u.motionDepth.value.dispose()
    u.motionDepth.value=firstMotion
    opening.light.needsUpdate=opening.depth.needsUpdate=firstMotion.needsUpdate=true
  }
  view.addEventListener('webglcontextlost',contextLost)
  view.addEventListener('webglcontextrestored',start)
  async function install(clip,slot,token){
    busy=clip
    const stale=()=>generation!==token
    try{
      if(!slotLight){
        slotLight=makePage(detailSize,6*slots)
        slotDepth=makePage(detailDepth,slots,true)
        u.detailLightMaps.value=slotLight;u.detailDepthMaps.value=slotDepth
      }
      const displaced=readySlot[slot]
      if(displaced)displaced.slot=-1
      readySlot[slot]=null
      const tasks=[async()=>{
        const d=await radial(meta,detailSize,detailDepth,clip.key)
        if(stale())return
        bytes.image.data=d
        try{renderer.copyTextureToTexture(bytes,slotDepth,null,target.set(0,0,slot))}
        finally{bytes.image.data=null}
      }]
      let gate=frame(),copied=0
      meta.layers.forEach((k,i)=>tasks.push(async()=>{
        const img=await layer(meta,detailSize,clip.key,k)
        try{
          if((++copied)%3===0)gate=gate.then(frame)
          await gate
          if(!stale())await place(img,slotLight,slot*6+i,clip.key,k)
        }finally{img.close()}
      }))
      await parallel(tasks,mobile?6:7,f=>{if(!stale())return f()})
      if(stale())return
      clip.slot=slot;clip.fade=0;clip.last=++sequence
      if(!failed.size)label("streamError","")
      readySlot[slot]=clip
      label('detailResolution',detailSize);label('detailDepthResolution',detailDepth)
    }catch(e){
      if(!stale()){failed.set(clip,performance.now()+15000);label('streamError',e.message)}
    }finally{
      if(!stale()){busy=null;wake()}
    }
  }
  // Score by angular proximity and viewport coverage. Hysteresis avoids
  // cycling two similarly ranked edge probes on millimetres of parallax.
  function update(now,elapsed,moving){
    if(u.previewFace.value>=0)u.previewMix.value=still?1:Math.min(1,u.previewMix.value+elapsed/175)
    if(!enabled||switching)return
    const lx=u.lens.value.x,ly=u.lens.value.y
    const sx=Math.hypot(1,lx),sy=Math.hypot(1,ly)
    visible.length=0;order.length=0
    for(const p of clips){
      const d=vec.copy(p.direction).transformDirection(camera.matrixWorldInverse)
      if(d.z>p.radius || Math.abs(d.x)+d.z*lx>p.radius*sx ||
          Math.abs(d.y)+d.z*ly>p.radius*sy){p.fade=0;continue}
      visible.push(p)
      if(failed.get(p)>now)continue
      failed.delete(p)
      const dx=Math.max(0,Math.abs(d.x)+d.z*lx)
      const dy=Math.max(0,Math.abs(d.y)+d.z*ly)
      const edge=Math.hypot(dx,dy)/p.radius
      p.score=d.z+.35*edge-(p.slot>=0?.027:0)
      order.push(p)
    }
    order.sort((a,b)=>a.score-b.score)
    if(order.length>slots)order.length=slots
    const ids=order.map(p=>p.index).sort((a,b)=>a-b).join('/')
    if(ids!==subject||moving){subject=ids;stableAt=now}
    let count=0,pending=0
    upgrading=false
    for(const p of visible){
      if(p.slot===-1)continue
      const wanted=order.includes(p)
      if(wanted)p.last=++sequence
      const a=still?1:Math.min(.6,elapsed/175)
      p.fade=clamp(p.fade+(wanted?a:-a))
      if(!p.fade)continue
      if(p.fade<1){upgrading=true;pending++}
      u.insetViews.value[count]=p.basis
      u.insetLayer.value[count]=p.slot
      u.insetMix.value[count++]=ease(p.fade)
    }
    u.insetCount.value=count
    const missing=order.filter(p=>p.slot<0)
    if(!moving&&now-stableAt>=75&&!busy&&missing.length){
      let slot=readySlot.indexOf(null)
      if(slot<0){
        let oldest=Infinity
        readySlot.forEach((p,i)=>{
          if(!p.fade&&!order.includes(p)&&p.last<oldest){oldest=p.last;slot=i}
        })
      }
      if(slot>=0)install(missing[0],slot,generation)
    }
    label('loadedDetails',readySlot.filter(Boolean).map(p=>p.key).join(','))
    label('activeDetails',visible.filter(p=>p.slot>=0&&p.fade).map(p=>p.key).join(','))
    label('detailPending',missing.length+pending+(busy&&!missing.includes(busy)?1:0))
  }
  return {slots,clips,start,update,get loading(){return switching||upgrading||!!busy}}
}
