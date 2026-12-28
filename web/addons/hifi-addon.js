// In-room inspection for the two instruments in desk01 and the
// cabinet receiver.  Physical units are metres, +Y up, +Z instrument front.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
const dialIds=['vuLeft','vuRight'],gearIds=['xa02','hd490pro']
const drawer='desk01'
const smooth=v=>clamp(v)**2*(3-2*clamp(v))

// The meter scale and its white frosted lamp diffuser share one texture.
// Dark ink is attenuated rather than added to, so every tick stays legible.
function scaleFilm(T){
  const canvas=document.createElement('canvas')
  canvas.width=864;canvas.height=464
  const p=canvas.getContext('2d')
  p.fillStyle='#fff';p.fillRect(0,0,864,464)
  p.translate(432,456)
  const point=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r]
  const red='#af3122',ink='#34201b'
  function arc(start,stop,r,w,color){
    p.beginPath();p.strokeStyle=color;p.lineWidth=w
    p.arc(0,0,r,start-Math.PI/2,stop-Math.PI/2);p.stroke()
  }
  arc(-.84,.84,359,4,ink);arc(.312,.84,368,9,red)
  for(let i=0;i<=40;i++){
    const a=-.84+i*.042
    p.strokeStyle=i>=28?red:ink;p.lineWidth=i%4===0?6:2
    p.beginPath();p.moveTo(...point(a,358));p.lineTo(...point(a,i%4===0?307:335));p.stroke()
  }
  p.textAlign='center';p.textBaseline='middle'
  for(const [a,n] of [[-.84,'20'],[-.672,'10'],[-.504,'7'],[-.336,'5'],[-.168,'3'],[0,'2'],[.168,'1'],[.336,'0'],[.504,'1'],[.672,'2'],[.84,'3']]){
    p.font='bold 39px Georgia';p.fillStyle=a>.31?red:ink;p.fillText(n,...point(a,399))
  }
  p.fillStyle=ink;p.font='bold 57px Georgia';p.fillText('V U',0,-169)
  p.font='28px Georgia';p.fillText('−',-315,-149);p.fillStyle=red;p.fillText('+',315,-149)
  p.font='bold 25px Georgia';p.fillText('100%',...point(.336,271))
  const tex=new T.CanvasTexture(canvas)
  tex.anisotropy=4
  return tex
}
function meters(ctx,room){
  const T=ctx.THREE,parts=room.partAPI
  const face=scaleFilm(T),glow={value:0}
  const hardware=new T.Group();hardware.name='Natsukage receiver / filament lamps'
  const lights=ctx.lightUniforms
  const mesh=(w,h,x,y,z,shader,alpha=false)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
      uniforms:{emission:glow,marks:{value:face},night:lights.night,lamp:lights.lamp,gal:lights.gal},
      toneMapped:false,transparent:alpha,depthWrite:!alpha,depthTest:true,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float emission,night,lamp,gal;uniform sampler2D marks;\n'+shader
    }))
    m.position.set(x,y,z);m.rotation.y=-Math.PI/2
    m.raycast=()=>{}
    hardware.add(m);return m
  }
  const film=`
    void main(){
      vec2 a=abs(2.*v-1.);
      float shade=max(a.x,a.y);
      float edge=1.-smoothstep(.86,1.,shade);
      vec3 ink=texture2D(marks,v).rgb;
      float k=1.-.25*shade*shade-.18*pow(a.y,8.);
      float hot=.5*exp(-6.*v.x)+.5*exp(-6.*(1.-v.x));
      vec3 dim=mix(vec3(.83,.67,.50),vec3(.125,.131,.165),night)+vec3(.12,.074,.045)*lamp+vec3(.29,.223,.16)*gal;
      vec3 lit=vec3(1.18,.745,.349)+vec3(.64,.34,.074)*hot+vec3(.04,.083,.06)*v.y;
      vec3 col=ink*mix(dim*k,lit*mix(.802,1.,k),emission);
      col+=vec3(1.,.86,.70)*(.045+.02*emission)*exp(-79.*pow(abs(v.x+.29*v.y-.78),2.));
      col*=.76+.24*edge;
      gl_FragColor=vec4(col,1.);
    }`
  const halo=`
    void main(){
      vec2 t=abs(v-.5);
      float fall=exp(-6.2*dot(t,t))*(1.-smoothstep(.21,.50,max(t.x,t.y)));
      gl_FragColor=vec4(1.,.56,.17,emission*fall*.19);
    }`
  const led=`
    void main(){
      float r=length(v-.5);
      float edge=1.-smoothstep(.151,.169,r);
      vec3 shell=mix(vec3(.24,.19,.15),vec3(.73,.59,.41),smoothstep(.12,.14,r));
      vec3 lens=mix(vec3(.28,.102,.036),vec3(1.,.64,.185),emission)+vec3(.83,.73,.34)*emission*exp(-240.*r*r);
      float shine=exp(-1800.*dot(v-vec2(.466,.544),v-vec2(.466,.544)));
      vec3 c=mix(shell,lens,1.-smoothstep(.100,.117,r))+vec3(.48)*shine;
      gl_FragColor=vec4(mix(vec3(1.,.52,.08),c,edge),edge+emission*(1.-edge)*exp(-26.*r*r));
    }`
  const origin=new T.Vector3().fromArray(ctx.meta.origin)
  const baseX=ctx.meta.animatedParts.amp.pieces.vuLeft.panel[0][0]
  // The static Z pass records the *outer* crystal at x=1.106 m, closer than
  // the exported needles. Compress the entire optical stack along the eye ray,
  // preserving the angular size and engraved pivot, without editing the GLB.
  const ratio=(baseX-.011-origin.x)/(baseX-origin.x)
  const needles=dialIds.map(id=>{
    const n=parts.getPart(id),part=n.userData.part
    const [a,b,c]=part.panel,at=new T.Vector3(...a).lerp(new T.Vector3(...c),.5)
    at.sub(origin).multiplyScalar(ratio).add(origin)
    const w=(b[2]-a[2])*ratio,h=(a[1]-c[1])*ratio
    mesh(w,h,at.x,at.y,at.z,film).name=id+' · ink'
    mesh(w*1.42,h*1.7,at.x-.0011,at.y,at.z,halo,true).name=id+' · reflected light'
    const initial=n.position.clone(),scale=n.scale.clone()
    n.position.sub(origin).multiplyScalar(ratio).add(origin)
    n.scale.multiplyScalar(ratio)
    return {n,initial,scale,rest:part.restAngle}
  })
  const [x,,z]=ctx.meta.quads.amp[0]
  mesh(.032,.032,x-.006,.485,z+.251,led,true).name='Receiver · pilot jewel'
  ctx.scene.add(hardware)
  let power=false,age=10,total=0,peak=0,gentle=false
  const setPower=(value,options={})=>{
    if(power===!!value)return power
    gentle=!!options.gentle
    power=!!value;age=0;peak=0;total++
    if(!gentle)room.sfxAPI?.play('ampPower',.79,.44)
    ctx.wake()
    return power
  }
  const toggle=()=>setPower(!power)
  ctx.registerHotspot('amp',{label:'银色功放 · 表灯开关',onClick:toggle})
  return {
    toggle,setPower,get power(){return power},get brightness(){return glow.value},
    get status(){return {on:power,brightness:glow.value,peak,count:total,angles:needles.map(({n,rest})=>rest+2*Math.atan2(-n.quaternion.x,n.quaternion.w))}},
    update(dt){
      age+=dt
      glow.value+=(Number(power)-glow.value)*(1-Math.exp(-(gentle?1.95:power?12:8)*dt))
      if(Math.abs(glow.value-Number(power))<.0003)glow.value=Number(power)
      // Each frame parts-addon has already resolved RMS + meter ballistics.
      // The short charge impulse yields directly to that stream. No extra FFT.
      const kick=power&&!gentle&&age<.73?smooth(age/.089)*Math.exp(-5.8*Math.max(0,age-.089))*Math.cos(11.75*Math.max(0,age-.089)):0
      peak=Math.max(peak,kick)
      for(const {n,rest} of needles){
        const angle=ctx.player.state.paused?.654:rest+2*Math.atan2(-n.quaternion.x,n.quaternion.w)
        const aim=clamp(angle+kick*(-.71-angle),-.765,.73)
        n.quaternion.setFromAxisAngle(n.axis,aim-rest)
      }
    },
    dispose(){
      for(const {n,initial,scale} of needles){n.position.copy(initial);n.scale.copy(scale)}
      hardware.removeFromParent();hardware.children.forEach(m=>{m.geometry.dispose();m.material.dispose()});face.dispose()
    }
  }
}

// OLED and the three-dimensional hardware use the same flight transform.
// No overlay in screen space and no polling texture uploads on idle frames.
function display(ctx,root){
  const T=ctx.THREE,screen=root.getObjectByName('XA02_OLED')
  if(!screen)throw Error('XA02_OLED not found')
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=384
  const g=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.flipY=false;map.anisotropy=4
  const panels=[]
  screen.traverse(o=>{if(o.isMesh)panels.push([o,o.material])})
  const glass=new T.MeshBasicMaterial({map,toneMapped:false})
  glass.customProgramCacheKey=()=>'xa02-coated-oled'
  glass.onBeforeCompile=s=>{
    s.uniforms.xaNight=ctx.lightUniforms.night
    s.vertexShader='varying vec3 xaV,xaN;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      xaV=-mvPosition.xyz;xaN=normalMatrix*normal;
    `)
    s.fragmentShader='varying vec3 xaV,xaN;uniform float xaNight;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 view=normalize(xaV),N=normalize(xaN);
      float f=pow(1.-clamp(dot(view,N),0.,1.),4.);
      vec3 R=reflect(-view,N);
      float glint=exp(-164.*pow(abs(R.x+.31*R.y+.44),2.));
      vec2 d=.5-abs(vMapUv-.5);
      float edge=1.-smoothstep(.001,.018,min(d.x,d.y));
      outgoingLight+=mix(vec3(.95,.875,.777),vec3(.42,.657,1.),xaNight)*(.003+.022*glint+.025*edge+.085*f);
      #include <opaque_fragment>
    `)
  }
  panels.forEach(([o])=>{o.material=glass})
  let stamp='',power=true
  function paint(){
    const state=ctx.player.state,volume=state.muted?0:state.volume
    const fraction=Math.round(42*volume)
    const db=volume?Math.round(500*(1-volume))/10:null
    const key=[power,fraction,db].join('/')
    if(key===stamp)return
    stamp=key
    g.fillStyle='#070e14';g.fillRect(0,0,768,384)
    if(power){
      const wash=g.createLinearGradient(0,0,0,384)
      wash.addColorStop(0,'#132b3d');wash.addColorStop(1,'#08111b')
      g.fillStyle=wash;g.fillRect(0,0,768,384)
      g.fillStyle='#a3e9ff';g.font='bold 50px Consolas,monospace';g.textAlign='left'
      g.fillText('USB',27,69);g.fillText('PCM 384kHz',414,69)
      g.fillStyle='#618c9f';g.fillRect(25,91,718,3)
      g.fillStyle='#e8fcff';g.font='bold 127px Consolas,monospace';g.textAlign='right'
      g.fillText(db==null?'MUTE':'−'+db.toFixed(1),592,212)
      g.font='bold 65px Consolas,monospace';g.fillText('dB',735,212)
      for(let i=0;i<42;i++){
        g.fillStyle=i<fraction?'#bcf4ff':'#324453'
        g.fillRect(27+17*i,250,13,39)
      }
      g.textAlign='left';g.fillStyle='#a0ddf2';g.font='bold 47px Consolas,monospace'
      g.fillText('BAL 4.4mm',27,355);g.textAlign='right';g.fillText('GAIN L',735,355)
    }else{
      g.fillStyle='#324656';g.font='45px Consolas,monospace';g.textAlign='center'
      g.fillText('STANDBY',384,212)
    }
    map.needsUpdate=true
  }
  paint()
  return {
    get power(){return power},paint,
    toggle(){power=!power;paint();ctx.wake();return power},
    dispose(){panels.forEach(([o,m])=>{o.material=m});map.dispose();glass.dispose()}
  }
}

// The six room layers supply incident light. Sample broad window and lamp
// reflections against the interpolated micro-normal in eye space, including
// during rotation. Every material below shares the same shader programme.
function finishing(ctx,root,progress){
  const seen=new Set()
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return
    for(const m of [].concat(o.material)){
      if(!m?.isMeshStandardMaterial||seen.has(m))continue
      seen.add(m)
      const apply=m.onBeforeCompile,program=m.customProgramCacheKey()
      const finish=/Graphite|Machined front/.test(m.name)?1:/Burgundy/.test(m.name)?2:
        /Gold|Stainless|Edge burnish/.test(m.name)?3:/Inset|Air space|EPDM|OLED smoke/.test(m.name)?4:
        /velour|Acoustic felt/.test(m.name)?5:/Perforated/.test(m.name)?6:
        /Anthracite|Magnesium|Gunmetal|Buffer|Obsidian/.test(m.name)?7:0
      m.customProgramCacheKey=()=>program+'/hand-hifi15'
      m.onBeforeCompile=function(s,renderer){
        apply.call(m,s,renderer)
        s.uniforms.audioHand=progress;s.uniforms.finishKind={value:finish}
        s.fragmentShader='uniform float audioHand;uniform int finishKind;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 viewN=normalize(normal);
          vec3 beam=normalize(vec3(-.42,.79,.58));
          float studioFill=.37+.55*max(dot(viewN,beam),0.)+.20*max(0.,viewN.z);
          vec3 metalRay=reflect(-normalize(vViewPosition),viewN);
          float railCoord=metalRay.x+.31*metalRay.y;
          float w=.018+.175*roughnessFactor;
          float mullion=exp(-pow(abs(railCoord+.67)/w,2.))+.82*exp(-pow(abs(railCoord-.51)/w,2.));
          float fade=.46+.54*smoothstep(-.5,.72,metalRay.y);
          float broad=pow(1.-nv,3.);
          float strip=exp(-13.*pow(abs(metalRay.y-.41),2.));
          vec3 bed=mix(vec3(1.,.951,.882),vec3(.65,.782,.961),roomTime)+roomLamp*vec3(.095,.046,.011);
          vec3 warm=mix(vec3(1.,.802,.60),vec3(.47,.70,1.),roomTime);
          vec3 wob=warm*(.24+1.22*mullion)*fade+bed*(.43*strip+.16*studioFill);
          vec3 p=localInk*1000.;
          float grain=fract(sin(dot(floor((p.xy+p.zz*.74)*4.1),vec2(25.38,72.17)))*3219.);
          vec3 body=albedo;
          vec3 shelf=outgoingLight;
          vec3 fill=albedo*studioFill*bed;
          if(finishKind==1){
            // Recessed slot throats are dark even when facing the window.
            float vent=abs(mod(p.z+7.2,7.2)-3.6);
            float above=smoothstep(45.5,46.4,p.y)*smoothstep(70.,74.,abs(p.x))*(1.-smoothstep(92.,96.,abs(p.x)));
            float along=smoothstep(98.4,99.4,abs(p.x))*(1.-smoothstep(10.,14.,abs(p.y-26.)));
            float seat=(1.-smoothstep(1.,2.6,vent))*(1.-smoothstep(54.,59.,abs(p.z)));
            vec2 panel=p.xy-vec2(73.,25.5);
            float encoder=(1.-smoothstep(14.,18.2,length(panel)))*smoothstep(72.2,72.8,p.z);
            float ao=(1.-.57*encoder)*(1.-.7*seat*max(above,along));
            float chamfer=(1.-smoothstep(.16,.73,max(abs(viewN.y),abs(viewN.x))))*.11;
            fill=(body*(.22*studioFill+.76*wob)+bed*(.003+broad*.043+chamfer*.024))*ao;
            fill+=bed*(.004+.042*pow(max(0.,dot(viewN,normalize(vec3(-.44,.71,.49)))),38.));
            fill*=.88+.24*grain;
            shelf=min(shelf,body*.73+vec3(.004))*ao;
          }else if(finishKind==2){
            vec2 key=p.xy-vec2(73.,25.5);
            float radius=length(key);
            float fine=cos(radius*22.)*(1.-smoothstep(.026,.15,fwidth(radius)));
            float lathe=.84+.16*cos(2.*atan(key.x+.00001,key.y)-.85+metalRay.x*3.)+.072*fine;
            vec3 red=albedo*vec3(.66,.44,.76);
            fill=(red*(.46+1.8*wob)*lathe+bed*(.002+.031*mullion+.023*broad))*(.52+.48*smoothstep(74.,79.,p.z));
            shelf=min(shelf,red*.88+vec3(.002));
            fill+=bed*.12*exp(-120.*pow(abs(radius-12.84),2.));
          }else if(finishKind==3){
            float roll=pow(max(0.,dot(metalRay,normalize(vec3(.67,.53,.41)))),39.);
            float aa=atan(p.y-25.5,p.x-(p.z>0.?((p.x<-72.)?-83.:-61.):(p.x<-60.?-69.:p.x<-34.?-51.:-19.))+.0001);
            float machined=pow(.5+.5*cos(2.*aa+metalRay.x*1.43),3.);
            fill=albedo*(.19*studioFill+.91*wob+2.1*roll+1.42*machined)+.16*broad*bed;
          }else if(finishKind==4){
            fill=albedo*(studioFill*.67+.042*wob)+.002*broad;
            shelf*=.51;
          }else if(finishKind==5){
            // Yarn scattering and a small, neutral grazing reflection.
            float nap=pow(1.-nv,1.9);
            fill=(body*studioFill*.80+nap*.046+.0035*grain)*bed*(.61+.58*grain);
            shelf*=.82;
          }else if(finishKind==6){
            float rim=pow(1.-nv,2.);
            fill=body*(.31*studioFill+.56*wob)+.011*rim*bed;
            shelf=min(shelf,body*1.48+.012);
          }else if(finishKind==7){
            fill=body*(.56*studioFill+.41*wob)+bed*(broad*.023+grain*.001);
            shelf=min(shelf,body*1.53+.01);
          }else{
            fill=body*(studioFill+.46*wob*metalnessFactor)+.017*bed*broad;
          }
          outgoingLight=mix(.61*shelf+.35*fill,.15*shelf+fill,audioHand);
          #include <opaque_fragment>
        `)
      }
      m.needsUpdate=true
    }
  })
}

// A fitted 1.8 mm wool liner stays on the physical floor. The raised faces,
// shafts, cable and pads all use the liner's upper surface as their datum.
function lining(ctx,state){
  const T=ctx.THREE
  const material=new T.MeshStandardMaterial({color:0x73604e,metalness:0,roughness:.94})
  const pad=new T.Mesh(new T.BoxGeometry(.424,.0018,.457),material)
  pad.name='desk01 / fitted wool'
  pad.position.y=.0009
  pad.raycast=()=>{}
  const info=ctx.meta.drawers.find(d=>d.id===drawer)
  ctx.applyRoomLighting(pad,info.lighting,state.model)
  const compile=material.onBeforeCompile,cache=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>cache+'/desk01-felt'
  material.onBeforeCompile=function(s,r){
    compile.call(material,s,r)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=localInk.xz*1000.;
      float grain=fract(sin(dot(floor(p*3.3),vec2(39.34,79.2)))*4272.);
      float grain2=fract(sin(dot(floor(p*vec2(.9,1.82)),vec2(62.74,51.2)))*1919.);
      vec2 b=abs(p)-vec2(198.,214.5);
      float d=length(max(b,0.))+min(max(b.x,b.y),0.);
      float hem=(1.-smoothstep(.4,1.2,abs(d-6.)))*smoothstep(.18,.35,fract((p.x+p.y)*.18));
      float edge=1.-smoothstep(-13.,13.,d);
      outgoingLight*=.46+.36*edge+.17*grain+.13*grain2+.48*hem;
      #include <opaque_fragment>
    `)
  }
  state.mount.add(pad)
  return {dispose(){pad.removeFromParent();material.dispose();pad.geometry.dispose()}}
}
function isControl(node,root){
  while(node&&node!==root){
    if(/^XA02_(OLED|Volume)/i.test(node.name))return true
    node=node.parent
  }
  return false
}

// The two angled cup assemblies share a single GLB node with the headband.
// Resolve a real mesh hit in the cup's own local axes, even after a full flip.
function onCup(hit,root){
  const p=root.worldToLocal(hit.point.clone())
  const x=Math.abs(p.x)-.0534,y=p.y-.05008,z=p.z-.05241
  const y1=Math.cos(.735)*y+Math.sin(.735)*z
  const along=Math.cos(.735)*z-Math.sin(.735)*y
  const across=Math.cos(.576)*x-Math.sin(.576)*y1
  return (along/.055)**2+(across/.043)**2<1
}

export function install(room){
  const instruments=new Map()
  let ctx,receiver,hand,oled,pad,queued=null,disposed=false,initialized=false
  let headphones=false
  function caption(){
    if(hand?.activeId==='hd490pro')hand.setTitle(headphones?'HD 490 PRO · 开放式监听直推中':'HD 490 PRO',
      headphones?'':'轻点耳罩或按空格佩戴')
  }
  function setHeadphones(value){
    if(headphones===!!value)return headphones
    headphones=!!value
    room.sfxAPI?.play('earpads',headphones?.73:.52,0)
    ctx.player.effects?.spatial.monitor(headphones)
    caption();ctx.wake()
    return headphones
  }
  function switchOLED(){
    if(!oled)return false
    room.sfxAPI?.play('relay',.71,.07)
    return oled.toggle()
  }
  function open(id){
    if(!gearIds.includes(id)||!room.drawerAPI||hand.active||room.interaction.blocked)return false
    const api=room.drawerAPI
    if(!api.getState(drawer).open&&!api.open(drawer))return false
    queued=id;ctx.wake()
    return true
  }
  function link(item){
    const amp=item.id==='xa02',root=item.object.children[0],contact=item.object.children[1]
    const lift={value:0}
    contact.position.y=.00020
    if(amp)oled=display(ctx,root)
    finishing(ctx,root,lift)
    const cable=root.getObjectByName('HD490_Lead')
    // Cable and its plug stay wound on the same floor when the headset lifts.
    if(cable){item.object.updateWorldMatrix(true,true);item.object.attach(cable)}
    const remove=hand.register(item.id,{
      label:item.title,subheading:amp?'轻点旋钮或屏幕 · 电源':'PRODUCING　/　VELOUR',
      root,pick:false,exit:[0,.17,.048],size:amp?.177:.217,
      pickupMs:495,returnMs:390,clearAt:.28,
      fitRatio:amp?1.20:1,fitHeight:amp?.734:.76,tilt:amp?[.18,-.31]:[1.18,-.27],
      onOpen(){if(!amp)caption()},
      onTap:hit=>{
        if(!amp&&onCup(hit,root)){setHeadphones(!headphones);return true}
        if(!amp||!isControl(hit.object,root))return false
        switchOLED();return true
      },
      onKey:(key,event)=>{
        if(!amp&&key===' '){
          if(!event?.repeat&&hand.phase==='held')setHeadphones(!headphones)
          return true
        }
        if(!amp||key!=='Enter')return false
        switchOLED();return true
      },
      onProgress:t=>{lift.value=t;contact.visible=t<.15},
      onStep:k=>hand.cycle(gearIds[amp?1:0])
    })
    instruments.set(item.id,{root,anchor:item.object,remove})
  }
  function sync(state){
    for(const [id,a] of instruments){
      if(!state.items.some(item=>item.object===a.anchor)){
        if(id==='xa02'){oled?.dispose();oled=null}
        a.remove();instruments.delete(id)
      }
    }
    for(const item of state.items){
      if(item.inspect&&gearIds.includes(item.id)&&!instruments.has(item.id))link(item)
    }
  }
  async function init(context){
    ctx=context
    await ctx.partsReady;hand=await ctx.inspectReady
    if(disposed)return
    receiver=meters(ctx,room)
    room.hifiAPI={
      get power(){return receiver.power},
      get brightness(){return receiver.brightness},
      get headphones(){return headphones},
      setAmp:receiver.setPower,toggleAmp:receiver.toggle,setHeadphones,
      get status(){return {...receiver.status,oled:oled?.power??false,queued,headphones}},
      open,toggleOLED:switchOLED
    }
    initialized=true
  }
  function update(dt){
    receiver.update(dt)
    const state=room.drawerAPI?.getState(drawer)
    if(!state)return
    if(!pad&&state.items.some(v=>gearIds.includes(v.id)))pad=lining(ctx,state)
    if(!instruments.size||state.items.length!==instruments.size||state.items.some(i=>instruments.get(i.id)?.anchor!==i.object))sync(state)
    if(state.open)oled?.paint()
    if(queued&&(!state.open||!state.loading&&!instruments.has(queued)))queued=null
    if(queued&&instruments.has(queued)&&state.progress>.996&&!hand.active&&!room.interaction.blocked){
      const id=queued;queued=null
      hand.open(id)
    }
  }
  function dispose(){
    disposed=true;queued=null
    if(!initialized)return
    ctx.player.effects?.spatial.monitor(false)
    for(const a of instruments.values())a.remove()
    instruments.clear();oled?.dispose();pad?.dispose();receiver.dispose()
    delete room.hifiAPI
  }
  return room.registerAddon('hifi',{init,update,dispose})
}
