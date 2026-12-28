// Capture synchronously at the end of a real room draw. No preserveDrawingBuffer,
// readback of the DOM, or second render to a different camera.
function develop(view){
  const c=document.createElement('canvas'),g=c.getContext('2d',{alpha:false})
  const w=view.width,h=view.height,s=Math.min(w,h)
  const margin=Math.round(.052*s),tail=Math.round(.173*s)
  c.width=w+2*margin;c.height=h+margin+tail
  g.fillStyle='#faf4e7';g.fillRect(0,0,c.width,c.height)
  const paper=document.createElement('canvas');paper.width=paper.height=182
  const f=paper.getContext('2d')
  for(let j=0;j<9700;j++){
    f.fillStyle=j%2?'#91634711':'#ffffff9a'
    f.fillRect(Math.random()*182,Math.random()*182,1+Math.random()*2.3,.85)
  }
  g.fillStyle=g.createPattern(paper,'repeat');g.fillRect(0,0,c.width,c.height)
  g.strokeStyle='#77513367';g.lineWidth=3;g.strokeRect(margin,margin,w,h)
  g.drawImage(view,margin,margin,w,h)
  g.fillStyle='#f8ad5f0b';g.fillRect(margin,margin,w,h)
  g.save();g.translate(c.width*.5,margin+h+tail*.54);g.rotate(-.014)
  g.font='italic '+Math.round(s*.052)+'px "Segoe Print","Bradley Hand",cursive'
  g.textBaseline='middle';g.textAlign='center';g.fillStyle='#473932'
  g.fillText('08.23  ·  NATSUKAGE',0,0,w*.82)
  g.restore()
  return c
}
export function install(room){
  let ctx,node,photo,download,url,timeout,version=0,pending=false
  const events=new AbortController(),signal=events.signal
  function clear(){
    clearTimeout(timeout);node.hidden=true
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  function shoot(){
    if(document.hidden||document.body.classList.contains('in-album'))return
    clear();pending=true;version++;ctx.wake()
  }
  function capture(){
    if(!pending)return
    const ticket=version
    pending=false
    room.visits?.note('item:photo')
    room.sfxAPI?.play('shutter')
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
      ctx.renderer.domElement.animate([{filter:'brightness(1)'},{filter:'brightness(1.36)',offset:.21},{filter:'brightness(1)'}],180)
    const image=develop(ctx.renderer.domElement)
    image.toBlob(blob=>{
      if(!blob||ticket!==version||signal.aborted)return
      photo.src=download.href=url=URL.createObjectURL(blob)
      download.download='Natsukage-0823-'+String(version).padStart(2,'0')+'.png'
      node.hidden=false;timeout=setTimeout(clear,6000)
    },'image/png')
  }
  function init(c){
    ctx=c;node=document.createElement('aside');node.id='instant';node.hidden=true
    node.innerHTML='<img alt="刚刚拍下的阁楼"><a download>保存相纸 ↓</a>'
    photo=node.firstChild;download=node.lastChild;document.body.append(node)
    window.addEventListener('pointerdown',e=>{
      if(!node.contains(e.target)&&(url||pending)){pending=false;version++;clear()}
    },{capture:true,signal})
    room.photoAPI={shoot,capture,close:clear,get pending(){return pending},get visible(){return !node.hidden}}
  }
  function dispose(){events.abort();clear();node.remove();delete room.photoAPI}
  return room.registerAddon('photo',{init,dispose})
}
