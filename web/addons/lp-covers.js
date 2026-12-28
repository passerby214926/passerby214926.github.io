import {attachRack} from './lp-rack.js?v=8.7b21.lp3'
import {displaySleeve} from './lp-display.js?v=8.7b21.lp3'
// These two fixed display jackets are separate from the playable crate.
// They retain their own physical 315 mm covers and cannot cue the turntable.
const covers=[
  ['lpLeft',1,'sakura-uta','樱之诗','VOCAL RECORD','NS-061','#334060'],
  ['lpRight',-1,'kanon','Kanon','ORIGINAL SOUNDTRACK','NS-085','#77445d']
]
const vertexShader=`
  varying vec2 st;
  varying vec3 N,V;
  void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    st=uv;N=normalMatrix*normal;V=-v.xyz;
    gl_Position=projectionMatrix*v;
  }`
// The obi follows the original front. The archive insert has its own
// scanned/illustrated, upscaled texture on the opposite face.
function obi(T,sub,serial){
  const canvas=document.createElement('canvas')
  canvas.width=192;canvas.height=1400
  const g=canvas.getContext('2d')
  g.fillStyle='#f6edd9';g.fillRect(0,0,192,1400)
  g.textAlign='center';g.textBaseline='middle'
  g.fillStyle='#af4931';g.font='bold 88px Georgia';g.fillText('LP',96,121)
  g.fillStyle='#c5a16d'
  for(const y of [230,1170])g.fillRect(21,y,149,7)
  g.fillStyle='#352e36'
  g.font='bold 56px Georgia';g.fillText('33',96,1246)
  g.font='30px Georgia';g.fillText(serial,96,1329)
  g.translate(96,700);g.rotate(-Math.PI/2);g.font='bold 47px Georgia';g.fillText(sub.split('').join(' '),0,0,815)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}

function poseFor(T,quad,sign){
  // In studio/vinyl.py, records() places each face 84 mm outboard
  // from the centre of its 485 mm hotspot, with a .088 rad back lean.
  const [a,b,,d]=quad.map(p=>new T.Vector3().fromArray(p))
  const fit=b.distanceTo(a)/.485
  const right=b.clone().sub(a).normalize(),vertical=a.clone().sub(d).normalize()
  const normal=right.clone().cross(vertical)
  const up=vertical.clone().applyAxisAngle(right,-.088)
  const face=right.clone().cross(up).normalize()
  const width=.315,depth=.00322
  const y=.148*fit+.5*(fit*(width*Math.cos(.088)+.00147*Math.sin(.088)))
  const center=a.lerp(b,.5).addScaledVector(right,-sign*.084*fit).addScaledVector(normal,-.0023*fit)
  center.y=y
  const home=new T.Matrix4().makeBasis(right,up,face).scale(new T.Vector3(fit,fit,fit)).setPosition(center)
  return {home,width,depth,fit,face}
}

function createJacket(ctx,def,pose){
  const [id,,file,title,sub,serial,color]=def
  const {THREE:T,lightUniforms:l}=ctx
  const {width:w,depth,home,fit}=pose
  const root=new T.Group(),disposables=new Set()
  root.name='Gatefold · '+id
  root.applyMatrix4(home);ctx.scene.add(root)
  const keep=o=>{disposables.add(o);return o}
  const jacket=displaySleeve(ctx,root,{front:'art/records/'+file+'.webp',back:'art/lp/'+file+'-back.webp',
    color,obi:keep(obi(T,sub,serial)),disc:id!=='lpLeft'})
  const {lift}=jacket
  // The left bay contains a 12" display pressing, half out of its jacket.
  // The playable crate in front of the right bay has its own pick targets.
  const m=keep(new T.ShaderMaterial({
    vertexShader,transparent:true,depthTest:true,depthWrite:false,
    uniforms:{lift,night:l.night,lamp:l.lamp,gal:l.gal},
    fragmentShader:`varying vec2 st;
      uniform float lift,night,lamp,gal;
      void main(){
        vec2 d=min(st,1.-st);
        float edge=smoothstep(.0,.062,min(d.x,d.y));
        float grain=1.+.044*sin(368.*st.y+1.53*sin(6.*st.x));
        float weight=(1.-.77*night+.27*lamp+.22*gal)*(.24+.76*edge);
        vec3 cavity=vec3(.028,.008,.004)*grain*weight*(1.-.62*st.y);
        cavity+=vec3(.042,.013,.004)*exp(-18.*st.y)*weight;
        gl_FragColor=vec4(cavity,smoothstep(0.,.065,lift));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }))
  const hole=new T.Mesh(keep(new T.PlaneGeometry(w+.005,w+.004)),m)
  hole.name='Empty gatefold slot · '+id
  hole.applyMatrix4(home);hole.translateZ(depth*.5+.0014)
  hole.renderOrder=-3;hole.raycast=()=>{}
  ctx.scene.add(hole)
  let turn
  if(id==='lpLeft'){
    const radius=.1524
    const offset=.17
    const disk=new T.Group()
    disk.name='Sakura · display pressing'
    disk.position.set(offset,0,0)
    const shown=disk.position.clone(),recenter=new T.Matrix4()
    // Slide the display pressing home as the sleeve turns edge-on. Keep
    // the grip centred during the turn, then recover the exact shelf pose.
    turn=(_,h)=>{
      const facing=1-2*(h.spin.x*h.spin.x+h.spin.y*h.spin.y)
      const tucked=T.MathUtils.smoothstep(-facing,-.42,.44)*h.blend
      disk.position.copy(shown).multiplyScalar(1-tucked)
      root.matrix.multiply(recenter.makeTranslation(.5*offset*tucked,0,0))
    }
    root.add(disk)
    const vacant=new T.Mesh(keep(new T.CircleGeometry(radius/fit+.002,128)),m)
    vacant.position.copy(disk.position)
    vacant.position.z=0
    vacant.renderOrder=-4;vacant.raycast=()=>{}
    hole.add(vacant)
    const ink=keep(new T.ShaderMaterial({
      vertexShader,toneMapped:false,side:T.DoubleSide,uniforms:{lift,night:l.night,lamp:l.lamp},
      fragmentShader:`varying vec2 st;
        varying vec3 N,V;
        uniform float lift,night,lamp;
        void main(){
          vec2 p=2.*st-1.;
          float t=length(p);
          vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
          vec3 r=reflect(-normalize(V),n);
          float fan=dot(p/t,normalize(r.xy+vec2(-.72,.54)));
          float aa=1.-smoothstep(.002,.006,fwidth(t));
          float groove=.7+.25*cos(t*410.)*aa+.05*cos(t*1607.)*aa;
          float bands=abs(fract((t-.38)*8.)-.5);
          float edge=smoothstep(.455,.496,bands);
          float lobe=.29*pow(abs(fan),12.)+.35*pow(abs(fan),65.);
          vec3 c=vec3(.011,.010,.018)+vec3(.75,.73,.83)*groove*(lobe+.044*edge);
          c+=vec3(.11,.098,.076)*smoothstep(.982,.998,t);
          c*=mix(.47-.38*night+.17*lamp,1.,smoothstep(.1,.72,lift));
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`
    }))
    const grooves=keep(new T.RingGeometry(.0505,radius,160))
    const rim=new T.Mesh(keep(new T.CylinderGeometry(radius,radius,.00156,160,1,true)),
      keep(new T.MeshBasicMaterial({color:0x323039})))
    rim.rotation.x=Math.PI*.5;disk.add(rim)
    const center=keep(new T.RingGeometry(.0037,.0505,160))
    for(const side of [1,-1]){
      const vinyl=new T.Mesh(grooves,ink)
      vinyl.position.z=side*.000772
      const c=document.createElement('canvas')
      c.width=c.height=384
      const g=c.getContext('2d')
      g.fillStyle='#eca252';g.fillRect(0,0,384,384)
      g.translate(192,192)
      for(const r of [163,173]){
        g.strokeStyle=r===163?'#513024':'#ffecbe';g.lineWidth=3
        g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke()
      }
      g.fillStyle='#47241c';g.textAlign='center';g.font='bold 58px Georgia'
      g.fillText(side>0?'A':'B',0,-67)
      g.font='bold 22px Georgia';g.fillText('S T E R E O',0,91);g.fillText('33',102,8)
      const map=keep(new T.CanvasTexture(c))
      map.colorSpace=T.SRGBColorSpace
      const label=new T.Mesh(center,keep(new T.MeshBasicMaterial({
        map,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
      })))
      label.name='Sakura · paper '+(side>0?'A':'B')
      if(side<0)label.rotation.y=Math.PI
      label.position.z=side*.00083
      disk.add(vinyl,label)
    }
  }
  function visible(on){
    // The front jackets stay physical at rest. Only their slot masks toggle.
    hole.visible=on
  }
  visible(false)
  const programs=new Set([m])
  root.traverse(o=>{
    if(o.material)for(const mat of [o.material].flat())programs.add(mat)
  })
  ctx.inspectAPI.prewarm(...programs)
  return {root,visible,lift,turn,promote:jacket.promote,dispose(){
    jacket.dispose();root.removeFromParent();hole.removeFromParent()
    for(const resource of disposables)resource.dispose()
  }}
}

export function install(room){
  let inspect,current=null,done=false,rack
  const jackets=new Map(),release=[]
  function take(id){
    if(rack?.has(id))return rack.open(id)
    if(done||!jackets.has(id)||current===id||(inspect.active&&!current))return false
    return current?inspect.replace(id):inspect.open(id)
  }
  const api={open:take,close:()=>!!api.current&&inspect.close(),get current(){return current||rack?.current||null},
    list:()=>rack?.list()||[],browse:side=>rack?.browse(side),get ready(){return rack?.ready||Promise.resolve()}}
  async function init(ctx){
    inspect=await ctx.inspectReady
    if(done)return
    for(const def of covers){
      const [id,sign,,title,sub]=def
      const pose=poseFor(ctx.THREE,ctx.meta.quads[id],sign)
      const jacket=createJacket(ctx,def,pose)
      const grip=pose.home.clone()
      if(sign>0)grip.multiply(new ctx.THREE.Matrix4().makeTranslation(.085,0,0))
      jackets.set(id,jacket)
      release.push(inspect.register(id,{
        root:jacket.root,label:title,subheading:sub+'　/　33',case3d:true,pick:false,
        homeMatrix:grip.toArray(),size:pose.width,fitHeight:.627,fitRatio:sign>0?1.53:1,
        exit:[-.114,.035,0],tilt:[-.049,.205],
        onOpen(){current=id;jacket.promote();jacket.visible(true)},
        onProgress(t){jacket.lift.value=t;if(!t)jacket.root.getObjectByName('Sakura · display pressing')?.position.set(.17,0,0)},
        onFrame:jacket.turn,
        onClose(){
          jacket.visible(false)
          if(current===id)current=null
        },
        onStep:()=>inspect.cycle(id==='lpLeft'?'lpRight':'lpLeft')
      }))
      const T=ctx.THREE,span=pose.width/2
      const quad=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>new T.Vector3(x*span,y*span,pose.depth/2).applyMatrix4(pose.home).toArray())
      if(sign>0){
        const disk=jacket.root.getObjectByName('Sakura · display pressing')
        const target=new T.Mesh(new T.CircleGeometry(.1524,64),new T.MeshBasicMaterial({side:T.DoubleSide}))
        target.position.copy(disk.position);target.applyMatrix4(pose.home)
        ctx.registerPick(id,target,{onClick:()=>take(id),label:title})
        release.push(()=>{target.geometry.dispose();target.material.dispose()})
      }
      ctx.registerHotspot(id,{quad,label:title+' · 拿起黑胶封套',onClick:()=>take(id)})
    }
    rack=await attachRack(ctx,room,inspect)
    if(done){rack.dispose();return}
    room.lpCoversAPI=api
  }
  return room.registerAddon('lp-covers',{init,dispose(){
    done=true;rack?.dispose();for(const remove of release)remove()
    for(const jacket of jackets.values())jacket.dispose()
    if(room.lpCoversAPI===api)delete room.lpCoversAPI
  }})
}
