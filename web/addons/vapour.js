// Air effects are world-space and depth-tested against the reconstructed room.
export function makeVapour(ctx){
  const T=ctx.THREE,parts=[],maps=[]
  const scene=ctx.scene,l=ctx.lightUniforms
  const origin=new T.Vector3(...ctx.meta.katoributa.smokeOrigin)
  const vent=new T.Vector3(...ctx.meta.animatedParts.ac.pivot)
  const time={value:0},flow={value:new T.Vector3()},cool={value:0},incense={value:0}
  function add(node){
    // The scene can render while room-fx awaits partsReady. Only update()
    // knows the effect's active interval, world position and final size.
    node.visible=false
    node.frustumCulled=false;node.raycast=()=>{};node.renderOrder=9
    parts.push(node);scene.add(node);return node
  }
  const shared={t:time,flow,night:l.night}
  const mist=new T.BufferGeometry()
  const cold=new Float32Array(3*84)
  for(let i=0;i<84;i++){
    cold[i*3]=((i*31)%83)/83-.5
    cold[i*3+1]=((i*47)%89)/89
    cold[i*3+2]=((i*37)%97)/97
  }
  mist.setAttribute('position',new T.BufferAttribute(cold,3))
  const resolution={value:1}
  const drift=add(new T.Points(mist,new T.ShaderMaterial({
    uniforms:{...shared,amount:cool,viewport:resolution},
    vertexShader:`uniform float t,amount,viewport;uniform vec3 flow;varying float alpha;
      void main(){
        float k=fract(position.y+t*(.215+.098*position.z));
        float u=position.x, f=t*1.18+position.z*13.;
        float stretch=k*(1.25+.56*position.z);
        vec3 p=vec3((.72+.54*k)*u+.047*k*sin(f*1.4),-.063-stretch*(.36+.08*cos(.84*t)),-.105-.59*stretch);
        p+=flow*k*k*.13;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(viewport*(.079+.35*k)*projectionMatrix[1][1]/max(.2,-2.*view.z),1.,310.);
        alpha=.114*amount*(1.-smoothstep(.0,1.,k))*(.58+.42*sin(f)*sin(f))*smoothstep(-.025,.13,k);
      }`,
    fragmentShader:`varying float alpha;uniform float night;
    void main(){vec2 d=gl_PointCoord-.5;d.x+=d.y*.22;
      float a=exp(-dot(d,d)*19.)*(1.-smoothstep(.33,.5,length(d)));
      gl_FragColor=vec4(mix(vec3(.82,.956,1.),vec3(.44,.74,1.),night),a*alpha);
    }`,
    depthWrite:false,transparent:true,blending:T.AdditiveBlending,toneMapped:false
  })))
  drift.position.copy(vent);drift.name='AC · chilled air'
  const ribbons=[]
  for(let n=0;n<3;n++){
    const ribbon=add(new T.Mesh(new T.PlaneGeometry(1,1,1,96),new T.ShaderMaterial({
      uniforms:{...shared,amount:incense,phase:{value:n*2.09}},
      vertexShader:`uniform float t,amount,phase;uniform vec3 flow;
      varying vec2 st;
      void main(){
        st=uv;
        float h=uv.y, w=t*.67+phase*.42;
        float phi=h*13.-w*2.1;
        vec3 p=vec3(-.016,.004,.015)+vec3(-.085,.404,.046)*h;
        p.x+=h*(.044*sin(phi*.84)+.02*cos(phi*.57+phase));
        p.z+=h*(.022*cos(phi)+.035*sin(phi*.47-phase))+.012*sin(h*27.-w)*h;
        p+=flow*h*h*.168;
        p.x+=flow.z*.018*h*sin(w*.85-h*5.1);
        p.y-=h*h*min(.078,.037*dot(flow,flow));
        vec4 view=modelViewMatrix*vec4(p,1.);
        view.x+=position.x*(.008+.071*h)*(.88+.31*sin(phi+phase));
        gl_Position=projectionMatrix*view;
      }`,
      fragmentShader:`varying vec2 st;uniform float t,phase,amount,night;
      void main(){
        float h=st.y;
        float x=st.x-.5+.06*sin(31.*h-1.7*t+phase);
        float pulse=.75+.23*sin(22.*h-2.24*t+phase);
        float edge=exp(-x*x*24.)*(1.-smoothstep(.24,.5,abs(x)));
        float a=edge*pulse*(1.-smoothstep(.16,1.,h))*smoothstep(.0,.033,h)*amount;
        gl_FragColor=vec4(mix(vec3(.80,.89,.95),vec3(.49,.71,.83),night),.31*a);
      }`,
      transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide
    })))
    ribbon.material.forceSinglePass=true;ribbon.position.copy(origin);ribbon.name='Incense · silk '+n
    ribbons.push(ribbon)
  }
  function sprite(heart){
    const c=document.createElement('canvas');c.width=c.height=128
    const g=c.getContext('2d')
    if(heart){
      g.fillStyle='#ff9878';g.shadowColor='#ffac7a';g.shadowBlur=12
      g.beginPath();g.moveTo(64,107);g.bezierCurveTo(-33,34,38,1,64,40)
      g.bezierCurveTo(91,1,162,34,64,107);g.fill()
      g.fillStyle='#fff4dc';g.beginPath();g.ellipse(40,37,8,5,-.64,0,Math.PI*2);g.fill()
    }else{
      const s=g.createRadialGradient(64,64,0,64,64,64)
      s.addColorStop(0,'#fff5b9');s.addColorStop(.121,'#ff6831');s.addColorStop(.27,'#e1441790');s.addColorStop(1,'#bd300000')
      g.fillStyle=s;g.fillRect(0,0,128,128)
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;maps.push(map)
    return add(new T.Sprite(new T.SpriteMaterial({map,depthWrite:false,toneMapped:false,
      blending:heart?T.NormalBlending:T.AdditiveBlending})))
  }
  const ember=sprite(false)
  ember.position.copy(origin).addScaledVector(new T.Vector3(...ctx.meta.katoributa.openingNormal),.015)
  ember.scale.setScalar(.035);ember.name='Coil · ember'
  const hearts=Array.from({length:10},()=>sprite(true))
  let pet=-10,cuddle=false,lit=false,ignited=-10
  return {
    get smoke(){return {height:incense.value,flow:flow.value.toArray(),ignition:time.value-ignited,ember:ember.material.opacity}},
    pet(full=false){cuddle=full;pet=time.value;ctx.wake()},cancelPet(){pet=-10;cuddle=false},
    update(dt,fire,wind){
      const t=time.value+=dt
      const k=1-Math.exp(-dt*3.4)
      resolution.value=ctx.renderer.domElement.height
      if(fire&&!lit)ignited=t
      lit=fire
      // Smoke remembers the previous gust. Fan draft pulls the plume to the
      // right, while a sea breeze travels in through the gap in the fabric.
      const windX=wind.drift+.24*wind.fan+.12*wind.strength*Math.sin(wind.phase*1.72)
      const windZ=wind.throughFabric*wind.gust*1.22-.64*wind.cool-.91*wind.fan
      flow.value.x+=(windX-flow.value.x)*k
      flow.value.z+=(windZ-flow.value.z)*k
      cool.value+=(wind.cool-cool.value)*k
      incense.value+=(+fire-incense.value)*k
      drift.visible=cool.value>.004
      for(const o of ribbons)o.visible=incense.value>.004
      const ageOfFire=t-ignited
      const hot=fire?Math.exp(-64*(ageOfFire-.123)**2):0
      ember.visible=incense.value>.004
      ember.scale.setScalar(.034+.049*hot)
      ember.material.opacity=Math.min(1,hot+.66*incense.value*(.79+.17*Math.sin(t*3.1)))
      const age=t-pet
      hearts.forEach((o,j)=>{
        const u=(age-j*(cuddle?.092:.131))/(cuddle?1.45:1.21)
        o.visible=(cuddle||j<3)&&u>=0&&u<1
        if(!o.visible)return
        o.position.set(1.088-.026*u,.944+(cuddle?.27:.184)*u,.466+.053*(j%3-1)+(cuddle?.061:.022)*Math.sin(j*2+4*u))
        o.scale.setScalar((.050+.012*(j%2))*Math.pow(Math.sin(Math.PI*u),.41))
        o.material.opacity=Math.min(1,u*9,(1-u)*3)
        o.material.rotation=.21*Math.sin(j*2+4*u)
      })
      if(cuddle)return age>=0&&age<.99?1.22*Math.sin(age*Math.PI*4/.99)*Math.sin(age*Math.PI/.99):0
      return age<.86?Math.sin(age*15)*Math.exp(-age*4.8):0
    },
    dispose(){for(const o of parts){o.removeFromParent();if(!o.isSprite)o.geometry.dispose();o.material.dispose()}for(const t of maps)t.dispose()}
  }
}
