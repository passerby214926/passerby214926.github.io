import {fetchWithRetry} from '../network.js'
import {makePrint} from './rolled-print.js?v=8.7b5'

import {textureURL} from '../art/hires.js?v=8.7b16'
const manifest=new URL('../posters.json',import.meta.url)
const smooth=(t,a,b)=>{const u=Math.min(1,Math.max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
const pad=n=>String(n).padStart(2,'0')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
// 830 ms to inspect, 815 ms back. The outer flight belongs to inspect,
// the lid, extraction and unrolling share one reversible inner timeline.
const pickupMs=560,returnMs=480,rollMs=780,seated=.055

export function install(room){
  let ctx,T,inspect,parts,session,disposed=false,loadId=0,initialIndex=0
  const works=new Map(),slots=new Map(),offs=[]
  const point=c=>new T.Vector3().fromArray(c)
  function normalize(work){
    if(!work?.id||!work.title||!work.image)throw Error('海报需要 id、title 和 image')
    const url=new URL(work.image,manifest)
    if(url.origin!==location.origin||!/^https?:$/.test(url.protocol))throw Error('请使用站内图片')
    return Object.freeze({...work})
  }
  const list=id=>id==null?[...slots].map(([key,r])=>({id:key,label:r.label,kind:r.kind,works:list(key)})):
      (slots.get(id)?.works||[]).map(key=>({...works.get(key)}))
  function register(id,work){
    const slot=slots.get(id)
    if(!slot)throw Error('未知收纳位置 '+id)
    const item=typeof work==='string'?works.get(work):normalize(work)
    if(!item)throw Error('未找到这张海报')
    const prior=works.get(item.id)
    if(prior&&prior.image!==item.image)throw Error('海报 id 与已有作品重复')
    works.set(item.id,item)
    if(!slot.works.includes(item.id))slot.works.push(item.id)
    if(session?.id===id){if(!session.print&&!session.pending)request(session,0);else caption(session)}
    return item.id
  }
  function caption(s){
    const i=s.requested
    const n=s.slot.works.length
    const selected=works.get(s.slot.works[i])
    inspect.setTitle(s.failed?'图片暂不可用':selected?.title||s.slot.label,
      n>1?'B2　/　'+pad(i+1)+' · '+pad(n):'B2')
  }
  function drop(asset){
    if(!asset)return
    asset.root.removeFromParent()
    asset.dispose();asset.texture.dispose()
  }
  async function request(s,index){
    const ids=s.slot.works
    if(!ids.length)return
    const seq=++loadId
    drop(s.pending);s.pending=null
    s.requested=(index%ids.length+ids.length)%ids.length
    const work=works.get(ids[s.requested])
    s.failed=false;caption(s)
    if(s.print?.id===work.id)return
    // At most the current work and the incoming work are resident.
    let texture
    try{
      texture=await new T.TextureLoader().loadAsync(textureURL(new URL(work.image,manifest)))
      if(seq!==loadId||s!==session||disposed||s.packing){texture.dispose();return}
      texture.colorSpace=T.SRGBColorSpace
      texture.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
      const asset=makePrint(T,texture,work.kind||s.slot.kind,ctx.lightUniforms)
      s.pending={...asset,id:work.id,texture}
      ctx.wake()
    }catch(e){
      texture?.dispose()
      if(session===s&&seq===loadId){s.failed=true;caption(s);ctx.notify('画作加载失败，请检查图片路径')}
    }
  }
  function turn(dir){
    const s=session
    if(!s||s.packing||s.slot.works.length<2)return false
    request(s,s.requested+dir);return true
  }
  const api={
    list,register,
    open(id,work){
      const slot=slots.get(id)
      if(!slot||disposed)return false
      const index=work==null?0:slot.works.indexOf(work)
      if(work!=null&&index<0)return false
      if(session?.id===id&&!session.packing){request(session,index);return true}
      if(inspect.active)return false
      initialIndex=index
      try{return inspect.open(id)}finally{initialIndex=0}
    },
    close:()=>session?inspect.close():false,
    next:()=>turn(1),previous:()=>turn(-1),
    get state(){
      const s=session
      return s?{container:s.id,work:s.print?.id||null,expanded:s.t>=1,progress:s.t,returning:s.packing}:{container:null}
    }
  }
  function build(c){
    const slot=slots.get(c.id),container=parts.getPart('posters')
    const body=parts.getPart(c.body),lid=parts.getPart(c.lid)
    const carrier=new T.Group()
    carrier.name=c.id;carrier.add(body,lid);container.add(carrier)

    const axis=point(c.lidMotion.axis),start=lid.position.clone()
    const home=new T.Matrix4().makeBasis(point(c.right),point(c.up),point(c.front)).setPosition(point(c.center))
    const isTube=c.kind==='tube'
    function cover(t){
      lid.position.copy(start).addScaledVector(axis,c.lidMotion.distance*smooth(t,0,.56))
      if(isTube)lid.position.addScaledVector(up,.113*smooth(t,.52,1.))
      lid.quaternion.setFromAxisAngle(axis,c.lidMotion.angle*t)
    }
    function release(){
      ++loadId;cover(0);carrier.visible=true
      if(session){drop(session.print);drop(session.pending);session=null}
      document.querySelector('#roomInspect')?.removeAttribute('data-roll')
    }
    function begin(){
      const ui=document.querySelector('#roomInspect')
      ui.dataset.roll='true'
      session={id:c.id,slot,t:0,packing:false,print:null,pending:null,requested:0,failed:false}
      request(session,initialIndex)
    }
    const offset=new T.Vector3(),pivot=new T.Vector3(),target=new T.Vector3(),shift=new T.Vector3()
    const frame=new T.Quaternion(),tip=new T.Quaternion(),hinge=new T.Vector3(1,0,0)
    const basis=new T.Matrix4(),up=point(c.up)
    function packUntilReady(){
      const s=session
      if(!s)return true
      if(!s.packing){
        s.packing=true;s.reversedAt=performance.now();s.from=s.t
      }
      return s.t<=0
    }
    function frameStep(dt,h,ui,cone,cam){
      const s=session
      if(!s||s.id!==c.id)return
      const now=performance.now()
      if(s.pending&&s.t<=seated&&!s.packing){
        drop(s.print);s.print=s.pending;s.pending=null
        ctx.scene.add(s.print.root)
        s.print.root.visible=false
      }
      if(s.packing){
        // Reverse from the last drawn pose, even midway through extraction.
        const r=Math.min(1,(now-s.reversedAt)/(rollMs*Math.max(.15,s.from)))
        s.t=reduce.matches?0:s.from*(1-(s.from<.995?r*r*(2-r):r))
      }else if(h.phase==='held'){
        const dest=s.pending||!s.print?seated:1
        const elapsed=now-(s.last??h.start+pickupMs)
        const step=reduce.matches?1:Math.max(0,elapsed)/(s.pending?390:rollMs)
        s.t+=Math.sign(dest-s.t)*Math.min(step,Math.abs(dest-s.t))
        if(s.t!==dest||s.pending)ctx.wake()
        s.last=now
      }
      const t=s.t,lift=smooth(t,.405,.745),unroll=smooth(t,.525,1)
      cover(smooth(t,0,.235))
      carrier.visible=true
      if(!s.print||t<=seated){if(s.print)s.print.root.visible=false;return}
      const f=smooth(t,.45,.755)
      const d=Math.min(.44,Math.max(.26,.38/Math.max(1,cone*.66)))
      const paper=s.print,roll=paper.root
      carrier.updateWorldMatrix(true,false)
      basis.multiplyMatrices(carrier.matrixWorld,home)
      const mag=carrier.scale.x
      const pw=paper.width,ph=paper.height
      const fit=Math.min(.705/ph,.84*cam.aspect/pw,1.38/(Math.hypot(ph,pw)*cone))
      const extract=smooth(t,.19,.445)
      // Take the paper out in the moving carrier frame. Once it has cleared
      // the rim, let the box descend independently, never pulling the sheet
      // back down with it. Clip the carrier only when fully below the lens.
      basis.decompose(pivot,roll.quaternion,offset)
      const depth=-target.copy(pivot).applyMatrix4(cam.matrixWorldInverse).z
      // Make room for the two widths side-by-side on portrait screens.
      // The opened lid of the wider case needs clearance above, instead.
      const clearance=smooth(t,seated,.21)
      if(isTube)shift.set(-.375*mag*extract,0,-.53*depth*extract)
      else shift.set(0,-.112*depth*cone*clearance,-.10*depth*clearance)
      shift.applyQuaternion(cam.quaternion)
      pivot.add(shift)
      offset.set(isTube?.768*extract:0,isTube?0:.173*extract,0)
        .multiplyScalar(mag).applyQuaternion(roll.quaternion)
      pivot.add(offset)
      shift.add(target.set(0,-1.26*depth*cone*f,-.14*depth*f).applyQuaternion(cam.quaternion))
      carrier.position.add(shift)
      carrier.updateMatrix();carrier.updateMatrixWorld(true)
      carrier.visible=f<1
      roll.visible=true
      const startScale=mag*Math.min(c.insideSize[0]*.88/pw,1)
      const endScale=Math.min(fit*d*cone*h.zoom,1.67*d/Math.hypot(ph,pw))
      const m=startScale+(endScale-startScale)*lift
      roll.scale.setScalar(m)
      frame.copy(cam.quaternion).multiply(h.spin)
      if(!isTube)roll.quaternion.multiply(tip.setFromAxisAngle(hinge,-1.05*(1-extract)))
      roll.quaternion.slerp(frame,lift)
      target.set(0,.013*d*cone,-d).applyQuaternion(cam.quaternion).add(cam.position)
      const head=paper.root.name.includes('hanging')?.096:0
      offset.set(0,(.5*ph-head)*m,-.008*m).applyQuaternion(roll.quaternion)
      roll.position.copy(pivot).sub(offset).lerp(target,lift)
      paper.update(unroll,now*.001,ctx.partAPI.windField)
    }
    const unregister=inspect.register(c.id,{root:carrier,label:slot.label,homeMatrix:home.toArray(),size:c.size[0],
      fitWidth:true,pickupMs,returnMs,exit:c.pull,tilt:[isTube?.11:.30,-.12],onOpen:begin,onClose:release,
      onFrame:frameStep,packUntilReady,
      extraRoot:()=>session?.print?.root,onStep:turn,canStep:()=>slot.works.length>1})

    offs.push(()=>{unregister();container.add(body,lid);carrier.removeFromParent()})
  }
  async function init(context){
    ctx=context;T=ctx.THREE
    const response=await fetchWithRetry(manifest,{cache:'no-cache'})
    if(!response.ok)throw Error('未找到 posters.json')
    const data=await response.json()
    inspect=await ctx.inspectReady;parts=await ctx.partsReady
    if(disposed)return
    for(const work of data.works)works.set(work.id,normalize(work))
    for(const c of Object.values(ctx.meta.animatedParts.posters.containers)){
      const record=data.containers[c.id]||{label:c.id,works:[],kind:'poster'}
      slots.set(c.id,{...record,works:[...new Set(record.works)].filter(id=>works.has(id))})
      build(c)
    }
    ctx.setPostersAPI(api)
  }
  function dispose(){
    disposed=true;loadId++
    for(const close of offs)close()
    ctx?.setPostersAPI(null)
  }
  room.registerAddon('posters',{init,dispose})
}
