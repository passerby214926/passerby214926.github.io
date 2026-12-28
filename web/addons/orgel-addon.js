import {createOrgelAudio} from './orgel-audio.js?v=8.7b19'
import {createProjection} from './orgel-glass.js?v=8.7b19'

const tracks=[
  {title:'Shadow',artist:'天門',work:'その日の獣には、',src:'media/musicbox/shadow-orgel.mp3?comb=144'},
  {title:'さくら slow version',artist:'安瀬聖',work:'さくらむすび',src:'media/musicbox/sakura-orgel.mp3?comb=144'}
]
const turn=2*Math.PI
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const windTime=.43
const interval=310

export function install(room){
  let ctx,engine,projection,caption,label,arrow,finished=false
  let index=0,wanted=false,winding=0,lastTap=-Infinity,single=0,requested=false
  let keyAngle=0,windBase=0,drum=0,velocity=0,train=0,exposure=0,signal=0,changes=0
  const motor={drum:0,key:0,train:0,light:0}
  const events=new AbortController()
  const unlock=()=>ctx.player.unlock().catch(()=>{})
  const clear=()=>{clearTimeout(single);single=0;lastTap=-Infinity}
  function info(){
    const track=tracks[index]
    label.textContent='0'+(index+1)+'  ·  '+track.title+'  —  '+track.artist
    caption.title=track.work+'　/　M 换曲'
    caption.hidden=!wanted
    arrow.tabIndex=wanted?0:-1
  }
  function end(reason){
    if(reason==='error'&&!finished)ctx.notify('八音盒暂时读不到这首曲子')
    clear();wanted=requested=false;winding=0
    if(!finished){info();ctx.wake()}
  }
  function stop(){
    if(!wanted)return false
    end();engine.stop()
    return true
  }
  function play(n=index){
    if(finished||!tracks[n])return false
    if(wanted)return index!==n?next():true
    unlock();index=n;windBase=keyAngle;wanted=true;winding=windTime
    room.sfxAPI?.play('windup',.88,.36)
    info();ctx.wake()
    return true
  }
  function next(){
    clear()
    if(finished)return false
    changes++
    room.sfxAPI?.play('orgelChange',.85,.36)
    if(!wanted)return play(1-index)
    index=1-index
    if(requested)engine.switchTo(index)
    info();ctx.wake()
    return true
  }
  function toggle(){clear();return wanted?stop():play()}
  function tap(){
    // Start winding on the first stroke. A second stroke during priming can
    // substitute the other cylinder before any music has actually begun.
    const now=performance.now()
    if(now-lastTap<interval)return next()
    clear();lastTap=now
    if(!wanted)play()
    else single=setTimeout(stop,interval)
  }
  function init(c){
    ctx=c
    engine=createOrgelAudio(ctx,room,tracks,end)
    projection=createProjection(ctx,room)
    caption=document.createElement('div');caption.id='orgelName'
    label=document.createElement('span');label.setAttribute('aria-live','polite')
    arrow=document.createElement('button');arrow.type='button'
    arrow.setAttribute('aria-label','切换八音盒曲目');arrow.textContent='›'
    arrow.addEventListener('click',next,{signal:events.signal})
    caption.append(label,arrow);document.getElementById('room').append(caption)
    info()
    const pick={label:'胡桃木八音盒 · 轻点启停　双击换曲',onClick:tap}
    c.registerHotspot('musicbox',pick)
    c.partsReady.then(a=>{
      if(finished)return
      if(a.comb){
        pick.label=a.comb.tines+' 音八音盒 · 轻点启停　双击换曲'
        c.registerHotspot('musicbox',pick)
      }
      c.registerPick('musicbox',a.getPart('musicbox'),pick)
    })
    room.musicboxAPI={play,stop,next,toggle,motor,get running(){return wanted},
      get status(){return {index,track:tracks[index],wanted,requested,winding,velocity,exposure,changes,
        comb:ctx.partAPI?.comb,motor:{...motor},audio:engine.status,projection:projection.status}}}
  }
  function update(dt){
    if(!wanted&&exposure===0&&velocity===0)return
    if(winding>0){
      winding=Math.max(0,winding-dt)
      keyAngle=windBase-turn*(ease(1-winding/windTime))
      motor.key=keyAngle
      if(!winding&&wanted){
        requested=true
        engine.start(index)
        room.visits?.note('item:orgel')
      }
    }
    const sound=engine.status
    const running=wanted&&requested&&sound.playing
    const rate=running?1:0,drag=running?6.8:4.65
    const speed=rate+(velocity-rate)*Math.exp(-dt*drag)
    // Integrate the exponential itself. The phase is never reset on a
    // pause or cylinder swap, including the two non-integral tooth ratios.
    const travel=rate*dt+(velocity-speed)/drag
    velocity=!running&&speed<.001?0:speed
    drum=(drum+travel*turn/8.8)%turn
    train=(train+travel*turn/4.4)%(turn*9)
    motor.drum=drum;motor.train=train
    exposure=Math.max(0,Math.min(1,exposure+dt*(wanted?1/1.2:-1)))
    signal+=((running?Math.max(0,Math.min(1,sound.level||0)):0)-signal)*(1-Math.exp(-dt*14))
    const strength=ease(exposure)
    motor.light=strength*(.48+.52*signal)
    ctx.lightUniforms.orgelGlow.value=motor.light
    projection.update(dt,index,strength,signal)
    if(winding>0||velocity||exposure)ctx.wake()
  }
  function dispose(){
    finished=true;events.abort();clear()
    caption?.remove();engine?.dispose();projection?.dispose()
    if(ctx)ctx.lightUniforms.orgelGlow.value=0
    delete room.musicboxAPI
  }
  return room.registerAddon('orgel',{init,update,dispose})
}
