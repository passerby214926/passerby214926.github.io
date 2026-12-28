/** Scoped room overlay. Selection stays in the same document and audio context. */
export function createVinylPicker({select,songs}){
  const room=document.getElementById('room')
  const trigger=document.createElement('button')
  trigger.id='vinylPick'
  trigger.hidden=true
  trigger.type='button'
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.setAttribute('aria-controls','vinylPicker')
  trigger.setAttribute('aria-expanded','false')
  trigger.innerHTML=`
    <i class="vp-disc" aria-hidden="true"></i>
    <b>选唱片</b>
    <span class="vp-meta"><strong></strong><small aria-live="polite"></small></span>
    <svg aria-hidden="true"><use href="#i-arrow"/></svg>
    <i class="vp-progress" aria-hidden="true"></i>`
  const title=trigger.querySelector('strong'), caption=trigger.querySelector('small')
  const panel=document.createElement('dialog')
  panel.id='vinylPicker'
  panel.setAttribute('aria-labelledby','vinylPickTitle')
  panel.innerHTML=`
    <header>
      <h2 id="vinylPickTitle">选唱片</h2>
      <small>VINYL<span></span></small>
      <button type="button" class="close" aria-label="关闭选片栏" autofocus>×</button>
    </header>
    <div class="vp-list" role="group" aria-label="黑胶收藏"></div>`
  const count=panel.querySelector('header span'), list=panel.querySelector('.vp-list')
  let loaded=false, disposed=false, collection=[], lastStatus='', lastTitle='', lastBusy=false, lastProgress=-1
  const rows=new Map()
  const sheet=document.createElement('link')
  sheet.rel='stylesheet'
  sheet.href=new URL('./vinyl-picker.css?v=7.4c',import.meta.url).href
  sheet.onload=()=>{loaded=true; trigger.hidden=!collection.length}
  document.head.append(sheet)
  room.append(trigger,panel)

  const stages={stop:'抬起唱针',return:'收回唱片',show:'取出封套',extract:'抽出唱片',land:'放上唱盘',start:'落针'}
  function spec(item){
    const rpm=Number(item.rpm)
    return item.sizeInch+'″  /  '+(rpm>33&&rpm<34?'33⅓':item.rpm)+' RPM'
  }
  function makeRow(id){
    const row=document.createElement('button')
    row.type='button'
    row.className='vp-item'
    row.dataset.vinyl=id
    row.innerHTML=`<span class="vp-jacket"><i class="vp-disc" aria-hidden="true"></i><img alt="" draggable="false"></span>
      <span class="vp-meta"><strong></strong><small></small></span>
      <span class="vp-state"></span><svg aria-hidden="true"><use href="#i-arrow"/></svg>`
    const img=row.querySelector('img')
    img.hidden=true
    img.onerror=()=>{img.hidden=true}
    row.onclick=()=>{
      if(lastBusy)return
      close()
      select(id)
    }
    return {row,img,name:row.querySelector('strong'),label:row.querySelector('small'),status:row.querySelector('.vp-state')}
  }
  function refreshRows(currentId,playing){
    for(let i=0;i<collection.length;i++){
      const item=collection[i]
      let refs=rows.get(item.id)
      if(!refs){refs=makeRow(item.id);rows.set(item.id,refs)}
      const {row,img,name,label,status}=refs
      if(row!==list.children[i])list.insertBefore(row,list.children[i]||null)
      if(item.thumb!==refs.thumb){
        refs.thumb=item.thumb
        img.hidden=!item.thumb
        if(item.thumb)img.src=item.thumb
        else img.removeAttribute('src')
      }
      const active=currentId===item.id
      const state=active?(playing?'播放中':'待命'):''
      if(state!==status.textContent){
        status.textContent=state
        row.setAttribute('aria-current',active?'true':'false')
      }
      if(name.textContent!==item.title)name.textContent=item.title
      if(refs.catalog!==item.catalog||refs.rpm!==item.rpm||refs.size!==item.sizeInch){
        refs.catalog=item.catalog
        refs.rpm=item.rpm
        refs.size=item.sizeInch
        const count=songs(item.id).length
        label.textContent=spec(item)+'　·　'+(count?count+' 首':'内置试听')
      }
    }
    if(rows.size!==collection.length)for(const [id,{row}] of rows){
      if(!collection.some(it=>it.id===id)){row.remove();rows.delete(id)}
    }
    const total=String(collection.length).padStart(2,'0')
    if(count.textContent!==total)count.textContent=total
  }
  let current, spin=false
  function update({items,currentId,targetId,phase='idle',progress=0,playing=false}){
    if(disposed)return
    const hidden=!items.length||!loaded
    collection=items
    current=currentId
    spin=playing
    if(trigger.hidden!==hidden)trigger.hidden=hidden
    if(!items.length){if(panel.open)close();return}
    const busy=phase!=='idle'
    if(busy&&panel.open)close()
    if(panel.open)refreshRows(current,spin)
    const track=collection.find(t=>t.id===(busy?targetId:currentId))||collection[0]
    const status=busy?(stages[phase]||'换碟中'):playing?'播放中':'待命'
    const line=status+' · '+spec(track)
    if(lastTitle!==track.title||lastStatus!==line){
      lastTitle=track.title
      lastStatus=line
      title.textContent=track.title
      caption.textContent=line
      trigger.title=track.title+' · '+caption.textContent
      trigger.setAttribute('aria-label','选唱片，'+trigger.title)
      trigger.dataset.playing=playing&&!busy?'true':'false'
    }
    if(lastBusy!==busy){
      lastBusy=busy
      trigger.disabled=busy
    }
    if(busy){
      const step=Math.round(Math.min(1,Math.max(0,progress))*100)
      if(step!==lastProgress){lastProgress=step;trigger.style.setProperty('--vp-progress',step/100)}
    }
  }
  function open(){
    if(disposed||!loaded||!collection.length||lastBusy||room.inert||document.querySelector('dialog[open]'))return false
    refreshRows(current,spin)
    if(!trigger.hidden&&trigger.getClientRects().length)trigger.focus({preventScroll:true})
    panel.showModal()
    trigger.setAttribute('aria-expanded','true')
    const item=rows.get(current)?.row||list.firstElementChild
    item?.focus({preventScroll:true})
    item?.scrollIntoView({block:'nearest'})
    return true
  }
  function close(){
    if(panel.open){
      panel.close()
      if(trigger.getClientRects().length)trigger.focus({preventScroll:true})
    }
    trigger.setAttribute('aria-expanded','false')
  }
  function keydown(e){
    if(!panel.open||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==='Escape'){
      e.preventDefault()
      e.stopPropagation()
      close()
    }else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      e.preventDefault()
      const active=panel.querySelector('.vp-item:focus')
      const next=e.key==='Home'?list.firstElementChild:e.key==='End'?list.lastElementChild:
        e.key==='ArrowDown'?active?.nextElementSibling||list.firstElementChild:
          active?.previousElementSibling||list.lastElementChild
      next?.focus({preventScroll:true})
      next?.scrollIntoView({block:'nearest'})
    }
  }
  trigger.onclick=open
  panel.querySelector('.close').onclick=close
  panel.addEventListener('close',()=>{if(!panel.open)trigger.setAttribute('aria-expanded','false')})
  panel.addEventListener('click',e=>{
    if(e.target!==panel)return
    const b=panel.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()
  })
  panel.addEventListener('keydown',keydown)
  window.addEventListener('hashchange',close)
  function dispose(){
    disposed=true
    close()
    window.removeEventListener('hashchange',close)
    sheet.onload=null
    rows.clear()
    panel.remove()
    trigger.remove()
    sheet.remove()
  }
  return {open,close,update,dispose}
}

