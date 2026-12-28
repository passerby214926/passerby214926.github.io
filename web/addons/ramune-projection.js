import {loadPrint} from '../network.js'

const artURL=new URL('../art/eggs/lamunation-cg.webp',import.meta.url)
const duration=14.1
const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
const vertex=`
  varying vec2 st;
  void main(){
    st=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const water=`
  uniform float t,fade,night,lamp,motion;
  varying vec2 st;
  float ripple(vec2 p){
    float a=t*motion;
    return sin(p.x*23.+sin(p.y*13.+a)+a)*cos(p.y*28.+p.x*3.-a*.8)
          +.53*sin(dot(p,vec2(51.,39.))-a*1.4);
  }
  vec3 pool(float k){
    return mix(vec3(.40,.90,1.),vec3(1.,.88,.62),k*(.74+.22*lamp-.18*night));
  }`

// One continuous field across the four necks. The caustics get narrower
// towards each source, with a broad aquamarine penumbra above.
const shaft=water+`
  void main(){
    float h=st.y;
    float x=(st.x-.5)*.92;
    float glow=0.,glint=0.;
    for(int j=0;j<4;j++){
      float dx=x-(float(j)-1.5)*.116667*(1.+h*.36);
      float r=dx/(.019+.132*h);
      float wav=ripple(vec2(r*.081,h*.4));
      glow+=exp(-r*r*1.7)*(.60+.19*wav);
      glint+=exp(-pow(abs(r+.075*wav),2.)*35.);
    }
    float veil=smoothstep(.0,.065,h)*(1.-smoothstep(.28,1.,h));
    float lit=1.-smoothstep(.18,1.,h);
    float power=fade*veil*(glow*.44+glint*.37)*(.77-.15*night+.12*lamp);
    gl_FragColor=vec4(pool(.14+lit*.44),power);
  }`

// The picture and its blue-green shadow share the same dissolving contour.
// Image data is sampled as display RGB, matching the room's final pass.
const picture=water+`
  uniform sampler2D printMap;
  uniform float reveal,drain;
  void main(){
    vec2 uv=(st-.5)*1.20+.5;
    float wave=ripple(uv);
    float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)*.69);
    float seam=edge+.006*wave+.004*sin(uv.x*77.+uv.y*57.+motion*t);
    float fill=smoothstep(-.012,.038,seam);
    float fog=smoothstep(-.065,.024,seam);
    float rim=exp(-abs(seam)*115.);
    float line=1.30*reveal-.15+.024*wave;
    float scan=(1.-smoothstep(line-.088,line+.078,uv.y))
                 *smoothstep(drain*1.3-.29,drain*1.3-.10,uv.y+.024*wave);
    vec2 pos=clamp(uv+vec2(.0006,-.00035)*wave,0.,1.);
    vec3 ink=texture2D(printMap,pos).rgb;
    vec3 light=pool(.25+.21*sin(uv.x*6.+t*.3));
    float lace=pow(max(0.,1.-abs(ripple(uv*1.32))),13.);
    ink*=vec3(1.+.012*lamp,1.,1.+.029*night);
    ink+=light*(.038*lace+.14*exp(-abs(line-uv.y)*39.))*(1.-ink*.8);
    vec3 tint=mix(vec3(.036,.25,.30),ink,fill*.975);
    tint+=light*(.62*rim+.15*(1.-fill));
    gl_FragColor=vec4(tint,scan*fade*mix(.48*fog,.964-.017*night,fill));
  }`

// A thin refracting core follows each jet until it breaks into droplets.
// Twenty ribbons share one indexed draw, including their sunlit edges.
const jetVertex=`
  uniform float t,motion;
  attribute vec3 jet;
  varying float side,life,energy;
  void main(){
    float u=uv.y,seed=jet.x;
    float pulse=.6+.4*sin(19.*t+seed*40.);
    float surge=1.-smoothstep(.47,1.64,t);
    float rise=smoothstep(0.,.21,t);
    vec3 p=position;
    float arc=(.03+.11*surge)*motion*rise;
    p.x+=.103*(1.-pow(1.-u,6.))+u*(.065+.04*seed);
    p.y+=arc*jet.y*(4.*u*(1.-u));
    p.z+=jet.z*(.52+surge)*u*motion+.003*u*sin(29.*u-t*15.+seed);
    p.z+=uv.x*(1.-.86*u)*(.0017+.0024*surge)*(.7+pulse*.55);
    side=uv.x;life=u;energy=rise*(.62+.31*pulse)*(1.-smoothstep(1.48,2.15,t));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`
const jetFragment=`
  varying float side,life,energy;
  uniform float fade,t;
  void main(){
    float gleam=exp(-15.*abs(side-.44))+.4*exp(-9.*abs(side+.62));
    vec3 rgb=mix(vec3(.30,.81,.97),vec3(1.,1.,.92),min(1.,gleam+.31));
    float a=(.36+gleam*.85+.08*sin(54.*life-t*32.))*(1.-smoothstep(.63,1.,abs(side)));
    gl_FragColor=vec4(rgb,a*energy*fade*(1.-smoothstep(.28,.93,life)));
  }`

// xyz are world-space bottle mouths. Seed values never change on the CPU.
// Ballistic spray, entrained bubbles and the rising final veil share one draw.
const sprayVertex=`
  attribute vec4 seed;
  uniform float t,fade,motion,pixels,drain;
  varying float alpha,kind,gold;
  void main(){
    float a=seed.x,b=seed.y,c=seed.z;
    kind=seed.w;
    float tau=6.2831853;
    float size=.002+.008*b*b;
    vec3 p=position;
    if(kind<.5){
      float age=t-.61*a*a;
      float u=clamp(age/(.61+.64*b),0.,1.);
      float h=(.058+.164*b)*motion*4.*u*(1.-u);
      p+=vec3(.103*(1.-pow(1.-u,6.))+(.12+.12*c)*u*motion,h,sin(c*tau)*(.03+.13*a)*u*motion);
      alpha=step(0.,age)*(1.-smoothstep(.60,1.,u))*.97;
      size+=.003*c;
    }else{
      float phase=fract(a+t*(.18+.16*b)*motion);
      float u=kind<1.5?phase:drain*.85+a*.38;
      float h=u*(.41+.31*b);
      p.x+=.062+h*.65+.033*cos(c*tau+t*motion);
      p.y+=h;
      p.z+=(c-.5)*(.103+.42*u)+.018*sin(a*8.+t*motion*2.);
      alpha=smoothstep(0.,.10,u)*(1.-smoothstep(.67,1.,u));
      alpha*=kind<1.5?smoothstep(.07,.54,t)*.72:smoothstep(0.,.18,drain);
      size*=.67+1.28*c*c;
    }
    alpha*=fade;
    gold=step(.79,c);
    vec4 v=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp(size*pixels*projectionMatrix[1][1]/max(.1,-2.*v.z),1.4,42.);
  }`
const dropFragment=`
  varying float alpha,kind,gold;
  uniform float night,lamp;
  void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float r=length(q);
    float ring=exp(-abs(r-.77)*10.);
    float glint=exp(-dot(q+vec2(.32,.42),q+vec2(.32,.42))*16.);
    vec3 tint=mix(vec3(.46,.89,1.),vec3(1.,.85,.54),gold*(.84+.14*lamp));
    float a=(ring*.86+glint+(.43-.35*step(.5,kind)))*(1.-smoothstep(.79,1.,r));
    gl_FragColor=vec4(mix(tint,vec3(1.),glint+.14),alpha*a*(1.-.08*night));
  }`

export function createRamuneProjection(ctx,room,seat,signal){
  const {THREE:T,camera,scene,lightUniforms:l}=ctx
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const clock={value:0},fade={value:0},drain={value:0},reveal={value:0}
  const motion={value:1},pixels={value:1},printMap={value:null}
  const common={t:clock,fade,night:l.night,lamp:l.lamp,drain,reveal,motion,pixels,printMap}
  const group=new T.Group()
  group.name='LAMUNATION! · fountain'
  group.visible=false
  const [sx,sy]=seat(0),sz=(seat(0)[2]+seat(3)[2])/2
  const center=new T.Vector3(sx,sy+.19,sz)
  let panel,jets,loading,show=false,age=0,readyAt=0,exitAt=-1,frozen=0,count=0,home=null,aspect
  function mount(){
    const material=(vert,frag,additive=false)=>new T.ShaderMaterial({
      uniforms:common,vertexShader:vert,fragmentShader:frag,
      transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
      blending:additive?T.AdditiveBlending:T.NormalBlending
    })
    function add(mesh,name,order){
      mesh.name='Ramune · '+name;mesh.renderOrder=order
      mesh.frustumCulled=false;mesh.raycast=()=>{};group.add(mesh)
      return mesh
    }
    const light=add(new T.Mesh(new T.PlaneGeometry(.92,.52),material(vertex,shaft,true)),'shafts',34)
    light.position.copy(center).add(new T.Vector3(.194,.22,0))
    light.rotation.set(.55,Math.PI/2,0,'YXZ')
    panel=add(new T.Mesh(new T.PlaneGeometry(1,1),material(vertex,picture)),'summer print',35)
    const waterMesh=new T.BufferGeometry(),roots=[],uv=[],streams=[],index=[]
    for(let j=0;j<4;j++){
      const [x,y,z]=seat(j)
      for(let k=-2;k<=2;k++){
        const seed=Math.abs(Math.sin(j*15+k*7))
        for(let i=0;i<=24;i++){
          const n=roots.length/3
          for(const side of [-1,1]){
            roots.push(x,y+.19,z);uv.push(side,i/24)
            streams.push(seed,1.28-.29*Math.abs(k)+.16*seed,k*.031)
          }
          if(i<24)index.push(n,n+1,n+2,n+2,n+1,n+3)
        }
      }
    }
    waterMesh.setAttribute('position',new T.Float32BufferAttribute(roots,3))
    waterMesh.setAttribute('jet',new T.Float32BufferAttribute(streams,3))
    waterMesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    waterMesh.setIndex(index)
    const sheet=material(jetVertex,jetFragment)
    sheet.side=T.DoubleSide;sheet.forceSinglePass=true
    jets=add(new T.Mesh(waterMesh,sheet),'fountains',37)
    const geom=new T.BufferGeometry(),positions=[],seeds=[]
    for(let j=0;j<4;j++){
      const [x,y,z]=seat(j)
      for(let n=0;n<154;n++){
        positions.push(x,y+.19,z)
        seeds.push(Math.random(),Math.random(),Math.random(),n<70?0:n<118?1:2)
      }
    }
    geom.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geom.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
    add(new T.Points(geom,material(sprayVertex,dropFragment)),'spray',36)
    scene.add(group)
  }
  function prepare(){
    if(loading||printMap.value)return
    loading=loadPrint(T,artURL,'high',undefined,signal).then(map=>{
      if(signal.aborted){map.dispose();return}
      printMap.value=map
      if(panel)panel.scale.y=panel.scale.x*map.image.height/map.image.width
      ctx.wake()
    }).catch(()=>{}).finally(()=>{loading=null})
  }
  function frame(){
    aspect=camera.aspect
    const width=Math.min(.657,aspect*1.17)
    panel.scale.set(width*1.20,width*1.20*(printMap.value ? printMap.value.image.height/printMap.value.image.width : 671/1192),1)
    const fov=Math.max(38,2*Math.atan(width/(2*.83*aspect))*180/Math.PI)
    const dir=center.clone().sub(camera.position)
    ctx.focusView(Math.atan2(dir.x,-dir.z),-.268,fov)
  }
  function start(){
    if(!panel)mount()
    prepare()
    count++;age=0;exitAt=-1;readyAt=-1;reveal.value=0;drain.value=0
    show=group.visible=true
    home=[-camera.rotation.y,camera.rotation.x,camera.fov]
    frame()
    const dir=center.clone().sub(camera.position).normalize()
    const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0)
    room.sfxAPI?.play('lamunation',.85,dir.dot(right))
    ctx.wake()
  }
  function cancel(){
    if(!show)return false
    if(exitAt<0){exitAt=age;frozen=fade.value}
    ctx.wake();return true
  }
  function update(dt){
    if(!show)return
    if(room.inspectAPI.active||room.puzzleAPI?.active||room.interaction?.blocked){
      home=null;cancel()
    }
    if(camera.aspect!==aspect&&exitAt<0)frame()
    age+=dt;clock.value=age
    motion.value=reduced.matches ? .34 : 1
    jets.visible=age<2.15
    pixels.value=ctx.renderer.domElement.height
    if(readyAt<0&&printMap.value)readyAt=age
    panel.visible=readyAt>=0
    const end=exitAt<0?smooth((age-duration+1.1)/1.1):smooth((age-exitAt)/.52)
    fade.value=(1-end)*(exitAt<0?smooth(age/.12):frozen)
    drain.value=end
    reveal.value=readyAt<0?0:smooth((age-Math.max(.35,readyAt))/.8)
    panel.position.set(sx+.335,1.056+.006*motion.value*Math.sin(1.72*age)+.065*end,sz)
    panel.lookAt(camera.position)
    if(end>=1){
      group.visible=show=false
      if(home)ctx.focusView(...home)
      home=null
    }
  }
  function outside(e){
    if(!show||!e.isPrimary||e.button!==0||room.inspectAPI.active)return
    const ray=new T.Raycaster()
    ray.setFromCamera({x:2*e.clientX/innerWidth-1,y:1-2*e.clientY/innerHeight},camera)
    const hit=panel.visible&&ray.intersectObject(panel,false)[0]
    if(!hit||Math.max(Math.abs(hit.uv.x-.5),Math.abs(hit.uv.y-.5))>1/2.4)cancel()
    e.stopImmediatePropagation();e.preventDefault()
  }
  function wheel(e){
    if(show){e.preventDefault();e.stopImmediatePropagation()}
  }
  ctx.renderer.domElement.addEventListener('wheel',wheel,{capture:true,passive:false,signal})
  ctx.renderer.domElement.addEventListener('pointerdown',outside,{capture:true,signal})
  return {start,prepare,update,cancel,
    get status(){return {active:show,count,seconds:age,progress:Math.min(1,age/duration),ready:!!printMap.value,
      closing:show&&(exitAt>=0||drain.value>0),reveal:show?reveal.value:0,reduced:reduced.matches}},
    dispose(){
      group.removeFromParent()
      for(const child of group.children){child.geometry.dispose();child.material.dispose()}
      printMap.value?.dispose()
    }}
}
