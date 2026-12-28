import {loadPrint} from '../network.js'
import {gauge,discY} from './desk-stack.js?v=8.7b10'
// One immutable GLB mould, independent printed surfaces and 120 mm discs.
// Source files are portrait, +X is right, -Z is the jacket's top in print.
const field={
  base:[.025,.021,.02],sunset:[.992,.574,.29],lamp:[.356,.211,.127],
  crt:[.068,.128,.151],night:[.074,.127,.32],gal:[.161,.092,.04]
}
export function lightOptical(ctx,root){
  root.userData.groupId='optical'
  ctx.applyRoomLighting(root,field)
}
function mapFace(mesh,w,h){
  const g=mesh.geometry,p=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/w,.5+p.getZ(i)/h)
  uv.needsUpdate=true
}
function sheet(T,parent,name,material,tl,right,down){
  const g=new T.BufferGeometry(),a=new T.Vector3(...tl),b=new T.Vector3(...right),c=new T.Vector3(...down)
  g.setFromPoints([a,a.clone().add(b),a.clone().add(b).add(c),a.clone().add(c)])
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2))
  g.setIndex([0,3,2,2,1,0])
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.name=name
  parent.add(mesh)
  return mesh
}
// Thin folded ends above and below the actual +Z opening. The short end
// deliberately has no continuous face across the path of the exiting disc.
function headband(T,row,cover){
  const c=document.createElement('canvas'),p=c.getContext('2d')
  c.width=1536;c.height=40
  p.drawImage(cover.image,0,0,32,32)
  const data=p.getImageData(0,0,32,32).data
  let rgb=[0,0,0]
  for(let j=0;j<data.length;j+=4)for(let k=0;k<3;k++)rgb[k]+=data[j+k]
  p.fillStyle='rgb('+rgb.map(x=>Math.floor(x/1024*.44)).join(',')+')'
  p.fillRect(0,0,c.width,40)
  p.fillStyle='#fff6e1'
  p.font='bold 30px "Microsoft YaHei",sans-serif'
  p.fillText(row.original||row.title,30,30,1100)
  p.font='23px Georgia';p.textAlign='right'
  p.fillText(row.developer+'    /    DVD-ROM',1506,29,334)
  const tex=new T.CanvasTexture(c)
  tex.colorSpace=T.SRGBColorSpace;tex.flipY=false;tex.anisotropy=8
  return tex
}

export async function deskEditions(ctx,template,rows,catalogue){
  const T=ctx.THREE,maps=new Map()
  function load(path){
    if(!maps.has(path))maps.set(path,loadPrint(T,new URL(path,catalogue),'low').then(map=>{
      map.colorSpace=T.SRGBColorSpace;map.flipY=false
      map.anisotropy=Math.min(12,ctx.renderer.capabilities.getMaxAnisotropy())
      return map
    }))
    return maps.get(path)
  }
  const editions=await Promise.all(rows.map(async(row,index)=>{
    const [cover,back,spine,label]=await Promise.all([row.cover,row.back,row.spine,row.label].map(load))
    const root=template.clone(true),disc=new T.Group()
    root.name='Desktop edition / '+row.id
    disc.name='Disc / '+row.id
    const jacket=root.getObjectByName('gameBox')
    // glTF clones share materials by default. No atlas or UV written for
    // one release may change another copy of the mould.
    let front,stock
    root.traverse(o=>{
      if(!o.isMesh)return
      o.material=o.material.clone()
    })
    jacket.traverse(o=>{
      if(!o.isMesh)return
      if(o.material.name==='Jacket / printed')front=o
      if(o.material.name==='Graphite')stock=o
    })
    const ink=(map,roughness=.65)=>{
      const m=new T.MeshStandardMaterial({color:0xfffcf7,map,roughness,metalness:.014})
      return m
    }
    front.geometry=front.geometry.clone()
    mapFace(front,.144,.189)
    front.material.map=cover;front.material.color.setRGB(1,1,1)
    front.material.roughness=.64;front.material.metalness=.018
    stock.material.color.setHex(0x3f3530)
    const rear=sheet(T,jacket,'Back print',ink(back),[.0715,-.000035,-.094],[-.143,0,0],[0,0,.188])
    const edge=sheet(T,jacket,'Printed spine',ink(spine),[-.07357,.0011,-.095],[0,.0168,0],[0,0,.190])
    const band=ink(headband(T,row,cover),.57)
    sheet(T,jacket,'End flap · upper',band,[-.072,.01795,.096025],[.144,0,0],[0,-.0037,0])
    sheet(T,jacket,'End flap · lower',band,[-.072,.00491,.096025],[.144,0,0],[0,-.0037,0])
    // Do not move the jaws of the shell: the stock slot is 5.5 mm high before fitting.
    for(const name of ['printedDisc','diffractive','polycarbonate']){
      const node=root.getObjectByName(name)
      node.position.set(0,0,0);node.quaternion.identity();disc.add(node)
      node.traverse(o=>{
        if(!o.isMesh)return
        const m=o.material
        if(name==='printedDisc'){
          o.geometry=o.geometry.clone()
          mapFace(o,.12,row.labelHeight||.12)
          m.map=label;m.color.setRGB(1,1,1);m.roughness=.42;m.metalness=.075
        }else if(name==='diffractive'){
          m.userData.surface='diffraction';m.roughness=.235;m.metalness=.71
        }else{
          m.userData.surface='glass';m.transparent=true;m.depthWrite=false
          m.roughness=.11;m.metalness=0
        }
      })
    }
    jacket.scale.y*=gauge
    root.add(disc);disc.position.y=discY
    lightOptical(ctx,root)
    // The actual pressed rim surrounds an unprinted translucent hub.
    for(const k of ['printedDisc','diffractive'])disc.getObjectByName(k).traverse(o=>{
      if(!o.isMesh)return
      const m=o.material,shader=m.onBeforeCompile,tag=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>tag+'/clear-bore'
      m.onBeforeCompile=(s,r)=>{
        shader.call(m,s,r)
        s.fragmentShader=s.fragmentShader.replace('#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(dot(localInk.xz,localInk.xz)<.00015006)discard;')
      }
    })
    const inks=[front.material,rear.material,edge.material,band,stock.material]
    const key='desk'+row.id[0].toUpperCase()+row.id.slice(1)
    let warmth=0
    return {index,key,row,root,disc,jacket,hover:false,
      glow(dt,held){
        const target=this.hover&&!held?1:0
        if(warmth===target)return
        warmth+=(target-warmth)*(1-Math.exp(-dt*22))
        if(Math.abs(warmth-target)<.002)warmth=target
        for(const m of inks)m.emissive.setRGB(.094*warmth,.048*warmth,.017*warmth)
        ctx.wake()
      },
      shelve(){
        if(disc.parent!==root)root.add(disc)
        disc.position.set(0,discY,0);disc.rotation.set(0,0,0)
        root.updateWorldMatrix(true,true)
      }}
  }))
  // Dispose the template together with its instances. Detached discs and
  // print stock share the glTF's microtexture maps.
  return {editions,dispose(){
    const all=new T.Group()
    all.add(template)
    for(const {root,disc} of editions)all.add(root,disc)
    ctx.disposeModel(all)
    maps.clear()
  }}
}
