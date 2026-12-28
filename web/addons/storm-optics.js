// Back wall -> cloud and cut minerals -> free surface -> blown outer wall.
// Refract the resolved room *behind* the solids, so their silhouettes are
// never erased by a scene copy including the bottle itself.
const field=`
uniform float shioNight,shioLamp,shioCrt,shioGal,shioHeld;
uniform vec3 fluidUp;
uniform float fluidLevel;
varying vec3 bottlePoint;
vec3 shioIrradiance(){
  return vec3(.067,.073,.087)+mix(vec3(1.25,.85,.53),vec3(.072,.149,.428),shioNight)
    +vec3(.39,.203,.078)*shioLamp+vec3(.064,.125,.162)*shioCrt+vec3(.164,.108,.058)*shioGal;
}
`
const optics=`
uniform sampler2D handBuffer;
uniform vec2 pixelSize;
uniform float bufferMix;
uniform vec2 cropXY,bendUV;
float pane(vec2 q,vec2 size,float feather){
  vec2 d=abs(q)-size;
  return 1.-smoothstep(-feather,feather,max(d.x,d.y));
}
`
const shade=`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 R=reflect(-V,N);
  float nv=clamp(dot(N,V),0.,1.);
  float fresnel=.039+.961*pow(1.-nv,4.5);
  vec3 white=shioIrradiance();
  float wet=1.-smoothstep(-.001,.001,dot(bottlePoint,fluidUp)-fluidLevel);
  vec3 tint=white*vec3(.7,.92,1.07);
  vec3 edge=white*vec3(.83,.95,1.);
  float side=abs(R.x+.08*R.y);
  float windowBar=pane(vec2(side-.83,R.y-.28),vec2(.015,.416),.025);
  float rail=pane(vec2(R.x,R.y-.43),vec2(.79,.014),.014)*smoothstep(.15,.72,-R.z);
  float soft=pane(R.xy-vec2(-.50,.45),vec2(.104,.26),.096)*smoothstep(.0,.6,R.z);
  float line=pow(max(0.,dot(R,normalize(vec3(.16,.64,-.75)))),63.);
  float shine=windowBar*.66+rail*.59+line*1.18+soft*.47;
  vec3 flash=shine*edge+min(vec3(1.6),reflectedLight.indirectSpecular*1.6);
  #ifdef SHIO_INSIDE
    float waterEdge=exp(-770.*abs(dot(bottlePoint,fluidUp)-fluidLevel));
    outgoingLight=mix(vec3(.032,.04,.047),tint,.13+.29*fresnel)+flash*.38+edge*.39*waterEdge;
    diffuseColor.a=.04+.069*wet+.38*fresnel+.26*shine+.5*waterEdge;
  #else
    // Shallow vertical path in the neck, longer through the belly.
    float foot=1.-smoothstep(.03,.049,bottlePoint.y);
    float lip=smoothstep(.235,.257,bottlePoint.y);
    outgoingLight=.07*edge+fresnel*tint*.57+flash*1.22+edge*(foot+lip)*.12;
    diffuseColor.a=min(.94,.013+fresnel*.61+.05*wet+.29*foot+.18*lip+.67*shine+length(flash)*.18);
  #endif
  #include <opaque_fragment>
`
const lens=`
  #include <colorspace_fragment>
  #ifdef SHIO_INSIDE
    if(bufferMix>.0001){
      vec3 ray=-normalize(vViewPosition);
      vec3 bent=refract(ray,normal,1./mix(1.50,1.334,wet));
      vec2 uv=(gl_FragCoord.xy-cropXY)*pixelSize;
      float belly=1.-smoothstep(.108,.231,bottlePoint.y);
      vec2 bend=(bent-ray).xy*bendUV*(.014+wet*(.122+.074*belly))*sqrt(nv);
      vec2 where=clamp(uv+bend,vec2(.003),vec2(.997));
      vec3 viewThrough=texture2D(handBuffer,where).rgb;
      viewThrough.r=texture2D(handBuffer,where+.009*bend).r;
      viewThrough.b=texture2D(handBuffer,where-.009*bend).b;
      vec3 attenuate=mix(vec3(.90),vec3(.71,.83,.88),wet)*(1.-.17*shioHeld);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(viewThrough*attenuate,gl_FragColor.rgb,
        clamp(gl_FragColor.a*.92,0.,.94)),bufferMix);
      gl_FragColor.a=mix(gl_FragColor.a,1.,bufferMix);
    }
  #endif
`

function mineral(T,u,flake,opacity,order,source){
  const m=source||new T.MeshStandardMaterial({color:0xfffdf8})
  m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true
  m.roughness=flake?.17:.36
  m.customProgramCacheKey=()=>('shio/mineral/'+order)
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 bottlePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbottlePoint=position;')
    s.fragmentShader=field+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 v=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 r=reflect(-v,n);
      float nv=clamp(abs(dot(n,v)),0.,1.);
      float rim=pow(1.-nv,2.);
      float angle=dot(n,normalize(vec3(-.48,.72,-.83)));
      float shine=pow(max(0.,dot(r,normalize(vec3(.2,.73,-.6)))),19.);
      vec3 frost=shioIrradiance()*vec3(.69,.91,1.19);
      vec3 glint=shioIrradiance()*vec3(.93,1.16,1.46);
      outgoingLight=diffuseColor.rgb*frost*(.44+.22*angle+.29*abs(angle)+.21*rim)
        +glint*(.045+.27*rim+.6*shine);
      #ifdef SHIO_FLAKE
        outgoingLight+=glint*(.40+.95*shine);
      #endif
      diffuseColor.a=clamp(`+opacity+`+.15*rim+.31*shine,.09,.96);
      #include <opaque_fragment>
    `)
  }
  return m
}
export function finishGlass(ctx,root,model,water){
  const T=ctx.THREE,lights=ctx.lightUniforms
  const u={shioNight:lights.night,shioLamp:lights.lamp,shioGal:lights.gal,shioCrt:lights.crt,shioHeld:{value:0},
    fluidUp:{value:water.up},fluidLevel:{value:water.level},pixelSize:{value:new T.Vector2()},
    cropXY:{value:new T.Vector2()},bendUV:{value:new T.Vector2()},handBuffer:{value:null},bufferMix:{value:0}}
  // Resolve only the local rectangle under the vessel. No readPixels,
  // duplicate room traversal, or mip chain. In hand the inspection pass
  // already supplies an unoccluded full-size buffer, so reuse that one.
  let tile=null
  const centre=new T.Vector3(),corner=new T.Vector2()
  function bind(texture,x,y,amount){
    const {width,height}=texture.image
    u.handBuffer.value=texture;u.pixelSize.value.set(1/width,1/height)
    u.cropXY.value.set(x,y);u.bufferMix.value=amount
  }
  root.userData.bindCollectibleGlass=(texture,w,h,a)=>{
    u.shioHeld.value=a;bind(texture,0,0,a)
  }
  model.getObjectByName('glassInner').onBeforeRender=(renderer,scene,cam)=>{
    if(cam!==ctx.camera||renderer.getRenderTarget())return
    const {width:w,height:h}=renderer.domElement
    centre.set(0,.14,0).applyMatrix4(model.matrixWorld).applyMatrix4(cam.matrixWorldInverse)
    const pp=h*cam.projectionMatrix.elements[5]*model.matrixWorld.getMaxScaleOnAxis()/(2*Math.max(-centre.z,.02))
    if(!u.shioHeld.value){
      centre.applyMatrix4(cam.projectionMatrix)
      const cx=.5*(1+centre.x)*w,cy=.5*(1+centre.y)*h
      if(cx<-.14*pp||cx>w+.14*pp||cy<-.14*pp||cy>h+.14*pp)return
      const cw=Math.min(w,Math.ceil(.29*pp/128)*128),ch=Math.min(h,Math.ceil(.31*pp/128)*128)
      if(!tile||tile.image.width!==cw||tile.image.height!==ch){
        tile?.dispose()
        tile=new T.FramebufferTexture(cw,ch);tile.minFilter=tile.magFilter=T.LinearFilter
      }
      corner.set(Math.max(0,Math.min(Math.floor(cx-cw*.5),w-cw)),Math.max(0,Math.min(Math.floor(cy-ch*.5),h-ch)))
      renderer.copyFramebufferToTexture(tile,corner)
      bind(tile,corner.x,corner.y,1)
    }
    u.bendUV.value.copy(u.pixelSize.value).multiplyScalar(pp)
  }
  const light={
    base:[.032,.042,.056],sunset:[.90,.54,.32],night:[.146,.222,.48],
    lamp:[.44,.245,.107],crt:[.064,.136,.166],gal:[.125,.071,.038]}
  for(const k of ['walnut','brass','shio'])ctx.applyRoomLighting(model.getObjectByName(k),light)
  for(const [name,order,alpha] of [['deposit',12,'.78'],['ferns',13,'.59'],['frost',14,'.72']]){
    const obj=model.getObjectByName(name)
    obj.material=mineral(T,u,false,alpha,order,obj.material);obj.renderOrder=order
    obj.raycast=()=>{}
  }
  for(const [name,inside] of [['glassOuter',false],['glassInner',true]]){
    const obj=model.getObjectByName(name),m=obj.material
    m.transparent=true;m.depthWrite=false;m.side=T.FrontSide
    m.roughness=.085;m.envMapIntensity=.79
    obj.renderOrder=inside?10:18
    if(inside){m.defines={...m.defines,SHIO_INSIDE:1};obj.raycast=()=>{}}
    m.customProgramCacheKey=()=>name+'/shio'
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,u)
      s.vertexShader='varying vec3 bottlePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbottlePoint=position;')
      s.fragmentShader=field+optics+s.fragmentShader.replace('#include <opaque_fragment>',shade).replace('#include <colorspace_fragment>',lens)
    }
  }
  // The source GLB retains its sealed fluid volume and lip for non-WebGL
  // viewers. Inside the room the refractive wall follows the actual fill
  // plane, with a deformable meniscus instead of a fixed horizontal ring.
  const liquid=model.getObjectByName('liquid')
  liquid.geometry.dispose();liquid.geometry=water.geo
  model.getObjectByName('meniscus').visible=false
  liquid.renderOrder=17;liquid.raycast=()=>{}
  const cap=liquid.material
  cap.side=T.DoubleSide;cap.transparent=true;cap.depthWrite=false;cap.forceSinglePass=true
  cap.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 bottlePoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbottlePoint=position;')
    s.fragmentShader=field+s.fragmentShader.replace('#include <opaque_fragment>',`
      float meniscus=smoothstep(.00004,.00116,dot(bottlePoint,fluidUp)-fluidLevel);
      float glint=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);
      outgoingLight=shioIrradiance()*vec3(.51,.8,.94)*(.17+.83*meniscus+.65*glint);
      diffuseColor.a=.074+.62*meniscus+.15*glint;
      #include <opaque_fragment>
    `)
  }
  cap.customProgramCacheKey=()=>'shio/meniscus'
  const snow=mineral(T,u,true,'.81',16)
  snow.defines={...snow.defines,SHIO_FLAKE:1}
  return {snow,dispose:()=>tile?.dispose(),update(){
    u.shioHeld.value=0;
    u.fluidLevel.value=water.level;u.handBuffer.value=null;u.bufferMix.value=0
  }}
}
