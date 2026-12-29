import {fetchWithRetry,loadPrint} from '../network.js'
import {buildKit} from './puzzle-pieces.js?v=8.7b13'
import {dimensions,session,scatter,clamp,smooth,load,save,sizes,restPose} from './puzzle-state.js?v=8.7b13'
import {createHUD} from './puzzle-ui.js?v=8.7b13'

const gallery=new URL('../art/puzzle/',import.meta.url)
const reduced=matchMedia('(prefers-reduced-motion:reduce)')
const drawer='desk02'
const mix=(a,b,t)=>a+(b-a)*t
const still=()=>reduced.matches
const itemId='inori-puzzle'

// One scene graph travels between a moving drawer mount and the hand pass
// of the room's renderer. There is never a second set of printed pieces.
export function install(room){
  let ctx,T,canvas,layer,carrier,root,hud,kit,spec,S,texture,home,rests
  let ray,ndc,handPos,homePos,homeRot,turn,angles
  let art=0,level=0,list=[],revision=0,busy=false,disposed=false,active=false
  let phase='rest',flight=0,travel=0,blend=0,wonAt=0,completion=0,clock=0,initialized=false
  let guide=true,edges=false,reading=false,opener=null,grip=null,pair=null,blank=null,prevTap=0
  let zoom=1,target=1,pitch=0,yaw=0,dx=0,dy=0,adjust=false,lastOpen=false
  let reshape=0,remember=true,stamp=0
  const abort=new AbortController(),signal=abort.signal
  const listen=(el,k,f,capture=true)=>el.addEventListener(k,f,{capture,passive:false,signal})
  const sound=k=>room.sfxAPI?.play(k,.86)
  const row=()=>room.drawerAPI?.getState(drawer)
  const key=()=>list[art].id+'/'+level
  const localGames=new Map()
  const enabled=()=>active&&phase==='held'&&!busy&&!!S
  const visible=g=>!edges||g.locked||g.ids.some(i=>kit.pieces[i].edge)
  function persist(){
    if(!S)return
    const snapshot=S.snapshot()
    if(list[art].local){localGames.set(key(),snapshot);return}
    const ok=save(key(),snapshot)&&save('current',{id:list[art].id,level,guide})
    if(!ok&&remember){remember=false;ctx.notify('浏览器未允许保存，本页仍可继续拼图。')}
  }
  function refresh(){
    if(!active)return
    hud.update({title:list[art]?.title??'祈莉',level,count:kit?.pieces.length??12,pinned:S?.pinned??0,
      won:S?.game.won??false,guide,edges,best:S?.game.best||0,ms:S?.game.ms||0,reading,
      local:!!list[art]?.local,busy:busy||!S,held:phase==='held'})
  }
  function releaseKit(){
    kit?.dispose();kit=null;texture?.dispose();texture=null
    root.clear();S=null
  }
  function fit(){
    if(!S)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(S.fit(w,h))reshape=1
  }
  function orientation(){
    dx=dy=yaw=pitch=0;zoom=target=1;adjust=reading=false;prevTap=0
  }
  async function select(index,difficulty,restart=false){
    if(disposed||!list[index])return false
    const rev=++revision,item=list[index]
    cancel();persist();busy=true;refresh()
    let tex
    try{
      // Reuse the decoded image when reshuffling, even on a lost connection.
      tex=restart&&texture?texture.clone():await loadPrint(T,item.url||new URL(item.file,gallery),active?'high':'low')
      if(disposed||rev!==revision){tex.dispose();return false}
      const aspect=tex.image.width/tex.image.height
      if(!(aspect>=.55&&aspect<=2.6))throw Error('图像比例超出范围')
      tex.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
      const id=item.id+'/'+difficulty
      const snapshot=restart?null:item.local?localGames.get(id):load(id)
      const shape={...dimensions(aspect,difficulty),seed:Number.isInteger(snapshot?.seed)?snapshot.seed:Math.floor(Math.random()*2147483647),
        lighting:ctx.meta.drawers.find(d=>d.id===drawer).lighting}
      const next=buildKit(T,tex,shape),sessionData=session(shape,next,snapshot)
      sessionData.fit(canvas.clientWidth||innerWidth,canvas.clientHeight||innerHeight)
      if(restart)sessionData.game.best=S?.game.best||0
      if(!item.local)try{
        const record=Number(localStorage.getItem('natsukage.puzzle.best.v1/'+id))
        if(record>0)sessionData.game.best=record
      }catch{}
      const rest=scatter(next,shape)
      releaseKit()
      texture=tex;spec=shape;kit=next;S=sessionData;rests=rest;art=index;level=difficulty
      edges=false;orientation();completion=S.game.won?1:0;wonAt=-99
      root.add(kit.frame,kit.guide,kit.plate)
      kit.frame.position.z=-.00025;kit.guide.position.z=-.00015
      for(const p of kit.pieces)root.add(p.mesh,p.shadow)
      reshape=1;busy=false
      persist();refresh();ctx.wake()
      return true
    }catch(err){
      if(tex&&tex!==texture)tex.dispose()
      if(disposed||rev!==revision)return false
      busy=false;refresh()
      ctx.notify(item.local?'这张图片暂时无法使用，请换一张。':'暂时没能取出这幅拼图。')
      return false
    }
  }
  async function prepare(){
    const res=await fetchWithRetry(new URL('sources.json',gallery),{cache:'no-cache',signal})
    if(!res.ok)throw Error('无法读取拼图清单')
    const data=await res.json(),stored=load('current')
    list=data.images
    const initial=list.findIndex(i=>i.id===(stored?.id||data.defaultImage))
    guide=stored?.guide!==false
    const ok=await select(Math.max(0,initial),Number.isInteger(stored?.level)&&sizes[stored.level]?stored.level:0)
    if(!ok&&initial>0&&!disposed)await select(0,0)
  }
  function mount(){
    const anchor=row()?.items.find(i=>i.id===itemId)?.object
    if(!anchor)return false
    home=anchor
    if(!travel&&carrier.parent!==home)home.add(carrier)
    return true
  }
  function open(){
    if(disposed||!room.drawerAPI)return false
    if(active&&phase!=='returning')return true
    if(!active){
      opener=document.activeElement
      document.body.dataset.puzzle='open'
      hud.show(true)
      canvas.focus({preventScroll:true})
    }
    room.visits?.note('item:start')
    active=true;phase=flight?'lifting':'opening'
    room.drawerAPI.close('desk03')
    room.drawerAPI.open(drawer)
    mount();refresh();ctx.wake()
    return true
  }
  function finishReturn(){
    if(home)home.add(carrier)
    travel=flight=blend=0;phase='rest';active=false
    orientation()
    hud.show(false);delete document.body.dataset.puzzle
    canvas.style.cursor='grab'
    if(opener?.isConnected&&!opener.closest('[inert],dialog:not([open])'))opener.focus?.({preventScroll:true})
    opener=null;room.interaction?.release()
  }
  function close(){
    if(!active||phase==='returning')return
    cancel();persist()
    phase='returning';refresh();ctx.wake()
    if(!flight)finishReturn()
  }
  function dismiss(){
    if(!active||phase==='returning')return true
    if(room.eggsAPI)room.eggsAPI.closePuzzle()
    else close()
    return true
  }
  function afterWin(){
    const g=S.game
    g.ms=Math.max(1,Math.round(g.ms))
    g.best=g.best>0?Math.min(g.best,g.ms):g.ms
    if(!list[art].local)try{
      const best='natsukage.puzzle.best.v1/'+key(),old=Number(localStorage.getItem(best))
      g.best=old>0?Math.min(old,g.best):g.best
      localStorage.setItem(best,String(g.best))
    }catch{}
    room.visits?.note('item:finish')
    wonAt=clock;completion=0;edges=false
    sound('paperWin')
  }
  function doAction(k,value){
    if(k==='back')return dismiss()
    if(!enabled()||grip)return
    if(k==='next'||k==='prev')return select((art+(k==='next'?1:-1)+list.length)%list.length,level)
    if(k==='level'&&sizes[value]&&+value!==level)return select(art,+value)
    if(k==='replay')return select(art,level,true)
    if(k==='upload'){
      const files=Array.from(value||[]).filter(f=>/^image\/(png|jpeg|webp|avif)$/.test(f.type))
      if(!files.length)return
      const i=list.length
      files.forEach((f,j)=>list.push({local:true,id:'local-'+i+'-'+j,title:'我的相片 '+(j+1),url:URL.createObjectURL(f)}))
      return select(i,level)
    }
    if(k==='full'&&S.game.won){
      reading=!reading;adjust=true;target=reading?1.19:1;dx=dy=0
    }
    if(k==='guide')guide=!guide
    if(k==='edge')edges=!edges
    if(k==='tidy'){S.organize();sound('paperDrop')}
    refresh();persist();ctx.wake()
  }

  // Flight and piece positions share a single reversible parameter. Clear the
  // front of the cabinet before moving towards the viewer. All units in m.
  function travelToHand(dt){
    const state=row()
    if(phase==='opening'&&state?.progress>.96&&kit&&home)phase='lifting'
    const rate=still()?30:phase==='returning'?1/.44:1/.54
    if(phase==='lifting')flight=clamp(flight+dt*rate)
    if(phase==='returning')flight=clamp(flight-dt*rate)
    if(flight===1&&phase==='lifting'){phase='held';refresh()}
    if(!flight&&phase==='returning')finishReturn()
    travel=smooth((flight-.12)/.88)
    blend=smooth((flight-.18)/.82)
    if(!S||!home)return
    const camera=ctx.camera,{L}=S
    const floor=.00014
    homePos.set(restPose.x,floor,restPose.z)
    homeRot.setFromEuler(angles.set(-Math.PI*.5,restPose.yaw,0,'YXZ'))
    if(!travel){
      if(carrier.parent!==home)home.add(carrier)
      carrier.position.copy(homePos);carrier.position.y+=.018*smooth(flight/.12)
      carrier.quaternion.copy(homeRot);carrier.scale.setScalar(1)
      return
    }
    if(carrier.parent!==layer)layer.add(carrier)
    home.localToWorld(homePos)
    const span=L.metres*L.screenH,half=Math.tan(camera.fov*Math.PI/360)
    const reach=clamp(span/(2*half),.37,.74)
    const scale=reach*half*2/span
    const t=travel,arc=4*t*(1-t)
    handPos.set(0,0,-reach).applyQuaternion(camera.quaternion).add(camera.position)
    carrier.position.lerpVectors(homePos,handPos,t)
    carrier.position.y+=.018*(1-t)+arc*.127
    carrier.position.z+=arc*.079
    carrier.position.x-=arc*.047
    const facing=smooth((flight-.22)/.74)
    carrier.quaternion.slerpQuaternions(homeRot,camera.quaternion,facing)
    const display=.807*Math.min(L.screenW/L.bw,L.screenH/L.bh)
    carrier.scale.setScalar(mix(1,scale*mix(1,display*zoom,completion),facing))
  }
  function drawObjects(dt,lights){
    const {L,game}=S
    if(game.won)completion=still()?1:smooth((clock-wonAt-.085)/.62)
    const glow=game.won&&!still()?Math.sin(Math.PI*smooth((clock-wonAt)/.76)):0
    kit.update(lights,1-blend,glow)
    const won=game.won&&completion>.035
    kit.plate.visible=won
    const s=smooth((flight-.28)/.72),slide=smooth((flight-.35)/.65)
    const alpha=slide*(1-completion),k=reshape||still()?1:1-Math.exp(-34*dt)
    kit.frame.visible=alpha>.001;kit.frame.material.opacity=.81*alpha
    kit.guide.visible=guide&&kit.frame.visible;kit.guide.material.opacity=.43*alpha
    if(won){
      if(!grip){
        const decay=Math.exp(-6*dt)
        dx*=decay;dy*=decay;yaw+=dx*dt;pitch=clamp(pitch+dy*dt,-1.43,1.43)
        if(adjust){yaw*=Math.exp(-13*dt);pitch*=Math.exp(-13*dt)}
      }
      zoom=mix(zoom,target,1-Math.exp(-15*dt))
      turn.setFromEuler(angles.set(pitch,yaw,0,'XYZ'))
      root.quaternion.identity().slerp(turn,s)
    }else root.quaternion.identity()
    let order=0
    for(const g of S.groups){
      const moving=g===grip?.g
      // Stable order when loose pieces are dropped over one another.
      const altitude=g.locked?0:.00030+(++order)*.000012
      for(const id of g.ids){
        const p=kit.pieces[id],m=p.mesh,shadow=p.shadow,r=rests[id]
        m.visible=!won&&(!flight||visible(g)||phase!=='held')
        shadow.visible=m.visible&&!g.locked
        if(!m.visible)continue
        if(moving||reshape||p.px==null){p.px=g.x;p.py=g.y}
        else {p.px=mix(p.px,g.x,k);p.py=mix(p.py,g.y,k)}
        const px=p.x+spec.width/(2*spec.cols)-spec.width*.5+p.px*L.metres
        const py=spec.height*.5-p.y-spec.height/(2*spec.rows)-p.py*L.metres
        p.lift=mix(p.lift||0,moving?.012:0,k)
        const x=mix(r.x,px,s),y=mix(r.y,py,s)
        const z=mix(r.z,p.lift+altitude,s)+.0035*id*s*(1-s)
        m.position.set(x,y,z)
        m.rotation.z=r.angle*(1-s)
        if(shadow.visible){
          shadow.position.set(x+.001+p.lift*.28,y-.0015-p.lift*.48,-.00005)
          shadow.rotation.z=m.rotation.z;shadow.material.opacity=moving?.5:mix(.62,.43,s)
        }
      }
    }
    reshape=0
  }
  function update(dt,state){
    clock+=dt
    const d=row()
    if(!d)return
    if(!initialized||d.open!==lastOpen){
      initialized=mount()
      if(d.open&&!lastOpen&&!active&&document.body.dataset.channel!=='gallery'){
        const a=ctx.meta.origin,q=[.686,.312,-.706].map((v,i)=>v-a[i])
        ctx.focusView(Math.atan2(q[0],-q[2]),Math.atan2(q[1],Math.hypot(q[0],q[2])),innerWidth<innerHeight?50:29)
      }
      lastOpen=d.open
    }
    if(!active&&d.progress<=0)return
    if(!S||!home){if(active&&!busy)dismiss();return}
    if(S.L.screenW!==canvas.clientWidth||S.L.screenH!==canvas.clientHeight){cancel();fit()}
    travelToHand(dt)
    drawObjects(dt,state.lights)
    if(enabled()&&S.game.started&&!S.game.won){
      const n=performance.now()
      if(stamp)S.game.ms+=Math.min(250,n-stamp)
      stamp=n
    }else stamp=0
  }
  function render(){
    if(!travel||!kit)return false
    // Preserve the live room's colour buffer. Only the depth buffer is
    // reset for the hand. No framebuffer texture copy, readback or blur.
    const {renderer,camera,scene}=ctx
    const auto=renderer.autoClear
    try{
      renderer.render(scene,camera)
      renderer.autoClear=false
      renderer.clearDepth()
      renderer.render(layer,camera)
    }finally{renderer.autoClear=auto}
    return true
  }

  function cast(e){
    const {L,game}=S
    ndc.set(e.clientX/L.screenW*2-1,1-e.clientY/L.screenH*2)
    ray.setFromCamera(ndc,ctx.camera)
    if(game.won)return ray.intersectObject(kit.plate,false)[0]?.object
    const hits=ray.intersectObjects(kit.pieces.filter(p=>p.mesh.visible).map(p=>p.mesh),false)
    if(hits.length)return hits[0].object
    if(e.pointerType==='touch'){
      let near=null,dist=Math.max(17,L.unit*.45)
      for(const g of S.groups)if(!g.locked&&visible(g))for(const id of g.ids){
        const [x,y]=S.pos(id),d=Math.hypot(e.clientX-L.screenW/2-x-g.x,e.clientY-L.screenH/2-y-g.y)
        if(d<dist){near=kit.pieces[id].mesh;dist=d}
      }
      return near
    }
    return null
  }
  function stop(e){e.preventDefault();e.stopImmediatePropagation()}
  function releaseCapture(id){if(id!=null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)}
  function cancel(){
    const d=grip,other=pair,empty=blank
    blank=grip=pair=null
    if(d?.g){d.g.x=d.x;d.g.y=d.y}
    releaseCapture(d?.id);releaseCapture(other?.id);releaseCapture(empty)
    if(canvas&&active)canvas.style.cursor='default'
  }
  function pickup(e){
    if(!active||e.button!==0)return
    stop(e)
    if(phase==='returning')return
    if(grip){
      if(S.game.won&&!pair&&e.pointerType==='touch'){
        pair={id:e.pointerId,x:e.clientX,y:e.clientY,z:target,d:Math.max(1,Math.hypot(e.clientX-grip.lx,e.clientY-grip.ly))}
        grip.moved=true;canvas.setPointerCapture(e.pointerId)
      }
      return
    }
    if(!e.isPrimary)return
    if(!enabled()){dismiss();return}
    const hit=cast(e),{L,game}=S
    if(!hit){
      if(!game.won&&Math.abs(e.clientX-L.screenW/2)<L.bw*.5+L.unit*.14&&
        Math.abs(e.clientY-L.screenH/2)<L.bh*.5+L.unit*.14){hud.reveal();return}
      blank=e.pointerId;canvas.setPointerCapture(e.pointerId);return
    }
    const g=!game.won&&S.groups.find(h=>h.ids.includes(hit.userData.pieceId))
    if(g?.locked)return
    const {clientX:px,clientY:py}=e
    grip={id:e.pointerId,px,py,lx:px,ly:py,x:g?.x,y:g?.y,g,t:e.timeStamp,moved:false}
    dx=dy=0;adjust=false
    if(g){
      game.started=true
      S.groups.push(...S.groups.splice(S.groups.indexOf(g),1))
      sound('paperLift')
    }
    canvas.setPointerCapture(grip.id);canvas.style.cursor='grabbing';ctx.wake()
  }
  function move(e){
    if(!active)return
    stop(e)
    if(!enabled())return
    const d=grip
    if(!d){
      if(e.pointerType==='mouse')canvas.style.cursor=cast(e)?'grab':'default'
      return
    }
    const {clientX:x,clientY:y}=e
    if(pair){
      if(e.pointerId===pair.id){pair.x=x;pair.y=y}
      if(e.pointerId===d.id){d.lx=x;d.ly=y}
      target=clamp(pair.z*Math.hypot(pair.x-d.lx,pair.y-d.ly)/pair.d,.5,2.25)
      return
    }
    if(e.pointerId!==d.id)return
    if(Math.hypot(x-d.px,y-d.py)>5)d.moved=true
    if(d.g){
      d.g.x=d.x+x-d.px;d.g.y=d.y+y-d.py;S.limit(d.g)
    }else if(d.moved){
      const rate=Math.PI/(Math.min(innerWidth,innerHeight)*.455)
      const a=(x-d.lx)*rate,b=(y-d.ly)*rate*.70
      yaw+=a;pitch=clamp(pitch+b,-1.43,1.43)
      if(a||b){
        const step=Math.max(.008,(e.timeStamp-d.t)*.001)
        dx=clamp(a/step,-3,3);dy=clamp(b/step,-3,3)
      }
    }
    d.lx=x;d.ly=y;d.t=e.timeStamp;ctx.wake()
  }
  function drop(e){
    if(!active||e.button!==0)return
    stop(e)
    if(blank===e.pointerId){blank=null;releaseCapture(e.pointerId);dismiss();return}
    if(pair){cancel();return}
    const d=grip
    if(!d||e.pointerId!==d.id)return
    const stale=e.timeStamp-d.t>85
    move(e);grip=null;releaseCapture(d.id);canvas.style.cursor='grab'
    if(d.g){
      const seat=S.seat(d.g)
      if(S.game.won)afterWin()
      else sound(seat?'paperSnap':'paperDrop')
      if(edges&&!S.groups.some(g=>!g.locked&&visible(g)))edges=false
      persist();refresh()
    }else{
      if(stale||still())dx=dy=0
      if(!d.moved){
        if(prevTap&&e.timeStamp-prevTap<330){
          yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw))
          target=1;adjust=true;reading=false;refresh();prevTap=0
        }else prevTap=e.timeStamp
      }
    }
  }
  function bind(){
    listen(canvas,'pointerdown',pickup)
    listen(canvas,'pointermove',move)
    listen(canvas,'pointerup',drop)
    for(const name of ['pointercancel','lostpointercapture'])listen(canvas,name,e=>{
      if(e.pointerId===grip?.id||e.pointerId===pair?.id||e.pointerId===blank)cancel()
    })
    listen(canvas,'wheel',e=>{
      if(!active)return
      stop(e)
      if(enabled()&&S.game.won)target=clamp(target*Math.exp(-.00135*e.deltaY*(e.deltaMode?20:1)),.5,2.25)
    })
    listen(window,'keydown',e=>{
      if(!active||e.altKey||e.ctrlKey||e.metaKey||e.key==='Tab')return
      if(e.target.closest?.('button')&&['Enter',' '].includes(e.key))return
      stop(e)
      if(e.repeat)return
      if(e.key==='Escape')dismiss()
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')doAction(e.key==='ArrowRight'?'next':'prev')
    })
    listen(window,'blur',()=>{if(active){cancel();persist()}},false)
    listen(document,'visibilitychange',()=>{stamp=0;if(document.hidden&&active){cancel();persist()}})
  }
  function status(){
    const L=S?.L
    return {active,phase,ready:!!enabled(),won:!!S?.game.won,reading,guide,edges,art:list[art]?.id,level,
      count:kit?.pieces.length||0,images:list.length,time:S?.game.ms,best:S?.game.best,
      groups:S?.groups.length,locked:S?.pinned,hand:grip?.g?.ids,flight,completion,yaw,pitch,zoom,
      board:L&&{x:L.x,y:L.y,w:L.bw,h:L.bh,cw:L.cw,ch:L.ch,cols:L.cols,rows:L.rows},
      pieces:S?.groups.flatMap((g,i)=>g.ids.map(id=>{
        const [x,y]=S.pos(id)
        return {id,group:i,locked:g.locked,visible:visible(g),x:L.screenW/2+g.x+x,y:L.screenH/2+g.y+y}
      }))??[]}
  }
  async function init(context){
    ctx=context;T=ctx.THREE;canvas=ctx.renderer.domElement
    layer=new T.Scene();root=new T.Group();carrier=new T.Group()
    root.name='Puzzle · die cuts';carrier.name='Puzzle · desk02'
    carrier.add(root)
    ray=new T.Raycaster();ndc=new T.Vector2()
    homeRot=new T.Quaternion();turn=new T.Quaternion();angles=new T.Euler()
    homePos=new T.Vector3();handPos=new T.Vector3()
    hud=createHUD(doAction);bind()
    room.puzzleAPI={open,close,dismiss,render,get status(){return status()},get active(){return active}}
    await prepare()
    if(!disposed){initialized=mount();if(!kit)ctx.notify('未能载入拼图。')}
  }
  function dispose(){
    disposed=true;revision++;cancel();if(active)persist();abort.abort()
    if(active)finishReturn()
    carrier.removeFromParent();releaseKit();hud.dispose()
    for(const item of list)if(item.local)URL.revokeObjectURL(item.url)
    delete room.puzzleAPI
  }
  return room.registerAddon('puzzle',{init,update,dispose})
}
