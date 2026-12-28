import {fetchWithRetry,loadPrint} from '../network.js'
import {printSample,stock,finishPrint} from './drawer-prints.js?v=8.7b15'

// Units are metres in Three.js Y-up space. The data origin for each item is
// the centre of the usable drawer floor, NOT the drawer's front pivot.
const web=new URL('../',import.meta.url)
const configURL=new URL('drawers.json',web)
const radians=x=>x*Math.PI/180
const types=new Set(['card','disc','note','glb','puzzle'])

function mountItem(ctx,item,tex,external){
  const T=ctx.THREE
  const anchor=new T.Group(),face=new T.Group()
  anchor.name='Collectible / '+item.id
  const p=item.position||[0,.001,0]
  const [pitch,yaw,roll]=(item.rotation||(item.type==='glb'?[0,0,0]:[-90,0,0])).map(radians)
  const scale=item.scale??1
  anchor.position.fromArray(p)
  anchor.rotation.y=yaw
  face.rotation.set(pitch,0,roll,'XYZ')
  if(Array.isArray(scale))face.scale.fromArray(scale)
  else face.scale.setScalar(scale)
  anchor.add(face)
  let print
  if(external)face.add(external)
  else{
    const disc=item.type==='disc'
    const [w,h]=item.size||(disc?[.12,.12]:[.16,.10])
    print=stock(T,face,item,tex,w,h)
    // The deepest archive would otherwise hide a disc behind its tall front.
    // The slotted easel rests on the moving floor and is part of the pick.
    if(item.stand&&p[1]>.017){
      const wood=new T.MeshStandardMaterial({color:0x8f5530,roughness:.48})
      const trim=new T.MeshStandardMaterial({color:0xb79957,roughness:.34,metalness:.51})
      function rail(x,y,z,a,b,d,mat){
        const o=new T.Mesh(new T.BoxGeometry(a,b,d),mat)
        o.position.set(x,y,z);anchor.add(o)
      }
      const reach=Math.min(.101,w*.71)
      const drop=p[1]
      rail(0,.004-drop,-.009,reach,.008,.066,wood)
      rail(0,.0084-drop,.020,reach*.92,.001,.002,trim)
      // Align the brass backing plate to the printed face, with a small
      // spindle through the central hole of the mounted disc.
      const backing=new T.Mesh(new T.BoxGeometry(reach,.023,.011),wood)
      backing.position.z=-.0065
      // The stand, hub and crossbar stay in the drawer when the paper or CD lifts.
      const base=new T.Group()
      base.rotation.copy(face.rotation);base.scale.copy(face.scale);anchor.add(base)
      base.add(backing)
      if(disc){
        const hub=new T.Mesh(new T.CylinderGeometry(.0068,.007,.0058,32),trim)
        hub.rotation.x=Math.PI/2
        hub.position.z=.0004
        base.add(hub)
      }
      const gap=.013*face.scale.z
      const y=Math.sin(pitch)*gap,z=-Math.cos(pitch)*gap
      for(const sign of [-1,1]){
        const x=sign*reach*.29*face.scale.x
        rail(x,(y+.008-drop)/2,z,.006,drop+y-.008,.006,wood)
      }
      rail(0,y,z,reach*face.scale.x,.005,.006,trim)
    }
  }
  return {anchor,print}
}

function release(root){
  root.removeFromParent()
  const resources=new Set()
  root.traverse(node=>{
    if(node.geometry)resources.add(node.geometry)
    for(const m of Array.isArray(node.material)?node.material:[node.material]){
      if(!m)continue
      resources.add(m)
      for(const tex of Object.values(m))if(tex?.isTexture)resources.add(tex)
    }
  })
  for(const r of resources)r.dispose()
}

export function install(room){
  const rows=new Map()
  let pending=null
  let ctx,disposed=false,revision=0
  const request=new AbortController()
  const definition=async()=>{
    const r=await fetchWithRetry(configURL,{cache:'no-store',signal:request.signal})
    if(!r.ok)throw Error('drawers.json '+r.status)
    const data=await r.json()
    if(!data.drawers||typeof data.drawers!=='object')throw Error('缺少 drawers')
    return data.drawers
  }
  function examine(row,item){
    if(!item||disposed)return false
    if(item.type==='puzzle')return room.eggsAPI?.openPuzzle()
    if(item.inspect&&item.type==='glb')return room.hifiAPI?.open(item.id)
    if(!room.inspectAPI||room.inspectAPI.active||room.interaction?.blocked||!item.hand)return false
    if(!row.open&&!setOpen(row.id,true))return false
    if(row.progress===1)return room.inspectAPI.open(item.hand)
    pending={row,item}
    ctx.wake()
    return true
  }
  // The cabinet stays on its rails. Only the contents can enter the hand pass.
  function setOpen(id,want){
    const d=rows.get(id)
    if(!d||disposed)return false
    if(want&&room.inspectAPI?.active)return false
    if(want&&d.deferred)reveal(d)
    else if(want&&!d.open&&!d.loading&&d.mount.children.length===0&&d.empty)ctx.notify(d.empty)
    if(!want&&pending?.row===d)pending=null
    if(!want&&d.items.some(item=>(item.hand||item.inspect&&item.id)===room.inspectAPI?.activeId))room.inspectAPI.restoreNow()
    d.open=want
    room.interaction?.drawer(id,want)
    if(!want)for(const i of d.items)unpick(i)
    ctx.wake?.()
    return true
  }
  function unpick(item){item.off?.();item.off=null}
  function releaseItem(item){
    unpick(item);item.unsubscribe?.()
    // The puzzle plug-in owns and disposes its independent meshes and artwork.
    if(item.type==='puzzle')item.object.removeFromParent()
    else release(item.object)
  }
  function pickItems(row){
    for(const item of row.items){
      if(row.open&&row.progress>.12&&!item.off){
        item.off=ctx.registerPick(row.id+':'+item.id,item.object,{
          label:item.title+' · 拿起',recursive:true,
          onClick(){
            if(row.open&&row.progress>.12)return examine(row,item)
          }
        })
      }
    }
  }
  function sync(row){
    const t=row.progress
    row.model.position.lerpVectors(row.closed,row.opened,t)
    // Keep the linen hood in the shelf, not on top of the emerging contents.
    if(row.hood)row.hood.position.copy(row.rest).addScaledVector(row.offset,-t)
    row.mount.visible=t>.0001
    row.model.updateMatrixWorld(true)
    pickItems(row)
  }
  async function makeItem(row,spec,index){
    if(!types.has(spec.type))throw Error('未知的藏品类型')
    const T=ctx.THREE,id=String(spec.id??index)
    if(spec.type==='puzzle'){
      // The anchor stays at the centre of the floor during inspection and reload.
      const object=row.items.find(i=>i.id===id&&i.type==='puzzle')?.object||new T.Group()
      object.name='Collectible / '+id
      return {id,object,type:spec.type,title:spec.title||'夏日拼图',body:spec.body||'',off:null}
    }
    let tex,external
    if(spec.type==='glb'){
      const path=spec.model||spec.src||spec.path
      if(!path)throw Error('缺少 GLB 路径')
      external=await ctx.loadModel(path,true)
    }else if(spec.texture){
      tex=await loadPrint(T,new URL(spec.texture,web),'low')
      tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    }else tex=printSample(T,spec.type)
    const {anchor:object,print}=mountItem(ctx,{...spec,id},tex,external)
    ctx.applyRoomLighting(object,row.info.lighting,row.model)
    const spread=spec.shadowSize||spec.size||[.113,.08]
    const shadow=new T.Mesh(new T.PlaneGeometry(spread[0]*1.18,spread[1]*1.24),new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,
      vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;void main(){vec2 d=abs(u-.5);float edge=1.-smoothstep(.24,.49,max(d.x,d.y));gl_FragColor=vec4(.023,.007,.001,.46*edge);}'
    }))
    shadow.rotation.x=-Math.PI/2;shadow.position.y=-object.position.y+.00045
    shadow.raycast=()=>{};object.add(shadow)
    const item={id,object,shadow,stand:spec.stand,type:spec.type,inspect:spec.inspect,image:spec.texture,title:spec.title||'抽屉里的纪念物',body:spec.body||'',off:null}
    if(print)item.lift=finishPrint(T,item,print)
    else if(!item.inspect)item.lift={root:object.children[0],pick:false,label:item.title,
      onProgress:t=>{shadow.visible=t<.15}}
    return item
  }
  async function contents(row,spec,epoch){
    const seen=new Set()
    const items=spec?.items||[]
    if(!Array.isArray(items))throw Error('items 必须为数组')
    for(const [n,item] of items.entries()){
      const id=String(item.id??n)
      if(seen.has(id))throw Error('同一抽屉内的藏品不能重名')
      seen.add(id)
    }
    const result=await Promise.allSettled(items.map((item,n)=>makeItem(row,item,n)))
    const ok=result.filter(r=>r.status==='fulfilled').map(r=>r.value)
    if(disposed||epoch!==revision||ok.length!==result.length){
      for(const item of ok)if(item.type!=='puzzle')releaseItem(item)
      if(ok.length!==result.length)throw result.find(r=>r.status==='rejected').reason
      return
    }
    for(const prior of row.items){
      if(ok.some(i=>i.object===prior.object))unpick(prior)
      else releaseItem(prior)
    }
    row.items=ok
    row.empty=spec?.empty||''
    row.name=spec?.name||row.id
    row.off?.()
    row.off=ctx.registerPick(row.id,row.body,{label:row.name+' · 拉开 / 推回',onClick:()=>setOpen(row.id,!row.open),recursive:true})
    for(const item of ok){
      if(item.object.parent!==row.mount)row.mount.add(item.object)
      if(!item.lift)continue
      // IDs in drawers.json need only be unique within a drawer.
      item.hand=row.id+':'+item.id
      ctx.inspectReady.then(hand=>{
        if(!hand||disposed||!row.items.includes(item))return
        item.unsubscribe=hand.register(item.hand,item.lift)
      })
    }
    sync(row)
  }
  function reveal(row){
    const spec=row.deferred,epoch=revision
    if(!spec)return row.loading
    row.deferred=null
    const task=contents(row,spec,epoch).catch(()=>{
      if(epoch===revision&&!disposed){
        row.deferred=spec
        ctx.notify('藏品暂时未载入，重新拉开即可重试')
      }
    }).finally(()=>{if(row.loading===task)row.loading=null;ctx.wake()})
    row.loading=task
    return task
  }
  async function populate(data,epoch){
    await Promise.all([...rows.values()].map(async row=>{
      const spec=data[row.id]
      row.deferred=!row.open&&spec?.items?.some(i=>i.type==='glb')?spec:null
      try{await contents(row,row.deferred?{...spec,items:[]}:spec,epoch)}
      catch{
        if(disposed||epoch!==revision)return
        if(!row.off)await contents(row,{name:data[row.id]?.name,items:[]},epoch)
        ctx.notify(row.name+' 的藏品配置读取失败')
      }
    }))
    ctx.wake?.()
  }
  const api={
    ensureItems:id=>reveal(rows.get(id)),
    open:id=>setOpen(id,true),close:id=>setOpen(id,false),toggle:id=>setOpen(id,!rows.get(id)?.open),
    // Compatibility with older directory links. Never reparent a whole drawer.
    present:id=>setOpen(id,true),
    inspect(id,itemId){
      const row=rows.get(id)
      if(row?.deferred||row?.loading)return room.hifiAPI?.open(itemId)??false
      return !!row&&examine(row,row.items.find(item=>item.id===itemId))
    },
    getMountGroup:id=>rows.get(id)?.mount??null,
    getState(id){
      const row=rows.get(id)
      if(!row)return null
      const {open,progress,model,mount,items}=row
      return {id,name:row.name,loading:!!row.loading,empty:row.empty,open,progress,moving:progress!==Number(open),model,mount,
        items:items.map(i=>({id:i.id,type:i.type,inspect:i.inspect,title:i.title,body:i.body,image:i.image,object:i.object}))}
    },
    async reload(){
      pending=null
      const hand=room.inspectAPI
      if(hand?.active&&[...rows.keys()].some(id=>hand.activeId.startsWith(id+':')))hand.restoreNow()
      const stamp=++revision
      await populate(await definition(),stamp)
    }
  }
  room.registerAddon('drawers',{
    async init(context){
      ctx=context
      const T=ctx.THREE
      for(const info of ctx.meta.drawers){
        const {min,max}=info.innerBounds
        const mount=new T.Group(),model=new T.Group()
        model.name='Drawer / '+info.id
        model.userData.drawerId=info.id
        mount.name='Inside / '+info.id
        mount.position.set((min[0]+max[0])*.5,min[1],(min[2]+max[2])*.5)
        model.add(mount)
        const closed=new T.Vector3(...info.closed)
        const opened=info.opened?new T.Vector3(...info.opened):closed.clone().addScaledVector(new T.Vector3(...info.axis),info.travel)
        model.position.copy(closed);mount.visible=false
        rows.set(info.id,{id:info.id,info,name:info.id,open:false,model,mount,closed,opened,
          offset:opened.clone().sub(closed),progress:0,speed:0,items:[]})
      }
      const stamp=++revision
      const config=definition().catch(()=>{if(!disposed)ctx.notify('暂时无法读取抽屉清单');return {}})
      await Promise.all([...rows.values()].map(async row=>{
        const body=await ctx.loadModel(row.info.model)
        if(disposed){release(body);return}
        row.body=body
        row.model.add(body)
        ctx.scene.add(row.model)
        row.hood=body.getObjectByName('Linen_lid')||body.getObjectByName('Linen lid')
        if(row.hood)row.rest=row.hood.position.clone()
        sync(row)
        ctx.applyRoomLighting(body,row.info.lighting,row.model)
      }))
      if(disposed)return
      await populate(await config,stamp)
      if(!disposed)ctx.setDrawerAPI(api)
    },
    update(dt){
      // Exact critically damped step. Reversals preserve the current velocity.
      for(const d of rows.values()){
        if(pending?.row===d&&(!d.open||!d.items.includes(pending.item)||room.inspectAPI?.active))pending=null
        const target=Number(d.open)
        if(d.progress===target&&!d.speed)continue
        const w=d.open?9.5:11.5,x=d.progress-target,f=d.speed+w*x,decay=Math.exp(-w*dt)
        d.progress=Math.max(0,Math.min(1,target+(x+f*dt)*decay))
        d.speed=(d.speed-w*f*dt)*decay
        if(Math.abs(d.progress-target)<.0007){d.progress=target;d.speed=0}
        sync(d)
        if(d.progress===1&&pending?.row===d){
          const {item}=pending;pending=null;examine(d,item)
        }
        ctx.wake?.()
      }
    },
    dispose(){
      disposed=true;revision++;request.abort()
      for(const row of rows.values()){
        row.off?.()
        for(const item of row.items)releaseItem(item)
        if(row.body)release(row.body)
        row.model.removeFromParent()
      }
      rows.clear()
    }
  })
}

