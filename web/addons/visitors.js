// Public telemetry is optional and runs only on the published site.
// Use a fresh in-memory id per page lifetime and per Beijing day.
const origin='https://passerby214926.github.io'
const endpoint='https://natsukage-guestbook.passerby214926.workers.dev/visit'
const optOut='natsukage:private'
const source=()=>{
  if(!document.referrer)return '直接访问'
  try{
    const site=new URL(document.referrer)
    if(site.origin===location.origin)return '站内'
    const hosts={'github.com':'GitHub','bilibili.com':'B 站','b23.tv':'B 站','weibo.com':'微博','weixin.qq.com':'微信',
      'qq.com':'QQ','zhihu.com':'知乎','baidu.com':'百度','google.com':'Google','bing.com':'Bing',
      'x.com':'X','t.co':'X','discord.com':'Discord','t.me':'Telegram'}
    for(const [key,name] of Object.entries(hosts))if(site.hostname===key||site.hostname.endsWith('.'+key))return name
  }catch{}
  return '其他外站'
}
export function install(room){
  if(location.origin!==origin||window.top!==window)return
  const abort=new AbortController(),{signal}=abort
  const respect=navigator.doNotTrack==='1'||navigator.globalPrivacyControl
  const off=()=>{try{return localStorage.getItem(optOut)==='1'}catch{return true}}
  const ref=source()
  let enabled=false,events,day,sid,seq,start,visible=0,active=false,soon,interval
  const calendar=()=>Math.floor((Date.now()+28800000)/86400000)
  function reset(){
    day=calendar();sid=crypto.randomUUID().replaceAll('-','')
    events=Object.create(null);seq=0;visible=0;start=performance.now()
  }
  function flush(leaving=false){
    clearTimeout(soon);soon=null
    if(!enabled||(!active&&(document.hidden||leaving)))return
    if(day!==calendar())reset()
    const now=performance.now()
    if(active)visible+=Math.max(0,now-start)
    start=now
    active=!leaving&&!document.hidden
    const area=room.puzzleAPI?.active?'puzzle':document.body.classList.contains('in-album')?'album':document.body.dataset.channel||'home'
    const body=JSON.stringify({sid,seq:++seq,active,seconds:Math.floor(visible/1000),source:ref,room:area,events})
    // A later heartbeat includes the latest cumulative counts if a packet was lost.
    fetch(endpoint,{method:'POST',body,mode:'cors',cache:'no-store',credentials:'omit',redirect:'error',
      referrerPolicy:'no-referrer',keepalive:true,priority:'low',signal:active?signal:undefined}).catch(()=>{})
  }
  function note(key){
    if(!enabled||document.hidden||!key)return
    if(day!==calendar())reset()
    if(!events[key]&&Object.keys(events).length>=120)return
    events[key]=(events[key]||0)+1
    soon??=setTimeout(flush,3400)
  }
  function held(id){
    const [,source,code]=id.split(':')
    if(id.startsWith('case3d:'))note((source==='books'?'book:':'game:')+code)
    else if(/^ost\d\d$/.test(id))note('ost:'+id)
    else if(/^(?:xa02|hd490pro|nds|notebook|pocketRadio|cassette|stormglass|soda[0-3]|badge\d\d|stand\d\d|charm\d\d)$/.test(id))note('item:'+id)
  }
  const block=document.createElement('details')
  block.style.cssText='margin-top:12px;color:#e6d7c8;font-size:13px;line-height:1.75'
  block.innerHTML='<summary style="cursor:pointer">匿名访问统计与隐私</summary><p>页面打开时生成临时编号，用于统计在线会话、前台停留时长、来源类别、设备、浏览器、大致地区和藏品互动。Cloudflare 处理连接并提供地区信息，统计库不保存原始 IP、完整网址、输入内容或本地文件名。明细保留 30 天，之后只留每日访问总数。可随时关闭，设置仅保存在这台设备。</p><button type="button" style="padding:6px 12px;border:1px solid currentColor;border-radius:20px"></button>'
  document.querySelector('#directory')?.append(block)
  const choice=block.querySelector('button')
  function sync(){
    const opt=!respect&&!off()
    choice.disabled=!!respect
    choice.textContent=respect?'已遵循浏览器隐私设置':opt?'关闭此设备的统计':'允许匿名统计'
    if(opt===enabled)return
    if(enabled&&active){active=false}
    enabled=opt
    clearInterval(interval);clearTimeout(soon);soon=null
    if(enabled){
      reset();flush()
      interval=setInterval(()=>{if(!document.hidden)flush()},40000)
    }else{events=null;sid=null}
  }
  choice.onclick=()=>{
    try{localStorage.setItem(optOut,enabled?'1':'0');sync()}catch{choice.textContent='浏览器已停用本地存储'}
  }
  addEventListener('storage',sync,{signal})
  // Start before teardown where supported. Mobile navigation relies on
  // visibilitychange/pagehide. Dropped exits expire at the server.
  addEventListener('beforeunload',()=>flush(true),{signal})
  addEventListener('pagehide',()=>flush(true),{signal,capture:true})
  document.addEventListener('visibilitychange',()=>flush(),{signal})
  addEventListener('pageshow',e=>{if(e.persisted)flush()},{signal})
  room.visits={note,held}
  sync()
  room.registerAddon('anonymous-visits',{dispose(){
    if(active)flush(true)
    abort.abort();clearInterval(interval);clearTimeout(soon);block.remove();delete room.visits
  }})
}
