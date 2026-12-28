// Stationary pieces stay on their original projection. The only temporary
// geometry here is a translucent response layer sharing that item's quad.
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const toRad=Math.PI/180
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))

// Release years refer to the games in art/collection.json, not to when the
// physical products went on sale. Display poses and names come from scene.json.
const years={kimi:'2014',floral:'2016',lime:'2025',sakura:'2019'}
const cabinet={
  goldrecord:['金唱片纪念框','墙上收藏','SUMMER 2002　/　SIDE A','深蓝衬布托着金色唱片。靠近看，细密的唱纹一直延伸到朱红色圆标。','寻一束光','光从外圈转过，掠过中央的小字。'],
  rearPrint:['慕情 · 夏日合照','床头横画','慕情之心今随君作伴　/　The respective happiness','五个人挤进同一幅画。窗格的光落在画框上，仿佛相纸也晒了一整个夏天。','看全幅','']
}
function makeItems(meta){
  const rows=new Map()
  for(const e of meta.display){
    const id=e.hotspot,badge=e.kind==='badges',charm=e.kind==='charms'
    const profile=badge?'sakura':charm?'lime':e.profile
    const title=e.title||meta.display.find(a=>a.profile===profile)?.title
    const size=Math.round((badge?e.width:e.height)*1000)
    const detail=badge?'直径 '+size+' mm 的亮膜徽章。弧面把层板下的灯带弯成一条细线。':
      charm?'金属珠链穿过透明的小孔，灯光顺着亚克力轮廓走了一圈。':
      '高 '+size+' mm，转过 '+Math.abs(e.angle)+'° 摆在层板上。星星串灯在切边上留下一点光。'
    rows.set(id,{id,pose:e,group:e.kind,name:e.character||e.name,
      type:badge?'亮膜徽章':charm?'亚克力挂件':'亚克力立牌',source:years[profile]+'　/　'+title,
      detail,action:badge?'擦亮徽章':charm?'轻拨珠链':'轻叩立牌',
      response:badge?'亮膜上滑过一抹细细的高光。':charm?'小珠子碰在一起，发出细碎的响声。':'指尖轻轻一碰，透明切边闪了两下。'})
  }
  for(const [id,[name,type,source,detail,action,response]] of Object.entries(cabinet))
    rows.set(id,{id,name,type,source,detail,action,response,group:id})
  return rows
}


// A highlight in the real frame's UV space, drawn on the in-room image.
// The gold stamper is 348 mm across and sits 46 mm above the mat centre.
function reflection(ctx,id){
  const T=ctx.THREE,q=ctx.meta.quads[id],g=new T.BufferGeometry()
  const eye=new T.Vector3(...ctx.meta.origin)
  const pts=q.map(p=>new T.Vector3(...p).lerp(eye,.019))
  g.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(p=>p.toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
  g.setIndex([0,3,2,0,2,1])
  const gold=id==='goldrecord',uniforms={t:{value:0},night:ctx.lightUniforms.night}
  const material=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,toneMapped:false,forceSinglePass:true,
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float t,night;
      void main(){
        float env=smoothstep(.05,.28,t)*(1.-smoothstep(.73,1.,t));
        ${gold?`
          vec2 u=(v-vec2(.5,.5+.046/.554))*vec2(.496,.554);
          float r=length(u);
          float mask=smoothstep(.057,.059,r)*(1.-smoothstep(.171,.174,r));
          float a=t*3.54-.53+.42*r;
          float band=dot(u/max(.001,r),vec2(sin(a),cos(a)));
          float sheen=pow(abs(band),22.)*.15+pow(abs(band),265.)*.33;
          float fade=1.-smoothstep(.00032,.001,fwidth(r));
          float rings=.89+.11*fade*sin(5419.*r);
          gl_FragColor=vec4(vec3(1.,.691,.292),mask*sheen*rings*env);
        `:`
          vec2 inside=.5-abs(v-.5);
          float mask=smoothstep(.015,.042,min(inside.x,inside.y));
          float d=v.x+.28*v.y-1.75*t+.25;
          float shine=.11*exp(-d*d*51.)+.17*exp(-d*d*920.)+.045*exp(-700.*pow(abs(d-.086),2.));
          gl_FragColor=vec4(mix(vec3(1.,.857,.67),vec3(.62,.777,1.),night),shine*mask*env);
        `}
      }`})
  const o=new T.Mesh(g,material)
  o.name=id+' / grazing reflection';o.raycast=()=>{};o.renderOrder=3
  ctx.scene.add(o)
  return {animate:x=>{uniforms.t.value=x},dispose:()=>ctx.disposeModel(o)}
}

export function install(room){
  const items=makeItems(room.meta),host=document.getElementById('room'),events=new AbortController()
  let ctx,entry,initial,spark,age=0
  function locate(){
    if(!entry)return
    const T=ctx.THREE,eye=new T.Vector3(...ctx.meta.origin)
    const q=ctx.meta.quads[entry.id].map(p=>new T.Vector3(...p).sub(eye))
    const axis=q.reduce((s,p)=>s.add(p),new T.Vector3()).multiplyScalar(.25)
    const yaw=Math.atan2(axis.x,-axis.z),pitch=Math.atan2(axis.y,Math.hypot(axis.x,axis.z))
    const inv=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,0,'YXZ')).invert()
    let half=0
    for(const p of q){
      p.applyQuaternion(inv)
      half=Math.max(half,Math.abs(p.x)/(-p.z*ctx.camera.aspect),Math.abs(p.y)/(-p.z))
    }
    ctx.focusView(yaw,pitch,clamp(2*Math.atan(half/.88)/toRad,7.45,99))
  }
  function close(restore=true){
    if(!entry)return false
    spark?.dispose();spark=null
    delete host.dataset.keepsake
    entry=null
    if(restore&&initial)ctx.focusView(...initial)
    initial=null
    return true
  }
  function feedback(){
    if(!entry)return false
    age=0
    if(!reduce.matches&&!spark)spark=reflection(ctx,entry.id)
    if(entry.id==='goldrecord'){
      room.sfxAPI?.play('needle',.34,.18)
      room.sfxAPI?.play('crackle',.37,.18)
    }
    ctx.wake();return true
  }
  function show(id){
    const row=items.get(id)
    if(!row||host.inert||room.inspectAPI?.active||document.querySelector('dialog[open]'))return false
    if(row.pose)return room.collectiblesAPI?.open(id)
    const cam=ctx.camera
    if(!entry)initial=[-cam.rotation.y,cam.rotation.x,cam.fov]
    else{spark?.dispose();spark=null}
    entry=row;host.dataset.keepsake=id
    locate();return feedback()
  }
  function init(c){
    ctx=c
    const signal=events.signal
    window.addEventListener('resize',()=>{if(entry)requestAnimationFrame(locate)},{signal})
    window.addEventListener('hashchange',()=>close(false),{signal})
    for(const [id,row] of items)if(!row.pose)
      c.registerHotspot(id,{label:row.name+' · 凑近看',onClick:()=>entry?.id===id?feedback():show(id)})
    room.keepsakesAPI={
      get active(){return entry?.id||room.collectiblesAPI?.current||null},
      get sweep(){return spark?age:0},has:id=>items.has(id),list:()=>Array.from(items.keys()),
      open:show,close:(restore=true)=>room.collectiblesAPI?.current?room.collectiblesAPI.close():close(restore),
      feedback,next:()=>room.collectiblesAPI?.next(),previous:()=>room.collectiblesAPI?.previous()
    }
  }
  function update(dt){
    if(!entry)return
    if(host.inert||room.inspectAPI?.active||document.querySelector('dialog[open]')){close(false);return}
    if(!spark)return
    age+=dt
    if(age>=1.91){spark.dispose();spark=null}
    else spark.animate(age/1.91)
  }
  function dispose(){close(false);events.abort();delete room.keepsakesAPI}
  room.registerAddon('keepsakes',{init,update,dispose})
}
