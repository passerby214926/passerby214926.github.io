import {fetchWithRetry} from '../network.js'
import {printLoader} from '../network.js'
import {displaySleeve} from './lp-display.js?v=8.7b21.lp3'

// The two bays in studio/vinyl.py use different setback depths. The index
// tabs remain reachable above the record and the foreground crate.
export async function attachRack(ctx,room,hand){
  const T=ctx.THREE,light=ctx.lightUniforms
  const response=await fetchWithRetry(new URL('../art/lp/records.json?v=8.7b4',import.meta.url))
  if(!response.ok)throw Error('唱片目录不可用')
  const rows=(await response.json()).slice(0,24)
  const entries=new Map(),off=[],owned=new Set(),nodes=[]
  const keep=o=>(owned.add(o),o),v=(...a)=>new T.Vector3(...a)
  let current=null,ready=Promise.resolve()
  function attach(o){ctx.scene.add(o);nodes.push(o);return o}
  function material(map,row,top=false){
    const h={value:0},out={value:0}
    const shader=keep(new T.ShaderMaterial({
      uniforms:{map:{value:map},glint:h,outside:out,lamp:light.lamp,gal:light.gal,night:light.night,top:{value:+top}},
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 p;uniform sampler2D map;uniform float lamp,gal,night,glint,outside,top;'+
      // The plane masks the baked slot, but only the narrow centre is paper.
      // Keep the numbered tabs at full width and antialias the fold at distance.
      'void main(){float x=abs(p.x-.5),aa=max(.008,fwidth(p.x)*.55);'+
      'float card=mix(1.-smoothstep(.133-aa,.133+aa,x),1.,top);'+
      'vec2 st=vec2((p.x-.5)*mix(3.76,1.,top)+.5,p.y);'+
      'float bevel=smoothstep(0.,.09,min(st.x,1.-st.x));'+
      'vec3 L=mix(vec3(.76,.455,.27),vec3(.045,.079,.186),night)+lamp*vec3(.156,.116,.059)+gal*vec3(.19,.13,.075);'+
      'vec3 c=L*texture2D(map,st).rgb*(.42+.58*bevel)*(.68+.32*p.y)*(.76+.24*top);'+
      'vec3 shade=vec3(.012,.004,.002)*(1.-night*.7);'+
      'c+=glint*vec3(.16,.096,.029)*(1.-.38*bevel);'+
      'c=mix(shade+L*.072*exp(-9.*max(x-.13,0.)),c,card);c=mix(c,shade,outside);'+
      'gl_FragColor=vec4(c,1.); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    }))
    shader.userData.h=h;shader.userData.lift=out
    return shader
  }
  function card(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h
    paint(c.getContext('2d'),w,h)
    const map=keep(new T.CanvasTexture(c))
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(12,ctx.renderer.capabilities.getMaxAnisotropy())
    return map
  }
  function spine(row,n){
    return card(64,1536,(g,w,h)=>{
      const dark=new T.Color(row.color).getHSL({}).l<.44
      g.fillStyle=row.color;g.fillRect(0,0,w,h)
      g.fillStyle=dark?'#fff1cc':'#322224'
      g.textAlign='center';g.font='bold 34px Georgia'
      g.fillText(String(n).padStart(2,'0'),32,83)
      for(const y of [24,108,119,1176,1488])g.fillRect(0,y,w,5)
      g.translate(31,143);g.rotate(Math.PI/2)
      g.textAlign='left';g.font='bold 36px Georgia,SimSun,serif'
      g.fillText(row.short,0,11,991)
      g.font='bold 22px Georgia';g.fillText(row.catalog,1065,8,241)
    })
  }
  function open(id){if(!entries.has(id))return false;return current?hand.cycle(id):hand.open(id)}
  function register(id,opts){
    const root=attach(new T.Group());root.name=id;root.applyMatrix4(opts.home)
    entries.set(id,opts)
    off.push(hand.register(id,{...opts,root,pick:false,homeMatrix:opts.home.toArray(),
      onOpen(){current=id;ready=Promise.resolve(opts.build(root))},
      onClose(){opts.free(root);current=null;ready=Promise.resolve()}
    }))
  }
  for(const side of [1,-1]){
    const left=side===1,quad=ctx.meta.quads[left?'lpLeft':'lpRight']
    const a=v(...quad[0]),b=v(...quad[1]),fit=a.distanceTo(b)/.485
    const origin=(a.z+b.z)/2+side*.795*fit
    const list=rows.slice(left?0:12,left?12:24)
    // Keep the baked selection strips registered on their original pitch.
    const w=.321*fit,h=.318*fit,stripWidth=.0115*fit
    const y=(.148+.318/2)*fit
    const tabId=left?'lpIndexL':'lpIndexR',tabTitle=(left?'左格':'右格')+' · 翻选 12 张黑胶'
    for(const [slot,row] of list.entries()){
      const id=row.id,j=left?11-slot:slot
      const x=(left?1.891:1.852)*fit-.645*fit+.0014*Math.sin(1.9*j)*fit
      const z=origin-side*(.557+j*.0129)*fit
      const print=spine(row,slot+1),mat=material(print,row)
      const strip=attach(new T.Mesh(keep(new T.PlaneGeometry(stripWidth+.00055,h)),mat))
      strip.rotation.y=-Math.PI/2;strip.position.set(x-.0021,y,z)
      strip.name='LP spine · '+id
      const top=attach(new T.Mesh(keep(new T.PlaneGeometry(stripWidth,.117)),mat))
      top.rotation.order='YXZ';top.rotation.set(-Math.PI/2,-Math.PI/2,0,'YXZ')
      top.position.set(x+.058,y+h/2+.0008,z)
      // The first two B-side folds are hidden by the cabinet cheek from the
      // baked eye. Each jacket has a matching numbered paper tab on the rail.
      const number=card(88,122,(g,w,h)=>{
        g.fillStyle=row.color;g.fillRect(0,0,w,h)
        g.fillStyle=new T.Color(row.color).getHSL({}).l<.44?'#fff7dc':'#302023'
        g.fillRect(9,12,w-18,4)
        g.font='bold 55px Georgia';g.textAlign='center'
        g.fillText(String(slot+1).padStart(2,'0'),44,89,74)
      })
      const lip=attach(new T.Mesh(keep(new T.PlaneGeometry(.0131,.019)),material(number,row,true)))
      lip.name='LP tab · '+id;lip.rotation.y=-Math.PI/2
      lip.position.set(1.111,.5085,origin-side*.63*fit+(slot-5.5)*.01375)
      const pick={label:row.title+' · 拿起黑胶',onClick:()=>open(id),
        onHover:active=>{mat.userData.h.value=lip.material.userData.h.value=active?1:0;ctx.wake()}}
      ctx.registerPick(id,strip,pick);ctx.registerPick(id,top,pick)
      ctx.registerPick(id,lip,pick)
      let surface
      register(id,{label:row.title,subheading:row.catalog+'　/　'+row.backKind,
        home:new T.Matrix4().makeScale(fit,fit,fit).setPosition(x+w/2,y,z),size:.315,clearAt:.345,fitRatio:1,fitHeight:.656,
        exit:[-w-.019,.039,0],case3d:true,tilt:[-.054,.19],
        build(root){
          surface=displaySleeve(ctx,root,{front:row.front,back:row.back,spine:row,color:row.color})
          return surface.ready
        },
        onProgress(f){mat.userData.lift.value=lip.material.userData.lift.value=Math.min(1,f*13);if(surface)surface.lift.value=f},
        free(){surface?.dispose();surface=null;mat.userData.lift.value=0},
        onStep:n=>hand.cycle(list[(slot+n+12)%12].id)
      })
    }
    const tab=card(960,190,(g,w,h)=>{
      g.fillStyle='#452920';g.fillRect(0,0,w,h)
      g.fillStyle='#cd9b5b';g.fillRect(7,7,w-14,h-14)
      g.fillStyle='#ead8ad';g.fillRect(22,22,w-44,h-44)
      g.fillStyle='#39211c';g.font='bold 93px Georgia';g.fillText(left?'A':'B',70,129)
      g.font='66px Georgia';g.fillText('VINYL    /    01 — 12',188,120)
      g.font='90px Georgia';g.fillText('›',848,121)
    })
    const label=attach(new T.Mesh(keep(new T.PlaneGeometry(.177,.035)),material(tab,null,true)))
    label.name=tabId;label.rotation.y=-Math.PI/2
    label.position.set(1.11,.482,origin-side*.63*fit)
    const click=()=>open(tabId)
    ctx.registerPick(tabId,label,{label:tabTitle,onClick:click,onHover:on=>{label.material.userData.h.value=on?1:0}})
    const maps=new Map(),loader=printLoader(T,'high')
    const shape=keep(new T.PlaneGeometry(.222,.222))

    const home=new T.Matrix4().makeRotationY(-Math.PI*.5).setPosition(label.position)
    let tray
    register(tabId,{label:tabTitle,subheading:'点选封套',home,size:.782,fitHeight:.81,fitRatio:1.21,tilt:[0,0],exit:[-.1,.04,0],
      build(root){
        tray=new T.Group();tray.scale.setScalar(.01);root.add(tray)
        const portrait=ctx.camera.aspect<.95,cols=portrait?3:4
        const scale=portrait?.72:1
        for(const [n,r] of list.entries()){
          if(!maps.has(r.id)){
            const map=keep(loader.load(new URL('../'+r.thumb,import.meta.url).href,()=>ctx.wake()))
            map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
            maps.set(r.id,keep(new T.MeshBasicMaterial({map,toneMapped:false})))
          }
          const face=maps.get(r.id)
          const mesh=new T.Mesh(shape,face)
          mesh.userData.record=r.id;mesh.name='LP selector · '+r.id
          mesh.scale.setScalar(scale)
          mesh.position.set((n%cols-(cols-1)*.5)*.239*scale,((12/cols-1)*.5-Math.floor(n/cols))*.239*scale,0)
          tray.add(mesh)
        }
      },
      onProgress:f=>tray?.scale.setScalar((.01+.99*f)*(ctx.camera.aspect<.95?Math.min(1.82,.86/ctx.camera.aspect):1)),
      onTap:hit=>{const id=hit?.object.userData.record;if(!id)return false;hand.cycle(id);return true},
      free:root=>{root.clear();tray=null}})
  }
  return {open,has:id=>entries.has(id),list:()=>rows.map(r=>({...r})),browse:side=>open(side==='right'?'lpIndexR':'lpIndexL'),
    get current(){return current},get ready(){return ready},
    dispose(){for(const f of off)f();for(const o of nodes)o.removeFromParent();for(const v of owned)v.dispose()}}
}

