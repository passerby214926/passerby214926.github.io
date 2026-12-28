// No overlay is mounted until a catalogue shortcut is used. This sheet never
// owns the inspected object, its pointer capture or its animation.
const labels={library:'游戏书架',console:'功放柜',books:'设定集'}
const normal=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,'')
export function caseDirectory({shelves,take,inspect,current,alternate}){
  const signal=new AbortController()
  let sheet,style,prior,source,mode,input,results,candidates,index
  const listen=(el,type,fn)=>el.addEventListener(type,fn,{capture:true,signal:signal.signal})
  function create(tag,parent,label,cls){
    const item=document.createElement(tag)
    if(cls)item.className=cls
    if(label)item.textContent=label
    parent.append(item)
    return item
  }
  function hide(){
    if(!mode)return false
    mode=null;delete document.body.dataset.caseCatalog
    sheet.remove();sheet=null
    if(prior?.isConnected)prior.focus({preventScroll:true})
    prior=null
    return true
  }
  function open(next){
    if(!mode){
      if(document.querySelector('dialog[open]')||document.getElementById('room')?.inert||
        (inspect.active&&!current())||inspect.phase==='returning')return false
      prior=document.activeElement
      if(!style){
        style=create('link',document.head)
        style.rel='stylesheet';style.href=new URL('./case-directory.css?v=8.7b1',import.meta.url).href
      }
      sheet=create('section',document.body,null,'caseDirectory')
      sheet.tabIndex=-1
      sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true')
      sheet.onpointerdown=e=>{if(e.target===sheet)hide()}
      sheet.oncontextmenu=e=>{e.preventDefault();hide()}
    }
    sheet.setAttribute('aria-label',next==='search'?'检索藏品':'藏品资料')
    mode=next;document.body.dataset.caseCatalog=next
    sheet.replaceChildren()
    return true
  }
  function panel(name){
    const card=create('div',sheet,null,'cdSheet')
    const header=create('header',card)
    create('b',header,name)
    const close=create('button',header,'×')
    close.setAttribute('aria-label','关闭');close.onclick=hide
    return card
  }
  function highlight(n){
    if(!candidates.length)return
    results.children[index]?.removeAttribute('aria-selected')
    index=(n+candidates.length)%candidates.length
    const row=results.children[index]
    row.setAttribute('aria-selected','true')
    input.setAttribute('aria-activedescendant',row.id)
    row.scrollIntoView({block:'nearest'})
  }
  function choose(n){
    const entry=candidates[n]
    if(!entry)return
    hide()
    take(entry)
  }
  function update(){
    const term=normal(input.value)
    candidates=shelves[source].filter(({record:r})=>{
      if(!term)return true
      if(/^\d+$/.test(term)&&+term<300)return r.no===+term
      if(/^v\d+$/.test(term))return r.v===term
      return normal([r.name,r.orig,r.rom,r.studio,r.year,r.no,r.v].join(' ')).includes(term)
    })
    results.replaceChildren()
    input.removeAttribute('aria-activedescendant')
    index=0
    if(!candidates.length)create('p',results,'没有找到这件藏品')
    candidates.forEach(({record},i)=>{
      const result=create('button',results)
      result.setAttribute('role','option');result.id='cd-result-'+i
      result.tabIndex=-1
      create('small',result,String(record.no).padStart(source==='books'?2:3,'0'))
      create('span',result,record.name)
      result.onclick=()=>choose(i)
    })
    highlight(0)
  }
  function search(src){
    if(!open('search'))return false
    const study=document.getElementById('view').dataset.detail
    source=Object.hasOwn(labels,src)?src:current()?.source||(study==='artbooks'?'books':study==='console'?'console':'library')
    const card=panel('收藏检索')
    const nav=create('nav',card)
    for(const [k,label] of Object.entries(labels)){
      const button=create('button',nav,label)
      button.setAttribute('aria-pressed',k===source)
      button.onclick=()=>{
        source=k
        for(const el of nav.children)el.setAttribute('aria-pressed',el===button)
        update();input.focus()
      }
    }
    input=create('input',card)
    input.placeholder='名称、社团或编号'
    input.type='search';input.autocomplete='off'
    input.setAttribute('aria-label',input.placeholder)
    input.setAttribute('role','combobox');input.setAttribute('aria-expanded','true')
    results=create('div',card,null,'cdResults')
    results.id='cdResults';results.setAttribute('role','listbox')
    input.setAttribute('aria-controls',results.id)
    input.oninput=update
    create('small',card,'↑ ↓ 选择　回车取出　I 查看手中藏品资料')
    update();input.focus({preventScroll:true})
    return true
  }
  function link(parent,label,href,local=false){
    if(!href||!local&&!/^https?:\/\//.test(href))return
    const a=create('a',parent,label+' ↗')
    a.href=local?new URL('../'+href,import.meta.url).href:href
    a.target='_blank';a.rel='noreferrer noopener'
  }
  function info(){
    const e=current()
    if(!e||!open('info'))return false
    const card=panel(e.record.name),box=e.box
    const body=create('div',card,null,'cdResults')
    create('p',body,e.subheading)
    if(e.record.orig&&e.record.orig!==e.record.name)create('p',body,e.record.orig)
    create('p',body,box.edition)
    create('p',body,box.note)
    if(box.frontNote)create('p',body,box.frontNote)
    if(e.record.box.alternate){
      const alt=create('button',body,e.alternate?'查看初回版':'查看豪华限定版')
      alt.onclick=()=>{hide();alternate()}
    }
    const refs=create('p',body)
    link(refs,'作品',e.record.url)
    const credit=box.frontSource||box.coverSource||e.record.coverSource
    if(credit!==e.record.url)link(refs,'正面图源',credit)
    link(refs,'版本依据',box.source)
    if(box.sideSource!==box.source)link(refs,'侧封依据',box.sideSource)
    for(const [side,name] of [['front','正面'],['spine','书脊'],['back','背面'],['other','另一侧'],['lid','顶盖']]){
      link(body,name,box[side],true)
    }
    for(const image of e.record.box.compare||[]){const p=create('p',body);link(p,image.label,image.file,true)}
    sheet.focus({preventScroll:true})
    return true
  }
  listen(window,'keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.isComposing)return
    const key=event.key
    if(!mode){
      if(key!=='/'||event.repeat||event.target.closest?.('input,textarea,[contenteditable]')||!search())return
    }else if(key==='Escape')hide()
    else if(mode==='search'&&key==='ArrowUp')highlight(index-1)
    else if(mode==='search'&&key==='ArrowDown')highlight(index+1)
    else if(mode==='search'&&key==='Enter'&&document.activeElement===input)choose(index)
    else if(key==='Tab'){
      const controls=Array.from(sheet.querySelectorAll('input,button:not([tabindex="-1"]),a'))
      const i=controls.indexOf(document.activeElement)
      controls[(i+controls.length+(event.shiftKey?-1:1))%controls.length].focus()
    }else{event.stopPropagation();return}
    event.preventDefault();event.stopImmediatePropagation()
  })
  listen(window,'hashchange',hide)
  return {search,info,hide,dispose(){hide();signal.abort();style?.remove()}}
}
