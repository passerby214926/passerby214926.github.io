// The pocket program owns just the two LCD maps while the unit is in hand.
// The housing, hinge and keys are the original transforms of the GLB.
const cream='#fff4d3',teal='#175764',navy='#1e3553',coral='#b5453c',sand='#fff0c6'
const pages=[
 ['玻璃风铃','海风穿过窗缝，','桌上的日历翻到了今天。'],
 ['最后一班电车','弯道那边的信号灯亮起，','像一颗青绿色的糖。'],
 ['冰麦茶','杯里的冰叮当响，','圆桌上多了一圈小小的海。'],
 ['夏夜花火','数到第三朵的时候，','我们一起许了个愿。'],
 ['蓝色唱片','把指针搁在第一圈，','海潮又从左耳漫上来。'],
 ['灯塔明信片','寄给明年的自己。','八月二十三日，记得回来。']
]
const keyName='natsukage.play.log.1'
function label(g,string,x,y,size,color,width=486){
  g.fillStyle=color;g.textAlign='center';g.font='bold '+size+'px "Microsoft YaHei",sans-serif';g.fillText(string,x,y,width)
}
function block(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),w,h)}
function round(g,x,y,w,h,c,r=14){
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
}
function disc(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
function poly(g,c,...p){
  g.fillStyle=c;g.beginPath()
  for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
  g.closePath();g.fill()
}
function boat(g,x,y,t){
  g.save()
  g.translate(x,y+Math.sin(4.2*t)*3.5);g.rotate(Math.sin(4*t)*.06)
  poly(g,'#edb98a',-31,-3,0,-37,31,-3)
  poly(g,cream,0,-37,0,1,31,-3)
  poly(g,'#fff4db',-50,-11,35,16,-29,16)
  poly(g,'#ed9066',-29,16,50,-11,28,16)
  block(g,-35,19,68,3,'#ffecbd');block(g,-20,27,39,2,'#ffe6c2')
  g.restore()
}
function cove(g,t,dark){
  const grad=g.createLinearGradient(0,0,0,320)
  const colors=dark?['#202d56','#765372','#547899','#25375b']:['#3b839f','#ffc180','#76bfd1','#287389']
  for(const [i,c] of colors.entries())grad.addColorStop([0,.34,.35,1][i],c)
  block(g,0,0,512,320,grad)
  disc(g,312,76,24,dark?'#ffe4a1':'#fff4ba')
  if(dark)for(let k=0;k<36;k++)block(g,k*83%510,k*27%92,3,3,cream)
  poly(g,'#746680',0,74,98,98,193,103,212,113,0,113)
  poly(g,'#334962',0,69,54,77,104,104,179,110,0,125)
  poly(g,'#2d4761',382,119,445,92,512,82,512,122)
  poly(g,cream,437,48,451,48,457,103,431,103)
  block(g,431,43,26,8,coral);block(g,434,28,20,15,navy);block(g,440,32,8,10,'#ffdb75')
  poly(g,coral,427,28,444,16,461,28)
  block(g,435,65,18,9,coral)
  for(let j=0;j<38;j++){
    const y=j*7%191
    block(g,313+Math.sin(55*j+1.88*t)*(25+y*.38),115+y,9+j%18,3,'#ffdc8bad')
    block(g,(j*137+19*t)%516-8,118+y,13+j%23,2,'#f4ffff74')
  }
  for(let j=0;j<3;j++){
    const x=(61+184*j+t*11)%481,y=66-j*12
    poly(g,'#364c6b',x-10,y,x-2,y+1,x,y+5,x+9,y-2,x,y+10)
  }
}
const xs=[91,256,421]
function wave(g,lane,f,blink){
  const x=xs[lane],y=111+f*203,w=31+f*36
  for(let i=-1;i<2;i++){
    const u=x+.68*w*i
    disc(g,u,y,w*.38,cream);disc(g,u,y+6,w*.38,'#3789b0')
    disc(g,u+3,y-5,w*.23,cream);disc(g,u+6,y-3,w*.18,'#88c7da')
  }
  if(blink)label(g,'!',x,y-24,34,'#f24f36')
}
export function pocket(ctx,room,hand){
  const T=ctx.THREE,screens=hand.getScreens('nds')
  const canvases={},lcd={}
  for(const key of ['upper','lower']){
    const c=document.createElement('canvas')
    c.width=512;c.height=320
    canvases[key]=c.getContext('2d')
    const map=lcd[key]=new T.CanvasTexture(c)
    map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  }
  const unit=ctx.partAPI.getPart('bottomBody')
  const right=new T.Vector3().fromArray(ctx.meta.animatedParts.nds.hinge.axis).normalize()
  const forward=new T.Vector3().crossVectors(new T.Vector3(0,1,0),right)
  const hitP=new T.Vector3()
  let mode='home',active=false,paused=false,frozen=false
  let score=0,best=0,page=0,stamps=0,hearts=3,lane=1,xBoat=256,t=0,ripple=0,hit=0,blocked=false,obstacle=0,wake=0
  try{
    const saved=JSON.parse(localStorage.getItem(keyName)||'{}')
    stamps=saved.stamps&63;best=Math.max(0,saved.best|0)
  }catch{}
  function save(){try{localStorage.setItem(keyName,JSON.stringify({stamps,best}))}catch{}}
  const count=()=>pages.reduce((n,_,i)=>n+((stamps>>i)&1),0)
  function reset(){
    lane=1;xBoat=256;obstacle=0;score=0;hearts=3;ripple=.16;hit=0;blocked=false;paused=false
  }
  function enter(next){
    if(next==='boat'&&mode!=='boat')reset()
    mode=next;wake=0;ctx.wake()
  }
  function press(k){
    if(!active||hand.phase!=='held'||hand.folded)return false
    if(mode==='home'){
      enter(['B','down','right','X'].includes(k)?'journal':'boat')
    }else if(k==='B'||k==='menu')enter('home')
    else if(k==='X')enter(mode==='boat'?'journal':'boat')
    else if(mode==='boat'){
      if(!hearts)reset()
      else if(k==='A'||k==='Y'||k==='up'||k==='down')paused=!paused
      else{
        if(paused)paused=false
        lane=k==='left'?Math.max(0,lane-1):k==='right'?Math.min(2,lane+1):Number(k.slice(-1))
      }
    }else if(k==='A'||k==='Y'||k==='stamp'){
      if(stamps&(1<<page))page=(page+1)%pages.length
      else{stamps|=1<<page;save()}
    }else page=(page+(['left','up'].includes(k)?-1:1)+pages.length)%pages.length
    room.sfxAPI?.play('button')
    wake=0;ctx.wake()
    return true
  }
  function tap(hit){
    if(hit.object===screens.lower.node){
      const {x,y}=hit.uv
      if(mode==='home')return press(y<.53?'A':'B')
      if(y<.28)return press(x<.65?'B':mode==='boat'?'A':'X')
      if(mode==='boat')return press('lane'+Math.min(2,Math.floor(x*3)))
      return press(x<.29?'left':x>.71?'right':'stamp')
    }
    // Test in the original hinge frame, independent of zoom and wrist pose.
    unit.worldToLocal(hitP.copy(hit.point))
    if(hitP.y<-.005||hitP.y>.01)return false
    const x=hitP.dot(right)*3600/3.5,y=hitP.dot(forward)*3600/3.5+45
    const dx=x+80,dy=y-7
    if(Math.hypot(dx,dy)<19)return press(Math.abs(dx)>=Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'down':'up'))
    if(Math.hypot(x-79,y-6)<22){
      const j=(4+Math.round(Math.atan2(y-6,x-79)*2/Math.PI))%4
      // atan2 advances counterclockwise: right, top, left, bottom.
      return press('AXYB'[j])
    }
    if(Math.abs(Math.abs(x)-74)<13&&Math.abs(y+31)<9)return press('menu')
    return false
  }
  function key(key){
    const k={a:'A',b:'B',x:'X',y:'Y'}[key.toLowerCase()]||
      {ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[key]
    return !!k&&press(k)
  }
  function step(dt){
    if(mode!=='boat'||paused||!hearts)return
    xBoat+=(xs[lane]-xBoat)*(1-Math.exp(-dt*18))
    ripple+=dt*Math.min(.98,.43+score*.027);hit=Math.max(0,hit-dt)
    if(ripple>=.70&&!blocked){
      blocked=true
      if(Math.abs(xs[obstacle]-xBoat)<72){hearts--;hit=.34}
      else{score++;if(score>best){best=score;save()}}
    }
    if(ripple>=1){
      ripple-=1;blocked=false
      obstacle=(obstacle+1+Math.floor(Math.random()*2))%3
    }
  }
  function drawUpper(g){
    cove(g,t,mode==='journal'&&page%2===1)
    if(mode==='boat'){
      round(g,12,10,199,42,'#15394cda')
      label(g,'潮   '+String(score).padStart(2,'0')+'  '+'♥'.repeat(hearts),111,40,27,cream,177)
      wave(g,obstacle,ripple,ripple<.45)
      boat(g,xBoat,254,t)
      if(hit>0)block(g,0,0,512,320,'#ff6e5739')
      if(paused||!hearts){
        round(g,80,114,352,75,'#14354ced')
        label(g,hearts?'休息一下':'轻触重新出航',256,164,35,cream)
      }
    }else if(mode==='journal'){
      boat(g,391,260,t)
      round(g,28,67,335,211,'#fff8e5f5')
      block(g,48,133,292,2,'#d9a482')
      const [title,a,b]=pages[page]
      label(g,title,195,117,35,navy,300)
      label(g,a,195,180,27,teal,302)
      label(g,b,195,224,27,teal,302)
      if(stamps&(1<<page)){
        disc(g,371,101,40,coral);disc(g,371,101,35,cream);disc(g,371,101,32,coral)
        label(g,'藏',371,114,34,cream)
      }
    }else{
      boat(g,255,250,t)
      round(g,88,113,336,68,'#19334ccf')
      label(g,'夏 影 小 岛',256,160,43,cream)
    }
  }
  function drawLower(g){
    block(g,0,0,512,320,sand)
    for(let i=0;i<512;i+=22)block(g,i,0,1,320,'#b58f6840')
    for(let i=0;i<320;i+=22)block(g,0,i,512,1,'#b58f6840')
    const menu=mode==='home',game=mode==='boat'
    block(g,0,0,512,menu?53:76,teal)
    if(menu){
      label(g,'NATSU   /   POCKET     ·     08.23',256,37,26,cream)
      for(const [i,labelText] of ['海边纸船躲浪','夏影收藏手记'].entries()){
        const y=66+i*117
        round(g,19,y,474,104,i?'#b44f40':'#287980')
        disc(g,79,y+52,32,cream)
        label(g,i?'B':'A',79,y+64,35,i?coral:teal)
        label(g,labelText,292,y+65,39,cream,317)
      }
      return
    }
    label(g,'B  返回',80,50,29,cream)
    label(g,game?(hearts?paused?'A  继续':'A  暂停':'A  重来'):'X  纸船',412,50,29,cream)
    if(game){
      label(g,'点选航道，避开浪花',256,125,31,teal)
      for(let j=0;j<3;j++){
        round(g,18+j*164,149,145,108,j===lane?teal:'#d8dfcf')
        label(g,['◀','●','▶'][j],90+j*164,220,42,j===lane?cream:teal)
      }
      label(g,'BEST   '+best+'     /     '+score+'   WAVES',256,301,25,navy)
    }else{
      label(g,'第 '+(page+1)+' 页    ·    已收藏 '+count()+' / 6',256,128,29,teal)
      round(g,146,152,220,110,coral)
      label(g,'◀',73,220,44,teal);label(g,'▶',438,220,44,teal)
      label(g,stamps&(1<<page)?'下一页':'A  盖章',256,220,36,cream)
      for(let j=0;j<6;j++)disc(g,137+j*48,292,10,stamps&(1<<j)?coral:'#ceb89c')
    }
  }
  function update(dt){
    const on=hand.activeId==='nds'
    if(on!==active){
      active=on
      if(!on){
        mode='home'
        for(const k in lcd)if(screens[k].material.map===lcd[k])hand.setScreen(k,null)
        return
      }
      for(const k in lcd)hand.setScreen(k,lcd[k])
      wake=0
    }
    if(!on)return
    frozen=hand.folded||hand.phase!=='held'
    if(!frozen){t+=dt;step(dt)}
    wake-=dt
    if(wake>0)return
    wake=1/(mode==='boat'&&!frozen?30:15)
    drawUpper(canvases.upper)
    drawLower(canvases.lower)
    for(const k in canvases){
      for(let y=1;y<320;y+=3)block(canvases[k],0,y,512,1,'#162c3910')
      lcd[k].needsUpdate=true
    }
  }
  return {tap,key,update,press,get state(){return {active,mode,score,best,lane,hearts,paused,obstacle,page,stamps,count:count()}},
    dispose(){for(const k in lcd){if(hand.getScreens()?.[k]?.material.map===lcd[k])hand.setScreen(k,null);lcd[k].dispose()}}}
}
