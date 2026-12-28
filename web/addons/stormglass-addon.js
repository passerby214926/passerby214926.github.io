import {waterline,createSnow} from './storm-crystals.js?v=8.7b11'
import {finishGlass} from './storm-optics.js?v=8.7b11'

const id='stormglass'
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))

function seat(T){
  const shade=new T.Mesh(new T.PlaneGeometry(.166,.143),new T.ShaderMaterial({
    uniforms:{weight:{value:1}},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 d;
      void main(){d=(uv-.5)*vec2(.166,.143);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 d; uniform float weight;
      void main(){
        float edge=1.-smoothstep(.064,.071,abs(d.y));
        float shadow=.51*(1.-smoothstep(.054,.068,length(d)))+
          .24*(1.-smoothstep(.056,.082,length(d-vec2(.004,-.004))));
        gl_FragColor=vec4(.039,.014,.011,shadow*weight*edge);
      }`}))
  shade.name='SHIO contact';shade.rotation.x=-Math.PI*.5
  shade.raycast=()=>{}
  return shade
}

export function install(room){
  let ctx,hand,root,carrier,model,water,snow,finish,shadow,off,dead=false
  let raised=0,clock=0,angle=0,speed=0,lastSwipe=-3,lastYaw=0,stroke=0,prev=0
  let taps=0,why='',sounded=0
  function impulse(amount,sign,source){
    taps++;why=source
    snow.stir(amount,sign)
    speed=clamp(speed+sign*amount*3.3,-5,5)
    if(room.sfxAPI?.play('stormShake',amount*.86,raised>.6?0:-.24))sounded++
    ctx.wake()
    return true
  }
  function shake(source='tap'){
    if(hand.activeId!==id||hand.phase!=='held')return false
    return impulse(1,taps%2?1:-1,source)
  }
  function frame(dt,h,ui){
    // Only a hand-driven stroke, never inertia or recentering, imparts
    // angular momentum. Integrate distance across high-refresh pointer events.
    const dx=h.yaw-lastYaw
    lastYaw=h.yaw
    if(h.phase!=='held'||!Object.hasOwn(ui.dataset,'rotating')){
      stroke=prev=0
      return
    }
    if(dx*prev<0)stroke=0
    if(dx!==0)prev=dx
    stroke=stroke*Math.exp(-dt*9)+dx
    if(Math.abs(stroke)>.36&&clock-lastSwipe>.24){
      impulse(clamp(.74+Math.abs(stroke)*.35,.86,1.16),Math.sign(stroke),'drag')
      lastSwipe=clock;stroke=0
    }
  }
  async function init(context){
    ctx=context
    const T=ctx.THREE
    ;[hand,model]=await Promise.all([ctx.inspectReady,ctx.loadModel('models/parts/stormglass.glb')])
    if(dead){ctx.disposeModel(model);return}
    const q=ctx.meta.quads.stormglass
    root=new T.Group();root.name='SHIO'
    // Centre the foot between the sill lip and the nearest sash runner.
    // Leave a finger of space beside the telescope's projecting tripod foot.
    root.position.set((q[0][0]+q[1][0])*.5-.021,ctx.meta.quads.window[2][1]+.00035,-1.83155)
    root.rotation.y=.28
    carrier=new T.Group();carrier.position.y=.117
    model.position.y=-.117;root.add(carrier);carrier.add(model)
    shadow=seat(T);shadow.position.copy(root.position);shadow.position.y+=.00042
    ctx.scene.add(root,shadow)
    water=waterline(T,model.userData.profile)
    water.updateCap()
    finish=finishGlass(ctx,root,model,water)
    snow=createSnow(T,model,water,finish.snow)
    snow.tick(0,false,true)
    root.updateMatrixWorld(true)
    const grip=root.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(0,.127,0))
    off=hand.register(id,{
      label:'风暴瓶',subheading:'SHIO　/　轻摇初雪',root,homeMatrix:grip.toArray(),
      size:.257,fitHeight:.72,fitRatio:.53,tilt:[.042,-.04],exit:[-.022,.045,.112],
      pickupMs:575,returnMs:460,clearAt:.12,
      onOpen(){lastYaw=-.04;impulse(.92,1,'pickup')},
      onProgress(k){raised=k;shadow.material.uniforms.weight.value=clamp(1-k*6,0,1)},
      onFrame:frame,onTap:()=>shake(),
      onKey:key=>key===' '&&shake('space'),
      onClose(){raised=angle=speed=0;carrier.rotation.set(0,0,0)}
    })
    room.stormglassAPI={root,shadow,open:()=>hand.open(id),shake:()=>shake('api'),
      close:()=>hand.activeId===id&&hand.close(),
      get status(){return {...snow.stats(),raised,taps,why,sounded,angle,level:water.level,
        up:water.up.toArray(),position:root.position.toArray(),atHome:hand.activeId!==id}}}
  }
  function update(dt){
    if(dead||dt<=0)return
    clock+=dt
    const n=Math.ceil(dt*100),step=dt/n
    for(let j=0;j<n;j++){
      speed-=(angle*257+speed*8.8)*step
      angle+=speed*step
      carrier.rotation.z=reduce.matches?0:angle*Math.min(raised*4,1)
      carrier.rotation.x=carrier.rotation.z*.22
      water.tick(model,step,angle)
      snow.tick(step,ctx.player.state.rain,j===n-1)
    }
    water.updateCap()
    finish.update()
  }
  function dispose(){
    dead=true;off?.()
    if(root){delete root.userData.bindCollectibleGlass;finish?.dispose();snow?.dispose();ctx.disposeModel(root)}
    if(shadow)ctx.disposeModel(shadow)
    delete room.stormglassAPI
  }
  return room.registerAddon(id,{init,update,dispose})
}
