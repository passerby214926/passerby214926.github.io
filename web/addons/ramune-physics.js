import {sodaOptics} from './ramune-optics.js?v=8.7b17'

const TAU=2*Math.PI
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const ease=v=>(v=clamp(v),v*v*(3-2*v))
const sealHeight=.1755,pressHeight=.196,glassRadius=.0085
// A tight lower bound on the lathed cavity. Distances in metres. Includes
// clearance for both opposed dimples, not just the outer turning profile.
const section=[
  [.008,.015],[.011,.021],[.014,.0221],[.098,.0221],[.106,.0211],
  [.112,.0181],[.116,.0141],[.120,.010],[.124,.0061],[.128,.0051],
  [.130,.0054],[.132,.00645],[.134,.0082],[.136,.0099],[.140,.0131],
  [.144,.0147],[.148,.0151],[.152,.0146],[.156,.0125],[.16,.011]
]
function radius(y){
  for(let i=1;i<section.length;i++){
    const [h,r]=section[i]
    if(y>h)continue
    const [last,s]=section[i-1]
    return s+(r-s)*clamp((y-last)/(h-last))
  }
  return 0
}

function effervescence(T,root,material,index){
  const capacity=168,rings=54
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,7),material,capacity+rings)
  mesh.name='CO2'
  mesh.renderOrder=8
  mesh.raycast=()=>{}
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.084,0),.092)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  root.add(mesh)
  let seed=821+index*701
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const stream=Array.from({length:capacity},(_,i)=>({
    theta:(i%7)*TAU/7+.21*rnd(),phase:rnd()*TAU,height:rnd(),start:.011+rnd()*.009,
    spread:.21+rnd()*.71,drift:.7+rnd()*.62,velocity:.18+rnd()*.22,
    size:.00025+.00115*rnd()**1.56
  }))
  const foam=Array.from({length:rings},(_,i)=>({
    theta:i*TAU/rings,phase:rnd()*TAU,spread:.0109+rnd()*.0033,size:.00041+rnd()*.00063
  }))
  const mat=new T.Matrix4()
  let bubbles=0,head=0
  // When the marble breaks the surface, nucleate at the wound in the water
  // and at the seven columns on the bottle floor. Avoid uniform white fog.
  function seedBurst(){
    for(let i=0;i<capacity;i++){
      const s=stream[i]
      const neck=i%3===0
      s.start=neck ? .137+rnd()*.011 : .011+rnd()*.009
      s.height=rnd()*(neck ? .93 : (i%4 ? .21 : 1))
      s.spread=neck ? .52+rnd()*.41 : .13+rnd()*.8
    }
  }
  function tick(dt,clock,opened,burst,cheer,ball,swell){
    const base=opened?28:0
    const count=base+(capacity-base)*clamp(Math.max(burst,.75*cheer)*2)
    const gas=Math.ceil(count)
    const froth=burst*1.34
    const ring=Math.ceil(rings*clamp(froth))
    bubbles=0;head=0
    mesh.visible=!!(gas+ring)
    if(!mesh.visible){mesh.count=0;return}
    for(let i=0;i<gas;i++){
      const s=stream[i]
      // Terminal rise increases with diameter; escaping gas entrains the
      // liquid most strongly just after opening. Streams turn up the neck.
      s.height+=dt*(s.velocity+s.size*115+burst*1.24+cheer*.86)*(.69+s.height*.87)*(.145/(.156-s.start))
      if(s.height>=1){
        s.height%=1
        s.start=burst>.34&&rnd()<.26 ? .128+rnd()*.017 : .011+rnd()*.008
      }
      const h=s.height
      const y=s.start+(.155-s.start)*h
      const theta=s.theta+s.drift*(h*1.82+.75*burst)+.138*Math.sin(clock*3.22+s.phase+8*h)
      const amount=ease((count-i)/Math.min(8,gas))
      let r=s.size*amount*(i<base ? .62+.38*burst : 1)*(.78+.22*h)*ease(h*16)*ease((1-h)*12)
      const width=radius(y)
      // A fast annular current flows around the ball. Cull tiny pockets in
      // the actual contact patch rather than sending gas through the marble.
      const dy=ball.y-y
      const near=Math.sqrt(Math.max(0,(glassRadius+r)**2-dy*dy))+Math.hypot(ball.x,ball.z)
      r=Math.min(r,width-near-.0001)
      if(r<.000026)continue
      const d=near+(width-r-near)*s.spread
      const x=d*Math.cos(theta),z=d*Math.sin(theta)
      const edge=.1558+swell*(x+.38*z)-y
      r=Math.min(r,edge*.83)
      if(r<.000026)continue
      mat.makeScale(r,r*(1.03+.09*burst),r).setPosition(x,y,z)
      mesh.setMatrixAt(bubbles++,mat)
    }
    for(let i=0;i<ring;i++){
      const s=foam[i]
      const a=s.theta+clock*.68
      const r=s.size*clamp(froth*2)*(.77+.23*Math.cos(clock*19+s.phase))
      const x=s.spread*Math.sin(a),z=s.spread*Math.cos(a)
      const y=.156+swell*(x+.38*z)+r*(.39+.35*Math.sin(clock*14+s.phase))
      mat.makeScale(r,r*.72,r).setPosition(x,y,z)
      mesh.setMatrixAt(bubbles+head++,mat)
    }
    mesh.count=bubbles+head
    mesh.instanceMatrix.needsUpdate=true
  }
  return {mesh,tick,seedBurst,get bubbles(){return bubbles},get foam(){return head}}
}

export function makeSoda(ctx,room,root,index){
  const suffix=String(index+1),store='natsu.ramune.'+suffix
  const parts={}
  for(const id of ['press','marble','glass','liquid','thread','collar','label','seal','dew']){
    parts[id]=root.getObjectByName(id+suffix)
  }
  const {press,marble}=parts
  const {THREE:T}=ctx
  const surface=root.userData.waterline??.156
  const stop=root.userData.seat??.1372
  const optics=sodaOptics(ctx,root,parts,index)
  const gas=effervescence(T,root,optics.foamMaterial,index)
  const local=new T.Vector3()
  let clock=0,age=-1,crossed=false,opened=false,fall=false
  let pops=0,shakes=0,bounces=0,impacts=0,velocity=0
  let burst=0,cheer=0,agitated=-10,flash=-10,jostled=-10,wave=0
  let releaseAt=null,wetAt=null,landAt=null
  try{opened=localStorage.getItem(store)==='1'}catch{}
  function save(){
    try{if(opened)localStorage.setItem(store,'1');else localStorage.removeItem(store)}catch{}
  }
  function play(id,gain){room.sfxAPI?.play(id,gain,0)}
  function seed(amount){
    agitated=clock;burst=amount
    gas.seedBurst()
  }
  function position(){
    press.scale.setScalar(1);press.rotation.set(0,0,0)
    press.position.set(0,pressHeight,0);press.visible=!opened
    marble.position.set(0,opened?stop:sealHeight,0)
  }
  function pop(){
    if(opened||age>=0)return false
    pops++;age=0;bounces=0;velocity=0;crossed=false
    releaseAt=wetAt=landAt=null
    ctx.wake();return true
  }
  function reset(){
    opened=fall=crossed=false;age=-1
    burst=cheer=wave=velocity=bounces=0
    agitated=jostled=flash=-10
    releaseAt=wetAt=landAt=null
    position();save()
    gas.tick(0,clock,false,0,0,marble.position,0)
    ctx.wake();return true
  }
  function cheers(){
    flash=clock;cheer=1;ctx.wake();return true
  }
  function shake(){
    if(!opened||fall||clock-jostled<.34)return false
    jostled=clock;shakes++;fall=true;velocity=.289
    bounces=0;crossed=true
    play('sodaStrike',.58)
    seed(.83)
    play('sodaFizz',.46)
    ctx.wake();return true
  }
  // The piston touches the marble before the gasket releases. Don't lift the
  // cap until the stem has cleared the circular rubber opening.
  function plunger(dt){
    age+=dt
    const push=.00127*ease(age/.12)+.00461*ease((age-.117)/.049)
    if(!opened){
      marble.position.y=sealHeight-push
      if(age>=.153){
        fall=opened=true;velocity=-.095
        releaseAt=clock
        save();play('sodaPop',1)
      }
    }
    const up=ease((age-.261)/.213),away=ease((age-.407)/.216)
    press.position.set(away*.029,pressHeight-push+.021*up+.004*Math.sin(away*Math.PI),0)
    press.rotation.z=-.71*away
    press.scale.setScalar(1-ease((age-.437)/.18)*.998)
    if(age>.62){press.visible=false;age=-1}
  }
  function falling(dt){
    const m=marble.position
    // Quadratic drag in the liquid, displaced volume of a spherical segment
    // and buoyancy of soda-lime glass (density ~2.5 times water).
    const f=clamp((surface+glassRadius-m.y)/(2*glassRadius))
    const wet=f*f*(3-2*f)
    const gravity=9.81*(1-.397*wet)
    velocity-=dt*(gravity+wet*velocity*(3.2+Math.abs(velocity)*17.4))
    m.y+=velocity*dt
    if(!crossed&&m.y-glassRadius<=surface){
      crossed=true;wetAt=clock
      seed(1);play('sodaFizz',.94)
    }
    if(m.y<=stop&&velocity<0){
      m.y=stop;impacts++;bounces++
      if(bounces===1)landAt=clock
      play('sodaStrike',clamp(-velocity*1.41,.17,.89))
      velocity=-velocity*.42
      if(bounces>=3||velocity<.043){velocity=0;fall=false}
    }
  }
  function update(dt,state,held){
    const n=Math.max(1,Math.ceil(dt*240)),step=dt/n
    for(let i=0;i<n;i++){
      clock+=step
      if(age>=0)plunger(step)
      if(fall)falling(step)
    }
    const t=clock-agitated
    const energy=jostled===agitated ? .83 : 1
    burst=energy*ease((3.31-t)/3.05)
    cheer=ease((1.92+flash-clock)/1.72)
    wave=.081*burst*Math.sin(23*t)*Math.exp(-2.47*t)
    const d=marble.position.y-stop
    const radial=opened?Math.min(.00198,d*.26+.00021)*Math.exp(-t*3):0
    marble.position.x=radial*Math.sin(36*t)
    marble.position.z=radial*Math.sin(19*t)*.67
    gas.tick(dt,clock,opened&&crossed||opened&&age<0,burst,cheer,marble.position,wave)
    optics.update(held,wave,cheer*(.64+.36*Math.sin(clock*17)))
  }
  function isTop(hit){
    if(!hit)return false
    const o=hit.object
    if(o===press||o===parts.collar||o===parts.seal||o===marble)return true
    return !!hit.point&&root.worldToLocal(local.copy(hit.point)).y>=.164
  }
  function dispose(){
    optics.dispose()
    gas.mesh.dispose()
  }
  position()
  update(0,null,0)
  return {update,pop,reset,shake,cheers,isTop,dispose,
    get opened(){return opened},
    get status(){return {
      phase:!opened?(age<0?'sealed':'pressing'):fall?'falling':burst>.004?'fizz':'open',
      opened,clock,pressY:press.position.y,pressVisible:press.visible,
      marbleY:marble.position.y,marbleV:velocity,liquidY:surface,
      burstsAt:wetAt,releaseAt,landAt,pops,shakes,impacts,bounces,
      burst,cheer,bubbles:gas.bubbles,foam:gas.foam
    }}
  }
}
