import {fetchWithRetry} from '../network.js'
// The hand, the source jacket and the occupied drive are separate states.
// A pending request only becomes physical when the held copy is home.
import {createDeskStack} from './desk-stack.js?v=8.7b10'
import {deskEditions,lightOptical} from './desk-jacket.js?v=8.7b10'
const catalogue=new URL('../discs.json',import.meta.url)
const url=p=>new URL(p,catalogue).href
const ease=v=>(v=Math.min(1,Math.max(0,v)),v*v*(3-2*v))
const stationary=new Set(['idle','playing','paused','blocked','ended'])
const loadedStates=new Set(['read','starting','playing','paused','blocked','ended'])
export function install(room){
  let ctx,T,drive,led,tray,hand,video,texture,signal,media,discUI,trayShadow
  let stack,stock,copies=[],rows=[]
  let state='idle',t=0,selection=0,loaded=null,pending=null,swap=null,resume=false
  let dead=false,transport=0,local='',localName='',returning=false
  const controller=new AbortController(),opt={signal:controller.signal},junk=[],unregister=[]
  const z0=.006,open=.142,plane=.7343
  const inHand=()=>copies.find(c=>c.key===hand.activeId)
  const find=ref=>typeof ref==='string'?copies.find(c=>c.row.id===ref||c.key===ref):copies[ref]
  function step(next){state=next;t=0;ctx.wake()}
  function lamp(value){led.material.emissive.setHex(value)}
  function shadow(w,d,x,z,receiver){
    const shade=new T.Mesh(new T.PlaneGeometry(w,d),new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{a:{value:.59}},
      vertexShader:'varying vec2 q;varying float worldZ;void main(){q=uv;worldZ=(modelMatrix*vec4(position,1.)).z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 q;varying float worldZ;uniform float a;
         void main(){
           vec2 p=abs(q-.5)*vec2(${w.toFixed(5)},${d.toFixed(5)});
           vec2 box=p-${receiver==='feet'?'vec2(.074,.081)':'vec2(.063,.070)'};
           float edge=length(max(box,0.))+min(max(box.x,box.y),0.);
           float k=${receiver==='feet'?`
              .45*(1.-smoothstep(-.005,.013,edge))+
              .35*(1.-smoothstep(-.005,.029,edge))+
              .22*(1.-smoothstep(.006,.023,distance(p,vec2(.066,.057))))`:
              '1.-smoothstep(-.014,.033,edge)'};
           // The opened tray travels beyond the desk's rounded front edge.
           gl_FragColor=vec4(.036,.012,.007,k*a*(1.-smoothstep(-.923,-.914,worldZ)));
         }`
    }))
    shade.rotation.x=-Math.PI*.5;shade.position.set(x,plane+.00014,z)
    ctx.scene.add(shade);junk.push(shade)
    shade.raycast=()=>{}
    if(receiver==='tray')return shade
    return shade.material.uniforms.a
  }
  function motor(span=.51,reading=false){
    const fx=ctx.player.effects
    if(!fx)return
    const c=fx.inside.context,start=c.currentTime
    for(const f of (reading?[79,162,485]:[96,625])){
      const o=c.createOscillator(),g=c.createGain()
      o.type=f>500?'sine':'triangle'
      o.frequency.setValueAtTime(f*.57,start);o.frequency.exponentialRampToValueAtTime(f*1.22,start+span*.54)
      o.frequency.exponentialRampToValueAtTime(f*.75,start+span)
      g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(f>300?.005:.026,start+.063)
      g.gain.linearRampToValueAtTime(0,start+span)
      o.connect(g).connect(fx.inside);o.onended=()=>{o.disconnect();g.disconnect()}
      o.start(start);o.stop(start+span+.01)
    }
    room.sfxAPI?.play('railEnd',.32,.3,span)
  }
  function choose(ref){
    const c=find(ref)
    if(!c||pending||!stationary.has(state))return false
    if(inHand())return hand.cycle(c.key)
    selection=c.index
    return true
  }
  function inspect(ref=selection){
    const c=find(ref)
    if(!c||pending||!stationary.has(state)||dead)return false
    if(inHand())return inHand()===c||hand.cycle(c.key)
    return hand.open(c.key)
  }
  function resumeDeck(){
    const should=resume
    resume=false
    ctx.player.videoFocus(false)
    if(should&&ctx.player.state.paused&&!ctx.player.state.loading){
      // Ejecting a paused disc while listening to the music box must not
      // interrupt it. Pass the parked record back to the current owner.
      if(ctx.player.orgel)ctx.player.orgel.previous='music'
      else ctx.player.play()
    }
  }
  function stopFilm(release){
    transport++
    video.pause()
    signal.program.value=0;signal.film.value=null
    // During A → B the same music position stays parked. Avoid a burst
    // of the background song in the time between the two physical discs.
    if(release)resumeDeck()
  }
  function unload(){
    video.removeAttribute('src');video.load()
    if(local)URL.revokeObjectURL(local)
    local=localName=''
  }
  async function play(){
    if(!loaded||!['read','paused','blocked'].includes(state)||dead)return false
    const player=ctx.player,request=++transport
    step('starting')
    try{
      await player.unlock()
      if(dead||request!==transport)return false
      if(!media){
        media=player.effects.inside.context.createMediaElementSource(video)
        media.connect(player.effects.media)
      }
      resume||=!player.state.paused||player.state.loading||player.orgel?.previous==='music'
      player.videoFocus(true,()=>pause(false),video,localName||loaded.row.title+' OP')
      await video.play()
      if(dead||request!==transport)return false
      step('playing')
      if(!local&&loaded)room.visits?.note('item:'+loaded.row.id)
      if(video.readyState>=2)signal.film.value=texture
      signal.program.value=1
      return true
    }catch(e){
      if(dead||request!==transport)return false
      resumeDeck();step('blocked')
      ctx.notify(video.error?'影片读取失败，退盘后按 O 选择 MP4。':'点击主屏开始播放。')
      return false
    }
  }
  function pause(restore=false){
    if(!['playing','read','starting'].includes(state))return false
    transport++;video.pause()
    if(restore)resumeDeck()
    else ctx.player.videoFocus(false)
    step('paused')
    return true
  }
  function beginInsert(copy,trayOpen=false){
    loaded=copy;selection=copy.index
    video.src=local||url(copy.row.video)
    video.load()
    if(document.querySelector('#crt').getAttribute('aria-pressed')==='false')document.querySelector('#crt').click()
    if(trayOpen)step('exchange')
    else{step('open');motor()}
  }
  function beginEject(next=null){
    swap=next
    stopFilm(!next)
    step('eject');motor()
  }
  function command(target){
    if(dead||pending||swap||state!=='idle'&&!loadedStates.has(state))return false
    if(hand.active){
      const held=inHand()
      if(!held||hand.phase==='returning'||hand.phase==='packing')return false
      if(!hand.close())return false
      pending={target}
    }else if(loaded)beginEject(target)
    else if(target)beginInsert(target)
    else return false
    ctx.wake()
    return true
  }
  function eject(){return !!loaded&&loadedStates.has(state)&&command(null)}
  function insert(ref){
    if(dead||!stationary.has(state))return false
    const copy=ref==null?(inHand()||copies[selection]):find(ref)
    if(!copy||copy===loaded)return false
    ctx.player.unlock().catch(()=>{})
    return command(copy)
  }
  const toggle=()=>state==='idle'?insert():eject()
  function tap(){
    if(state==='idle')return false
    if(state==='playing')pause()
    else if(state==='paused'||state==='blocked')play()
    return true
  }
  function localFile(file){
    if(dead||!file||!(/video\/mp4/.test(file.type)||/\.mp4$/i.test(file.name)))return false
    if(state!=='idle'||pending||hand.active){ctx.notify('放回游戏盒、退盘后再换本地影片。');return false}
    localName=file.name.replace(/\.mp4$/i,'')||'本地影片'
    local=URL.createObjectURL(file)
    if(insert())return true
    unload()
    return false
  }
  function pick(){
    if(!dead&&!hand.active&&state==='idle'&&!pending)discUI.click()
    else ctx.notify('先放回游戏盒并退盘')
  }
  function decal(){
    const c=document.createElement('canvas')
    c.width=900;c.height=150
    const g=c.getContext('2d')
    g.fillStyle='#443f37';g.font='italic 900 74px Arial';g.fillText('DVD',12,75)
    g.font='bold 28px Arial';g.fillText('R O M',40,110)
    g.font='36px Georgia';g.fillText('N A T S U    /    1 7',480,82)
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
    const label=new T.Mesh(new T.PlaneGeometry(.092,.014),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
    label.position.set(-.019,.036,.08652);label.raycast=()=>{};drive.add(label)
  }
  function registerCopy(copy){
    const {row,root,disc,key,index}=copy,motion=stack.inspect(index)
    const label='《'+row.title+'》· 拿起游戏盒'
    ctx.registerPick(key,root,{label,onHover:on=>{copy.hover=on;ctx.wake()},onClick:()=>inspect(index)})
    unregister.push(hand.register(key,{
      ...motion,root,pick:false,label:row.title,subheading:'DVD-ROM',
      size:.192,fitHeight:.64,fitRatio:1.34,tilt:[.108,-.215],
      pickupMs:index?702:558,returnMs:index?586:448,
      onOpen(){
        copy.hover=false;selection=index
        const action=loaded===copy?'光碟在机内 · Enter 退盘':loaded?'点光碟换片':'点光碟播放'
        hand.setTitle(row.title,'DVD-ROM　·　'+action)
      },
      onFrame(dt,h){
        const progress=motion.onFrame(dt,h)
        if(disc.parent===root)disc.position.x=.119*progress
      },
      onTap(hit){
        for(let o=hit.object;o;o=o.parent)if(o===disc)return insert(index)
        return false
      },
      onKey:key=>key==='Enter'&&(loaded===copy?eject():insert(index)),
      onStep:dir=>hand.cycle(copies[(index+dir+copies.length)%copies.length].key),
      onClose(){
        motion.onClose()
        if(disc.parent===root)disc.position.x=0
      }
    }))
  }
  async function init(c){
    ctx=c;T=c.THREE
    const config=await (await fetchWithRetry(catalogue,{cache:'no-cache'})).json()
    rows=config.discs
    if(!rows?.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('桌面游戏条目缺失或重复')
    const [holder,machine,template]=await Promise.all([c.handReady,c.loadModel(config.drive),c.loadModel(config.box)])
    if(dead){c.disposeModel(machine);c.disposeModel(template);return}
    hand=holder;drive=machine
    drive.traverse(o=>{
      if(o.name.startsWith('DriveCable'))o.traverse(child=>{child.raycast=()=>{}})
    })
    signal=room.crtSurface
    drive.position.set(.503,plane,-1.086)
    ctx.scene.add(drive)
    tray=drive.getObjectByName('tray');led=drive.getObjectByName('led')
    decal()
    shadow(.214,.234,.502,-1.082,'feet').value=.96
    trayShadow=shadow(.202,.216,.503,-1.08,'tray')
    trayShadow.material.uniforms.a.value=0
    lightOptical(ctx,drive)
    stock=await deskEditions(ctx,template,rows,catalogue)
    if(dead){stock.dispose();return}
    copies=stock.editions
    for(const c of copies)ctx.scene.add(c.root)
    stack=createDeskStack(ctx,copies.map(c=>c.root),rows)
    video=document.createElement('video');video.preload='metadata';video.playsInline=true
    texture=new T.VideoTexture(video);texture.colorSpace=T.SRGBColorSpace
    texture.generateMipmaps=false
    video.onloadedmetadata=()=>{signal.aspect.value=video.videoWidth/video.videoHeight||16/9}
    // A movie can finish while the player is holding another copy. Do
    // not fly the old disc into a temporarily raised or absent jacket.
    video.onended=()=>{if(state==='playing')step('ended')}
    discUI=document.createElement('input');discUI.type='file';discUI.accept='video/mp4,.mp4';discUI.hidden=true
    document.body.append(discUI);discUI.onchange=()=>{localFile(discUI.files[0]);discUI.value=''}
    const canvas=ctx.renderer.domElement
    canvas.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()},opt)
    canvas.addEventListener('drop',e=>{e.preventDefault();localFile(e.dataTransfer.files[0])},opt)
    window.addEventListener('keydown',e=>{
      if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input,textarea,[contenteditable=true]')||document.querySelector('dialog[open]'))return
      if(!room.puzzleAPI?.active&&!room.eggsAPI?.reserved(e)&&!hand.active&&e.code==='KeyO'){e.preventDefault();pick()}
    },opt)
    c.registerPick('dvdDrive',drive,{label:'DVD-ROM · 插碟 / 退盘　O 选片',onClick:toggle})
    c.registerPick('dvdEject',drive.getObjectByName('ejectBtn'),{label:'出入仓',onClick:toggle})
    copies.forEach(registerCopy)
    room.discAPI={insert,eject,toggle,tap,pause,play,pick,localFile,choose,inspect,
      list:()=>rows.map(r=>({...r,pose:{...r.pose}})),
      getCase:ref=>find(ref)?.root,getDisc:ref=>find(ref)?.disc,clearance:stack.clearance,home:stack.home,
      get tray(){return tray},get disc(){return (loaded||copies[selection]).disc},get video(){return video},
      get status(){return {phase:state,progress:t,selection,active:loaded?.row.id??null,
        inspecting:inHand()?.row.id??null,next:(pending?.target||swap)?.row.id??null,
        seconds:video.currentTime,frames:video.getVideoPlaybackQuality()?.totalVideoFrames,width:video.videoWidth,height:video.videoHeight,extension:tray.position.z}}}
  }
  function releaseFromJacket(){
    ctx.scene.add(loaded.disc)
    stack.flight(loaded.index,loaded.disc,0)
    step('insert')
  }
  function update(dt){
    if(dead||!video)return
    for(const copy of copies)copy.glow(dt,hand.active||!stationary.has(state))
    if(pending&&!hand.active){
      const {target}=pending;pending=null
      if(loaded)beginEject(target)
      else if(target)beginInsert(target)
    }
    if(state==='ended'&&!hand.active)beginEject()
    t+=dt
    if((state==='playing'||state==='paused')&&video.readyState>=2&&!signal.film.value)signal.film.value=texture
    if(state==='open'||state==='eject'){
      tray.position.z=open*ease(t/.56)
      if(state==='eject')loaded.disc.position.z=drive.position.z+z0+tray.position.z
      if(t>=.56){
        if(state==='eject')step('restore')
        else releaseFromJacket()
      }
    }else if(state==='exchange'){
      if(t>.135)releaseFromJacket()
    }else if(state==='insert'||state==='restore'){
      returning=state==='restore'
      stack.flight(loaded.index,loaded.disc,returning?1-t/.89:t/.89)
      if(t>=.89){
        if(returning){
          loaded.shelve()
          unload();loaded=null
          if(swap){
            const target=swap;swap=null
            beginInsert(target,true)
            return
          }
        }
        step('close');motor()
      }
    }else if(state==='close'){
      tray.position.z=open*(1-ease(t/.54))
      if(!returning)loaded.disc.position.z=drive.position.z+z0+tray.position.z
      if(t>=.54){
        if(returning)step('idle')
        else{step('read');signal.program.value=-1;motor(.64,true)}
      }
    }else if(state==='read'&&t>.61)play()
    trayShadow.position.z=drive.position.z+z0+tray.position.z+.006
    trayShadow.material.uniforms.a.value=.38*ease(tray.position.z/.048)
    trayShadow.visible=tray.position.z>.0001
    if(!['idle','paused','blocked'].includes(state))ctx.wake()
    lamp(state==='idle'?0x00350d:state==='playing'?0x14951b:Math.sin(t*22.)>0?0xff7c04:0x4a2606)
  }
  function dispose(){
    dead=true;pending=swap=null
    controller.abort();for(const off of unregister)off()
    discUI?.remove()
    if(video){stopFilm(true);video.onended=video.onloadedmetadata=null;unload()}
    media?.disconnect();texture?.dispose()
    stack?.dispose();stock?.dispose()
    for(const root of [drive,...junk])if(root)ctx?.disposeModel(root)
    delete room.discAPI
  }
  return room.registerAddon('optical-drive',{init,update,dispose})
}
