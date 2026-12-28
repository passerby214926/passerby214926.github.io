// One dispatcher determines who owns a gesture. The topmost layer alone
// handles Back. It must never cascade from a card into the room underneath.
export const clickRadius=6
export function bindInteraction(room,controls){
  const $=s=>document.querySelector(s),body=document.body
  const listeners=new AbortController(),signal=listeners.signal
  const drawers=[]
  const topDialog=()=>[...document.querySelectorAll('dialog[open]')].at(-1)
  function mode(){
    if(room.puzzleAPI?.active)return 'puzzle'
    if(body.dataset.caseCatalog)return 'catalog'
    if(room.inspectAPI?.active)return room.postersAPI?.state.container?'poster':'held'
    if(room.fxAPI?.modal)return 'optics'
    const dialog=topDialog()
    if(dialog)return dialog.id==='vinylPicker'?'vinyl':'dialog'
    if(!$('#mixer').hidden||!$('#tuner').hidden)return 'menu'
    if(body.classList.contains('in-album'))return 'gallery'
    if(room.keepsakesAPI?.active)return 'keepsake'
    const spin=room.vinylAPI?.getState()?.phase
    if(spin&&spin!=='idle')return 'vinyl'
    if(drawers.length)return 'drawer'
    if(controls.study()||body.dataset.channel==='gallery')return 'focus'
    return 'roam'
  }
  function back(){
    const active=mode()
    if(room.ramuneAPI?.lamunation.active&&['roam','focus','drawer','vinyl'].includes(active))
      return room.ramuneAPI.cancelShow()
    if(room.cinemaAPI?.zen&&['roam','focus','drawer','menu'].includes(active)){
      room.cinemaAPI.setZen(false);return true
    }
    if(['roam','focus','drawer'].includes(active)&&room.fxAPI?.cancelBed?.())return true
    if(['roam','focus','drawer'].includes(active)&&room.eggsAPI?.cancel())return true
    switch(active){
      case 'puzzle':return room.puzzleAPI.dismiss()
      case 'optics':return room.fxAPI.back()
      case 'catalog':return room.casesAPI?.dismiss?.()??false
      case 'poster':case 'held':room.inspectAPI.close();return true
      case 'menu':case 'gallery':return controls.backUI()
      case 'dialog':case 'vinyl':{
        const d=topDialog()
        if(d){
          if(d.id==='viewer')d.querySelector('#close')?.click()
          else d.close()
          return true
        }
        return controls.backFocus()
      }
      case 'keepsake':return room.keepsakesAPI.close()
      case 'drawer':return room.drawerAPI.close(drawers.at(-1))
      case 'focus':return controls.backFocus()
      default:return false
    }
  }
  const api={
    get mode(){return mode()},
    get blocked(){return ['puzzle','menu','gallery','dialog','vinyl','optics'].includes(mode())},
    take(){controls.cancel();room.keepsakesAPI?.close(false);controls.hideMenu()},
    release:controls.cancel,back,
    drawer(id,on){
      const i=drawers.indexOf(id)
      if(i>=0)drawers.splice(i,1)
      if(on)drawers.push(id)
    }
  }
  room.interaction=api
  function dismiss(e){
    if(body.dataset.caseCatalog)return
    const context=e.type==='contextmenu'
    if(!context&&e.key!=='Escape')return
    if(context&&e.target.closest?.('input,textarea,[contenteditable=true]'))return
    const consume=e.repeat||back()
    if(consume||context){
      e.preventDefault();e.stopImmediatePropagation()
      controls.cancel()
    }
  }
  window.addEventListener('keydown',dismiss,{capture:true,signal})
  window.addEventListener('contextmenu',dismiss,{capture:true,signal})
  window.addEventListener('blur',controls.cancel,{signal})
  window.addEventListener('hashchange',()=>{room.inspectAPI?.restoreNow();controls.cancel()},{capture:true,signal})
  window.addEventListener('pagehide',e=>{if(!e.persisted)listeners.abort()},{signal})
}
