import {fetchWithRetry} from '../network.js'
import {createCollectible,collectiblePrograms} from './collectible-mesh.js?v=8.7b9'
import {badgePoses} from './badge-rack.js?v=8.7b9'
import {createDisplayRecess} from './display-recess.js?v=8.7b2'
import {displayInk} from './display-ink.js?v=8.7b2'

const labels={stands:'亚克力立牌',badges:'徽章',charms:'亚克力挂件'}
const base=new URL('../',import.meta.url)

// Shelf ink only needs about 150 pixels per foil face at the rack view.
// Keep the full-resolution copy for the hand. Use the shared inspect cache
// for that copy, so mobile retains no more than three close-up textures.
function mountBadge(ctx,pose,root){
  const T=ctx.THREE
  const face=new T.Texture()
  face.colorSpace=T.SRGBColorSpace
  face.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy())
  const model=createCollectible(ctx,pose,face)
  model.root.visible=model.cradle.visible=false
  root.add(model.root)
  let dead=false,held=false,loaded=false
  function print(){
    if(loaded||dead)return
    loaded=true
    new T.ImageLoader().load(new URL(pose.file,base).href,img=>{
      if(dead)return
      const sheet=document.createElement('canvas')
      sheet.width=sheet.height=320
      const g=sheet.getContext('2d')
      g.imageSmoothingQuality='high'
      // The shelf's own depth of field is slightly softer than the handheld
      // inspection pass. Blur only the small contact sheet, never the source.
      g.filter='blur(.78px)'
      g.drawImage(img,0,0,sheet.width,sheet.height)
      face.image=sheet
      face.needsUpdate=true
      model.root.visible=model.cradle.visible=true
      ctx.wake()
    },undefined,()=>{if(!dead)ctx.notify(pose.character+' 的徽章图片暂时无法读取')})
  }
  return {
    model,print,
    high(on){
      if(on===held)return
      held=on
      if(on)print()
      model.setInk(on?displayInk(pose.file,ctx.renderer,true):face)
    },
    dispose(){dead=true;model.dispose();face.dispose()}
  }
}

export function install(room){
  const entries=new Map(),off=[],seats=[]
  let ctx,inspect,recess,current,dead=false,loaded=false
  function open(id){
    if(!entries.has(id)||dead)return false
    if(current===id)return true
    return current?inspect.replace(id):inspect.open(id)
  }
  function step(n){
    const row=entries.get(current)
    if(!row)return false
    const group=[...entries.values()].filter(p=>p.kind===row.kind)
    return inspect.cycle(group[(group.indexOf(row)+group.length+n)%group.length].hotspot)
  }
  function register(pose){
    const T=ctx.THREE,id=pose.hotspot,kind=pose.kind
    const stand=kind==='stands',badge=kind==='badges'
    const source=pose.title||room.meta.display.find(x=>x.profile===(badge?'sakura':'lime'))?.title
    const title=pose.character||pose.name
    const root=new T.Group()
    const x=new T.Vector3().fromArray(pose.right).normalize()
    const y=new T.Vector3().fromArray(pose.up).normalize()
    const z=x.clone().cross(y).normalize()
    const home=new T.Matrix4().makeBasis(x,y,z).setPosition(...pose.center)
    root.name='In hand · '+id
    root.applyMatrix4(home)
    ctx.scene.add(root)
    entries.set(id,pose)
    const seat=pose.socket&&mountBadge(ctx,pose,root)
    let model=seat?.model
    const choose=()=>open(id)
    const hook={label:labels[kind]+' · '+title+'　取出',onClick:choose}
    off.push(ctx.registerHotspot(id,hook))
    if(seat){
      seats.push(seat)
      // Raycast the rolled shoulder too. In the rack this is immediately
      // behind the portrait and has the full outside diameter.
      off.push(ctx.registerPick(id,model.root.getObjectByName('Spun tin back and rolled lip'),hook))
    }
    off.push(inspect.register(id,{
      root,pick:false,label:title,subheading:[labels[kind],source].filter(Boolean).join('　/　'),
      homeMatrix:home.toArray(),size:stand?pose.height+.013:badge?pose.height+.007:.159,
      fitRatio:stand?Math.max(.54,pose.width/pose.height):badge?1:.68,
      fitHeight:stand?.67:badge?.58:.55,tilt:stand?[.08,-.09]:badge?[-.07,.22]:[.033,-.24],
      exit:seat?[pose.socket.rear?.255:.17,.003,0]:[stand?.245:.19,stand?.026:.018,0],
      clearAt:seat ? .34 : undefined,
      onOpen(){
        if(seat)seat.high(true)
        else{
          const texture=displayInk(pose.file,ctx.renderer,true)
          model=createCollectible(ctx,pose,texture)
          root.add(model.root)
          root.userData.bindCollectibleGlass=model.root.userData.bindCollectibleGlass
          recess.show(pose)
        }
        current=id
      },
      onProgress(t){model?.progress(t);if(!seat)recess.update(t)},
      onClose(){
        if(seat)seat.high(false)
        else{
          delete root.userData.bindCollectibleGlass
          model?.dispose();model=null
          recess.hide()
        }
        current=null
      },
      onStep:step
    }))
    off.push(()=>{seat?.dispose();root.removeFromParent()})
  }
  async function init(context){
    ctx=context
    const sources=fetchWithRetry(new URL('art/display/sources.json?v=8.7b9',base))
      .then(r=>r.ok?r.json():null).catch(()=>null)
    const [ready,art]=await Promise.all([ctx.inspectReady,sources])
    inspect=ready
    if(dead)return
    recess=createDisplayRecess(ctx)
    inspect.prewarm(recess.material,...collectiblePrograms(ctx.THREE))
    for(const pose of ctx.meta.display)register(pose)
    for(const pose of badgePoses(ctx.meta,art?.runtimeBadges))register(pose)
    room.collectiblesAPI={
      list:()=>[...entries.keys()],get current(){return current||null},
      badges:[...entries.values()].filter(p=>p.kind==='badges'),
      open,close:()=>!!current&&inspect.close(),next:()=>step(1),previous:()=>step(-1)
    }
  }
  function update(){
    if(!loaded&&ctx.camera.matrixWorld.elements[8]>.09){
      loaded=true
      for(const s of seats)s.print()
    }
  }
  function dispose(){
    dead=true
    for(const fn of off)fn()
    recess?.dispose()
    entries.clear();seats.length=0
    delete room.collectiblesAPI
  }
  room.registerAddon('collectibles',{init,update,dispose})
}
