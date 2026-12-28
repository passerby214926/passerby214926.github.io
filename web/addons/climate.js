// The louver and star projector share the assembly loader and its layer
// uniforms. All poses are based on absolute metadata, never accumulated offsets.
const TAU = Math.PI*2
const clamp = t=>Math.min(1,Math.max(0,t))
const ease = t=>(t=clamp(t),t*t*(3-2*t))

function displayPanel(T,ac) {
  const canvas=document.createElement('canvas')
  canvas.width=288;canvas.height=156
  const g=canvas.getContext('2d')
  g.fillStyle='#1c2725'
  g.fillRect(0,0,288,156)
  g.lineWidth=9;g.lineCap='round'
  g.strokeStyle='#c4ffdc';g.shadowColor='#71e5bd';g.shadowBlur=10
  const segments=[[0,0,55,0],[60,5,60,44],[60,56,60,96],[54,101,2,101],
    [-4,57,-4,96],[-4,5,-4,44],[1,50,54,50]]
  const codes=[63,6,91,79,102,109,125,7,127,111]
  const text=String(ac.setpoint).padStart(2,'0')
  for(let i=0;i<2;i++)segments.forEach(([x,y,u,v],k)=>{
    if(!(codes[text[i]]&(1<<k)))return
    const start=43+89*i
    g.beginPath();g.moveTo(start+x,27+y);g.lineTo(start+u,27+v);g.stroke()
  })
  g.lineWidth=6
  g.beginPath();g.arc(231,41,13,0,TAU);g.stroke()
  const tx=new T.CanvasTexture(canvas)
  tx.colorSpace=T.SRGBColorSpace
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(ac.acDisplayQuad.flat(),3))
  geo.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
  geo.setIndex([0,3,2,0,2,1])
  const material=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,
    side:T.FrontSide,toneMapped:false,opacity:0})
  const panel=new T.Mesh(geo,material)
  panel.name='MINATO · set point'
  panel.visible=false;panel.renderOrder=4
  return panel
}

// A soft contact pad lies on the desk or floor, not on the moving model.
// Its attenuation follows the actual gap under the feet.
function contact(T,anchor,radius,extent){
  const g=new T.PlaneGeometry(extent,extent)
  const mat=new T.ShaderMaterial({
    uniforms:{fade:{value:0},warm:{value:0},unit:{value:extent/radius}},
    transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      varying vec2 at;
      void main(){
        at=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 at;
      uniform float fade,warm,unit;
      void main(){
        vec2 v=unit*at;
        float d=length(v);
        float ring=1.-smoothstep(.91,1.14,d);
        vec2 offset=(v-vec2(-.11,-.06))*vec2(.69,.81);
        float soft=exp(-dot(offset,offset)*1.71)*(1.-smoothstep(1.16,1.55,d));
        float mask=fade*(.59*ring+.56*soft);
        // The bed cabinet's outboard lip is 98 mm to the left of the foot.
        if(unit<4.)mask*=smoothstep(-1.12,-1.03,v.x);
        float lamp=warm*(1.-smoothstep(.95,2.65,d));
        gl_FragColor=vec4(mix(vec3(.007,.004,.003),vec3(.95,.295,.045),lamp/(mask+lamp+.001)),clamp(mask+lamp,0.,.8));
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(g,mat)
  mesh.rotation.x=-Math.PI*.5
  mesh.position.copy(anchor);mesh.position.y+=.0006
  mesh.renderOrder=2
  mesh.name='Planetarium · contact'
  return mesh
}

// Build tiny lens halos at the actual aperture locations from the GLB.
// Deduplicate the split normals and the front/back cap of every small cylinder.
function openStars(T,globe){
  const stars=[],pt=new T.Vector3()
  globe.traverse(o=>{
    if(!o.isMesh||!o.material.name.startsWith('Starlight'))return
    const p=o.geometry.attributes.position
    const power=Math.sqrt(parseFloat(o.material.name.split(' ')[1])||3)
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i)
      if(pt.length()<.0815)continue
      let e=stars.find(x=>x.first.distanceToSquared(pt)<.000045)
      if(!e){e={first:pt.clone(),center:new T.Vector3(),n:0,power};stars.push(e)}
      e.n++;e.center.add(pt)
    }
  })
  if(!stars.length)return null
  const geo=new T.BufferGeometry(),coords=[],sizes=[]
  for(const star of stars){
    coords.push(...star.center.setLength(.0827).toArray())
    sizes.push(star.power)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  geo.setAttribute('strength',new T.Float32BufferAttribute(sizes,1))
  const m=new T.ShaderMaterial({
    uniforms:{viewport:{value:1},power:{value:0}},
    transparent:true,depthWrite:false,depthTest:true,toneMapped:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float strength;
      uniform float viewport;
      varying float lum;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vec3 N=normalize(normalMatrix*position);
        lum=strength*.36*smoothstep(.05,.50,dot(N,normalize(-mv.xyz)));
        gl_PointSize=clamp(viewport*projectionMatrix[1][1]*(.005+.0016*strength)/max(.07,-mv.z),1.,46.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float power;
      varying float lum;
      void main(){
        float r=length(gl_PointCoord-.5);
        float aura=(.54*exp(-r*r*25.)+.46*exp(-r*r*132.))*(1.-smoothstep(.38,.5,r));
        gl_FragColor=vec4(1.,.475,.147,aura*power*lum);
        #include <colorspace_fragment>
      }`
  })
  const dots=new T.Points(geo,m)
  dots.name='Planetarium · pinhole bloom'
  dots.renderOrder=7
  dots.raycast=()=>{}
  globe.add(dots)
  return dots
}

export function createClimate(ctx,getPart,pose){
  const T=ctx.THREE,rig=ctx.meta.animatedParts,ac=rig.ac,star=rig.planetarium
  const root=getPart('planetarium'),globe=getPart('globe')
  const route=star.transferPath.map(p=>new T.Vector3().fromArray(p))
  const [home,lift,control,above,center]=route
  const position=home.clone()
  const led=displayPanel(T,ac)
  const near=contact(T,home,star.footprintRadius,.279)
  const far=contact(T,center,star.footprintRadius*1.21,.66)
  const dots=openStars(T,globe)
  // Match the aged shell at rest. Keep the original finish at full swing,
  // including the small hinge highlights. Never edit the source GLB.
  const finishes=new Map()
  getPart('louver').traverse(node=>{
    if(!node.isMesh)return
    for(const m of [].concat(node.material)){
      if(finishes.has(m)||!m.isMeshStandardMaterial)continue
      const warm=m.color.clone().multiply(new T.Color(.834,.756,.802))
      finishes.set(m,{original:m.color.clone(),warm,rough:m.roughness})
    }
  })
  let lastFinish=-1
  const panels=[led,near,far]
  ctx.scene.add(...panels)
  const apertures=[],seen=new Set()
  root.traverse(o=>{
    if(!o.isMesh||seen.has(o.material))return
    const m=o.material;seen.add(m)
    if(m.name.startsWith('Starlight')){
      m.emissive.setRGB(1,.52,.175)
      apertures.push([m,Math.sqrt(parseFloat(m.name.split(' ')[1])||3)*.47])
    }
    if(m.name.startsWith('Antique bronze')){
      m.color.setRGB(.52,.247,.082)
    }
    if(m.name.startsWith('Smoked CRT glass')){
      const original=m.onBeforeCompile,key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+'/objective'
      m.onBeforeCompile=function(s,renderer){
        original.call(this,s,renderer)
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 iris=vec2(dot(localInk,vec3(-.72845,-.37092,-.57615)),
                         dot(localInk,vec3(.6204,0.,-.7843)))/.01945;
          float radius=length(iris);
          float glint=exp(-dot(iris+vec2(.37,.37),iris+vec2(.37,.37))*16.);
          float ring=smoothstep(.79,1.,radius);
          vec3 glassLight=vec3(.024,.078,.145)*(1.-ring)+vec3(.035,.01,.07)*ring;
          outgoingLight=glassLight*(.93-.45*roomTime)
            +vec3(.21,.48,1.)*glint*(.3+.34*roomLamp+.36*(1.-roomTime));
          #include <opaque_fragment>`)
      }
      m.needsUpdate=true
    }
    if(m.name.startsWith('Midnight lacquer')){
      // Preserve the indigo enamel through the transition from the bedside
      // lamp to the cooler light in the middle of the tatami.
      const base=m.onBeforeCompile,key=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>key+'/blue-enamel'
      m.onBeforeCompile=function(s,renderer){
        base.call(this,s,renderer)
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float blueRim=pow(1.-nv,2.7);
          float roll=dot(R,normalize(vec3(-.68,.4,-.76)));
          float edge=exp(-pow(abs(roll-.79)*20.,2.));
          vec3 sky=mix(vec3(.67,.81,1.),vec3(.20,.37,.87),roomTime);
          outgoingLight+=sky*(.026*blueRim+.089*edge+.014)*(.36+.44*roomLamp+.37*(1.-roomTime));
          #include <opaque_fragment>`)
      }
      m.needsUpdate=true
    }
  })
  let travel=0,acT=0,spin=0,sweep=0,returnAngle=0,returnAt=1
  const enabled={planetarium:false,ac:false},unsub=[]
  function register(id,label){
    return ctx.registerHotspot(id,{label,onClick:()=>toggle(id)})
  }
  function labels(){
    for(const off of unsub)off()
    unsub.length=0
    unsub.push(register('ac',enabled.ac?'空调 · 关闭扫风':'空调 · 26°C 自动扫风'),
      register('planetarium',enabled.planetarium?'星空投影仪 · 放回床头柜':'星空投影仪 · 移到榻榻米'))
  }
  labels()
  const offStar=ctx.registerPick('planetarium',root,{onClick:()=>toggle('planetarium')})
  const offBlade=ctx.registerPick('ac',getPart('louver'),{onClick:()=>toggle('ac')})
  function set(id,on){
    if(id!=='ac'&&id!=='planetarium')return false
    const yes=Boolean(on)
    if(enabled[id]===yes)return yes
    enabled[id]=yes
    labels()
    if(id==='planetarium'){
      if(!yes){returnAngle=Math.atan2(Math.sin(spin),Math.cos(spin));returnAt=Math.max(1.e-5,travel)}
      // Keep both the vacant nightstand and the landing spot in view.
      ctx.focusView(-2.57,-.592,64)
      if(yes)ctx.notify('移到榻榻米 · 再点星空投影仪放回')
    }
    ctx.wake()
    return yes
  }
  const isRunning=id=>!!enabled[id]
  const toggle=id=>set(id,!isRunning(id))
  function update(dt,state){
    const {night,lamp}=state.lights
    const change=enabled.ac?1:-1
    acT=clamp(acT+dt*change/.88)
    if(lastFinish!==acT){
      const k=ease(acT*1.55)
      for(const [m,f] of finishes){
        m.color.lerpColors(f.warm,f.original,k)
        m.roughness=f.rough+.14*(1-k)
      }
      lastFinish=acT
    }
    if(acT===1)sweep=(sweep+dt*TAU/ac.sweepSeconds)%TAU
    if(!acT)sweep=0
    const angle=ac.openAngle+(ac.sweepRange[1]-ac.sweepRange[0])*.5*Math.sin(sweep)
    pose('louver',ease(acT)*angle)
    led.visible=acT>0
    led.material.opacity=ease(acT*2.8)
    travel=clamp(travel+dt*(enabled.planetarium?1:-1)/star.transferSeconds)
    // Reverse the same clearance-tested path, even for a second click mid-flight.
    if(travel<.2)position.lerpVectors(home,lift,ease(travel/.2))
    else if(travel<.75){
      const u=ease((travel-.2)/.55)
      position.copy(lift).multiplyScalar((1-u)*(1-u)).addScaledVector(control,2*u*(1-u)).addScaledVector(above,u*u)
    }else position.lerpVectors(above,center,ease((travel-.75)/.25))
    const glow=ease((travel-.83)/.17)
    if(enabled.planetarium&&travel===1)spin=(spin+dt*TAU/star.spinSeconds)%TAU
    if(!enabled.planetarium)spin=returnAngle*ease(travel/returnAt)
    if(pose('globe',spin))root.position.copy(position).sub(home)
    for(const [m,weight] of apertures)m.emissiveIntensity=weight*(.05+.21*night+.24*lamp+glow*2.05)
    if(dots){
      dots.material.uniforms.power.value=.018+.08*night+.10*lamp+.72*glow
      dots.material.uniforms.viewport.value=ctx.renderer.domElement.height
    }
    near.visible=travel<.2
    near.material.uniforms.fade.value=Math.exp(-Math.max(0,position.y-home.y)*32)
    far.visible=travel>.75
    far.material.uniforms.fade.value=Math.exp(-Math.max(0,position.y-center.y)*20)
    far.material.uniforms.warm.value=glow*(.039+.078*night)
    if((acT>0&&acT<1)||(travel>0&&travel<1))ctx.wake()
  }
  function dispose(){
    offStar();offBlade();for(const off of unsub)off()
    for(const o of [...panels,dots])if(o){o.removeFromParent();o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}
  }
  return {toggle,set,isRunning,update,dispose}
}



