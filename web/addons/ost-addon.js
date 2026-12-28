import {fetchWithRetry} from '../network.js'
import {loadPrint} from '../network.js'
// Upright and stacked jewel cases. The whole print run uses one mould and the
// same bevel, hinge, aluminium and clear polystyrene materials.
const base=new URL('../art/ost/',import.meta.url)
export function install(room){
  const rows=[],off=[],cache=new Map()
  let T,ctx,hand,group,dead=false,held=null,hover=null
  async function texture(file,priority="low"){
    const tex=await loadPrint(T,new URL(file,base),priority)
    tex.flipY=false;tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
    if(dead)tex.dispose()
    return tex
  }
  function evict(){
    for(const [r,entry] of cache){
      if(cache.size<=2)break
      if(r===held||r===hover)continue
      cache.delete(r)
      r.front.map=r.low;r.back.map=r.low
      for(const tex of entry.maps||[])tex.dispose()
    }
  }
  function full(r,priority='high'){
    if(cache.has(r)){
      const hit=cache.get(r)
      cache.delete(r);cache.set(r,hit)
      return hit.job
    }
    const rec={}
    cache.set(r,rec);evict()
    rec.job=Promise.all([texture(r.album.front,priority),texture(r.album.back,priority)]).then(maps=>{
      if(dead||cache.get(r)!==rec){maps.forEach(t=>t.dispose());return false}
      rec.maps=maps
      ;[r.front.map,r.back.map]=maps
      ctx.wake()
      return true
    }).catch(e=>{
      if(cache.get(r)===rec)cache.delete(r)
      if(!dead)ctx.notify('原声碟贴图未载入 · '+r.album.catalog)
      return false
    })
    return rec.job
  }
  function bind(r){
    const {id,root,home,slot,index,album}=r
    const label=album.title
    const upright=slot.pose==='upright'
    const peers=rows.filter(other=>other.slot.pose===slot.pose)
    const number=peers.indexOf(r)
    // The print faces local +Y. Include the standing rotation in the
    // outgoing frame so that front, spine and back read upright in hand.
    const homeMatrix=new T.Matrix4().makeRotationFromQuaternion(root.quaternion)
      .multiply(new T.Matrix4().makeRotationX(-Math.PI/2)).setPosition(home)
    const open=()=>{
      if(hand.active)return false
      return hand.open(id)
    }
    ctx.registerPick(id,root,{label,onClick:open,onHover:active=>{
      if(active&&!hand.active){hover=r;full(r)}
      else if(hover===r)hover=null
    }})
    off.push(hand.register(id,{root,label,subheading:album.catalog,pick:false,
      pickupMs:540,returnMs:440,size:.125,fitHeight:.665,fitRatio:1.136,case3d:true,
      tilt:[-.072,-.132],clearAt:.35,exit:upright?[0,.019,.184]:[0,0,.144],homeMatrix:homeMatrix.toArray(),
      onOpen(){
        held=r;hover=null;full(r)
        room.sfxAPI?.play('sleeve',.46)
      },
      onFrame(dt,h){
        // The top stack rests one case lower only after the selected
        // case clears its neighbours. Lift it again before re-insertion.
        if(upright){
          r.contact.material.uniforms.fade.value=1-T.MathUtils.smoothstep(h.run,0,.65)
          return
        }
        const settle=T.MathUtils.smoothstep(h.path,.35,.58)
        for(const next of rows)if(next.index>index&&next.slot.pose!=='upright')next.root.position.y=next.home.y-.01056*settle
      },
      onStep:n=>hand.cycle(peers[(number+n+peers.length)%peers.length].id),
      onClose(){
        if(upright)r.contact.material.uniforms.fade.value=1
        held=null;r.peek=0;root.position.copy(home)
        for(const other of rows)other.root.position.y=other.home.y
      }
    }))
  }
  async function init(context){
    ctx=context;T=ctx.THREE
    const stack=ctx.meta.ostStack
    const [template,manifest,holder]=await Promise.all([ctx.loadModel(stack.model),
      fetchWithRetry(new URL('ost.json?v=8.7b7',base)).then(res=>res.json()),ctx.handReady])
    if(dead){ctx.disposeModel(template);return}
    hand=holder
    group=new T.Group();group.name='Summer soundtracks'
    const art=new Map(manifest.albums.map(a=>[a.id,a]))
    const cases=await Promise.all(stack.slots.map(async(slot,index)=>{
      const id=slot.id,album=art.get(id)
      if(!album)throw Error('Missing soundtrack '+id)
      const [low,strip]=await Promise.all([texture(album.thumb),texture(album.spine)])
      const root=template.clone(true),home=new T.Vector3(...slot.pivot)
      root.name=id;root.userData.groupId='ost'
      root.rotation.set(slot.tilt||0,slot.yaw,slot.roll||0,'YXZ')
      root.position.copy(home)
      function ink(name,map){
        const node=root.getObjectByName(name)
        const m=node.material=node.material.clone()
        m.map=map
        return m
      }
      const front=ink('Front',low),back=ink('Back',low)
      const spine=ink('Spine',strip)
      root.getObjectByName('SpineB').material=spine
      ctx.applyRoomLighting(root,{sunset:[.86,.52,.34],night:[.052,.103,.24],lamp:[.73,.444,.189]})
      root.traverse(n=>{
        if(n.material?.userData.surface==='ostLid')n.renderOrder=3
        if(n.material?.userData.surface==='ostRim')n.renderOrder=2
      })
      return {album,slot,id,index,root,home,low,front,back,peek:0}
    }))
    if(dead){for(const r of cases)ctx.disposeModel(r.root);return}
    rows.push(...cases)
    for(const r of rows){
      group.add(r.root)
      if(r.slot.pose==='upright'){
        const fade={value:1}
        const contact=new T.Mesh(new T.PlaneGeometry(.026,.153),new T.ShaderMaterial({
          uniforms:{fade},transparent:true,depthWrite:false,
          vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader:`varying vec2 v;uniform float fade;void main(){
            vec2 q=abs(v-.5)*vec2(.026,.153)-vec2(.005,.062);
            gl_FragColor=vec4(.036,.019,.008,fade*.61*(1.-smoothstep(0.,.008,length(max(q,0.)))));
          }`
        }))
        contact.rotation.x=-Math.PI/2
        contact.position.set(r.home.x,.73448,r.home.z)
        contact.raycast=()=>{}
        r.contact=contact;group.add(contact)
      }
      bind(r)
    }
    const contact=new T.Mesh(new T.PlaneGeometry(.20,.18),new T.ShaderMaterial({
      depthWrite:false,transparent:true,
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;void main(){
        vec2 e=abs(v-.5)*vec2(.2,.18)-vec2(.068,.060);
        float d=length(max(e,0.));
        gl_FragColor=vec4(.047,.019,.011,.68*(1.-smoothstep(.0,.016,d)));
      }`
    }))
    contact.rotation.x=-Math.PI/2;contact.position.set(-.565,.73461,-1.3825)
    contact.raycast=()=>{}
    group.add(contact);ctx.scene.add(group)
    const find=id=>rows.find(r=>r.id===id)
    room.ostAPI={
      list:()=>rows.map(r=>({...r.album})),getCase:id=>find(id)?.root,
      open:id=>!!find(id)&&hand.open(id),close:()=>!!held&&hand.close(),
      preload:id=>find(id)?full(find(id)):Promise.resolve(false),
      get status(){return {id:held?.id??null,hover:hover?.id??null,full:!!cache.get(held)?.maps,cached:cache.size}}
    }
    full(rows.filter(r=>r.slot.pose!=='upright').at(-1),'low');ctx.wake()
  }
  function update(dt){
    for(const r of rows){
      if(r===held)continue
      const target=r===hover&&!hand.active?1:0
      if(r.peek===target)continue
      r.peek+=(target-r.peek)*(1-Math.exp(-dt*19))
      if(Math.abs(target-r.peek)<.001)r.peek=target
      r.root.position.x=r.home.x+(r.slot.pose==='upright'?0:.002*r.peek)
      r.root.position.z=r.home.z+(r.slot.pose==='upright'?.009:.004)*r.peek
    }
  }
  function dispose(){
    dead=true;for(const f of off)f()
    for(const {maps} of cache.values())maps?.forEach(t=>t.dispose())
    cache.clear()
    for(const r of rows){r.front.map=r.low;r.back.map=r.low}
    if(group)ctx.disposeModel(group)
    delete room.ostAPI
  }
  return room.registerAddon('ost',{init,update,dispose})
}
