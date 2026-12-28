// Sky coordinates follow the baked window's horizon, as in window-atmosphere.
// Only the visitors leave that projection and travel through the actual sashes.
const aperture=1.0582,glassZ=-1.884,skyZ=-3.78
const uniform=value=>({value})
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
const sat=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,k)=>a+(b-a)*k
const count=6
const vertex=`
varying vec2 q;
void main(){
  q=vec2(.5)+position.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`

// Reversed dispersion on the weaker secondary arc. Keep both legs behind
// the island ridge and let just a trace of haze drift over the bow.
const band=`
varying vec2 q;
uniform float amount,age;
vec4 spectrum(float x,float contrast){
  vec3 l=(x-vec3(.44,.004,-.44))*vec3(2.36,2.57,2.9);
  vec3 col=exp(-l*l);
  col.r+=.23*exp(-19.*(x+.64)*(x+.64));
  col=vec3(.24)+.75*col;
  return vec4(col,contrast*(1.-smoothstep(.32,1.0,abs(x))));
}
void main(){
  vec2 d=q-vec2(.483,.299);
  float r=length(d);
  float distance=abs(r-.562);
  if(distance>.14||q.y<.44)discard;
  float sky=smoothstep(.436+.094*q.x,.575+.094*q.x,q.y);
  float vapour=.93+.05*sin(32.*q.y+sin(12.*q.x)+age*.26)+.02*cos(68.*q.y+9.*q.x);
  float k=amount*sky*vapour;
  vec4 mainBow=spectrum((r-.507)/.039,.306);
  vec4 second=spectrum((.614-r)/.041,.118);
  float veil=(1.-smoothstep(.503,.612,r))*.056;
  float gap=smoothstep(.526,.555,r)*(1.-smoothstep(.568,.612,r))*.075;
  gl_FragColor=vec4(k*(mainBow.rgb*mainBow.a+second.rgb*second.a+veil*vec3(1.,.90,.78)+gap*vec3(.21,.185,.33)),
    k*(mainBow.a+second.a+veil+gap));
}`

const reflection=`
varying vec2 q;
uniform vec4 flowers[6];
uniform vec4 hues[6];
uniform float amount,age;
float g(vec2 d){return exp2(-dot(d,d));}
void main(){
  float coast=.409-.007*(q.x-.5);
  float sea=smoothstep(.195,.366,q.y)*(1.-smoothstep(coast-.002,coast+.001,q.y));
  float ripples=sin(314.*q.y+9.*q.x+sin(247.*q.y+age*2.9)+age*2.);
  float facets=pow(max(0.,sin(673.*q.y+ripples+age*4.)),5.);
  vec3 light=vec3(0.);
  for(int i=0;i<6;i++){
    vec4 p=flowers[i]; float t=p.z;
    if(t<0.||t>2.4)continue;
    vec2 off=q-p.xy;
    float fade=exp(-t*1.57);
    float sky=smoothstep(.44+.094*q.x,.61+.094*q.x,q.y);
    float haze=g(off*vec2(5.,7.))*(.20+.28*exp(-7.*t))*sky;
    float wave=exp2(-pow(abs(off.x+.033*ripples)*8.,2.0))*(.106+.64*facets);
    vec3 fringe=mix(hues[i].rgb,vec3(1.,.529,.221),.21);
    light+=fringe*fade*(1.16*haze+sea*wave);
  }
  gl_FragColor=vec4(light,amount);
}`

// Each point stores one sample from the ballistic path of a burning star.
// The white-hot head, cooling tail and ascending fuse share the same draw.
const starVertex=`
uniform vec4 flowers[6];
uniform vec4 hues[6];
uniform float amount,pixels;
attribute vec3 seed;
varying vec3 color;
varying float alpha;
void main(){
  int j=int(seed.x);
  vec4 flower=flowers[j],hue=hues[j];
  float tail=seed.y,h=seed.z,k=position.z;
  float kind=hue.w,age=flower.z;
  float chrys=1.-step(.5,kind);
  float willow=step(.5,kind)*(1.-step(1.5,kind));
  float heart=step(1.5,kind)*(1.-step(2.5,kind));
  float starlight=step(2.5,kind);
  float delay=tail*(.275+.24*willow+.055*starlight);
  float t=age-delay;
  bool fuse=h<0.;
  float life=1.44+.51*abs(h)+.54*willow+.22*starlight;
  if(t<-.83||t>life||fuse!=(t<0.)){
    gl_Position=vec4(3.,3.,1.,1.);gl_PointSize=1.;alpha=0.;color=vec3(0.);return;
  }
  vec2 p=flower.xy;
  float size;
  if(fuse){
    float k1=clamp(1.+t/.83,0.,1.);
    p+=vec2(.013*sin(t*3.)+.002*sin(17.*t),-(flower.y-.416)*pow(1.-k1,1.65));
    color=vec3(1.,.68,.27);
    alpha=smoothstep(.02,.28,k1)*exp(-tail*4.1);
    size=.0067;
  }else{
    float a=k*6.2831853;
    vec2 vec=position.xy;
    float core=step(.76,h)*chrys;
    vec*=1.-core*.58;
    vec.y+=willow*(.087-.12*h);
    if(heart>.5){
      float x=sin(a);
      vec=vec2(16.*x*x*x,13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a)+1.7)/16.;
      vec*=mix(.946+.076*h,.565+.055*h,step(.83,h));
    }
    if(starlight>.5)vec=vec*vec2(1.1,.68)*(.6+.4*abs(cos(a*2.5)));
    float expansion=1.-exp(-t*(2.97-.73*willow+.15*h));
    p+=flower.w*vec*expansion;
    p+=vec2(.013*t*t*(.59+.41*h),-t*t*(.04+.028*willow+.016*starlight));
    float decay=1.-smoothstep(.57*life,life,t);
    float blink=.78+.22*cos(t*14.+73.*k);
    blink*=mix(1.,.62+.38*cos(t*29.+141.*h),starlight);
    color=mix(hue.xyz,vec3(1.,.883,.538),.14*h+.68*core);
    color=mix(color,vec3(1.,.665,.256),tail*.65*willow);
    color=mix(color,vec3(1.,.958,.856),.49*exp(-5.*t));
    size=.0043+.0018*h+.0016*willow;
    alpha=.87*blink*decay*exp(-tail*(3.3-1.3*willow))*smoothstep(0.,.125,t);
  }
  vec4 mv=modelViewMatrix*vec4(p-.5,0.,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(1.28*size*pixels*(1.-tail*.47)/max(.1,-mv.z),1.48,14.);
  alpha*=amount*smoothstep(.437+.094*p.x,.505+.094*p.x,p.y)*(1.-smoothstep(.958,1.023,p.y));
}`
const starFragment=`
varying vec3 color;
varying float alpha;
void main(){
  vec2 d=gl_PointCoord-.5;
  float l=dot(d,d);
  vec3 fringe=mix(color,vec3(1.,.547,.247),.37);
  vec3 emission=color*(.83*exp2(-43.*l))+fringe*(.124*exp2(-14.*l));
  gl_FragColor=vec4(emission,alpha*(1.-smoothstep(.125,.25,l)));
}`

function stars(T,mobile){
  let s=823
  const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
  const lanes=mobile?121:202,steps=mobile?15:25
  const coords=[],seed=[]
  for(let j=0;j<count;j++)for(let i=0;i<lanes;i++){
    const angle=i*2.399963+j*3.402
    const length=i===0?0:Math.sqrt(1-(1-(2*i-1)/(lanes-1))**2)*(.93+.12*rand())
    const k=rand(),h=i===0?-1:rand()
    for(let n=0;n<steps;n++){
      coords.push(Math.cos(angle)*length,Math.sin(angle)*length,k)
      seed.push(j,n/steps,h)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('seed',new T.Float32BufferAttribute(seed,3))
  return g
}

const gold=[1,.552,.149],sakura=[1,.31,.483],ice=[.272,.634,1],pearl=[1,.868,.635]
// Seconds after curtain-up, centre in aperture space, radius, family, colour.
const score=[
  [.99,.412,.738,.181,0,gold],[1.79,.674,.706,.129,1,sakura],
  [2.56,.203,.682,.119,3,ice],[3.19,.479,.78,.186,0,pearl],
  [4.23,.697,.745,.119,2,sakura],[4.66,.232,.798,.138,1,gold],
  [5.51,.46,.645,.114,3,sakura],[6.22,.305,.818,.156,0,ice],
  [6.81,.649,.753,.188,1,gold],[7.59,.451,.717,.154,2,sakura],
  [8.56,.168,.718,.139,0,pearl],[9.22,.682,.793,.176,3,ice],
  [10.22,.404,.743,.216,0,gold],[11.23,.20,.691,.117,1,ice],
  [11.67,.691,.76,.129,2,sakura],[12.52,.355,.768,.157,1,sakura],
  [12.98,.636,.747,.187,0,gold],[13.24,.433,.817,.172,3,pearl]
]

const lampVertex=`
attribute vec2 pulse;
uniform float pixelScale;
varying float intensity;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(pixelScale*(.092+.027*pulse.y)/max(.5,-mv.z),18.,156.);
  intensity=pulse.x;
}`
const lampFragment=`
varying float intensity;
void main(){
  vec2 q=gl_PointCoord-.5;
  float r=dot(q,q);
  float a=.99*exp2(-951.*r)+.44*exp2(-191.*r)+.205*exp2(-29.*r);
  gl_FragColor=vec4(mix(vec3(1.,.59,.049),vec3(1.,.968,.37),exp2(-384.*r)),min(a*intensity,1.));
}`

// Compute the free intervals after all four panels, even if they have
// changed places. Do not send small lights through a closed centre line.
function opening(parts){
  const spans=['outerLeft','innerLeft','innerRight','outerRight'].map(id=>{
    const node=parts.getPart(id),b=node.userData.part.bounds
    const hw=(b.max[0]-b.min[0])/2
    return [node.position.x-hw,node.position.x+hw]
  }).sort((a,b)=>a[0]-b[0])
  let edge=-1.264,best=.012,at=0
  for(const [a,b] of spans.concat([[1.264,1.264]])){
    const left=Math.max(edge,-1.258),right=Math.min(a,1.258)
    if(right-left>best){at=(left+right)*.5;best=right-left}
    edge=Math.max(edge,b)
  }
  return [at,Math.max(0,best*.5-.012)]
}

function visitors(T,ctx){
  const g=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(15),3).setUsage(T.DynamicDrawUsage)
  const pulse=new T.BufferAttribute(new Float32Array(10),2).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',pos);g.setAttribute('pulse',pulse)
  const px=uniform(0)
  const cloud=new T.Points(g,new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,
    depthTest:true,depthWrite:false,toneMapped:false,vertexShader:lampVertex,fragmentShader:lampFragment,
    uniforms:{pixelScale:px}}))
  const paths=[[-.248,1.133,-1.054],[.585,1.319,-1.637],[.181,1.233,-1.031],
    [-.442,1.446,-1.609],[.027,1.545,-1.458]]
  cloud.name='Visitors from the sea'
  cloud.raycast=()=>{}
  cloud.frustumCulled=false;cloud.renderOrder=6;cloud.visible=false
  ctx.scene.add(cloud)
  let elapsed=-1,aborting=-1,indoor=0,lastGate=0
  const start=new Float32Array(15)
  function retreat(){
    if(elapsed===-1||aborting>=0)return
    aborting=0;start.set(pos.array)
  }
  function tick(dt,frameHeight){
    if(elapsed<0)return
    elapsed+=dt
    if(aborting>=0)aborting+=dt
    const [gate,span]=opening(ctx.partAPI)
    if(span>0)lastGate=gate
    const t=elapsed
    indoor=0;cloud.visible=true
    px.value=frameHeight
    if(t>=14.3||aborting>=1.34){stop();return}
    for(let j=0;j<5;j++){
      const phase=j*2.4,seed=j*.244
      const u=t-seed
      const [x,y,z]=paths[j]
      const v=u*(1.46+.086*j)+phase
      const gateX=lastGate+(j-2)*.33*Math.min(.454,span),gateY=1.51+.075*Math.sin(phase)
      const approach=smooth((u+.10)/1.1),glide=smooth((u-1.12)/2.3)*(1-smooth((u-10.27)/1.93))
      const gone=smooth((u-12.22)/1.02)
      const wave=.057*Math.cos(1.93*v+1.6)+.036*Math.sin(.65*v)
      let X=gateX+glide*(x-gateX+.139*Math.cos(v)+.048*Math.sin(.53*v+1.))
      // A pair swoops down in front of the CRTs, first clearing the
      // upper bevel and the warm plastic behind both monitors.
      let Y=gateY+.032*Math.sin(2.31*v)+glide*(y-gateY+wave)
      if(j===0||j===2)Y+=.264*Math.sin(Math.PI*glide)
      let Z=mix(-2.75,-1.923,approach)+glide*(z+1.923+.119*Math.sin(.976*v))-.77*gone
      let a=smooth(u/.62)*(1-gone)
      if(aborting>=0){
        const escape=smooth(aborting/(.82+.113*j))
        X=mix(start[j*3],gateX,escape);Y=mix(start[j*3+1],gateY,escape)+.275*Math.sin(Math.PI*Math.pow(escape,.67))
        Z=mix(start[j*3+2],span>0?-1.983:-1.858,escape)
        a*=1-smooth((escape-.53)/.47)
      }
      // Blink out in the foliage's vicinity and reappear a little higher.
      const f=.5+.5*Math.sin(2.124*v+.475*Math.sin(1.42*v+1.))
      const flash=.395+.815*f*f+.16*Math.sin(.74*v+phase)
      pos.setXYZ(j,X,Y,Z);pulse.setXY(j,a*flash,sat(glide))
      if(Z>glassZ&&a>.1)indoor++
    }
    pos.needsUpdate=pulse.needsUpdate=true
  }
  function stop(){cloud.visible=false;elapsed=aborting=-1;indoor=0}
  return {tick,retreat,stop,begin(){elapsed=0;aborting=-1},get active(){return elapsed>=0},
    get status(){return {fireflies:elapsed,retreating:aborting>=0,indoor,
      positions:elapsed>=0?[...pos.array]:[],gate:lastGate}},
    dispose(){cloud.removeFromParent();g.dispose();cloud.material.dispose()}}
}

export function summerSky(ctx,room){
  const T=ctx.THREE
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const mobile=matchMedia('(pointer: coarse)').matches
  const eye=new T.Vector3().fromArray(ctx.meta.origin)
  const depth=(skyZ-eye.z)/(glassZ-eye.z),radius=depth*aperture
  const at=new T.Vector3(0,ctx.meta.animatedParts.window.pieces.innerLeft.pivot[1],glassZ)
  at.sub(eye).multiplyScalar(depth).add(eye)
  const visitorsAPI=visitors(T,ctx)
  const flowers=Array.from({length:count},()=>new T.Vector4(.5,.7,10,.16))
  const hues=flowers.map(()=>new T.Vector4())
  const night={flowers:uniform(flowers),hues:uniform(hues),pixels:uniform(0),age:uniform(0),amount:uniform(0)}
  const mist={age:uniform(0),amount:uniform(0)}
  let arco=-1,show=-1,scheduled=0,lit=0,cracked=0,bursts=0,calls=0,disposed=false
  let rainbowTail=0,festivalTail=0
  const objects=[]
  function add(name,geometry,uniforms,fs,vs=vertex){
    const material=new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,transparent:true,
      depthTest:true,depthWrite:false,toneMapped:false,
      blending:fs===band?T.NormalBlending:T.AdditiveBlending,premultipliedAlpha:fs===band,
      stencilWrite:true,stencilWriteMask:0,stencilFuncMask:64,stencilFunc:T.EqualStencilFunc,stencilRef:0})
    const o=vs===vertex?new T.Mesh(geometry,material):new T.Points(geometry,material)
    o.name=name;o.position.copy(at);o.scale.set(radius,radius,1.)
    o.frustumCulled=false;o.renderOrder=-10.5;o.raycast=()=>{};o.visible=false
    ctx.scene.add(o);objects.push(o)
    return o
  }
  const bow=add('After the rain',new T.PlaneGeometry(1.54,1.04),mist,band)
  const water=add('Festival on the water',new T.PlaneGeometry(1.65,1.04),night,reflection)
  const sparks=add('August fireworks',stars(T,mobile),night,starFragment,starVertex)
  function rainbow(){
    if(disposed||arco>=0)return false
    if(show>=0)festivalTail=.61
    arco=rainbowTail=0
    // Let the flock come into the opening from behind the left sash.
    if(!reduced.matches)room.sceneryAPI?.birds(.101)
    ctx.wake();return true
  }
  function festival(){
    if(disposed||show>=0)return false
    if(arco>=0)rainbowTail=.66
    show=festivalTail=lit=scheduled=cracked=0
    for(const f of flowers)f.z=10
    room.sceneryAPI?.setFestival(true)
    ctx.wake();return true
  }
  function fireflies(){
    if(disposed||reduced.matches||visitorsAPI.active)return false
    visitorsAPI.begin();ctx.wake();return true
  }
  function endShow(){
    show=-1
    water.visible=sparks.visible=false
    room.sceneryAPI?.setFestival(false)
    room.airAPI?.setFestival(0)
  }
  function cancel(){
    if(arco>=0)rainbowTail=.66
    if(show>=0)festivalTail=.61
    visitorsAPI.retreat()
  }
  function update(dt,state){
    if(disposed||arco<0&&show<0&&!visitorsAPI.active)return
    const n=state.lights.night
    const scale=ctx.renderer.domElement.height*ctx.camera.projectionMatrix.elements[5]*.5
    const visible=room.sceneryAPI?.status.visible!==false
    if(arco>=0){
      if(!rainbowTail&&(n>.55||ctx.player.state.rain))rainbowTail=.66
      arco+=dt
      mist.age.value=arco
      mist.amount.value=(1-n)*smooth(arco/1.86)*smooth((16-arco)/2.45)*(rainbowTail?smooth(rainbowTail/.66):1.)
      bow.visible=visible&&mist.amount.value>.001
      if(arco>=16||rainbowTail>0&&(rainbowTail-=dt)<=0){
        arco=-1;bow.visible=false
      }
    }
    if(show>=0){
      if(show>1&&n<.5&&!festivalTail)festivalTail=.61
      show+=dt
      const amount=smooth((15-show)/.68)*n*(festivalTail?smooth(festivalTail/.61):1.)
      night.age.value=show
      // The portrait budget uses fewer samples per tail. Preserve the
      // angular width of a core on low-density panels without enlarging
      // close-up stars or increasing the number of points.
      night.pixels.value=radius*(mobile?Math.max(scale,1070):scale)
      night.amount.value=amount*(reduced.matches?.49:1.)
      for(const f of flowers)f.z+=dt
      while(scheduled<score.length&&score[scheduled][0]-.83<=show){
        const j=scheduled++%count,[t,x,y,r,k,c]=score[scheduled-1]
        flowers[j].set(x,y,show-t,r)
        hues[j].set(...c,k)
      }
      while(lit<scheduled&&score[lit][0]<=show){
        const [,x,,,k]=score[lit++]
        if(festivalTail)continue
        bursts++
        if(room.sfxAPI?.play('firework',k===0?.86:.61,(x-.5)*1.35))calls++
      }
      while(cracked<lit&&score[cracked][0]+.48<=show){
        const [,x,,,k]=score[cracked++]
        if(!festivalTail&&(k===0||k===3))room.sfxAPI?.play('fireCrackle',.51,(x-.5)*1.35)
      }
      room.airAPI?.setFestival(amount*smooth(show/.8))
      water.visible=sparks.visible=visible&&amount>.005
      if(show>=15||festivalTail>0&&(festivalTail-=dt)<=0)endShow()
    }
    if(reduced.matches)visitorsAPI.stop()
    else visitorsAPI.tick(dt,scale)
  }
  function dispose(){
    if(disposed)return
    disposed=true;endShow()
    visitorsAPI.dispose()
    for(const o of objects){o.removeFromParent();o.material.dispose();o.geometry.dispose()}
  }
  return {update,rainbow,festival,fireflies,retreat:visitorsAPI.retreat,dispose,cancel,
    get status(){return {rainbow:arco,festival:show,bursts,sounds:calls,
      ...visitorsAPI.status}}}
}
