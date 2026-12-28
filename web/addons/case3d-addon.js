import {loadCatalog} from './case-catalog.js?v=8.7b4'
import {measure,makeCase,jacketProgram,printCache} from './case-surface.js?v=8.7b4'
import {caseDirectory} from './case-directory.js?v=8.7b2'

// Physical copies share print files, never their source slot.
const related={
  lime:['v56650'],white:['v12984','v19294'],colors:['v5834'],mono:['v22313'],
  night:['v22313'],poem:['v562'],amatsu:['v18852']
}
function imprint(item,games){
  const years=related[item.v]?.map(k=>games.get(k)?.year)
  const date=item.year||(years?.every(Boolean)?'原作 '+years.join(' / '):'')
  return [date,item.studio].filter(Boolean).join('　/　')
}

// Three-sided recesses stay tied to the probe's range image. They render
// above transparent ink but behind the six physical sides in the depth buffer.
function makeHole(ctx){
  const {THREE:T,lightUniforms:light}=ctx
  const opacity={value:0},faces=[]
  const material=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,
    uniforms:{opacity,night:light.night,lamp:light.lamp,gal:light.gal},
    vertexShader:`
      varying vec2 st;
      void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 st;
      uniform float opacity,night,lamp,gal;
      void main(){
        vec2 d=min(st,1.-st);
        vec2 inner=smoothstep(vec2(0.),vec2(.17,.072),d);
        float bounce=1.-.78*night+.14*lamp+.2*gal;
        float contact=.14+.32*inner.x+.15*inner.y+.45*pow(1.-st.y,4.);
        vec3 shade=vec3(.017,.006,.005)*contact*bounce;
        shade+=vec3(.049,.016,.007)*bounce*exp(-49.*st.y)*inner.x;
        vec2 pixels=d/max(fwidth(st),vec2(.00001));
        gl_FragColor=vec4(shade,opacity*smoothstep(0.,.78,min(pixels.x,pixels.y)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  function clear(){for(const mesh of faces)mesh.visible=false}
  function paint(quad,i){
    if(!faces[i]){
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(12),3))
      g.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2))
      g.setIndex([0,3,2,0,2,1])
      const mesh=new T.Mesh(g,material)
      mesh.name='hole / '+i;mesh.renderOrder=2;mesh.raycast=()=>{}
      ctx.scene.add(mesh);faces.push(mesh)
    }
    const m=faces[i],g=m.geometry
    g.attributes.position.set(quad.flat())
    g.attributes.position.needsUpdate=true
    g.computeBoundingSphere()
    m.visible=true
  }
  return {
    material,clear,show(entry){
      clear();opacity.value=0
      const p=entry.row.panels
      ;(p?[p.spine,p.front,p.back]:[entry.quad]).forEach(paint)
    },
    update(t){opacity.value=Math.min(1,t*12)},
    dispose(){material.dispose();for(const mesh of faces){mesh.removeFromParent();mesh.geometry.dispose()}}
  }
}

export function install(room){
  const shelves={library:[],console:[],books:[]}
  let active=null,inspect,ctx,hole,directory,disposed=false,last=-1
  const entries=new Map(),off=[],prints=printCache()
  function take(entry){
    if(!entry||disposed)return false
    if(active===entry)return true
    if(!active&&inspect.active)return false
    return active?inspect.replace(entry.key):inspect.open(entry.key)
  }
  function openGame(id,source){
    const src=source==='console'||!source&&document.getElementById('view').dataset.detail==='console'?'console':'library'
    const rack=shelves[src]
    if(id)return take(rack.find(e=>e.id===id))
    if(!rack.length)return false
    const pick=last<0||rack.length===1?Math.floor(Math.random()*rack.length):(last+1+Math.floor(Math.random()*(rack.length-1)))%rack.length
    return take(rack[pick])
  }
  function openBook(id=0){
    return take(Number.isInteger(id)?shelves.books[id]:shelves.books.find(e=>e.id===id))
  }
  function step(delta){
    if(!active)return false
    const list=shelves[active.source]
    const origin=list.findIndex(e=>e.id===active.id)
    return inspect.cycle(list[(origin+list.length+delta)%list.length].key)
  }
  function swapEdition(){
    if(!active?.record.box.alternate)return false
    return take(entries.get(active.key.replace(/:alt$/,'')+(active.alternate?'':':alt')))
  }
  const api={
    openBook,openGame,
    close:()=>!!active&&inspect.close(),
    next:()=>step(1),previous:()=>step(-1),alternate:swapEdition,
    search:source=>directory.search(source),
    info:()=>directory.info(),
    dismiss:()=>directory.hide(),
    get current(){
      if(!active)return null
      const {id,source,quad,alternate,key}=active
      return {id,source,quad,alternate,key}
    },
    get cachedFaces(){return prints.size},
    get mesh(){return active?.surface?.mesh||null},
    get ready(){return active?.surface?.ready||Promise.resolve([])},
    get consoleIds(){return shelves.console.map(e=>e.id)},
    get count(){return shelves.library.length+shelves.console.length+shelves.books.length}
  }
  function register(row,source,catalog,alternate=false){
    const {id}=row,record=catalog[source==='books'?'books':'games'].get(id)
    const box=alternate?record.box.alternate:record.box
    const key='case3d:'+source+':'+id+(alternate?':alt':'')
    const root=new ctx.THREE.Group()
    root.name=key
    const e={id,key,source,record,box,row,alternate,root,quad:row.panels?.spine||row.quad}
    e.subheading=imprint(record,catalog.games)
    if(alternate)e.subheading+='　/　豪华限定版'
    const shape=measure(ctx.THREE,e)
    root.applyMatrix4(shape.home)
    ctx.scene.add(root)
    entries.set(key,e)
    if(!alternate)shelves[source].push(e)
    off.push(inspect.register(key,{
      root,case3d:true,printedCase:true,wideSpine:shape.wide&&!row.front&&!row.panels,pick:false,label:record.name,subheading:e.subheading,
      homeMatrix:shape.home.toArray(),exit:shape.exit.toArray(),
      tilt:[-.058,.246],size:shape.h,fitRatio:shape.ratio,
      fitHeight:Math.min(.675,.87/shape.ratio),
      onOpen(){
        active=e
        if(!alternate)last=shelves[source].indexOf(e)
        e.surface=makeCase(ctx,room,e,shape,prints)
        hole.show(e)
      },
      onProgress(t){
        if(active!==e)return
        // Face-out slots can be wider than the actual carton. Mask the old
        // print from frame zero so no strip of duplicate artwork peeks out.
        hole.update(row.front?1:t);e.surface.update(t)
      },
      onClose(){
        e.surface?.dispose();e.surface=null
        if(active===e){active=null;hole.clear()}
      },
      onStep:step,
      onKey(key){
        if(key==='/')return directory.search(source)
        if(key==='i'||key==='I')return directory.info()
        if(key==='v'||key==='V')return swapEdition()
        if(key==='r'||key==='R')return openGame(null,source==='books'?'library':source)
        return false
      }
    }))
    if(!alternate&&record.box.alternate)register(row,source,catalog,true)
  }
  room.registerAddon('case3d',{
    async init(context){
      ctx=context
      const [controller,catalog]=await Promise.all([ctx.handReady,loadCatalog()])
      if(disposed)return
      inspect=controller;hole=makeHole(ctx)
      inspect.prewarm(hole.material,jacketProgram)
      for(const row of room.meta.library)register(row,'library',catalog)
      for(const row of room.meta.consoleCases)register(row,'console',catalog)
      for(const row of room.meta.artbooks.volumes)register(row,'books',catalog)
      directory=caseDirectory({shelves,take,inspect,current:()=>active,alternate:swapEdition})
      room.casesAPI=api
    },
    dispose(){
      disposed=true;directory?.dispose()
      for(const remove of off)remove()
      for(const e of entries.values()){e.surface?.dispose();e.root.removeFromParent()}
      entries.clear();prints.dispose();hole?.dispose()
      if(room.casesAPI===api)delete room.casesAPI
    }
  })
}

