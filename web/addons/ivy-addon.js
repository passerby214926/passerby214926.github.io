// Coordinates are metres, local to the baked saucer. _IVY stores the shoot,
// blade, and two independent bend weights on every stem, lamina and vein.
const tau=2*Math.PI
const fit={base:[.013,.016,.023],sunset:[1.21,.892,.573],night:[.058,.119,.287],
  lamp:[.187,.109,.055],crt:[.052,.113,.141],gal:[.049,.037,.029]}
const damp=(v,t,dt,k)=>t+(v-t)*Math.exp(-dt*k)
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))

// Fit an ellipse to each blade in the direction of the baked setting sun.
// The bind pose supplies broad, stable contact shadows. RGB keeps the
// indirect occlusion and the unused opaque alpha stores sun visibility.
function canopy(root){
  const {position:xyz,color:paint,_ivy:id}=root.getObjectByName('leaves').geometry.attributes
  const crowns=Array.from({length:36},()=>({
    x:0,y:0,z:0,n:0,r:0,g:0,b:0,uu:0,vv:0,uv:0
  }))
  for(let i=0;i<xyz.count;i++){
    const c=crowns[id.getY(i)]
    c.x+=xyz.getX(i);c.y+=xyz.getY(i);c.z+=xyz.getZ(i);c.n++
    c.r+=paint.getX(i);c.g+=paint.getY(i);c.b+=paint.getZ(i)
  }
  for(const c of crowns){
    c.x/=c.n;c.y/=c.n;c.z/=c.n
    c.r/=c.n;c.g/=c.n;c.b/=c.n
  }
  // Tangent frame perpendicular to (-.423, .382, -1), in metres.
  for(let i=0;i<xyz.count;i++){
    const c=crowns[id.getY(i)]
    const x=xyz.getX(i)-c.x,y=xyz.getY(i)-c.y,z=xyz.getZ(i)-c.z
    const u=.921*x-.390*z,v=.129*x+.943*y+.306*z
    c.uu+=u*u/c.n;c.vv+=v*v/c.n;c.uv+=u*v/c.n
  }
  root.traverse(node=>{
    if(!node.isMesh)return
    const {position:q,color,_ivy:index}=node.geometry.attributes
    const stem=node.name==='stems',vein=node.name==='veins'
    for(let j=0;j<q.count;j++){
      const px=q.getX(j),py=q.getY(j),pz=q.getZ(j),blade=index.getY(j)
      const basal=Math.exp(-((px*px+pz*pz)/.00205+((py-.076)/.033)**2))
      let proximity=0,shade=0
      for(let k=0;k<crowns.length;k++){
        if(k===blade&&!stem)continue
        const c=crowns[k],x=c.x-px,y=c.y-py,z=c.z-pz
        const d=x*x+y*y+z*z
        if(d<.0038)proximity+=Math.exp(-d/.00053)
        const along=-.368*x+.332*y-.869*z
        if(along<=0||along>.16)continue
        const u=.921*x-.390*z,v=.129*x+.943*y+.306*z
        const blur=.000022+along*along*.017
        const a=c.uu+blur,b=c.vv+blur
        const dist=(b*u*u-2*c.uv*u*v+a*v*v)/(a*b-c.uv*c.uv)
        if(dist<16)shade+=Math.min(1,along/.012)*Math.exp(-.39*dist)*.000134/(.000105+blur)
      }
      const contact=.36+.64*Math.exp(-.60*proximity-1.15*basal)
      const visible=.09+.91*Math.exp(-1.49*shade-.96*basal)
      // Match a vein to its own leaf before occlusion. The off-white
      // thread from the original stock material only supplies a faint tint.
      const c=crowns[blade]
      const r=vein?c.r*.97+.081*color.getX(j):color.getX(j)
      const g=vein?c.g*.97+.107*color.getY(j):color.getY(j)
      const b=vein?c.b*.98+.066*color.getZ(j):color.getZ(j)
      color.setXYZW(j,r*contact,g*contact,b*contact,visible)
    }
    color.needsUpdate=true
  })
}

function prepare(ctx,mesh,highlight){
  const g=mesh.geometry,m=mesh.material
  const {position,normal,_ivy}=g.attributes
  if(!_ivy||_ivy.count!==position.count)throw Error('常春藤缺少茎叶权重')
  position.setUsage(ctx.THREE.DynamicDrawUsage)
  normal.setUsage(ctx.THREE.DynamicDrawUsage)
  // Keep an envelope wide enough for the most vigorous impulse. Actual
  // triangle positions are deformed on the CPU, so picking follows the tips.
  g.computeBoundingBox();g.boundingBox.expandByScalar(.023)
  g.computeBoundingSphere();g.boundingSphere.radius+=.023
  const leaf=mesh.name==='leaves'
  const compile=m.onBeforeCompile,tag=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>tag+'/ivy/'+mesh.name
  m.onBeforeCompile=(s,r)=>{
    compile.call(m,s,r)
    s.uniforms.ivyHighlight=highlight
    // Separate the cool room fill from directional illumination. Only
    // directly backlit margins get a warm transmitted rim. The existing
    // roughness and micro-normal maps break up the restrained wax sheen.
    s.fragmentShader='uniform float ivyHighlight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      float ivyDay=1.-roomTime;
      float ivySky=diffuseColor.a;
      float ivyHeight=smoothstep(.057,.186,localInk.y);
      vec3 ivySun=normalize(vec3(-.423,.382,-1.));
      float ivyFacing=dot(N,ivySun);
      float ivyFront=max(0.,ivyFacing);
      float ivyBack=max(0.,-ivyFacing);
      float ivyEdge=0.;
      float ivyOcclusion=1.;
      #ifdef USE_AOMAP
        ivyOcclusion=mix(1.,occlusion,.68);
        ${leaf?'ivyEdge=max(smoothstep(.30,.49,abs(vAoMapUv.x-.5)),smoothstep(.76,.99,vAoMapUv.y));':''}
      #endif
      vec3 ivyPigment=vec3(.72*albedo.r+.103*albedo.g,.761*albedo.g,.74*albedo.b+.044*albedo.g);
      float ivyFill=.44+.16*ivyHeight+.14*N.y;
      float ivyBeam=ivySky*(.12+.65*ivyFront+.09*ivyHeight);
      vec3 ivyLight=max(ambient-sunlight,vec3(0.))*(.72+.26*bounce)
        +sunlight*mix(ivyFill+ivyBeam,.83+.21*N.y+.20*ivySky,roomTime);
      float ivySoft=ivySky*(.46+.54*ivyHeight)*ivyDay;
      float ivyTransmit=(.73*ivyBack+.31*ivyEdge+.16*fres)*ivySoft;
      ivyLight+=vec3(1.48,1.08,.39)*ivyTransmit*${leaf?'1.':mesh.name==='veins'?'.78':'.24'};
      outgoingLight=ivyPigment*ivyLight*ivyOcclusion;
      float ivyWax=pow(max(0.,dot(R,normalize(vec3(-.22,.715,-.66)))),mix(46.,14.,roughnessFactor));
      vec3 ivyGloss=min(reflectedLight.indirectSpecular,vec3(.24))*.16
        +hue*(.048*ivyWax+.009*fres)*(.21+.79*ivySoft);
      // Cool skylight catches just the exposed curls on moonlit leaves.
      ivyGloss+=roomTime*ivySky*(.28+.72*ivyHeight)*(.33*ivyEdge+.45*ivyWax+.38*fres)*vec3(.010,.023,.037);
      outgoingLight+=ivyGloss*${leaf?'1.':'.36'}+ivySoft*ivyEdge*vec3(.022,.012,.002);
      outgoingLight*=1.+.145*ivyHighlight;
      #include <opaque_fragment>
    `)
  }
  return {position,normal,weights:_ivy.array,p:position.array.slice(),n:normal.array.slice()}
}

export function install(room){
  let ctx,root,field,disposed=false,quiet=false,hover=false
  let phase=0,seconds=0,strength=0,drift=0,stream=0,impulse=0,touches=0
  let peakMm=0,tipMm=0,vineMm=0,rootMm=0
  const pieces=[],pulses=[],highlight={value:0}
  const shoots=new Float32Array(15*4),blades=new Float32Array(36*4)
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  function touch(){
    if(disposed||room.inspectAPI?.active||room.fxAPI?.modal)return false
    touches++
    if(pulses.length===8)pulses.shift()
    pulses.push(seconds)
    if(touches===1)ctx.notify('叶尖轻轻晃了晃。')
    room.sfxAPI?.play('ivy',.71+.09*Math.random(),.26)
    ctx.wake()
    return true
  }
  function forces(dt){
    const w=field
    // The pot sits beside the right sash. The left sash still contributes
    // a cross-breeze; AC and the fan drive air in the opposite direction.
    const air=w.gust*((w.throughFabric??w.open)*.52+w.sides[1]*.48)
    const devices=.61*w.cool+.49*w.fan
    const energy=clamp(.49*w.strength+.51*(air+devices),0,1.32)
    strength=damp(strength,reduced?.matches?0:energy,dt,3.1)
    drift=damp(drift,w.drift+.24*w.cool,dt,3.2)
    stream=damp(stream,clamp(air-devices,-1,1),dt,3.2)
    phase+=dt*(1.5+.85*strength+.56*w.fan+.32*w.cool)
    seconds+=dt
    while(pulses.length&&seconds-pulses[0]>1.56)pulses.shift()
    let flick=0
    for(const start of pulses){
      const t=seconds-start
      flick+=Math.sin(t*13.5)*Math.exp(-2.88*t)*clamp((1.56-t)/.29,0,1)
    }
    impulse=Math.tanh(1.37*flick)*(reduced?.matches ? .16 : 1)
    for(let i=0;i<15;i++){
      const k=i*4,trail=i>=12
      const scale=trail?1.21:.79+.13*Math.sin(i*1.67)
      const p=phase*(.91+.035*(i%6))+tau*i*.618
      const bend=Math.sin(p)+.4*Math.sin(phase*1.83+i*.81)
      const bob=Math.cos(.93*p+.6)
      const sway=.0058*strength*scale
      shoots[k]=sway*(.76*bend+.44*drift)+.0098*impulse*scale
      shoots[k+1]=sway*.17*bob-.0018*impulse*scale
      shoots[k+2]=sway*(.47*bob+.62*stream)+.0034*impulse*scale
      shoots[k+3]=sway*10*bend+.091*impulse
    }
    for(let i=0;i<36;i++){
      const k=i*4,trail=i>=27
      const t=phase*(1.91+.053*(i%8))+i*2.357
      const flick=Math.sin(t)+.35*Math.sin(.391*t+.8*i)
      const beat=Math.cos(t*1.34)
      const mag=trail?.00345:.00268
      blades[k]=mag*strength*flick+.0048*impulse
      blades[k+1]=mag*(strength*beat*.54-.7*impulse)
      blades[k+2]=mag*(strength*.64*beat+.91*impulse)
      blades[k+3]=.104*strength*flick+.147*impulse
    }
  }
  function deform(){
    let tip=0,vine=0,anchor=0
    for(const {position,normal,p,n,weights} of pieces){
      const coords=position.array,norms=normal.array
      for(let i=0,j=0;i<coords.length;i+=3,j+=4){
        const branch=weights[j]*4,leaf=weights[j+1]*4
        const bend=weights[j+2]/255,flutter=weights[j+3]/255
        // Lip of the planter and the three low tips are close to the
        // wooden sill. Bound the travel at those contact surfaces.
        const dx=clamp(shoots[branch]*bend+blades[leaf]*flutter,-.016,.016)
        const dy=Math.max(.0027-p[i+1],shoots[branch+1]*bend+blades[leaf+1]*flutter)
        const dz=clamp(shoots[branch+2]*bend+blades[leaf+2]*flutter,-.012,.012)
        coords[i]=p[i]+dx;coords[i+1]=p[i+1]+dy;coords[i+2]=p[i+2]+dz
        const angle=shoots[branch+3]*bend+blades[leaf+3]*flutter
        norms[i]=n[i]-angle*n[i+1]
        norms[i+1]=n[i+1]+angle*(n[i]-.41*n[i+2])
        norms[i+2]=n[i+2]+.41*angle*n[i+1]
        const r=dx*dx+dy*dy+dz*dz
        if(bend===0&&flutter===0)anchor=Math.max(anchor,r)
        if(branch>=48)vine=Math.max(vine,r)
        else if(flutter>.82)tip=Math.max(tip,r)
      }
      position.needsUpdate=true;normal.needsUpdate=true
    }
    rootMm=1000*Math.sqrt(anchor)
    tipMm=1000*Math.sqrt(tip)
    vineMm=1000*Math.sqrt(vine)
    peakMm=Math.max(tipMm,vineMm)
  }
  function update(dt){
    if(!(dt>0)||disposed)return
    dt=Math.min(dt,.04)
    highlight.value=damp(highlight.value,+hover,dt,9)
    forces(dt)
    const still=strength<.0005&&!pulses.length
    if(still&&quiet)return
    if(still){shoots.fill(0);blades.fill(0)}
    deform()
    quiet=still
  }
  async function init(c){
    ctx=c
    const data=ctx.meta.ivy
    const [model,parts]=await Promise.all([ctx.loadModel(data.model||'models/parts/ivy_foliage.glb'),ctx.partsReady])
    if(disposed){ctx.disposeModel(model);return}
    root=model
    root.name='Windowsill ivy'
    root.position.fromArray(data.base)
    root.userData.groupId='ivy'
    field=parts.windField
    canopy(root)
    ctx.applyRoomLighting(root,fit)
    root.traverse(mesh=>{if(mesh.isMesh)pieces.push(prepare(ctx,mesh,highlight))})
    ctx.scene.add(root)
    const label='窗边常春藤 · 轻拨叶尖'
    ctx.registerHotspot('plant',{label,onClick:touch,onHover:on=>{hover=on}})
    ctx.registerPick('plant',root,{label,onClick:touch})
    room.ivyAPI={root,touch,get status(){
      const {open,gust,fan,cool}=field
      return {open,gust,fan,cool,drift,strength,impulse,touches,pulses:pulses.length,peakMm,tipMm,vineMm,rootMm,
        phase,branches:15,leaves:36,vines:3,veins:180,hover}
    }}
    ctx.wake()
  }
  function dispose(){
    disposed=true
    if(root)ctx.disposeModel(root)
    pieces.length=pulses.length=0
    delete room.ivyAPI
  }
  room.registerAddon('ivy',{init,update,dispose})
}
