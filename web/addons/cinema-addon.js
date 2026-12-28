import {lights,markNight} from '../interface.js?v=8.7b19'

const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const duration=210
const zen='data-zen'
export function install(room){
  const body=document.body,events=new AbortController(),signal=events.signal
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  let ctx,started=0,skipAt=0,skipFrom=0,progress=1,skipped=false
  let t=-1,lastFrame=0,autoLamp=false,autoPaper=false,autoAmp=false,dawn=false,fadeLamp=false
  let leanX=0,leanY=0,grain=0
  const button=id=>document.getElementById(id)
  function start(){
    if(dawn)return
    dawn=true
    // Opening a deep link should never pull the camera away from an object.
    if(reduced.matches||location.hash&&!['#home','#'].includes(location.hash)||new URLSearchParams(location.search).has('look'))return
    started=performance.now()
    progress=0
    body.dataset.waking=''
    ctx.wake()
    room.sfxAPI?.play('dawn',.52)
  }
  function skip(){
    if(progress===1||skipAt)return
    skipped=true;skipAt=performance.now();skipFrom=progress
    body.dataset.skip=''
    ctx.wake()
  }
  function clearVeil(){
    delete body.dataset.waking;delete body.dataset.skip
    progress=1
  }
  function zenMode(on=!body.hasAttribute(zen)){
    body.toggleAttribute(zen,on)
    if(on)body.dataset.zen='true'
    button('zenMode').setAttribute('aria-pressed',String(on))
    if(on)document.activeElement?.blur()
    ctx.wake()
  }
  function stopTime(){
    if(t<0)return
    t=-1;ctx.lightUniforms.twilight.value=-1
    button('passTime').setAttribute('aria-pressed','false')
    ctx.wake()
  }
  function toggleTime(){
    if(t>=0){stopTime();return false}
    lastFrame=performance.now()
    t=0;autoLamp=autoPaper=autoAmp=fadeLamp=false
    markNight(false)
    button('passTime').setAttribute('aria-pressed','true')
    ctx.wake();return true
  }
  function frame(now,dt,pointerX,pointerY,fov,disabled){
    if(progress!==1){
      if(reduced.matches)progress=1
      else progress=skipAt?skipFrom+(1-skipFrom)*ease((now-skipAt)/125):ease((now-started)/1500)
      if(progress>=1)clearVeil()
    }
    const u=ctx.lightUniforms
    const reading=room.inspectAPI?.active||room.puzzleAPI?.active||room.fxAPI?.modal||room.keepsakesAPI?.active
    const wide=ease((fov-42)/27)
    const follow=disabled||reading||reduced.matches?0:wide*progress
    const alpha=1-Math.exp(-dt*(follow?6.8:14.5))
    leanX+=(pointerX*follow-leanX)*alpha
    leanY+=(pointerY*follow-leanY)*alpha
    const film=reading?0:ease((fov-30)/26)
    grain+=(film-grain)*(1-Math.exp(-dt*14))
    if(Math.abs(grain-film)<.001)grain=film
    u.filmStrength.value=grain
    u.filmTime.value=reduced.matches?0:now*.001
    u.windowOpen.value=room.windField?.open??1
    if(t>=0){
      t=Math.min(1,t+Math.max(0,Math.min(2000,now-lastFrame))/(duration*1000));lastFrame=now
      if(t>=.52&&!autoLamp){
        autoLamp=true
        if(!lights.lamp){fadeLamp=true;button('lamp').click()}
      }
      if(t>=.63&&!autoPaper){autoPaper=true;room.fxAPI?.setPaper(true)}
      if(t>=.71&&!autoAmp){autoAmp=true;room.hifiAPI?.setAmp?.(true,{gentle:true})}
      if(t>=.60&&!lights.night)markNight(true)
      u.twilight.value=t
      if(t===1)stopTime()
    }
  }
  function key(e){
    skip()
    if(e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest('input,textarea,select,[contenteditable=true]')||
      document.querySelector('dialog[open]')||document.body.classList.contains('in-album')||body.dataset.caseCatalog)return
    if(e.code==='KeyH'&&!room.puzzleAPI?.active){e.preventDefault();zenMode()}
    if(e.code==='KeyP'){e.preventDefault();room.photoAPI?.shoot()}
  }
  function init(c){
    ctx=c
    const opt={capture:true,signal}
    for(const k of ['pointerdown','wheel'])window.addEventListener(k,skip,opt)
    document.addEventListener('visibilitychange',()=>{lastFrame=performance.now()},opt)
    window.addEventListener('keydown',key,opt)
    // A second tap in the former upper-right HUD corner restores touch controls.
    let corner=0
    window.addEventListener('pointerdown',e=>{
      if(e.pointerType!=='touch'||!body.hasAttribute(zen)||e.clientY>66||e.clientX<innerWidth-72)return
      if(e.timeStamp-corner<450&&corner){zenMode(false);corner=0}
      else corner=e.timeStamp
    },opt)
    for(const [id,fn] of [['zenMode',zenMode],['passTime',toggleTime],['takePhoto',()=>room.photoAPI.shoot()]]){
      button(id).addEventListener('click',()=>{
        button('directory').close()
        fn()
      },{signal})
    }
    room.cinemaAPI={start,skip,frame,toggleTime,stopTime,setZen:zenMode,
      seek(v){if(t>=0&&Number.isFinite(v)){t=clamp(v);lastFrame=performance.now()}},
      get zen(){return body.hasAttribute(zen)},get push(){return 3*(1-progress)},
      get x(){return leanX},get y(){return leanY},
      get night(){return t<0?lights.night:ease((t-.2)/.8)},
      get lamp(){return t<0||!fadeLamp?lights.lamp:lights.lamp*(.15+.85*ease((t-.52)/.035))},
      get status(){return {duration,t,zen:body.hasAttribute(zen),intro:progress,skipped,yaw:leanX*.42,pitch:leanY*.42,
        grain,night:ctx.lightUniforms.night.value,windowOpen:ctx.lightUniforms.windowOpen.value}}}
  }
  function dispose(){events.abort();clearVeil();stopTime();zenMode(false);delete room.cinemaAPI}
  return room.registerAddon('cinema',{init,dispose})
}
