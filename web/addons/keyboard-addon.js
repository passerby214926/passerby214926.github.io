// The deck and a single shared, lofted PBT keycap come from keyboard.glb.
// All positions and travel are in the tilted deck's local coordinate system.
const unit=.0204, tile=64, cols=16
const palette=[[.824,.762,.653],[.486,.448,.397],[.745,.344,.202]]
const noClick=()=>{} // pointerdown already actuates the switch
const label=k=>k.code==='Space'?'Space':k.legend

function legends(T,keys,renderer){
  const canvas=document.createElement('canvas')
  canvas.width=tile*cols
  canvas.height=tile*Math.ceil(keys.length/cols)
  const c=canvas.getContext('2d')
  c.fillStyle='#fff'
  c.textAlign='center'
  c.textBaseline='middle'
  keys.forEach((k,i)=>{
    // Counter the scaling of the wider and double-height keys.
    const w=k.width/unit,h=k.depth/unit
    c.save()
    c.translate((i%cols+.5)*tile,(Math.floor(i/cols)+.5)*tile)
    c.scale(1/w,1/h)
    function put(s,n,x=0,y=0){
      c.font='bold '+n+'px Arial, "Segoe UI Symbol", sans-serif'
      c.fillText(s,x,y+1,51*w)
    }
    if(k.shift){
      put(k.shift,21,-10,-11)
      put(k.legend,22,-10,10)
    }else if(k.code.startsWith('Arrow'))put(k.legend,36)
    else if(k.legend.length>1)put(k.legend,k.legend.length>2?18:22)
    else put(k.legend,26,-6,-5)
    c.restore()
  })
  // A single 8-bit mask, including its full mip chain, is below 600 KiB.
  const {data}=c.getImageData(0,0,canvas.width,canvas.height)
  const mono=new Uint8Array(canvas.width*canvas.height)
  for(let i=0;i<mono.length;i++)mono[i]=data[i*4+3]
  const tex=new T.DataTexture(mono,canvas.width,canvas.height,T.RedFormat,T.UnsignedByteType)
  tex.name='Keyboard / double-shot legend mask'
  tex.flipY=false
  tex.generateMipmaps=true
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.magFilter=T.LinearFilter
  tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  tex.needsUpdate=true
  return tex
}

function keyMaterial(master,atlas){
  // Clone the GLB material, retaining its normal/roughness/AO maps, the
  // existing six-light fit, and the room probe's PMREM specular term.
  const m=master.clone()
  m.customProgramCacheKey=()=>master.customProgramCacheKey()+'/key-ink'
  m.onBeforeCompile=(s,renderer)=>{
    master.onBeforeCompile(s,renderer)
    s.uniforms.keyInk={value:atlas}
    const rows=atlas.image.height/tile
    s.vertexShader='varying vec4 keyPrint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float keyID=float(gl_InstanceID);
      keyPrint=vec4(uv,mod(keyID,16.),floor(keyID/16.));
    `)
    s.fragmentShader='varying vec4 keyPrint;\nuniform sampler2D keyInk;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 printUV=(keyPrint.zw+clamp(keyPrint.xy,.018,.982))/vec2(16.,${rows}.);
      float ink=texture2D(keyInk,printUV).r;
      float outer=max(abs(keyPrint.x-.5),abs(keyPrint.y-.5));
      ink*=1.-smoothstep(.43,.495,outer);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.024,.021,.018),ink);
      diffuseColor.rgb*=.38+.62*smoothstep(.001,.0128,localInk.y);
    `)
  }
  return m
}

function contact(T,origin){
  // The desk itself stays in the panorama. Feather the contact at the feet
  // separately so the moving caps never leave shadows at their rest pose.
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 p;
      void main(){
        vec2 d=abs(p*vec2(.607,.252))-vec2(.248,.071);
        float r=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-.011;
        float weight=.31*(1.-smoothstep(-.016,.024,r))+.22*(1.-smoothstep(-.008,.007,r));
        gl_FragColor=vec4(.034,.018,.008,weight);
      }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(.607,.252),mat)
  mesh.name='Keyboard / contact'
  mesh.rotation.x=-Math.PI*.5
  mesh.position.set(origin[0]+.003,.7348,origin[2]+.005)
  mesh.raycast=noClick
  return mesh
}

export function install(room){
  const controller=new AbortController()
  const keys=new Map(),pointers=new Map(),active=new Set(),hits=[]
  let mesh,master,shadow,atlas,ctx,T,origin,stroke,dead=false
  function sound(key,release){
    const wide=key.data.width>.033||key.data.depth>.034
    const name=release?(wide?'keyReturnWide':'keyReturn'):(wide?'keyWide':'keyPress')
    if(room.sfxAPI?.play(name,release?.48:.74,key.data.local[0]*1.14))key.sounds++
  }
  function change(key,source,down){
    if(!key||dead)return false
    const before=key.holders.size>0
    if(down)key.holders.add(source)
    else key.holders.delete(source)
    if(before===!!key.holders.size)return true
    if(down){
      key.presses++
      key.elapsed=0
      key.from=key.amount
      key.phase='press'
      sound(key,false)
    }else if(key.phase==='held')returnKey(key)
    active.add(key)
    ctx.wake()
    return true
  }
  function returnKey(key){
    key.elapsed=0
    key.phase='return'
    sound(key,true)
  }
  function holdPointer(code,id){
    const key=keys.get(code)
    if(!key||dead)return false
    if(pointers.get(id)===key)return true
    releasePointer(id)
    pointers.set(id,key)
    return change(key,id,true)
  }
  function releasePointer(id){
    const key=pointers.get(id)
    pointers.delete(id)
    if(key)change(key,id,false)
  }
  function keyDown(e){
    if(e.repeat||e.isComposing||!keys.has(e.code))return
    const el=e.composedPath?.()[0]||e.target
    if(el?.isContentEditable||el?.closest?.('input,textarea,select,[role="textbox"]'))return
    // Never cancel browser defaults or consume Escape, arrows or room shortcuts.
    change(keys.get(e.code),'physical',true)
  }
  function keyUp(e){
    change(keys.get(e.code),'physical',false)
    // macOS can suppress keyup for the rest of a Cmd shortcut.
    if(e.code==='MetaLeft'||e.code==='MetaRight'){
      for(const k of keys.values())if(!/^(Shift|Control|Meta|Alt)/.test(k.data.code))change(k,'physical',false)
    }
  }
  function clear(){
    pointers.clear()
    active.clear()
    for(const k of keys.values()){
      k.holders.clear()
      k.amount=0;k.phase='idle'
      setMatrix(k)
    }
    if(mesh)mesh.instanceMatrix.needsUpdate=true
  }
  function setMatrix(k){
    // Only translation along the local switch stem changes during a stroke.
    mesh.instanceMatrix.array[k.index*16+13]=k.data.local[1]-stroke*k.amount
  }
  function update(dt){
    if(!active.size||!(dt>0))return
    for(const k of active){
      k.elapsed+=Math.min(dt,.05)
      if(k.phase==='press'){
        const t=Math.min(1,k.elapsed/.036)
        k.amount=k.from+(1-k.from)*t*(2-t)
        if(k.elapsed>=.067){
          if(k.holders.size){k.phase='held';active.delete(k)}
          else returnKey(k)
        }
      }else if(k.phase==='return'){
        const t=Math.min(1,k.elapsed/.094)
        // Damped return to the top stop. Never move past either physical stop.
        k.amount=(1-t)**3*(1+2*t)
        if(t===1){k.phase='idle';active.delete(k)}
      }
      setMatrix(k)
    }
    mesh.instanceMatrix.needsUpdate=true
  }
  function state(code){
    const k=keys.get(code)
    if(!k)return null
    const travel=k.amount*stroke
    return {code,index:k.index,phase:k.phase,down:!!k.holders.size,pressed:k.amount>0,travel,
      mm:travel*1000,presses:k.presses,sounds:k.sounds,holders:k.holders.size}
  }
  async function init(context){
    ctx=context
    T=ctx.THREE
    const parts=await ctx.partsReady
    if(dead)return
    const data=ctx.meta.animatedParts.keyboard
    const deck=parts.getPart('keyDeck')
    master=parts.getPart('capMaster')
    if(!deck||!master?.isMesh||!master.geometry.attributes.uv)throw Error('键盘模型缺少键帽或印字坐标')
    master.visible=false
    origin=new T.Vector3().fromArray(ctx.meta.origin)
    stroke=data.stroke
    atlas=legends(T,data.keys,ctx.renderer)
    mesh=new T.InstancedMesh(master.geometry,keyMaterial(master.material,atlas),data.keys.length)
    mesh.name='PBT / 104 switches'
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    const matrix=new T.Matrix4(),color=new T.Color()
    for(const [index,row] of data.keys.entries()){
      matrix.makeScale(row.width/unit,1,row.depth/unit).setPosition(...row.local)
      mesh.setMatrixAt(index,matrix)
      const tint=palette[row.finish]||palette[0]
      const paint=on=>{
        color.setRGB(...tint)
        if(on)color.multiplyScalar(1.15).add(new T.Color(.035,.014,.001))
        mesh.setColorAt(index,color)
        mesh.instanceColor.needsUpdate=true
      }
      paint(false)
      keys.set(row.code,{index,data:row,holders:new Set(),phase:'idle',amount:0,presses:0,sounds:0})
      ctx.registerHotspot('key:'+row.code,{label:label(row),onHover:paint,onClick:noClick})
    }
    deck.add(mesh)
    mesh.updateWorldMatrix(true,false)
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius+=stroke
    mesh.computeBoundingBox()
    mesh.boundingBox.min.y-=stroke
    const bounds=mesh.boundingBox.clone().applyMatrix4(mesh.matrixWorld)
    function hit(ray,distance){
      if(dead||!mesh.visible||!ray.ray.intersectsBox(bounds))return ''
      hits.length=0
      const h=ray.intersectObject(mesh,false,hits)[0]
      if(!h||distance&&h.point.distanceTo(origin)>distance(h.point)+.004)return ''
      return 'key:'+data.keys[h.instanceId].code
    }
    shadow=contact(T,data.pivot)
    ctx.scene.add(shadow)
    const opts={capture:true,passive:true,signal:controller.signal}
    window.addEventListener('keydown',keyDown,opts)
    window.addEventListener('keyup',keyUp,opts)
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      window.addEventListener(event,e=>releasePointer(e.pointerId),opts)
    window.addEventListener('blur',clear,opts)
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()},opts)
    // Count unique geometry attributes and GPU texture sources, including mips.
    const bytes=new Set(),maps=new Set()
    parts.getPart('keyboard').traverse(o=>{
      if(!o.isMesh)return
      const g=o.geometry
      for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor])if(a)bytes.add(a.array)
      for(const tex of Object.values(o.material))if(tex?.isTexture)maps.add(tex.source)
    })
    const gpuBytes=[...bytes].reduce((s,a)=>s+a.byteLength,0)+Math.ceil((atlas.image.data.length+
      [...maps].reduce((s,m)=>s+4*m.data.width*m.data.height,0))*4/3)
    room.keyboardAPI={mesh,state,hit,holdPointer,releasePointer,stroke,count:keys.size,gpuBytes,
      get activeCodes(){return [...keys].filter(([,k])=>k.amount||k.holders.size).map(([code])=>code)}}
  }
  function dispose(){
    dead=true
    controller.abort()
    if(master)master.visible=true
    if(mesh){mesh.removeFromParent();mesh.material.dispose();mesh.dispose()}
    if(shadow)ctx.disposeModel(shadow)
    atlas?.dispose()
    active.clear();pointers.clear();keys.clear()
    delete room.keyboardAPI
  }
  room.registerAddon('keyboard',{init,update,dispose})
}
