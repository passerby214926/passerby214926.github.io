// Selection inside a text field is intentional. All images, labels and
// links outside one belong to the room's pointer gestures.
function guardDrags(signal){
  document.addEventListener('dragstart',e=>{
    if(!e.target.closest?.('input,textarea,[contenteditable]:not([contenteditable=false])'))e.preventDefault()
  },{capture:true,signal})
}

// The separate gallery has no room instance or HUD.
if(document.body?.classList.contains('album'))guardDrags()

export function install(room){
  const events=new AbortController(),{signal}=events
  const body=document.body
  const delay=3000
  let due=0,timer=0,watch
  function sleep(){
    timer=0
    const left=due-performance.now()
    if(left>0){timer=setTimeout(sleep,Math.ceil(left));return}
    body.dataset.hudQuiet=''
  }
  function wake(){
    if(body.hasAttribute('data-hud-quiet'))delete body.dataset.hudQuiet
    due=performance.now()+delay
    if(!timer)timer=setTimeout(sleep,delay)
  }
  function init(){
    guardDrags(signal)
    const on=(node,name)=>node.addEventListener(name,wake,{capture:true,passive:true,signal})
    for(const name of ['pointermove','pointerdown','pointerup','pointercancel','wheel','keydown','focusin','input']){
      on(document,name)
    }
    on(window,'hashchange')
    on(document,'visibilitychange')
    // The visible captions collapse to glyphs. Preserve names in the
    // accessibility tree, including the day/night destination change.
    const controls=document.querySelector('#quick')
    function label(){
      for(const node of controls.querySelectorAll('button')){
        const name=node.textContent.trim()
        node.title=name
        node.setAttribute('aria-label',name)
      }
    }
    watch=new MutationObserver(label)
    watch.observe(controls,{subtree:true,childList:true,characterData:true})
    label()
    document.querySelector('#pages').title='全部网页'
    room.roamAPI={wake,get quiet(){return body.hasAttribute('data-hud-quiet')}}
    wake()
  }
  function dispose(){
    watch?.disconnect()
    events.abort()
    clearTimeout(timer)
    delete body.dataset.hudQuiet
    delete room.roamAPI
  }
  room.registerAddon('roam',{init,dispose})
}
