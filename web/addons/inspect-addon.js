import {createPrinting} from './inspect-print.js?v=74c'
import {finishObject} from './inspect-finish.js?v=8.7b18'
import {createControls} from './inspect-controls.js?v=8.7b16'
import {inspectionPass} from './inspect-depth.js?v=8.7b2'

const clamp=(t,min=0,max=1)=>Math.min(max,Math.max(min,t))
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
// Printed cases slide out before turning. Preserve other props' timing.
const carryMs={pickup:720,putBack:560}
const smallMs={pickup:540,putBack:440}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const homeTilt={nds:[-.085,-.085],pocketRadio:[.108,-.176],notebook:[-.056,.11],cassette:[.087,.104]}
const extent={nds:.19,pocketRadio:.151,notebook:.185,cassette:.16}
const xAxis=[1,0,0]
export function install(room){
  let ctx,T,printing,held=null,prior,disposed=false,input,pass
  let mx,inv,src,origin,rot,tilt,restQ,scale,at,goal,temp,axis
  const rows=new Map(),events=new AbortController()
  // Compile only the handful of distinct programs, without constructing
  // collections, requesting covers, or adding anything to the visible scene.
  const pending=[],programs=[]
  let scheduled=false
  function prewarm(...variants){
    if(disposed)return
    pending.push(...variants)
    if(scheduled)return
    scheduled=true
    const prepare=()=>{
      scheduled=false
      if(disposed||ctx.renderer.getContext().isContextLost())return
      const group=new T.Group(),g=new T.PlaneGeometry(1,1)
      for(const variant of pending.splice(0)){
        const m=variant.isMaterial?variant:variant.material??new T.ShaderMaterial(variant.shader)
        if(!variant.isMaterial)programs.push(m)
        group.add(variant.instance?new T.InstancedMesh(g,m,1):new T.Mesh(g,m))
      }
      ctx.renderer.compileAsync(group,ctx.camera,ctx.scene).finally(()=>{
        g.dispose()
        for(const o of group.children)if(o.isInstancedMesh)o.dispose()
      })
    }
    if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:900})
    else setTimeout(prepare,150)
  }
  function register(id,options){
    if(!id||rows.has(id)||!options?.root?.isObject3D)throw Error('请检查检视物件 '+id)
    const {root,label=id}=options,item={...options,id,root,label}
    const pick={label:label+' · 拿起检视',onClick:()=>open(id)}
    const off=item.pick===false?[]:[ctx.registerPick(id,root,pick),ctx.registerHotspot(id,{...pick,quad:item.quad})]
    rows.set(id,item)
    return ()=>{
      if(rows.get(id)!==item)return
      if(held?.item===item)restore()
      off.forEach(fn=>fn());rows.delete(id)
    }
  }
  function open(id,switching=false){
    const item=rows.get(id)
    if(!item||disposed||held||document.querySelector('dialog[open]')||document.querySelector('#room')?.inert)return false
    const {root}=item,parent=root.parent
    if(!parent||!root.visible||room.interaction?.blocked)return false
    room.interaction?.take()
    root.updateWorldMatrix(true,true)
    const frame=new T.Matrix4()
    let radius
    if(!item.homeMatrix||!item.size)radius=new T.Box3().setFromObject(root,true)
    if(item.homeMatrix)frame.fromArray(item.homeMatrix)
    else frame.extractRotation(root.matrixWorld).setPosition(radius.getCenter(temp))
    const angles=item.tilt||[.04,-.08]
    held={bonus:Math.round(90*clamp((temp.setFromMatrixPosition(frame).distanceTo(ctx.camera.position)-.86)/2)),item,root,parent,phase:'lifting',start:null,original:root.matrix.clone(),auto:root.matrixAutoUpdate,
      local:parent.matrixWorld.clone().invert().multiply(frame),grip:frame.clone().invert().multiply(root.matrixWorld),
      size:item.size||Math.max(.01,...radius.getSize(temp).toArray()),exit:new T.Vector3().fromArray(item.exit||[0,.09,0]),
      angles,spin:new T.Quaternion().setFromEuler(new T.Euler(...angles,0,'XYZ')),velocity:new T.Vector2(),path:0,
      zoom:1,wantedZoom:1,fold:false,angle:item.hinge?.rest||0,lift:0,run:0,blend:0}
    if(item.fitWidth){held.spin.identity();held.carrierTilt=new T.Quaternion().setFromEuler(new T.Euler(...angles,0,'YXZ'))}
    root.matrixAutoUpdate=false
    if(!switching)prior=document.activeElement
    input.show(held)
    try{item.onOpen?.({id,root})}catch(error){restore();throw error}
    room.visits?.held(id)
    ctx.wake()
    return true
  }
  function replace(id){
    if(!rows.has(id)||held?.phase==='returning')return false
    if(!held)return open(id)
    restore(true)
    if(!open(id,true)){input.hide();return false}
    return true
  }
  // User-driven paging must put the previous object away. Keep replace()
  // synchronous for programmatic selection and texture-only queries.
  function cycle(id){
    if(!held)return open(id)
    if(!rows.has(id)||!close())return false
    held.next=id
    return true
  }
  function beginReturn(h){
    // Reverse from the actual displayed fractions. Interruptions need no
    // synthetic trip to the hand, even before the first texture upload.
    h.phase='returning';h.repacking=false;h.start=performance.now()
    h.last=h.start;h.reverse=h.path
    h.velocity.set(0,0);h.fold=false;h.recenter=false
  }
  function close(){
    const h=held
    if(h?.next){h.next=null;return true}
    if(!h||h.phase==='returning'||h.repacking)return false
    input.cancel()
    if(h.item.packUntilReady&&!h.item.packUntilReady()){
      h.repacking=true;h.velocity.set(0,0)
    }else beginReturn(h)
    ctx.wake();return true
  }
  function applyHinge(item,angle){
    const h=item.hinge,lid=item.lid
    lid.quaternion.setFromAxisAngle(axis.fromArray(h.axis).normalize(),angle-h.rest)
    const raise=smooth((angle-h.rest)/(h.folded-h.rest))*(h.camLift||0)
    lid.position.copy(item.lidPosition).addScaledVector(temp.fromArray(h.liftDirection),raise)
  }
  function restore(switching=false){
    const {item,root,original,auto}=held
    input.cancel()
    root.matrix.copy(original)
    root.matrix.decompose(root.position,root.quaternion,root.scale)
    root.matrixAutoUpdate=auto;root.matrixWorldNeedsUpdate=true
    if(item.hinge)applyHinge(item,item.hinge.rest)
    item.finish?.progress(0);item.onProgress?.(0)
    root.updateWorldMatrix(true,true)
    held=null
    if(!switching){
      input.hide();pass.release()
      if(prior?.isConnected&&!prior.closest('[inert]'))prior.focus?.({preventScroll:true})
      prior=null
      room.interaction?.release()
    }
    item.onClose?.({id:item.id,root})
    ctx.wake()
  }
  function reset(){
    if(!held)return
    held.fold=false;held.recenter=true;held.velocity.set(0,0);held.wantedZoom=1
    ctx.wake()
  }
  function setLid(fold){
    if(!held?.item.hinge||held.phase==='returning')return false
    held.fold=!!fold;ctx.wake();return true
  }
  function getScreens(id='nds'){return rows.get(id)?.finish?.screens||null}
  function setScreen(key,map,id='nds'){
    const s=getScreens(id)?.[key]
    if(!s||map&&!map.isTexture)return false
    const next=map||s.texture
    next.flipY=false;next.needsUpdate=true
    s.material.map=next;ctx.wake();return true
  }
  function roots(){
    if(!held)return []
    const extra=held.item.extraRoot?.()
    return [held.root,extra].filter(o=>o?.visible)
  }
  function render(){
    if(!held)return false
    const clear=!held.item.printedCase||(held.run>=.92&&held.blend>=.14)
    const fadeFrom=held.item.printedCase ? .14 : .02
    pass.draw(roots(),smooth((held.blend-fadeFrom)/.85),clear)
    return true
  }
  function update(dt){
    rows.get('pocketRadio')?.finish?.tune?.step(dt)
    if(!held)return
    const h=held,{item,root,parent}=h,cam=ctx.camera
    if(h.repacking&&item.packUntilReady())beginReturn(h)
    const returning=h.phase==='returning'
    // onOpen, GPU warm-up and the first matrix upload do not consume the slide.
    const now=performance.now()
    if(h.start==null)h.start=h.last=now
    const paper=item.printedCase
    if(paper&&!reduced.matches&&now-h.last>42)h.start+=now-h.last-42
    h.last=now
    const pickup=item.pickupMs??(paper?carryMs.pickup:smallMs.pickup+h.bonus)
    const putBack=item.returnMs??(paper?carryMs.putBack:smallMs.putBack+h.bonus)
    const duration=reduced.matches?1:returning?putBack*Math.max(.18,h.reverse):pickup
    const t=clamp((now-h.start)/duration)
    if(returning&&t===1){
      const next=h.next
      restore(!!next)
      if(next&&!open(next,true)){input.hide();prior=null;pass.release();room.interaction?.release()}
      return
    }
    // A partial reversal brakes at the actual rendered point. A full return
    // visits the same positions in reverse, including the last shelf slide.
    h.path=returning?h.reverse*(1-(h.reverse<.995?t*t*(2-t):t)):t
    const cleared=paper ? .34 : (item.clearAt??.19)
    h.run=smooth(h.path/(paper ? cleared : .345))
    const u=clamp((h.path-cleared)/(1-cleared))
    h.blend=smooth(paper?u+.28*u*(1-u):u)
    if(!returning&&t===1)h.phase='held'
    h.lift=h.run*.24+h.blend*.76
    input.update(h,dt)
    h.zoom+=(h.wantedZoom-h.zoom)*(1-Math.exp(-dt*18))
    item.finish?.progress(h.lift);item.onProgress?.(h.lift)
    parent.updateWorldMatrix(true,false)
    inv.copy(parent.matrixWorld).invert()
    src.multiplyMatrices(parent.matrixWorld,h.local)
    src.decompose(origin,restQ,scale)
    const cone=2*Math.tan(cam.fov*Math.PI/360)
    const fill=item.fitWidth?Math.min(.72*cam.aspect,.99):Math.min(item.fitHeight||.605,.76*cam.aspect/(item.fitRatio||1))*h.zoom
    const distance=clamp(h.size/(cone*fill),.225,.405)
    // Limit magnification against the circumscribed radius, preserving near
    // clip clearance even with the cover turned edge-on at maximum zoom.
    const mag=Math.min(fill*cone,1.68/Math.hypot(1,item.fitRatio||1))*distance/h.size
    const cY=item.hinge?-.014+.16*smooth((h.angle-1.21)/1.9):0
    goal.set(0,distance*cone*cY,-distance).applyQuaternion(cam.quaternion).add(cam.position)
    at.copy(origin).addScaledVector(h.exit,h.run)
    if(item.id==='pocketRadio'||item.id==='cassette')at.y+=.0026*h.run
    // The printed carton uses the same easing for position, scale and turn.
    // Keep the reciprocal-depth path for appliances and other props.
    let travel=h.blend
    if(!paper){
      const startZ=Math.max(distance,-temp.copy(at).applyMatrix4(cam.matrixWorldInverse).z)
      travel=h.blend*startZ/(distance+(startZ-distance)*h.blend)
    }
    at.lerp(goal,travel)
    // At 10–12° a fixed world-space lift can throw the upper half of a
    // jacket out of frame. Bound the arc by the angular size of the lens.
    const arc=Math.min(paper ? .028 : item.case3d ? .074 : .042,cone*distance*.18)
    at.y+=arc*Math.sin(Math.PI*h.blend)
    scale.lerp(temp.setScalar(mag),travel)
    rot.copy(cam.quaternion)
    if(item.fitWidth)rot.multiply(h.carrierTilt)
    else rot.multiply(h.spin)
    if(item.hinge){
      const hinge=item.hinge
      const target=h.fold?hinge.folded:.68
      h.angle+=(target-h.angle)*(1-Math.exp(-dt*(reduced.matches?44:17)))
      const angle=hinge.rest+(h.angle-hinge.rest)*h.blend
      applyHinge(item,angle)
      const tiltX=(hinge.rest-Math.min(angle,1.18))*.5+smooth((angle-1.)/1.91)*hinge.rest*.5
      rot.multiply(tilt.setFromAxisAngle(axis.fromArray(xAxis),tiltX))
    }
    if(item.wideSpine){
      // The long axis starts vertical. Turn the cover toward the eye
      // with this axis upright, then roll it about the screen normal.
      tilt.setFromAxisAngle(axis.set(0,0,1),Math.PI/2).premultiply(cam.quaternion)
      restQ.slerp(tilt,smooth(h.blend/.62))
      restQ.slerp(rot,smooth((h.blend-.46)/.54))
    }else restQ.slerp(rot,h.blend)
    mx.compose(at,restQ,scale)
    root.matrix.copy(inv).multiply(mx).multiply(h.grip)
    root.matrix.decompose(root.position,root.quaternion,root.scale)
    root.matrixWorldNeedsUpdate=true
    item.onFrame?.(dt,h,input.ui,cone,cam)
    if(h.phase!=='held'||h.repacking)ctx.wake()
  }
  async function init(context){
    ctx=context
    if(disposed)return
    T=ctx.THREE
    rot=new T.Quaternion();restQ=rot.clone();tilt=rot.clone()
    mx=new T.Matrix4();src=mx.clone();inv=mx.clone()
    origin=new T.Vector3();at=origin.clone();scale=origin.clone();goal=origin.clone();temp=origin.clone();axis=origin.clone()
    pass=inspectionPass(T,ctx.renderer,ctx.scene,ctx.camera)
    prewarm(pass.material)
    input=createControls(ctx,room,()=>held,{roots,close,reset,setLid,reduced},events.signal)
    printing=createPrinting(T)
    ctx.setInspectAPI({
      register,open,replace,cycle,close,reset,getScreens,setScreen,setLid,render,prewarm,setTitle:input.title,
      get active(){return !!held},get activeId(){return held?.item.id||null},
      get phase(){return held?.repacking?'packing':held?.phase||'idle'},
      get tuner(){return rows.get('pocketRadio')?.finish.tune?.status},
      get folded(){return held?.fold||false},get ids(){return [...rows.keys()]},
      get motion(){return held&&{path:held.path,run:held.run,blend:held.blend}},
      get rotation(){return held?.spin.clone()||null},get zoom(){return held?.zoom||1},
      get objects(){return roots()},get progress(){return held?.lift||0},
      restoreNow(){if(held)restore()}
    })
  }
  function dispose(){
    disposed=true
    for(const m of programs)m.dispose()
    programs.length=pending.length=0
    if(held)restore()
    for(const item of rows.values())item.finish?.dispose()
    printing?.atlas.dispose();rows.clear();events.abort();input?.dispose();pass?.dispose()
    ctx?.setInspectAPI(null)
  }
  room.registerAddon('inspect',{init,update,dispose})
  room.registerAddon('handParts',{async init(context){
    const parts=await context.partsReady
    if(disposed)return
    for(const id of Object.keys(extent)){
      const part=ctx.meta.animatedParts[id],root=parts.getPart(id)
      const lid=part.hinge&&parts.getPart('topLid')
      const shelf=id==='cassette'||id==='pocketRadio'
      const finish=finishObject(ctx,root,part,printing)
      const options={...part}
      if(lid){
        // Hinge height belongs to the new thin shell, not the legacy meta.
        const y=parts.getPart('bottomBody').position.y
        options.homeMatrix=part.homeMatrix.slice()
        options.homeMatrix[13]=y
        options.hinge={...part.hinge,pivot:[part.pivot[0],y,part.pivot[2]],camLift:.0075}
      }
      register(id,{...options,root,lid,lidPosition:lid?.position.clone(),
        finish,size:extent[id],tilt:homeTilt[id],
        onTap:id==='nds'?hit=>room.ndsAPI?.tap(hit):finish.tune?.tap,
        onKey:id==='nds'?key=>room.ndsAPI?.key(key):undefined,
        exit:shelf?[-.212,0,0]:[0,.131,0]})
    }
  }})
}
