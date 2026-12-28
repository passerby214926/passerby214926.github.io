import {fetchWithRetry} from './network.js'
// Browser-only catalogue. The optional loopback server exposes track IDs, not disk paths.
const url=new URL('./record-tracks.json?v=7b23',import.meta.url)
const fileKey=name=>name.normalize('NFC').toLowerCase()
export function recordLibrary(){
  let table={},available=new Set()
  const blobs=new Map()
  const ready=(async()=>{
    if(document.querySelector('#view')?.dataset.interactive!=='true')
      await new Promise(done=>window.addEventListener('room-panorama',done,{once:true}))
    const response=await fetchWithRetry(url,{cache:'no-cache'})
    if(!response.ok)throw Error('无法读取唱片曲目清单')
    table=(await response.json()).records
    if(response.headers.get('X-Natsukage-Library')==='1'){
      const check=await fetchWithRetry(new URL('./__local/status.json',url),{cache:'no-store'})
      if(check.ok)available=new Set((await check.json()).available)
    }
  })()
  function list(id){
    return (table[id]||[]).map(t=>{
      const manual=blobs.get(fileKey(t.filename))
      const published=t.src?new URL(t.src,url).href:null
      const src=manual||published||(available.has(t.trackId)
        ?new URL('./__local/audio/'+encodeURIComponent(t.trackId)+'.mp3',url).href:null)
      return {...t,src,local:!!manual||!published&&!!src}
    })
  }
  function attach(files){
    const wanted=new Set(Object.values(table).flat().map(t=>fileKey(t.filename)))
    let n=0
    for(const file of files){
      const key=fileKey(file.name)
      if(!wanted.has(key)||blobs.has(key))continue
      blobs.set(key,URL.createObjectURL(file));n++
    }
    return n
  }
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return
    for(const u of blobs.values())URL.revokeObjectURL(u)
    blobs.clear()
  })
  return {ready,list,attach}
}

// Song labels come from the user's playlist, not from record label images.
export function recordControls(player,notify){
  const panel=document.querySelector('#recordQueue')
  const list=panel.querySelector('.rq-tracks'),picker=panel.querySelector('input')
  const attach=panel.querySelector('.rq-attach'),info=panel.querySelector('.rq-info')
  const prev=panel.querySelector('.rq-prev'),next=panel.querySelector('.rq-next')
  prev.onclick=()=>player.stepTrack(-1)
  next.onclick=()=>player.stepTrack(1)
  attach.onclick=()=>picker.click()
  picker.onchange=async()=>{
    const files=Array.from(picker.files)
    picker.value=''
    if(!files.length)return
    const n=await player.attachRecords(files)
    notify(n?'已关联 '+n+' 首本地歌曲':'没有新增匹配，请选择清单中的原文件')
  }
  let last=null
  return ()=>{
    const s=player.state,r=s.album
    panel.hidden=!r
    if(!r)return
    if(last!==r){
      last=r
      panel.querySelector('strong').textContent=r.title
      const count=r.songs.filter(t=>t.src).length
      const need=count<r.songs.length
      const missing=!r.songs.length
      const slot=panel.querySelector('img')
      if(r.thumb){slot.src=r.thumb;slot.hidden=false}else{slot.hidden=true;slot.removeAttribute('src')}
      info.textContent=missing?'没有关联录音 · 内置试听':count===0?'选择对应 MP3 即可播放 · 当前为内置试听':
        (need?count+' / '+r.songs.length:(r.songs.some(s=>s.local)?'含本地 · ':'在线 · ')+count)+' 首 · 循环播放'
      attach.hidden=missing
      attach.textContent=need?'关联本地 MP3':'用本地 MP3 替换'
      list.hidden=missing
      prev.hidden=next.hidden=count<2
      list.replaceChildren()
      r.songs.forEach((t,i)=>{
        const b=document.createElement('button'),no=document.createElement('span')
        const meta=document.createElement('span'),song=document.createElement('b'),by=document.createElement('small')
        b.type='button';b.disabled=!t.src
        no.textContent=String(i+1).padStart(2,'0');song.textContent=t.title
        const origin=t.match==='matching_title'?t.role:t.match==='local_collection'?'精选 · '+t.role:'同作关联'
        by.textContent=t.artist+' · '+origin+(t.src?'':' · 未关联')
        b.title=t.title+' / '+t.artist+' · '+t.role+' · '+t.album
        b.onclick=()=>s.index===-2&&s.track===i?player.toggle():player.playTrack(i)
        meta.append(song,by);b.append(no,meta);list.append(b)
      })
    }
    for(let i=0;i<list.children.length;i++){
      const b=list.children[i],active=s.index===-2&&s.track===i
      const changed=b.getAttribute('aria-pressed')!==String(active)
      b.setAttribute('aria-pressed',String(active))
      b.firstChild.textContent=active&&!s.paused?'Ⅱ':String(i+1).padStart(2,'0')
      if(changed&&active&&list.clientHeight)list.scrollTop=Math.max(0,b.offsetTop-list.clientHeight*.5+b.clientHeight*.5)
    }
  }
}
