import {fetchWithRetry} from '../network.js'
// One sheet for both the illustration and the dates. The wire is part
// of the existing panorama. Measurements are in metres below that wire.
const names=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER']
const year=2002,width=1536,height=2000,rail=.0145
const grid={x:768-3.5*197.5,y:1204,dx:197.5,h:746}
const caption='挂历 · 向上翻一页'
const following=n=>n%12+1
const assets=new URL('../',import.meta.url)

function dates(month){
  const first=new Date(Date.UTC(year,month-1,1)).getUTCDay()
  const days=new Date(Date.UTC(year,month,0)).getUTCDate()
  const rows=Math.ceil((first+days)/7)
  const dy=grid.h/rows
  function position(day){
    const i=first+day-1,col=i%7
    return {x:grid.x+grid.dx*(col+.5),y:grid.y+dy*(Math.floor(i/7)+.5),col}
  }
  return {days,rows,dy,position}
}

function stock(){
  const paper=document.createElement('canvas')
  paper.width=width;paper.height=height
  const g=paper.getContext('2d')
  g.fillStyle='#fbf5e9';g.fillRect(0,0,width,height)
  let seed=823
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<36000;i++){
    g.fillStyle=i%2?'#7e542315':'#fffdf64a'
    g.fillRect(rng()*width,911+rng()*1090,rng()*7+1,rng()*1.3+.65)
  }
  const shadow=g.createLinearGradient(0,0,0,52)
  shadow.addColorStop(0,'#4d2c1b73');shadow.addColorStop(1,'#b9934400')
  g.fillStyle=shadow;g.fillRect(0,0,width,52)
  g.strokeStyle='#b7a389';g.lineWidth=2;g.strokeRect(23,47,1490,856)
  return paper
}

// Keep the source images intact. Select a text-free safe frame, then
// fit it to the print aperture without stretching portraits or faces.
function illustrate(g,image,{frame=[0,0,1,1],focus=.5}){
  const [x,y,w,h]=frame,iw=image.naturalWidth,ih=image.naturalHeight
  const scale=Math.min(iw*w/1488,ih*h/854)
  const sw=1488*scale,sh=854*scale
  g.imageSmoothingQuality='high'
  g.drawImage(image,x*iw+(iw*w-sw)*.5,y*ih+(ih*h-sh)*focus,sw,sh,24,48,1488,854)
}

function printPage(canvas,paper,image,row){
  const g=canvas.getContext('2d'),month=row.month
  const ink='#3e352e',red='#ae372b',blue='#3b566a'
  const {days,rows,dy,position}=dates(month)
  g.save()
  g.drawImage(paper,0,0)
  illustrate(g,image,row)
  g.fillStyle=red;g.font='bold 160px Georgia';g.fillText(String(month).padStart(2,'0'),74,1094)
  g.fillStyle=ink;g.font='500 76px Georgia';g.letterSpacing='16px'
  g.fillText(names[month-1],344,1073)
  g.font='52px Georgia';g.letterSpacing='12px';g.fillText(String(year),1236,1067)
  g.letterSpacing='0px'
  const {dx,h,x,y}=grid
  g.strokeStyle='#baa789';g.lineWidth=2.4;g.beginPath()
  for(let i=0;i<=7;i++){g.moveTo(x+i*dx,y);g.lineTo(x+i*dx,y+h)}
  for(let i=0;i<=rows;i++){g.moveTo(x,y+dy*i);g.lineTo(x+dx*7,y+dy*i)}
  g.moveTo(x,1124);g.lineTo(x+dx*7,1124);g.stroke()
  g.textAlign='center';g.font='bold 42px Georgia'
  const color=i=>i===0?red:i===6?blue:ink
  for(const [i,d] of ['SUN','MON','TUE','WED','THU','FRI','SAT'].entries()){
    g.fillStyle=color(i);g.fillText(d,x+(i+.5)*dx,1180)
  }
  const font=rows===6?84:93
  g.font=font+'px Georgia'
  for(let i=1;i<=days;i++){
    const {x,y,col}=position(i)
    g.fillStyle=color(col);g.fillText(i,x,y+font*.33)
    if(month===8&&i===23){
      g.strokeStyle='#c72f1c';g.lineCap='round';g.lineWidth=10;g.beginPath()
      for(let j=0;j<116;j++){
        const a=.24+j*.059
        g.lineTo(x+86*Math.cos(a)+2*Math.sin(a*4),y+61*Math.sin(a)-12*Math.cos(a)+3*Math.sin(a*3))
      }
      g.stroke()
    }
  }
  g.restore()
}

// Integrate the tangent of an inextensible strip along its length. The
// free edge leads the bound edge. As it comes over the wire the paper
// feeds behind the pad. All columns share the same axis and phase.
const vertex=`
  uniform float turn,hinge,bend,breeze,clock,leaf,h;
  varying vec2 st;
  varying vec3 paperPos;
  varying float behind,shade;
  void main(){
    st=uv;
    float v=1.-uv.y, s=v*h;
    float hem=v*v*v*(.0012+breeze*(.68+.32*sin(uv.x*6.3+clock*1.8)));
    float ripple=sin(3.14159265*turn);
    vec3 p=position;
    behind=0.;
    shade=1.;
    if(leaf>.5){
      float arc=v*bend;
      float angle=hinge+arc;
      float chord=s*(arc<.001?1.:sin(arc)/arc);
      behind=angle-3.14159265;
      p.y=h*.5-chord*cos(angle);
      p.z=chord*sin(angle)+hem*(1.-smoothstep(.0,.35,turn));
      p.z+=.0045*ripple*v*sin(uv.x*6.28+v*3.2+turn*4.1)*smoothstep(.0,.14,abs(behind));
      // The very top follows the outside of the binding loops.
      p.z+=.005*ripple;
      p.y+=.011*ripple;
      shade-=.102*ripple*(.5+.5*sin(6.2*v-3.4*turn));
    }else{
      p.z=hem;
      float edge=1.-smoothstep(.04,.56,turn);
      float shadow=1.-smoothstep(edge-.1,edge+.19,v);
      shade-=.34*shadow*smoothstep(.0,.12,turn)*(1.-smoothstep(.38,.79,turn));
    }
    paperPos=p;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`
const fragment=`
  varying vec2 st;
  varying vec3 paperPos;
  varying float behind,shade;
  uniform sampler2D printMap;
  uniform float night,lamp,crt,gal,opacity;
  void main(){
    vec3 n=normalize(cross(dFdx(paperPos),dFdy(paperPos)));
    vec3 paper=texture2D(printMap,st).rgb;
    if(behind>0.)discard;
    // Light passing through uncoated stock leaves a trace of the print.
    if(!gl_FrontFacing)paper=mix(vec3(.87,.794,.67),paper,.115);
    vec3 light=vec3(.008,.008,.014)+mix(vec3(.742,.382,.19),vec3(.043,.087,.188),night);
    light+=vec3(.13,.068,.03)*lamp+vec3(.057,.083,.089)*crt+vec3(.82,.56,.28)*gal;
    float incidence=.94+.06*cos((st.y-.48)*3.)+.32*n.y+.22*n.x+.19*(n.z-1.);
    float ao=.98-.19*exp(-48.*(1.-st.y));
    float art=gl_FrontFacing?smoothstep(.545,.55,st.y):0.;
    // Ink in the photographic half reflects a little more cool skylight.
    light*=mix(vec3(1.),mix(vec3(.98,1.14,1.52),vec3(1.21,1.08,1.),night),art);
    gl_FragColor=vec4(paper*light*ao*shade*max(.35,incidence),opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const ease=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
export function install(room){
  const low=matchMedia('(prefers-reduced-motion: reduce)')
  const motion={turn:{value:0},hinge:{value:0},bend:{value:0},clock:{value:0},breeze:{value:0}}
  let ctx,pad,sheet,paper,rows,current,spare,geometry,binding
  let month=8,age=0,active=false,quiet=false,flips=0,queued=false,dead=false
  const circle=dates(8).position(23)
  function isFestivalDate(uv){
    if(!uv||active||month!==8)return false
    const [tl,,,bl]=ctx.meta.quads.calendar
    const v=(1-circle.y/height)*(1-rail/(tl[1]-bl[1]))
    return ((uv.x-circle.x/width)/.078)**2+((uv.y-v)/.048)**2<=1
  }

  // Two reusable print surfaces. Decode the following CG ahead of time,
  // but keep the other ten full-resolution sheets out of GPU memory.
  function buffer(T){
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
    return {texture,month:0,busy:false}
  }
  async function prepare(slot,n){
    if(slot.busy||dead)return
    slot.busy=true
    try{
      const row=rows[n-1],image=new Image()
      image.decoding='async'
      image.src=new URL(row.src,assets).href
      await image.decode()
      if(dead)return
      printPage(slot.texture.image,paper,image,row)
      slot.texture.needsUpdate=true
      ctx.renderer.initTexture(slot.texture)
      slot.month=n
    }finally{slot.busy=false}
  }
  function preload(){
    if(spare.busy||dead)return
    prepare(spare,following(month)).then(()=>{
      if(!dead&&queued&&!active)start()
    }).catch(()=>{
      if(queued&&!dead)ctx.notify('下个月的画还没装好，再轻点一次试试。')
      queued=false
    })
  }
  function start(){
    if(active||dead)return
    if(spare.month!==following(month)){queued=true;preload();return}
    queued=false;quiet=low.matches;age=0;active=true;flips++;room.visits?.note('item:calendar')
    sheet.material.uniforms.printMap.value=current.texture
    pad.material.uniforms.printMap.value=spare.texture
    sheet.material.uniforms.opacity.value=1
    sheet.visible=true
    const pan=sheet.position.clone().sub(ctx.camera.position).normalize()
      .applyQuaternion(ctx.camera.quaternion.clone().invert()).x
    room.sfxAPI?.play('calendarFlip',quiet?.47:.84,pan)
    ctx.wake()
  }
  function tap(){
    if(active)queued=true
    else start()
    return true
  }
  async function init(c){
    ctx=c
    const T=c.THREE,[tl,tr,,bl]=c.meta.quads.calendar
    const response=await fetchWithRetry(new URL('art/calendar/sources.json?v=8.7b21.1',assets))
    if(!response.ok)throw Error('calendar artwork '+response.status)
    rows=await response.json()
    if(dead)return
    if(rows.length!==12||rows.some((row,i)=>row.month!==i+1||!row.src))throw Error('calendar months')
    const l=c.lightUniforms,h=tl[1]-bl[1]-rail
    paper=stock();current=buffer(T);spare=buffer(T)
    await prepare(current,month)
    if(dead)return
    geometry=new T.PlaneGeometry(tr[2]-tl[2]+.0012,h,18,108)
    function leaf(moving){
      const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
        transparent:moving,depthWrite:true,forceSinglePass:true,
        uniforms:{...motion,night:l.night,lamp:l.lamp,gal:l.gal,crt:l.crt,h:{value:h},
          printMap:{value:current.texture},leaf:{value:+moving},opacity:{value:1}}})
      const o=new T.Mesh(geometry,m)
      o.rotation.y=-Math.PI/2
      o.position.set(tl[0]-(moving?.003:.0018),bl[1]+h/2,(tl[2]+tr[2])*.5)
      o.name=moving?'Calendar leaf':'Calendar pad'
      if(moving){o.visible=false;o.frustumCulled=false}
      c.scene.add(o)
      return o
    }
    pad=leaf(false);sheet=leaf(true)
    // The original wire loops ran in front of the baked picture.
    // Restore their visible arcs over the new stock in one draw call.
    const loops=new T.TorusGeometry(.01265,.00078,8,26,2.72).rotateZ(Math.PI-1.36)
    const wire=new T.ShaderMaterial({
      uniforms:{night:l.night,lamp:l.lamp,gal:l.gal,crt:l.crt},
      vertexShader:`varying vec3 N;
        void main(){
          N=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader:`varying vec3 N;uniform float night,lamp,crt,gal;
        void main(){
          vec3 light=mix(vec3(.69,.41,.23),vec3(.053,.09,.17),night)+.011;
          light+=vec3(.14,.071,.035)*lamp+vec3(.062,.083,.08)*crt+vec3(.81,.52,.27)*gal;
          vec3 n=normalize(N);
          float shine=pow(max(0.,dot(n,normalize(vec3(-.42,.37,1.)))),17.);
          gl_FragColor=vec4(light*(.115+.15*n.y+1.34*shine+.065*n.z),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
    binding=new T.InstancedMesh(loops,wire,18)
    binding.name='Calendar binding'
    const step=(tr[2]-tl[2])*.0215/.412
    for(let i=0;i<18;i++)binding.setMatrixAt(i,new T.Matrix4().makeTranslation(
      tl[0]+.0038,tl[1]-.016,(tl[2]+tr[2])/2+(i-8.5)*step))
    c.scene.add(binding)
    c.registerHotspot('calendar',{label:caption,onClick:tap})
    room.calendarAPI={tap,isFestivalDate,get status(){
      return {month,next:following(month),mode:active?'turn':'rest',ready:current.month===month,
        phase:!active?'rest':quiet?'dissolve':'flip',count:flips,flips,age,queued,
        flip:motion.turn.value,lift:motion.hinge.value,opacity:sheet.material.uniforms.opacity.value}
    }}
    preload()
  }
  function update(dt){
    motion.clock.value+=dt
    motion.breeze.value=low.matches?0:.0022*(room.windField?.strength||0)*(.55+.45*Math.sin(2.4*motion.clock.value))
    if(!active)return
    age+=dt
    const t=Math.min(1,age/(quiet?.16:.90))
    if(quiet)sheet.material.uniforms.opacity.value=1-ease(t)
    else{
      motion.turn.value=t
      motion.hinge.value=.88*ease(t/.52)+(Math.PI-.88)*ease((t-.54)/.46)
      motion.bend.value=1.44*ease(t/.51)+.68*ease((t-.44)/.23)
    }
    if(t>=1){
      active=false;sheet.visible=false
      const used=current;current=spare;spare=used;month=current.month
      motion.turn.value=motion.hinge.value=motion.bend.value=0
      preload()
    }
  }
  function dispose(){
    dead=true
    for(const o of [pad,sheet]){o?.removeFromParent();o?.material.dispose()}
    if(binding){binding.removeFromParent();binding.geometry.dispose();binding.material.dispose();binding.dispose()}
    geometry?.dispose()
    current?.texture.dispose();spare?.texture.dispose()
    delete room.calendarAPI
  }
  return room.registerAddon('calendar',{init,update,dispose})
}
