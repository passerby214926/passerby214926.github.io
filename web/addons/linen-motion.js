// The reference lattice is angular, like the six Cycles cameras. Resolve
// each vertex to the actual first surface before moving it in room metres.
// This avoids drawing a flat textured sheet across the creases or tatami.
const vertex=`
precision highp sampler2DArray;
uniform sampler2DArray depthMaps;
uniform float farDepth;
uniform vec4 impulses[4]; // X, Z, normalised lifetime, signed impulse
varying vec3 linenRay;
varying vec3 linenResult;
float taper(float a,float b,float k,float x){
  return smoothstep(a,a+k,x)*(1.-smoothstep(b-k,b,x));
}
void main(){
  vec3 d=normalize(position-cameraPosition);
  // This rear patch straddles the floor/rear cube seam but no side face.
  vec3 uv;
  if(abs(d.x)>max(-d.y,d.z))uv=vec3(vec2(sign(d.x)*d.z,-d.y)/abs(d.x)*.5+.5,d.x>0.?1.:2.);
  else if(-d.y>d.z)uv=vec3(vec2(d.x,d.z)/(-d.y)*.5+.5,4.);
  else uv=vec3(-d.xy/d.z*.5+.5,5.);
  vec2 rg=textureLod(depthMaps,uv,0.).rg;
  float depth=dot(rg,vec2(1.,256.))*farDepth/257.;
  vec3 rest=cameraPosition+depth*d;
  // Propagate in undeformed cloth coordinates. World Z can jump several
  // centimetres at a folded hem, which must not tear the travelling wave.
  vec2 a=position.xz;
  float h=smoothstep(.059,.128,rest.y)*(1.-smoothstep(.32,.43,rest.y));
  float quilt=taper(-.55,1.035,.222,a.x)*taper(.704,1.802,.316,a.y);
  // The two pillow cases have rounded, independently anchored seams.
  vec2 pillows=abs(vec2(a.x+.787,min(abs(a.y-1.072),abs(a.y-1.509))))/vec2(.239,.211);
  float mask=1.-smoothstep(.36,1.,length(pillows*pillows));
  vec3 offset=vec3(0.);
  float shade=0.,weight=0.;
  for(int i=0;i<4;i++){
    vec4 wave=impulses[i];
    float t=wave.z;
    if(t>=1.||wave.w==0.)continue;
    vec2 delta=a-wave.xy;
    float finish=1.-smoothstep(.78,1.,t);
    if(wave.w>0.){
      float r=length(vec3(delta*vec2(.87,1.15),.047));
      float phase=t*16.35-3.45*r;
      float ripple=sin(phase)+.28*sin(phase*1.26+5.*a.y+1.7*a.x);
      float w=wave.w*quilt*h*finish*exp(-2.9*t-.75*r*r)*smoothstep(.0,.094,t-.076*r);
      offset.y+=.085*w*ripple;
      offset.z+=.023*w*cos(phase-.26);
      offset.x+=.022*w*sin(phase-.91);
      shade+=w*(.31*cos(phase+.54)+.18*ripple);
      weight+=w;
    }else{
      float r=length(delta);
      float local=exp(-r*r*47.);
      float t0=t-.16*r;
      float w=-wave.w*mask*h*finish*smoothstep(0.,.105,t0)*exp(-2.4*t);
      float spring=sin(14.6*t0);
      float nearCase=abs(delta.y)<.24?1.:.36;
      offset.y-=.071*w*spring*(local+.29*nearCase);
      offset.x+=.032*w*sin(t0*17.-.59)*nearCase;
      offset.z+=.017*w*cos(t0*15.)*nearCase;
      shade+=w*(.29-1.18*local)*spring;
      weight+=w;
    }
  }
  // Soft travel limits keep repeated taps within the loft of the cotton.
  offset*=inversesqrt(1.+dot(offset,offset)*54.);
  vec4 mv=viewMatrix*vec4(rest+offset,1.);
  linenRay=depth*d;
  linenResult=vec3(weight,clamp(shade,-.47,.38),-mv.z);
  gl_Position=projectionMatrix*mv;
}`
const periods=[.754,.682]
export function createLinen(ctx,finish){
  const T=ctx.THREE,pano=ctx.scene.getObjectByName('room-probe')
  const slots=Array.from({length:4},()=>new T.Vector4(0,0,1,0))
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  const material=new T.ShaderMaterial({
    uniforms:{...ctx.lightUniforms,impulses:{value:slots}},defines:{...pano.material.defines,LINEN:1},
    vertexShader:vertex,fragmentShader:pano.material.fragmentShader,
    // Only the panorama was drawn here. A depression must replace that
    // surface even when the cotton is pressed away from the camera.
    depthFunc:T.AlwaysDepth,depthWrite:true,side:T.DoubleSide
  })
  const geometry=new T.PlaneGeometry(2.54,1.79,174,116).rotateX(-Math.PI/2).translate(0,.182,1.501)
  const surface=new T.Mesh(geometry,material)
  surface.name='Summer cotton · first-hit lattice'
  surface.visible=false;surface.renderOrder=pano.renderOrder+1;surface.raycast=()=>{}
  ctx.scene.add(surface)
  // Compile before the first touch. No second pass or copies while at rest.
  const warm=new T.Scene();warm.add(surface);surface.visible=true
  ctx.renderer.compileAsync(warm,ctx.camera).catch(()=>{})
  ctx.scene.add(surface);surface.visible=false
  let count=0,mode='',latest=null
  function kick(pillow,hit){
    const node=slots[count++%slots.length]
    let p=hit
    const x=pillow?-.785:.245,z=pillow?1.084:1.24
    const near=pillow?Math.max(-.88,Math.min(-.68,p?.x??x)):Math.max(-.34,Math.min(.83,p?.x??x))
    const far=pillow?((p?.z??z)>1.29?1.51:1.072):Math.max(.94,Math.min(1.59,p?.z??z))
    node.set(near,far,0,(pillow?-1:1)*(reduced.matches?.12:1))
    latest=node;mode=pillow?'pillow':'quilt'
    ctx.wake();return true
  }
  function cancel(){
    if(!mode)return false
    mode='';return true
  }
  function update(dt){
    if(!latest)return
    let active=false
    for(const v of slots)if(v.z<1){
      const t=reduced.matches?.18:periods[Number(v.w<0)]
      v.z=Math.min(1,v.z+dt/t)
      if(v.z<1)active=true
    }
    surface.visible=active
    if(!active){
      latest=null
      const action=mode
      mode=''
      if(action)finish(action)
    }
  }
  return {kick,update,cancel,get state(){return {mode,count,progress:latest?.z??1,active:surface.visible,
    impulses:slots.filter(v=>v.z<1).length}},
    dispose(){surface.removeFromParent();geometry.dispose();material.dispose()}}
}
