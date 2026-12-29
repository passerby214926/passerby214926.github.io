import {lines} from './summer-lines.js?v=8.7b12'
import {summerSky} from './summer-sky.js?v=8.7b16'

const $=id=>document.getElementById(id)
const quiet=matchMedia('(prefers-reduced-motion:reduce)')
const shortcuts=[...lines.map(row=>row.keyword),'inori']
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a))

// Original short music-box coda. Its own envelope keeps it interruptible
// without stopping the gramophone, the video or the room ambience.
function coda(player){
  const bus=player.effects?.inside
  if(!bus)return null
  const ac=bus.context,master=ac.createGain(),now=ac.currentTime
  master.gain.value=.043;master.connect(bus)
  const nodes=[]
  for(const [when,n,g] of [[0,76,.85],[.41,83,.55],[.86,78,.7],[1.26,81,.76],[1.85,73,.6],
    [2.37,76,.64],[2.73,80,.4],[3.31,71,.74],[3.9,78,.64],[4.49,76,.72],[5.07,69,.6],[5.13,83,.32],[5.42,76,.4]]){
    for(const [ratio,level,tail] of [[1,1,1.95],[2.011,.39,.97],[4.17,.16,.41]]){
      const t=now+when,o=ac.createOscillator(),amp=ac.createGain()
      o.frequency.value=440*2**((n-69)/12)*ratio
      amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(g*level,t+.005)
      amp.gain.exponentialRampToValueAtTime(.0001,t+tail)
      o.connect(amp).connect(master)
      nodes.push(o)
      o.onended=()=>{o.disconnect();amp.disconnect();if(o===nodes.at(-3))master.disconnect()}
      o.start(t);o.stop(t+tail+.01)
    }
  }
  return ()=>{master.gain.setTargetAtTime(0,ac.currentTime,.047);for(const o of nodes)o.stop(ac.currentTime+.21)}
}

export function install(room){
  const controls=new AbortController(),signal=controls.signal
  const listen=(o,k,f)=>o.addEventListener(k,f,{capture:true,signal})
  const counts={},stamps=[],suppressed=new WeakSet()
  let ctx,sky,quietWord='',lastLetter=-Infinity,activeWord='',wordAge=0
  let timer=null,fireAt=-Infinity,showGate=false,darkFor=0,visited=false
  let wiped=false,opened=false,wasRain=false,sinceOpen=0
  let lastSips=null,sipUntil=0,napAt=-Infinity,stopCoda=null,melody=0
  let sequence=0,bottleAt=-Infinity,bubbleUntil=0,priorTitle='',lastHash='#home',routeBack=false
  let teaRounds=0,returnView=null,clock=0,lastMessage='',messageUntil=0
  try{teaRounds=clamp(parseInt(sessionStorage.getItem('natsu.teaRounds')||0,10)||0,0,3)%3}catch{}
  const emit=(k)=>{counts[k]=(counts[k]||0)+1;room.visits?.note('egg:'+k)}
  const note=text=>{lastMessage=text;messageUntil=clock+2.4;ctx.notify(text)}
  const play=(name,volume=.65,pan=0)=>room.sfxAPI?.play(name,volume,pan)
  const available=()=>!room.puzzleAPI?.active&&!room.inspectAPI?.active&&!room.interaction?.blocked&&
    !room.keepsakesAPI?.active&&!document.body.dataset.caseCatalog&&!$('room').inert
  let pendingT,pendingM
  function resetTyping(){clearTimeout(pendingM);clearTimeout(pendingT);quietWord='';lastLetter=-Infinity}
  function typed(e){
    if(e.repeat||e.key==='Shift')return
    if(e.isComposing||e.altKey||e.ctrlKey||e.metaKey){resetTyping();return}
    if(!available()||e.target?.closest?.('input,textarea,select,[role=textbox],[contenteditable]:not([contenteditable=false])')||
      !/^[a-z0-9]$/i.test(e.key)){resetTyping();return}
    clearTimeout(pendingT);clearTimeout(pendingM)
    // An isolated M changes the cylinder. Leave both existing M-words intact.
    if(e.code==='KeyM'&&room.musicboxAPI?.running){
      pendingM=setTimeout(()=>{resetTyping();if(available()&&room.musicboxAPI?.running)room.musicboxAPI.next()},620)
    }
    if(e.code==='KeyH'||e.code==='KeyP'){resetTyping();return}
    if(e.timeStamp-lastLetter>1300)quietWord=''
    // T starts tsuki and occurs in steins. Only a lone T changes the sky.
    if(e.code==='KeyT'&&quietWord!=='s'){
      pendingT=setTimeout(()=>{resetTyping();if(available())room.cinemaAPI?.toggleTime()},1300)
    }
    lastLetter=e.timeStamp
    quietWord=(quietWord+e.key.toLowerCase()).slice(-23)
    // Never collect or persist arbitrary keystrokes. A non-matching word
    // stays unmatched until a boundary, so e.g. "chair" cannot trigger AIR.
    if(!shortcuts.some(w=>w.startsWith(quietWord))){quietWord='!';return}
    if(e.code==='KeyO'&&quietWord.length>1)suppressed.add(e)
    if(!shortcuts.includes(quietWord))return
    const k=quietWord
    resetTyping()
    if(k==='inori'){openPuzzle();return}
    const line=lines.find(l=>l.keyword===k)
    if(!line||!room.crtAPI)return
    emit('words');play('quotePage',.51)
    if(room.discAPI?.status.phase!=='idle'){
      note('《'+line.title+'》　'+line.zh);return
    }
    if(room.crtAPI.showQuote(line)){activeWord=k;wordAge=0}
    note('《'+line.title+'》　'+line.zh)
  }
  function openPuzzle(fromLink=false){
    if(room.puzzleAPI?.active)return true
    if(!room.puzzleAPI||!available())return false
    lastHash=location.hash==='#puzzle'?history.state?.returnTo||'#home':location.hash||'#home'
    if(!fromLink)history.pushState({natsu:'puzzle',returnTo:lastHash},'','#puzzle')
    room.interaction.take();resetTyping();priorTitle=document.title
    clearTimeout(timer);timer=null;sequence=0;stamps.length=0
    document.title='夏日拼图 · 夏影'
    room.puzzleAPI.open();ctx.wake();return true
  }
  function closePuzzle(){
    if(!room.puzzleAPI?.active)return
    room.puzzleAPI.close();document.title=priorTitle
    room.interaction.release();ctx.wake()
    if(location.hash==='#puzzle'){
      if(history.state?.natsu==='puzzle'){routeBack=true;history.back()}
      else history.replaceState(null,'',lastHash)
    }
  }
  function route(){
    if(location.hash==='#puzzle'){openPuzzle(true);return true}
    const same=location.hash===lastHash
    if(room.puzzleAPI?.active||routeBack){
      routeBack=false;closePuzzle()
      return same
    }
    return false
  }
  function festival(byHand=false){
    if(clock-fireAt<25||sky.status.festival>=0)return false
    if(byHand){
      room.keepsakesAPI?.close(false)
      const camera=ctx.camera
      returnView=[-camera.rotation.y,camera.rotation.x,camera.fov]
      if($('night').getAttribute('aria-pressed')!=='true')$('night').click()
      room.partAPI.setSashes(1,1)
      room.curtainAPI?.setBoth(0)
      ctx.focusView(.07,.197,innerWidth<innerHeight?65:31)
    }
    if(!sky.festival())return false
    fireAt=clock;emit('festival')
    return true
  }
  function calendar(uv){
    const paper=room.calendarAPI
    if(!paper)return false
    const circled=paper.isFestivalDate(uv)
    if(circled&&timer){
      clearTimeout(timer);timer=null
      if(!festival(true))note('海上的余烟还没有散尽。')
      return true
    }
    clearTimeout(timer);timer=null
    if(!circled)return paper.tap(uv)
    timer=setTimeout(()=>{timer=null;paper.tap(uv)},330)
    return true
  }
  function plush(){
    const now=performance.now()
    while(stamps.length&&now-stamps[0]>6000)stamps.shift()
    stamps.push(now)
    if(stamps.length<5)return false
    stamps.length=0;emit('plush');play('purr',.87,.52)
    note('再摸下去，真的要赖在你书桌旁不走了喵。')
    return true
  }
  function drink(){
    const tea=room.teaAPI?.status
    if(!tea)return
    if(lastSips!=null&&lastSips!==tea.sips){
      if(lastSips===3&&tea.sips===0&&tea.level>.999){
        teaRounds=(teaRounds+1)%3
        try{sessionStorage.setItem('natsu.teaRounds',String(teaRounds))}catch{}
        if(teaRounds===0){
          emit('refill');play('thirdPitcher',.78,.3)
          note('今天海风好咸，冰麦茶又续了三杯啦。')
        }
      }else if(tea.sips>lastSips)sipUntil=clock+4
    }
    lastSips=tea.sips
    if(clock<sipUntil&&available()&&room.fxAPI.state.fire&&room.partAPI.isRunning('fan')&&clock-napAt>18){
        sipUntil=0;napAt=clock;emit('nap')
        note('冰块撞在杯壁上，风扇转了一下午，好像哪儿也不必去了。')
        stopCoda=coda(room.player);melody=7.4
    }
  }
  // Both a short tap and a deliberate opening play the four-note motif.
  function bottle(n,finishing=false){
    if(!Number.isInteger(n)||n<0||n>3||room.ramuneAPI?.lamunation.active)return
    if(room.keepsakesAPI.active)room.keepsakesAPI.close(false)
    const now=performance.now()
    if(now-bottleAt>=3500||n!==sequence)sequence=0
    if(n===sequence)sequence++
    bottleAt=now
    play('marble'+(n+1),.81,-.55+n*.26)
    if(sequence===4){
      sequence=0;emit('ramune');bubbleUntil=clock+1.6
      // The last plunger has its own toast and a burst on landing.
      if(finishing||room.ramuneAPI?.replay())return
      room.ramuneAPI?.cheers()
      note('八月二十日到二十三日，四颗玻璃弹珠一起响了起来。')
    }
    ctx.wake()
  }
  function cancel(){
    const s=sky.status
    const hide=room.ramuneAPI?.cancelShow()||activeWord||s.rainbow>=0||s.festival>=0||s.fireflies>=0||melody>0||timer||clock<bubbleUntil||clock<messageUntil||returnView
    if(!hide)return false
    sipUntil=0
    clearTimeout(timer);timer=null;sequence=0;stamps.length=0
    stopCoda?.();stopCoda=null;melody=0;sky.cancel();bubbleUntil=0
    if(returnView){ctx.focusView(...returnView);returnView=null}
    if(activeWord)room.crtAPI.clearQuote()
    activeWord='';messageUntil=0;room.fxAPI?.cancelHugs?.()
    if($('status').textContent===lastMessage)$('status').hidden=true
    return true
  }
  function update(dt,state){
    clock+=dt
    const {night,lamp,crt}=state.lights,part=room.partAPI
    if(!part||!room.sceneryAPI||!room.fxAPI)return
    if(activeWord&&(!room.crtAPI?.status.quote||(wordAge+=dt)>17))activeWord=''
    if(melody>0&&(melody-=dt)<=0)stopCoda=null
    if(sequence&&performance.now()-bottleAt>=3500)sequence=0
    const rain=room.player.state.rain,open=room.windField.open
    const free=!room.puzzleAPI?.active&&!document.body.classList.contains('in-album')
    if(rain&&free){
      if(open<=.035){
        if(!wasRain||opened){wiped=false;opened=false}
        if(room.sceneryAPI.status.wipeArea>=4)wiped=true
      }
      if(wiped&&open>.08){opened=true;sinceOpen=clock}
    }else{
      if(free&&wasRain&&opened&&open>.08&&clock-sinceOpen<2&&night<.25&&sky.rainbow())emit('rainbow')
      opened=wiped=false
    }
    wasRain=rain
    const show=night>.78&&open>=.30&&lamp<.09&&part.isRunning('planetarium')
    if(show&&!showGate&&free&&festival())note('海的那一边，八月的花火开始了。')
    showGate=show
    const dark=night>.85&&open>.07&&lamp<.09&&crt<.09&&!room.fxAPI.state.paper
    if(dark&&free){
      darkFor+=dt
      if(!visited&&darkFor>=1.5){visited=true;if(sky.fireflies())emit('visitors')}
    }else{
      if(visited)sky.retreat()
      visited=false;darkFor=0
    }
    drink()
    sky.update(dt,state)
    if(returnView&&clock-fireAt>16)returnView=null
  }
  function init(context){
    ctx=context;sky=summerSky(ctx,room)
    listen(window,'keydown',typed)
    for(const event of ['blur','pointerdown','compositionstart','hashchange'])listen(window,event,resetTyping)
    room.eggsAPI={openPuzzle,closePuzzle,route,plush,calendar,cancel,bottle,
      resetBottles(){sequence=0;bottleAt=-Infinity;bubbleUntil=0},
      lamunation(){sequence=0;emit('lamunation');bubbleUntil=clock+1.6;messageUntil=0},
      reserved:event=>suppressed.has(event),
      get status(){return {lamunation:room.ramuneAPI?.lamunation,counts:{...counts},sky:sky.status,activeWord,sequence,wiped,opened,
        melody:Math.max(0,melody),teaRounds,darkFor,showGate,bubbles:clock<bubbleUntil}}}
  }
  function dispose(){
    controls.abort();clearTimeout(timer);stopCoda?.()
    clearTimeout(pendingT);clearTimeout(pendingM);sky?.dispose();delete room.eggsAPI
  }
  return room.registerAddon('easter-eggs',{init,update,dispose})
}
