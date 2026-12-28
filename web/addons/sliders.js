// Slider poses always derive from the measured closed pivot, including
// reversals and pointer capture outside the aperture. Distances are metres.
const clamp=x=>Math.max(0,Math.min(1,x))
const aliases={leftSash:'innerLeft',rightSash:'innerRight',leftPanel:'leftDoor',rightPanel:'rightDoor'}
const names={outerLeft:'左外窗',innerLeft:'左内窗',innerRight:'右内窗',outerRight:'右外窗',leftDoor:'左格子门',rightDoor:'右格子门'}
export function createSliders(ctx,getPart,manual,snapSound){
  const T=ctx.THREE,states=new Map(),groups=new Map(),off=[],hits=[]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const vec=v=>new T.Vector3().fromArray(v)
  const origin=vec(ctx.meta.origin)
  const at=(ray,z)=>ray.origin.x+ray.direction.x*((z-ray.origin.z)/ray.direction.z)

  function render(s){s.node.position.copy(s.start).addScaledVector(s.delta,s.x)}
  const canonical=id=>aliases[id]||id
  const group=id=>states.has(canonical(id))?[states.get(canonical(id))]:groups.get(id)
  const has=id=>!!group(id)
  // Union of projected panel intervals along each half of the clear opening.
  // A pair that has traded places closes the aperture again.
  function openness(key='x'){
    const covers=groups.get('window').map(s=>{
      const center=s.start.x+s.delta.x*s[key]
      return [center-s.radius,center+s.radius]
    }).sort((a,b)=>a[0]-b[0])
    const side=x=>{
      const stop=x+1.264
      let last=x,total=0
      for(const [l,r] of covers){
        total+=Math.max(0,Math.min(stop,r)-Math.max(last,l))
        last=Math.max(last,r)
      }
      const width=1.264-total-.004
      return width<1e-6?0:width
    }
    const left=side(-1.264),right=side(0)
    // Preserve the full width in metres for ambience even when the
    // inside and outside knobs line up. Calibrate relative to a flush stack.
    return {left:left/.63,right:right/.63,total:clamp((left+right)/1.26),area:(left+right)*1.05}
  }
  function mean(id,key){
    if(id==='window')return openness(key).total
    if(id==='door')return Math.max(...group('door').map(s=>s[key]))
    const list=group(id)
    return list.reduce((sum,k)=>sum+k[key],0)/list.length
  }
  let single=null
  function cancelTap(){
    if(single)clearTimeout(single.timer)
    single=null
  }
  // A pair of short taps acts on the whole aperture. Hold the first tap
  // until we know there is no second tap, so the rail stays under the finger.
  function tap(id,now=performance.now()){
    const s=states.get(canonical(id))
    if(!s)return false
    if(single){
      const prev=single
      cancelTap()
      if(prev.id===id&&now-prev.time<=300){
        const shut=groups.get(s.name).every(v=>v.to<1e-5)
        return set(s.name,Number(shut))
      }
      toggle(prev.id)
    }
    single={id,time:now,timer:setTimeout(()=>{single=null;toggle(id)},310)}
    return true
  }
  function release(id){
    const s=states.get(canonical(id))
    if(!s)return
    cancelTap()
    // Stops take precedence over stacking. Compare physical centre lines
    // and mating edges of adjacent panels even if their travels differ.
    let dest=s.x<=.08?0:s.x>=.92?1:null
    if(dest===null){
      let nearest=.0800001
      for(const other of groups.get(s.name)){
        if(other===s||other.t<1)continue
        const center=other.start.x+other.delta.x*other.x
        for(const offset of [0,s.radius+other.radius,-s.radius-other.radius]){
          const k=(center+offset-s.start.x)/s.delta.x,d=Math.abs(k-s.x)
          if(k>0&&k<1&&d<nearest){nearest=d;dest=k}
        }
      }
    }
    if(dest===null||Math.abs(dest-s.x)<1e-6)return
    set(id,dest)
    s.duration=.145
    if(dest>.002&&dest<.998){
      if(s.t===1)snapSound(s)
      else s.docking=true
    }
  }
  function place(s,x){
    s.docking=false
    s.t=1;s.x=s.to=s.from=clamp(x)
    render(s);ctx.wake()
  }
  function set(id,value){
    if(!has(id)||!Number.isFinite(+value))return false
    const target=clamp(+value)
    if(id==='window'){
      set('outerLeft',0);set('outerRight',0)
      set('innerLeft',target);return set('innerRight',target)
    }
    if(id==='door'){set('rightDoor',0);return set('leftDoor',target)}
    for(const s of group(id)){
      if(s.to===target)continue
      s.docking=false;s.from=s.x;s.to=target;s.t=0
      s.duration=(s.name==='window'?.63:.81)*Math.sqrt(Math.abs(s.x-target))
      if(reduced.matches||s.duration<.015)place(s,target)
    }
    ctx.wake()
    return true
  }
  function toggle(id){return set(id,id==='door'?!group(id).some(s=>s.to>=.5):mean(id,'to')<.5)}
  for(const name of ['window','door']){
    const model=ctx.meta.animatedParts[name],list=[]
    for(const part of Object.values(model.pieces)){
      if(!part.travel)continue
      const id=part.id,node=getPart(id),x=part.defaultOpen??model.defaultOpen
      const s={name,id,node,x,t:1,from:x,to:x,start:vec(part.pivot),delta:vec(part.travel),
        radius:(part.bounds.max[0]-part.bounds.min[0])/2}
      states.set(id,s);list.push(s);render(s)
      const label=names[id]
      off.push(ctx.registerHotspot(id,{label:label+' · 横拖推拉，轻点开合，双击整排对齐',onClick:()=>toggle(id)}))
    }
    groups.set(name,list)
    // Keep the assembly API for existing add-ons, without an assembly quad.
    off.push(ctx.registerHotspot(name,{label:name==='window'?'推拉海景窗':'推拉格子门',onClick:()=>toggle(name)}))
  }
  function hit(rc,distance){
    const ray=rc.ray,front=ray.direction.z<-.48
    if(!front&&ray.direction.z<.42)return null

    let result=null
    for(const s of groups.get(front?'window':'door')){
      if(!s.node.visible||manual.has(s.name)||manual.has(s.id))continue
      s.node.updateWorldMatrix(true,true)
      hits.length=0
      rc.intersectObject(s.node,true,hits)
      const h=hits.find(h=>h.object.visible)
      if(!h||h.point.distanceTo(origin)>distance(h.point)+.009)continue
      // A wooden stile on the second rail remains grabbable through clear glass.
      const timber=h.object.material?.userData.surface!=='windowGlass'
      if(!result||(result.glass===!timber&&result.distance>h.distance)||(result.glass&&timber)){
        const glass=h.object.material?.userData.surface==='windowGlass'
        let uv=null
        if(glass){
          const p=h.object.worldToLocal(h.point.clone()),{min,max}=h.object.geometry.boundingBox
          uv=new T.Vector2((p.x-min.x)/(max.x-min.x),(p.y-min.y)/(max.y-min.y))
        }
        result={id:s.id,distance:h.distance,glass,uv,z:h.point.z}
      }
    }
    return result
  }
  function grab(hit,rc){
    const s=states.get(hit.id)
    if(!s)return null
    if(single&&hit.id!==single.id){const prev=single.id;cancelTap();toggle(prev)}
    const startX=at(rc.ray,hit.z),fraction=s.x
    place(s,s.x)
    return raycast=>{
      cancelTap()
      const dx=at(raycast.ray,hit.z)-startX
      place(s,fraction+dx/s.delta.x)
    }
  }
  function update(dt){
    for(const [id,s] of states){
      if(s.t>=1||manual.has(id)||manual.has(s.name))continue
      s.t=Math.min(1,s.t+dt/s.duration)
      const t=s.t
      s.x=s.from+(s.to-s.from)*t*t*t*(10+t*(-15+6*t))
      if(t===1){s.x=s.to;if(s.docking)snapSound(s);s.docking=false}
      render(s);ctx.wake()
    }
  }
  return {has,openness,set,toggle,hit,grab,release,tap,update,get:id=>mean(id,'x'),isOpen:id=>mean(id,'to')>=.5,
    dispose(){cancelTap();for(const f of off)f()}}
}

