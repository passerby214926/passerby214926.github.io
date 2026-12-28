import {sunlight} from '../shader.js?v=8.7b18'

// Metres, seconds. The same shoji projection as the sun shafts drives the
// illumination of individual grains. Light only affects visibility, not wind.
const motesVertex=sunlight+`
  uniform float clock,scale,night,lamp,gal,filmStrength,meter,focusPixels;
  uniform vec3 shade,keys,displayBay,wall;
  attribute vec3 grain;
  attribute float life;
  varying vec4 tint;
  varying float halo;
  float pool(vec3 p){
    return exp2(-dot(p,p)*2.4);
  }
  void main(){
    vec3 p=position;
    float f=grain.x,phase=grain.y;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float z=max(.05,-mv.z);
    halo=grain.z;
    if(halo>3.5){
      gl_PointSize=clamp(.235*focusPixels/z,16.,246.);
      tint=vec4(1.,.434,.128,meter*(.066+.055*night)*(.28+.72*filmStrength));
      return;
    }
    float shaft=windowLight(p,.008);
    float sun=shaft*(1.-night);
    float fall=clamp((shade.y-p.y)/.47,0.,1.);
    vec3 axis=mix(shade,keys,fall);
    float amber=pool((p-axis)/vec3(.20+.53*fall,.24,.25+.29*fall));
    amber*=1.-smoothstep(shade.y-.06,shade.y+.03,p.y);
    float bay=pool((p-displayBay)/vec3(.35,.43,.8));
    float frame=pool((p-wall)/vec3(.53,.72,.86));
    // The cabinet's star string and under-shelf strip belong to the lamp
    // group. The wash light can also catch motes at the display edge.
    float warm=night*max(amber*lamp,max(bay*max(lamp,gal),frame*gal));
    float pulse=.70+.30*sin(phase+clock*(.92+f*.92)+.43*sin(clock*.62+phase));
    float cover=life*smoothstep(.112,.361,z)*filmStrength;
    if(halo>.5){
      gl_PointSize=clamp((61.+82.*f)*scale*(.87+.06*sin(phase+.51*clock)),24.,198.);
      float glow=(.06+.08*f)*(.79+.21*sin(.43*clock+phase));
      float sunbeam=(1.-night)*(.16+.84*shaft);
      tint=vec4(mix(vec3(1.,.584,.241),vec3(1.,.83,.5),f),cover*glow*sunbeam);
    }else{
      gl_PointSize=clamp((1.68+2.8*f)*scale/z,1.45,6.5);
      tint=vec4(1.,.748,.374,cover*pulse*(.81*sun+.49*warm));
    }
  }`
const mothVertex=`
  uniform float clock,scale,night,festival;
  uniform vec2 gap;
  attribute vec3 grain;
  varying vec4 tint;
  varying float halo;
  void main(){
    float s=grain.x,u=clock*(.42+.23*s)+grain.y;
    vec3 p=position+vec3(.16*sin(.91*u)+.051*cos(1.98*u),
                         .056*cos(1.2*u)+.029*sin(2.8*u),.06*sin(u));
    vec3 ray=p-cameraPosition;
    float x=cameraPosition.x+ray.x*(-1.884-cameraPosition.z)/ray.z;
    float opening=smoothstep(.0,.046,min(x+gap.x,gap.y-x));
    float blink=smoothstep(.49,.96,sin(u*1.73+sin(.41*u)));
    float env=smoothstep(.09,.25,sin(.27*clock+.74));
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((11.+11.*s)*scale*min(1.55,.8*projectionMatrix[1][1]),6.,39.);
    halo=2.;
    float extra=step(2.5,grain.z);
    vec3 fire=mix(vec3(.805,1.,.39),vec3(1.,.797,.316),festival);
    tint=vec4(fire,.62*blink*max(env,.9*festival)*opening*smoothstep(.53,.95,night)*mix(1.,festival,extra));
  }`
const scatter=`
  varying vec4 tint;
  varying float halo;
  void main(){
    vec2 d=gl_PointCoord-.5;
    float r=dot(d,d);
    float v=halo>3.5?.62*exp2(-25.*r)+.38*exp2(-12.*r):
      halo>1.5?.75*exp2(-190.*r)+.25*exp2(-25.*r):
      (halo>.5?(.48*exp2(-10.*r)+.42*(1.-smoothstep(.039,.135,r))+.10*exp2(-840.*(r-.069)*(r-.069))):
      .69*exp2(-36.*r)+.31*exp2(-16.*r));
    gl_FragColor=vec4(tint.rgb,tint.a*v*(1.-smoothstep(.14,.25,r)));
  }`

export function install(room){
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const mobile=matchMedia('(pointer: coarse)').matches
  const soft=mobile?16:34
  const fine=mobile?148:396
  const count=fine+soft
  const seed=new Float32Array((count+2)*3),pos=seed.slice(),grain=seed.slice()
  const life=new Float32Array(count+2),age=life.slice(),wind=seed.slice()
  let ctx,u,inside,outside,parts,elapsed=0,enabled=true,disposed=false
  let breeze=0,fan=0,cool=0
  let random=23082000
  const rnd=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296)
  const center=q=>new ctx.THREE.Vector3().fromArray(q[0]).lerp(new ctx.THREE.Vector3().fromArray(q[2]),.5)
  const val=value=>({value})
  function points(position,params,vs,outdoor){
    const T=ctx.THREE,g=new T.BufferGeometry()
    const attr=(a,n)=>new T.BufferAttribute(a,n)
    g.setAttribute('position',attr(position,3))
    g.setAttribute('grain',attr(params,3))
    if(!outdoor){
      g.attributes.position.setUsage(T.DynamicDrawUsage)
      g.setAttribute('life',attr(life,1).setUsage(T.DynamicDrawUsage))
    }
    const mat=new T.ShaderMaterial({
      transparent:true,depthTest:true,depthWrite:false,toneMapped:false,
      blending:T.AdditiveBlending,uniforms:u,vertexShader:vs,fragmentShader:scatter,
      // Read the moving wind-bell silhouette, never write the curtain's bit.
      ...(outdoor?{stencilWrite:true,stencilWriteMask:0,stencilFuncMask:64,stencilFunc:T.EqualStencilFunc,stencilRef:0}:{})
    })
    const obj=new T.Points(g,mat)
    obj.name=outdoor?'Summer fireflies':'Air in the light'
    obj.frustumCulled=false;obj.renderOrder=outdoor?-10:5
    obj.raycast=()=>{}
    ctx.scene.add(obj)
    return obj
  }
  async function init(context){
    ctx=context
    parts=await ctx.partsReady
    if(disposed)return
    const T=ctx.THREE,q=ctx.meta.quads,l=ctx.lightUniforms
    const shade=center(q.lamp),keys=center(q.keyboard)
    const displayBay=center(q.standees).lerp(center(q.badges),.5)
    const wall=center(q.gallery)
    displayBay.x+=.125;wall.x-=.20
    u={aperture:l.aperture,sunSlope:l.sunSlope,night:l.night,lamp:l.lamp,gal:l.gal,
      curtains:l.curtains,windowOpen:l.windowOpen,filmStrength:l.filmStrength,meter:val(0),focusPixels:val(1),
      shade:val(shade),keys:val(keys),displayBay:val(displayBay),wall:val(wall),
      clock:val(0),scale:val(1),festival:val(0),gap:val(new T.Vector2())}
    const eye=l.eye.value,win=l.aperture.value,slope=l.sunSlope.value
    const fanAt=center(q.fan),acAt=center(q.ac)
    const p=new T.Vector3()
    for(let i=0;i<count;i++){
      const j=i*3,big=i>=fine,zone=i/fine
      if(big){
        const angle=(i-fine+.23)*Math.PI*2/soft
        const radius=.38+.17*rnd()
        p.set(eye.x+radius*Math.sin(angle),eye.y+(rnd()-.5)*.55,eye.z-radius*Math.cos(angle))
      }else if(zone<.61){
        const h=.09+2.11*rnd()
        p.set((2*rnd()-1)*win.x-h*slope.x,win.y+(win.z-win.y)*rnd()-h*slope.y,win.w+h)
      }else if(zone<.75){
        p.copy(shade).lerp(keys,rnd()).add(new T.Vector3((rnd()-.5)*.56,(rnd()-.5)*.2,(rnd()-.5)*.52))
      }else{
        const left=zone<.87
        p.copy(left?displayBay:wall)
        p.x+=(rnd()-.5)*.31;p.y+=(rnd()-.5)*(left?.75:1.24);p.z+=(rnd()-.5)*1.43
      }
      p.toArray(seed,j)
      grain.set([rnd(),rnd()*Math.PI*2,+big],j)
      age[i]=rnd()
      // Precompute local wind exposure. The window drives +Z, the rear fan
      // blows along -Z and the high louver pushes air down from the left.
      wind[j]=1/(1+.65*p.x*p.x+.45*(p.z-win.w))
      wind[j+1]=1/(1+1.22*(p.x-fanAt.x)**2+1.67*(p.y-fanAt.y)**2+.26*(fanAt.z-p.z))
      wind[j+2]=1/(1+.48*(p.x-acAt.x)**2+.38*(p.y-acAt.y)**2+.14*(acAt.z-p.z))
    }
    // Two very soft reflections from the meter lamps. Keep them in the
    // existing motes draw and on the viewer's side of the meter crystal.
    for(const [i,id] of ['vuLeft','vuRight'].entries()){
      const j=3*(count+i)
      center(ctx.meta.animatedParts.amp.pieces[id].panel).lerp(eye,.055).toArray(seed,j)
      grain[j+2]=4
    }
    pos.set(seed)
    inside=points(pos,grain,motesVertex,false)
    const fire=[],params=[]
    for(let i=0;i<12;i++){
      fire.push(-.49+.196*(i%6),1.28+rnd()*.43,-2.63-rnd()*.55)
      params.push(rnd(),i*2.42,i<6?2:3)
    }
    outside=points(new Float32Array(fire),new Float32Array(params),mothVertex,true)
    outside.visible=false;outside.geometry.setDrawRange(0,6)
    breeze=parts.getOpen('window')
    room.airAPI={
      get status(){return {enabled,fine,bokeh:soft,breeze,fan,cool,nightCount:outside.geometry.drawRange.count,nightLights:!!outside?.visible,
        time:elapsed,indoor:!!inside?.visible,opening:u.gap.value.toArray()}},
      setFestival(level){
        u.festival.value=level
        outside.geometry.setDrawRange(0,level>0?12:6)
      },
      setEnabled(value){enabled=!!value;ctx.wake()}
    }
  }
  function update(dt,state){
    const {night,lamp,gal}=state.lights
    const [left,right]=parts.windField.sides
    const follow=1-Math.exp(-dt*1.47)
    breeze+=((parts.windField.throughFabric??parts.windField.open)*parts.windField.gust-breeze)*follow
    fan+=(Number(parts.isRunning('fan'))-fan)*follow
    cool+=(Number(parts.isRunning('ac'))-cool)*follow
    u.meter.value=room.hifiAPI?.brightness??0
    inside.visible=enabled&&(night<.999||lamp>.001||gal>.001||u.meter.value>.001)
    outside.visible=enabled&&night>.53&&left+right>.015&&room.sceneryAPI?.visible!==false&&!reduce.matches
    if(!enabled)return
    const opening=u.gap.value
    opening.set(Math.min(.5291,.58139*left),Math.min(.5291,.58139*right))
    u.scale.value=ctx.renderer.domElement.height/970
    u.focusPixels.value=ctx.renderer.domElement.height*ctx.camera.projectionMatrix.elements[5]*.5
    if(reduce.matches)dt=0
    elapsed+=dt;u.clock.value=elapsed
    if(!inside.visible)return
    // Integrate velocities instead of scaling absolute time, so reversing
    // an appliance cannot jump a particle or rewind a flight.
    for(let i=0;i<count;i++){
      const j=i*3,large=i>=fine,k=grain[j],phase=grain[j+1]
      const w=breeze*wind[j],f=fan*wind[j+1],c=cool*wind[j+2]
      const flow=w+f+c
      const seconds=dt*(.51+.67*k)*(large?.34:1)
      age[i]+=seconds*(.008+.05*flow)
      if(age[i]>=1){
        age[i]-=1
        pos[j]=seed[j];pos[j+1]=seed[j+1];pos[j+2]=seed[j+2]
      }
      const a=Math.min(1,8*Math.min(age[i],1-age[i]))
      life[i]=a*a*(3-2*a)
      const wave=.0011+.007*flow
      pos[j]+=seconds*(wave*Math.sin(phase+elapsed*.66)+.011*parts.windField.drift+.004*w+.011*f+.006*c)
      pos[j+1]+=seconds*(wave*Math.cos(phase+elapsed*.49)+.001*w+.003*f-.016*c)
      pos[j+2]+=seconds*(.022*w-.029*f-.018*c+wave*.66*Math.sin(2*phase+elapsed*.37))
    }
    inside.geometry.attributes.position.needsUpdate=true
    inside.geometry.attributes.life.needsUpdate=true
  }
  function dispose(){
    disposed=true
    for(const o of [inside,outside])if(o){o.removeFromParent();o.geometry.dispose();o.material.dispose()}
    delete room.airAPI
  }
  room.registerAddon('air',{init,update,dispose})
}
