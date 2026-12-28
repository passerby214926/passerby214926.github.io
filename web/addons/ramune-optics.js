// Capture just the occupied part of the shelf once per visible frame. The
// inspection renderer lends us its existing background for the raised bottle.
const shelves=new WeakMap()
function makeShelf(T){
  const roots=new Set(),p=new T.Vector3(),corner=new T.Vector2()
  let last=-1,tile
  function capture(renderer,cam){
    const frame=renderer.info.render.frame
    if(frame===last)return tile
    const {width:w,height:h}=renderer.domElement
    const k=h*.5*cam.projectionMatrix.elements[5]
    let x0=w,x1=0,y0=h,y1=0
    for(const root of roots){
      if(!root.visible)continue
      p.set(0,.099,0).applyMatrix4(root.matrixWorld).applyMatrix4(cam.matrixWorldInverse)
      if(p.z>=0)continue
      const size=k*root.matrixWorld.getMaxScaleOnAxis()/Math.max(-p.z,.25)
      p.applyMatrix4(cam.projectionMatrix)
      const x=.5*w*(p.x+1),y=.5*h*(p.y+1),dx=.085*size,dy=.16*size
      if(x+dx<0||y+dy<0||x-dx>w||y-dy>h)continue
      x0=Math.min(x0,x-dx);x1=Math.max(x1,x+dx)
      y0=Math.min(y0,y-dy);y1=Math.max(y1,y+dy)
    }
    if(x1<=x0||y1<=y0)return null
    // Round up in blocks, so a tiny camera movement doesn't cause allocations.
    const block=n=>128*Math.ceil(n/128)
    const cw=Math.min(w,block(x1-x0)),ch=Math.min(h,block(y1-y0))
    if(!tile||tile.image.width!==cw||tile.image.height!==ch){
      tile?.dispose()
      tile=new T.FramebufferTexture(cw,ch)
      tile.minFilter=tile.magFilter=T.LinearFilter
    }
    corner.set(Math.max(0,Math.min(Math.floor((x0+x1-cw)*.5),w-cw)),
               Math.max(0,Math.min(Math.floor((y0+y1-ch)*.5),h-ch)))
    renderer.copyFramebufferToTexture(tile,corner)
    last=frame
    return tile
  }
  return {roots,capture,corner,release:()=>tile?.dispose()}
}

const lightField=`
  uniform float night,lamp,crt,gal,inHand;
  // Ambient floor + sunset/moon, shelf strip, CRT and gallery bounce.
  vec3 incident(){
    vec3 key=mix(vec3(.926,.568,.344),vec3(.047,.108,.273),night);
    vec3 strip=lamp*vec3(.624,.382,.171);
    vec3 ambient=vec3(.039,.050,.077)+key+strip
      +crt*vec3(.061,.125,.158)+gal*vec3(.253,.127,.064);
    return mix(ambient,ambient*.64+vec3(.78,.71,.65),inHand);
  }
  vec3 glow(){
    return incident()*vec3(.92,1.03,1.22)+vec3(.072,.115,.15);
  }
`

const optics=`
#ifdef BLOWN
  precision highp sampler2DArray;
  uniform sampler2DArray lightMaps,extraLightMaps;
  uniform bool splitAtlas;
  vec3 atlasUV(vec3 d){
    vec3 a=abs(d);
    if(a.z>=max(a.x,a.y))return d.z<0.?vec3(.5+.5*vec2(d.x,-d.y)/a.z,0.):vec3(.5+.5*vec2(-d.x,-d.y)/a.z,5.);
    if(a.x>=a.y)return d.x>0.?vec3(.5+.5*vec2(d.z,-d.y)/a.x,1.):vec3(.5+.5*vec2(-d.z,-d.y)/a.x,2.);
    return d.y>0.?vec3(.5+.5*vec2(d.x,-d.z)/a.y,3.):vec3(.5+.5*vec2(d.x,d.z)/a.y,4.);
  }
  vec3 passAt(sampler2DArray map,vec3 uv,float layer){
    vec3 rgb=textureLod(map,vec3(uv.xy,6.*uv.z+layer),0.).rgb;
    return (exp2(rgb*11.000704)-1.)/128.;
  }
  vec3 reflectionAt(sampler2DArray map,vec3 uv){
    vec3 light=passAt(map,uv,0.);
    if(night<1.)light+=passAt(map,uv,1.)*(1.-night);
    if(night>0.)light+=passAt(map,uv,2.)*night;
    if(lamp>.001)light+=passAt(map,uv,3.)*lamp;
    if(crt>.001)light+=passAt(map,uv,4.)*crt;
    if(gal>.001)light+=passAt(map,uv,5.)*gal;
    return light;
  }
  vec3 roomReflection(vec3 d){
    vec3 uv=atlasUV(d);
    vec3 env=vec3(0.);
    if(splitAtlas&&uv.z>=3.)env=reflectionAt(extraLightMaps,vec3(uv.xy,uv.z-3.));
    else env=reflectionAt(lightMaps,uv);
    return env;
  }
#endif
  uniform sampler2D background;
  uniform vec2 tileOrigin,texel;
  uniform float pxMetre,swell;
  uniform vec3 silica;
  varying vec3 vP,vN,vEye;
  varying float faceDir;
  vec3 through(vec2 slope,float dist){
    vec2 q=(gl_FragCoord.xy-tileOrigin)*texel;
    vec2 offset=slope*dist*pxMetre*texel;
    vec2 p=clamp(q+offset,.001,.999);
    vec3 image=texture2D(background,p).rgb;
    image.r=texture2D(background,p+offset*.009).r;
    image.b=texture2D(background,p-offset*.009).b;
    return image*(1.-.172*inHand);
  }
  float band(float value,float width,float soft){
    return 1.-smoothstep(width,width+soft,abs(value));
  }
  void main(){
    vec3 n=normalize(vN),v=normalize(vEye);
    vec3 V=inverseTransformDirection(v,viewMatrix);
    vec3 N=inverseTransformDirection(n,viewMatrix);
    vec3 r=reflect(-V,N);
    float nv=clamp(dot(v,n),0.,1.);
    float F=.042+.958*pow(1.-nv,4.7);
    // Soft window rectangles and the narrow shelf light reflected in soda glass.
    float rim=band(r.y-.589,.021,.053)*(.12+.86*lamp);
    float pane=band(abs(r.x+.124*r.y)-.79,.014,.034)*band(r.y-.17,.5,.19);
    float win=pow(max(0.,dot(r,normalize(vec3(.59,.51,-.87)))),18.);
    float wide=band(abs(r.x)-.55,.06,.18)*band(r.y-.21,.61,.16);
    float core=pow(max(0.,dot(r,normalize(vec3(.37,.73,-.46)))),68.);
    float streak=.46*pane+.14*wide+.61*rim+.83*win+1.47*core;
    vec3 spec=glow()*streak;
    vec2 bend;
    vec3 trans;
    float mixThrough=0.;
#ifdef LENS
    // The lathe has both an air/glass and a glass/liquid boundary. The
    // inward normals are shaded in the second pass over the inner wall.
    if(faceDir<-.0001)discard;
    float wet=1.-smoothstep(.155,.157,vP.y);
    float foot=1.-smoothstep(.009,.026,vP.y);
    float waist=1.-smoothstep(.008,.027,abs(vP.y-.127));
    float thickness=clamp(.095+F*.76+.62*foot+.29*waist,0.,1.);
    vec3 wall=refract(-v,n,1./1.517);
    vec3 water=refract(wall,n,1.517/1.334);
    bend=(mix(wall,water,wet)+v).xy;
    float span=(.016+.139*length(vP.xz)*36.*wet+.047*foot)*(.59+nv*.53);
    bend.y+=wet*(.38*vP.x*vP.x*90.-.009+.023*sin(136.*vP.y))-.015*foot;
    // Model the inverted view through a cylindrical lens. The shoulder
    // and deep heel absorb a little more red and transmit cooler light.
    trans=through(bend,span)*mix(vec3(1.),silica,thickness);
    vec3 back=mix(vec3(.33,.74,.77),vec3(.23,.57,.74),night)*(.56+.44*lamp);
    float pool=pow(1.-abs(nv-.67),5.)*(.64+.36*wet);
    vec3 filtered=mix(trans,back,.038+wet*.078+thickness*.19+.131*pool);
    gl_FragColor=vec4(filtered*(1.-F*.59-.16*foot)+(.068*wet+.081*pool)*sqrt(glow())*silica,1.);
    return;
#elif defined(BLOWN)
    // Thin specular veil over the sphere, trapped gas, and liquid surface.
    float inside=1.-step(-.0001,faceDir);
    float heel=1.-smoothstep(.008,.021,vP.y);
    vec3 air=glow();
    float score=pow(1.-nv,2.1);
    vec3 line=air*silica*(.42*score+.24*heel+.19*inside);
    vec3 env=min(vec3(5.),roomReflection(r));
    float glassEdge=band(abs(r.z)-.89,.018,.04)*smoothstep(.31,.84,abs(r.x));
    float glint=clamp(dot(env,vec3(.29,.52,.19)),0.,2.);
    float innerRim=band(abs(nv)-.28,.028,.074);
    float card=band(r.x+.37+.09*r.y,.015,.029)*band(r.y-.13,.53,.32);
    float wash=.09*glint+.33*glassEdge+.225*card+.25*innerRim;
    gl_FragColor=vec4(line+spec*(1.37+.46*F)+env*(.83+.62*F)+air*wash*1.62,
      (.48*F+.44*streak+.21*heel+.015+wash)*(1.-.49*inside));
#elif defined(MARBLE)
    // Solid green glass. No emission: the caustic and highlights are
    // functions of the incident light, view angle and room behind it.
    vec3 ray=refract(-v,n,1./1.517);
    bend=(ray+v).xy;
    float spot=pow(max(0.,dot(r,normalize(vec3(-.31,-.62,.54)))),21.);
    float caustic=pow(1.-abs(vP.y/.0085+.42)*.4,5.);
    vec3 tint=vec3(.038,.56,.325);
    vec3 light=incident()*tint*(.088+.46*caustic+1.06*spot);
    gl_FragColor=vec4(light+spec*(1.21+.61*F),1.);
    trans=through(bend,.042)*mix(vec3(.071,.51,.413),vec3(.31,.82,.58),1.-nv);
    mixThrough=clamp(.47-.43*F-.42*streak,0.,.62);
#elif defined(DEW)
    float glint=pow(max(0.,dot(r,normalize(vec3(.8,.51,-.72)))),12.);
    gl_FragColor=vec4(glow()*(.14+.64*F+glint)+spec,.13+.3*F+.48*glint+.19*streak);
#elif defined(SURFACE)
    if(abs(vP.y-.156-swell*(vP.x+.38*vP.z))>.0009)discard;
    float lip=smoothstep(.013,.0155,length(vP.xz));
    gl_FragColor=vec4(glow()*(.16+lip*.52+F*.65)+spec*.51,.061+.17*F+.46*lip);
#endif
    gl_FragColor.a=clamp(gl_FragColor.a,0.,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
#ifdef MARBLE
    gl_FragColor.rgb=mix(gl_FragColor.rgb,trans,mixThrough);
#endif
  }
`
const vertex=`
  uniform float swell;
  varying vec3 vP,vN,vEye;
  varying float faceDir;
  void main(){
    vP=position;
#ifdef SURFACE
    vP.y+=swell*(vP.x+.38*vP.z);
#endif
    faceDir=dot(normal.xz,position.xz);
    vec4 p=modelViewMatrix*vec4(vP,1.);
    vEye=-p.xyz;
    vN=normalMatrix*normal;
    gl_Position=projectionMatrix*p;
  }
`
const bubbleVertex=`
  varying vec3 vN,vEye;
  varying float foam;
  void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    vEye=-p.xyz;
    vN=normalMatrix*normal;
    foam=step(.155,instanceMatrix[3].y);
    gl_Position=projectionMatrix*p;
  }
`
// Bright and dark rims give each air sphere a readable curved boundary
// against either dark wood or a bright paper liner.
const bubbles=`
  varying vec3 vN,vEye;
  varying float foam;
  uniform float salute;
  uniform sampler2D background;
  uniform vec2 tileOrigin,texel;
  uniform float pxMetre;
  void main(){
    vec3 n=normalize(vN),v=normalize(vEye);
    float c=max(dot(n,v),0.);
    float f=pow(1.-c,2.);
    float pin=pow(max(dot(n,normalize(vec3(-.36,.54,.78))),0.),11.);
    float reflection=pow(max(dot(n,normalize(vec3(.39,-.52,.74))),0.),13.);
    float glint=.77*f+1.4*pin+.58*reflection;
    gl_FragColor=vec4(glow()*(.026+.67*foam+.72*salute+1.33*glint),clamp(.48+.33*f+.29*foam+.52*pin,.3,1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    vec2 q=(gl_FragCoord.xy-tileOrigin+pxMetre*.00195*n.xy)*texel;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(background,q).rgb,.22*c*(1.-pin));
  }
`

function solid(mesh,u,opaque){
  const m=mesh.material
  // Each label uses its own printed atlas, but all four share one program.
  m.transparent=!opaque;m.depthWrite=true;m.side=0
  const ring=mesh.name.startsWith('collar')
  const cap=mesh.name.startsWith('press')
  if(!opaque)m.opacity=ring ? .44 : cap ? .83 : .41
  m.envMapIntensity=.66
  m.customProgramCacheKey=()=>opaque?'ramune/ink':ring?'ramune/ring':cap?'ramune/cap':'ramune/thread'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='varying vec3 capP;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncapP=position;')
    s.fragmentShader='varying vec3 capP;\n'+lightField+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 v=normalize(vViewPosition);
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float nv=clamp(dot(v,normal),0.,1.);
      vec3 R=reflect(-inverseTransformDirection(v,viewMatrix),n);
      float shine=pow(max(0.,dot(R,normalize(vec3(.25,.71,-.61)))),36.);
      float side=.48+.37*nv+.26*max(0.,n.y)+.19*max(0.,dot(n,normalize(vec3(.48,.58,-.93))));
      outgoingLight=diffuseColor.rgb*incident()*side+glow()*(.043*pow(1.-nv,3.)+.064*shine);
      outgoingLight+=min(vec3(.35),reflectedLight.indirectSpecular)*.45;
      ${opaque?'':`
        float a=atan(capP.x,capP.z+.000001);
        float rib=a*${cap?'56.':'72.'};
        float belt=smoothstep(.014,.016,length(capP.xz));
        float grooves=(.35*cos(rib)+.18*cos(rib-.84))*belt*(1.-smoothstep(1.8,3.8,fwidth(rib)));
        float bevel=pow(1.-nv,2.);
        float bright=pow(max(.0,dot(normal,normalize(vec3(-.58,.63,.61)))),18.);
        float roller=pow(1.-abs(sin(a+1.1))*.64,9.);
        float specularRib=max(0.,grooves)*roller;
        outgoingLight*=vec3(.41,.77,1.01)*(.56+.44*nv+.73*grooves);
        outgoingLight+=glow()*(.115*bevel+.44*bright+.28*specularRib+.054*roller);
        diffuseColor.a=clamp(diffuseColor.a*(.83+.43*grooves)+.35*bevel+.18*roller,.115,.98);
      `}
      #include <opaque_fragment>
    `)
  }
}

export function sodaOptics(ctx,root,parts,index){
  const T=ctx.THREE
  if(!shelves.has(ctx))shelves.set(ctx,makeShelf(T))
  const shelf=shelves.get(ctx)
  shelf.roots.add(root)
  const u={background:{value:null},tileOrigin:{value:new T.Vector2()},texel:{value:new T.Vector2()},
    pxMetre:{value:0},inHand:{value:0},swell:{value:0},salute:{value:0},
    silica:{value:new T.Vector3(...[[.64,.9,.92],[.67,.93,.79],[.61,.86,.96],[.78,.94,.84]][index])}}
  for(const k of ['night','lamp','crt','gal','lightMaps','extraLightMaps','splitAtlas'])u[k]=ctx.lightUniforms[k]
  const centre=new T.Vector3()
  let borrowed=false
  function bind(map,x,y){
    u.background.value=map
    u.tileOrigin.value.set(x,y)
    u.texel.value.set(1/map.image.width,1/map.image.height)
  }
  root.userData.bindCollectibleGlass=map=>{borrowed=true;bind(map,0,0)}
  const {glass,dew,marble,liquid,label,press,collar,thread,seal}=parts
  const lens=new T.Mesh(glass.geometry)
  lens.name='Refractive wall'
  lens.raycast=liquid.raycast=dew.raycast=()=>{}
  root.add(lens)
  lens.onBeforeRender=(renderer,scene,camera)=>{
    centre.set(0,.099,0).applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    u.pxMetre.value=renderer.domElement.height*.5*camera.projectionMatrix.elements[5]*
      root.matrixWorld.getMaxScaleOnAxis()/Math.max(.04,-centre.z)
    if(borrowed||camera!==ctx.camera||renderer.getRenderTarget())return
    const tile=shelf.capture(renderer,camera)
    if(tile)bind(tile,shelf.corner.x,shelf.corner.y)
  }
  // Depth-writing paper blocks the lens, which in turn lies beneath all
  // transparent interior parts. Avoid inner-wall depth sorting artifacts.
  for(const [m,name,order] of [[lens,'LENS',4],[marble,'MARBLE',6],[liquid,'SURFACE',9],[glass,'BLOWN',10],[dew,'DEW',11]]){
    m.material.dispose()
    m.material=new T.ShaderMaterial({defines:{[name]:1},uniforms:u,transparent:true,depthWrite:false,
      side:T.FrontSide,vertexShader:vertex,fragmentShader:'#include <common>\n'+lightField+optics})
    m.renderOrder=order
  }
  solid(label,u,true);solid(seal,u,true)
  for(const m of [collar,thread,press]){
    solid(m,u,false);m.renderOrder=12
  }
  const foamMaterial=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
    vertexShader:bubbleVertex,fragmentShader:lightField+bubbles})
  return {foamMaterial,update(held,wave,cheer){
    borrowed=false;u.inHand.value=Number(held)||0;u.swell.value=wave;u.salute.value=cheer
  },dispose(){
    delete root.userData.bindCollectibleGlass
    shelf.roots.delete(root)
    if(!shelf.roots.size){shelf.release();shelves.delete(ctx)}
  }}
}
