// One two-sided, letterpress-printed 38 × 84 mm slip. All decoration is
// drawn at the scale of the unfolded print; cover scans stay in the library.
const ink='#253e4c',vermilion='#b03925',ocher='#a67542',sea='#2f727a',paper='#f9eed1'
const serif='"Noto Serif SC","Songti SC","SimSun","Yu Mincho",serif'
const brush='"STKaiti","KaiTi","Kaiti SC","Songti SC","Noto Serif SC",serif'
const roman='Georgia,"Times New Roman",serif'
const tau=2*Math.PI
function random(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
}
function canvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h
  return c.getContext('2d')
}
function text(c,label,x,y,size,col,width,family=serif,weight=600,align='center'){
  c.fillStyle=col;c.font=weight+' '+size+'px '+family
  c.textAlign=align;c.textBaseline='middle';c.fillText(label,x,y,width)
}
function line(c,col,n,...xy){
  c.beginPath();c.moveTo(xy[0],xy[1])
  for(let k=2;k<xy.length;k+=2)c.lineTo(xy[k],xy[k+1])
  c.strokeStyle=col;c.lineWidth=n;c.stroke()
}
function disc(c,x,y,r,col){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill()
}
function ring(c,x,y,r,col,w){
  c.beginPath();c.arc(x,y,r,0,tau);c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
function flower(c,x,y,r,col){
  c.save();c.translate(x,y);c.fillStyle=col
  for(let j=0;j<12;j++){
    c.rotate(tau/12);c.beginPath();c.ellipse(0,-.6*r,.12*r,.40*r,0,0,tau);c.fill()
  }
  disc(c,0,0,r*.18,col);c.restore()
}
function frame(c,color){
  c.lineJoin='round'
  for(const [a,s]of [[28,5],[42,1.9]]){
    c.strokeStyle=color;c.lineWidth=s
    c.strokeRect(a,a,1000-2*a,2210-2*a)
  }
  for(let k=0;k<4;k++){
    c.save()
    c.translate(k%2?1000:0,k>1?2210:0)
    c.scale(k%2?-1:1,k>1?-1:1)
    line(c,color,3,28,116,57,116,57,57,116,57,116,28)
    line(c,color,2,57,93,93,93,93,57)
    disc(c,75,75,6,color)
    c.restore()
  }
}
// A miniature woodblock landscape, using the same amber sea and small
// shuttered beacon as the rest of the summer stationery.
function coastalPrint(c){
  const rng=random(823)
  c.save()
  c.beginPath();c.rect(64,214,872,466);c.clip()
  const dusk=c.createLinearGradient(0,214,0,548)
  dusk.addColorStop(0,'#739ba0');dusk.addColorStop(.38,'#edbb82')
  dusk.addColorStop(1,'#ffdf97')
  c.fillStyle=dusk;c.fillRect(63,210,878,340)
  disc(c,407,465,127,'#e5753e')
  disc(c,407,465,115,'#f58740')
  for(let j=0;j<33;j++){
    const x=rng()*930,y=240+rng()*228,w=30+rng()*127
    c.fillStyle=rng()>.45?'#ffe5b696':'#fff1c768'
    c.beginPath();c.ellipse(x,y,w,1+rng()*5,0,0,tau);c.fill()
    c.fillRect(x+w*.25,y+9,w+41,2)
  }
  for(const [level,a,color] of [[445,47,'#ac7668'],[472,36,'#76647a'],[505,31,'#395a64']]){
    c.fillStyle=color;c.beginPath();c.moveTo(64,535)
    for(let x=64;x<950;x+=8){
      const t=Math.min(1,Math.abs(x-401)/231)
      const h=level+a*(.42*Math.sin(x*.063+level)+.63*Math.sin(x*.016+level)+.17*rng())
      c.lineTo(x,543-(543-h)*t)
    }
    c.lineTo(960,543);c.lineTo(64,543);c.fill()
  }
  const water=c.createLinearGradient(0,532,0,675)
  water.addColorStop(0,'#e1a369');water.addColorStop(.26,'#649599');water.addColorStop(1,'#245363')
  c.fillStyle=water;c.fillRect(55,530,900,155)
  for(let k=0;k<420;k++){
    const y=rng()*155,x=rng()*895+55
    c.fillStyle=Math.abs(x-406)<(35+y*.44)*(rng()+.8)?'#ffda90':rng()>.5?'#40587262':'#ffe7a94f'
    c.fillRect(x,530+y,8+rng()*38,2+rng()*y*.024)
  }
  const contour=(color,...pairs)=>{
    c.fillStyle=color;c.beginPath();c.moveTo(pairs[0],pairs[1])
    for(let i=2;i<pairs.length;i+=2)c.lineTo(pairs[i],pairs[i+1])
    c.closePath();c.fill()
  }
  // White tower and copper service rail on a dark headland.
  contour('#f8e3b8',677,500,692,335,744,335,758,500)
  contour('#bb957a',724,500,721,335,744,335,758,500)
  contour('#af3e29',683,431,686,395,750,395,753,431)
  contour(ink,682,347,675,336,761,336,751,347)
  c.fillStyle=ink;c.fillRect(691,294,54,38)
  c.fillStyle='#ffda81';c.fillRect(696,301,39,24)
  line(c,ink,4,710,294,710,328);line(c,ink,4,729,294,729,330)
  contour(ink,681,298,718,275,757,298)
  line(c,ink,4,718,281,718,258);disc(c,718,258,5,ink)
  line(c,ink,3,674,316,762,316)
  for(let x=674;x<763;x+=11)line(c,ink,2,x,317,x,337)
  c.fillStyle=ink;c.fillRect(699,363,11,19);c.fillRect(700,445,12,21)
  contour(ink,474,607,584,567,625,522,667,507,685,481,764,476,804,510,951,412,960,675,901,648,827,647,753,616,668,633,600,605)
  for(let j=0;j<91;j++){
    const x=596+rng()*370,y=483+(x>780?(x-810)*-.39:(735-x)*.41)+rng()*60
    disc(c,x,y,5+rng()*18,rng()>.6?'#43675c':'#263e42')
  }
  for(let i=0;i<3;i++){
    c.save();c.translate(201+i*83,326+(i===1?-45:21*i));c.scale(1-i*.17,1-i*.17)
    c.fillStyle=ink;c.beginPath();c.moveTo(-41,-10);c.quadraticCurveTo(-23,-14,0,0)
    c.quadraticCurveTo(27,-27,46,-21);c.quadraticCurveTo(12,-10,1,11)
    c.quadraticCurveTo(-11,-1,-41,-10);c.fill();c.restore()
  }
  c.restore()
  c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(64,214,872,466)
}
// Closely spaced double impressions and hand-worn missing ink. Draw on a
// separate layer so the scratches reveal the actual paper underneath.
function seal(c,rank,seed){
  const g=canvas(310,580),rnd=random(seed+8023),single=rank.length===1
  g.beginPath();g.roundRect(11,13,288,554,21);g.fillStyle='#aa281a';g.fill()
  g.drawImage(g.canvas,2,3)
  g.globalCompositeOperation='destination-out'
  g.strokeStyle='#000';g.lineWidth=7;g.beginPath();g.roundRect(27,29,257,522,14);g.stroke()
  g.fillStyle='#000'
  if(single){
    flower(g,155,106,36,'#000');flower(g,155,474,36,'#000')
    g.save();g.translate(155,282);g.scale(1,1.29)
    text(g,rank,0,0,235,'#000',235,serif,900);g.restore()
  }else{
    for(let j=0;j<2;j++)text(g,rank[j],155,162+j*244,223,'#000',224,serif,900)
    line(g,'#000',3,71,288,237,288)
    disc(g,155,288,7,'#000')
  }
  for(let j=0;j<3600;j++){
    const x=rnd()*310,y=rnd()*580
    g.globalAlpha=.08+rnd()*.64
    g.fillRect(x,y,rnd()*2+1,1+rnd()*5)
    if(j<130)g.clearRect(x,y,rnd()*4+1,5+rnd()*8)
  }
  c.save();c.translate(745,1103);c.rotate(.047);c.scale(.98,1.02)
  c.globalAlpha=.31;c.drawImage(g.canvas,-150,-289)
  c.globalAlpha=.92;c.drawImage(g.canvas,-155,-290);c.restore()
}
function verse(c,s){
  const cols=s.replace(/[。！]$/,'').split('，')
  if(cols.length===1&&Array.from(s).length>8){
    const t=cols[0],m=t.indexOf('给远方')>0?t.indexOf('给远方'):Math.ceil(t.length*.5)
    cols[0]=t.slice(0,m);cols.push(t.slice(m))
  }
  const rng=random(s.length)
  for(let j=0;j<Math.min(cols.length,2);j++){
    const a=Array.from(cols[j])
    const step=Math.min(92,568/a.length),size=step*1.08
    const x=cols.length===1?334:j===0?453:238
    const y=1110-(a.length-1)*step*.5+(j===0?-13:13)
    for(let k=0;k<a.length;k++){
      c.save();c.translate(x+8*rng()-4,y+k*step);c.rotate(.052*(rng()-.5))
      text(c,a[k],0,0,size,ink,size*1.12,brush,500);c.restore()
    }
  }
  if(cols.length>1)line(c,'#b8865963',2,346,845,346,1360)
}
function splitTitle(c,label){
  const chars=Array.from(label.trim())
  c.font='700 60px '+serif
  if(c.measureText(label).width<505)return [label]
  let best=Infinity,lines=[]
  for(let i=1;i<chars.length;i++){
    const a=chars.slice(0,i).join('').trim(),b=chars.slice(i).join('').trim()
    let score=Math.abs(c.measureText(a).width-c.measureText(b).width)
    if(/[A-Za-z0-9]$/.test(a)&&/^[A-Za-z0-9]/.test(b)&&chars[i]!==' ')score+=360
    if(/^[、。，！？!?,。－]/.test(b))score+=170
    if(score<best){best=score;lines=[a,b]}
  }
  return lines
}
function postage(c,img){
  if(!img)return
  const factor=Math.min(276/img.naturalWidth,322/img.naturalHeight)
  const w=img.naturalWidth*factor,h=img.naturalHeight*factor
  const edge=canvas(Math.ceil(w+34),Math.ceil(h+34))
  edge.fillStyle='#fff9e3';edge.fillRect(0,0,w+34,h+34)
  edge.globalCompositeOperation='destination-out'
  for(let x=6;x<w+34;x+=15)for(const y of [0,h+34])disc(edge,x,y,4.7,'#000')
  for(let y=6;y<h+34;y+=15)for(const x of [0,w+34])disc(edge,x,y,4.7,'#000')
  edge.globalCompositeOperation='source-over'
  edge.drawImage(img,17,17,w,h)
  c.save();c.translate(235,1700);c.rotate(-.07)
  c.shadowColor='#4f32147c';c.shadowBlur=12;c.shadowOffsetY=7;c.shadowOffsetX=4
  c.drawImage(edge.canvas,-w/2-17,-h/2-17)
  c.shadowBlur=3;c.shadowOffsetY=2;c.shadowOffsetX=0
  c.rotate(.12)
  c.fillStyle='rgba(223,195,132,.64)';c.fillRect(-78,-h/2-24,156,37)
  c.restore()
}
function stub(c,number){
  c.save();c.setLineDash([14,10]);line(c,ocher,3.3,52,1917,949,1917)
  c.setLineDash([5,7]);line(c,ocher,2.5,323,1922,323,2154);c.restore()
  c.save();c.translate(178,2035);c.rotate(.119)
  ring(c,0,0,105,sea,4);ring(c,0,0,95,sea,1.5)
  line(c,sea,2,-100,-32,100,-32);line(c,sea,2,-100,32,100,32)
  text(c,'08.23',0,0,55,sea,173,roman,700)
  text(c,'夏 影',0,-57,32,sea,126,serif)
  text(c,'No. '+String(number).padStart(3,'0'),0,56,27,sea,119,roman)
  c.restore()
  c.save();c.translate(632,2037);c.rotate(-.048)
  c.strokeStyle=vermilion;c.lineWidth=7
  c.beginPath();c.roundRect(-277,-82,554,164,[64]);c.stroke()
  c.lineWidth=2;c.beginPath();c.roundRect(-265,-70,530,140,[53]);c.stroke()
  text(c,'从书架取出',-37,-2,76,vermilion,391,serif,800)
  line(c,vermilion,7,184,21,231,-26,183,-26);line(c,vermilion,7,230,-26,230,20)
  c.restore()
}
function front(c,game,{rank,line:words,number},cover){
  frame(c,vermilion)
  text(c,'夏 影 御 神 籤',500,128,88,ink,638,serif,800)
  flower(c,147,133,27,vermilion);flower(c,853,133,27,vermilion)
  coastalPrint(c)
  seal(c,rank,number);verse(c,words)
  postage(c,cover)
  const no=String(game.no||number).padStart(3,'0')
  text(c,'夏 日 選 書　／　'+no,653,1551,42,sea,492,serif,600)
  line(c,sea,2,413,1590,890,1590)
  const title=splitTitle(c,game.name||game.title||'夏影')
  title.forEach((s,i)=>text(c,s,653,1705+(i-(title.length-1)*.5)*80,68,ink,505,serif,800))
  text(c,[game.studio,game.year].filter(Boolean).join('　·　'),653,1843,39,'#77452b',491,serif,600)
  stub(c,number)
}
function back(c){
  frame(c,'#678482')
  c.save();c.beginPath();c.rect(57,57,886,2096);c.clip()
  c.strokeStyle='#599c994f';c.lineWidth=3
  for(let j=0;j<30;j++){
    for(let i=-1;i<7;i++){
      const x=(i+(j%2)*.5)*160+95,y=j*80+103
      c.fillStyle=paper;c.beginPath();c.arc(x,y,80,Math.PI,tau);c.fill()
      for(let k=1;k<=6;k++){
        c.beginPath();c.arc(x,y,k*12,Math.PI,tau);c.stroke()
      }
    }
  }
  c.restore()
  // Wind bell with painted ripples and a long dated tanzaku.
  c.save();c.translate(495,606)
  line(c,ink,5,0,-548,0,-270)
  for(const i of [0,1]){
    ring(c,0,-252-i*26,12,ink,5)
  }
  c.beginPath();c.moveTo(-199,46);c.bezierCurveTo(-265,-68,-172,-231,0,-232)
  c.bezierCurveTo(172,-231,265,-68,199,46);c.closePath()
  c.fillStyle='#fdf2d9ed';c.fill();c.strokeStyle=ink;c.lineWidth=6;c.stroke()
  c.beginPath();c.moveTo(-195,0);c.bezierCurveTo(-35,-103,34,24,204,-103)
  c.lineTo(193,27);c.lineTo(-191,27);c.closePath();c.fillStyle='#599899';c.fill()
  disc(c,-88,-116,43,'#ca5238')
  c.beginPath();c.ellipse(0,46,199,34,0,0,tau);c.fillStyle=ink;c.fill()
  c.strokeStyle=paper;c.lineWidth=5;c.stroke()
  line(c,ink,5,0,42,-41,226);disc(c,-13,94,24,'#ac5436')
  c.translate(-41,226);c.rotate(-.075)
  c.fillStyle='#f6eaca';c.fillRect(-144,0,288,909)
  c.strokeStyle='#6a8986';c.lineWidth=6;c.strokeRect(-144,0,288,909)
  c.lineWidth=2;c.strokeRect(-132,12,264,885)
  disc(c,0,54,17,ink)
  for(const [x,y,col]of [[-3,-3,'#6a7973'],[3,4,'#fffbe2'],[0,0,'#728989']]){
    text(c,'夏',x,246+y,183,col,221,brush)
    text(c,'影',x,461+y,183,col,221,brush)
    text(c,'·',x,614+y,92,col,220,roman)
    text(c,'08.23',x,724+y,83,col,215,roman)
  }
  flower(c,0,830,28,vermilion)
  c.restore()
  c.fillStyle=paper;c.fillRect(178,1915,644,96)
  text(c,'N A T S U K A G E',500,1963,52,'#537678',623,roman,500)
}
export function printing(ctx,side,game,fortune,cover){
  ctx.save();ctx.scale(ctx.canvas.width/1000,ctx.canvas.height/2210)
  ctx.fillStyle=paper;ctx.fillRect(0,0,1000,2210)
  if(side==='front')front(ctx,game,fortune,cover)
  else back(ctx)
  ctx.restore()
}
