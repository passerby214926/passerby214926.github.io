import {registerSlide} from './orgel-plates.js?v=8.7b19'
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

// Like the music-box portrait, this glass has a separately cut silhouette.
// Paths use the 1192 × 671 source coordinates. Only the mask is drawn here.
function cutGlass(T){
  const canvas=document.createElement('canvas')
  canvas.width=1440;canvas.height=811
  const g=canvas.getContext('2d')
  g.scale(canvas.width/1192,canvas.height/671)
  const figures=new Path2D(`
    M0 157 Q9 124 28 128 Q17 87 26 86 L44 121 Q128 81 188 139
    Q216 92 255 76 C242 37 298 27 292 68 Q301 69 298 74
    Q335 80 357 104 L368 74 L391 71 Q425 32 477 55
    Q495 37 468 18 Q500 36 480 56 Q504 70 518 100 L532 203
    Q543 143 553 84 C569 -1 690 -9 714 80 L721 104
    L731 101 L725 85 L752 85 C790 41 878 23 911 90 L903 100 L922 107
    Q982 23 1084 73 L1110 24 L1116 43 L1123 33 L1129 58 L1137 57
    L1118 86 L1134 84 L1127 93 Q1180 153 1192 156
    L1192 671 L890 671 L925 556 L866 426
    Q835 440 829 489 L824 530 L820 469 L826 438
    L807 456 Q799 490 755 478 L744 449 L730 439 L739 406 L741 364
    L718 349 L717 381 L722 393 L702 421 L703 471
    Q671 494 636 469 L645 388 Q618 360 646 348 L649 319
    L632 345 L593 352 L561 353 L552 381 L559 410 L553 414
    L554 443 Q528 460 512 444 L499 340 L470 345
    L476 427 L489 436 L478 447 L479 499 Q452 519 435 499
    L434 478 L404 477 L429 638 Q411 686 341 679 L301 627
    L266 639 L222 636 L158 674 L0 671 Z
    M496 183 L503 203 L497 234 L504 258 L533 205 L515 185 Z
    M720 128 Q713 160 706 167 L708 188 L728 170 L733 113 Z`)
  g.fillStyle='#fff'
  g.fill(figures,'evenodd')
  // A fine reflected bevel and a broad penumbra, baked once into the alpha.
  g.strokeStyle='rgba(255,255,255,.48)';g.lineWidth=2.2;g.lineJoin='round'
  g.shadowColor='rgba(255,255,255,.63)';g.shadowBlur=9;g.stroke(figures)
  const map=new T.CanvasTexture(canvas)
  map.anisotropy=4
  return map
}

const shaft=water+`
  void main(){
    float h=st.y, phase=t*motion*.58;
    float x=(st.x-.5)*.92;
    float beams=0.;
    for(int j=0;j<4;j++){
      float dx=x-(float(j)-1.5)*.116667*(1.+h*.12);
      float r=dx/(.036+.205*h);
      float silk=.74+.16*sin(24.*r+phase)*cos(13.*r-phase)+.09*cos(46.*r+.21*phase);
      beams+=exp(-r*r*4.9)*silk+.11*exp(-210.*pow(abs(abs(r)-.41),2.));
    }
    float cone=x/(.31+.56*h);
    float veil=smoothstep(.0,.068,h)*(1.-smoothstep(.29,.97,h));
    float wash=exp(-cone*cone*5.)*(.39+.07*sin(36.*cone+phase));
    vec3 honey=mix(vec3(1.,.665,.27),vec3(1.,.761,.455),night);
    vec3 tint=mix(honey,pool(.09),smoothstep(.02,.68,h)*(.76+.19*night));
    float bloom=exp(-32.*(h-.33)*(h-.33)-.9*cone*cone);
    gl_FragColor=vec4(tint,fade*veil*(beams*.54+wash*.50+.123*bloom)*(.86-.23*night+.08*lamp));
  }`

// Falloff extends beyond the cut glass. The shelf remains dimly visible
// through the air between the silhouettes and the bottles.
const penumbra=water+`
  void main(){
    vec2 p=(st-.5)*vec2(1.12,1.18);
    p.x+=.018*sin(t*.43*motion)*p.y;
    float r=length(p);
    float veil=1.-smoothstep(.20,.55,r);
    float light=exp(-116.*(r-.347)*(r-.347));
    vec3 ink=mix(vec3(.145,.085,.109),vec3(.055,.066,.148),night);
    vec3 sheen=mix(vec3(.31,.148,.043),vec3(.056,.211,.24),night);
    vec3 mist=ink+sheen*light*(.62+.25*sin(8.*p.x+t*motion+.24*ripple(p)));
    gl_FragColor=vec4(mist,veil*fade*(.77-.06*night));
  }`

const register=water+`
  uniform sampler2D seal;
  void main(){
    float a=texture2D(seal,st).a;
    vec3 brass=mix(vec3(1.,.675,.285),vec3(1.,.839,.58),night);
    gl_FragColor=vec4(brass,a*fade*(.57+.078*sin(t*motion)));
  }`

const picture=water+`
  uniform sampler2D printMap,cut;
  uniform float reveal,drain;
  void main(){
    vec2 uv=(st-.5)*1.20+.5;
    float a=t*motion;
    float wave=ripple(uv);
    float line=1.30*reveal-.15+.016*wave;
    float scan=(1.-smoothstep(line-.082,line+.064,uv.y))
              *smoothstep(drain*1.3-.29,drain*1.3-.10,uv.y+.025*wave);
    vec2 pos=clamp(uv+vec2(.00024,-.00018)*wave,0.,1.);
    vec3 rgb=texture2D(printMap,pos).rgb;
    float silhouette=texture2D(cut,pos).a;
    float taper=smoothstep(.0,.044+.073*smoothstep(.45,.91,abs(uv.y-.62)*2.),min(uv.x,1.-uv.x)+.004*wave)
               *smoothstep(.012,.28,uv.y+.015*wave)*(1.-smoothstep(.984,1.,uv.y));
    float l=dot(rgb,vec3(.262,.598,.14));
    float etch=clamp(dot(vec2(-.40,.29),vec2(dFdx(l),dFdy(l))),-.088,.10);
    float rim=min(1.,2.2*length(vec2(dFdx(silhouette),dFdy(silhouette))));
    float streak=uv.x-.33*uv.y-.32+.66*cos(a*.72);
    float beam=exp(-streak*streak*112.);
    float caustic=pow(max(0.,1.-abs(ripple(uv*1.23))),11.);
    vec3 copper=mix(vec3(.13,.057,.037),vec3(.076,.069,.15),night);
    vec3 honey=mix(vec3(.86,.526,.207),vec3(.43,.59,.715),night);
    vec3 milk=mix(vec3(1.,.894,.687),vec3(.905,.904,.886),night);
    float value=pow(max(l,.0),1.44);
    vec3 relief=mix(copper,honey,smoothstep(0.,.64,value));
    relief=mix(relief,milk,smoothstep(.50,1.,value));
    // Tint the silver emulsion while keeping the original blue and red inks.
    vec3 color=mix(rgb,relief,.403+.084*lamp-.039*night);
    vec3 gold=mix(vec3(1.,.733,.34),vec3(1.,.824,.59),night);
    color+=gold*(etch+.084*beam+.036*caustic+.12*exp(-abs(line-uv.y)*34.));
    float gilding=4.*silhouette*(1.-silhouette);
    color=mix(color,milk,min(.94,rim*.64+gilding*.58));
    color+=gold*(.045+.028*beam)*(1.-l);
    float faces=smoothstep(.43,.6,uv.y)*(1.-smoothstep(.84,.98,uv.y));
    float density=.74+.11*(1.-l)+.085*faces+.035*sin(9.*uv.y+3.*uv.x+a*.89);
    gl_FragColor=vec4(min(color,vec3(1.,.952,.925)),scan*fade*taper*silhouette*density);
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
    }else if(kind>2.5){
      float u=fract(a+t*motion*(.13+.09*b));
      float theta=t*motion*.48+c*tau+u*1.53;
      p.x+=.194+u*.17+.098*cos(theta);
      p.y+=.015+u*.57;
      p.z+=sin(theta)*(.04+.29*u);
      alpha=smoothstep(.01,.15,u)*(1.-smoothstep(.71,1.,u))*(.62+.32*sin(u*17.+b*11.));
      size=.008+.009*b+.009*step(.83,c);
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
    if(kind>2.5){
      float core=exp(-r*r*36.);
      float rays=.68*exp(-54.*abs(q.x*q.y)-r*2.7);
      vec3 gilt=mix(vec3(1.,.675,.304),vec3(1.,.98,.823),core+.21*night);
      gl_FragColor=vec4(gilt,alpha*(core+.24*exp(-4.*r*r)+rays));
      return;
    }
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
  const seal={value:null},cut={value:null}
  const common={seal,cut,t:clock,fade,night:l.night,lamp:l.lamp,drain,reveal,motion,pixels,printMap}
  const group=new T.Group()
  group.name='LAMUNATION! · fountain'
  group.visible=false
  const [sx,sy]=seat(0),sz=(seat(0)[2]+seat(3)[2])/2
  const center=new T.Vector3(sx,sy+.19,sz)
  let aura,orbit,panel,jets,loading,show=false,age=0,readyAt=0,exitAt=-1,frozen=0,count=0,home=null,aspect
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
    cut.value=cutGlass(T)
    seal.value=new T.CanvasTexture(registerSlide(false))
    seal.value.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
    aura=add(new T.Mesh(new T.PlaneGeometry(1,1),material(vertex,penumbra)),'smoked glass',32)
    orbit=add(new T.Mesh(new T.PlaneGeometry(.492,.492),material(vertex,register,true)),'gilt register',36)
    orbit.rotation.order='YXZ'
    orbit.rotation.set(-1.79,Math.PI/2,0)
    orbit.position.set(sx+.308,.872,sz)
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
      for(let n=0;n<184;n++){
        positions.push(x,y+.19,z)
        seeds.push(Math.random(),Math.random(),Math.random(),n<70?0:n<118?1:n<154?2:3)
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
    const width=Math.min(.65,aspect*1.14)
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
    motion.value=reduced.matches ? .24 : 1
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
    const time=age*motion.value
    panel.rotateY(.158*Math.sin(.55*time))
    const breath=1+.024*Math.sin(1.2*time)
    aura.position.copy(panel.position)
    aura.position.x-=.06
    aura.quaternion.copy(panel.quaternion)
    aura.scale.set(panel.scale.x*1.36*breath,panel.scale.y*1.51*breath,1)
    orbit.rotation.z=-.164*time
    orbit.rotation.x=-1.79+.018*Math.sin(.74*time)
    orbit.scale.setScalar(Math.min(1,panel.scale.x/.76)*(.75+.25*smooth(age/.92)))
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
      cut.value?.dispose();seal.value?.dispose();printMap.value?.dispose()
    }}
}
