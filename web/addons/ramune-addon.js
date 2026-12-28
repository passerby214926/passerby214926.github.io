import {createRamuneProjection} from './ramune-projection.js'
import {makeSoda} from './ramune-physics.js?v=8.7b17'

const brands=[
  'ハタ鉱泉 · 瓶ラムネ','木村飲料 · 元祖ビー玉ラムネ',
  'サンガリア · 日本の味ラムネ','友桝飲料 · スワンラムネ'
]
// The shelf was built in the original 3.6 m shell, scaled to 3.5 m.
const unit=35/36
const seat=j=>[-1.489*unit,.482*unit,-(.37+.12*(j-1.5))*unit]
const id=j=>'soda'+j
const toast='四颗弹珠全部落底 · LAMUNATION! 干杯'

function contact(T,base){
  const m=new T.Mesh(new T.PlaneGeometry(.082,.082),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:`varying vec2 v;
    void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float strength;
    void main(){float r=length(v);gl_FragColor=vec4(.055,.028,.016,strength*(.24*(1.-smoothstep(.22,.50,r))+.37*(1.-smoothstep(.22,.34,r))));}`
  }))
  m.name='Codd bottle · contact'
  m.rotation.x=-Math.PI/2;m.position.fromArray(base);m.position.y+=.00048
  m.raycast=()=>{}
  return m
}

export function install(room){
  const rack=[],keys=new AbortController()
  let ctx,hand,disposed=false,now=0,projection,pending=null
  const complete=()=>rack.length===4&&rack.every(b=>b.soda.opened)
  function cancelShow(){
    const waiting=!!pending
    pending=null
    return projection.cancel()||waiting
  }
  function cheers(){for(const b of rack)b.soda.cheers()}
  function title(b){
    if(hand.activeId!==id(b.j))return
    hand.setTitle(brands[b.j],b.soda.opened?'轻摇瓶身　/　R 换一瓶':'轻按瓶口　/　Space')
  }
  function play(b){
    if(!b||hand.phase!=='held'||hand.activeId!==id(b.j))return false
    if(b.soda.opened)return b.soda.shake()
    if(!b.soda.pop())return false
    const last=rack.every(other=>other===b||other.soda.opened)
    if(last)projection.prepare()
    room.eggsAPI.bottle(b.j,last)
    return true
  }
  function reset(b){
    if(!b)return false
    cancelShow()
    b.soda.reset()
    title(b);ctx.wake()
    return true
  }
  function attach(T,model,j){
    const root=model.getObjectByName('bottle'+(j+1))
    if(!root)throw Error('缺少汽水瓶 '+(j+1))
    const at=seat(j),shade=contact(T,at)
    root.position.fromArray(at)
    root.rotation.y=Math.PI*.5+[-.065,.06,-.029,.046][j]
    ctx.scene.add(root,shade)
    const soda=makeSoda(ctx,room,root,j)
    const b={j,root,shade,soda,lift:0,lastYaw:0,lastShake:-1,stroke:0}
    rack.push(b)
    root.updateWorldMatrix(true,true)
    const grip=root.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(0,.100,0))
    // Lift clear of the two low front rails before passing the shelf lip.
    b.release=hand.register(id(j),{
      root,homeMatrix:grip.toArray(),label:brands[j],size:.20,
      fitHeight:.736,fitRatio:.34,tilt:[.056,-.04],exit:[0,.074,0],
      clearAt:.30,pickupMs:555,returnMs:433,
      onOpen(){
        b.lastYaw=-.04;b.stroke=0;title(b)
        if(!soda.opened&&rack.every(o=>o===b||o.soda.opened))projection.prepare()
      },
      onProgress(t){b.lift=t;shade.material.uniforms.strength.value=Math.max(0,1-t*9)},
      onFrame(dt,h,ui){
        const dx=h.yaw-b.lastYaw
        b.lastYaw=h.yaw
        if(h.phase!=='held'||!soda.opened||!Object.hasOwn(ui.dataset,'rotating')){
          b.stroke=0;return
        }
        b.stroke=b.stroke*Math.exp(-dt*9)+dx
        if(Math.abs(b.stroke)>.38&&now-b.lastShake>.38){
          b.lastShake=now;b.stroke=0;soda.shake()
        }
      },
      onTap(hit){return (soda.opened||soda.isTop(hit))&&play(b)},
      onKey(key,e){
        if(hand.phase!=='held')return false
        if(key==='Enter'||e.code==='Space')return e.repeat||play(b)
        if(e.code==='KeyR')return e.repeat||reset(b)
        return false
      },
      onStep:delta=>!pending&&hand.cycle(id((j+delta+4)%4)),
      onClose(){b.lift=0;shade.material.uniforms.strength.value=1}
    })
  }
  function tap(j){
    if(!rack[j]||room.interaction?.blocked||hand.active)return false
    room.eggsAPI.bottle(j)
    return true
  }
  function open(j){
    if(!rack[j])return false
    return hand.active?hand.cycle(id(j)):hand.open(id(j))
  }
  async function init(c){
    ctx=c
    const [grip,model]=await Promise.all([c.inspectReady,c.loadModel('models/parts/ramune_bottles.glb')])
    if(disposed){ctx.disposeModel(model);return}
    hand=grip
    projection=createRamuneProjection(ctx,room,seat,keys.signal)
    for(let j=0;j<4;j++)attach(c.THREE,model,j)
    // Tap the slat below a bottle to play its date. The mesh itself always lifts.
    for(let j=0;j<4;j++){
      const [x,y,z]=seat(j),x0=x+.0675*unit,cy=y+.037*unit
      ctx.registerHotspot('marble'+j,{label:'08.'+(20+j)+' · 轻敲弹珠',onClick:()=>tap(j),
        quad:[[x0,cy+.006,z+.044],[x0,cy+.006,z-.044],[x0,cy-.006,z-.044],[x0,cy-.006,z+.044]]})
    }
    window.addEventListener('keydown',e=>{
      if(e.repeat||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||hand.active||
         room.puzzleAPI?.active||document.querySelector('dialog[open]')||
         e.target.closest?.('input,textarea,select,[contenteditable]')||!/^Digit[1-4]$/.test(e.code))return
      // Number keys are musical only while actually looking at this shelf.
      const p=rack[1].root.getWorldPosition(new c.THREE.Vector3())
      p.y+=.125;p.project(c.camera)
      if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1)tap(Number(e.code.at(-1))-1)
    },{signal:keys.signal})
    room.ramuneAPI={open,tap,reset:j=>reset(rack[j]),pop:()=>play(rack.find(b=>id(b.j)===hand.activeId)),
      cheers,cancelShow,
      get lamunation(){return {...projection.status,pending:pending?.j??null}},
      get roots(){return rack.map(b=>b.root)},
      get status(){return rack.map(b=>({id:id(b.j),brand:brands[b.j],seat:seat(b.j),lift:b.lift,...b.soda.status}))}}
  }
  function update(dt,state){
    now+=dt
    for(const b of rack){
      const was=b.soda.opened
      b.soda.update(dt,state,b.lift)
      if(was!==b.soda.opened){
        title(b)
        // Only a live seal transition arms the show. Restoring four opened
        // bottles from localStorage must never start it on page load.
        if(complete()){
          pending={j:b.j,at:now+.74}
          ctx.notify(toast)
        }
      }
    }
    if(pending){
      if(!hand.active){
        pending=null
        if(complete()){
          cheers()
          const tip=document.getElementById('status')
          if(tip?.textContent===toast)tip.hidden=true
          projection.start()
          room.eggsAPI.lamunation()
        }
      }else if(hand.activeId!==id(pending.j))pending=null
      else if(now>=pending.at&&hand.phase==='held')hand.close()
    }
    projection.update(dt)
  }
  function dispose(){
    disposed=true;keys.abort();projection?.dispose()
    for(const b of rack){b.release();b.soda.dispose();ctx.disposeModel(b.root);ctx.disposeModel(b.shade)}
    rack.length=0;delete room.ramuneAPI
  }
  return room.registerAddon('ramune',{init,update,dispose})
}
