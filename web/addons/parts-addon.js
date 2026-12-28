// All transforms in scene.json are already in Three.js metres. A piece node's
// origin is its hinge, so no object-centre rebasing or world offset is needed.
import {createClimate} from './climate.js?v=8.7b5'
import {createSliders} from './sliders.js?v=8.7b6'
import {faceSeat} from './fan-facing.js?v=8.7b4'
import {finishSashes} from './sash-finish.js?v=8.7b14'
import {fitOrgelComb} from './orgel-comb.js?v=144'
const TURN = 2 * Math.PI
const damp = (x, goal, dt, rate) => goal + (x-goal)*Math.exp(-dt*rate)

// The site's single FFT is a mix, not two independent channel analysers.
// Emphasise low and middle frequencies differently on the two mechanical dials.
function level(bins, start, end) {
  if (!bins?.length) return 0
  let power = 0
  const stop = Math.min(end, bins.length)
  for (let i=start; i<stop; i++) power += bins[i]*bins[i]
  return Math.min(1, Math.sqrt(power / Math.max(1, stop-start)) / 173)
}

// Trim the lower 12% in the pointer's own axis, leaving both its pivot and
// its reading at the printed scale intact. The pivot sits below the window.
function trimNeedle(node,T) {
  const {panel,restAngle}=node.userData.part
  const [tl,tr,,bl]=panel.map(v=>new T.Vector3().fromArray(v))
  const up=tl.clone().sub(bl).normalize(), right=tr.sub(tl).normalize()
  const dir=up.multiplyScalar(Math.cos(restAngle)).addScaledVector(right,-Math.sin(restAngle))
  const point=new T.Vector3()
  node.traverse(mesh=>{
    if(!mesh.isMesh)return
    const g=mesh.geometry, p=g.attributes.position
    let tip=-Infinity
    for(let i=0;i<p.count;i++)tip=Math.max(tip,point.fromBufferAttribute(p,i).dot(dir))
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i)
      point.addScaledVector(dir,.12*(tip-point.dot(dir)))
      p.setXYZ(i,point.x,point.y,point.z)
    }
    p.needsUpdate=true
    g.computeBoundingBox()
    g.computeBoundingSphere()
  })
}

export function install(room) {
  let climate,sliders,releaseFan,comb
  let ctx, ready = false, disposed = false
  const roots = new Map(), parts = new Map(), manual = new Set()
  let fanOn = false, fanRate = 0, fanAngle = 0
  let clock = 0
  let left = 0, right = 0
  const airflow={open:0,sides:[0,0],cool:0,fan:0,phase:0,strength:0}
  const windField=Object.assign(airflow,{outdoorBreeze:0,gust:0,drift:0,angle:0,flutter:0,paperAngle:0,velocity:0,lag:0,rings:0,taps:0,area:0})
  let lastRing=-Infinity,rain=0,hingeOffset, anchor, hingeA, hingeB
  const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')

  // A tap injects angular momentum into the current motion. It never
  // resets the pendulum or waits for the previous swing to finish.
  function pluck(){
    const w=windField,sign=Math.abs(w.angle)>.16 ? -Math.sign(w.angle) : Math.sign(w.velocity)||1
    const impulse=sign*(reduced?.matches ? .125 : .63)
    w.velocity=Math.max(-1.18,Math.min(1.18,w.velocity+impulse))
    w.lag+=.28*impulse
    w.taps++
    room.sfxAPI?.play('windchime',.94)
    lastRing=clock
  }

  const getPart = id => parts.get(({leftSash:'innerLeft',rightSash:'innerRight',leftPanel:'leftDoor',rightPanel:'rightDoor'})[id]||id) ?? roots.get(id) ?? ctx?.vinylAPI?.part(id) ?? null
  const group = id => getPart(id)?.userData.groupId
  function isRunning(id) {
    if (!ready) return false
    switch (group(id)) {
      case 'turntable':return !ctx.player.state.paused
      case 'amp':return !!room.hifiAPI?.power
      case 'window':
      case 'door':return sliders.isOpen(id)
      case 'ac':
      case 'planetarium':return climate.isRunning(group(id))
      case 'fan': return fanOn
      case 'musicbox': return !!room.musicboxAPI?.running
      case 'windchime': return !reduced?.matches||Math.abs(windField.angle)+Math.abs(windField.velocity)>.003
      case 'gachapon': return !!room.gachaponAPI?.spinning
      default: return false
    }
  }
  function toggle(id) {
    if (!ready) return false
    const name = group(id)
    switch (name) {
      case 'turntable': ctx.player.toggleRecord(); break
      case 'amp':return room.hifiAPI?.toggleAmp()??false
      case 'window':
      case 'door':sliders.toggle(id);break
      case 'planetarium':
      case 'ac':climate.toggle(name);break
      case 'fan': fanOn=!fanOn; break
      case 'musicbox':room.musicboxAPI?.toggle();break
      case 'windchime': pluck(); break
      case 'gachapon':
        return room.gachaponAPI?.turn()??false
      default: return false
    }
    ctx.wake()
    return isRunning(name)
  }
  // Add-ons can claim one mechanism or an entire assembly before driving it.
  function setAuto(id, enabled=true) {
    if (!getPart(id)) return false
    if (enabled) manual.delete(id)
    else manual.add(id)
    ctx.wake()
    return true
  }
  function pose(id, angle) {
    const node = parts.get(id)
    if (!node || manual.has(id) || manual.has(node.userData.groupId)) return null
    node.quaternion.setFromAxisAngle(node.axis, angle)
    return node
  }

  // Keep existing extensions source compatible when the active LP changes.
  const vinylMethod = key => (...args)=>ctx?.vinylAPI?.[key]?.(...args)??false

  function dispose() {
    if (disposed) return
    disposed = true
    ready = false
    climate?.dispose();sliders?.dispose();releaseFan?.()
    for (const root of roots.values()) {
      root.removeFromParent()
      ctx.disposeModel(root)
    }
    roots.clear()
    parts.clear()
    manual.clear()
  }

  async function init(context) {
    ctx = context
    const T = ctx.THREE
    const vec = a => new T.Vector3().fromArray(a)
    try {
      await Promise.all(Object.values(ctx.meta.animatedParts).map(async data => {
        const root = await ctx.loadModel(data.model)
        if (disposed) { ctx.disposeModel(root); return }
        roots.set(data.id, root)
        root.userData.part = data
        root.userData.groupId = data.id
        for (const piece of Object.values(data.pieces)) {
          const node = root.getObjectByName(piece.id)
          if (!node || parts.has(piece.id)) throw new Error('缺失或重复的动件 '+piece.id)
          node.userData.part = piece
          node.userData.groupId = data.id
          node.pivot = vec(piece.pivot)
          node.axis = vec(piece.axis).normalize()
          parts.set(piece.id, node)
        }
        if(data.id==='musicbox')comb=fitOrgelComb(T,root)
        if(data.id==='fan')releaseFan=faceSeat(ctx,root)
        if(data.id==='window')finishSashes(T,root)
        if(!data.inspectable)ctx.applyRoomLighting(root, data.lighting)
        ctx.scene.add(root)
      }))
      if (disposed) return
      for(const id of ['vuLeft','vuRight'])trimNeedle(getPart(id),T)
      // Both nodes share the cord's upper anchor. Compensate the extra rotation
      // of the paper at its hinge, so the strip never separates from the cord.
      const paper = getPart('tanzaku')
      anchor = paper.position.clone()
      hingeOffset = vec(paper.userData.part.hinge ?? paper.userData.part.pivot).sub(paper.pivot)
      hingeA = new T.Vector3()
      hingeB = new T.Vector3()
      ready = true
      sliders=createSliders(ctx,getPart,manual,s=>room.sfxAPI?.play('railEnd',.56,.4*Math.sign(s.start.x)))
      airflow.open=sliders.get('window')
      airflow.sides=[sliders.get('leftSash'),sliders.get('rightSash')]
      const api={getPart,toggle,isRunning,setAuto,airflow,windField,railHit:sliders.hit,grabRail:sliders.grab,releaseRail:sliders.release,railTap:sliders.tap,
        get comb(){return comb?.status??null},
        setOpen(id,value=true){
          if(sliders.has(id))return sliders.set(id,value)
          if(id==='ac'||id==='planetarium')return climate.set(id,!!value)
          return false
        },
        getOpen(id){return sliders.has(id)?sliders.get(id):Number(isRunning(id))},
        setSashes(left,right=left,outerLeft=0,outerRight=0){
          sliders.set('outerLeft',outerLeft);sliders.set('outerRight',outerRight)
          sliders.set('innerLeft',left);return sliders.set('innerRight',right)
        }
      }
      for(const key of ['setVinylLabel','setVinylColor','setVinylVisible','takeVinyl','restoreVinyl','resetVinyl'])
        api[key]=vinylMethod(key)
      ctx.setPartAPI(api);room.windField=windField
      climate=createClimate(ctx,getPart,pose)
      ctx.wake()
    } catch (e) {
      dispose()
      throw e
    }
  }

  function update(dt, state) {
    if (!ready || !(dt>0) || !Number.isFinite(dt)) return
    clock += dt
    sliders.update(dt)
    climate.update(dt,state)
    const audio = ctx.player.state
    const playing = !audio.paused
    // A single motor drives the removable disc and this cabinet's bare hub.
    ctx.vinylAPI?.drive(dt,pose,manual)
    const low = playing ? level(audio.bins,1,14) : 0
    const mid = playing ? level(audio.bins,10,62) : 0
    const vuL = playing ? .67-1.30*(.80*low+.20*mid)-getPart('vuLeft').userData.part.restAngle : 0
    const vuR = playing ? .67-1.30*(.28*low+.72*mid)-getPart('vuRight').userData.part.restAngle : 0
    left = damp(left,vuL,dt,vuL<left ? 21 : 8)
    right = damp(right,vuR,dt,vuR<right ? 19 : 7.5)
    pose('vuLeft',left)
    pose('vuRight',right)

    const speed = fanOn ? TURN*2.08 : 0
    const drag = fanOn ? 3.1 : 2.3
    const newRate = damp(fanRate,speed,dt,drag)
    fanAngle = (fanAngle+speed*dt+(fanRate-newRate)/drag) % TURN
    fanRate = newRate
    pose('blades', fanAngle)

    const motor=room.musicboxAPI?.motor
    if(motor){
      pose('key',motor.key)
      if(pose('drum',motor.drum))comb?.tick(motor.drum,motor.light)
      for(let i=1;i<=3;i++){
        const id='gear'+i,link=getPart(id)
        if(link)pose(id,(i===2?-1:1)*motor.train*32/link.userData.part.teeth)
      }
    }
    const crank = room.gachaponAPI?.crank??0
    pose('knob', crank<1 ? -TURN*crank+.027*Math.sin(6*TURN*crank) : 0)

    // Never integrate a background-tab gap into the glass or paper.
    dt=Math.min(.033,dt)
    const gap=sliders.openness(),w=windField
    w.open=gap.total;w.sides[0]=gap.left;w.sides[1]=gap.right
    w.area=gap.area
    w.cool=damp(w.cool,+climate.isRunning('ac'),dt,2.3)
    w.fan=damp(w.fan,+fanOn,dt,3.4)
    // Sea wind is continuous beyond the panes. The curtains, ivy and dust
    // receive the same gust envelope, attenuated by the actual clear opening.
    const rate=1.21
    w.phase+=dt*rate
    const t=w.phase
    rain=damp(rain,Number(!!audio.rain),dt,3.1)
    const night=state.lights.night
    const swell=.153*Math.sin(.82*t+.4)+.085*Math.sin(.371*t-1.18)+.046*Math.sin(1.53*t+1.4)
    const weather=.034*rain*Math.sin(3.13*t)+.022*night*Math.cos(1.62*t)
    w.outdoorBreeze=reduced?.matches?0:Math.max(.42,Math.min(.95,.692+swell+weather))
    w.gust=w.outdoorBreeze
    const veil=ctx.lightUniforms.curtains.value
    const inletL=gap.left*(1-.72*veil.x),inletR=gap.right*(1-.72*veil.y)
    w.throughFabric=Math.min(1,(inletL+inletR)*.5)
    w.strength=damp(w.strength,Math.min(1.28,(w.throughFabric+.67*w.cool+.63*w.fan)*w.gust),dt,3.2)
    w.drift=damp(w.drift,.47*(inletL-inletR)+w.strength*(.37*Math.sin(.8*t)+.22)+.36*w.fan,dt,3.1)
    // Semi-implicit integration, bounded time step even on a restored browser tab.
    const before=w.angle,n=Math.ceil(dt*120),h=dt/n
    const force=reduced?.matches?0:w.outdoorBreeze+.075*w.strength
    for(let j=0;j<n;j++){
      const phase=t-(n-1-j)*h*rate
      const target=force*(.143*Math.sin(2.48*phase+.25*Math.sin(.91*phase))+
        .036*Math.sin(3.69*phase+.4)+.017*Math.sin(.67*phase)+.025*w.drift)
      w.velocity+=h*(21*(target-w.angle)-(force<.05?6.5:2.65)*w.velocity)
      w.angle+=w.velocity*h
      if(Math.abs(w.angle)>.485){w.angle=Math.sign(w.angle)*.485;w.velocity*=-.1}
      w.lag+=h*(30*(w.angle+.122*force*Math.sin(3.72*phase)-w.flutter)-4.9*w.lag)
      w.flutter+=w.lag*h
    }
    if(Math.abs(before)<.15&&Math.abs(w.angle)>=.15&&clock-lastRing>4.4&&force>.6&&!manual.has('windchime')&&!manual.has('bell')){
      if(room.sfxAPI?.play('windchime',.17+.3*w.outdoorBreeze+.07*Math.abs(w.velocity)))w.rings++
      lastRing=clock
    }
    const swing=w.angle
    w.paperAngle=swing+.65*(w.flutter-swing)
    const bell = pose('bell', swing)
    const paper = pose('tanzaku', w.paperAngle)
    if (paper) {
      hingeA.copy(hingeOffset).applyQuaternion((bell||getPart('bell')).quaternion)
      hingeB.copy(hingeOffset).applyQuaternion(paper.quaternion)
      paper.position.copy(anchor).add(hingeA).sub(hingeB)
    }
  }
  room.registerAddon('parts',{init,update,dispose})
}


