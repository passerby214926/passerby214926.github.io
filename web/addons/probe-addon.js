// Prefilter only the room radiance, excluding foreground models and the HUD.
export function install(room){
  let probe,generator,rt,sky,cam,ctx,sig='',cool=0
  function sample(){
    const u=ctx.lightUniforms
    const next=[u.lightMaps.value.image.width,...['night','lamp','crt','gal'].map(k=>Math.round(4*u[k].value))].join('/')
    if(next===sig||cool>0)return
    sig=next;cool=.31
    cam.update(ctx.renderer,sky)
    rt=generator.fromCubemap(probe.texture,rt)
    ctx.scene.environment=rt.texture
    ctx.scene.environmentIntensity=.58
    room.probeRevision=next
  }
  function init(c){
    ctx=c
    const T=c.THREE
    sky=new T.Scene()
    const geo=new T.BoxGeometry(4,4,4)
    const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:c.lightUniforms,
      vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`precision highp sampler2DArray;
        varying vec3 ray;
        uniform sampler2DArray lightMaps,extraLightMaps;
        uniform bool splitAtlas;
        uniform float night,lamp,crt,gal;
        float lampAtHit;
vec3 faceUV(vec3 v){
  vec3 a=abs(v);
  vec2 uv; float f;
  if(a.z>=max(a.x,a.y)){
    if(v.z<0.){uv=vec2(v.x,-v.y);f=0.;}
    else{uv=vec2(-v.x,-v.y);f=5.;}
    uv/=a.z;
  }else if(a.x>=a.y){
    if(v.x>0.){uv=vec2(v.z,-v.y);f=1.;}
    else{uv=vec2(-v.z,-v.y);f=2.;}
    uv/=a.x;
  }else{
    if(v.y>0.){uv=vec2(v.x,-v.z);f=3.;}
    else{uv=vec2(v.x,v.z);f=4.;}
    uv/=a.y;
  }
  return vec3(.5+.5*uv,f);
}
vec3 layer(sampler2DArray atlas,vec3 p,float i){
  vec3 v=textureLod(atlas,vec3(p.xy,6.*p.z+i),0.).rgb;
  return (exp2(v*11.000704)-1.)/128.;
}
vec3 incident(sampler2DArray atlas,vec3 p){
  vec3 c=layer(atlas,p,0.);
  if(night<1.)c+=(1.-night)*layer(atlas,p,1.);
  if(night>0.)c+=night*layer(atlas,p,2.);
  if(lampAtHit>.001)c+=lampAtHit*layer(atlas,p,3.);
  if(crt>.001)c+=crt*layer(atlas,p,4.);
  if(gal>.001)c+=gal*layer(atlas,p,5.);
  return c;
}

        void main(){
          vec3 p=faceUV(normalize(ray));lampAtHit=lamp;
          vec3 c;
          if(splitAtlas&&p.z>=3.)c=incident(extraLightMaps,vec3(p.xy,p.z-3.));
          else c=incident(lightMaps,p);
          gl_FragColor=vec4(min(c,vec3(8.)),1.);
        }`})
    sky.add(new T.Mesh(geo,mat))
    probe=new T.WebGLCubeRenderTarget(64,{type:T.HalfFloatType,depthBuffer:false})
    cam=new T.CubeCamera(.05,8,probe)
    generator=new T.PMREMGenerator(c.renderer)
    sample()
  }
  function dispose(){
    ctx.scene.environment=null
    sky.children[0].material.dispose();sky.children[0].geometry.dispose()
    rt?.dispose();generator.dispose();probe.dispose()
  }
  return room.registerAddon('probe',{init,update(dt){cool-=dt;sample()},dispose})
}
