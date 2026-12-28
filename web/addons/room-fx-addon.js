import {lights} from '../interface.js?v=8.7b19'
import {makeVapour} from './vapour.js?v=8.7b18'
import {createLinen} from './linen-motion.js?v=8.7b15'

export const fxUniforms={fxOrigin:{value:new Float32Array(3)},fxInverse:{value:new Float32Array([0,0,0,1])},fxPaper:{value:1},fxCool:{value:0},fxGalaxy:{value:0},fxSpin:{value:0},fxPet:{value:0},fxMouse:{value:0},fxClock:{value:0},fxButtonX:{value:0}}
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>x*x*(3-2*x)
const u=fxUniforms
function optics(){
  const lens=document.createElement('div')
  lens.id='eyeLens'
  lens.innerHTML=`<svg viewBox="-250 -250 500 500" aria-hidden="true">
  <g fill="none" stroke="#faedce" stroke-width=".6" opacity=".57">
    <circle r="235" opacity=".4"/><circle r="229" stroke-dasharray=".9 9.092"/>
    <path d="M-210 0H-16 M16 0H210 M0 -210V-16 M0 16V210" opacity=".55"/>
    <circle r="9"/><circle r="1"/>
    ${Array.from({length:20},(_,i)=>{const x=(i%10+1)*18*(i<10?1:-1),h=i%5===4?6:2.7;return '<path d="M'+x+' '+(-h)+'v'+2*h+' M'+(-h)+' '+x+'h'+2*h+'"/>'}).join('')}
  </g><text fill="#fff0cc" opacity=".6" font-family="Georgia" letter-spacing="2.3" text-anchor="middle" y="192" font-size="7">NATSUKAGE · 8 × 24</text></svg>`
  const style=document.createElement('style')
  style.textContent=`#eyeLens{pointer-events:none;position:fixed;inset:0;z-index:33;opacity:0;transition:opacity .42s;background:radial-gradient(circle closest-side,transparent 61%,#17152318 78%,#130e1973 88%,#52463496 91%,#0a080bef 93%,#07070a 96%);display:grid;place-items:center}#eyeLens svg{height:100vmin;width:100vmin}
  body[data-optics=scope] #eyeLens{opacity:1}
  body[data-optics] .tools,body[data-optics] #room>:not(#view):not(#status):not(#shade){opacity:0!important;pointer-events:none!important}
  body[data-optics] #room button,body[data-optics] #room a{pointer-events:none!important}
  @media(prefers-reduced-motion:reduce){#eyeLens{transition:none}}`
  document.head.append(style);document.body.append(lens)
  return ()=>{style.remove();lens.remove()}
}
export function install(room){
  let lensCenter,lensOrientation,ctx,a,air,removeLens,mode='',bedtime=null,prior=null,dead=false,fire=false,paper=true
  let last={yaw:0,pitch:0,fov:54},hugs=0,gal=0
  let linen,wallTarget=null
  const events=new AbortController()
  const sfx=(id)=>room.sfxAPI?.play(id)
  const view=()=>[last.yaw,last.pitch,last.fov]
  function light(id,on){
    if(!!lights[id]!==!!on)document.getElementById(id).click()
  }
  function weather(snapshot){
    for(const id of ['rain','wind'])if(!!room.player.state[id]!==!!snapshot[id])room.player.ambient(id)
  }
  function quilt(){
    if(!bedtime){
      bedtime={...lights,planet:a.isRunning('planetarium'),paper,wallTarget,rain:room.player.state.rain,wind:room.player.state.wind,eye:view()}
      light('lamp',false);light('crt',false);light('night',true)
      weather({});room.sfxAPI?.setRest(true);room.player.setRestMix(true)
      a.setOpen('planetarium',true)
      ctx.focusView(-2.966,-.151,103)
      ctx.notify('晚安。把今天交给星星吧。')
    }else{
      const saved=bedtime;bedtime=null
      for(const id of ['night','lamp','crt'])light(id,saved[id])
      paper=saved.paper;wallTarget=saved.wallTarget
      a.setOpen('planetarium',saved.planet)
      room.sfxAPI?.setRest(false);room.player.setRestMix(false);weather(saved)
      ctx.focusView(...saved.eye)
      ctx.notify('睡得好吗？窗边还有一点风。')
    }
    ctx.wake();return true
  }
  function leave(restore=true){
    if(!mode)return false
    const p=prior
    if(mode==='scope')a.setSashes(...p.window)
    mode='';delete document.body.dataset.optics;prior=null
    if(restore)ctx.focusView(...p.eye)
    ctx.wake();return true
  }
  function enter(next){
    if(mode)return leave()
    prior={eye:view(),window:['innerLeft','innerRight','outerLeft','outerRight'].map(k=>a.getOpen(k))}
    mode=next;document.body.dataset.optics=next
    if(next==='scope'){
      a.setSashes(1,1);sfx('scope')
      ctx.focusView(.023,.228,21)
    }else{
      ctx.focusView(-2.54,.775,77)
      ctx.notify('闭一会儿眼睛，听听远处的海。')
    }
    ctx.wake();return true
  }
  function bedTap(pillow,rc){
    const r=rc?.ray
    const at=r&&r.at(((pillow?.255:.203)-r.origin.y)/r.direction.y,new ctx.THREE.Vector3())
    sfx(pillow?'pillow':'quilt')
    return linen.kick(pillow,at)
  }
  function tap(key,e,uv,rc){
    if(!mode){
      if(key==='bedPillow'||key==='bedQuilt'||key==='bed')return bedTap(key==='bedPillow',rc)
      if(linen.cancel()&&!key)return true
    }
    if(!mode)return false
    if(mode==='scope'){
      const rad=Math.hypot(innerWidth*.5-e.clientX,innerHeight*.5-e.clientY)
      if(rad<Math.min(innerWidth,innerHeight)*.453){
        const sky=room.sceneryAPI,p=sky?.project(rc)
        if(!lights.night){light('night',true);return true}
        if(p&&p.y>.43){sky.firework(p.x,p.y);return true}
      }
    }
    return leave()
  }
  function handle(key){
    switch(key){
      case 'bedPillow':return bedTap(true)
      case 'bedQuilt':case 'bed':return bedTap(false)
      case 'washi':paper=!paper;sfx('washi');break
      case 'scope':return enter('scope')
      case 'katoributa':fire=!fire;sfx('smoke');break
      case 'plush':
        if(room.eggsAPI?.plush()){air.pet(true);hugs++;break}
        air.pet();sfx('plush')
        ctx.notify(['小黑把脑袋凑了过来。','再摸一下，就陪你看海。','嗯，今天也辛苦啦。'][hugs++%3])
        break
      case 'keyboard':sfx('keyboard');break
    }
    ctx.wake();return true
  }
  function init(context){
    ctx=context
    const bed=ctx.meta.quads.bed
    const zone=(left,right,y,near,far)=>[[left,y,far],[right,y,far],[right,y,near],[left,y,near]]
    const bind=(id,label,quad)=>ctx.registerHotspot(id,{label,quad,onClick:()=>handle(id)})
    const cut=-.534
    bind('bedPillow','轻拍枕头 · 躺一会儿',zone(cut,bed[1][0]-.012,.255,.826,bed[0][2]))
    bind('bedQuilt','被子 · 晚安或醒来',zone(bed[0][0]+.024,cut,.237,.749,bed[0][2]))
    bind('bed','被子 · 晚安或醒来')
    bind('scope','望远镜 · 眺望海面')
    bind('keyboard','轻敲键盘')
    bind('washi','和纸落地灯 · 开关')
    bind('plush','摸摸小黑')
    bind('katoributa','蚊香猪 · 点燃或熄灭')
    air=makeVapour(ctx);removeLens=optics()
    linen=createLinen(ctx,kind=>{
      if(room.interaction?.blocked||room.inspectAPI?.active||mode||!a)return
      if(kind==='pillow')enter('nap');else quilt()
    })
    window.addEventListener('hashchange',()=>{linen.cancel();leave(false)},{capture:true,signal:events.signal})
    room.fxAPI={tap,cancelHugs:()=>air.cancelPet(),back:leave,quilt:()=>bedTap(false),nap:()=>bedTap(true),scope:()=>enter('scope'),
      setPaper(on){paper=!!on;ctx.wake()},
      togglePair(){paper=!paper;wallTarget=+paper;ctx.wake()},
      get wallTarget(){return wallTarget},get paper(){return paper},cancelBed:linen.cancel,get linen(){return linen.state},
      toggle:id=>handle(id),get modal(){return !!mode},get state(){return {mode,sleeping:!!bedtime,paper,fire,hugs,smoke:air.smoke,
        galaxy:u.fxGalaxy.value,spin:u.fxSpin.value,cool:u.fxCool.value,pet:u.fxPet.value}}}
    return context.partsReady.then(parts=>{a=parts})
  }
  function update(dt,state){
    if(!a||dead)return
    last=state
    linen.update(dt)
    const globe=a.getPart('globe'),projector=a.getPart('planetarium')
    const dist=projector.position.length()
    const ready=a.isRunning('planetarium')?ease(clamp((dist-.86)/.28)):0
    gal+=(ready-gal)*(1-Math.exp(-dt*5.5))
    if(gal<.0001)gal=0
    if(ready>.01){
      const q=globe.quaternion,axis=globe.axis
      u.fxSpin.value=2*Math.atan2(q.x*axis.x+q.y*axis.y+q.z*axis.z,q.w)
    }
    if(gal>0){
      lensCenter??=new ctx.THREE.Vector3();lensOrientation??=new ctx.THREE.Quaternion()
      globe.updateWorldMatrix(true,false)
      globe.getWorldPosition(lensCenter).toArray(u.fxOrigin.value)
      globe.getWorldQuaternion(lensOrientation).invert().toArray(u.fxInverse.value)
    }
    u.fxGalaxy.value=gal
    u.fxPet.value=air.update(dt,fire,room.windField)
    u.fxCool.value=a.airflow.cool
    u.fxPaper.value+=(+paper-u.fxPaper.value)*(1-Math.exp(-dt*9))
  }
  function dispose(){
    dead=true;events.abort();leave(false);removeLens?.();air?.dispose();linen?.dispose()
    if(bedtime){room.sfxAPI?.setRest(false);room.player.setRestMix(false)}
    delete room.fxAPI
  }
  room.registerAddon('room-fx',{init,update,dispose})
}

