import {createWaves} from './speaker-wave.js?v=8.7b15'
// The moving cone follows the rubber roll and titanium cap in studio/vinyl.py.
// Keep the original bake completely exposed when the driver returns to rest.
const channels=['speakers','speakerRight']
const clamp=x=>Math.min(1,Math.max(0,x))
const vertex=`
  uniform float stroke;
  varying vec2 disk;
  void main(){
    vec3 p=position;
    disk=p.xz/.099;
    float excursion=1.-smoothstep(.66,.954,length(disk));
    p.y+=stroke*excursion;
    p.xz*=1.+stroke*9.*excursion;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`
const fragment=`
  uniform float level,stroke;
  varying vec2 disk;
  void main(){
    float radius=length(disk);
    float phase=stroke*530.;
    float light=dot(disk,vec2(.43,.91));
    float cap=exp(-pow(abs(radius-.336-.019*phase)*36.,2.));
    float surround=exp(-pow(abs(radius-.863+.011*phase)*22.,2.));
    float paper=smoothstep(.36,.54,radius)*(1.-smoothstep(.63,.85,radius));
    float fleck=.5+.5*cos(68.*radius+phase);
    float strength=level*(.75+.37*light+.074*phase);
    float glint=.255*cap+.186*surround+.073*paper*(.7+.3*fleck);
    float dip=clamp(-phase*.32,0.,1.);
    gl_FragColor=vec4(mix(vec3(.94,.73,.50),vec3(.045,.032,.053),dip),clamp(strength*glint,0.,.48));
  }
`
function diaphragm(ctx,id){
  const T=ctx.THREE,q=ctx.meta.quads[id]
  const fit=(q[0][1]-q[3][1])/.41
  const shape=[[0,.0238],[.012,.0222],[.024,.0177],[.032,.0104],[.0355,.0041],
    [.038,-.0037],[.0411,-.003],[.0772,.006],[.0841,.011],[.09,.017],[.095,.015]]
  const geometry=new T.LatheGeometry(shape.map(p=>new T.Vector2(...p)),64)
  const uniforms={stroke:{value:0},level:{value:0}}
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthTest:true,depthWrite:false,side:T.DoubleSide,toneMapped:false})
  material.forceSinglePass=true
  const mesh=new T.Mesh(geometry,material)
  mesh.name=id+' / diaphragm reflection'
  mesh.rotation.z=Math.PI/2
  mesh.scale.setScalar(fit)
  // The baffle quad lies 7 mm in front of the nominal driver plane.
  // Allow 4.5 mm of foreground clearance over the static depth samples.
  mesh.position.set(q[0][0]+.0025*fit,q[0][1]-(1.046-.778)*fit,(q[0][2]+q[1][2])*.5)
  mesh.visible=false
  mesh.raycast=()=>{}
  ctx.scene.add(mesh)
  return {mesh,uniforms,age:10,mm:0,fit}
}

export function install(room){
  let clickTime=1,ctx,waves,source='idle',lastMouse='',bass=0,level=0,drive=0
  const speakers=[]
  const clicks={mouse:0,pencup:0,speakers:0,speakerRight:0}
  function tap(id){
    clicks[id]++
    const fx=room.sfxAPI
    if(id==='mouse'){
      clickTime=0;fx?.play('mouse')
      lastMouse=room.crtAPI?.advanceMouse?.()??'loading'
      const copy=room.interactions?.mouse
      if(lastMouse==='dvd')ctx.notify(copy?.dvdMessage??'光盘还在机内，点主屏控制播放。')
      else if(lastMouse==='choice')ctx.notify(copy?.choiceMessage??'请在主屏上选一句回答。')
    }else if(id==='pencup'){
      room.pencilsAPI?.pulse()
      fx?.play('pencup')
    }else{
      const index=channels.indexOf(id)
      speakers[index].age=0
      waves.tap(index)
      fx?.play(index?'speakerRight':'speakerLeft')
    }
    ctx.wake()
  }
  function init(c){
    ctx=c
    for(const id of channels)speakers.push(diaphragm(c,id))
    waves=createWaves(c,speakers)
    for(const id of Object.keys(clicks))c.registerHotspot(id,{onClick:()=>tap(id)})
    room.deskFoleyAPI={
      get state(){
        return {source,lastMouse,bass,level,drive,left:speakers[0].mm,right:speakers[1].mm,
          clicks:{...clicks},waves:waves.status}
      }
    }
  }
  function update(dt){
    clickTime+=dt
    const travel=clickTime/.255
    ctx.lightUniforms.fxMouse.value=travel>=1?0:Math.sin(Math.PI*Math.sqrt(travel))**1.45
    const {analyser,state}=ctx.player
    source=state.videoPlaying?'dvd':state.paused?'idle':'music'
    const audible=analyser&&source!=='idle'&&!state.muted&&state.volume>0
    bass=level=0
    if(audible){
      // main.js updates these bins from the same pre-fader analyser as the
      // secondary CRT. Do not run a second FFT or feed Foley back into it.
      const hz=analyser.context.sampleRate/analyser.fftSize
      const lo=Math.max(1,Math.ceil(36/hz)),hi=Math.floor(184/hz)
      const stop=Math.min(state.bins.length-1,Math.floor(1280/hz))
      for(let i=lo;i<=stop;i++){
        const value=state.bins[i]/255
        if(i<=hi)bass+=value*value
        level+=value*value
      }
      bass=Math.sqrt(bass/Math.max(1,hi-lo+1))
      level=Math.sqrt(level/Math.max(1,stop-lo+1))
    }
    waves.update(dt,bass,audible)
    const energy=clamp(.83*bass+.43*level)
    const target=energy*energy*Math.sqrt(state.muted?0:state.volume)
    drive+=(target-drive)*(1-Math.exp(-dt*(target>drive?36:12)))
    if(drive<.0003)drive=0
    const phase=(analyser?.context.currentTime??0)*Math.PI*11
    for(let i=0;i<2;i++){
      const s=speakers[i]
      const contact=s.age<.62?Math.exp(-7.2*s.age):0
      const movement=.56*drive*Math.sin(phase+i*.09)+contact*Math.cos(46*s.age)
      s.age+=dt
      s.mm=4.1*s.fit*Math.min(1,Math.max(-1,movement))
      s.uniforms.stroke.value=.001*s.mm/s.fit
      s.uniforms.level.value=clamp(.74*drive+.72*contact+.42*Math.abs(movement))
      s.mesh.visible=s.uniforms.level.value>.001
    }
  }
  function dispose(){
    waves?.dispose()
    for(const {mesh} of speakers){
      mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()
    }
    delete room.deskFoleyAPI
  }
  return room.registerAddon('desk-foley',{init,update,dispose})
}
