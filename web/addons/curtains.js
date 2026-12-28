// Coordinates in metres, Three Y up. The rail and the two sets of seven
// hangers were surveyed in the original scene. No second cloth in the bake.
const PI=Math.PI,clamp=x=>Math.min(1,Math.max(0,x))
const vertex=`
  uniform float fall,side,phase,flow,drift,hemTop,drop,outer;
  attribute float seat;
  varying vec2 st; varying vec3 world; varying vec3 shape;
  void main(){
    float u=uv.x,v=1.-uv.y;
    st=vec2(u,v);
    float hem=v*v,s=sin(3.141593*u),t=phase+side*2.437;
    float wave=sin(1.81*t+u*3.7-v*3.32)+.31*sin(3.95*t-9.*v+u*10.4);
    float bow=flow*(.078+.029*wave)*hem;
    float span=mix(seat,outer*u-.006*(1.-u),fall);
    float loose=sin(v*2.81);
    float wind=v*(.006+flow*.014)*wave;
    float a=u*37.699112+loose*(.49*sin(6.17*u+v*2.3+side)+.55*sin(12.56*u-v*2.4))+
            v*(.53*sin(15.7*u+side)+wind*6.);
    float major=sin(a),minor=sin(2.*a-.57+v*.62);
    float crest=.76*major+.24*minor;
    float amplitude=mix(.025,.018,fall)*(.97+.095*sin(18.1*u+.6)+.19*loose);
    float x=span+loose*(.023*sin(3.*u+side*1.37)+.009*sin(14.*u+side))*(1.-fall*.86)+
       hem*(.039*u-.014)*(1.-fall*.9)+(1.-fall+fall*s)*wind;
    x+=side*(.018*drift*flow*hem)*(1.-fall+fall*s);
    float y=hemTop-v*drop - (.003+.003*loose)*(1.-cos(37.699*u))*(1.-v)
      +hem*(.007*crest+.0048*cos(10.*u+side)+.0028*sin(a*.48+t*.55)*flow)+.97*bow*bow;
    float z=-1.7830556+amplitude*crest + .008*loose*sin(10.*u+side)+.026*hem+bow;
    // Leave the eyelets exactly on the rod's lower arc.
    z+=.24*amplitude*sin(.57)*(1.-v);
    world=vec3(x*side,y,z);
    shape=vec3(crest,minor,major);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
const fragment=`
  varying vec2 st; varying vec3 world,shape;
  uniform float night,lamp,crt,gal,side,fall;
  // Integrate micro-fibres over a pixel footprint. Preserve low-frequency
  // slubs on minified cloth instead of aliasing thousands of fine threads.
  float thread(float f){
    float width=fwidth(f);
    return cos(f*6.2831853)*(1.-smoothstep(.18,.56,width));
  }
  float line(float d,float w){
    float aa=max(.00015,fwidth(d)*.61);
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  void main(){
    vec3 V=normalize(cameraPosition-world);
    vec3 N=normalize(cross(dFdx(world),dFdy(world)));
    N*=sign(dot(N,V));
    float u=st.x,v=st.y,e=min(u,1.-u);
    float height=min(v,1.-v);
    float face=abs(dot(N,V));
    float crosswind=sin(v*107.+2.*sin(31.*u))+sin(v*67.-u*32.);
    float w=thread(u*624.+.124*crosswind);
    float h=thread(v*569.+.103*sin(197.*u));
    float threadBed=thread(u*137.+.076*crosswind)*.35+thread(v*151.)*.28;
    float slub=sin(276.*u+1.36*sin(121.*u+v*7.))*.44+thread(58.*u-.11*sin(7.*v))*.29;
    float fibre=.45*(w+h)+.31*w*h+threadBed+slub;
    N=normalize(N+vec3(w*.075+.023*threadBed,h*.064,.0));
    float selvage=1.-smoothstep(.012,.016,e);
    float seam=line(e-.014,.00135)+line(e-.004,.0015)+line(v-.966,.0009)+line(v-.992,.0013);
    float band=smoothstep(.963,.969,v)+1.-smoothstep(.022,.031,v);
    float pinches=pow(max(0.,cos(37.699*u)),7.)*(1.-smoothstep(0.,.147,v));
    float folds=.5+.5*shape.x;
    float valle=1.-folds;
    float occlusion=1.-(.68-.13*fall)*valle*valle-.13*pinches-.083*shape.y;
    float weave=.026*fibre+.015*slub+.013*sin(83.*u-v*4.);
    float density=.294+.268*(1.-face)+.065*valle+.18*selvage+.235*band+.124*seam+
      (.184-.048*fall)*folds+.092*pinches+.043*fibre-.054*fall;
    float alpha=clamp(density,.19,.867)*smoothstep(0.,max(.0065,fwidth(e)),e)
       *smoothstep(0.,max(.0025,fwidth(v)),height);
    float sun=1.-night;
    float wrap=clamp(.73+.27*dot(N,normalize(vec3(-.68,.39,.42))),.35,1.);
    float inner=1.-u;
    float horizon=exp(-3.5*(v-.57)*(v-.57));
    vec3 light=vec3(.012,.013,.02)+sun*mix(vec3(.79,.522,.36),vec3(2.58,1.84,1.21),
      clamp(.33*folds+.34*horizon+.26*wrap+.19*inner,.0,1.));
    light+=night*vec3(.047,.105,.219)*(.72+.41*horizon+.36*folds);
    light+=lamp*vec3(.694,.314,.102)*smoothstep(.06,.95,v)*(1.-smoothstep(-.93,.38,world.x));
    light+=crt*vec3(.041,.073,.098)*v*v+gal*vec3(.14,.071,.036)*smoothstep(.35,1.25,world.x);
    float nap=pow(1.-abs(dot(normalize(V+vec3(.16,.46,.81)),vec3(0.,1.,0.))),4.);
    light*=occlusion*(.71+.405*folds+.12*wrap+weave-.064*band-.075*seam);
    light+=mix(vec3(.168,.12,.07),vec3(.015,.027,.061),night)*(.6*nap+.8*pow(1.-face,2.));
    gl_FragColor=vec4(light,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const trimVertex=`
  varying vec3 N,V;
  void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    N=normalize(normalMatrix*normal); V=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const trimFragment=`
  varying vec3 N,V;
  uniform float night,lamp,metal;
  void main(){
    vec3 n=normalize(N);
    vec3 c=mix(vec3(1.18,.83,.58),vec3(.49,.214,.054),metal);
    float h=pow(max(0.,dot(reflect(-normalize(V),n),normalize(vec3(-.48,.78,.24)))),12.);
    vec3 light=mix(vec3(.97,.81,.67),vec3(.067,.171,.415),night)+vec3(.22,.091,.034)*lamp;
    gl_FragColor=vec4(light*(c*(.53+.39*n.y)+metal*h*1.74),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

export function install(room){
  const states=[]
  const names=['curtainLeft','curtainRight']
  const quiet=matchMedia('(prefers-reduced-motion:reduce)')
  let ctx,T,rig,rod,rings,tabs,matrix,lastTap,age=0
  function initialise(context){
    ctx=context;T=ctx.THREE;rig=ctx.meta.curtainRig
    const l=ctx.lightUniforms
    const shared={night:l.night,lamp:l.lamp,crt:l.crt,gal:l.gal}
    matrix=new T.Matrix4()
    rod=-rig.rodY
    function trim(name,geo,metal){
      const shader=new T.ShaderMaterial({uniforms:{...shared,metal:{value:metal}},vertexShader:trimVertex,fragmentShader:trimFragment})
      const batch=new T.InstancedMesh(geo,shader,14)
      batch.frustumCulled=false;batch.name=name;ctx.scene.add(batch)
      return batch
    }
    rings=trim('Sliding boxwood hoops',new T.TorusGeometry(.0224,.0036,9,34).rotateY(Math.PI/2),1)
    tabs=trim('Linen heading tape',new T.CapsuleGeometry(.006,.023,4,8),0)
    for(let i=0;i<2;i++){
      const side=2*i-1,start=rig.rings[i].map(p=>Math.abs(p[0])),outer=start[6]
      const g=new T.PlaneGeometry(1,1,168,68),uv=g.attributes.uv
      const seats=new Float32Array(uv.count)
      for(let j=0;j<uv.count;j++){
        const u=uv.getX(j)*6,k=Math.min(5,Math.floor(u))
        seats[j]=start[k]+(u-k)*(start[k+1]-start[k])
      }
      g.setAttribute('seat',new T.BufferAttribute(seats,1))
      const u={...shared,side:{value:side},phase:{value:0},flow:{value:0},drift:{value:0},
        fall:{value:0},outer:{value:outer},hemTop:{value:rig.rings[i][0][1]},drop:{value:rig.rings[i][0][1]-rig.sill-.03}}
      const m=new T.ShaderMaterial({uniforms:u,vertexShader:vertex,fragmentShader:fragment,
        transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
        stencilWrite:true,stencilWriteMask:1,stencilFuncMask:1,stencilFunc:T.EqualStencilFunc,
        stencilRef:0,stencilZPass:T.IncrementStencilOp})
      const veil=new T.Mesh(g,m);veil.frustumCulled=false;veil.renderOrder=-4;veil.name=names[i];ctx.scene.add(veil)
      states.push({side,start,outer,u,veil,x:0,goal:0,v:0,manual:false,last:0,track:0,rustle:0})
      ctx.registerHotspot(names[i],{label:(i?'右':'左')+'纱帘 · 横拖或轻点开合',onClick:()=>tap(i,performance.now())})
    }
    room.curtainAPI={hit,grab,release,tap,repeatHit,set,setBoth:x=>{set(0,x);set(1,x)},
      get status(){return states.map(s=>({closed:s.x,goal:s.goal,dragging:s.manual,flow:s.u.flow.value,
        hem:s.u.hemTop.value-s.u.drop.value,rail:s.start.map((p,j)=>seat(s,j))}))}}
    update(0)
  }
  function seat(s,j){return s.side*((1-s.x)*s.start[j]+s.x*(s.outer*j/6-.006*(1-j/6)))}
  function set(i,f){
    const s=states[i];if(!s||!Number.isFinite(f))return false
    s.manual=false;s.goal=clamp(f);ctx.wake();return true
  }
  // A moving leading seam can clear the pointer between the two taps.
  // Claim the second press at the same screen position, never a distant tap.
  function repeatHit(e){
    if(!lastTap||e.timeStamp-lastTap.at>=330||
       Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)>12)return null
    return {id:names[lastTap.i],i:lastTap.i}
  }
  function tap(i,now,e){
    const s=states[i]
    if(lastTap?.i===i&&now-lastTap.at<330&&(!e||repeatHit(e))){
      set(0,lastTap.goal);set(1,lastTap.goal);lastTap=null
    }else{
      const goal=Number(s.goal<.5)
      set(i,goal);lastTap=e?{at:now,i,goal,x:e.clientX,y:e.clientY}:null
    }
  }
  function grab(i,ray){
    const s=states[i],start=s.x
    const at=r=>r.origin.x+(-1.76-r.origin.z)*r.direction.x/Math.min(-.001,r.direction.z)
    const down=at(ray.ray)
    s.manual=true;s.goal=s.x;s.v=0
    return rc=>{
      lastTap=null
      s.x=clamp(start-s.side*(at(rc.ray)-down)/(s.start[0]+.006))
      s.goal=s.x
    }
  }
  function release(i){const s=states[i];s.manual=false;s.goal=s.x;s.v=0}
  // Trace the leading seam and hem in depth (including wind). The left
  // and right edges share the analytic displacement of the vertex shader.
  function hit(rc,distance){
    const r=rc.ray
    if(r.direction.z>-.28)return null
    for(const [i,s]of states.entries()){
      const time=s.u.phase.value+s.side*2.437
      const pointAt=(v,u)=>{
        const wave=Math.sin(1.81*time+u*3.7-v*3.32)+.31*Math.sin(3.95*time-9*v+u*10.4)
        const flow=s.u.flow.value
        const z=-1.78306+.026*v*v+flow*(.078+.029*wave)*v*v
        return {z,wave,flow}
      }
      let v=0,u=0,t=0,x=0,y=0
      for(let k=0;k<3;k++){
        const {z,wave,flow}=pointAt(v,u)
        t=(z-r.origin.z)/r.direction.z
        x=(r.origin.x+t*r.direction.x)*s.side
        y=r.origin.y+t*r.direction.y
        v=clamp((s.u.hemTop.value-y)/s.u.drop.value)
        const inner=seat(s,0)*s.side+(1-s.x)*(.023*Math.sin(2.81*v)*Math.sin(s.side*1.37)+v*(.006+flow*.014)*wave-.014*v*v)
        u=(x-inner)/(s.outer+.025*v-inner)
      }
      if(u<-.002||u>1.001||y<rig.sill+.03||y>rig.rodHeight-.004)continue
      const hit=r.at(t,new T.Vector3())
      if(t>distance(hit)+.042)continue
      return {id:names[i],i,distance:t}
    }
    return null
  }
  function update(dt){
    age+=dt
    const w=room.windField||{}
    let dirty=age===0
    for(let i=0;i<states.length;i++){
      const s=states[i]
      if(!s.manual&&Math.abs(s.goal-s.x)>.00001){
        const k=10.4,f=s.v+k*(s.x-s.goal),fall=Math.exp(-k*dt)
        s.x=clamp(s.goal+((s.x-s.goal)+f*dt)*fall)
        s.v=(s.v-k*f*dt)*fall
        if(quiet.matches||Math.abs(s.goal-s.x)<.0009){s.x=s.goal;s.v=0}
      }
      const d=Math.abs(s.x-s.last)
      if(d>1e-7||age===0){
        dirty=true;s.track+=d
        if(age>s.rustle&&d>.0006){
          s.rustle=age+.125
          room.sfxAPI?.play('voile',Math.min(.77,.18+.16*d/Math.max(dt,.008)),s.side*.42,i*.036)
        }
        if(s.track>.195){
          s.track%=.195;room.sfxAPI?.play('loopTap',.35+.21*Math.random(),s.side*.49,i*.056)
        }
        for(let j=0;j<7;j++){
          const x=seat(s,j)
          rings.setMatrixAt(i*7+j,matrix.makeTranslation(x,rig.rodHeight,rod))
          tabs.setMatrixAt(i*7+j,matrix.makeTranslation(x,rig.rodHeight-.034,rod+.0076))
        }
      }
      s.last=s.x
      s.u.fall.value=s.x
      s.u.flow.value=quiet.matches?0:Math.min(1.15,(w.strength||0)*(.72+.18*(w.sides?.[i]||0))+.22*Math.abs(s.v))
      s.u.phase.value=quiet.matches?0:w.phase||0;s.u.drift.value=w.drift||0
    }
    if(dirty){
      rings.instanceMatrix.needsUpdate=tabs.instanceMatrix.needsUpdate=true
      ctx.lightUniforms.curtains.value.set(states[0].x,states[1].x)
    }
  }
  function dispose(){
    for(const o of [rings,tabs,...states.map(s=>s.veil)]){o.removeFromParent();o.geometry.dispose();o.material.dispose();o.dispose?.()}
    ctx.lightUniforms.curtains.value.set(0,0);delete room.curtainAPI
  }
  return room.registerAddon('curtains',{init:initialise,update,dispose})
}
