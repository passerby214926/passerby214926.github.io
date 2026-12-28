import {capsuleHardware} from './capsule-shell.js?v=8.7b9'
import {makeWashi} from './washi.js?v=8.7b9'

const fortunes=[
  ['大吉','风铃响第三声时，许个愿吧。','#cb493b'],
  ['吉','下一站，有一位旧友在等你。','#238884'],
  ['小吉','今天适合给远方写一封信。','#375f96'],
  ['中吉','沿着海堤走，会遇见好消息。','#93699c'],
  ['吉','翻开旧相册，找找那年夏天。','#cc6c2f'],
  ['大吉','今晚的第一朵花火，留给你。','#d05b6d']
]
const unit=t=>Math.max(0,Math.min(1,t))
const curve=(t,a,b)=>{const x=unit((t-a)/(b-a));return x*x*(3-2*x)}
const tau=2*Math.PI
// One clock: the crank's last teeth, the chute and the first impact overlap.
// The inspection carrier stays parked at the mouth until the second bounce.
const turnTime=1.16,exitTime=.819,impact=1.043,lift=1.346,arrive=2.014
const splitAt=.158,openEnd=1.253
const radius=.0258,restY=-.08598+radius+.00019,restZ=.045,restX=.007
function rebound(t,speed){
  const duration=2*speed/9.81
  return t>=0&&t<duration?t*(speed-4.905*t):0
}
export function capsule(ctx,room,hand){
  const T=ctx.THREE,meta=ctx.meta.animatedParts.gachapon
  const front=new T.Vector3(...meta.knobAxis).normalize(),up=new T.Vector3(0,1,0)
  const side=up.clone().cross(front).normalize()
  const frame=new T.Matrix4().makeBasis(side,up,front).setPosition(...meta.knobPivot)
  const home=frame.clone().multiply(new T.Matrix4().makeTranslation(restX,restY,restZ))
  const model=capsuleHardware(ctx,hand,frame,radius)
  const {ball,upper,lower}=model
  const root=new T.Group(),stage=new T.Group()
  root.name='Fortune / summer capsule'
  root.applyMatrix4(home)
  ctx.scene.add(root);root.add(stage);stage.add(ball)
  stage.visible=false
  const pathPosition=new T.Vector3(),world=new T.Vector3()
  let current=null,issued=0,last=-1,reward=-1,ready=false,paper=null,loaded=false
  let phase='idle',openness=0,turn=0,unseal=0,spin=false,elapsed=0,seam=0
  let previous=0,clicks=0,recall=null,press=null,dead=false
  function issue(){
    const rack=ctx.meta.library,n=rack.length
    last=(last+1+Math.floor(Math.random()*(last<0?n:n-1)))%n
    reward=(reward+1+Math.floor(Math.random()*(reward<0?fortunes.length:fortunes.length-1)))%fortunes.length
    const row=rack[last],[rank,line,color]=fortunes[reward]
    current={id:row.id,title:row.title,luck:rank,line}
    model.tint.value.set(color)
    const card=paper=makeWashi(ctx,{game:row,rank,line,number:++issued})
    card.root.name='Fortune / folded washi'
    stage.add(card.root)
    card.update(0,0)
    card.root.visible=false
    card.prewarm?.(hand)
    loaded=false
    Promise.resolve(card.ready).then(ok=>{if(paper===card){loaded=ok;ctx.wake()}})
      .catch(()=>{if(paper===card)ctx.notify('封面暂时没有送到。')})
  }
  function take(){
    if(!ready||!current||hand.activeId!=='capsule'||hand.phase!=='held')return false
    return hand.cycle('case3d:library:'+current.id)
  }
  const sound=(name,level=1,pan=-.23)=>room.sfxAPI?.play(name,level,pan)
  function cues(t,opened){
    // Trigger each tooth from the rotation, never from a long, uninterruptible buffer.
    const stop=Math.floor(turn*11+.045)
    if(stop>clicks){
      clicks=stop
      sound('gachapon',stop===11?1.04:stop%3===1?.92:.72)
    }
    if(turn>=.55&&previous<.55)sound('capsuleChute',.92)
    previous=turn
    if(elapsed<impact&&t>=impact)sound('capsuleDrop',1)
    if(elapsed<impact+.05444&&t>=impact+.05444)sound('capsuleDrop',.46)
    if(elapsed<impact+.07973&&t>=impact+.07973)sound('capsuleSettle',.52)
    if(unseal<splitAt&&opened>=splitAt)sound('capsule',1,0)
    if(unseal<.412&&opened>=.412)sound('washiOpen',.76,0)
    if(unseal<.785&&opened>=.785)sound('washiOpen',.55,.07)
  }
  function position(t,u,seconds){
    const emerging=curve(t,exitTime,impact+.099)
    const dropped=unit((t-(impact-.025))/.025)
    const during=t-impact
    const height=.00306*(1-dropped*dropped)+rebound(during,.267)+rebound(during-2*.267/9.81,.124)
    const z=-.011+.050*curve(t,exitTime,impact+.041)+.006*curve(t,impact-.051,lift)
    const x=-.010+.017*emerging+.0029*Math.sin(10*during)*curve(t,impact,lift-.18)*(1-curve(t,impact+.074,lift))
    const offset=curve(t,lift-.068,lift+.044)
    // Lift off with a nearly settled ball. The carrier's arc and lens fit
    // are provided by inspect-addon, just as for the other handheld objects.
    stage.position.set(x-restX,height+.0013*Math.sin(offset*Math.PI),z-restZ)
    stage.visible=t>=exitTime
    const aperture=curve(t,.74,.893)*(1-curve(t,lift+.096,lift+.268))
    model.feed(aperture,curve(t,.951,impact+.02)*(1-curve(t,lift-.047,lift+.088)),x,z)
    model.exposure.value=.29+.71*curve(t,.901,impact+.123)
    const glide=curve(t,lift-.035,arrive)
    const angle=-(restZ-z)/radius
    const snap=curve(u,0,splitAt)*(1-curve(u,splitAt,splitAt+.128))
    const pop=unit((u-splitAt)/.80),apart=1-Math.pow(1-pop,3.8)
    seam=apart
    ball.rotation.set(angle+.48*Math.sin(glide*Math.PI),-.55*(1-glide),-.24*(1-glide)-.16*Math.sin(glide*Math.PI),'YXZ')
    // The press-fit neck disengages axially, then the two empty cups fall
    // away in opposite directions. Keep them off the paper as it unfolds.
    const travel=curve(pop,.145,.62)
    const dip=pop*pop
    upper.position.set(.064*travel,.043*apart+.009*curve(pop,0,.17)-.228*dip,-.051*travel)
    lower.position.set(-.065*travel,-.036*apart-.17*dip,-.025*travel)
    upper.rotation.set(.78*travel,.31*snap+1.14*apart,-2.06*travel+.13*Math.sin(15*pop)*apart)
    lower.rotation.set(.91*travel,-.21*snap-1.23*apart,1.34*travel-.10*Math.sin(16*pop)*apart)
    ball.visible=pop<.97
    // The paper has its full dimensions even inside the shell. No scale
    // animation: two folds, a short extraction, then a damped settling tilt.
    const pull=curve(u,splitAt+.134,.676)
    openness=curve(u,.34,openEnd)
    const arc=Math.sin(Math.PI*pull),bow=Math.sin(Math.PI*openness)
    const card=paper.root
    card.visible=stage.visible
    card.position.set(-.002*arc,.0028*pull+.008*arc,.009*pull+.004*arc)
    card.rotation.copy(ball.rotation)
    card.rotation.z+=.112*arc+.012*openness
    card.rotation.x+=-.13*arc+.17*bow
    card.rotation.y+=-.43*bow
    paper.update(openness,seconds)
    stage.updateWorldMatrix(true,true)
    stage.getWorldPosition(pathPosition)
  }
  function reset(){
    if(paper){paper.root.removeFromParent();paper.dispose();paper=null}
    stage.visible=false;model.feed(0,0,0,restZ)
    phase='idle';turn=unseal=elapsed=previous=clicks=seam=openness=0
    spin=ready=loaded=false
    current=press=recall=null
  }
  const off=hand.register('capsule',{
    root,pick:false,homeMatrix:home.toArray(),label:'夏日御签',subheading:'八月二十三日',
    size:.096,fitHeight:.84,fitRatio:.45,tilt:[.005,-.018],
    exit:[0,0,0],clearAt:lift/arrive,pickupMs:arrive*1000,returnMs:530,
    onOpen(){
      issue();phase='crank';spin=true;press=performance.now()
      sound('gachapon',.66)
    },
    onTap(hit){return ready&&paper.ticket(hit)&&take()},
    onKey(key){return key==='Enter'&&take()},
    packUntilReady(){
      if(!recall){
        ready=false
        recall={start:performance.now(),from:unseal,turn}
        if(openness>.1)sound('washiOpen',.42,0)
      }
      return unseal<.001
    },
    onFrame(dt,h){
      const now=performance.now(),t=h.path*arrive
      // Begin the opening only once the carrier has reached the camera.
      const returning=h.repacking||h.phase==='returning'
      const r=recall
      let opened=returning?0:Math.min(openEnd,Math.max(0,(now-h.start)/1000-arrive))
      if(h.repacking){
        opened=r.from*(1-curve(now-r.start,0,Math.max(80,358*r.from/openEnd)))
        h.recenter=true
      }
      spin=!returning&&t<turnTime
      turn=returning ? r.turn+(Math.round(r.turn)-r.turn)*curve((now-r.start)/250,0,1) : curve(t,0,turnTime)
      if(!returning)cues(t,opened)
      unseal=opened;elapsed=t
      position(t,opened,(now-press)*.001)
      ready=!returning&&openness>.996
      phase=returning?'return':ready?'read':t<exitTime?'crank':t<impact?'roll':
        t<lift?'bounce':t<arrive?'lift':unseal<splitAt?'twist':unseal<.34?'split':'unfold'
      if(!ready)ctx.wake()
    },
    onClose:reset
  })
  return {
    turn:()=>!dead&&!hand.active&&!room.interaction?.blocked&&hand.open('capsule'),
    take,get spinning(){return spin},
    get crank(){return turn},
    get paper(){return paper?.root||null},
    get state(){
      return {phase,current,issued,spinning:spin,ready,loaded,openness,seam,turn,elapsed,unseal,
        impacts:elapsed<impact?0:elapsed<impact+.05444?1:2,center:pathPosition.toArray(),
        lip:new T.Vector3(0,-.059,.021).applyMatrix4(frame).toArray(),
        ticket:ready?paper.root.localToWorld(world.set(0,-.035,.0001)).toArray():null}
    },
    dispose(){dead=true;off();reset();root.removeFromParent();model.dispose()}
  }
}
