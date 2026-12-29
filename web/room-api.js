import {fetchWithRetry,readJSON} from './network.js'
import * as T from './vendor/three.module.min.js'
import {GLTFLoader} from './vendor/GLTFLoader.js'
import {makeLighting} from './room-lighting.js?v=8.7b19'

const base=new URL('.',import.meta.url)
const gltf=new GLTFLoader()
// Hold off-screen meshes until the first sharp face, or a turn toward them.
// A closed drawer never schedules the instruments inside it.
const desk=/\/(window_sashes|keyboard|tea_glass|dvd_drive|desk_game_[^/]+|ost_stack|ivy_foliage|stormglass|windchime|pencils|nds|notebook|musicbox)\.glb$/
const queues=[[],[],[]]
let reads=0,visible=false,records=false
function pump(){
  const limit=matchMedia('(pointer:coarse)').matches?1:2
  while(reads<limit){
    const job=queues[0].shift()||(visible&&queues[1].shift())||(records&&queues[2].shift())
    if(!job)return
    reads++
    job()
  }
}
function allowModels(side,crate){
  if((side&&!visible)||(crate&&!records)){
    visible||=side;records||=crate;pump()
  }
}
async function loadModel(path,immediate=false){
  const url=new URL(path,base)
  const vinyl=url.href.startsWith(new URL('models/vinyls/',base).href)
  if(url.href.startsWith(new URL('models/',base).href))url.searchParams.set('rig',vinyl?'87b21lp3':'87b18')
  const tier=vinyl?2:desk.test(url.pathname)?0:1
  if(!immediate)await new Promise(resolve=>{queues[tier].push(resolve);queueMicrotask(pump)})
  try{
    const data=await fetchWithRetry(url,{priority:immediate?'high':'low'},async r=>{
      const bytes=await r.arrayBuffer()
      if(bytes.byteLength<12||new DataView(bytes).getUint32(8,true)!==bytes.byteLength)throw Error('Incomplete GLB')
      return bytes
    })
    return (await gltf.parseAsync(data,new URL('.',url).href)).scene
  }finally{if(!immediate){reads--;pump()}}
}
const layers=['base','sunset','night','lamp','crt','gal']
function disposeModel(root){
  const all=new Set()
  root.traverse(o=>{
    if(o.geometry)all.add(o.geometry)
    for(const m of [].concat(o.material||[])){
      all.add(m)
      for(const x of Object.values(m))if(x?.isTexture)all.add(x)
    }
  })
  for(const o of all){o.dispose();if(o.isTexture)o.source?.data?.close?.()}
  root.removeFromParent()
}
function openDialog({title='夏影',body='',image,alt='',subtitle=''}={}){
  const d=document.createElement('dialog')
  d.className='roomNote';d.id='roomNote';d.setAttribute('aria-label',title)
  const add=(tag,str)=>{const n=document.createElement(tag);n.textContent=str;d.append(n);return n}
  const close=add('button','×');close.setAttribute('aria-label','关闭');close.className='close';close.onclick=()=>d.close()
  add('small',subtitle||'NATSUKAGE　/　夏日收藏')
  add('h2',title)
  if(image){const img=add('img','');img.alt=alt;img.src=new URL(image,base).href}
  add('p',body)
  d.addEventListener('click',e=>{if(e.target===d){const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()}})
  d.addEventListener('close',()=>d.remove(),{once:true})
  document.getElementById('roomNote')?.close()
  document.body.append(d);d.showModal()
  return d
}

export function createRoom({scene,camera,renderer,meta,lightUniforms,player,notify,focusView,wake}){
  const hooks=new Map(),picks=new Map(),plugins=new Map(),handlers=new Map()
  let postersAPI=null
  let picked='',lastLight='',interactions={},drawerAPI=null,partAPI=null,inspectAPI=null,vinylAPI=null,disposed=false,complete,failed
  lightUniforms.base={value:1}
  lightUniforms.sunset={get value(){return 1-lightUniforms.night.value}}
  const ready=new Promise((ok,no)=>{complete=ok;failed=no})
  const report=(id,e)=>{console.error('Natsukage / '+id,e);notify('组件加载失败 · '+id)}
  const applyRoomLighting=makeLighting(lightUniforms,meta)
  const lightState=()=>Object.freeze({base:1,sunset:1-lightUniforms.night.value,night:lightUniforms.night.value,lamp:lightUniforms.lamp.value,crt:lightUniforms.crt.value,gal:lightUniforms.gal.value})
  function registerHotspot(id,spec){
    const old=hooks.get(id)
    old?.plane?.geometry.dispose();old?.plane?.material.dispose()
    let plane=null
    if(spec.quad){
      if(spec.quad.length!==4||spec.quad.some(x=>x.length!==3||x.some(v=>!Number.isFinite(v))))throw TypeError(id+' invalid quad')
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(spec.quad.flat(),3));g.setIndex([0,3,2,0,2,1])
      plane=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));plane.name=id
    }
    const item={...spec,plane}
    hooks.set(id,item)
    return ()=>{if(hooks.get(id)===item){hooks.delete(id);plane?.geometry.dispose();plane?.material.dispose()}}
  }
  function registerPick(id,object,options={}){
    const rec={id,object,...options}
    picks.set(object,rec);handlers.set(id,rec)
    return ()=>{if(picks.get(object)===rec)picks.delete(object);if(handlers.get(id)===rec)handlers.delete(id)}
  }
  function pick(ray,distance){
    let result=null
    const candidates=[]
    for(const [id,h] of hooks){
      if(!h.plane)continue
      const hit=ray.intersectObject(h.plane,false)[0]
      if(hit&&hit.distance<=distance(hit.point)+.035)candidates.push({id,dist:hit.distance})
    }
    // Resolve nested hit targets by their closest registered ancestor.
    for(const rec of picks.values()){
      const o=rec.object
      o.updateWorldMatrix(true,true)
      for(const hit of ray.intersectObject(o,rec.recursive!==false)){
        let parent=hit.object,closest=null,hidden=false
        for(;parent;parent=parent.parent){
          if(!parent.visible){hidden=true;break}
          if(!closest)closest=picks.get(parent)
        }
        if(hidden||!closest)continue
        if(hit.distance<distance(hit.point)+(closest.depthTolerance??.025))candidates.push({id:closest.id,dist:hit.distance})
        break
      }
    }
    for(const hit of candidates)if(!result||hit.dist<result.dist)result=hit
    return result
  }
  const name=id=>hooks.get(id)?.label??handlers.get(id)?.label??interactions[id]?.label
  function hover(id){
    if(id===picked)return
    const prior=picked;picked=id
    for(const [key,active] of [[prior,false],[id,true]])if(key){
      const h=hooks.get(key)?.onHover||handlers.get(key)?.onHover
      try{h?.(active,{id:key,ctx})}catch(e){report(key,e)}
    }
  }
  function click(id){
    const hook=hooks.get(id)?.onClick||handlers.get(id)?.onClick
    if(hook){try{Promise.resolve(hook({id,ctx})).catch(e=>report(id,e))}catch(e){report(id,e)}return true}
    const cfg=interactions[id]
    if(!cfg)return false
    if(cfg.action==='dialog')openDialog({...cfg,title:cfg.title||cfg.label,body:cfg.body||cfg.message})
    else if(cfg.action==='toggle')partAPI?.toggle(cfg.part||id)
    else if(cfg.action==='focus')focusView(cfg.yaw,cfg.pitch,cfg.fov)
    else if(cfg.message)notify(cfg.message)
    return true
  }
  async function reloadInteractions(){
    const next=await readJSON(new URL('interactions.json',base),{cache:'no-cache'})
    if(!next||Array.isArray(next)||typeof next!=='object')throw TypeError('invalid interactions.json')
    interactions=next
  }
  const ctx={THREE:T,scene,camera,renderer,meta,lightUniforms,player,notify,focusView,openDialog,
    wake,registerHotspot,registerPick,applyRoomLighting,disposeModel,
    get analyser(){return player.analyser},get analyserNode(){return player.analyser},
    get drawerAPI(){return drawerAPI},get partAPI(){return partAPI},
    get vinylAPI(){return vinylAPI},setVinylAPI(v){vinylAPI=v},
    setPostersAPI(api){postersAPI=api},
    get handReady(){return plugins.get('inspect').ready.then(()=>inspectAPI)},
    get inspectReady(){return Promise.all([this.handReady,plugins.get('handParts').ready]).then(()=>inspectAPI)},
    get partsReady(){
      const plugin=plugins.get('parts')
      if(!plugin)throw Error('请先注册动件插件')
      return plugin.ready.then(()=>partAPI)
    },
    get inspectAPI(){return inspectAPI},setInspectAPI(api){inspectAPI=api},
    setDrawerAPI(v){drawerAPI=v},setPartAPI(v){partAPI=v},
    async loadModel(...args){
      requested++
      const model=await loadModel(...args)
      loaded++
      return model
    }}
  let requested=0,loaded=0
  function unregisterAddon(id){
    const entry=plugins.get(id)
    if(!entry)return
    plugins.delete(id)
    try{entry.addon.dispose?.()}catch(e){report(id,e)}
    for(const off of entry.remove)off()
    if(id==='drawers')drawerAPI=null
    if(id==='parts')partAPI=null
    if(id==='vinyl')vinylAPI=null
    if(id==='inspect')inspectAPI=null
  }
  function registerAddon(id,addon){
    if(disposed)throw Error('Room disposed')
    unregisterAddon(id)
    const r={addon,live:false,remove:new Set()}
    plugins.set(id,r)
    const local=Object.create(ctx)
    for(const k of ['registerHotspot','registerPick'])local[k]=(...args)=>{
      const off=ctx[k](...args);r.remove.add(off);return ()=>{r.remove.delete(off);off()}
    }
    r.ready=Promise.resolve().then(()=>plugins.get(id)===r&&addon.init?.(local)).then(()=>{
      if(plugins.get(id)!==r)return
      r.live=true;addon.onLightChange?.(lightState());wake()
    })
    r.ready.catch(e=>{if(plugins.get(id)===r){unregisterAddon(id);report(id,e)}})
    const off=()=>{if(plugins.get(id)===r)unregisterAddon(id)}
    off.ready=r.ready
    return off
  }
  function tick(dt,state){
    const {frontResolution,resolution,targetResolution,streamError}=renderer.domElement.dataset
    const angle=Math.abs(Math.atan2(Math.sin(state.yaw),Math.cos(state.yaw)))
    const full=resolution===targetResolution
    allowModels(full||+frontResolution>=1024||angle>.63||!!streamError,full||Math.sin(state.yaw)>.57||!!streamError)
    const lights=lightState()
    const revision=layers.map(k=>Math.round(lights[k]*1000)).join('/')
    state.lights=lights
    for(const [id,r] of plugins)if(r.live)try{
      if(revision!==lastLight)r.addon.onLightChange?.(lights)
      r.addon.update?.(dt,state)
    }catch(e){unregisterAddon(id);report(id,e)}
    lastLight=revision
    applyRoomLighting.update(renderer,camera)
  }
  function dispose(){
    disposed=true
    for(const k of [...plugins.keys()].reverse())unregisterAddon(k)
    for(const h of hooks.values()){h.plane?.geometry.dispose();h.plane?.material.dispose()}
    applyRoomLighting.dispose()
    hooks.clear();handlers.clear();picks.clear()
  }
  const api={meta,scene,camera,renderer,player,lightUniforms,applyRoomLighting,focusView,openDialog,notify,
    ready,registerHotspot,registerAddon,unregisterAddon,registerPick,reloadInteractions,dispose,
    get vinylAPI(){return vinylAPI},
    get inspectAPI(){return inspectAPI},
    get postersAPI(){return postersAPI},
    getVinyls:()=>vinylAPI?.list()??[],
    selectVinyl:id=>vinylAPI?vinylAPI.select(id):ready.then(()=>vinylAPI.select(id)),
    registerVinyl:row=>vinylAPI?vinylAPI.register(row):ready.then(()=>vinylAPI.register(row)),
    get hovered(){return picked},get analyser(){return player.analyser},get drawerAPI(){return drawerAPI},
    get partAPI(){return partAPI},get interactions(){return interactions},
    async reload(){await Promise.all([reloadInteractions(),drawerAPI?.reload()]);wake()}}
  window.NatsukageRoom=api
  window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()})
  return {api,click,hover,pick,name,tick,overridden:id=>hooks.has(id),replaced:id=>!!hooks.get(id)?.plane,
    get assembly(){
      let live=0
      for(const plugin of plugins.values())if(plugin.live)live++
      return {loaded,requested,live,total:plugins.size}
    },
    async start(install){
      try{
        const config=reloadInteractions()
        install(api)
        // Queue side and crate assets behind desk models even when the
        // 2048 pass is deferred. Closed drawer contents still wait for a tap.
        allowModels(true,true)
        await config
        await Promise.all(Array.from(plugins.values(),r=>r.ready))
        complete(api)
      }catch(e){failed(e);throw e}
    }}
}
