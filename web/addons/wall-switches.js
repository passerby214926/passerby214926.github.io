// studio/details.py is authored in millimetres before the room-wide 35/36 fit.
// Local +Z is the outward face, X is screen right when looking at the plate.
import {lights} from '../interface.js?v=8.7b19'

const plates=[
  ['right',[1.784,1.209,.748],-Math.PI/2]
]
function mould(T,w,h,d,r){
  // Distribute the rings around the fillet instead of wasting segments
  // on the flat span. The same radius then works on both long and short edges.
  const g=new T.BoxGeometry(2,2,2,7,7,7)
  const p=g.attributes.position,n=g.attributes.normal
  const a=new T.Vector3(),b=a.clone(),l=new T.Vector3(w/2-r,h/2-r,d/2-r)
  for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i)
    b.set(Math.sign(a.x),Math.sign(a.y),Math.sign(a.z)).multiply(l)
    for(const k of ['x','y','z'])a[k]=Math.sign(a[k])*Math.max(0,(Math.abs(a[k])*7-1)/6)
    a.normalize()
    n.setXYZ(i,a.x,a.y,a.z);b.addScaledVector(a,r)
    p.setXYZ(i,b.x,b.y,b.z)
  }
  return g
}

export function install(room){
  const switches=[],roots=[],events=new AbortController()
  const secondary=document.getElementById('warmWall')
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  let ctx,presses=0
  function press(upper,pan){
    if(!room.fxAPI)return
    presses++
    room.sfxAPI?.play('bakelite',.91,pan)
    if(upper)document.getElementById('lamp').click()
    else room.fxAPI.togglePair()
    ctx.wake()
  }
  function build(T,name,centre,angle){
    const base=new T.Group()
    base.name='Bakelite / '+name
    base.position.fromArray(centre).multiplyScalar(35/36)
    base.scale.setScalar(.001*35/36)
    base.rotation.y=angle
    ctx.scene.add(base);roots.push(base)
    const mat=(color,roughness=.58,metalness=.03)=>new T.MeshStandardMaterial({color,roughness,metalness})
    const tint=mat(0xd3c5a8),ivory=mat(0xf2e7cd,.39),shadow=mat(0x281e17),brass=mat(0xad9068,.35,.77)
    function mesh(parent,geo,material,x,y,z){
      const m=new T.Mesh(geo,material)
      m.position.set(x,y,z)
      parent.add(m)
      return m
    }
    // The baked screws project 11 mm, and the old keys just over 20 mm.
    // Cover the old key silhouettes behind the recessed reveal, including
    // the parts exposed along either lip at full travel.
    mesh(base,mould(T,92,153,14,6),tint,0,0,6)
    mesh(base,mould(T,72,96,10,4),shadow,0,0,16.5)
    for(const sign of [1,-1]){
      const top=sign>0
      const screw=mesh(base,new T.CylinderGeometry(3.6,3.9,1.2,28),brass,0,sign*60,13.6)
      screw.rotation.x=Math.PI/2
      mesh(base,mould(T,5.8,.65,.35,.13),shadow,0,sign*60,14.22).rotation.z=sign*.27
      const lever=new T.Group()
      base.add(lever);lever.position.set(0,sign*23,22)
      const id=name+(top?'Lamp':'Washi')
      lever.name=id
      mesh(lever,mould(T,65,42,15.5,2.9),ivory,0,0,0)
      mesh(lever,mould(T,15.2,6,1.6,.72),shadow,17,0,7.6)
      const lamp=mat(top?0xbb6126:0x942d15,.18)
      mesh(lever,mould(T,12.2,3.5,1.45,.68),lamp,17,0,8.23)
      const glow=new T.ShaderMaterial({
        uniforms:{tint:{value:lamp.emissive}},
        vertexShader:'varying vec2 st; void main(){st=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`varying vec2 st; uniform vec3 tint;
          void main(){
            vec2 q=max(abs(st)-vec2(.113,.042),vec2(0.));
            float v=exp(-64.*dot(q,q));
            gl_FragColor=vec4(tint,.145*v);
          }`,
        blending:T.AdditiveBlending,depthWrite:false,transparent:true
      })
      const lens=mesh(lever,new T.PlaneGeometry(42,29),glow,17,0,9.05)
      lens.raycast=()=>{}
      const ink=mat(0xa59477,.72)
      for(let x=-23;x<=-15;x+=2)mesh(lever,mould(T,.66,9,.6,.24),ink,x,0,7.74)
      base.updateWorldMatrix(true,true)
      const at=lever.getWorldPosition(new T.Vector3()).toArray()
      const sw={id,lever,top,at,lamp,on:top?!!lights.lamp:true,sign:1,v:0}
      sw.sign=sw.on?1:-1;switches.push(sw)
      ctx.registerPick(id,lever,{label:top?'桌灯与展柜灯':'和纸灯与画墙灯',
        onClick:()=>press(top,.42)})
    }
    ctx.applyRoomLighting(base,{
      base:[.016,.013,.021],sunset:[.54,.247,.124],
      night:[.052,.091,.187],lamp:[.094,.046,.017],
      crt:[.037,.072,.081],gal:[.64,.39,.203]
    })
    // Speckled urea resin with a narrow window reflection along the bevels.
    for(const m of [tint,ivory]){
      const compile=m.onBeforeCompile,cache=m.customProgramCacheKey()
      m.customProgramCacheKey=()=>cache+'/bakelite'
      m.onBeforeCompile=s=>{
        compile(s)
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float granule=fract(sin(dot(floor((localInk.xy+.43*localInk.z)*4.5),vec2(57.11,31.74)))*5391.37);
          float stripe=exp(-68.*pow(abs(R.y-.42),2.));
          outgoingLight*=.957+.043*granule+.14*N.y+.04*N.x+.044*localInk.y/50.;
          outgoingLight+=ambient*(.103*stripe+.09*pow(1.-nv,2.));
          #include <opaque_fragment>`)
      }
    }
  }
  function init(c){
    ctx=c
    for(const plate of plates)build(c.THREE,...plate)
    secondary.addEventListener('click',()=>press(false,0),{signal:events.signal})
    room.switchAPI={press:id=>{const s=switches.find(v=>v.id===id);if(s)press(s.top,0)},
      get status(){return {presses,keys:switches.map(s=>({id:s.id,at:s.at,on:s.on,degrees:s.lever.rotation.x*180/Math.PI}))}}}
    update(0)
  }
  function update(dt){
    const paper=room.fxAPI?.paper??true
    const pressed=String(paper)
    if(secondary.getAttribute('aria-pressed')!==pressed)secondary.setAttribute('aria-pressed',pressed)
    for(const s of switches){
      const on=s.top?!!lights.lamp:paper
      const goal=on?1:-1
      if(s.on===on&&s.sign===goal&&s.ready)continue
      s.on=on
      for(let i=0,n=Math.ceil(240*dt),step=dt/(n||1);i<n;i++){
        s.v+=((goal-s.sign)*3080-s.v*84)*step
        s.sign+=s.v*step
      }
      if(reduced.matches||Math.abs(goal-s.sign)<.001&&Math.abs(s.v)<.1){s.sign=goal;s.v=0}
      s.lever.rotation.x=s.sign*Math.PI/15
      const f=Math.max(0,(1+s.sign)*.5)
      s.lamp.emissive.setRGB(f*2.43,(s.top?.67:.121)*f,.014*f)
      s.ready=true
    }
  }
  function dispose(){
    events.abort()
    for(const o of roots)ctx.disposeModel(o)
    delete room.switchAPI
  }
  return room.registerAddon('wall-switches',{init,update,dispose})
}
