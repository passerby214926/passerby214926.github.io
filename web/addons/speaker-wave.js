// One atlas, one instanced draw per active loudspeaker. Notes are drawn
// with tapered ink paths so they look the same on phones without music fonts.
function hand(T){
  const c=document.createElement('canvas');c.width=768;c.height=256
  const g=c.getContext('2d')
  g.fillStyle='#fff';g.shadowBlur=14;g.shadowColor='white'
  function note(x,y,h){
    g.beginPath();g.ellipse(x,y,33,22,-.47,0,2*Math.PI);g.fill()
    g.beginPath();g.moveTo(x+20,y)
    g.quadraticCurveTo(x+31,y-.46*h,x+26,y-h)
    g.lineTo(x+37,y-h);g.lineTo(x+30,y);g.fill()
  }
  for(let i=0;i<3;i++){
    g.save();g.translate(256*i+128,128);g.rotate(.119-i*.083)
    if(i===1){
      note(-72,61,120);note(22,44,121)
      g.beginPath();g.moveTo(-47,-60);g.lineTo(59,-79);g.lineTo(58,-53)
      g.lineTo(-45,-34);g.fill()
    }else{
      const x=i===0?-39:-18
      note(x,60,145)
      if(i===0){
        g.beginPath();g.moveTo(x+32,-85)
        g.bezierCurveTo(x+37,-42,85,-45,40,19)
        g.bezierCurveTo(49,-27,5,-18,x+29,-56);g.fill()
      }
    }
    g.restore()
  }
  const map=new T.CanvasTexture(c)
  return map
}
const vert=`
  attribute vec4 params;
  varying vec2 st;
  varying vec3 style;
  void main(){
    st=uv;
    float life=clamp(params.x,0.,1.);
    float k=params.y;
    float p=params.z;
    bool ring=k<0.;
    float visible=smoothstep(0.,.095,life)*(1.-smoothstep(.42,1.,life));
    float fly=1.-(1.-life)*(1.-life);
    float sway=p+life*5.3;
    vec3 origin=vec3(0.);
    if(ring){
      float radius=.062+.147*fly;
      origin.x=-.028-.154*fly;
      origin.yz=position.yx*radius*2.12;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(origin,1.);
    }else{
      float side=.063*(k-1.5)+.032*sin(sway)+.008*sin(3.*p);
      origin.x=-.05-(.135+.026*cos(p))*fly;
      origin.y=.006+(.29+.058*sin(1.3*p))*life+.026*cos(sway);
      origin.z=side*(.16+fly);
      vec4 loc=modelViewMatrix*vec4(origin,1.);
      float tilt=.42*sin(sway)+.21*cos(2.4*p);
      float size=(.058+.009*sin(p))*(.57+.55*visible);
      loc.xy+=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*position.xy*size;
      gl_Position=projectionMatrix*loc;
    }
    style=vec3(k,visible*params.w,mod(floor(p*3.8),3.));
  }`
const frag=`
  varying vec2 st;
  varying vec3 style;
  uniform float night;
  uniform sampler2D signs;
  void main(){
    float a;
    vec3 ink=mix(vec3(1.,.775,.379),vec3(.51,.842,1.),night);
    if(style.x<0.){
      float r=abs(length(st-.5)-.468);
      float w=max(.0037,.72*fwidth(r));
      a=.54*(1.-smoothstep(.0003,w,r))+.128*exp(-99.*r);
      a*=.79+.21*st.y;
    }else{
      a=texture2D(signs,vec2((st.x+style.z)/3.,st.y)).a;
      ink=mix(ink,vec3(1.),.21);
    }
    gl_FragColor=vec4(ink,a*style.y);
  }`
export function createWaves(ctx,speakers){
  const T=ctx.THREE,signs=hand(T)
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const actors=speakers.map(({mesh,fit},index)=>{
    const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1))
    const data=new T.InstancedBufferAttribute(new Float32Array(7*4),4)
    geo.instanceCount=7
    geo.setAttribute('params',data)
    for(let i=0;i<7;i++)data.setXYZW(i,1,0,0,0)
    const mat=new T.ShaderMaterial({uniforms:{night:ctx.lightUniforms.night,signs:{value:signs}},
      vertexShader:vert,fragmentShader:frag,transparent:true,depthWrite:false,depthTest:true,
      toneMapped:false,side:T.DoubleSide,forceSinglePass:true})
    const field=new T.Mesh(geo,mat)
    field.name='Speaker trails / '+index;field.visible=false;field.scale.setScalar(fit)
    field.position.copy(mesh.position);field.frustumCulled=false;field.renderOrder=4;field.raycast=()=>{}
    ctx.scene.add(field)
    return {field,data,rings:0,notes:0,beats:0}
  })
  let beatClock=0,tail=0,bg=0,peak=0,wait=0,count=0,side=1,beats=0
  function tap(i){
    const {data}=actors[i]
    for(let j=0;j<6;j++){
      const ring=j<2
      data.setXYZW(j,ring?-.185*j:-.075*(j-2),ring?-1:j-2,1.49*j+i*.785+count*.36,ring?1:.97)
    }
    count++;ctx.wake()
  }
  function update(dt,bass,audible){
    beatClock+=dt;wait-=dt;tail+=dt
    bg+=(bass-bg)*(1-Math.exp(-dt*2.75))
    peak=Math.max(bass,peak*Math.exp(-dt*2.25))
    if(!audible){beatClock=0;tail=0;bg=0;peak=0;wait=0;beats=0}
    else if(bass>.074){
      if(wait<=0&&bass>bg*1.06&&bass>peak*.89){
        beats++;wait=.27
      }
      if((beats>=3&&tail>1.48)||tail>3.15){
        beats=0;tail=0;side=1-side
        const item=actors[side]
        item.data.setXYZW(6,0,1.5,beatClock*3,.50);item.beats++
      }
    }
    for(const a of actors){
      a.rings=0;a.notes=0
      for(let j=0;j<7;j++){
        let u=a.data.getX(j)
        if(u>=1)continue
        u+=dt/(j<2?1.36:1.81)
        if(j===6&&!audible)u=1
        a.data.setX(j,u)
        if(u<1){if(j<2)a.rings++;else a.notes++}
      }
      a.field.visible=!reduced.matches&&(a.rings+a.notes)>0
      if(a.field.visible)a.data.needsUpdate=true
    }
  }
  return {tap,update,get status(){return actors.map(a=>({rings:a.rings,notes:a.notes,beats:a.beats}))},
    dispose(){for(const {field} of actors){field.removeFromParent();field.geometry.dispose();field.material.dispose()}signs.dispose()}}
}
