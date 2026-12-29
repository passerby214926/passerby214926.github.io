import {shadowSlide,blossomSlide,registerSlide} from './orgel-plates.js?v=8.7b19'

const tau=Math.PI*2
const slow=matchMedia('(prefers-reduced-motion: reduce)')
const vertex=`
varying vec2 at;
void main(){
  at=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const shared=`
uniform float clock,night,mood,burn,beat,lamp;
varying vec2 at;
vec3 gold(){return mix(vec3(1.,.679,.349),vec3(.98,.741,.48),night);}
vec3 pink(){return mix(vec3(1.,.532,.537),vec3(1.,.745,.795),night);}
vec3 source(){return mix(gold(),pink(),mood);}
`
const lampGlass=`
void main(){
  vec2 uv=at-.5;
  float r=length(uv*vec2(1.,1.36));
  float a=exp(-r*r*29.)*.33+exp(-r*r*173.)*.66;
  gl_FragColor=vec4(mix(gold(),vec3(1.,.897,.682),a),a*(.69+.14*beat)*burn);
}`
const beam=`
void main(){
  float y=at.y;
  float phase=clock*.67;
  float x=(at.x-.5)/(.134+.71*y);
  float edge=1.-smoothstep(.29,.72,abs(x));
  float grain=.63+.23*sin(28.*x+phase)*sin(15.*x-phase)+.10*cos(55.*x+.21*phase);
  float core=exp(-x*x*7.)*(.36+.61*grain)+.24*pow(max(0.,1.-abs(x)*1.39),.82);
  float base=smoothstep(.0,.095,y)*(1.-smoothstep(.17,.96,y));
  float cone=base*edge*(core+.17*exp(-280.*(abs(x)-.39)*(abs(x)-.39)));
  vec3 tint=mix(vec3(1.,.632,.273),mix(vec3(.715,.614,.84),pink(),mood),y);
  gl_FragColor=vec4(tint,cone*burn*(.39+.06*beat-.05*night));
}`
// Tinted falloff in the illuminated volume. It also limits the contrast
// of the shelf spines behind the projected engraving.
const penumbra=`
void main(){
  vec2 v=at-.5;
  v.x+=.032*sin(clock*.38)*v.y;
  float r=length(v*vec2(1.18-.27*mood,1.));
  float core=1.-smoothstep(.037,.498,r);
  vec3 violet=mix(vec3(.208,.112,.139),vec3(.15,.093,.211),night);
  float edge=exp(-97.*(r-.321)*(r-.321));
  float wash=.58+.42*sin(atan(v.y,v.x)*3.+clock*.7);
  vec3 mist=violet+edge*wash*mix(vec3(.24,.104,.062),vec3(.32,.084,.186),mood);
  gl_FragColor=vec4(mist,core*burn*(.65-.08*night));
}`
const plate=`
uniform sampler2D picture;
uniform float blossom,opacity;
void main(){
  vec4 pix=texture2D(picture,at);
  if(pix.a<.001)discard;
  vec2 p=at-.5;
  float a=pix.a*mix(smoothstep(.056,.174,at.y)*(1.-smoothstep(.938,1.,at.y)),smoothstep(.125,.32,at.x+at.y*.17),blossom);
  float l=dot(pix.rgb,vec3(.262,.598,.14));
  vec2 slope=vec2(dFdx(l),dFdy(l));
  float rim=clamp(2.*length(vec2(dFdx(a),dFdy(a))),0.,1.);
  float etch=clamp(dot(vec2(-.42,.29),slope),-.088,.097);
  float streak=p.x-.3*p.y+.63*cos(clock*.67);
  float line=exp(-streak*streak*124.);
  float gleam=.6+.32*sin(11.*p.y+4.*p.x+clock*.92);
  vec3 copper=mix(vec3(.129,.049,.049),vec3(.093,.056,.162),night);
  vec3 tint=mix(vec3(.766,.455,.191),vec3(.871,.376,.461),blossom);
  tint=mix(tint,vec3(.59,.386,.276),night*(1.-blossom)*.65);
  vec3 milk=mix(vec3(.956,.843,.645),vec3(.874,.819,.821),night*.86);
  milk=mix(milk,vec3(.999,.834+.022*night,.76+.09*night),blossom);
  // Most of the original summer dress lies above 80% luma. Preserve
  // those last tones instead of reducing the lace to flat white.
  float densityCurve=mix(pow(max(.0,l),1.7),l,blossom*.55);
  vec3 pigment=mix(copper,tint,min(1.,densityCurve*1.68));
  pigment=mix(pigment,milk,max(.0,(densityCurve-.574)/.426));
  vec3 tintGlass=vec3(1.,.765,.401)*mix(.088,.026,blossom);
  vec3 lit=tintGlass*(line+.25*gleam)+etch*vec3(.93,.72,.48);
  vec3 color=mix(pigment+lit,vec3(.988,.821,.582),rim*.38);
  color=min(color,vec3(.984,.884,.858));
  float face=1.-smoothstep(.058,.157,length(p-vec2(.045,.292)));
  float density=.75+.124*(1.-l)+.035*gleam+.106*face;
  gl_FragColor=vec4(color,a*burn*opacity*density*(gl_FrontFacing?1.:.86));
}`
const ring=`
uniform sampler2D seal;
uniform float notes;
void main(){
  float a=texture2D(seal,at).a;
  float gain=mix(1.,mood,notes);
  vec3 color=mix(gold(),pink(),notes*.68);
  gl_FragColor=vec4(color,a*burn*gain*(.86+.13*beat));
}`
const petalVertex=`
attribute vec4 seed;
uniform float clock;
uniform vec3 breeze;
varying vec2 at;
varying float weight;
void main(){
  at=uv;
  float t=fract(seed.x+clock/(3.12+.84*seed.y));
  float a=seed.z*6.28318;
  float f=clock*1.8+a;
  float r=(.034+seed.y*.084)*(1.-exp(-t*3.9));
  vec3 c=vec3(cos(a+2.7*t)*r,.025+(.212+.085*seed.w)*(1.-exp(-4.3*t))-.115*t*t,sin(a+t*2.7)*r*.82);
  c+=breeze*t*t*.062+vec3(.016*sin(f),.011*cos(.8*f),.009*sin(.73*f))*t;
  float roll=f*1.3;
  float pitch=sin(f*1.32)*1.393;
  vec3 p=position*(.006+.0071*seed.w);
  p.yz=mat2(cos(pitch),sin(pitch),-sin(pitch),cos(pitch))*p.yz;
  p.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p.xy;
  p.xz=mat2(cos(f),sin(f),-sin(f),cos(f))*p.xz;
  weight=smoothstep(.0,.19,t)*(1.-smoothstep(.69,1.,t));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+c,1.);
}`
const petalFragment=`
varying float weight;
void main(){
  float y=at.y,x=abs(at.x-.5);
  float h=y+.151*exp(-x*x*105.);
  float r=pow(max(0.,sin(h*3.14159)),.52)*(.26+.23*y);
  float a=1.-smoothstep(r-.071,r+.005,x);
  float vein=.18*exp(-x*x*470.);
  vec3 c=mix(vec3(.98,.396,.38),vec3(1.,.966,.974),y*.72+.2*night+vein);
  gl_FragColor=vec4(c,a*weight*mood*burn*.91);
}`

function motes(T,shader,uniforms){
  const g=new T.BufferGeometry()
  const pos=new Float32Array(3*88)
  for(let i=0;i<pos.length;i++)pos[i]=((137*i*i+167*i+307)%1009)/1009
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  const m=shader(`
   varying float fade;
   varying float sharp;
   void main(){
     vec2 p=gl_PointCoord-.5;
     float r=length(p);
     float core=exp(-r*r*162.);
     float halo=.26*exp(-r*r*16.);
     float rays=.71*exp(-212.*abs(p.x*p.y)-r*5.)*sharp;
     gl_FragColor=vec4(mix(source(),vec3(1.,.98,.816),core),burn*fade*(core+halo+rays));
   }`,uniforms,true,`
    uniform float clock,pixels;uniform vec3 breeze;
    varying float fade;varying float sharp;
    void main(){
      float t=fract(position.x+clock*(.15+.085*position.z));
      float h=position.y*6.283+clock*.49+t*1.2;
      float r=.017+t*(.038+position.z*.075);
      vec3 p=vec3(cos(h)*r,.017+t*.271,sin(h)*r);
      p+=breeze*t*t*.035;
      vec4 view=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      sharp=step(.80,position.x);
      fade=smoothstep(.05,.20,t)*(1.-smoothstep(.64,1.,t))*(.69+.31*sin(18.*t+11.*position.y));
      gl_PointSize=clamp((.004+.006*position.z+.005*sharp)*pixels*projectionMatrix[1][1]/(-2.*view.z),2.,65.);
    }`)
  const o=new T.Points(g,m)
  o.frustumCulled=false
  return o
}

// Each mechanism owns its own resources and envelope. Only the lamp optics,
// material setup and dust simulation are shared.
export function createGlassRig(ctx,anchor,prefix){
  const T=ctx.THREE
  const origin=new T.Group()
  origin.position.fromArray(anchor)
  origin.name=prefix+' · lantern';origin.visible=false
  const [ex,,ez]=ctx.meta.origin
  origin.rotation.y=Math.atan2(ex-anchor[0],ez-anchor[2])
  ctx.scene.add(origin)
  const images=[]
  const u={clock:{value:0},burn:{value:0},mood:{value:0},beat:{value:0},night:ctx.lightUniforms.night,
    lamp:ctx.lightUniforms.lamp,breeze:{value:new T.Vector3()},pixels:{value:1}}
  const shader=(fragment,uniforms,plus=false,v=vertex)=>new T.ShaderMaterial({
    uniforms,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthTest:true,depthWrite:false,toneMapped:false,
    blending:plus?T.AdditiveBlending:T.NormalBlending,vertexShader:v,fragmentShader:shared+fragment})
  const add=(name,o,order)=>{
    o.name=prefix+' · '+name;o.raycast=()=>{};o.renderOrder=order
    origin.add(o);return o
  }
  const sheet=(name,w,h,y,m,z=0,order=16)=>{
    const o=add(name,new T.Mesh(new T.PlaneGeometry(w,h),m),order)
    o.position.set(0,y,z)
    return o
  }
  const tex=canvas=>{
    const map=new T.CanvasTexture(canvas)
    map.anisotropy=Math.min(4,ctx.renderer.capabilities.getMaxAnisotropy())
    images.push(map)
    return map
  }
  function dispose(){
    origin.removeFromParent()
    for(const o of origin.children){o.geometry.dispose();o.material.dispose()}
    for(const map of images)map.dispose()
  }
  const dust=()=>add('rising dust',motes(T,shader,u),19)
  return {origin,u,shader,add,sheet,tex,dust,dispose,lampGlass,beam,penumbra,ring}
}

export function createProjection(ctx,room){
  const T=ctx.THREE
  const {origin,u,shader,add,sheet,tex,dust,dispose:releaseRig}=createGlassRig(ctx,ctx.meta.animatedParts.musicbox.glassLidPivot,'Orgel')
  origin.name='Orgel · glass lantern'
  const fire=sheet('filament',.156,.121,-.015,shader(lampGlass,u,true),0,12)
  fire.rotation.x=-.58
  const cone=sheet('taper',.367,.284,.123,shader(beam,u,true),-.024,13)
  const aura=sheet('under glass',.355,.361,.17,shader(penumbra,u),-.06,12)
  const cuts=[0,1].map(i=>{
    const m=shader(plate,{...u,opacity:{value:0},picture:{value:null},blossom:{value:i}})
    const o=sheet(i?'cherry ink':'engraved portrait',i?.232:.211,i?.243:.211,.171,m)
    o.visible=false;o.rotation.order='YXZ';o.rotation.x=-.12
    return o
  })
  const orbits=[0,1].map(i=>{
    const m=shader(ring,{...u,notes:{value:i},seal:{value:null}},true)
    const d=i?.212:.213
    const o=sheet(i?'score':'brass register',d,d,i?.13:.079,m,0,i?17:14)
    o.rotation.order='YXZ';o.rotation.x=i?-1.17:-1.4
    return o
  })
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,4,5))
  const seed=new Float32Array(4*30)
  for(let i=0;i<seed.length;i++)seed[i]=((163*i*i+739*i+383)%1019)/1019
  g.instanceCount=30
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4))
  const petals=add('falling blossom',new T.Mesh(g,shader(petalFragment,u,false,petalVertex)),18)
  petals.frustumCulled=false
  dust()
  let loaded=false,dead=false,requested=false,fade=0,track=0
  function ready(){
    if(requested)return
    requested=true
    orbits.forEach((o,i)=>o.material.uniforms.seal.value=tex(registerSlide(i)))
    cuts[1].material.uniforms.picture.value=tex(blossomSlide())
    shadowSlide().then(canvas=>{
      if(dead)return
      cuts[0].material.uniforms.picture.value=tex(canvas)
      loaded=true;ctx.wake()
    }).catch(()=>{requested=false})
  }
  function update(dt,index,strength,level){
    if(dead)return
    origin.visible=strength>.0005
    if(!origin.visible)return
    ready()
    track=index
    u.burn.value=strength
    fade=Math.min(1,fade+dt*2.56)
    u.clock.value+=slow.matches?0:Math.min(dt,.045)
    const t=u.clock.value
    u.beat.value+=(level-u.beat.value)*(1-Math.exp(-dt*11))
    u.pixels.value=ctx.renderer.domElement.height
    u.mood.value+=Math.sign(index-u.mood.value)*Math.min(dt*1.43,Math.abs(index-u.mood.value))
    const mood=u.mood.value*u.mood.value*(3-2*u.mood.value)
    const field=room.windField||{}
    u.breeze.value.set(field.drift||0,0,(field.throughFabric||0)*(field.gust||0)-.4*(field.fan||0)).applyQuaternion(inverse)
    cuts[0].visible=loaded&&mood<1
    cuts[1].visible=orbits[1].visible=petals.visible=mood>0
    for(let i=0;i<2;i++){
      const o=cuts[i]
      o.material.uniforms.opacity.value=i?mood:(1-mood)*fade
      o.rotation.y=.47*Math.sin(.45*t+.21*i)
      o.position.y=(i?.175:.174)+.0028*Math.sin(1.02*t)
      orbits[i].rotation.z=(i?.128:-.17)*t
    }
    cone.rotation.z=.028*Math.sin(.56*t)
    aura.scale.setScalar(.958+.043*Math.sin(.98*t)+.019*level)
  }
  const inverse=origin.quaternion.clone().invert()
  return {update,dispose(){dead=true;releaseRig()},get status(){return {active:origin.visible,track,loaded,opacity:u.burn.value,mix:u.mood.value,
    petals:petals.visible&&origin.visible?g.instanceCount:0,time:u.clock.value,angle:cuts[track]?.rotation.y}}}
}
