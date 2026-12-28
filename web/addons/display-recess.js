// The display case is part of the immutable V8 light field. Reconstruct only
// the footprint of the removed piece. The cupboard's horizontal grain and
// clear riser edges follow constant elevation in the -X probe, not screen Y.
const TAU=2*Math.PI
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(TAU*i/n))
const unit=3.5/3.6
function outlines(p,eye){
  const [x,y,z]=p.center,[ex,ey,ez]=eye,w=p.width,h=p.height
  const {right:r,up:u}=p
  const project=(a,b,c)=>{
    const d=ex-a
    return [(ez-c)/d,(b-ey)/d]
  }
  const face=(a,b)=>project(x+r[0]*a+u[0]*b,y+r[1]*a+u[1]*b,z+r[2]*a+u[2]*b)
  const out=[]
  const rect=(a,b,c,d)=>out.push([face(a,b),face(c,b),face(c,d),face(a,d)])
  const base=(rad,bottom,top)=>{
    // Trace the silhouette of both horizontal discs and their rolled edge.
    for(const dy of [top,(bottom+top)*.5,bottom]){
      out.push(ring(56,t=>project(x+rad*Math.cos(t),y+dy,z+rad*Math.sin(t))))
    }
  }
  if(p.kind==='stands'){
    const left=p.contour.map(([a,,b])=>face((a-.5)*w,(b-.5)*h))
    const right=p.contour.map(([,a,b])=>face((a-.5)*w,(b-.5)*h))
    out.push([...left,...right.reverse()])
    base(p.radius,-h*.5-.012*unit,-h*.5)
  }else if(p.kind==='badges'){
    const radius=w*.5+.006*unit
    out.push(ring(68,t=>face(radius*Math.cos(t),radius*Math.sin(t))))
    // Clear the pin and the badge's footprint, not the long acrylic shelves.
    rect(-.039*unit,-radius-.008,.039*unit,-radius+.02)
  }else{
    rect(-.043*unit,-.062*unit,.043*unit,.062*unit)
    out.push(ring(32,t=>face(.011*unit*Math.cos(t),(.064+.011*Math.sin(t))*unit)))
    const top=p.center[0]<-1.5 ? .064 : .066
    base(.045*unit,-top*unit,(.007-top)*unit)
  }
  const center=project(x,y,z)[0]
  return {p,out,center,depth:ex-x}
}

// Narrow gaps in the two tiers of the V8 cabinet, measured in probe space.
// Both scan lines either side of each object are clear of adjacent ink.
// Separate low samples keep the offset front/back plinths out of the fill.
const stands=[-.497,-.352,-.207,-.127,-.015,.076,.163,.277,.383]
const plinths=[-.497,-.352,-.223,-.025,.272,.386]
// Sample inside the end uprights: the black vertical struts of the riser
// are only a few millimetres from the two outside key chains.
const medals=[-.346,-.231,.071,.264]
function lanes(columns,x){
  const i=columns.findIndex(a=>a>x)
  if(i<0)return [columns.at(-2),columns.at(-1)]
  if(!i)return columns.slice(0,2)
  return [columns[i-1],columns[i]]
}

// Convert the 192-row die cut, metal rims and chain to a feathered coverage
// map. This texture contains no art or lighting, and is reused while rotating.
function makeMask(T,row,items){
  const path=row.out.flat()
  const axis=k=>path.map(p=>p[k])
  const left=Math.min(...axis(0))-.032,right=Math.max(...axis(0))+.032
  const bottom=Math.min(...axis(1))-.032,top=Math.max(...axis(1))+.032
  const density=1600
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil((right-left)*density)
  canvas.height=Math.ceil((top-bottom)*density)
  const mask=canvas.getContext('2d')
  mask.lineJoin='round';mask.fillStyle=mask.strokeStyle='#fff'
  function paint(item,margin){
    mask.lineWidth=2*margin*density
    for(const polygon of item.out){
      mask.beginPath()
      for(const [u,v] of polygon)mask.lineTo((u-left)/(right-left)*canvas.width,(top-v)/(top-bottom)*canvas.height)
      mask.closePath();mask.fill();mask.stroke()
    }
  }
  mask.filter='blur(11px)'
  paint(row,.012)
  mask.filter='blur(4px)'
  paint(row,.005)
  mask.filter='none'
  paint(row,.0025)
  mask.globalCompositeOperation='destination-out'
  for(const other of items)if(other!==row&&Math.abs(other.center-row.center)<.182){
    if(other.depth<row.depth+.045)paint(other,.001)
  }
  const tex=new T.CanvasTexture(canvas)
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  return {tex,bounds:[left,bottom,right-left,top-bottom]}
}
const vertex=`
  varying vec3 ray;
  uniform vec3 eye;
  uniform vec4 bounds;
  uniform float depth;
  void main(){
    vec2 q=bounds.xy+uv*bounds.zw;
    vec3 p=eye+vec3(-1.,q.y,-q.x)*depth;
    ray=p-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const fragment=`
  precision highp sampler2DArray;
  uniform sampler2D mask;
  uniform sampler2DArray lightMaps,detailLightMaps,motionDepth;
  uniform int insetCount;
  uniform mat3 insetViews[ROOM_INSETS];
  uniform float insetLayer[ROOM_INSETS],insetMix[ROOM_INSETS];
  uniform vec3 shift;
  uniform vec4 bounds,columns;
  uniform float opacity,farDepth,lamp,gal,crt,night;
  varying vec3 ray;
  vec3 layer(sampler2DArray atlas,vec3 p,float n){
    vec3 ink=textureLod(atlas,vec3(p.xy,p.z*6.+n),0.).rgb;
    return (exp2(ink*11.000704)-1.)/128.;
  }
  vec3 lightAt(sampler2DArray atlas,vec3 st){
    vec3 color=layer(atlas,st,0.);
    if(night<1.)color+=layer(atlas,st,1.)*(1.-night);
    if(night>0.)color+=layer(atlas,st,2.)*night;
    if(lamp>.001)color+=layer(atlas,st,3.)*lamp;
    if(crt>.001)color+=layer(atlas,st,4.)*crt;
    if(gal>.001)color+=layer(atlas,st,5.)*gal;
    return color;
  }
  vec3 sampleLane(vec2 q){
    vec3 d=vec3(-1.,q.y,-q.x);
    vec3 v=vec3(0.);
    float unfilled=1.;
    for(int k=0;k<ROOM_INSETS;k++){
      if(k>=insetCount)break;
      vec3 s=insetViews[k]*d;
      float a=max(abs(s.x),abs(s.y));
      if(a>=s.z)continue;
      float amount=unfilled*insetMix[k]*(1.-smoothstep(.73,1.,a/s.z));
      if(amount>.0)v+=amount*lightAt(detailLightMaps,vec3(.5+.5*s.xy/s.z,insetLayer[k]));
      unfilled-=amount;
      if(unfilled<.001)break;
    }
    if(unfilled>.0)v+=unfilled*lightAt(lightMaps,vec3(.5+.5*q*vec2(1.,-1.),2.));
    return v;
  }
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float grain(vec2 p){
    vec2 q=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    return mix(mix(hash(q),hash(q+vec2(1.,0.)),t.x),
               mix(hash(q+vec2(0.,1.)),hash(q+vec2(1.,1.)),t.x),t.y)-.5;
  }
  void main(){
    // Exactly match the room's motion-only depth reprojection.
    vec3 d=normalize(ray);
    vec2 z=textureLod(motionDepth,vec3(.5+.5*d.zy/d.x,2.),0.).rg;
    vec3 p=d*max(.02,dot(z,vec2(1.,256.))*farDepth/257.-dot(shift,d))+shift;
    vec2 q=vec2(p.z,-p.y)/p.x;
    vec2 local=(q-bounds.xy)/bounds.zw;
    float coverage=texture2D(mask,local).a;
    if(coverage<.01)discard;
    float wood=smoothstep(-.131,-.128,q.y)*(1.-smoothstep(.07,.18,q.y));
    // Cross-fade *light* at the foot, never sweep sampling coordinates across
    // a different figure. Keep the metallic rails perfectly horizontal.
    vec2 lanes=q.y<-.127?columns.xy:columns.zw;
    float w=smoothstep(lanes.x,lanes.y,q.x);
    if(q.x<-.352&&wood>.5)w=smoothstep(-.429,-.414,q.x);
    float coarse=grain(q*147.),fine=grain(q*358.),pore=grain(q*906.);
    float offset=.0035*coarse+.0019*fine;
    float scatter=wood*(.010*coarse+.006*fine);
    vec3 a=sampleLane(vec2(lanes.x+offset,q.y+scatter));
    vec3 b=sampleLane(vec2(lanes.y-offset,q.y-scatter));
    vec3 c=mix(a,b,w)*(1.+(.147*coarse+.105*fine+.051*pore)*(.36+.64*wood));
    float peak=max(c.r,max(c.g,c.b)),hot=max(0.,peak-3.);
    c*=(min(peak,3.)+hot/(1.+.061*hot))/max(peak,1.e-6);
    gl_FragColor=vec4(c,coverage*opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`
export function createDisplayRecess(ctx){
  const T=ctx.THREE,l=ctx.lightUniforms
  const items=ctx.meta.display.map(p=>outlines(p,ctx.meta.origin))
  const u={mask:{value:null},bounds:{value:new T.Vector4()},opacity:{value:0},depth:{value:1},columns:{value:new T.Vector4()}}
  for(const key of ['eye','shift','motionDepth','farDepth','lightMaps','detailLightMaps','insetViews','insetMix','insetCount','insetLayer','night','crt','lamp','gal'])u[key]=l[key]
  const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:u,
    defines:{ROOM_INSETS:l.insetViews.value.length},depthTest:true,depthWrite:false,transparent:true})
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),mat)
  mesh.name='Empty display · matched light'
  mesh.frustumCulled=false;mesh.renderOrder=-2;mesh.visible=false;mesh.raycast=()=>{}
  ctx.scene.add(mesh)
  function show(pose){
    const row=items.find(r=>r.p.hotspot===pose.hotspot)
    if(!row)return hide()
    if(!row.mask)row.mask=makeMask(T,row,items)
    u.bounds.value.fromArray(row.mask.bounds)
    u.mask.value=row.mask.tex
    const stand=pose.kind==='stands'
    u.columns.value.set(...lanes(stand?plinths:medals,row.center),...lanes(stand?stands:medals,row.center))
    u.depth.value=row.depth-(stand ? .09 : .048)
    u.opacity.value=0;mesh.visible=true
  }
  function update(lift){u.opacity.value=Math.max(0,Math.min(1,lift*10))}
  function hide(){mesh.visible=false;u.opacity.value=0}
  function dispose(){
    for(const row of items)row.mask?.tex.dispose()
    mesh.removeFromParent();mesh.geometry.dispose();mat.dispose()
  }
  return {show,update,hide,dispose,material:mat}
}

