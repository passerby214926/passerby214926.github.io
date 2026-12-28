// The lathed glass sits on the original, baked walnut coaster. Only the
// contents move relative to the base. All dimensions here are in metres.
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>(t=clamp(t),t*t*(3-2*t))
const step=(t,a,b)=>ease((t-a)/(b-a))

// Trace a refracted ray into the same six linear-radiance layers as the room.
// No second full-screen render or offscreen transmission buffer is needed.
const optics=`
precision highp sampler2DArray;
uniform sampler2DArray lightMaps,extraLightMaps;
uniform bool splitAtlas;
uniform float lamp,night,crt,gal;
uniform float teaHeight,teaAmount,teaHover;
varying vec3 teaLocal;
vec3 teaFace(vec3 d){
  vec3 a=abs(d);
  if(a.z>=max(a.x,a.y))return d.z<0.?vec3(.5+.5*vec2(d.x,-d.y)/a.z,0.):vec3(.5+.5*vec2(-d.x,-d.y)/a.z,5.);
  if(a.x>=a.y)return d.x>0.?vec3(.5+.5*vec2(d.z,-d.y)/a.x,1.):vec3(.5+.5*vec2(-d.z,-d.y)/a.x,2.);
  return d.y>0.?vec3(.5+.5*vec2(d.x,-d.z)/a.y,3.):vec3(.5+.5*vec2(d.x,d.z)/a.y,4.);
}
vec3 teaLayer(sampler2DArray tex,vec3 p,float slot){
  vec3 rgb=textureLod(tex,vec3(p.xy,6.*p.z+slot),0.).rgb;
  return (exp2(rgb*11.000704)-1.)/128.;
}
vec3 teaScene(sampler2DArray tex,vec3 p){
  vec3 c=teaLayer(tex,p,0.);
  if(night<1.)c+=(1.-night)*teaLayer(tex,p,1.);
  if(night>0.)c+=night*teaLayer(tex,p,2.);
  if(lamp>.001)c+=lamp*teaLayer(tex,p,3.);
  if(crt>.001)c+=crt*teaLayer(tex,p,4.);
  if(gal>.001)c+=gal*teaLayer(tex,p,5.);
  return min(c,vec3(5.));
}
vec3 teaProbe(vec3 dir){
  vec3 p=teaFace(dir);
  vec3 incidentTea=vec3(0.);
  if(splitAtlas&&p.z>=3.){
    incidentTea=teaScene(extraLightMaps,vec3(p.xy,p.z-3.));
  }else{
    incidentTea=teaScene(lightMaps,p);
  }
  return incidentTea;
}
`
const glass=`
  vec3 nGlass=inverseTransformDirection(normal,viewMatrix);
  vec3 vGlass=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  float nv=clamp(dot(nGlass,vGlass),0.,1.);
  float f=pow(1.-nv,3.);
  vec3 sky=mix(vec3(1.,.779,.516),vec3(.148,.312,.793),night)
          +lamp*vec3(.33,.153,.061)+crt*vec3(.053,.103,.134)+gal*vec3(.051,.04,.026);
  vec3 R=reflect(-vGlass,nGlass);
  vec3 V=refract(-vGlass,nGlass,1./1.52);
  vec3 teaRadiance=teaProbe(mix(-vGlass,V,.39));
  // Low, warm window reflection, a softer overhead card, and the sharp
  // reflected frame. Keep the environment and specular edges clear at night.
  float sunLine=pow(max(0.,1.-abs(R.x-.255)*3.2),6.)*smoothstep(.15,.75,-R.z);
  float rim=pow(max(0.,1.-abs(R.y-.185)*5.),5.);
  vec3 bounce=min(vec3(1.8),reflectedLight.indirectSpecular*2.6);
  vec3 glints=sky*(sunLine*2.4+.5*rim+.09*f)+bounce;
  vec3 skyFill=sky*(.8+.2*nGlass.y);
  float glow=1.+.065*teaHover;
  #ifdef BREW
    // Tapered optical thickness through the tea. Amber transmission tends
    // towards honey at the edges and a deeper roasted orange through the cup.
    float thickness=.17+.83*sqrt(nv);
    vec3 absorb=exp(-thickness*vec3(.43,2.88,6.17));
    float rimTop=clamp(nGlass.y,0.,1.);
    float brightEdge=.53*exp(-abs(teaLocal.y-.014)*156.);
    vec3 brown=mix(skyFill,vec3(1.,.587,.251),.09);
    vec3 tint=absorb*(.52*teaRadiance+brown*(.48+brightEdge+.17*rimTop));
    // A thin meniscus, darker directly under the surface, picks up the window.
    float line=exp(-abs(teaLocal.y-teaHeight)*690.);
    outgoingLight=tint*(1.-.4*line)+glints*(.083+.33*f+.19*rimTop)
      +(.018*rimTop+.084*line)*sky;
    diffuseColor.a=(.921+.067*nv)*smoothstep(.0,.038,teaAmount);
  #elif defined(ICE)
    float below=smoothstep(-.009,.01,teaHeight-teaLocal.y)*smoothstep(.03,.16,teaAmount);
    vec3 iceBase=.61*teaRadiance+.46*skyFill*vec3(.80,.922,1.15);
    iceBase*=mix(vec3(1.),vec3(.93,.33,.097),below*.94);
    float iceRim=pow(1.-nv,1.45);
    outgoingLight=iceBase+skyFill*vec3(.67,.82,1.12)*(.119+.82*iceRim)+glints*.65;
    diffuseColor.a=.34+.47*iceRim;
  #elif defined(BUBBLE)
    outgoingLight=skyFill*.83+glints; diffuseColor.a=.48+.27*f;
  #elif defined(DEW)
    outgoingLight=mix(teaRadiance,skyFill,.22+.46*f)+glints*1.3;
    diffuseColor.a=.22+.46*f+.12*rim;
  #elif defined(POLISH)
    outgoingLight=.47*teaRadiance+.79*skyFill+glints;diffuseColor.a=.29+.53*f;
  #elif defined(INNER)
    outgoingLight=.88*teaRadiance+.12*skyFill+glints*.64;diffuseColor.a=.49+.29*f;
  #else
    float foot=1.-smoothstep(.009,.015,teaLocal.y);
    float lip=smoothstep(.147,.151,teaLocal.y);
    float coolFilm=.016+.025*smoothstep(.01,.06,teaLocal.y)*(1.-smoothstep(.114,.144,teaLocal.y));
    float edge=.53*f+.31*foot+.32*lip;
    outgoingLight=glow*(mix(.89*teaRadiance,skyFill,.14+.44*edge)+glints);
    diffuseColor.a=min(.907,coolFilm+.022+edge+min(.44,length(glints)*.34));
  #endif
  #include <opaque_fragment>
`

function finish(ctx,root,params){
  const T=ctx.THREE,u=ctx.lightUniforms
  const layers={INNER:3,BREW:4,ICE:5,BUBBLE:6,OUTER:7,POLISH:8,DEW:9}
  const seen=new Set()
  root.traverse(mesh=>{
    if(!mesh.isMesh)return
    const m=mesh.material
    const type=({glassOuter:'OUTER',glassInner:'INNER',liquid:'BREW',condensation:'DEW',annealedBands:'POLISH'})[mesh.name]
      ||(m.name.startsWith('Frost')?'BUBBLE':'ICE')
    mesh.renderOrder=layers[type]
    if(seen.has(m))return
    seen.add(m)
    m.transparent=true;m.depthWrite=false;m.side=T.FrontSide
    m.envMapIntensity=.85
    m.defines={...m.defines,[type]:1}
    m.customProgramCacheKey=()=>'mugicha/'+type
    m.onBeforeCompile=s=>{
      for(const name of ['lightMaps','extraLightMaps','splitAtlas','lamp','night','gal','crt'])s.uniforms[name]=u[name]
      Object.assign(s.uniforms,params)
      s.vertexShader='varying vec3 teaLocal;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        teaLocal=position;
        #ifdef ICE
          teaLocal.y=(modelMatrix*vec4(position,1.)).y-teaBase;
        #endif
      `)
      if(type==='ICE')s.vertexShader='uniform float teaBase;\n'+s.vertexShader
      s.fragmentShader=optics+s.fragmentShader.replace('#include <opaque_fragment>',glass)
    }
  })
}

export function install(room){
  let ctx,T,root,liquid,raw,cubes,origin,foot,centre,aim,axis,up,lean,unity,register,shadow
  let phase='idle',count=0,t=0,seconds=0,level=1,tilt=0,hover=0,dead=false
  let levels,bottom,full,played=0,curve=0,wave=0,previous=NaN
  const uniforms={teaHeight:{value:0},teaAmount:{value:1},teaHover:{value:0},teaBase:{value:0}}
  function label(){return count===3?'再倒一杯冰麦茶':'冰麦茶 · 喝一口'}
  function bind(){
    register?.()
    register=ctx.registerHotspot('tea',{label:label(),onClick:sip,onHover:on=>{hover=Number(on)}})
  }
  function sip(){
    if(dead||phase!=='idle'||room.inspectAPI?.active||room.fxAPI?.modal)return false
    t=played=0
    phase=count===3?'refill':'sip'
    room.sfxAPI?.play(phase==='sip'?'tea':'teaPour',phase==='sip'?.89:.97)
    ctx.wake()
    return true
  }
  function contents(){
    const fill=bottom+(full-bottom)*level
    uniforms.teaBase.value=root.position.y
    uniforms.teaHeight.value=fill*Math.cos(tilt)
    uniforms.teaAmount.value=level
    liquid.visible=level>.0001
    // Surface is horizontal in world space even when the glass tips. The
    // capillary ridge follows the wall profile instead of shrinking in X/Z.
    up.set(0,1,0).applyQuaternion(lean.copy(root.quaternion).invert())
    const height=(x,z)=>clamp((fill-bottom-(x*up.x+z*up.z)/up.y+wave*(x+.4*z))/(.145-bottom))*(.145-bottom)+bottom
    const signature=level+tilt*2+wave*.05
    if(liquid.visible&&signature!==previous){
      const g=liquid.geometry,a=g.attributes.position
      for(let i=0;i<a.count;i++){
        const k=i*3,x=raw[k],y=raw[k+1],z=raw[k+2]
        const v=(y-bottom)/(full-bottom)
        const newY=bottom+v*(height(x,z)-bottom)
        const taper=(.0397+.043*newY)/(.0397+.043*y)
        a.setXYZ(i,x*taper,newY,z*taper)
      }
      a.needsUpdate=true
      g.computeVertexNormals()
      previous=signature
    }
    const buoyancy=step(level,0,.29)
    for(const [i,cube] of cubes.entries()){
      const sway=Math.sin(1.84*seconds+i*2.47),u=(i%3)*.00071
      const dx=i===0||i===3?-1:1,dz=i<2?1:-1
      const x=dx*(.01355+u+buoyancy*.001*sway)
      const z=dz*(.01358+buoyancy*.0007*Math.cos(seconds*2+i))
      const iceY=height(x,z)+.0019-.0023*i+.00145*sway+.007*curve*Math.sin(27*seconds+i*1.1)
      const y=Math.max(bottom+.0156,Math.min(.135,iceY))
      cube.position.set(x,y,z)
      cube.rotation.set(.08*dx+buoyancy*.052*sway,.073*dz+.065*curve*sway,.073*dz+.062*buoyancy*Math.cos(seconds+i))
    }
  }
  function pose(k){
    const cam=ctx.camera
    const lift=step(k,.0,.39)*(1-step(k,.652,1))
    const rotation=step(k,.226,.495)*(1-step(k,.58,.826))
    tilt=rotation*(.475+.13*count)
    const half=Math.tan(cam.fov*Math.PI/360)
    const reach=Math.min(.76,Math.max(.164,.145/(half*Math.min(1,cam.aspect*1.4))))
    aim.set(0,-half*reach*.25,-reach).applyQuaternion(cam.quaternion).add(cam.position)
    centre.copy(origin).add(foot).lerp(aim,lift)
    centre.y+=.088*Math.sin(Math.PI*lift)
    axis.set(1,0,0).applyQuaternion(cam.quaternion)
    root.quaternion.setFromAxisAngle(axis,tilt)
    root.position.copy(centre).sub(up.copy(foot).applyQuaternion(root.quaternion))
    shadow.material.uniforms.weight.value=1-step(lift,0,.27)
  }
  function update(dt){
    if(dead||!(dt>0))return
    seconds+=dt
    uniforms.teaHover.value+=(hover-uniforms.teaHover.value)*(1-Math.exp(-13*dt))
    if(phase!=='idle'){
      const drinking=phase==='sip'
      const k=t=clamp(t+dt/(drinking?1.06:1.16))
      const l=drinking?step(k,.374,.664):step(k,.04,.924)
      level=drinking?levels[count]*(1-l)+levels[count+1]*l:l
      if(drinking)pose(k)
      curve=Math.sin(Math.PI*k)
      if(drinking&&k>.39&&played===0){room.sfxAPI?.play('teaSip');played++}
      if(!drinking&&k>.24&&played===0){room.sfxAPI?.play('tea',.78);played++}
      if(drinking&&k>.968&&played===1){room.sfxAPI?.play('teaSet',.82);played++}
      if(k===1){
        count=drinking?count+1:0
        phase='idle';t=0;curve=0;level=levels[count]
        root.position.copy(origin);root.quaternion.copy(unity)
        bind()
      }
    }
    wave=curve*.049*Math.sin(26*seconds)
    contents()
  }
  function dispose(){
    dead=true
    register?.()
    if(root)ctx.disposeModel(root)
    if(shadow)ctx.disposeModel(shadow)
    delete room.teaAPI
  }
  async function init(context){
    ctx=context;T=ctx.THREE
    const data=ctx.meta.teaGlass
    root=await ctx.loadModel(data.model)
    if(dead){ctx.disposeModel(root);return}
    origin=new T.Vector3(...data.pivot)
    root.position.copy(origin);root.name='Mugicha'
    levels=data.levels;bottom=data.liquidBottomY-origin.y;full=data.liquidFullY-origin.y
    up=new T.Vector3();axis=new T.Vector3();lean=new T.Quaternion();unity=new T.Quaternion()
    centre=new T.Vector3();aim=new T.Vector3();foot=new T.Vector3(0,.078,0)
    liquid=root.getObjectByName('liquid')
    raw=liquid.geometry.attributes.position.array.slice()
    liquid.frustumCulled=false
    cubes=root.getObjectByName('iceCubes').children
    finish(ctx,root,uniforms)
    shadow=new T.Mesh(new T.PlaneGeometry(.114,.114),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{weight:{value:1}},
      vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;uniform float weight;void main(){
        float a=atan(p.y,p.x);
        float d=length(p);
        float stain=.112*(1.-smoothstep(.003,.023,abs(d-.39-.004*sin(7.*a))))*(.7+.3*sin(5.*a));
        gl_FragColor=vec4(.038,.015,.01,stain+.55*weight*(1.-smoothstep(.292,.486,d)));
      }`
    }))
    shadow.rotation.x=-Math.PI*.5
    shadow.position.copy(origin);shadow.position.y+=.00065
    shadow.renderOrder=1
    ctx.scene.add(shadow,root)
    contents();bind()
    ctx.registerPick('tea',root.getObjectByName('glassOuter'),{recursive:false,onClick:sip})
    // Include the open mouth of the tumbler in the picking volume.
    ctx.registerPick('tea',root.getObjectByName('glassInner'),{recursive:false,onClick:sip})
    room.teaAPI={root,sip,get status(){
      return {phase,level,progress:t,sips:count,remaining:3-count,label:label(),
        position:root.position.toArray(),tilt,ice:cubes.map(c=>c.position.toArray()),liquid:liquid.visible}
    }}
    ctx.wake()
  }
  room.registerAddon('tea',{init,update,dispose})
}
