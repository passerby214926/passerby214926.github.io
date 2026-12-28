// The hand is still part of the room scene. Resolve just the background
// from the default framebuffer, then draw the held roots into the same canvas.
// No second WebGL context, DOM screenshot or synchronous pixel readback.
export function inspectionPass(T,renderer,scene,camera){
  let buffer=null
  const u={room:{value:null},blur:{value:new T.Vector2()},amount:{value:0}}
  const mat=new T.ShaderMaterial({
    uniforms:u,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 v;
      void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D room;uniform vec2 blur;uniform float amount;
      void main(){
        vec2 d=blur*amount;
        vec3 a=texture2D(room,v).rgb*4.;
        a+=2.*(texture2D(room,v+d*vec2(1.,0.)).rgb+texture2D(room,v-d*vec2(1.,0.)).rgb+
               texture2D(room,v+d*vec2(0.,1.)).rgb+texture2D(room,v-d*vec2(0.,1.)).rgb);
        a+=texture2D(room,v+d).rgb+texture2D(room,v-d).rgb+
           texture2D(room,v+vec2(d.x,-d.y)).rgb+texture2D(room,v-vec2(d.x,-d.y)).rgb;
        float edge=dot(v-.5,v-.5);
        gl_FragColor=vec4(a*(1.-amount*(.21+.44*edge))/16.,1.);
      }`
  })
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  screen.frustumCulled=false
  function release(){buffer?.dispose();buffer=null;u.room.value=null}
  function draw(roots,amount,cleared=true){
    if(!cleared||amount<.001||!roots.length){renderer.render(scene,camera);return}
    const {width,height}=renderer.domElement
    if(buffer?.image.width!==width||buffer?.image.height!==height){
      release()
      buffer=new T.FramebufferTexture(width,height)
      buffer.minFilter=buffer.magFilter=T.LinearFilter
      u.room.value=buffer
      u.blur.value.set(1.7*renderer.getPixelRatio()/width,1.7*renderer.getPixelRatio()/height)
    }
    const auto=renderer.autoClear
    try{
      for(const root of roots)root.visible=false
      renderer.render(scene,camera)
      renderer.copyFramebufferToTexture(buffer)
      renderer.autoClear=false
      u.amount.value=amount
      renderer.render(screen,camera)
      renderer.clearDepth()
      for(const root of roots){
        root.visible=true
        root.userData.bindCollectibleGlass?.(buffer,width,height,amount)
        renderer.render(root,camera)
      }
    }finally{
      for(const root of roots)root.visible=true
      renderer.autoClear=auto
    }
  }
  return {draw,release,material:mat,dispose(){release();screen.geometry.dispose();mat.dispose()}}
}
