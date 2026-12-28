// Leave the original 18:26 on the clock until the owner opts into local time.
export function install(room){
  let ctx,mesh,display,canvas,system=false,previous='',pending=null
  let age=1,bright=false,level=0
  const codes=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
  function paint(){
    const d=new Date()
    const time=system?[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(''):'1826'
    const on=!system||d.getSeconds()%2===0
    const key=time+on
    if(key===previous)return
    previous=key
    const g=display
    g.clearRect(0,0,600,200)
    g.save();g.translate(50,27);g.transform(1,0,-.064,1,0,0)
    for(const [j,x] of [0,111,276,387].entries()){
      const lit=codes[Number(time[j])]
      for(const [name,x0,y,rot] of [['a',43,0,0],['b',85,37,1],['c',85,111,1],['d',43,148,0],['e',1,111,1],['f',1,37,1],['g',43,74,0]]){
        g.save();g.translate(x+x0,y);g.rotate(rot*Math.PI/2)
        const fire=lit.includes(name);g.fillStyle=fire?'#ffd18a':'rgba(67,42,22,.19)';g.shadowColor='#ff9b40';g.shadowBlur=fire?12:0
        g.beginPath();const width=rot?35:39
        for(const [px,py] of [[-width,0],[-width+7,-7],[width-7,-7],[width,0],[width-7,7],[-width+7,7]])g.lineTo(px,py)
        g.closePath();g.fill();g.restore()
      }
    }
    g.fillStyle=on?'#ffe4ad':'#362b29'
    for(const y of [51,101]){g.beginPath();g.arc(236,y,9,0,2*Math.PI);g.fill()}
    g.restore();canvas.needsUpdate=true
  }
  room.registerAddon('clock',{
    init(c){
      ctx=c
      const T=c.THREE,q=c.meta.quads.clockScreen
      const [tl,tr,br,bl]=q.map(a=>new T.Vector3(...a))
      const x=tr.clone().sub(tl).normalize(),y=tl.clone().sub(bl).normalize()
      const face=x.clone().cross(y).normalize()
      const surface=document.createElement('canvas');surface.width=600;surface.height=200
      display=surface.getContext('2d')
      canvas=new T.CanvasTexture(surface);canvas.colorSpace=T.SRGBColorSpace
      mesh=new T.Mesh(new T.PlaneGeometry(tl.distanceTo(tr)*.92,tl.distanceTo(bl)*.88),
        new T.MeshBasicMaterial({map:canvas,color:new T.Color(2.5,1.8,1.1),transparent:true,depthWrite:false}))
      mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,face))
      mesh.position.copy(tl).lerp(br,.5).addScaledVector(face,c.meta.clockScreenOffset)
      mesh.name='Clock digits';c.scene.add(mesh);paint()
      const toggle=()=>{system=!system;paint();c.notify(system?'已同步本地时间':'回到夏天的 18:26')}
      function touch(x){
        age=0
        ctx.lightUniforms.fxButtonX.value=x
        room.sfxAPI?.play('mouse',.52,-.38)
        ctx.wake()
        if(pending){clearTimeout(pending);pending=null;room.cinemaAPI.toggleTime();return}
        pending=setTimeout(()=>{pending=null;toggle()},310)
      }
      const at=j=>-1.180138889+(.046*j-.092)*35/36
      for(const id of ['clock','clockScreen'])c.registerHotspot(id,{label:'电子钟 · 同步时间 · 双击逢魔时刻',onClick:()=>touch(at(2))})
      for(let j=0;j<4;j++){
        const x=at(j),y=.6094,z=1.23375
        c.registerHotspot('snooze'+j,{label:'电子钟 · 夜视背光',quad:[[x-.016,y,z-.022],[x+.016,y,z-.022],[x+.016,y,z+.022],[x-.016,y,z+.022]],
          onClick:()=>{bright=!bright;touch(x)}})
      }
      room.clockAPI={get status(){return {system,bright,level,stroke:ctx.lightUniforms.fxClock.value}}}
    },update(dt){
      if(system)paint()
      age+=dt
      ctx.lightUniforms.fxClock.value=age>.27?0:Math.sin(Math.PI*Math.sqrt(age/.27))**1.42
      level+=(Number(bright)-level)*(1-Math.exp(-dt*8.3))
      const n=ctx.lightUniforms.night.value
      mesh.material.color.setRGB(2.5+level*(.75+.9*n),1.8+level*(.55+.75*n),1.1+level*(.34+.51*n))
    },dispose(){delete room.clockAPI;clearTimeout(pending);ctx.disposeModel(mesh)}
  })
}
