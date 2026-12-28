import {site,channels,directory,tracks} from './config.js?v=8.7b12'
import {makePlayer} from './audio.js?v=8.7b19'
import {recordControls} from './record-library.js?v=7.4b-tracks'
import {photoHistory,decodeId,viewPrint,copyLink} from './gallery/gallery.js?v=8.7b2'
import {boardWorks,original} from './board.js?v=8.7b2'
const $=s=>document.querySelector(s)
const pad=n=>String(n).padStart(2,'0')
const artwork=key=>'./gallery/thumbs/'+encodeURIComponent(key)+'.webp'
let msgTimer
export function notify(text){
  clearTimeout(msgTimer)
  $('#status').hidden=false;$('#status').textContent=text
  msgTimer=setTimeout(()=>$('#status').hidden=true,2400)
}
export const lights={night:0,lamp:1,crt:1}
export const player=makePlayer(updatePlayer,notify)
const syncQueue=recordControls(player,notify)
let selected=0
export let featured=null
let focus=()=>{},line=()=>{}
export const channel=()=>channels[selected]
const mixer=$('#mixer'),tuner=$('#tuner')
function pop(panel,show){
  for(const [p,id] of [[mixer,'#sound'],[tuner,'#channel']]){
    p.hidden=p!==panel||!show
    $(id).setAttribute('aria-expanded',String(!p.hidden))
  }
}
function buttonText(){
  switch(channel().id){
    case 'gallery':return '打开完整图库'
    case 'vinyl':
    case 'music':return player.state.loading?'准备中…':player.state.paused?'播放':'暂停'
    case 'night':return lights.night?'切换黄昏':'切换月夜'
    case 'rest':return '回到桌前'
    case 'shelf':return '随便抽一盒'
    default:return '下一句'
  }
}
function updatePlayer(){
  const s=player.state
  $('#play use').setAttribute('href',s.paused?'#i-play':'#i-pause')
  $('#play').ariaLabel=$('#play').title=s.paused?'播放':'暂停'
  $('#sound span').textContent=s.loading?'准备中…':s.title
  $('#sound').title=s.song?s.song.title+' · '+s.song.artist+' / 查看唱片曲目':'点唱机与本地音乐'
  syncQueue()
  $('#mute use').setAttribute('href',s.muted||!s.volume?'#i-muted':'#i-speaker')
  $('#mute').setAttribute('aria-pressed',s.muted)
  $('#mute').title=s.muted?'取消静音':'静音'
  for(const key of ['rain','wind']){
    $('#'+key).setAttribute('aria-pressed',s[key])
    $('[data-layer="'+key+'"]').setAttribute('aria-pressed',s[key])
  }
  $('#volume').value=$('#volumeMobile').value=Math.round(s.volume*100)
  document.querySelectorAll('#playlist button').forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',s.index===i)
    btn.firstChild.textContent=(s.index===i&&!s.paused?'Ⅱ':pad(i+1))+'　'+tracks[i].title
  })
  $('#go').textContent=buttonText()
}
export function markNight(on){light('night',Number(on),true)}
function light(key,value=1-lights[key],automatic=false){
  if(key==='night'&&!automatic)window.NatsukageRoom?.cinemaAPI?.stopTime()
  lights[key]=value
  $('#'+key).setAttribute('aria-pressed',value===1)
  $('#clock').textContent=lights.night?'23:41':'18:26'
  $('#night span').textContent=lights.night?'黄昏':'月夜'
  $('#go').textContent=buttonText()
}
const draw=(id,source)=>window.NatsukageRoom?.casesAPI?.openGame(id,source)
export function openArtbook(index=0){
  pop(null,false)
  return window.NatsukageRoom?.casesAPI?.openBook(index)
}
export function hideMenu(){pop(null,false)}
export function backUI(){
  if(!mixer.hidden||!tuner.hidden){hideMenu();return true}
  if(inside){returnToRoom();return true}
  return false
}
const layer=$('#galleryLayer'),room=$('#room')
let album,inside=false,printMeshes=[]
const galleryPath='gallery/'
function setPrint(mesh){
  featured=mesh
  const hud=$('#printHud')
  hud.hidden=!mesh
  $('#wallExit span').textContent=mesh?'返回画板':'回到桌前'
  if(!mesh){delete document.body.dataset.print;return}
  const {item}=mesh.userData
  document.body.dataset.print=mesh.name
  $('#printName').textContent=item.title
  $('#printSub').textContent=item.subtitle+'　/　'+item.width+' × '+item.height
  $('#printCopy').textContent='复制链接'
  $('#printCopy').classList.remove('done')
}
// Board, print and original are separate history entries. Full gallery has its own routes.
function inspectPrint(mesh){
  if(!mesh){if(featured)retreat();return}
  if(mesh===featured){openOriginal();return}
  history[featured?'replaceState':'pushState']({natsu:'print',desk:history.state?.desk},'','#board/'+encodeURIComponent(mesh.userData.item.id))
  setPrint(mesh)
  focus(channel(),'print')
}
function openOriginal(){
  if(!featured)return
  history.pushState({natsu:'original',desk:history.state?.desk},'',location.hash+'/full')
  showOriginal()
}
function showOriginal(){
  pop(null,false)
  viewPrint(boardWorks,featured.userData.item,file=>new URL('./gallery/'+file,import.meta.url).href,()=>{
    if(history.state?.natsu==='original')history.back()
    else{history.replaceState(null,'',location.hash.replace(/\/full$/,''));syncRoute()}
  })
}
function exitBoard(){
  if(history.state?.desk)history.go(featured?-2:-1)
  else{
    history.replaceState(null,'','#home')
    syncRoute()
  }
}
export function retreat(){
  if(inside||channel().id!=='gallery'||document.querySelector('dialog[open]'))return false
  if(!featured)exitBoard()
  else if(history.state?.natsu==='print')history.back()
  else{
    history.replaceState(null,'','#gallery')
    syncRoute()
  }
  return true
}
function enterAlbum(){
  if(inside)return
  history.pushState({natsu:'album',from:channel().id},'','#gallery/all')
  syncRoute()
}
function returnToRoom(){
  if(history.state?.natsu==='album')history.back()
  else{
    history.replaceState(null,'','#gallery')
    syncRoute()
  }
}
function syncRoute(){
  const eggs=window.NatsukageRoom?.eggsAPI
  if(location.hash==='#puzzle'&&!eggs)return
  if(location.hash==='#puzzle'&&eggs){
    if(inside){inside=false;album.dismiss();layer.inert=true;layer.classList.remove('is-open');room.inert=false;document.body.classList.remove('in-album');activate('home','exit')}
    if(!document.body.dataset.channel)activate('home')
    pop(null,false)
    for(const d of document.querySelectorAll('dialog[open]'))d.close()
    window.NatsukageRoom.keepsakesAPI?.close(false)
    if(eggs.route())return
  }else if(eggs?.route())return
  if(!inside)$('#viewer[open]')?.close()
  let hash=location.hash.slice(1)
  if(hash.startsWith('board/')&&!inside){
    const [,id,mode]=hash.split('/')
    const item=printMeshes.find(m=>m.userData.item.id===decodeId(id)||m.userData.legacy===decodeId(id))
    if(item){
      if(channel().id!=='gallery')activate('gallery')
      setPrint(item)
      focus(channel(),'print')
      if(mode==='full')showOriginal()
      return
    }
    history.replaceState(null,'','#gallery')
    hash='gallery'
  }
  if(!inside&&hash==='gallery'&&featured){
    setPrint(null)
    focus(channel(),'board')
    return
  }
  if(hash.startsWith(galleryPath)){
    const id=decodeId(hash.slice(galleryPath.length))
    if(!inside){
      inside=true
      activate('gallery','enter')
      room.inert=true
      layer.inert=false
      document.body.classList.add('in-album')
      // Mount and measure in the resting position so the very first visit slides too.
      album ||= photoHistory({root:layer,prefix:'./gallery/',onBack:returnToRoom,
        hashPrefix:galleryPath,listHash:'#gallery/all'})
      album.back.textContent=(history.state?.from||'gallery')==='gallery'?'返回画板':'回到房间'
      layer.classList.add('is-open')
      album.schedule()
      album.back.focus({preventScroll:true})
      document.title='图库 · '+site.title
    }
    album.sync(id==='all'?'':id,true)
    return
  }
  if(inside){
    inside=false
    album.dismiss()
    layer.inert=true
    layer.classList.remove('is-open')
    document.body.classList.remove('in-album')
    room.inert=false
    activate(hash,'exit')
    $('#go').focus({preventScroll:true})
  }else activate(hash)
}
function activate(id,transition){
  const index=channels.findIndex(c=>c.id===id)
  selected=Math.max(0,index)
  const c=channel()
  if(index<0)history.replaceState(null,'','#home')
  pop(null,false)
  for(const dialog of room.querySelectorAll('dialog[open]'))dialog.close()
  document.body.dataset.channel=c.id
  document.title=site.title+' · '+c.title+' / '+site.latin
  $('#channel small').textContent='CH '+pad(selected+1)
  $('#channel strong').textContent=c.title
  document.querySelectorAll('#tuner a').forEach((a,i)=>a.setAttribute('aria-current',selected===i?'page':'false'))
  setPrint(null)
  if(c.id==='night')light('night',1)
  const go=$('#go')
  if(c.id==='gallery'){go.href='#gallery/all';go.removeAttribute('role')}
  else{go.href='#'+c.id;go.setAttribute('role','button')}
  go.textContent=buttonText()
  focus(c,transition)
}
function navigate(id){
  if(id==='gallery'&&channel().id==='home'){
    history.pushState({natsu:'wall',desk:true},'','#gallery')
    syncRoute()
    return
  }
  if(location.hash==='#'+id)activate(id)
  else location.hash=id
}
function step(direction){navigate(channels[(selected+direction+channels.length)%channels.length].id)}
export function action(key,mesh=null){
  if(key?.startsWith('box:'))return draw(key.slice(4))
  switch(key){
    case 'turntable':player.toggleRecord();break
    case 'window':window.NatsukageRoom?.partAPI?.toggle('window');break
    case 'lamp':light('lamp');break
    case 'main':light('crt',1);line();break
    case 'sub':
      if(channel().id!=='music'){
        history.pushState(null,'','#music');activate('music')
      }
      pop(mixer,true);break
    case 'shelf':draw();break
    case 'gallery':
      if(channel().id!=='gallery')navigate('gallery')
      else if(mesh)inspectPrint(mesh)
      else retreat()
      break
  }
}
export function bindUI(onPreset,onLine,sheets){
  printMeshes=sheets
  focus=onPreset;line=onLine
  $('h1').textContent=$('#loading h2').textContent=site.title
  $('#latin').textContent=site.latin
  $('#date').textContent=site.date
  $('#signature').textContent=site.author+'　/　'+site.latin
  for(const c of channels){
    const a=document.createElement('a')
    a.href='#'+c.id;a.textContent=c.title
    const label=document.createElement('small');label.textContent=pad(tuner.children.length+1)
    a.prepend(label)
    a.onclick=e=>{e.preventDefault();navigate(c.id)}
    tuner.append(a)
  }
  for(const entry of directory){
    const a=document.createElement('a'),img=document.createElement('img')
    img.alt='';img.loading='lazy';img.src=entry.cover||artwork(entry.art)
    a.href=entry.href
    if(/^https?:/.test(entry.href)){a.target='_blank';a.rel='noopener noreferrer'}
    const title=document.createElement('b'),note=document.createElement('small')
    title.textContent=entry.title;note.textContent=entry.note
    a.append(img,title,note)
    a.onclick=e=>{
      $('#directory').close()
      if(entry.href==='#puzzle'){e.preventDefault();window.NatsukageRoom.eggsAPI?.openPuzzle()??navigate("puzzle");return}
      if(entry.href==='./gallery/'){e.preventDefault();enterAlbum();return}
      if(entry.href.startsWith('#')){e.preventDefault();navigate(entry.href.slice(1))}
    }
    $('#links').append(a)
  }
  tracks.forEach((track,i)=>{
    const button=document.createElement('button'),voice=document.createElement('small')
    voice.textContent=track.voice
    button.append(document.createElement('span'),voice)
    button.onclick=()=>i===player.state.index?player.toggle():player.play(i)
    $('#playlist').append(button)
  })
  $('#sound').onclick=()=>pop(mixer,mixer.hidden)
  $('#mixClose').onclick=()=>pop(null,false)
  $('#channel').onclick=()=>pop(tuner,tuner.hidden)
  $('#local').onclick=()=>$('#file').click()
  $('#file').onchange=e=>{player.local(e.target.files[0]);e.target.value=''}
  $('#play').onclick=player.toggle
  $('#mute').onclick=player.mute
  for(const id of ['#volume','#volumeMobile'])$(id).oninput=e=>player.volume(+e.target.value/100)
  for(const id of ['rain','wind']){
    $('#'+id).onclick=$('[data-layer="'+id+'"]').onclick=()=>player.ambient(id)
  }
  $('#pages').onclick=()=>{pop(null,false);$('#directory').showModal()}
  $('#leaveBoard').onclick=$('#printHome').onclick=exitBoard
  $('#wallExit').onclick=retreat
  $('#printZoom').onclick=openOriginal
  $('#printCopy').onclick=()=>{if(featured)copyLink($('#printCopy'),original(featured.userData.item))}
  $('#printBack').onclick=retreat
  for(const dialog of room.querySelectorAll('dialog')){
    dialog.querySelector('.close').onclick=()=>dialog.close()
    dialog.onclick=e=>{
      const r=dialog.getBoundingClientRect()
      if(e.target===dialog&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
    }
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#mixer,.tools,#channel,#tuner'))pop(null,false)
  })
  $('#go').onclick=e=>{
    e.preventDefault()
    if(channel().id==='gallery'){enterAlbum();return}
    switch(channel().id){
      case 'vinyl':action('turntable');break
      case 'music':light('crt',1);player.toggle();break
      case 'night':light('night');break
      case 'rest':navigate('home');break
      case 'shelf':draw();break
      default:action('main')
    }
  }
  $('#previous').onclick=()=>step(-1)
  $('#following').onclick=()=>step(1)
  $('#reset').onclick=()=>navigate('home')
  $('#logo').onclick=e=>{e.preventDefault();navigate('home')}
  for(const key of Object.keys(lights))$('#'+key).onclick=()=>light(key)
  addEventListener('keydown',e=>{
    if(window.NatsukageRoom?.puzzleAPI?.active||window.NatsukageRoom?.inspectAPI?.active||document.body.dataset.caseCatalog)return
    if(e.key==='Escape'&&e.repeat){e.preventDefault();return}
    if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return
    if(inside){
      if(e.key==='Escape'){
        e.preventDefault()
        pop(null,false)
        returnToRoom()
      }
      return
    }
    if(e.key==='Escape'){
      if(!mixer.hidden||!tuner.hidden)pop(null,false)
      else if(retreat())e.preventDefault()
      return
    }
    if(e.target.matches('input,textarea,select'))return
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault()
      step(e.key==='ArrowRight'?1:-1)
    }
    if(e.key===' '&&e.target===$('#go')){e.preventDefault();$('#go').click()}
  })
  history.scrollRestoration='manual'
  // A pasted deep link should also have a room and a gallery to return to.
  const initial=location.hash
  if(initial.startsWith('#board/')&&!history.state?.natsu){
    history.replaceState(null,'','#gallery')
    history.pushState({natsu:'print'},'',initial.replace(/\/full$/,''))
    if(initial.endsWith('/full'))history.pushState({natsu:'original'},'',initial)
  }
  if(initial.startsWith('#gallery/')&&!history.state?.natsu){
    history.replaceState(null,'','#gallery')
    history.pushState({natsu:'album'},'','#gallery/all')
    if(initial!=='#gallery/all')history.pushState({natsu:'photo'},'',initial)
  }
  addEventListener('hashchange',syncRoute)
  addEventListener('pageshow',e=>{if(e.persisted)syncRoute()})
  syncRoute()
  updatePlayer()
}
