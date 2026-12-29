import {bindInteraction,clickRadius} from './addons/interaction.js?v=8.7b16'
import {createRoom} from './room-api.js?v=8.7b21.lp3'
import {fetchWithRetry} from './network.js'
import * as T from './vendor/three.module.min.js'
import {vertexShader,fragmentShader,filmPlate} from './shader.js?v=8.7b18'
import {fxUniforms} from './addons/room-fx-addon.js?v=8.7b19'
import {faces,firstFrame,createStream} from './stream.js?v=8.7b17'
const $=s=>document.querySelector(s), view=$('#view'), progress=window.roomProgress
const V=(...a)=>new T.Vector3(...a),vec=a=>V(...a)
const mobile=matchMedia('(pointer:coarse)').matches,still=matchMedia('(prefers-reduced-motion: reduce)').matches
import {site,channels} from './config.js?v=8.7b12'
import {action,bindUI,channel,lights as ui,player,notify,featured,retreat,openArtbook,backUI,hideMenu} from './interface.js?v=8.7b19'
import {createBoard,shelfInk,bedsideInk} from './board.js?v=8.7b2'
import {textureURL} from './art/hires.js?v=8.7b16'
const treasures={rearPrint:{title:'慕情 · 五人同框',fov:16},console:{title:'黑胶柜下层 · 16 盒',fov:15},scope:{title:'黄铜望远镜',fov:20},artbooks:{title:'夏日设定集',fov:15},musicbox:{title:'发条八音盒',fov:10},katoributa:{title:'青瓷蚊香猪',fov:9},gachapon:{title:'夏日扭蛋机',fov:17},planetarium:{title:'星空投影仪',fov:14},stormglass:{title:'玻璃天气瓶',fov:14},windchime:{title:'玻璃风铃',fov:21},plush:{title:'小黑玩偶',fov:19},ramune:{title:'波子汽水',fov:22},badges:{title:'吧唧与亚克力挂件',fov:35},standees:{title:'亚克力收藏 · 四作八座',fov:33}}
// Match the physical cabinet inserts. A close-up is reversible like other treasures.
Object.assign(treasures,{
  cassette:{title:'夏日混音带 · C60 录音磁带',fov:10},
  pocketRadio:{title:'薄荷绿便携收音机',fov:10},
  lpLeft:{title:'《樱之诗》Vocal Record',fov:22},
  lpRight:{title:'《Kanon》原声黑胶',fov:23}
})
const labels={...Object.fromEntries(Object.entries(treasures).map(([k,v])=>[k,v.title+' · 凑近看'])),turntable:'黑胶唱片机 · 播放 / 暂停',gallery:'凑近软木画板',shelf:'随便抽一盒',lamp:'开关桌灯',main:'下一句',sub:'CRT 点唱机',window:'推拉窗扇'}
const audio=player.state, bins=audio.bins
let hover='',page=0,dirty=true,level=0
async function fetchOK(path,options){
  const r=await fetchWithRetry(path,options)
  if(!r.ok)throw Error(path+' '+r.status)
  return r
}
// A cached pre-V5 manifest has quads.main but no CRT curvature or print poses.
// Never mix its depth and light maps with a different camera.
async function readScene(){
  for(const retry of [false,true]){
    const url='data/scene.json?v=8.7b7'+(retry?'&retry='+Date.now():'')
    const meta=await (await fetchOK(url,{cache:retry?'no-store':'default'})).json()
    if(meta?.version===6 && meta.layout==='studio74' && meta.motionVersion===1 && meta.motionRevision==='7.4c' && meta.animatedParts?.posters?.containers?.boxArtbooks && meta.animatedParts?.window?.pieces?.outerLeft && meta.animatedParts?.nds?.screens && meta.vinylCrateSlot?.matrixWorld?.length===16 &&
       meta.animatedParts?.fan?.pieces?.fanFront?.static && meta.animatedParts?.musicbox?.pieces?.glassLid?.static &&
       meta.vinylCrateSlots?.length===9 && meta.vinylTurntable?.leadInAngles && meta.animatedParts?.turntable?.pieces?.tonearm && meta.animatedParts?.turntable?.pieces?.hardware && meta.animatedParts?.musicbox?.pieces?.movement && meta.drawers?.length===11 && meta.consoleCases?.length===16 && meta.consoleCases.every(g=>g.quad?.length===4 && g.irradiance?.length===6) && meta.scope?.feet?.length===3 && meta.artbooks?.extraPanels?.length===3 && meta.artbooks.volumes?.length===19 && meta.artbooks.volumes.every(v=>['spine','front','back'].every(f=>v.panels?.[f]?.length===4)) && ['rearPrint','console','scope','artbooks','musicbox','katoributa','gachapon','planetarium','stormglass','badges','ramune','windchime','plush'].every(k=>meta.quads?.[k]?.length===4) && meta.curtainRig?.rings?.length===2 && meta.quads?.turntable?.length===4 && meta.platter?.length===3 && meta.depthMode==='radial' && meta.sizes?.length &&
       ['main','sub'].every(k=>meta.quads?.[k]?.length===4 && Number.isFinite(meta.crtSag?.[k])) &&
       meta.display?.length===17 && meta.prints?.length===10 && meta.layers?.length===6)return meta
  }
  throw Error('房间数据版本不匹配，请确认已部署同一版网页和场景文件')
}
function quad(points){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
  g.setIndex([0,3,2,0,2,1]);return g
}
const bg=new Image();bg.onload=()=>dirty=true
function convexTube(points,sag){
  const [tl,tr,br,bl]=points.map(vec)
  const across=tr.clone().sub(tl),above=tl.clone().sub(bl)
  const normal=across.clone().cross(above).normalize()
  const g=new T.PlaneGeometry(1,1,54,38)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    const p=bl.clone().addScaledVector(across,u).addScaledVector(above,v)
    p.addScaledVector(normal,sag*(1-.56*(u*2-1)**2-.44*(v*2-1)**2))
    position.setXYZ(i,p.x,p.y,p.z)
  }
  g.computeVertexNormals()
  return g
}
function monitor(scene,points,isMain,sag,lights){
  const c=document.createElement('canvas');c.width=512;c.height=360
  const ctx=c.getContext('2d'),texture=new T.CanvasTexture(c)
  texture.colorSpace=T.SRGBColorSpace
  // Rounded phosphor aperture. The transparent edge lets the baked glass glint show through.
  const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3,
    uniforms:{film:{value:null},program:{value:0},aspect:{value:16/9},image:{value:texture},room:lights.lightMaps,shift:lights.shift,night:lights.night,
      drive:lights.crt,apertureAlpha:{value:isMain?.914:.88},offset:{value:isMain?.0:-.013}},
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      precision highp sampler2DArray;
      varying vec2 st;
      uniform sampler2D image,film;uniform float program,aspect;
      uniform sampler2DArray room;
      uniform vec3 shift;
      uniform float drive,apertureAlpha,night,offset;
      void main(){
        vec4 display=texture(image,st);
        float alpha=min(apertureAlpha,drive*1.15);
        vec3 color=display.rgb*drive*1.46;
        if(abs(program)>.01){
          vec2 x=st-.5;
          vec2 pos=x*vec2(max(1.,1.417/aspect),max(1.,aspect/1.417))+.5;
          float matte=step(max(abs(pos.x-.5),abs(pos.y-.5)),.5);
          vec3 movie=program>0.?pow(max(texture2D(film,clamp(pos,0.,1.)).rgb,vec3(0.)),vec3(2.13)):vec3(.021,.099,.115)*(.45+.55*sin(st.y*336.));
          float duty=1.-.048*sin(6.283*st.y*352.)*(1.-smoothstep(.0015,.004,fwidth(st.y)));
          color=drive*(vec3(.009,.012,.016)+1.57*movie*matte*duty*(1.-.26*dot(x,x))+.033*exp(-86.*pow(abs(x.x+x.y*.6+.38),2.)));
          alpha=min(.975,drive*1.3);
        }
        float ghost=night*(1.-smoothstep(.015,.31,drive));
        if(ghost>.001){
          // Borrow only the clear ocean and star band from the nz night plate.
          // The slight curvature and eye shift keep the glint on the glass.
          vec2 x=st-.5;
          vec2 q=vec2(.497+offset,.367)-x*vec2(.165,.15)*(1.+.23*dot(x,x))+shift.xy*.29;
          vec3 sky=(exp2(texture(room,vec3(q,2.)).rgb*11.000704)-1.)/128.;
          float a=ghost*(.085+.09*dot(x,x))*(.4+.6*smoothstep(.04,.74,st.y));
          color=mix(color,sky*vec3(.68,.85,1.),a/(alpha+a));
          alpha+=a;
        }
        gl_FragColor=vec4(color,display.a*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  const o=new T.Mesh(convexTube(points,sag),m);o.renderOrder=-2;scene.add(o)
  function paint(){
    ctx.clearRect(0,0,512,360)
    ctx.save();ctx.beginPath();ctx.roundRect(0,0,512,360,16);ctx.clip()
    ctx.fillStyle='#142531';ctx.fillRect(0,0,512,360)
    const drawn=window.NatsukageRoom?.crtAPI?.paint(isMain,ctx,{bg,player,audio,bins,page})
    if(!drawn&&isMain){
      if(bg.naturalWidth)ctx.drawImage(bg,0,0,512,360)
      ctx.fillStyle='#fff4e5eb';ctx.fillRect(19,250,474,93)
      ctx.fillStyle='#482721';ctx.font='bold 18px serif';ctx.fillText(site.caption+'　　'+String(page+1).padStart(2,'0')+' / '+site.lines.length,37,284)
      ctx.font='600 23px "Microsoft YaHei",sans-serif';ctx.fillStyle='#34232b'
      ctx.fillText(site.lines[page],37,321,404)
      ctx.fillText('▾',460,324)
    }else if(!drawn){
      ctx.fillStyle='#95daca';ctx.font='20px monospace'
      ctx.fillText(audio.paused?'AUX  /  STANDBY':'AUX  /  PLAY',35,59)
      for(let i=0;i<56;i++){
        const band=1+i+Math.floor(.052*i*i)
        const h=audio.paused?2:Math.pow(bins[band]/255,2)*124+1
        ctx.fillStyle=h>90?'#fff3c0':'#95daca';ctx.fillRect(36+i*8,184-h,5,2*h)
      }
      ctx.fillText('L   ▏▏▏     STEREO    ▏▏▏   R',36,332)
    }
    ctx.fillStyle='#1b20342b';for(let y=0;y<360;y+=4)ctx.fillRect(0,y,512,1)
    const rim=ctx.createRadialGradient(256,174,122,256,174,301)
    rim.addColorStop(0,'#00000000');rim.addColorStop(.86,'#0b112525');rim.addColorStop(1,'#1714238f')
    ctx.fillStyle=rim;ctx.fillRect(0,0,512,360)
    const gleam=ctx.createLinearGradient(0,0,75,87)
    gleam.addColorStop(0,'#fffde8a1');gleam.addColorStop(.56,'#fff5e320');gleam.addColorStop(1,'#f7e4d100')
    ctx.fillStyle=gleam;ctx.fillRect(0,0,512,360)
    ctx.restore()
    texture.needsUpdate=true
  }
  paint()
  const draw=(on,redraw)=>{o.visible=on>.008||lights.night.value>.001;if(redraw&&o.visible)paint()}
  draw.screen=o
  return draw
}

async function init(){
  const [meta,posters]=await Promise.all([readScene(),fetchOK('./gallery/posters.json?v=7.4').then(r=>r.json())])
  if(posters.rear?.id!==meta.gameWall?.rear||posters.board.length!==10||posters.board.some((p,i)=>p.id!==meta.prints[i]?.id))
    throw Error('请同时更新海报与场景数据')
  meta.posterCards=posters.board
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.02,20)
  const renderer=new T.WebGLRenderer({canvas:view,alpha:false,stencil:true,antialias:true,powerPreference:mobile?'low-power':'high-performance'})
  renderer.toneMapping=T.AgXToneMapping;renderer.toneMappingExposure=1.08
  const opening=await firstFrame(meta,progress,mobile)
  const origin=vec(meta.origin),shift=V(),axes=new T.Matrix3(),lens=new T.Vector2()
  const [tl,tr,br]=meta.quads.window
  const uniforms={
    ...fxUniforms,orgelGlow:{value:0},...filmPlate(T,opening.light),
    filmStrength:{value:0},filmTime:{value:0},twilight:{value:-1},windowOpen:{value:1},
    seatedFan:{value:0},curtains:{value:new T.Vector2()},
    viewportHeight:{value:1},
    aperture:{value:new T.Vector4(.5*(tr[0]-tl[0]),br[1],tr[1],tr[2])},
    sunSlope:{value:new T.Vector2(...(meta.sunSlope||[.2843,.385]))},
  }
  for(const [k,value] of Object.entries({shift,eye:origin,axes,lens,clipRange:new T.Vector2(camera.near,camera.far),farDepth:meta.depthFar,...ui,gal:0}))uniforms[k]={value}
  const stream=createStream({renderer,view,meta,camera,uniforms,opening,mobile,still,wake,notify})
  const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines:{ROOM_INSETS:stream.slots,...(mobile?{LITE:1}:{})}})
  const pano=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  pano.name='room-probe'
  pano.frustumCulled=false;pano.renderOrder=-20;scene.add(pano)
  const drawMain=monitor(scene,meta.quads.main,true,meta.crtSag.main,uniforms),drawSub=monitor(scene,meta.quads.sub,false,meta.crtSag.sub,uniforms)

  const board=createBoard(scene,meta,uniforms,renderer)
  const updateShelf=shelfInk(scene,meta,uniforms,renderer)
  const updatePrint=bedsideInk(scene,meta.quads.rearPrint,posters.rear,uniforms,
    stream.clips.find(p=>p.key==='detail-print'))
  const panels=meta.artbooks.extraPanels.map(points=>['artbooks',points])
  const extra=Object.entries(meta.hitSurfaces).flatMap(([id,list])=>list.map(quad=>[id,quad]))
  // Sliding leaves and the wind bell are picked on their actual moving faces.
  const hits=Object.entries(meta.quads).concat(panels,extra).filter(([id])=>!['window','door','windchime','cdstack','keyboard','tea','stormglass'].includes(id)).map(([name,points])=>{
    const m=new T.Mesh(quad(points),new T.MeshBasicMaterial({side:T.DoubleSide}))
    m.name=name;return m
  })
  // The room camera sees the same three surfaces exported by each hardback.
  // Keep them out of ordinary room picking until we are at the reading stack.
  const pickPaper=new T.MeshBasicMaterial({side:T.DoubleSide})
  const bookHits=meta.artbooks.volumes.flatMap((v,i)=>Object.values(v.panels).map(points=>{
    const sheet=new T.Mesh(quad(points),pickPaper)
    sheet.name='book:'+i
    labels[sheet.name]=v.title+' · 取出翻阅'
    return sheet
  }))
  let mx=0,my=0,yaw,pitch,fov,drag,active=0
  function wake(){active=performance.now()+1200}
  let preset=null,manual=false,covered=false,flight=null,refresh=false
  const transitionMs=380
  function aim(c){
    const middle=c.id==='rest'?V(0,-.37,1.79):(featured?featured.position.clone():
      meta.quads[c.target].reduce((sum,p)=>sum.add(vec(p)),V()).multiplyScalar(.25)).sub(origin)
    let y=Math.atan2(middle.x,-middle.z)
    let p=Math.atan2(middle.y,Math.hypot(middle.x,middle.z))
    const aspect=innerWidth/innerHeight
    let angle=aspect<1?c.mobile:c.fov
    if(c.id==='home'){
      y=aspect<1?.116:.066;p=-.112
      // Keep the front keys and the curtain rod inside the same seated view.
      if(aspect>=1){
        // Keep the lamp in view on 4:3 displays and stop before the left
        // speaker reaches the desktop frame on ultrawide monitors.
        const degrees=span=>T.MathUtils.radToDeg(2*Math.atan(span/aspect))
        angle=Math.min(degrees(2.04),T.MathUtils.clamp(degrees(1.55),87,104))
        if(aspect<1.2)y=T.MathUtils.lerp(-.017,.066,(aspect-1)/.2)
      }
    }
    if(c.id==='artbooks'){
      // Include the reading stack and the last cover on both portrait and landscape displays.
      y-=.032
      p-=.008
      angle=Math.max(19,2*T.MathUtils.radToDeg(Math.atan(.293/aspect)))
    }
    if(c.id==='scope')angle=Math.max(20,2*T.MathUtils.radToDeg(Math.atan(.143/aspect)))
    if(c.id==='rearPrint'){
      y+=.008
      angle=Math.max(20,2*T.MathUtils.radToDeg(Math.atan(.306/aspect)))
    }
    if(c.id==='console'){
      // Centre the seated view on the recessed row, including all four layers.
      y-=.021;p+=.023
      angle=Math.max(19,2*T.MathUtils.radToDeg(Math.atan(.344/aspect)))
    }
    if(c.id==='shelf'){y=-Math.PI/2+.055;p=.048}
    if(c.id==='rest'){y=Math.PI;p=-.292}
    if(c.id==='vinyl'){y=Math.PI/2+.071;p=-.139}
    if(c.id==='gallery'&&!featured){
      const framed=board.frame(origin,aspect)
      y=framed.yaw;p=framed.pitch;angle=framed.fov
    }
    if(c.id==='standees'||c.id==='badges'){
      angle=Math.max(c.id==='standees'?24:19,T.MathUtils.radToDeg(2*Math.atan((c.id==='standees' ? .558 : .505)/aspect)))
    }
    if(featured)angle=board.printFov(featured,y,p,aspect)
    return {yaw:y,pitch:p,fov:angle}
  }
  const start=aim(channels.find(c=>c.id==='home'))
  yaw=start.yaw;pitch=start.pitch;fov=start.fov
  const detailBack=$('#detailBack'),browseBooks=$('#browseBooks')
  let study=null
  function resetStudy(){
    study=null;detailBack.hidden=browseBooks.hidden=true;delete view.dataset.detail
  }
  function leaveStudy(){
    if(!study)return false
    const previous=study.previous
    previous.yaw=yaw+Math.atan2(Math.sin(previous.yaw-yaw),Math.cos(previous.yaw-yaw))
    resetStudy();flight=null;manual=false;preset=previous;clear()
    return true
  }
  function inspect(key){
    if(key===study?.key){leaveStudy();return}
    const item=treasures[key]
    const previous=study?.previous||{yaw,pitch,fov}
    study={key,previous};view.dataset.detail=key
    const target=aim({id:key,target:key,fov:item.fov,mobile:key==='badges'?92:key==='ramune'?51:item.fov+10})
    target.yaw=yaw+Math.atan2(Math.sin(target.yaw-yaw),Math.cos(target.yaw-yaw))
    manual=false;flight=null;preset=target;clear()
    browseBooks.hidden=key!=='artbooks'
    detailBack.hidden=false;detailBack.textContent='← 返回原视角　/　'+item.title
  }
  detailBack.onclick=leaveStudy
  browseBooks.onclick=()=>openArtbook(0)
  function moveTo(c,transition){
    window.NatsukageRoom?.keepsakesAPI?.close(false)
    resetStudy()
    clear();drag=null;manual=false;mx=my=0
    if(transition==='enter'||transition==='exit')covered=transition==='enter'
    if(c.id==='gallery')board.load(featured?.userData.item.id)
    const target=aim(c)
    if(covered)target.fov=Math.max(14,target.fov-10)
    target.yaw=yaw+Math.atan2(Math.sin(target.yaw-yaw),Math.cos(target.yaw-yaw))
    if(transition||covered){
      preset=null
      flight={start:performance.now(),duration:still||!transition?0:transition==='print'?520:transition==='board'?480:transitionMs,
        yaw,pitch,fov,gal:uniforms.gal.value,target,
        light:covered?1:c.id==='gallery'?(featured ? .96 : .87):channel().id==='vinyl' ? .54:0}
    }else{flight=null;preset=target}
    wake()
  }
  function takeOver(){bridge.api.fxAPI?.cancelBed?.();manual=true;preset=null;flight=null;wake()}
  let nativeScale=mobile?1:Math.min(devicePixelRatio,2)
  let scale=nativeScale,lastAdjustment=0
  function resize(){
    const ratio=Math.min(scale,Math.sqrt((mobile?1050000:6800000)/(innerWidth*innerHeight)))
    if(Math.abs(renderer.getPixelRatio()-ratio)>1e-5)renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth,innerHeight,false)
    uniforms.viewportHeight.value=view.height
    camera.aspect=innerWidth/innerHeight;wake()
  }
  resize();addEventListener('resize',()=>{
    scale=nativeScale=mobile?1:Math.min(devicePixelRatio,2)
    resize()
    if(!manual&&!bridge.api.keepsakesAPI?.active&&!study)moveTo(channel())
  })
  const ray=new T.Raycaster()
  // The telescope's enclosing rectangle overlaps the weather glass. Only
  // accept rays near the actual diagonal tube, its bearing or a tripod leg.
  const scope=meta.scope
  const bearing=vec(scope.base).lerp(vec(scope.pivot),.56)
  const scopeParts=[
    [vec(scope.objective),vec(scope.eyepiece),.047],
    [vec(scope.pivot),bearing,.039],
    ...scope.feet.map(p=>[bearing,vec(p),.019])
  ]
  const overTelescope=()=>scopeParts.some(([a,b,r])=>ray.ray.distanceSqToSegment(a,b)<r*r)

  // Only cast at the individual cartons after the cupboard itself was hit.
  function gamePanel(g){
    const panel=new T.Mesh(quad(g.quad),new T.MeshBasicMaterial({side:T.DoubleSide}))
    panel.name='box:'+g.id
    labels[panel.name]=g.title+' · 取出查看'
    return panel
  }
  const sleeveTargets=meta.library.filter(g=>g.quad).map(gamePanel)
  const consoleTargets=meta.consoleCases.map(gamePanel)
  function distance(point){
    const v=point.clone().sub(origin)
    const face=faces.reduce((best,f)=>v.dot(vec(meta.faces[f].forward))>v.dot(vec(meta.faces[best].forward))?f:best,'nz')
    const frame=meta.faces[face],z=v.dot(vec(frame.forward)),n=uniforms.depthMaps.value.image.width
    const texel=x=>Math.max(0,Math.min(n-1,Math.floor((x*.5+.5)*n)))
    const x=texel(v.dot(vec(frame.right))/z),y=texel(-v.dot(vec(frame.up))/z)
    const i=2*((faces.indexOf(face)*n+y)*n+x),bytes=uniforms.depthMaps.value.image.data
    return (bytes[i]+bytes[i+1]*256)*meta.depthFar/65535
  }
  // A fast visitor can click a spine while the catalogue is still arriving.
  // Cancel that intent on the next gesture, never steal a later inspection.
  let queuedPrint
  for(const event of ['wheel','keydown','hashchange','contextmenu'])window.addEventListener(event,()=>{queuedPrint=null})
  function openPrint(key,source){
    const take=()=>{
      if(queuedPrint!==take)return
      queuedPrint=null
      if(bridge.api.inspectAPI?.active)return
      if(key.startsWith('book:'))openArtbook(Number(key.slice(5)))
      else bridge.api.casesAPI.openGame(key.slice(4),source)
    }
    queuedPrint=take
    if(bridge.api.casesAPI)take()
    else notify('正在展开收藏目录…')
  }
  let railHit=null,screenUV=null
  function pick(e){
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    screenUV=railHit=null
    const runtime=bridge.pick(ray,distance)
    // These small physical contacts are depth checked by the room picker.
    if(runtime&&/^(rightLamp|rightWashi|snooze[0-3]|musicbox|newRamune)$/.test(runtime.id))return runtime.id
    const veil=bridge.api.curtainAPI?.hit(ray,distance)
    const intersections=ray.intersectObjects(hits,false).filter(h=>{
      const id=h.object.name
      if(id==='planetarium'||id==='postersTop'||bridge.replaced(id)||(id==='scope'&&!overTelescope()))return false
      return h.point.distanceTo(origin)<=distance(h.point)+.092
    })
    const first=intersections[0]
    if(first?.object.name==='calendar')screenUV=first.uv
    const find=test=>intersections.find(h=>test(h.object.name))
    let hit=first
    if(hit?.object.name==='main'||hit?.object.name==='sub'){
      const screen=hit.object.name==='main'?drawMain.screen:drawSub.screen
      screenUV=ray.intersectObject(screen,false)[0]?.uv||hit.uv
    }
    if(hit?.object.name==='shelf'){
      hit=find(k=>meta.hotspotParents[k]||['badges','standees','ramune','gachapon','postersTop'].includes(k))||hit
    }
    if(hit&&['standees','badges'].includes(hit.object.name))
      hit=find(k=>meta.hotspotParents[k]===hit.object.name)||hit
    if(hit?.object.name==='clock')hit=find(k=>k==='clockScreen')||hit
    if(study?.key==='artbooks'||(fov<45&&Math.sin(yaw)>.38)){
      const leaf=ray.intersectObjects(bookHits,false)[0]
      if(leaf&&(!hit||hit.object.name==='artbooks'||hit.distance>leaf.distance)&&leaf.point.distanceTo(origin)<distance(leaf.point)+.09)hit=leaf
    }
    // Select each physical copy directly, even at desk / vinyl channel
    // distance. The cabinet-wide quad is only a fallback in the gaps.
    if(ray.ray.direction.x>.20){
      const box=ray.intersectObjects(consoleTargets,false)[0]
      if(box&&(!hit||hit.object.name==='console'||hit.distance>=box.distance-.002)&&box.point.distanceTo(origin)<distance(box.point)+.046)hit=box
    }
    if(veil&&(!hit||veil.distance<hit.distance)&&(!runtime||veil.distance<runtime.dist)){
      railHit=veil
      return veil.id
    }
    if(runtime&&(!hit||runtime.id==='planetarium'||(hit.object.name==='ramune'&&/^(?:soda|marble)[0-3]$/.test(runtime.id))||hit.object.name==='shelf'||
      (hit.object.name==='badges'&&/^badge\d\d$/.test(runtime.id))||runtime.dist<hit.distance+.021))return runtime.id
    if(ray.ray.direction.y<-.31&&ray.ray.direction.z<-.23){
      const key=bridge.api.keyboardAPI?.hit(ray,distance)
      if(key)return key
    }
    const parts=bridge.api.partAPI
    const panel=parts?.railHit?.(ray,distance)
    if(panel&&(!hit||panel.distance<hit.distance))railHit=panel
    // A visible bell or paper strip can be tapped through clear glass.
    // Timber takes precedence, and a drag still slides or wipes the pane.
    if(!hit&&(!railHit||railHit.glass)&&ray.ray.direction.z<-.5){
      const bell=parts?.getPart('windchime')
      const bellHit=bell&&ray.intersectObject(bell,true)[0]
      if(bellHit&&bellHit.point.distanceTo(origin)<distance(bellHit.point)+.01)return 'windchime'
      if(!railHit)return bridge.api.sceneryAPI?.target?.(ray,distance)||''
    }
    if(railHit)return railHit.id
    if(!hit)return ''
    if(hit.object.name==='shelf'||hit.object.name==='lamp'){
      const carton=ray.intersectObjects(sleeveTargets,false)[0]
      if(carton&&carton.point.distanceTo(origin)<distance(carton.point)+.044)return carton.object.name
    }
    if(hit.object.name==='gallery'){
      const art=ray.intersectObjects(board.sheets,false)[0]
      return art?.object.name||'gallery'
    }
    return hit.object.name
  }
  const tip=$('#tip')
  function focusView(y,p,f=48){
    if(covered||![y,p,f].every(Number.isFinite))return false
    resetStudy();flight=null;manual=false;drag=null;mx=my=0
    preset={yaw:yaw+Math.atan2(Math.sin(y-yaw),Math.cos(y-yaw)),pitch:T.MathUtils.clamp(p,-1.55,1.55),fov:T.MathUtils.clamp(f,7,104)}
    clear();return true
  }
  const bridge=createRoom({scene,camera,renderer,meta,lightUniforms:uniforms,player,notify,focusView,wake})
  bridge.api.crtSurface=drawMain.screen.material.uniforms
  function clear(){bridge.hover('');tip.hidden=true;hover='';view.style.cursor='grab';wake()}
  // Start rendering behind the opaque loading screen to warm the GPU.
  function resetPointer(){
    if(drag?.wipe)bridge.api.sceneryAPI?.endWipe()
    if(drag?.panel?.i!=null)bridge.api.curtainAPI.release(drag.panel.i)
    if(drag&&view.hasPointerCapture(drag.id))view.releasePointerCapture(drag.id)
    drag=null;clear()
  }
  bindInteraction(bridge.api,{
    cancel:resetPointer,hideMenu,backUI,study:()=>!!study,
    take:()=>{resetPointer();flight=preset=null;manual=true},
    backFocus:()=>leaveStudy()||retreat()
  })

  camera.position.copy(origin);camera.rotation.set(pitch,-yaw,0,'YXZ')
  camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const seedFov=Math.tan(fov*Math.PI/360)
  lens.set(seedFov*camera.aspect,seedFov)
  axes.setFromMatrix4(camera.matrixWorld)
  drawMain(uniforms.crt.value,true);drawSub(uniforms.crt.value,true)
  renderer.render(scene,camera)
  view.dataset.resolution=String(meta.sizes[0])
  view.dataset.depthResolution=String(meta.sizes[0])
  const loading=$('#loading')
  progress(20,'准备阁楼…')
  bindUI(moveTo,()=>{
    if(!bridge.api.crtAPI?.tap('main'))page=(page+1)%site.lines.length
    dirty=true;wake()
  },board.sheets)
  // Optional preview links set a first framing only. Drag, wheel and
  // channel changes keep their normal behaviour and never change the eye.
  const framing=new URLSearchParams(location.search).get('look')
  const previews={
    orgel:[[.946,.952,-1.117],20,29],comb:[[.944,.809,-1.111],7.1,17.6],
    hifi:[[.675,.18,-.883],39,58],tubes:[[-1.424,2.185,-.504],21.2,62],
    rightSwitch:[[1.714,1.175,.727],16,21],
    speaker:[[1.184,.839,-.706],29,46],
    tea:[[.672,.824,-1.209],14,21],peripherals:[[.813,.812,-1.202],23,49],
    soda:[[-1.448,.572,-.360],14,44],august:[[1.7,1.848,-1.379],24,40],
    stormglass:[[-.8066,1.104,-1.832],14.3,25],chime:[[.33639,1.711,-2.093],22,36],
    ivy:[[.691,1.075,-1.819],14.5,25],upright:[[-.484,.810,-1.354],12.2,22],crate:[[.808,.282,.675],25,43],
    ost:[[-.565,.777,-1.355],13,22],keys:[[-.14389,.768,-1.04416],26,75],op:[[.089,1.051,-1.327],33,64],
    dvd:[[.58,.764,-1.044],24,49],fan:[[-1.178,.953,1.55],22,32],
    lpLeft:[[1.163,.362,-.627],25,33],lpRight:[[1.16,.361,.692],24,35],
    bedding:[[-.21,.41,1.348],64,88],coil:[[1.195,.94,-1.166],20,29],
    cabinet:[[1.175,.30,-.092],52,85],display:[[-1.376,1.364,-.329],47,76],
    spines:[[-1.394,.903,-.391],12,24],artbook:[[1.39,.904,-1.47],12,28],
    posters:[[-1.50,2.17,-.327],57,94],desk:[[-.397,1.10,-1.33],61,74],
    radio:[[1.19,.695,-.15],43,87],door:[[.787,1.02,1.774],62,76],
    ac:[[-.826,2.17,1.71],20,52],window:[[-.07,1.51,-1.907],52,72],
    planetarium:[[-1.28,.823,1.36],34,52]
  }
  if(!covered&&Object.hasOwn(previews,framing)){
    const [at,wide,tall]=previews[framing],q=vec(at).sub(origin)
    focusView(Math.atan2(q.x,-q.z),Math.atan2(q.y,Math.hypot(q.x,q.z)),innerWidth<innerHeight?tall:wide)
  }
  view.onpointerleave=()=>{mx=my=0;clear()}
  view.onpointerdown=e=>{
    if(bridge.api.inspectAPI?.active||document.body.dataset.caseCatalog)return
    if(!e.isPrimary||e.button!==0)return
    queuedPrint=null
    view.setPointerCapture(e.pointerId)
    const room=bridge.api
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false,started:e.timeStamp,modal:!!room.fxAPI?.modal}
    if(!drag.modal&&!room.keepsakesAPI?.active){
      const picked=pick(e)
      const secondTap=room.curtainAPI?.repeatHit(e)
      if(secondTap)railHit=secondTap
      const target=secondTap?.id||picked
      drag.chime=target==='windchime'
      if(target.startsWith('key:'))room.keyboardAPI.holdPointer(target.slice(4),e.pointerId)
      if(railHit){
        takeOver()
        drag.panel=railHit
        if(railHit.i!=null)drag.slide=room.curtainAPI.grab(railHit.i,ray)
        else if(railHit.glass&&room.sceneryAPI?.status.wet>.04)drag.wipe=true
        else drag.slide=room.partAPI.grabRail(railHit,ray)
      }
    }
    clear();view.style.cursor=drag.wipe?'crosshair':drag.slide?'ew-resize':'grabbing'
  }
  function movePanel(e){
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    if(drag.wipe)bridge.api.sceneryAPI?.wipe(ray,distance)
    else drag.slide?.(ray)
    wake()
  }
  view.onpointermove=e=>{
    if(bridge.api.inspectAPI?.active)return
    if(!e.isPrimary||(drag&&drag.id!==e.pointerId))return
    wake()
    if(drag){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(drag.panel||drag.modal){
        if(!drag.moved&&Math.hypot(dx,dy)<clickRadius)return
        drag.moved=true
        if(drag.panel)movePanel(e)
        return
      }
      if(!drag.moved){
        if(Math.hypot(dx,dy)<clickRadius)return
        takeOver();drag.moved=true;drag.yaw=yaw;drag.pitch=pitch
      }
      // A pinhole camera, free yaw, clamped pitch. Drag targets follow the
      // angular span of the current lens, with light damping in tick().
      const unit=2*Math.tan(fov*Math.PI/360)/innerHeight
      drag.aimYaw=drag.yaw-dx*unit
      drag.aimPitch=T.MathUtils.clamp(drag.pitch+dy*unit,-1.55,1.55)
    }else{
      mx=e.clientX/innerWidth*2-1;my=1-e.clientY/innerHeight*2
      if(bridge.api.fxAPI?.modal){clear();view.style.cursor='pointer';return}
      hover=pick(e);bridge.hover(hover)
      if(railHit?.glass&&e.pointerType==='mouse'&&!e.buttons)bridge.api.sceneryAPI?.wipe(ray,distance)
      // Touch has no hover state. Keep the selected piece's caption and
      // the top tools clear of redundant, pinned pointer labels.
      tip.hidden=!hover||e.pointerType==='touch'||e.clientY<56||hover===bridge.api.keepsakesAPI?.active
      const mist=railHit?.glass&&bridge.api.sceneryAPI?.status.wet>.04
      view.style.cursor=mist?'crosshair':railHit?'ew-resize':hover?'pointer':'grab'
      const art=board.find(hover)
      const hint=art===featured?'查看高清原图':channel().id==='gallery'?'点击凑近查看':'点击凑近画板'
      const crtHint=hover==='main'&&bridge.api.discAPI?.status.phase!=='idle'?'DVD-ROM · 继续 / 暂停':(hover==='main'||hover==='sub')&&bridge.api.crtAPI?.hover?.(hover,screenUV)
      const railHint=hover==='windchime'?'轻拨玻璃风铃':railHit?.glass&&(mist?'轻轻划过玻璃擦雾 · 拖木框推窗':'横拖推窗 · 轻点木框开合')
      tip.textContent=crtHint||railHint||bridge.api.sceneryAPI?.hint?.(hover)||bridge.name(hover)||(art?art.userData.item.title+' · '+hint:(study?.key===hover?'返回原视角':labels[hover])||'')
      if(!tip.hidden){
        const x=Math.max(6,Math.min(innerWidth-tip.offsetWidth-8,e.clientX+15))
        tip.style.transform='translate('+x+'px,'+Math.max(4,e.clientY-44)+'px)'
      }
    }
  }
  view.onpointerup=e=>{
    if(bridge.api.inspectAPI?.active){drag=null;clear();return}
    if(!e.isPrimary||e.button!==0)return
    if(drag?.id!==e.pointerId)return
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=clickRadius){
      view.onpointermove(e)
    }
    if(drag?.panel&&(!drag.chime||drag.moved)){
      if(drag.panel.i!=null){
        if(drag.moved)movePanel(e)
        bridge.api.curtainAPI.release(drag.panel.i)
        if(!drag.moved)bridge.api.curtainAPI.tap(drag.panel.i,e.timeStamp,e)
      }else if(drag.moved){
        movePanel(e)
        if(!drag.wipe)bridge.api.partAPI.releaseRail(drag.panel.id)
      }else if(!drag.panel.glass&&e.timeStamp-drag.started<340)bridge.api.partAPI.railTap(drag.panel.id,e.timeStamp)
      if(drag.wipe)bridge.api.sceneryAPI?.endWipe()
      drag=null;clear();return
    }
    if(drag?.modal&&drag.moved){drag=null;clear();return}
    if(drag&&!drag.moved){
      // The swinging strip can leave the pointer between down and up.
      const key=drag.chime?'windchime':pick(e),art=board.find(key)
      const {fxAPI:fx,crtAPI:crt}=bridge.api
      if(bridge.api.keepsakesAPI?.active&&!bridge.api.keepsakesAPI.has(key)){
        bridge.api.keepsakesAPI.close();drag=null;clear();return
      }
      if(fx?.tap?.(key,e,screenUV,ray)||drag?.modal||fx?.modal||
        (key==='main'&&bridge.api.discAPI?.tap())||((key==='main'||key==='sub')&&crt?.tap(key,e,screenUV))){
        dirty=true;drag=null;clear();return
      }
      if(key==='calendar'&&bridge.api.eggsAPI?.calendar(screenUV)){
        drag=null;clear();return
      }
      const parent=meta.hotspotParents[key]
      if(bridge.overridden(key)&&bridge.click(key)){}
      else if(parent&&['badges','standees'].includes(parent)&&study?.key!==parent)inspect(parent)
      else if(!bridge.overridden(key)&&bridge.click(key)){}
      else if(key.startsWith('box:')){
        const source=ray.ray.direction.x>0?'console':'library'
        openPrint(key,source)
      }
      else if(key.startsWith('book:'))openPrint(key)
      else if(!key&&channel().id==='gallery')retreat()
      else if(key==='windchime'){
        bridge.api.partAPI?.toggle(key)
        if(study?.key!==key&&channel().id!=='gallery')inspect(key)
      }
      else if(study&&(!key||key===study.key&&key!=='gachapon'))leaveStudy()
      else if(key==='gachapon'){
        if(study?.key!=='gachapon')inspect(key)
        bridge.api.partAPI?.toggle(key)
      }
      else if(treasures[key]&&channel().id!=='gallery'){
        inspect(key)
      }
      else if(art)action('gallery',art)
      else action(key)
    }
    if(drag?.moved)preset={yaw:drag.aimYaw,pitch:drag.aimPitch,fov}
    drag=null;clear()
  }
  view.onpointercancel=resetPointer
  view.onlostpointercapture=e=>{if(drag?.id===e.pointerId)resetPointer()}
  view.onwheel=e=>{
    if(bridge.api.inspectAPI?.active)return
    if(drag||bridge.api.fxAPI?.modal){e.preventDefault();return}
    const from=manual&&preset?preset.fov:fov
    takeOver()
    const minAngle=Math.min(featured?10:Math.abs(Math.sin(yaw))>.45?9:14,treasures[study?.key]?.fov??14,bridge.api.keepsakesAPI?.active?7:14)
    preset={yaw,pitch,fov:T.MathUtils.clamp(from+e.deltaY*(e.deltaMode===1 ? .94 : .032),minAngle,104)}
    e.preventDefault()
  }
  let last=0,updateSound=0,slow=0,subWasPlaying=false
  function tick(now){
    requestAnimationFrame(tick)
    const busy=now<active||!!drag||!!preset||bridge.api.inspectAPI?.active||bridge.api.puzzleAPI?.active
    // Keep the composited canvas and GPU resources alive. Audio runs independently.
    if(document.hidden)return
    if((mobile||still)&&covered&&!flight&&!refresh)return
    if((mobile||still)&&!flight&&!refresh&&!busy&&now-last<1000/(still?20:30)-1)return
    refresh=false
    const elapsed=now-last
    // A long manual drag may temporarily shed pixels. Never leave the final
    // still frame at a degraded scale because the network or GPU was busy.
    const orbiting=drag?.moved&&!drag.panel&&!drag.modal
    if(mobile||orbiting){
      if(!flight&&!stream.loading&&busy&&elapsed>26&&elapsed<120)slow++
      if(slow>24&&scale>.75&&now-lastAdjustment>=840){
        scale=Math.max(.75,scale*.85);resize();slow=0;lastAdjustment=now
      }
    }else{
      slow=0
      if(scale<nativeScale&&!preset&&!flight){scale=nativeScale;resize();lastAdjustment=now}
    }
    last=now
    const ease=1-Math.exp(-.007*Math.min(elapsed,100))
    let travelLight=null
    if(orbiting){
      const a=still?1:1-Math.exp(-.043*elapsed)
      yaw+=(drag.aimYaw-yaw)*a;pitch+=(drag.aimPitch-pitch)*a
    }else if(flight){
      const f=flight
      const t=f.duration?T.MathUtils.clamp((now-f.start)/f.duration,0,1):1
      const k=t*t*(3-2*t)
      yaw=T.MathUtils.lerp(f.yaw,f.target.yaw,k)
      pitch=T.MathUtils.lerp(f.pitch,f.target.pitch,k)
      fov=T.MathUtils.lerp(f.fov,f.target.fov,k)
      travelLight=T.MathUtils.lerp(f.gal,f.light,k)
      if(t===1)flight=null
    }else if(preset){
      const alpha=still?1:1-Math.exp(-(manual ? .016 : .0068)*Math.min(elapsed,120))
      yaw+=(preset.yaw-yaw)*alpha
      pitch+=(preset.pitch-pitch)*alpha
      fov+=(preset.fov-fov)*alpha
      if(Math.max(Math.abs(yaw-preset.yaw),Math.abs(pitch-preset.pitch),Math.abs(fov-preset.fov)/100)<.00035){
        yaw=preset.yaw;pitch=preset.pitch;fov=preset.fov;preset=null
      }
    }
    if(queuedPrint&&bridge.api.casesAPI)queuedPrint()
    const close=channel().id==='gallery'
    const cinema=bridge.api.cinemaAPI??{frame(){},x:0,y:0,push:0,night:ui.night,lamp:ui.lamp}
    const dt=Math.min(.1,elapsed*.001)
    cinema.frame(now,dt,mx,my,fov,mobile||!!drag||close||covered||!!study||!!flight||!!preset)
    const lean=.42*Math.PI/180
    camera.rotation.set(pitch+lean*cinema.y,-yaw-lean*cinema.x,0,'YXZ')
    const parallax=close&&!drag&&!bridge.api.inspectAPI?.active&&!featured&&!mobile&&!still
    const targetShift=parallax?V(mx*.004,my*.003,-.011):V(cinema.x*.008,cinema.y*.005,0)
    shift.lerp(targetShift.applyQuaternion(camera.quaternion),ease)
    camera.position.copy(origin).add(shift)
    camera.fov=fov+cinema.push;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const half=Math.tan(camera.fov*Math.PI/360)
    lens.set(half*camera.aspect,half)
    axes.setFromMatrix4(camera.matrixWorld)
    stream.update(now,elapsed,!!orbiting||!!preset||!!flight)
    const spectrum=now>updateSound
    if(spectrum){
      updateSound=now+50
      level=player.sample()
    }
    if(Math.sin(yaw)>.74&&!featured)board.load()
    const onBoard=hover==='gallery'||hover.startsWith('print-')
    const manualWall=bridge.api.fxAPI?.wallTarget
    const wallLight=manualWall??(covered||onBoard?1:close?(featured ? .96 : .87):channel().id==='vinyl' ? .54:0)
    for(const [k,v] of Object.entries({...ui,night:cinema.night,lamp:cinema.lamp,gal:wallLight})){
      const u=uniforms[k];u.value+=(v-u.value)*ease
    }
    if(travelLight!==null&&manualWall==null)uniforms.gal.value=travelLight
    const n=uniforms.night.value,time=still?0:now*.001
    const pulse=1+level*.056+.007*Math.sin(time*7.4)
    const on=uniforms.crt.value
    uniforms.crt.value=on*pulse
    drawMain(uniforms.crt.value,dirty||spectrum&&!!bridge.api.crtAPI);dirty=false
    drawSub(uniforms.crt.value,spectrum&&(!!bridge.api.crtAPI||!audio.paused||level>0||subWasPlaying));if(spectrum)subWasPlaying=!audio.paused
    renderer.toneMappingExposure=1.08+.04*n
    updatePrint(yaw,ease)
    updateShelf(yaw,ease,pitch,hover,bridge.api.collectiblesAPI?.current)
    board.update(hover,featured,ease)
    bridge.tick(Math.min(.1,elapsed*.001),{time:now*.001,channel:channel().id,hover,level,paused:audio.paused,study:study?.key||null,yaw,pitch,fov})
    if(!bridge.api.puzzleAPI?.render()&&!bridge.api.inspectAPI?.render())renderer.render(scene,camera)
    if(bridge.api.photoAPI?.pending)bridge.api.photoAPI.capture()
    bridge.api.renderedFrames=(bridge.api.renderedFrames||0)+1
    if(spectrum||travelLight!==null){
      view.dataset.motion=flight?'moving':covered?'resting':'room'
      view.dataset.gal=uniforms.gal.value.toFixed(2)
      view.dataset.fov=fov.toFixed(2)
      view.dataset.yaw=yaw.toFixed(3)
      view.dataset.pitch=pitch.toFixed(3)
      view.dataset.signal=level.toFixed(3)
    }
    uniforms.crt.value=on
  }
  // Render the first material variants behind the loader before starting the 1.5s exposure.
  // Shader compilation on a cold GPU can take longer than the entire opening.
  tick(performance.now())
  await new Promise(resolve=>requestAnimationFrame(resolve))
  // The catalogue listens for the panorama, not for the later public reveal.
  // Waiting for it after the reveal would deadlock the record player.
  window.dispatchEvent(new Event('room-panorama'))
  const enter=$('#enterEarly')
  let skipped=false,assembled=false,light=0,done=false
  const stageKeys=new AbortController()
  function block(e){
    if(e.target===enter&&['Tab','Enter',' '].includes(e.key))return
    if(e.key==='Tab'&&!enter.hidden)enter.focus()
    if(!e.ctrlKey&&!e.metaKey&&!e.altKey)e.stopImmediatePropagation()
  }
  window.addEventListener('keydown',block,{capture:true,signal:stageKeys.signal})
  const shortcut=new Promise(resolve=>{
    enter.onclick=()=>{skipped=true;resolve()}
  })
  const patience=setTimeout(()=>{enter.hidden=false},8000)
  function meter(){
    if(done)return
    const {loaded,requested,live,total}=bridge.assembly
    const models=requested?loaded/requested:0
    const stage=!total?'准备阁楼…':assembled?'调整窗边光影…':
      models<.4?'安放桌前物件…':models<.85?'布置书架与唱片…':'检查房间互动…'
    progress(20+light*22+models*38+18*live/(total||1),stage)
  }
  const meterId=setInterval(meter,125)
  const installed=import('./addons/manifest.js').then(({install})=>bridge.start(install)).then(()=>{
    assembled=true;view.dataset.assembled='true'
    wake()
  })
  bg.src=textureURL('art/screen.webp')
  // Keep 2048 out of the way of the physical objects. A network stall
  // cannot indefinitely hold an already furnished room behind the curtain.
  const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
  const released=Promise.race([installed,shortcut])
  const streaming=stream.start(n=>{light=Math.min(1,light+1/(n*(mobile?2:1)))},()=>released)
  const furnished=installed.then(async()=>{
    const deadline=performance.now()+4500
    while(+view.dataset.resolution<Math.min(1024,+view.dataset.targetResolution)&&
          !view.dataset.streamError&&performance.now()<deadline)await nextFrame()
  })
  try{
    await Promise.race([furnished,shortcut])
  }finally{
    done=true;clearTimeout(patience);clearInterval(meterId)
    enter.hidden=true
  }
  if(!skipped)progress(100,'欢迎回来')
  else $('#load').textContent='正在进入…'
  // Let newly mounted meshes, textures and the first shader variants draw
  // before exposing the canvas. The opening move only starts at this point.
  wake()
  await nextFrame()
  await nextFrame()
  loading.style.opacity=0
  await Promise.all(loading.getAnimations().map(a=>a.finished.catch(()=>{})))
  stageKeys.abort();loading.remove()
  view.dataset.interactive='true'
  view.dataset.entry=skipped?'early':'furnished'
  bridge.api.cinemaAPI?.start()
  await installed
  if(location.hash==='#puzzle'&&!bridge.api.puzzleAPI?.active)bridge.api.eggsAPI?.route()
  await streaming

}
init().catch(e=>{
  console.error(e)
  if($('#load')){
    $('#load').textContent='连接中断，请重试'
    const retry=$('#enterEarly')
    retry.hidden=false;retry.textContent='重新加载';retry.onclick=()=>location.reload()
  }
  else notify('已保留预览清晰度')
})
