import {air,glass,paneVertex,sparkVertex,sparkFragment} from './window-atmosphere.js?v=8.7b16'
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const random=(a,b)=>a+Math.random()*(b-a)
const U=value=>({value})

// One low-resolution, pane-local mask per sash. A fixed number of brush
// stamps are retained for the natural fade, avoiding 8-bit blending stalls.
function wipeMap(T){
  const canvas=document.createElement('canvas')
  canvas.width=264;canvas.height=440
  const c=canvas.getContext('2d',{alpha:false})
  const brush=document.createElement('canvas')
  brush.width=brush.height=44
  const b=brush.getContext('2d'),g=b.createRadialGradient(22,22,0,22,22,22)
  g.addColorStop(0,'white');g.addColorStop(.57,'#fffffffa');g.addColorStop(1,'#ffffff00')
  b.fillStyle=g;b.fillRect(0,0,44,44)
  const map=new T.CanvasTexture(canvas),marks=[]
  map.minFilter=T.LinearFilter;map.generateMipmaps=false
  let dirty=false,refresh=0,prev=null
  function stamp(u,v,time){
    const x=u*canvas.width,y=(1-v)*canvas.height
    if(prev&&time-prev.time<.22){
      const d=Math.hypot(x-prev.x,y-prev.y)
      if(d<1.3)return
      if(d<126)for(let i=5;i<d;i+=5)
        marks.push({x:prev.x+(x-prev.x)*i/d,y:prev.y+(y-prev.y)*i/d,time})
    }
    prev={x,y,time};marks.push(prev)
    if(marks.length>850)marks.splice(0,marks.length-850)
    dirty=true
  }
  function update(time){
    if(!dirty&&(!marks.length||time<refresh))return
    while(marks.length&&time-marks[0].time>=16)marks.shift()
    c.globalAlpha=1;c.fillStyle='black';c.fillRect(0,0,264,440)
    c.globalCompositeOperation='lighten'
    for(const m of marks){
      const a=clamp((time-m.time-2)/14,0,1)
      c.globalAlpha=1-a*a*(3-2*a)
      c.drawImage(brush,m.x-28,m.y-28,56,56)
    }
    c.globalCompositeOperation='source-over'
    dirty=false;refresh=time+.12;map.needsUpdate=true
  }
  return {map,stamp,update,stop(){prev=null},get count(){return marks.length}}
}
function shellBuffer(T,mobile){
  const xyz=[],path=[],n=mobile?81:138,history=mobile?15:31
  for(let k=0;k<3;k++)for(let i=0;i<n;i++){
    const angle=i*2.3999632297+k*3.1
    const r=Math.sqrt(1-(2*((i+.5)/n)-1)**2)*random(.93,1.05)
    const fade=Math.random(),phase=Math.random()
    for(let j=0;j<history;j++){
      xyz.push(r*Math.cos(angle),r*Math.sin(angle),phase)
      path.push(k,fade,j/history)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('path',new T.Float32BufferAttribute(path,3))
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.95)
  return geo
}
export function install(room){
  let ctx,T,api,pin,sky,sparks,shellMask,uniforms,mist,cursor,point,dead=false
  const leaves=[],objects=[]
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let nextMeteor=0,nextFlock=0,nextShow=0,clock=0,marker=0,stamp=0
  let wet=0,rain=0,evening=false,visible=true,trainX=null
  const paint=[[1,.688,.298],[1,.382,.502],[.36,.674,1]]
  const aperture=1.0582,z=-3.78
  let pending=null,manualBursts=0,festival=false
  // One coarse patch is about 34 mm across. Count distinct fogged regions,
  // not pointer event frequency or the interpolation stamps of a single tap.
  const cleared=new Set()
  const skyHint='单击切换黄昏 / 月夜 · 双击夜空放烟花'
  function skyTap(){
    const now=performance.now()
    if(pending){
      const prev=pending
      clearTimeout(prev.timer);pending=null
      if(now-prev.time<=300&&prev.night&&evening){
        if(burst(cursor.x,cursor.y))manualBursts++
        return
      }
      if(prev.night===evening)document.getElementById('night').click()
      return
    }
    const night=evening
    pending={time:now,night,timer:setTimeout(()=>{
      pending=null
      if(!document.hidden&&night===evening)document.getElementById('night').click()
      ctx.wake()
    },305)}
  }
  function burst(x=.43,y=.683){
    if(!uniforms||!evening)return false
    const i=marker++%3,c=paint[i]
    const s=uniforms.shells.value[i],flash=uniforms.flashes.value[i]
    s.set(clamp(x,-.725,1.725),clamp(y,.31,1.),0,i===0?.157:random(.094,.132))
    flash.set(s.x,...c)
    nextShow=clock+random(10,18);ctx.wake()
    room.sfxAPI?.play('firework')
    return true
  }
  function meteor(){
    if(!uniforms||!evening)return false
    uniforms.meteor.value=0
    uniforms.comet.value.set(random(.708,.874),random(.894,.957))
    nextMeteor=clock+random(6,12);ctx.wake()
    return true
  }
  function birds(start=.461){
    if(!uniforms||evening)return false
    uniforms.cloudSeed.value=random(0,6.28)
    uniforms.flock.value=clamp(start,0,.7);nextFlock=clock+random(8,14)
    ctx.wake();return true
  }
  // Use the same physical plane and horizon as the atmosphere shader.
  // The renderer asks only after actual window meshes and props have missed.
  function project(rc){
    if(!rc||!pin)return null
    const {direction:d,origin:o}=rc.ray
    if(d.z>-.5)return null
    rc.ray.at((-1.884-o.z)/d.z,point)
    return {x:.5+point.x/aperture,y:.5+(point.y-pin.y)/aperture}
  }
  function target(rc,distance){
    if(ctx.inspectAPI?.active)return ''
    const uv=project(rc)
    if(!uv||Math.abs(uv.x-.5)>1.225||Math.abs(uv.y-.5)>.502)return ''
    // The room depth test protects the ledge, shoji frame and balcony.
    if(distance&&distance(point)<3.5)return ''
    cursor.set(uv.x,uv.y)
    return uv.y<.439+.094*uv.x?'summerSea':'summerSky'
  }
  function canFire(rc){
    if(!evening||target(rc)!=='summerSky')return false
    return !ctx.partAPI.railHit(rc,()=>Infinity)&&
      !rc.intersectObject(ctx.partAPI.getPart('windchime'),true).length
  }
  function hint(id){
    if(id==='summerSky')return skyHint
    if(id==='summerSea')return ctx.player.state.rain?'夏雨渐歇 · 放晴':'海上微雨 · 开始下雨'
  }
  function wipe(rc,distance){
    if(wet<=.04||ctx.inspectAPI?.active||room.fxAPI?.modal)return
    const hit=ctx.partAPI.railHit(rc,distance)
    if(!hit?.glass)return endWipe()
    const leaf=leaves.find(p=>p.id===hit.id)
    if(!leaf)return
    if(ctx.player.state.rain&&wet>.23&&ctx.partAPI.getOpen('window')<=.035)
      cleared.add(leaves.indexOf(leaf)*1024+Math.floor(18*hit.uv.x)+32*Math.floor(31*hit.uv.y))
    leaf.trace.stamp(hit.uv.x,hit.uv.y,clock)
    stamp++;ctx.wake()
  }
  function endWipe(){for(const leaf of leaves)leaf.trace.stop()}
  async function init(context){
    ctx=context;T=ctx.THREE
    const parts=await ctx.partsReady
    if(dead)return
    cursor=new T.Vector2();point=new T.Vector3()
    const eye=new T.Vector3().fromArray(ctx.meta.origin)
    pin=parts.getPart('innerLeft').pivot.clone()
    const scale=(z-eye.z)/(-1.884-eye.z)
    const at=new T.Vector3(0,pin.y,-1.884).sub(eye).multiplyScalar(scale).add(eye)
    const span=new T.Vector2(aperture*scale,aperture*scale)
    mist=new T.DataTexture(Uint8Array.from({length:128*128},()=>256*Math.random()),128,128,T.RedFormat)
    mist.wrapS=mist.wrapT=T.RepeatWrapping;mist.magFilter=mist.minFilter=T.LinearFilter;mist.needsUpdate=true
    uniforms={
      t:U(0),px:U(1),span:U(span),eye:U(eye),rain:U(0),wet:U(0),night:ctx.lightUniforms.night,
      twilight:ctx.lightUniforms.twilight,train:U(-.94),lightning:U(0),
      flock:U(.14),meteor:U(2),comet:U(new T.Vector2()),cloudSeed:U(3),mist:U(mist),
      lights:ctx.lightUniforms.lightMaps,
      shells:U(paint.map(()=>new T.Vector4(.5,.61,3,.15))),
      flashes:U(paint.map(()=>new T.Vector4(0,0,0,0)))
    }
    // Only the thin transparent shell has no opaque Z pass. Mark its moving
    // silhouette before adding bright distant sparks. Never touch GLB material
    // state or write to the depth buffer used by closer glass and curtains.
    const params={transparent:true,depthWrite:false,depthTest:true,toneMapped:false}
    let bell
    parts.getPart('bell').traverse(o=>{if(o.material?.userData?.surface==='glass')bell=o})
    const stencil=bell?{stencilWrite:true,stencilWriteMask:0,stencilFuncMask:64,stencilFunc:T.EqualStencilFunc,stencilRef:0}:{}
    if(bell){
      shellMask=new T.Mesh(bell.geometry,new T.MeshBasicMaterial({
        ...params,colorWrite:false,stencilWrite:true,stencilRef:64,stencilWriteMask:64,
        stencilFunc:T.AlwaysStencilFunc,stencilZPass:T.ReplaceStencilOp}))
      shellMask.name='Wind bell occlusion'
      shellMask.renderOrder=-13;shellMask.raycast=()=>{}
      bell.add(shellMask)
    }
    sky=new T.Mesh(new T.PlaneGeometry(span.x*2.56,span.y*1.12),
      new T.ShaderMaterial({...params,...stencil,premultipliedAlpha:true,vertexShader:paneVertex,fragmentShader:air,uniforms}))
    sky.name='Pacific horizon';sky.position.copy(at);sky.renderOrder=-12;ctx.scene.add(sky)
    sparks=new T.Points(shellBuffer(T,matchMedia('(pointer:coarse)').matches),
      new T.ShaderMaterial({...params,...stencil,blending:T.AdditiveBlending,uniforms,vertexShader:sparkVertex,fragmentShader:sparkFragment}))
    sparks.name='August 23';sparks.position.copy(at);sparks.renderOrder=-11;sparks.visible=false
    ctx.scene.add(sparks);objects.push(sky,sparks)

    for(const name of ['outerLeft','innerLeft','innerRight','outerRight']){
      const node=parts.getPart(name),trace=wipeMap(T)
      let pane
      node.traverse(obj=>{if(obj.material?.userData.surface==='windowGlass')pane=obj})
      if(!pane)throw new Error('Missing window glass on '+name)
      pane.geometry.computeBoundingBox()
      const size=pane.geometry.boundingBox.getSize(new T.Vector3())
      const geo=new T.PlaneGeometry(size.x,size.y)
      const mat=new T.ShaderMaterial({...params,toneMapped:true,
        uniforms:{...uniforms,wiped:U(trace.map),paneSize:U(new T.Vector2(size.x*Math.abs(node.scale.x),size.y)),seed:U(leaves.length*1.69)},
        vertexShader:paneVertex,fragmentShader:glass})
      const mesh=new T.Mesh(geo,mat)
      mesh.name='Condensation '+name
      pane.geometry.boundingBox.getCenter(mesh.position);mesh.position.z+=.00035
      mesh.renderOrder=-5;mesh.visible=false
      pane.add(mesh);objects.push(mesh)
      mesh.raycast=()=>{}
      leaves.push({id:name,node,trace,mesh})
    }
    ctx.registerHotspot('summerSky',{label:skyHint,onClick:skyTap})
    ctx.registerHotspot('summerSea',{label:'晴雨切换',onClick:()=>ctx.player.ambient('rain')})
    room.sceneryAPI=api={
      firework:burst,meteor,birds,project,target,wipe,endWipe,hint,canFire,clickSky:rc=>canFire(rc)&&burst(cursor.x,cursor.y),
      setFestival(on){
        if(festival&&!on)nextShow=clock+random(10,18)
        festival=on
      },
      get trainX(){return trainX},get visible(){return visible},
      get status(){return {night:evening,manualBursts,visible,rain,wet,trainX,thunderFlash:uniforms.lightning.value,
        strokes:stamp,wipeArea:cleared.size,wipeMarks:leaves.map(v=>v.trace.count),
        activeShells:uniforms.shells.value.filter(v=>v.z<2.3).length,meteor:uniforms.meteor.value,flock:uniforms.flock.value}}
    }
    nextFlock=random(10,13)
  }

  function update(dt,state){
    clock+=dt
    const night=state.lights.night>=.5
    if(evening!==night){
      evening=night
      nextMeteor=clock+random(6,12);nextShow=clock+random(4,8)
      if(!night)nextFlock=clock+2
    }
    visible=Math.abs(Math.atan2(Math.sin(state.yaw-.085),Math.cos(state.yaw-.085)))<
      Math.atan(Math.tan(state.fov*Math.PI/360)*ctx.camera.aspect)+.64
    sky.visible=visible
    const active=ctx.player.state.rain
    if(!active||ctx.partAPI.getOpen('window')>.035)cleared.clear()
    const condensate=active ? 1 : (night&&ctx.partAPI.isRunning('ac') ? .85 : 0)
    rain+=(Number(active)-rain)*(1-Math.exp(-dt*3.1))
    wet+=(condensate-wet)*(1-Math.exp(-dt*(active?1.85:1.14)))
    uniforms.rain.value=rain;uniforms.wet.value=wet
    const train=reduced.matches?-.94:(clock*.033)%2.8-.94
    uniforms.train.value=train
    trainX=train>=0&&train<=1?train:null
    uniforms.lightning.value=reduced.matches?0:(room.sfxAPI?.thunderFlash??0)
    for(const {mesh,trace,node} of leaves){
      mesh.visible=visible&&node.visible&&wet>.008
      if(mesh.visible)trace.update(clock)
    }
    if(!reduced.matches){
      uniforms.t.value=clock
      if(visible&&night&&clock>nextMeteor)meteor()
      if(visible&&night&&!festival&&clock>nextShow)burst(random(.23,.695),random(.635,.777))
      if(!night&&clock>nextFlock){
        uniforms.flock.value=0
        uniforms.cloudSeed.value=random(0,6.28)
        nextFlock=clock+random(9,14)
      }
    }
    uniforms.meteor.value+=dt/.94
    if(!reduced.matches||uniforms.flock.value<.5)uniforms.flock.value+=dt/8.15
    uniforms.px.value=ctx.renderer.domElement.height*ctx.camera.projectionMatrix.elements[5]*.5
    sparks.visible=false
    for(const [i,s] of uniforms.shells.value.entries()){
      if(s.z>=2.31)continue
      s.z+=dt
      if(visible&&night)sparks.visible=true
      const brightness=state.lights.night*clamp((2.29-s.z)/1.2,0,1)*(.87+.46*Math.exp(-s.z*4.))
      const c=paint[i]
      uniforms.flashes.value[i].set(s.x,brightness*c[0],brightness*c[1],brightness*c[2])
    }
  }
  function dispose(){
    clearTimeout(pending?.timer);pending=null
    dead=true
    if(shellMask){shellMask.removeFromParent();shellMask.material.dispose()}
    for(const {trace} of leaves)trace.map.dispose()
    for(const mesh of objects){mesh.removeFromParent();mesh.material.dispose();mesh.geometry.dispose()}
    mist?.dispose()
    if(room.sceneryAPI===api)delete room.sceneryAPI
  }
  return room.registerAddon('window-scenery',{init,update,dispose})
}

