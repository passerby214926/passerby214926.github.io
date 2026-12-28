import works from './data.js?v=7.4'
import {site} from '../config.js?v=7.4'
import {textureSource} from '../art/hires.js?v=8.7b16'

const markup=`<div class="album-top"><a id="back" href="../#gallery">回到房间</a></div>
<div class="album-content">
<header class="album-head">

<div class="headline"><h1>图库</h1><div class="edition"><span id="brand"></span><b id="count"></b></div></div>
</header>
<main id="grid" aria-label="图片集"></main>
</div>
<span class="sr" aria-live="polite" id="msg"></span>
`
const pad=n=>String(n).padStart(2,'0')
const node=(tag,cls,text='')=>{
  const el=document.createElement(tag)
  el.className=cls;el.textContent=text
  return el
}
const timers=new WeakMap()
function resetButton(button){
  clearTimeout(timers.get(button))
  if(button.dataset.initial)button.textContent=button.dataset.initial
  button.classList.remove('done')
}

export async function copyLink(button,text,message){
    button.dataset.initial ||= button.textContent
    let success=false
    try{await navigator.clipboard.writeText(text);success=true}
    catch{
      const input=node('textarea','sr')
      input.value=text;(document.querySelector('#viewer[open]')||document.body).append(input)
      input.focus({preventScroll:true});input.select()
      try{success=document.execCommand('copy')}catch{}
      input.remove();button.focus({preventScroll:true})
    }
    clearTimeout(timers.get(button))
    button.textContent=success?'已复制':'复制失败'
    button.classList.toggle('done',success)
    if(message)message.textContent=button.textContent
    timers.set(button,setTimeout(()=>resetButton(button),1400))
  }


let singleton
function sharedViewer(){
  if(singleton)return singleton
  const host=node('div','album viewer-host')
  host.innerHTML=`<dialog id="viewer" aria-labelledby="title">
  <div id="panel">
    <div id="stage" class="frame"><img id="full" alt=""><i class="rail"></i></div>
    <footer class="viewer-foot">
      <div id="caption"><strong id="title"></strong><small id="subtitle"></small></div>
      <div id="actions"><button id="link">复制链接</button><button id="md">复制 Markdown</button><a id="download" download>下载原图</a></div>
      <nav><button id="prev" aria-label="上一张" title="上一张">←</button><button id="next" aria-label="下一张" title="下一张">→</button><button id="close" aria-label="关闭" title="关闭">×</button></nav>
    </footer>
    <span class="sr" aria-live="polite" id="viewerMsg"></span>
  </div>
</dialog>
`
  document.body.append(host)
  const $=s=>host.querySelector(s),viewer=$('#viewer')
  let move,exit
  const step=n=>move(n),onClose=()=>exit()
  $('#next').onclick=()=>step(1)
  $('#prev').onclick=()=>step(-1)
  $('#close').onclick=onClose
  viewer.addEventListener('cancel',e=>{e.preventDefault();onClose()})
  viewer.addEventListener('click',e=>{if(e.target===viewer)onClose()})
  viewer.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault();e.stopPropagation();step(e.key==='ArrowRight'?1:-1)
    }
  })

  function show(works,current,url,onStep,onExit){
    move=onStep;exit=onExit
    const item=works[current]
    const copy=(button,text)=>copyLink(button,text,$('#viewerMsg'))
    viewer.style.setProperty('--v-glow',item.glow.join(' '))
    // Keep the original file for download. Clip the game's bottom dialogue
    // strip only for the two official mobile samples, also in the lightbox.
    const visible=item.visibleHeight||item.height
    viewer.style.setProperty('--r',item.width/visible)
    $('#full').style.objectFit=item.visibleHeight?'cover':'contain'
    $('#full').style.objectPosition=item.visibleHeight?'center top':'center center'
    const display=textureSource(url(item.raw))
    viewer.style.setProperty('--maxw',Math.max(720,item.width,display.width)+'px')
    $('#stage').classList.toggle('is-cut',item.isCut)
    $('#full').alt=item.title;$('#full').src=display.url
    $('#title').textContent=item.title
    $('#subtitle').textContent=item.subtitle+'　'+item.width+' × '+item.height+'　'+pad(current+1)+' / '+pad(works.length)
    $('#download').href=url(item.raw);$('#download').download=decodeURIComponent(item.raw.split('/').pop())
    resetButton($('#link'));resetButton($('#md'))
    $('#link').onclick=e=>copy(e.currentTarget,url(item.raw))
    $('#md').onclick=e=>copy(e.currentTarget,'!['+item.title+']('+url(item.raw)+')')
    if(!viewer.open)viewer.showModal()
  }

  singleton={viewer,show}
  return singleton
}

// This session borrows the lightbox only. It does not mount a list, route, or change the camera.
export function viewPrint(items,item,resolve,exit){
  const box=sharedViewer()
  let i=items.indexOf(item)
  function step(delta){
    i=(i+delta+items.length)%items.length
    box.show(items,i,resolve,step,exit||(()=>box.viewer.close()))
  }
  step(0)
  return box.viewer
}

export function mountGallery({root,prefix='./',onBack,onSelect,onClose}){
  root.innerHTML=markup
  const $=s=>root.querySelector(s),grid=$('#grid'),box=sharedViewer(),viewer=box.viewer
  const scroller=root===document.body?document.scrollingElement:root
  const base=new URL(prefix,document.baseURI)
  const url=file=>new URL(file,base).href
  $('#brand').textContent=site.latin
  $('#count').textContent=pad(works.length)+' / GALLERY'
  if(onBack){
    $('#back').href='#gallery'
    $('#back').onclick=e=>{e.preventDefault();onBack()}
  }

  let current=-1,origin=null,restoreFrame=0
  const cards=works.map((item,i)=>{
    const card=node('article','card'),open=node('button','frame'),pic=node('img',''),info=node('div','info')
    card.style.setProperty('--i',Math.min(i,10))
    card.style.setProperty('--glow',item.glow.join(' '))
    card.style.setProperty('--r',item.r)
    open.classList.toggle('is-cut',item.isCut)
    open.setAttribute('aria-label','查看 '+item.title)
    pic.alt=item.title;pic.width=item.width;pic.height=item.height
    if(i>5)pic.loading='lazy'
    pic.src=url(item.thumb)
    open.append(pic,node('i','rail'));open.onclick=()=>onSelect(item.id,false)
    const button=node('button','copy','复制链接')
    button.onclick=()=>copyLink(button,url(item.raw),$('#msg'))
    info.append(node('span','name',item.title),button)
    card.append(open,info)
    return card
  })

  let lastWidth=0,mode,layoutFrame=0
  function layout(){
    layoutFrame=0
    const width=grid.getBoundingClientRect().width,narrow=matchMedia('(max-width:639px)').matches
    if(!width||(lastWidth===width&&narrow===mode))return
    lastWidth=width;mode=narrow
    // Resolve the gap before writing the DOM. No measuring nodes inside an observer.
    const gutter=parseFloat(getComputedStyle(grid).columnGap)
    const target=Math.max(265,Math.min(510,width*.383))
    const frag=document.createDocumentFragment()
    let i=0
    while(i<works.length){
      const row=node('div','row')
      let sum=0,j=i
      const height=()=> (width-gutter*(j-i-1))/sum
      do{
        const r=works[j].r
        if(j>i&&height()<=target*1.23&&Math.abs(height()-target)<Math.abs((width-gutter*(j-i))/(sum+r)-target))break
        sum+=r;j++
      }while(j<works.length&&!narrow&&height()>target)
      const h=j===works.length?Math.min(height(),target):height()
      row.style.setProperty('--h',h+'px')
      row.append(...cards.slice(i,j));frag.append(row)
      i=j
    }
    grid.replaceChildren(frag)
  }
  const schedule=()=>{if(!layoutFrame)layoutFrame=requestAnimationFrame(layout)}
  layout()
  const observer=new ResizeObserver(schedule)
  observer.observe(grid)
  window.addEventListener('resize',schedule)

  function dismiss(){
    if(!viewer.open)return
    const saved=origin
    viewer.close()
    current=-1;origin=null
    saved.trigger.focus({preventScroll:true})
    // Restore the original trigger, even if next/previous changed the displayed photo.
    const restore=()=>{scroller.scrollTop=saved.top;scroller.scrollLeft=saved.left}
    restore()
    restoreFrame=requestAnimationFrame(restore)
  }
  function sync(id,locate=false){
    const index=works.findIndex(item=>item.id===id)
    if(index<0){dismiss();return}
    cancelAnimationFrame(restoreFrame)
    current=index
    const item=works[current]
    if(!viewer.open){
      const card=cards[index]
      if(locate)card.scrollIntoView({block:'center',behavior:'instant'})
      origin={top:scroller.scrollTop,left:scroller.scrollLeft,trigger:card.querySelector('.frame')}
    }
    box.show(works,index,url,step,onClose)
  }
  const step=n=>onSelect(works[(current+n+works.length)%works.length].id,true)
  return {sync,dismiss,viewer,back:$('#back'),schedule}
}

// A photo creates one browser entry. Changing photo replaces that entry.
export function photoHistory({root,prefix,onBack,hashPrefix='',listHash=''}){
  const hashFor=id=>hashPrefix+encodeURIComponent(id)
  const album=mountGallery({root,prefix,onBack,
    onSelect(id,replace){
      if(replace)history.replaceState(history.state,'','#'+hashFor(id))
      else history.pushState({natsu:'photo'},'','#'+hashFor(id))
      album.sync(id)
    },
    onClose(){
      if(history.state?.natsu==='photo')history.back()
      else{
        history.replaceState(null,'',location.pathname+location.search+listHash)
        album.dismiss()
      }
    }
  })
  return album
}
export function decodeId(value){
  try{return decodeURIComponent(value)}catch{return ''}
}
