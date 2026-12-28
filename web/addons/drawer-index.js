// The same configuration and lifecycle as the 3D drawers. This panel is
// useful when the desk blocks the view of the last two library drawers.
const css=`
#drawerIndexLink{display:flex;justify-content:flex-start;gap:14px;width:100%;min-height:55px;margin:0 0 17px;padding:10px 17px;background:linear-gradient(106deg,#a96f4045,#713c321c);border:1px solid #eebb854d;border-radius:11px}
#drawerIndexLink:hover{background-color:#ffc49315}
#drawerIndexLink svg{color:var(--honey);width:23px;height:23px}
#drawerIndexLink b{font-size:16px}
#drawerIndexLink span{font:13px system-ui;opacity:.83;margin-left:auto}
#drawerIndexLink i{font:21px Georgia;color:var(--honey)}
#drawerIndex{width:min(640px,94vw);max-height:min(92dvh,960px);padding:0;overflow:hidden;color:var(--paper);background:linear-gradient(130deg,#392628fa,#241c25fc 55%);box-shadow:0 30px 90px #100812aa;border:1px solid #eec4984a}
#drawerIndex[open]{display:flex;flex-direction:column}
#drawerIndex header,#drawerIndex footer{display:flex;align-items:center;gap:13px;padding:15px 24px;flex-shrink:0}
#drawerIndex header{border-bottom:1px solid #ffe3b62b}
#drawerIndex header h2{font-style:italic;font-weight:500;white-space:nowrap}
#drawerIndex header small{display:block;margin-bottom:2px;color:#e5b581;font:italic 12px Georgia;letter-spacing:.17em}
#drawerIndex header output{font:13px system-ui;color:#ffddaa;margin-left:auto}
#drawerIndex header .close{background:#fff1cc0f}
#drawerIndex .di-body{overflow-y:auto;overscroll-behavior:contain;padding:3px 25px 13px;scrollbar-width:thin;scrollbar-color:#94644588 transparent}
#drawerIndex h3{font-size:13px;display:flex;align-items:center;gap:8px;color:#f7ca96;margin:13px 0 4px;letter-spacing:.09em}
#drawerIndex h3 i{font:italic 12px Georgia;color:#dca570;letter-spacing:.13em}
#drawerIndex h3:after{content:"";height:1px;flex:1;margin-left:6px;background:linear-gradient(90deg,#ffdda842,#ffdda805)}
#drawerIndex .di-row{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,3fr) auto;align-items:center;column-gap:10px;padding:3px 0;border-bottom:1px solid #fff4dc0d;min-height:42px}
#drawerIndex .di-row:last-child{border-bottom:0}
#drawerIndex button:focus-visible{outline-offset:1px}
#drawerIndex .di-point{display:flex;justify-content:flex-start;min-width:0;text-align:left;gap:10px;min-height:32px;padding:0 3px;font:500 14px/1.35 system-ui}
#drawerIndex .di-point span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#drawerIndex .di-point svg{width:16px;height:16px;color:#e2bd96}
#drawerIndex .di-row[data-open=true] .di-point svg{stroke:#ffd079;filter:drop-shadow(0 0 4px #ed994d)}
#drawerIndex .di-items{color:#bfaa9c;font-size:12px}
#drawerIndex .di-items button{display:block;min-height:31px;color:var(--honey);text-align:left;max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:13px}
#drawerIndex .di-items button:hover{text-decoration:underline;text-underline-offset:4px}
#drawerIndex .di-toggle,#drawerIndex footer button{font:13px system-ui;min-width:82px;min-height:31px;border:1px solid #f3be8440;border-radius:8px;background:#ffe6c008;color:#f3d1ac}
#drawerIndex .di-toggle:before{content:"";width:6px;height:6px;border-radius:50%;border:1px solid #efc28aa1;box-sizing:border-box}
#drawerIndex .di-toggle:hover,#drawerIndex footer button:hover{background:#ffcd8430}
#drawerIndex .di-toggle[aria-pressed=true]{background:#f9d298;color:#3f2423}
#drawerIndex .di-toggle[aria-pressed=true]:before{background:#7e4828;border-color:#7e4828}
#drawerIndex footer{justify-content:space-between;font:12px/1.5 system-ui;color:#d1b7a2;background:#150d171f;border-top:1px solid #ffe3b62b}
#drawerIndex footer button{flex-shrink:0}
#drawerIndex footer button:disabled{opacity:.4;cursor:default}
@media(max-width:550px){
 #drawerIndexLink{gap:9px;padding:9px 11px;margin-bottom:12px}
 #drawerIndexLink span{font-size:12px}
 #drawerIndex header,#drawerIndex footer{padding:12px 15px;gap:10px}
 #drawerIndex header h2{font-size:22px}
 #drawerIndex header output{font-size:12px}
 #drawerIndex .di-body{padding:2px 14px 13px}
 #drawerIndex .di-row{column-gap:4px;grid-template-columns:minmax(0,1.58fr) minmax(0,1fr) 62px;min-height:48px}
 #drawerIndex .di-point{gap:5px;font-size:12px;min-height:41px;padding-left:0}
 #drawerIndex .di-point svg{width:13px;height:13px}
 #drawerIndex .di-items button{font-size:12px;min-height:37px}
 #drawerIndex .di-toggle,#drawerIndex footer button{font-size:12px;min-height:36px;min-width:62px;gap:5px}
 #drawerIndex footer button{padding:0 7px}
}
`

export function install(room){
  let dispose,refresh
  room.registerAddon('drawer-index',{
    init(ctx){
      const directory=document.getElementById('directory')
      const node=(tag,parent,txt,cls)=>{
        const e=document.createElement(tag)
        if(txt!==undefined)e.textContent=txt
        if(cls)e.className=cls
        if(tag==='button')e.type='button'
        parent.appendChild(e)
        return e
      }
      const style=node('style',document.head,css)
      const entry=node('button',directory)
      entry.id='drawerIndexLink'
      entry.setAttribute('aria-haspopup','dialog')
      entry.setAttribute('aria-controls','drawerIndex')
      entry.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 12h20M10 8h4M10 16h4"/></svg><b>抽屉索引</b><span>正在整理…</span><i aria-hidden="true">›</i>'
      entry.disabled=true
      const caption=entry.querySelector('span')
      directory.insertBefore(entry,directory.querySelector('#signature'))
      const dialog=node('dialog',document.body)
      dialog.id='drawerIndex'
      dialog.setAttribute('aria-labelledby','drawerIndexTitle')
      const header=node('header',dialog)
      const heading=node('div',header)
      node('small',heading,'ROOM ARCHIVE')
      node('h2',heading,'抽屉索引').id='drawerIndexTitle'
      const output=node('output',header)
      const close=node('button',header,'×','close')
      close.setAttribute('aria-label','关闭')
      close.onclick=()=>dialog.close()
      const list=node('div',dialog,'','di-body')
      const footer=node('footer',dialog)
      node('span',footer,'点抽屉名称定位，点藏品名拿起翻看。')
      const shut=node('button',footer,'全部推回')
      const rows=new Map()
      const all=ctx.meta.drawers
      const aim=row=>{
        const {opened,closed,id}=row
        const k=id.startsWith('archive') ? .32 : .45
        const keep=closed.map((c,i)=>c+k*(opened[i]-c)-ctx.meta.origin[i])
        const [x,y,z]=keep
        dialog.close()
        const archive=id.startsWith('archive')
        ctx.focusView(Math.atan2(x,-z),Math.atan2(y+.05,Math.hypot(x,z)),archive?34:31)
        if(id==='archive06')ctx.notify('桌脚挡住了这一格，可在抽屉索引中直接拉开或推回。')
      }
      for(const [prefix,label,en] of [['desk','书桌','DESK'],['bedside','床头柜','BEDSIDE'],['archive','左侧书架','ARCHIVE']]){
        const group=node('section',list)
        node('i',node('h3',group,label),en)
        const items=all.filter(x=>x.id.startsWith(prefix)).sort((a,b)=>a.id.localeCompare(b.id))
        if(prefix!=='archive')items.reverse()
        for(const row of items){
          const id=row.id
          const line=node('div',group,'','di-row')
          line.dataset.drawer=id
          const point=node('button',line,'','di-point')
          point.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="10" cy="10" r="6.5"/><path d="M10 1v5M1 10h5M10 14v5M14 10h5"/></svg>'
          const name=node('span',point)
          point.onclick=()=>aim(row)
          const contents=node('div',line,'','di-items')
          const toggle=node('button',line,'拉开','di-toggle')
          toggle.dataset.toggle=id
          toggle.onclick=()=>{ctx.drawerAPI?.toggle(id);refresh()}
          rows.set(id,{line,name,point,contents,toggle})
        }
      }
      shut.onclick=()=>{for(const id of rows.keys())ctx.drawerAPI?.close(id);refresh()}
      let prev=null
      refresh=()=>{
        const api=ctx.drawerAPI
        if(!api){
          if(!entry.disabled){entry.disabled=true;caption.textContent='正在整理…'}
          prev=null
          return
        }
        if(!dialog.open&&!directory.open&&prev===api)return
        prev=api
        let total=0,opencount=0
        for(const [id,row] of rows){
          const item=api.getState(id)
          if(!item)continue
          const {line,point,name,toggle,contents}=row
          const n=item.name||id
          total+=item.items.length
          if(item.open)opencount++
          if(!dialog.open)continue
          if(name.textContent!==n){
            name.textContent=n
            point.setAttribute('aria-label','定位 '+n)
            point.title='定位 '+n
          }
          const action=item.open?'推回':'拉开'
          const state=item.moving?(item.open?'拉开中':'推回中'):action
          if(toggle.textContent!==state)toggle.textContent=state
          if(line.dataset.open!==String(item.open)){
            line.dataset.open=String(item.open)
            toggle.setAttribute('aria-pressed',line.dataset.open)
          }
          const accessible=action+' '+n
          if(toggle.getAttribute('aria-label')!==accessible)toggle.setAttribute('aria-label',accessible)
          const version=item.items[0]?.object||null
          if(row.version===version)continue
          row.version=version
          contents.replaceChildren()
          if(item.items.length){
            for(const obj of item.items){
              const b=node('button',contents,obj.title+' ↗')
              b.title=obj.title;b.dataset.detail=obj.id
              b.onclick=()=>{
                dialog.close()
                api.inspect(id,obj.id)
              }
            }
          }else contents.textContent='空抽屉'
        }
        const info=rows.size+' 格　·　'+total+' 件藏品'
        if(caption.textContent!==info)caption.textContent=info
        if(entry.disabled)entry.disabled=false
        const count='已拉开 '+opencount+' / '+rows.size
        if(output.textContent!==count)output.textContent=count
        if(shut.disabled!==!opencount)shut.disabled=!opencount
      }
      entry.onclick=()=>{
        directory.close()
        dialog.showModal()
        refresh()
        list.scrollTop=0
      }
      dialog.onclick=e=>{
        if(e.target!==dialog)return
        const r=dialog.getBoundingClientRect()
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
      }
      dialog.onclose=()=>{
        document.querySelector('#pages')?.focus({preventScroll:true})
      }
      dispose=()=>{
        if(dialog.open)dialog.close()
        entry.remove();dialog.remove();style.remove()
        rows.clear();refresh=null
      }
      refresh()
    },
    update(){refresh?.()},
    dispose(){dispose?.()}
  })
}

