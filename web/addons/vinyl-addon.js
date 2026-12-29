import {albumPrint,createAlbumProjection} from './vinyl-glass.js'
import {fetchWithRetry} from '../network.js'
import {createVinylPicker} from './vinyl-picker.js?v=8.7b5'
import {tracks} from '../config.js?v=7.4'

const TAU=2*Math.PI
const clamp=n=>Math.max(0,Math.min(1,n))
const smooth=t=>(t=clamp(t),t*t*(3-2*t))
const ramp=(t,a,b)=>smooth((t-a)/(b-a))
const damp=(v,end,t)=>end+(v-end)*Math.exp(-t)
const defaultAlbum='FVS-SAKREC'
const albumPath=new URL('../vinyls.json?v=8.7b21.lp1',import.meta.url)
const field={base:[.013,.016,.025],sunset:[.83,.554,.376],night:[.065,.132,.29],
  lamp:[.132,.074,.035],crt:[.029,.052,.062],gal:[.338,.258,.19]}

export function install(room){
  let ctx,T,deck,slots,picker,center,top,show,face,flat,Y,negZ,armLift,homeSpin,stage
  let projection
  let current=null, job=null, active=false, disposed=false, spin=0, speed=0, cue=0
  let rimDepth,manualDisc=false, manualArm=false, ticket=0
  const rows=new Map(),reserved=new Set()
  const status={items:[],currentId:null,targetId:null,phase:'idle',progress:0,playing:false}
  const at=xyz=>new T.Vector3(...xyz)
  const point=(x,y,z)=>new T.Vector3(x,y,z)
  const copy=(to,from)=>{to.position.copy(from.position);to.quaternion.copy(from.quaternion)}
  const refresh=()=>{
    status.currentId=current?.data.id??null
    status.targetId=job?.next.data.id??null
    status.playing=!ctx.player.state.paused
    picker?.update(status)
  }
  const refreshLibrary=()=>{
    status.items=[...rows.values()].map(r=>r.data).sort((a,b)=>a.slotIndex-b.slotIndex)
    refresh()
  }
  function part(id){
    if(id==='vinylDisc')return current?.disc
    if(id==='vinylLabel')return current?.paper?.node
    return null
  }
  function getState(){
    return {currentId:status.currentId,targetId:status.targetId,phase:status.phase,progress:status.progress,
      phaseProgress:job?.t??0,playing:status.playing,rpm:Math.abs(speed)*60/TAU,slot:current?.data.slotIndex}
  }
  let inspection=null,hand
  function pickerSelect(id){
    if(!hand||job||inspection||manualDisc||manualArm||!rows.has(id))return false
    picker?.close()
    return hand.open('vinyl:'+id)
  }
  function handRecord(record,size){
    const {data,sleeve,disc}=record,carrier=new T.Group()
    // Keep the record exactly between the two inner leaves. Even a 2 mm
    // vertical offset would clip through the upper fold on the 7-inch EP.
    const radius=record.diameter*.5,reveal=record.diameter/3
    carrier.name='Jacket in hand / '+data.id
    carrier.position.copy(record.base);carrier.quaternion.copy(record.q)
    ctx.scene.add(carrier);carrier.updateMatrixWorld(true)
    let jacket,pressing,request=false,showDisc=true,showSlip=true
    function play(){
      if(request||hand.phase!=='held')return false
      ctx.player.unlock(track(record)).catch(()=>{})
      request=true
      hand.close()
      return true
    }
    const off=hand.register('vinyl:'+data.id,{
      root:carrier,homeMatrix:carrier.matrixWorld.toArray(),pick:false,case3d:true,size:size.y,fitHeight:.646,fitRatio:1+reveal/size.y,
      label:data.title,subheading:data.sizeInch+'″　'+(data.rpm===45?'45':'33⅓')+' RPM　·　点唱片播放',
      exit:record.up.toArray().map(x=>x*.39),clearAt:.345,tilt:[-.061,-.143],
      onOpen(){
        request=false;inspection=record
        showSlip=sleeve.visible;showDisc=disc.visible
        jacket=sleeve.clone();pressing=disc.clone()
        for(const entry of [jacket,pressing]){
          entry.position.set(0,0,0);entry.quaternion.identity();entry.visible=true
          carrier.add(entry)
        }
        sleeve.visible=false;disc.visible=false;record.hover=false
        room.sfxAPI?.play('sleeve')
      },
      onProgress(value){
        if(!pressing)return
        const t=T.MathUtils.smoothstep(value,.26,.96)
        jacket.position.x=-.5*reveal*t
        pressing.position.set((.5*size.x-radius+.5*reveal)*t,0,0)
      },
      onTap(hit){
        let o=hit.object
        while(o&&o!==carrier&&o!==pressing)o=o.parent
        return o===pressing&&play()
      },
      onKey:key=>key==='Enter'&&play(),
      onStep:n=>{
        const list=status.items,i=list.findIndex(v=>v.id===data.id)
        if(!request)hand.cycle('vinyl:'+list[(i+n+list.length)%list.length].id)
      },
      onClose(){
        carrier.clear();pressing=jacket=null;inspection=null
        sleeve.visible=showSlip;disc.visible=showDisc
        if(request&&!disposed)select(data.id).catch(e=>ctx.notify(e.message))
        request=false
      }
    })
    record.leaveHand=()=>{off();carrier.removeFromParent()}
    record.playInHand=play
  }
  // The front five bins are raised to clear the wooden lip. Extra registrations
  // may occupy a second channel on the same support, never the same plane.
  function reserve(data){
    const w=data.sizeInch
    const candidates=slots.filter(s=>s.sizeInch===w&&(data.slotIndex==null||s.slotIndex===data.slotIndex))
    const shifts=data.slotOffset!=null?[data.slotOffset]:[0,.008,-.008]
    for(const offset of shifts){
      if(!Number.isFinite(offset)||Math.abs(offset)>.015)throw Error('无效的唱片间距')
      for(const slot of candidates){
        if(offset<0&&slot.clearance.back < -offset)continue
        if([...reserved].some(key=>key.startsWith(slot.slotIndex+':')&&Math.abs(Number(key.split(':')[1])-offset)<.005))continue
        const index=slot.slotIndex+':'+offset
        if(!reserved.has(index)){
          reserved.add(index)
          return {index,slot,offset}
        }
      }
    }
    throw Error('没有可用的同尺寸唱片槽位')
  }
  async function add(data){
    if(disposed)throw Error('唱片组件已卸载')
    const {id,title,model,sizeInch,rpm}=data
    if(!id||!title||!model||!Number.isFinite(rpm)||![7,10,12].includes(sizeInch)||![33.3,100/3,45].some(v=>Math.abs(rpm-v)<.015))throw Error('请检查唱片编号、尺寸与转速')
    if(rows.has(id)||reserved.has('id:'+id))throw Error('唱片编号重复 '+id)
    const {index,slot,offset}=reserve(data)
    reserved.add('id:'+id)
    let root
    try{
      root=await ctx.loadModel(model)
      if(disposed)throw Error('唱片组件已卸载')
      const sleeve=root.getObjectByName('Sleeve'),disc=root.getObjectByName('Disc')
      if(!sleeve||!disc||disc.parent!==root||sleeve.parent!==root)throw Error('模型须有独立的 Disc 和 Sleeve 节点')
      const size=new T.Box3().setFromObject(sleeve).getSize(point(0,0,0))
      const ds=new T.Box3().setFromObject(disc).getSize(point(0,0,0))
      if(size.x>slot.sleeveSize[0]+.0004 || size.y>slot.sleeveSize[1]+.0004 || size.z>slot.maxThickness ||
          Math.abs(ds.x-slot.discDiameter)>.0006||ds.z>.0023)throw Error('实物尺寸与插槽不符 '+id)
      root.userData.groupId='recordLibrary'
      const record={data:Object.freeze({...data,slotIndex:slot.slotIndex}),sleeve,disc,root,slot,index,
        q:new T.Quaternion().setFromRotationMatrix(new T.Matrix4().fromArray(slot.matrixWorld)),
        base:at(slot.position).addScaledVector(at(slot.right).cross(Y).normalize(),offset),
        up:at(slot.pullDirection),rise:0,hover:false,bodies:[],custom:null}
      record.clear=record.base.clone().addScaledVector(record.up,(.455-slot.bottomCenter[1])/record.up.y)
      record.pulled=record.clear.clone().add(point(-.187,.026,-.023))
      const mouth=point(1,0,0).applyQuaternion(face)
      record.diameter=ds.x
      record.out=show.clone().addScaledVector(mouth,(size.x+ds.x)*.5+.025)
      // Continue away from the lip before changing orientation. In reverse
      // the disc is already parallel to the jacket when it meets the bag.
      record.guide=record.out.clone().addScaledVector(mouth,.116)
        .addScaledVector(point(0,0,1).applyQuaternion(face),.235)
        .addScaledVector(Y,.25)
      record.center=center.clone()
      record.center.y=deck.discRestY+ds.z*.5
      disc.userData.groupId='turntable'
      disc.pivot=record.center.clone()
      disc.axis=Y.clone()
      disc.traverse(node=>{
        if(!node.isMesh)return
        const mat=node.material,role=mat.userData.surface
        const layer={node,mat,original:mat.map,color:mat.color.clone(),side:mat.side}
        if(role==='vinylLabel'){
          record.paper=layer
          layer.uv=node.geometry.attributes.uv
          node.userData.groupId='turntable'
          node.pivot=disc.pivot;node.axis=disc.axis
        }
        if(role==='vinyl'||role==='vinylEdge')record.bodies.push(layer)
      })
      root.traverse(node=>{
        if(!node.isMesh)return
        const map=node.material.map
        if(node.material.userData.surface==='antistatic')node.material.depthWrite=false
        if(map)map.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
      })
      record.print=albumPrint(record)
      ctx.applyRoomLighting(root,field)
      sleeve.position.copy(record.base);sleeve.quaternion.copy(record.q)
      copy(disc,sleeve)
      ctx.scene.add(root)
      rows.set(id,record)
      // A transparent paper window still accepts a click on its enclosed disc.
      const spec={label:title+' · '+sizeInch+'″ · '+(rpm===45?'45':'33⅓')+' RPM',
        onHover:yes=>{record.hover=yes;ctx.wake()},onClick:()=>pickerSelect(id)}
      record.off=ctx.registerPick('sleeve:'+id,sleeve,spec)
      record.pickDisc=mounted=>{
        record.offDisc?.()
        record.offDisc=ctx.registerPick('pressing:'+id,disc,{
          label:mounted?title+' · 拿起唱片':spec.label,
          onHover:yes=>{if(!mounted)spec.onHover(yes)},
          onClick:()=>{if(!job){pickerSelect(id)}}})
      }
      record.pickDisc(false);handRecord(record,size)
      return record
    }catch(e){
      reserved.delete(index)
      if(root)ctx.disposeModel(root)
      throw e
    }finally{reserved.delete('id:'+id)}
  }
  async function register(data){
    const record=await add(data)
    if(!current){current=record;current.pickDisc(true);seat(current)}
    refreshLibrary()
    ctx.wake()
    return record.data
  }
  function remove(record){
    record.leaveHand?.();record.off();record.offDisc()
    resetStyle(record)
    reserved.delete(record.index)
    rows.delete(record.data.id)
    ctx.disposeModel(record.root)
  }
  function unregister(id){
    const record=rows.get(id)
    if(!record||record===current||record===inspection||job)return false
    remove(record);refreshLibrary();ctx.wake()
    return true
  }
  function seat(r){
    r.disc.position.copy(r.center)
    r.disc.quaternion.setFromAxisAngle(Y,spin).multiply(flat)
  }
  function drive(dt,pose,manual){
    if(!current||!active)return
    const audio=ctx.player.state
    // Only the lead-in is allowed to spin during a changeover.
    const playing=inspection===current?false:job?status.phase==='start':!audio.paused
    const target=playing?TAU*current.data.rpm/60:0
    const k=playing?8:10
    const v=damp(speed,target,k*dt)
    spin=(spin-target*dt-(speed-v)/k)%TAU
    speed=Math.abs(v-target)<.0008?target:v
    const platter=pose('platter',spin)
    const free=!manual.has('turntable')&&!manual.has('vinylDisc')&&!manualDisc
    if(free&&(!job||status.phase==='stop'||status.phase==='start')){
      if(platter)current.disc.quaternion.copy(platter.quaternion).multiply(flat)
    }
    cue=clamp(cue+(playing?1:-1)*dt/(playing?1:.69))
    const t=manualDisc?0:cue
    const yaw=T.MathUtils.lerp(deck.parkYaw,deck.leadInAngles[current.data.sizeInch],ramp(t,.09,.76))
    const arm=pose('tonearm',yaw)
    const pitch=T.MathUtils.lerp(deck.parkPitch,deck.playPitch,ramp(t,.67,1))+.021*Math.sin(Math.PI*t)
    if(arm)arm.quaternion.multiply(armLift.setFromAxisAngle(negZ,pitch))
    manualArm=manual.has('turntable')||manual.has('tonearm')||manual.has('platter')||manual.has('vinylDisc')
  }
  function track(r){
    const k=r.data.trackId
    if(Number.isInteger(k)&&tracks[k])return k
    const i=tracks.findIndex(t=>t.title===k||(t.id!=null&&t.id===k))
    return i<0?(tracks[r.data.fallbackIndex]?r.data.fallbackIndex:0):i
  }
  function select(id){
    if(room.inspectAPI?.active)return Promise.resolve(false)
    const next=rows.get(id)
    if(!next)return Promise.reject(Error('找不到唱片 '+id))
    if(job)return job.next===next?job.done:Promise.resolve(false)
    if(manualDisc||manualArm)return Promise.reject(Error('请先归还由插件接管的唱片或唱臂'))
    if(current===next){
      if(ctx.player.state.paused||ctx.player.state.recordId!==id)return ctx.player.playRecord().then(()=>!ctx.player.state.paused)
      return Promise.resolve(true)
    }
    picker?.close()
    ctx.player.unlock(track(next)).catch(()=>ctx.notify('请允许播放声音'))
    const wasPlaying=!ctx.player.state.paused||ctx.player.state.loading
    if(wasPlaying)ctx.player.toggle()
    let resolve
    const done=new Promise(ok=>{resolve=ok})
    const stages=[['stop',(wasPlaying||cue>.02||speed>.02) ? .89 : .42],['return',2.28],['show',1.26],
      ['extract',.83],['land',1.5],['start',1.21]]
    job={next,old:current,done,resolve,stages,total:stages.reduce((n,r)=>n+r[1],0),
      elapsed:0,t:0,stage:0,progress:0,returnQ:current.disc.quaternion.clone(),played:false}
    current.disc.visible=true
    status.phase='stop'
    // The whole handling arc fits between the LP bin and the lowered lid.
    const aspect=ctx.camera.aspect
    ctx.focusView(2.055,-.41,Math.max(48,Math.min(95,2*Math.atan(.526/aspect)*180/Math.PI)))
    refresh();ctx.wake()
    return done
  }
  function idle(r,dt){
    const wanted=r.hover&&!job ? .035 : 0
    r.rise=damp(r.rise,wanted,16*dt)
    if(Math.abs(r.rise-wanted)<.00002)r.rise=wanted
    r.sleeve.position.copy(r.base).addScaledVector(r.up,r.rise)
    r.sleeve.quaternion.copy(r.q)
    if(r!==current)copy(r.disc,r.sleeve)
  }
  // Withdraw along the slot opening first. Only rotate the cover after it has
  // cleared the other albums and translated away from the walnut edge.
  function present(r,t){
    const sleeve=r.sleeve
    if(t<.56)sleeve.position.lerpVectors(r.base,r.clear,ramp(t,0,.56))
    else if(t<.75)sleeve.position.lerpVectors(r.clear,r.pulled,ramp(t,.56,.75))
    else sleeve.position.lerpVectors(r.pulled,show,ramp(t,.75,1))
    sleeve.quaternion.slerpQuaternions(r.q,face,ramp(t,.75,1))
    r.rise=0
  }
  function escapeSleeve(r,t){
    r.disc.position.lerpVectors(show,r.out,smooth(t))
    r.disc.quaternion.copy(face)
  }
  function fly(r,t,flatQ){
    // The last 15 cm are strictly axial, including the spindle and mat.
    const d=r.disc
    if(t<.76){
      const x=ramp(t,0,.76)
      stage.v0.lerpVectors(r.out,r.guide,x)
      stage.v1.lerpVectors(r.guide,stage.b,x)
      stage.v2.lerpVectors(stage.b,top,x)
      stage.v0.lerp(stage.v1,x)
      stage.v1.lerp(stage.v2,x)
      d.position.copy(stage.v0.lerp(stage.v1,x))
      d.quaternion.slerpQuaternions(face,flatQ,ramp(t,.24,.70))
    }else{
      d.position.lerpVectors(top,r.center,ramp(t,.76,1))
      d.quaternion.copy(flatQ)
    }
  }
  function advance(dt){
    const j=job,old=j.old,next=j.next
    const [phase,duration]=j.stages[j.stage]
    status.phase=phase
    j.elapsed=Math.min(duration,j.elapsed+dt)
    const t=j.t=j.elapsed/duration
    status.progress=(j.progress+j.elapsed)/j.total
    for(const r of rows.values()){
      if(r!==old&&r!==next)idle(r,dt)
    }
    if(phase==='stop'){
      idle(old,dt);idle(next,dt)
      j.returnQ.copy(old.disc.quaternion)
    }else if(phase==='return'){
      // Fetch the empty sleeve while raising the old record from its spindle.
      present(old,t<.68?ramp(t,0,.34):1-ramp(t,.68,1))
      if(t<.45)fly(old,1-ramp(t,0,.45),j.returnQ)
      else if(t<.68)escapeSleeve(old,1-ramp(t,.45,.68))
      else copy(old.disc,old.sleeve)
    }else if(phase==='show'){
      present(next,ramp(t,0,.84))
      copy(next.disc,next.sleeve)
    }else if(phase==='extract'){
      escapeSleeve(next,t)
    }else if(phase==='land'){
      fly(next,t,homeSpin)
      present(next,1-ramp(t,.06,.96))
      if(t>=1){old.pickDisc(false);current=next;current.pickDisc(true);seat(next)}
    }else if(phase==='start'){
      if(!j.played&&t>=.65){
        j.played=true
        ctx.player.cueRecord(next.data,track(next),true)
      }
    }
    if(t>=1){
      j.progress+=duration
      j.stage++;j.elapsed=0;j.t=0
      if(j.stage===j.stages.length){
        job=null;status.phase='idle';status.progress=0
        j.resolve(true)
      }else{
        status.phase=j.stages[j.stage][0]
        if(status.phase==='return')speed=0
        if(status.phase==='land')homeSpin.setFromAxisAngle(Y,spin).multiply(flat)
      }
    }
  }


  // Older plug-ins can still change the active surface or claim its animation.
  function replaceLabel(r,texture){
    const paper=r.paper
    if(!paper)return false
    const {node,mat,original,uv}=paper
    if(texture){
      const geom=node.geometry,pos=geom.attributes.position
      if(!paper.customUV){
        let radius=0
        for(let i=0;i<pos.count;i++)radius=Math.max(radius,Math.hypot(pos.getX(i),pos.getY(i)))
        const coords=new Float32Array(pos.count*2)
        for(let i=0;i<pos.count;i++){
          coords[2*i]=.5+pos.getX(i)/(2*radius)
          coords[2*i+1]=.5-pos.getY(i)/(2*radius)
        }
        paper.customUV=new T.BufferAttribute(coords,2)
      }
      texture.flipY=false
      texture.colorSpace=T.SRGBColorSpace
      texture.needsUpdate=true
      geom.setAttribute('uv',paper.customUV)
    }else if(uv)node.geometry.setAttribute('uv',uv)
    mat.map=texture||original;mat.needsUpdate=true
    r.custom?.dispose();r.custom=texture
    return true
  }
  async function setVinylLabel(source=null){
    const r=current, serial=++ticket
    if(!r?.paper||job)return false
    const texture=!source?null:source.isTexture?source.clone():await new T.TextureLoader().loadAsync(new URL(source,document.baseURI).href)
    if(serial!==ticket||disposed||current!==r||job){texture?.dispose();return false}
    replaceLabel(r,texture);ctx.wake()
    return true
  }
  function dye(r,color,opacity=1){
    if(!Number.isFinite(opacity)||opacity<0||opacity>1)throw new RangeError('透明度应在 0 和 1 之间')
    for(const b of r.bodies){
      const m=b.mat
      if(color==null)m.color.copy(b.color)
      else m.color.set(color)
      m.map=color==null?b.original:null
      m.transparent=color!=null&&opacity<1
      m.opacity=color==null?1:opacity
      m.side=m.transparent?T.FrontSide:b.side
      m.depthWrite=!m.transparent
      m.needsUpdate=true
    }
    ctx.wake()
    return true
  }
  function resetStyle(r){
    if(r.custom)replaceLabel(r,null)
    dye(r,null)
  }
  function restoreVinyl(){
    if(!current||job)return false
    current.root.add(current.disc)
    current.disc.visible=true
    current.disc.scale.setScalar(1)
    manualDisc=false
    ctx.partAPI.setAuto('vinylDisc',true)
    seat(current);ctx.wake()
    return true
  }
  function takeVinyl(){
    if(!current||job)return null
    manualDisc=true
    const arm=ctx.partAPI.getPart('tonearm')
    if(arm&&!manualArm)arm.quaternion.setFromAxisAngle(Y,deck.parkYaw).multiply(armLift.setFromAxisAngle(negZ,deck.parkPitch))
    ctx.wake()
    return current.disc
  }
  function dispose(){
    disposed=true;active=false;ticket++
    if(job)job.resolve(false)
    job=null
    projection?.dispose()
    picker?.dispose()
    if(rimDepth)ctx.disposeModel(rimDepth)
    if(current&&manualDisc)current.root.add(current.disc)
    for(const r of [...rows.values()])remove(r)
    ctx.setVinylAPI(null)
  }
  // Only refine depth over the compartment itself. The 512-pixel depth
  // map is retained elsewhere. Reset the rear boundary, then rasterise the
  // original tray lips per MSAA sample, without adding a second colour layer.
  function makeCrateDepth(slot){
    const g=new T.Group(),R=at(slot.right),N=R.clone().cross(Y).normalize()
    g.name='LP crate · depth only'
    g.position.copy(at(slot.frontLip[0])).lerp(at(slot.frontLip[1]),.5)
    g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(R,Y,N))
    const fit=slot.innerWidth/.323
    const wall=new T.MeshBasicMaterial({colorWrite:false,depthWrite:true})
    const inside=wall.clone()
    inside.side=T.BackSide;inside.depthFunc=T.AlwaysDepth
    function stop(width,height,depth,x,y,z,back=false){
      const o=new T.Mesh(new T.BoxGeometry(width*fit,height*fit,depth*fit),back?inside:wall)
      o.renderOrder=back?-16:-15
      o.position.set(x*fit,y*fit,z*fit)
      g.add(o)
    }
    // Local origin is the rear upper edge of the front board. Values are
    // taken from studio/keepsakes.py before its uniform room fit.
    stop(.342,.276,.298,0,-.093,-.1455,true)
    stop(.347,.224,.019,0,-.112,.0095)
    for(const sign of [-1,1])for(let i=0;i<3;i++)
      stop(.017,.052,.291,sign*.17,.049+.058*i-.234,-.1455)
    ctx.scene.add(g)
    return g
  }
  async function init(c){
    ctx=c;T=c.THREE
    hand=await c.inspectReady
    const meta=c.meta
    projection=createAlbumProjection(c,room)
    deck=meta.vinylTurntable;slots=meta.vinylCrateSlots
    Y=point(0,1,0);negZ=point(0,0,-1)
    center=at(deck.discCenter)
    top=center.clone().addScaledVector(Y,.158)
    flat=new T.Quaternion().setFromAxisAngle(Y,-Math.PI/2).multiply(new T.Quaternion().setFromAxisAngle(point(1,0,0),-Math.PI/2))
    homeSpin=flat.clone();armLift=new T.Quaternion()
    show=point(.742,.638,.449)
    const normal=at(meta.origin).sub(show).normalize()
    const right=Y.clone().cross(normal).normalize()
    face=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(right,normal.clone().cross(right),normal))
    stage={v0:point(0,0,0),v1:point(0,0,0),v2:point(0,0,0),b:point(.938,1.107,-.043)}
    rimDepth=makeCrateDepth(slots[0])
    picker=createVinylPicker({select:pickerSelect,songs:id=>ctx.player.recordSongs(id)})
    const res=await fetchWithRetry(albumPath,{cache:'no-cache'})
    if(!res.ok)throw Error('无法载入唱片清单')
    const data=await res.json()
    await ctx.player.ready
    const results=await Promise.allSettled(data.map(add))
    if(disposed)return
    for(const r of results)if(r.status==='rejected')ctx.notify('唱片未装载 · '+r.reason.message)
    const sorted=data.map(item=>rows.get(item.id)).filter(Boolean)
    current=rows.get(defaultAlbum)??sorted[0]??null
    if(current){current.pickDisc(true);seat(current);c.player.cueRecord(current.data,track(current))}
    // Replace only the coarse crate pick plane with the physical front board, so it never intercepts a sleeve.
    const [left,rightLip]=slots[0].frontLip
    const bottom=pt=>[pt[0],slots[0].floorY-.01,pt[2]]
    c.registerHotspot('vinylcrate',{quad:[left,rightLip,bottom(rightLip),bottom(left)],label:'黑胶唱片箱 · 选唱片',onClick:()=>picker.open()})
    c.setVinylAPI({
      get projection(){return projection.status},
      getTracks:(id=current?.data.id)=>ctx.player.recordSongs(id).map(({src,...t})=>({...t,available:!!src})),
      playTrack:key=>!job&&current?ctx.player.playTrack(ctx.player.state.album.songs.findIndex(t=>t.trackId===key)):Promise.resolve(false),
      list:()=>status.items.map(r=>({...r})),getState,select,register,unregister,part,drive,
      inspect:pickerSelect,playInspected:()=>inspection?.playInHand()||false,
      open:()=>picker.open(),close:()=>picker.close(),
      getRecord:id=>{const r=rows.get(id);return r?{disc:r.disc,sleeve:r.sleeve,slot:r.slot}:null},
      setVinylLabel,restoreVinyl,takeVinyl,
      setVinylColor:(color=null,opacity=1)=>current&&!job?dye(current,color,opacity):false,
      setVinylVisible:(show=true)=>{if(!current||job)return false;current.disc.visible=!!show;c.wake();return true},
      resetVinyl:()=>{if(!restoreVinyl())return false;ticket++;resetStyle(current);return true}
    })
    active=true
    refreshLibrary()
  }
  function update(dt,state){
    if(!active)return
    if(job){advance(dt);ctx.wake()}
    else for(const r of rows.values())idle(r,dt)
    const onPlatter=current?.disc.visible&&!manualDisc&&inspection!==current&&
      (!job||status.phase==='start'&&job.played)
    projection.update(dt,onPlatter?current:null,state.level)
    refresh()
  }
  room.registerAddon('vinyl',{init,update,dispose})
}


