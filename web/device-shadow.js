import * as T from './vendor/three.module.min.js'

// Project only the moving clockwork and pickup, not the whole room.
// Proxies share the live GLB buffers. Nothing is added to the picking scene.
export function makeDeviceShadow(size,span,center,source){
  const target=new T.WebGLRenderTarget(size,size,{depthBuffer:true,stencilBuffer:false,
    depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)})
  target.texture.generateMipmaps=false
  const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,.005,span*2+.005)
  const dir=source.clone().normalize()
  camera.position.copy(center).addScaledVector(dir,span)
  camera.lookAt(center)
  camera.updateMatrixWorld()
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const scene=new T.Scene()
  const solid=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
  const uniforms={occVP:{value:matrix},occImage:{value:target.depthTexture},
    occUnit:{value:new T.Vector2(span/size,1/size)},occDir:{value:dir}}
  let proxies=[],driver=null,root=null,last=NaN
  const bounds=new T.Sphere(center,span*.54)
  function attach(model,moving,filter){
    for(const [,p] of proxies)scene.remove(p)
    proxies=[]
    root=model
    driver=root.getObjectByName(moving)
    last=NaN
    root.traverse(obj=>{
      if(!obj.isMesh||!filter(obj.material.userData))return
      const p=new T.Mesh(obj.geometry,solid)
      p.matrixAutoUpdate=false
      proxies.push([obj,p])
      scene.add(p)
    })
  }
  function update(renderer,frustum){
    if(!driver||!root.parent||!frustum.intersectsSphere(bounds))return
    const q=driver.quaternion
    const revision=q.x+2*q.y+4*q.z+8*q.w
    if(Math.abs(revision-last)<1.e-7)return
    last=revision
    root.updateWorldMatrix(true,true)
    for(const [src,p] of proxies){
      p.matrix.copy(src.matrixWorld);p.matrixWorldNeedsUpdate=true
    }
    const prev=renderer.getRenderTarget()
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(prev)
  }
  return {attach,update,uniforms,dispose(){scene.clear();solid.dispose();target.dispose();proxies=[];root=driver=null}}
}
export const shadowChunk=`
uniform mat4 occVP;
uniform highp sampler2D occImage;
uniform vec2 occUnit;
uniform vec3 occDir;
float mechanismVisibility(vec3 xyz,vec3 N, float softness){
  float facing=max(0.,dot(occDir,N));
  vec3 uvw=(occVP*vec4(xyz+(N*1.25+occDir*.84)*occUnit.x,1.)).xyz*.5+.5;
  if(any(lessThan(uvw,vec3(0.)))||any(greaterThan(uvw,vec3(1.))))return 1.;
  float gap=uvw.z-textureLod(occImage,uvw.xy,0.).r;
  float radius=clamp(.84+max(0.,gap)*softness,1.05,5.);
  float bias=(.41+.52*(1.-facing)*radius)*occUnit.y;
  float occlusion=0.;
  vec2 ray=vec2(.37,.929);
  for(int i=0;i<12;i++){
    vec2 off=ray*sqrt((float(i)+.5)/12.)*radius*occUnit.y;
    float behind=uvw.z-textureLod(occImage,uvw.xy+off,0.).r;
    occlusion+=smoothstep(bias,bias+.6*occUnit.y,behind);
    ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
  }
  return 1.-occlusion*(.22+.44*facing)/12.;
}
`


