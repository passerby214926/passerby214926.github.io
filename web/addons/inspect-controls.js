import {clickRadius} from './interaction.js?v=8.7b1'
// Keep the local spine upright on a full turn. Pitch is camera-relative.
const pitchLimit=82*Math.PI/180,pitchGain=.70
// The gesture starts only on the visible meshes, including a deployed print.
export function createControls(ctx,room,hand,actions,signal){
  const T=ctx.THREE,canvas=ctx.renderer.domElement
  const ui=document.createElement('div')
  ui.id='roomInspect';ui.hidden=true
  ui.innerHTML=`<div class="inspectHeading" aria-live="polite"><span id="inspectName"></span><small></small></div>
    <button type="button" class="inspectEdge" aria-label="上一件">‹</button>
    <button type="button" class="inspectEdge" aria-label="下一件">›</button>`
  document.body.append(ui)
  const edges=[...ui.querySelectorAll('button')]
  const ray=new T.Raycaster(),ndc=new T.Vector2(),point=new T.Vector3()
  const angles=new T.Euler(0,0,0,'XYZ'),unit=new T.Vector3()
  let drag=null,lastTap=null,pair=null,controlTime=-Infinity
  const listen=(o,type,fn)=>o.addEventListener(type,fn,{capture:true,passive:false,signal})
  const paused=()=>!hand()||!!document.body.dataset.caseCatalog
  function hit(e,press){
    const b=canvas.getBoundingClientRect()
    ndc.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height)
    ray.setFromCamera(ndc,ctx.camera)
    const visible=actions.roots()
    for(const o of visible)o.updateWorldMatrix(true,true)
    const found=ray.intersectObjects(visible,true).find(x=>{
      for(let m=x.object;m;m=m.parent)if(!m.visible)return false
      return true
    })
    if(!found)return ''
    if(press)press.pick=found
    const {item}=hand()
    if(item.hinge&&found.object!==item.finish?.screens.lower?.node&&found.object!==item.finish?.screens.upper?.node){
      // The hinge runs through the lid origin along the exported local axis.
      point.copy(found.point)
      item.lid.worldToLocal(point)
      unit.fromArray(item.hinge.axis).normalize()
      const side=point.dot(unit)
      if(Math.abs(side)<.106&&point.addScaledVector(unit,-side).length()<.023)return 'hinge'
    }
    return 'mesh'
  }
  function step(n){
    const h=hand()
    if(h?.phase==='held')h.item.onStep?.(n)
  }
  for(const [i,b] of edges.entries())b.onclick=()=>step(i?1:-1)
  function stop(e){e.preventDefault();e.stopImmediatePropagation()}
  function cancel(){
    const id=drag?.id,other=pair?.id
    drag=null;pair=null;delete ui.dataset.rotating;delete ui.dataset.edge
    if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    if(other!=null&&canvas.hasPointerCapture(other))canvas.releasePointerCapture(other)
    canvas.style.cursor=''
  }
  function rotate(h,dx,dy){
    h.yaw+=dx
    h.pitch=T.MathUtils.clamp(h.pitch+dy,-pitchLimit,pitchLimit)
    h.spin.setFromEuler(angles.set(h.pitch,h.yaw,0,'XYZ'))
  }
  listen(window,'pointerdown',e=>{
    if(paused()||e.target.closest?.('.inspectEdge,#newSoda')||e.button!==0)return
    if(!e.isPrimary){
      if(drag&&e.pointerType==='touch'&&!pair){
        const x=drag.lastX,y=drag.lastY
        pair={id:e.pointerId,x,y,bx:e.clientX,by:e.clientY,center:(x+e.clientX)/2,
          span:Math.max(1,Math.hypot(x-e.clientX,y-e.clientY)),zoom:hand().wantedZoom,step:0}
        drag.moved=true;hand().velocity.set(0,0)
        canvas.setPointerCapture(e.pointerId)
      }
      stop(e);return
    }
    stop(e)
    const h=hand()
    if(h.phase==='returning'||h.repacking){if(h.next)actions.close();return}
    const press={},contact=hit(e,press)
    if(!contact){actions.close();return}
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,
      t:e.timeStamp,contact,pick:press.pick,moved:false,unit:Math.PI/(Math.min(innerHeight,innerWidth)*.455)}
    h.recenter=false;h.velocity.set(0,0)
    canvas.setPointerCapture(e.pointerId)
    ctx.wake()
  })
  function move(e){
    const h=hand(),d=drag
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<clickRadius)return
    if(!d.moved){d.moved=true;lastTap=null;ui.dataset.rotating='';canvas.style.cursor='grabbing'}
    const dx=(e.clientX-d.lastX)*d.unit,dy=(e.clientY-d.lastY)*d.unit*pitchGain
    const dt=Math.max(.004,(e.timeStamp-d.t)*.001)
    if(dx||dy){
      rotate(h,dx,dy)
      const a=1-Math.exp(-dt*24)
      h.velocity.x+=(dx/dt-h.velocity.x)*a
      h.velocity.y+=(dy/dt-h.velocity.y)*a
      h.velocity.clampLength(0,4.8)
      d.lastX=e.clientX;d.lastY=e.clientY;d.t=e.timeStamp
      ctx.wake()
    }
  }
  listen(window,'pointermove',e=>{
    if(paused())return
    // On a touchscreen there is no edge hover. Start on the mesh, then
    // pinch to resize or translate both fingertips together to change item.
    if(pair&&(e.pointerId===pair.id||e.pointerId===drag?.id)){
      stop(e)
      if(e.pointerId===pair.id){pair.bx=e.clientX;pair.by=e.clientY}
      else{pair.x=e.clientX;pair.y=e.clientY}
      const ratio=Math.hypot(pair.x-pair.bx,pair.y-pair.by)/pair.span
      const dx=(pair.x+pair.bx)/2-pair.center
      pair.step=Math.abs(dx)>52&&Math.abs(1-ratio)<.19?-Math.sign(dx):0
      hand().wantedZoom=T.MathUtils.clamp(pair.zoom*ratio,.54,1.64)
      ctx.wake();return
    }
    if(!e.isPrimary)return
    e.stopImmediatePropagation()
    if(drag?.id===e.pointerId){move(e);return}
    const dir=e.clientX<60?'prev':e.clientX>innerWidth-60?'next':''
    if(dir&&e.pointerType!=='touch'&&!edges[0].hidden)ui.dataset.edge=dir
    else delete ui.dataset.edge
    if(e.target===canvas){
      const contact=hit(e)
      canvas.style.cursor=contact==='hinge'?'pointer':contact?'grab':'zoom-out'
    }
  })
  listen(window,'pointerup',e=>{
    if(paused()||e.button!==0||e.target.closest?.('.inspectEdge,#newSoda'))return
    if(pair&&(e.pointerId===pair.id||e.pointerId===drag?.id)){
      stop(e)
      const direction=pair.step
      cancel()
      if(direction)step(direction)
      return
    }
    if(!e.isPrimary)return
    stop(e)
    const d=drag,h=hand()
    if(d?.id!==e.pointerId)return
    move(e)
    cancel()
    if(d.moved){
      if(e.timeStamp-d.t>85||actions.reduced.matches)h.velocity.set(0,0)
      else h.velocity.multiplyScalar(.55)
    }else{
      // Dispatch against the actual press intersection, in the original
      // object frame. A touch control can be tapped repeatedly without an
      // accidental recenter. No callbacks on drags, pinches or cancelled IDs.
      if(h.phase==='held'&&d.contact!=='hinge'&&h.item.onTap?.(d.pick,e)){
        controlTime=e.timeStamp;lastTap=null
      }else if(lastTap&&e.timeStamp-lastTap.time<340&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<14){
        actions.reset();lastTap=null
      }else{
        lastTap={x:e.clientX,y:e.clientY,time:e.timeStamp}
        if(d.contact==='hinge')actions.setLid(!h.fold)
      }
    }
    ctx.wake()
  })
  for(const type of ['lostpointercapture','pointercancel'])listen(canvas,type,e=>{
    if(drag?.id===e.pointerId||pair?.id===e.pointerId)cancel()
  })
  // A button taking focus also emits a capture-phase blur from the canvas.
  // Only a genuine window blur may terminate a pending edge-button click.
  listen(window,'blur',e=>{
    if(e.target!==window)return
    cancel();if(hand())hand().velocity.set(0,0)
  })
  listen(window,'dblclick',e=>{if(!paused()&&e.target===canvas){stop(e);if(e.timeStamp-controlTime>140&&hit(e))actions.reset()}})
  listen(window,'wheel',e=>{
    if(paused())return
    stop(e)
    const h=hand()
    h.wantedZoom=T.MathUtils.clamp(h.wantedZoom*Math.exp(-e.deltaY*(e.deltaMode===1?.031:.00104)),.54,1.64)
    ctx.wake()
  })
  listen(window,'keydown',e=>{
    if(e.target.id==='newSoda'&&(e.key==='Enter'||e.code==='Space'))return
    if(paused()||e.altKey||e.ctrlKey||e.metaKey)return
    const h=hand()
    if(e.key==='Escape'){if(!e.repeat)actions.close()}
    else if(h.item.onKey?.(e.key,e)){}
    else if(e.key==='Home')actions.reset()
    else if(h.item.hinge&&(e.key==='Enter'||e.code==='Space'))actions.setLid(!h.fold)
    else if(h.item.onStep&&(e.key==='ArrowRight'||e.key==='ArrowLeft'))step(e.key==='ArrowRight'?1:-1)
    else if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)){
      h.recenter=false
      rotate(h,e.key==='ArrowRight'?.24:e.key==='ArrowLeft'?-.24:0,e.key==='ArrowDown'?.24:e.key==='ArrowUp'?-.24:0)
    }else return
    stop(e);ctx.wake()
  })
  function title(label,sub=''){
    ui.querySelector('#inspectName').textContent=label
    ui.querySelector('small').textContent=sub
  }
  function show(h){
    const item=h.item
    h.pitch=item.fitWidth?0:h.angles[0]
    h.yaw=item.fitWidth?0:h.angles[1]
    ui.hidden=false;ui.dataset.item=item.id
    title(item.label,item.subheading)
    for(const b of edges)b.hidden=!item.onStep||item.canStep?.()===false
    lastTap=null
    document.body.dataset.inspecting=item.id
    canvas.focus({preventScroll:true})
  }
  function hide(){
    cancel();lastTap=null
    ui.hidden=true
    delete document.body.dataset.inspecting
  }
  function update(h,dt){
    if(h.recenter){
      h.yaw=Math.atan2(Math.sin(h.yaw),Math.cos(h.yaw))
      const k=Math.exp(-dt*20)
      if(Math.hypot(h.pitch,h.yaw)<.0002){h.pitch=h.yaw=0;h.recenter=false}
      rotate(h,h.yaw*(k-1),h.pitch*(k-1))
    }else if(!drag&&h.velocity.lengthSq()>.0001){
      const k=Math.exp(-dt*9.8)
      rotate(h,h.velocity.x*(1-k)/9.8,h.velocity.y*(1-k)/9.8)
      h.velocity.multiplyScalar(k)
    }
    if(h.item.canStep)for(const b of edges)if(b.hidden===h.item.canStep())b.hidden=!b.hidden
    const phase=h.repacking?'packing':h.phase
    if(ui.dataset.phase!==phase)ui.dataset.phase=phase
  }
  return {ui,title,show,hide,update,cancel,dispose(){hide();ui.remove()}}
}
