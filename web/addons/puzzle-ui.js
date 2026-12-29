// The hand and all puzzle surfaces live in WebGL. Only these small controls
// can receive a DOM pointer, so even an empty patch by the caption is room.
const glyph={
  prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',back:'M20 12H4m6-6-6 6 6 6',
  guide:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M14 9h.01',
  edge:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  tidy:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  replay:'M3 10a9 9 0 1 1 2 8m-2-8V4m0 6h6',
  full:'M3 9V3h6m6 0h6v6M9 21H3v-6m12 6h6v-6M4 4l5 5m11 11-5-5',
  upload:'M4 16v4h16v-4m-8 0V3m-5 5 5-5 5 5'
}
const pad=n=>String(n).padStart(2,'0')
const elapsed=ms=>pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)
const photoNames={'祈莉 · 树下的白裙':'白裙','祈莉 · 夏日野餐':'野餐','排练后的夕阳':'排练','海风经过的车站':'车站','八月的花火':'花火'}
function button(id,label,extra=''){
  return '<button type="button" data-do="'+id+'" title="'+label+'" aria-label="'+label+'">'+
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+glyph[id]+'"/></svg>'+extra+'</button>'
}
export function createHUD(onAction){
  const sheet=document.createElement('link')
  sheet.rel='stylesheet';sheet.href=new URL('./puzzle.css?v=8.7b25',import.meta.url).href
  document.head.append(sheet)
  const root=document.createElement('section')
  root.id='summerPuzzle';root.hidden=true
  root.setAttribute('aria-label','夏日拼图')
  root.innerHTML='<div class="pz-label"><span></span><small></small><time></time></div>'+
    '<button type="button" class="pz-peek" aria-label="拼图选项" aria-controls="pz-tools" aria-expanded="false"><i></i></button>'+
    '<div class="pz-tools" id="pz-tools" role="group" aria-label="拼图选项">'+
      button('prev','上一幅')+'<span class="pz-name"></span>'+button('next','下一幅','<span>换一幅</span>')+
      '<div class="pz-levels" role="group" aria-label="拼图片数">'+[12,24,48].map((n,i)=>
        '<button type="button" data-level="'+i+'" data-do="level" aria-label="'+n+'片">'+n+'</button>').join('')+'</div>'+
      '<div class="pz-mode">'+button('guide','参考底图')+button('edge','仅看边缘')+button('tidy','整理散片')+'</div>'+
      '<div class="pz-end" hidden>'+button('full','高清赏图','<span>高清赏图</span>')+button('replay','打散重拼','<span>打散重拼</span>')+'</div>'+
      button('upload','自选图片（可多选）')+button('back','放回抽屉')+
      '<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple hidden></div>'
  document.body.append(root)
  const find=s=>root.querySelector(s)
  const tools=find('.pz-tools'),peek=find('.pz-peek'),name=find('.pz-name')
  const caption=find('.pz-label span'),progress=find('small'),record=find('time')
  const mode=find('.pz-mode'),end=find('.pz-end'),input=find('input')
  const levels=[...find('.pz-levels').children]
  const actions=Object.fromEntries([...tools.querySelectorAll('[data-do]')].map(b=>[b.dataset.do,b]))
  const events=new AbortController()
  const listen=(target,type,callback,capture=false)=>target.addEventListener(type,callback,{capture,signal:events.signal})
  let timer=0,previous='',pending=false,pinnedOpen=false
  const mouse=matchMedia('(hover:hover)')
  function expand(open){
    root.classList.toggle('pz-shown',open)
    peek.setAttribute('aria-expanded',String(open))
    tools.inert=!open
  }
  function reveal(){
    if(root.hidden)return
    clearTimeout(timer)
    expand(true)
    if(pinnedOpen)return
    timer=setTimeout(()=>{
      if(tools.querySelector(':focus-visible')||mouse.matches&&tools.matches(':hover'))return
      expand(false)
    },2100)
  }
  // Chrome may suppress the compatibility click immediately following a
  // long touch drag. Handle that tap on release, once, on its own button.
  let press,consumed
  listen(root,'pointerdown',e=>{
    if(!e.isPrimary||e.pointerType!=='touch')return
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.do!=='upload')e.preventDefault()
    clearTimeout(timer)
    press={b,id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  listen(root,'pointercancel',()=>{press=null;reveal()})
  listen(root,'pointerup',e=>{
    if(!press||press.id!==e.pointerId)return
    const {b,x,y}=press;press=null
    reveal()
    if(b.dataset.do==='upload'||Math.hypot(e.clientX-x,e.clientY-y)>9)return
    consumed={b,x,y,time:e.timeStamp}
    if(b!==peek)activate(b)
  })
  listen(root,'click',e=>{
    const b=e.target.closest('button')
    if(!b||root.hidden)return
    // Revealing the pill puts a level button under the three dots. A
    // synthetic click at the same place must not start a different puzzle.
    if(e.detail&&consumed&&e.timeStamp-consumed.time<470&&
      (consumed.b===b||Math.hypot(e.clientX-consumed.x,e.clientY-consumed.y)<12)){
      consumed=null;return
    }
    if(b!==peek)return activate(b)
    reveal()
    if(!e.detail)actions.prev.focus({preventScroll:true})
  })
  listen(tools,'pointerenter',reveal)
  listen(tools,'pointerleave',reveal)
  listen(tools,'focusin',reveal)
  listen(tools,'focusout',reveal)
  listen(window,'pointermove',e=>{
    if(root.hidden||e.buttons||e.pointerType!=='mouse'||e.clientY<innerHeight-76)return
    if(Math.abs(e.clientX-innerWidth*.5)<Math.min(innerWidth*.5,268))reveal()
  },true)
  function activate(b){
    const k=b.dataset.do
    if(pending&&k!=='back')return
    reveal()
    if(k==='upload')input.click()
    else onAction(k,k==='level'?+b.dataset.level:undefined)
  }
  listen(input,'change',()=>{
    const files=Array.from(input.files)
    input.value=''
    if(!root.hidden&&files.length)onAction('upload',files)
  })
  function show(open){
    if(root.hidden===!open)return
    clearTimeout(timer)
    root.hidden=!open;previous='';pinnedOpen=false
    expand(false)
  }
  function update({title='',level=0,count=12,pinned=0,won=false,guide=false,edges=false,best,ms=0,reading=false,local=false,busy=false,held=false}){
    const state=[title,level,count,pinned,won,guide,edges,best,won?ms:0,reading,local,busy,held].join('|')
    if(previous===state)return
    previous=state;pending=busy
    caption.textContent='夏日拼图 · '+(title.startsWith('祈莉')?'祈莉':title||'祈莉')
    progress.textContent=busy?'铺开中…':pad(pinned)+' / '+count
    name.textContent=photoNames[title]||(local?'自选':title)
    name.title=title
    record.hidden=!won||!ms
    record.textContent=won?elapsed(ms)+(best?'  ·  最佳 '+elapsed(best):''):''
    mode.hidden=won;end.hidden=!won
    root.classList.toggle('pz-finished',won)
    const pin=won&&held&&!busy
    if(pin!==pinnedOpen){
      pinnedOpen=pin
      clearTimeout(timer)
      expand(pin)
    }
    levels.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===level)))
    actions.guide.setAttribute('aria-pressed',String(guide))
    actions.edge.setAttribute('aria-pressed',String(edges))
    actions.full.setAttribute('aria-pressed',String(reading))
    const label=reading?'恢复原尺寸':'高清赏图'
    actions.full.querySelector('span').textContent=label
    actions.next.setAttribute('aria-label',won?'换一幅':'下一幅')
    actions.full.title=label;actions.full.setAttribute('aria-label',label)
  }
  function dispose(){
    clearTimeout(timer);events.abort();root.remove();sheet.remove()
  }
  return {root,show,update,reveal,dispose}
}
