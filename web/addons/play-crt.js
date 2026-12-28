import {site} from '../config.js?v=7.4'

// Monitor coordinates are pixel centres on a 512 × 360 phosphor surface.
// Only the choices intercept the click. The side CRT still opens the mixer.
const paths=[
  {text:'等末班电车',chapter:'金色站台',night:0,lamp:0,
   lines:['铁轨镀了一层金。她向我挥了挥手。','「明年的票，也替你留一张。」']},
  {text:'开灯写信',chapter:'灯下的信',night:1,lamp:1,
   lines:['我点亮台灯，拆开信封。','她写着：「这里的夏天，比别处长。」']},
  {text:'一起看花火',chapter:'远海花火',night:1,lamp:0,
   lines:['海上亮起第一簇花火。','隔着一条街，我们同时说了声「哇」。']}
]
const left=i=>18+161*i
function pick(uv){
  if(!uv)return -1
  const x=uv.x*512, y=(1-uv.y)*360
  return (y>=104&&y<=205)?paths.findIndex((_,i)=>x>=left(i)&&x<left(i)+154):-1
}
function box(g,x,y,w,h,r,color){
  g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill()
}
function text(g,str,x,y,size,color,width=450,align='left',family='"Microsoft YaHei",sans-serif'){
  g.textAlign=align;g.font='600 '+size+'px '+family;g.fillStyle=color;g.fillText(str,x,y,width)
}
function stars(g,t){
  for(let i=0;i<38;i++){
    g.globalAlpha=.42+.34*Math.sin(i+t*1.25)
    g.fillStyle='#ffefc3';g.fillRect((i*113)%501,(i*i*79)%167,2,2)
  }
  g.globalAlpha=1
}
function starburst(g,t){
  g.save()
  for(let k=0;k<2;k++){
    const u=(t*.44+.52*k)%1
    g.globalAlpha=Math.min(1,u*12)*(1-u)
    g.strokeStyle=k?'#fec6da':'#ffe3a1';g.lineWidth=2.6
    for(let j=0;j<25;j++){
      const a=j*2*Math.PI/25,r=(k?63:86)*Math.pow(u,.59)*(j%2?.85:1)
      const x=k?330:180,y=k?135:89
      g.beginPath()
      for(let i=0;i<3;i++){
        const d=1-i*.082
        g.lineTo(x+Math.cos(a)*r*d,y+Math.sin(a)*r*d+25*u*u*d*d)
      }
      g.stroke()
    }
  }
  g.restore()
}
// The original strings stay intact in summer-lines.js. These are breath
// breaks for the 512px display, not alternate translations.
const breaks={
  moyu:['ぜったい。','没事的哦。'],
  sakura:['ますが、','凡人，'],
  yuki:['までは、','之前，'],
  tsuki:['ったら','那端…'],
  manosaba:['この中に、',null],
  wa2:['…　',null],
  steins:['、',null]
}
function phrase(s,marker){
  if(!marker||!s.includes(marker))return [s]
  const i=s.indexOf(marker)+marker.length
  return [s.slice(0,i).trim(),s.slice(i).trim()]
}
function quotation(g,line,elapsed,hot){
  const [ja,zh]=breaks[line.keyword]||[]
  const ink=g.createLinearGradient(0,0,0,360)
  ink.addColorStop(0,'#372132db')
  ink.addColorStop(.64,'#1d233aeb')
  ink.addColorStop(1,'#1d1a32df')
  g.globalAlpha=Math.min(1,elapsed*4,(16-elapsed)*3)
  g.fillStyle=ink;g.fillRect(0,0,512,360)
  const gold='#ffd69f'
  const paper='#fff7df'
  text(g,line.title,29,49,27,paper,265)
  text(g,line.speaker,481,49,23,gold,180,'right')
  g.fillStyle='#ffdea399';g.fillRect(29,67,452,2)
  // Centre the Japanese and Chinese separately, preserving the baseline of
  // the final line even where a long quote needs the full screen width.
  const a=phrase(line.jp,ja),b=phrase(line.zh,zh)
  const jpSize=a.length>1?32:36
  a.forEach((s,i)=>text(g,s,256,133+39*(i-(a.length-1)*.5),jpSize,paper,459,'center','"Yu Mincho","MS Mincho","SimSun",serif'))
  b.forEach((s,i)=>text(g,s,256,226+38*(i-(b.length-1)*.5),31,gold,452,'center'))
  g.fillStyle='#ffdea358';g.fillRect(29,280,452,2)
  g.fillStyle=gold;g.fillRect(29,280,452*(1-elapsed/16),2)
  text(g,'继续对话',30,324,23,paper,148)
  text(g,line.ost?'拿起原声碟  ›':'去书架抽出  ›',481,324,26,hot?paper:gold,230,'right')
}
const shelfLink=uv=>!!uv&&uv.x>=.52&&uv.y<=.219
export function crtConsole(ctx,room){
  let beat=0,selected=-1,over=-1,sparks=0,wait=0,stamp=0,envelope=.14
  const heights=new Float32Array(44),peak=new Float32Array(44),orgelBins=new Uint8Array(1024)
  let input='idle',title=''
  let wave=new Uint8Array(2048),duration=0,energy=0,range=0,tick=0
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
  let quote=null,appeared=0
  const occupied=()=>room.player.state.videoPlaying||(room.discAPI?.status.phase??'idle')!=='idle'
  const lamp=(id,on)=>{
    const b=document.getElementById(id)
    if(b&&(b.getAttribute('aria-pressed')==='true')!==!!on)b.click()
  }
  function showQuote(line){
    if(!line?.jp||!line?.zh||occupied()||room.inspectAPI?.active||room.interaction?.blocked)return false
    quote=line;appeared=performance.now()/1000;over=-1
    lamp('crt',1);ctx.wake();return true
  }
  function clearQuote(){
    if(!quote)return false
    quote=null;over=-1;ctx.wake();return true
  }
  function branch(i){
    if(beat!==2||!paths[i])return false
    const p=paths[i]
    stamp=performance.now()/1000
    selected=i;beat=3;over=-1
    lamp('night',p.night);lamp('lamp',p.lamp)
    sparks=i===2?3:0;wait=0
    ctx.wake();return true
  }
  function nextLine(){
    if(beat===6){selected=-1;beat=0;sparks=0}
    else beat++
    over=-1;ctx.wake()
  }
  function advanceMouse(){
    // A tabletop click never routes through discAPI.tap(), including when
    // the transport is loading, paused, blocked or retracting the tray.
    if(occupied())return 'dvd'
    lamp('crt',1)
    clearQuote()
    if(beat===2)return 'choice'
    nextLine()
    return 'next'
  }
  function tap(key,ev,uv){
    if(key!=='main')return false
    lamp('crt',1)
    if(quote){
      const line=quote
      clearQuote()
      if(!occupied()&&shelfLink(uv)){
        if(line.ost)room.ostAPI?.open(line.id)
        else room.casesAPI?.openGame(line.id,'library')
      }
      return true
    }
    if(beat===2){
      const i=pick(uv)
      if(i>=0){room.sfxAPI?.play('keyboard');branch(i)}
      return true
    }
    nextLine()
    return true
  }
  function hover(key,uv){
    if(quote&&key==='main'){
      over=shelfLink(uv)?1:-1
      return over<0?'继续对话':quote.title+(quote.ost?' · 拿起原声碟':' · 从书架取出')
    }
    const i=key==='main'&&beat===2?pick(uv):-1
    if(i!==over){over=i;ctx.wake()}
    if(key==='main')return beat===2?(paths[i]?.text||'点击屏幕中的选项'):beat===6?'再读一次':'继续对话'
    return ''
  }
  function drawMain(g,bg){
    const t=performance.now()/1000
    const p=paths[selected],line=[site.lines[0],site.lines[3],'「今天，想怎么度过最后的傍晚？」',p?.lines[0],p?.lines[1],site.lines[4],site.lines[5]][beat]
    if(bg?.naturalWidth)g.drawImage(bg,0,0,512,360)
    const night=ctx.lightUniforms.night.value
    const tint=g.createLinearGradient(0,0,0,310)
    tint.addColorStop(0,'#1f184f');tint.addColorStop(.76,'#573665');tint.addColorStop(1,'#bc7f65')
    g.globalAlpha=.22+night*.59;g.fillStyle=tint;g.fillRect(0,0,512,360);g.globalAlpha=1
    if(night>.48)stars(g,t)
    if(quote){
      if(t<appeared+16&&!occupied()){quotation(g,quote,t-appeared,over===1);return}
      clearQuote()
    }
    if(selected===2&&beat>=3)starburst(g,t-stamp)
    if(beat===2)for(let i=0;i<paths.length;i++){
      const x=left(i),hot=over===i
      box(g,x,114,154,82,8,hot?'#fff4da':'#28273fde')
      box(g,x+28,126,98,2,1,hot?'#b87c42':'#e3b981')
      text(g,paths[i].text,x+77,169,25,hot?'#56344b':'#fff9df',142,'center')
    }
    box(g,18,232,476,108,8,'#fff2dced')
    box(g,18,232,476,3,1,'#e1ab66')
    text(g,site.caption+'   /   '+(p?.chapter||'八月来信'),36,266,19,'#7d433d')
    text(g,'0'+(beat+1)+' / 07',473,266,18,'#86594e',106,'right','monospace')
    text(g,line,36,311,26,'#321f32',402)
    text(g,beat===6?'↻':beat===2?'↑':'▾',463,310,24,'#834c43',37,'center')
  }
  function drawAux(g,player,audio,bins){
    const box=player.orgel?.playing?player.orgel:null
    const analyser=box?.analyser||player.analyser
    const video=audio.videoPlaying
    const playing=!!analyser&&(!!box||video||!audio.paused)
    const next=box?'orgel':video?'dvd':playing?'music':'idle'
    if(box){
      bins=orgelBins
      analyser.getByteFrequencyData(bins)
    }
    if(next!==input){
      heights.fill(0);peak.fill(0);envelope=.14
      input=next
    }
    title=box?'ON AIR · '+box.title:video?'ON AIR · '+audio.videoTitle:audio.title||'SUMMER RADIO'
    if(playing){
      if(wave.length!==analyser.fftSize)wave=new Uint8Array(analyser.fftSize)
      analyser.getByteTimeDomainData(wave)
    }
    const teal='#84efcd',haze='#619a9a',gold='#f9d391'
    g.fillStyle='#061822';g.fillRect(0,0,512,360)
    if(video||box){
      text(g,title,27,40,23,teal,458)
    }else{
      text(g,playing?'▶   ON AIR':'Ⅱ   STANDBY',27,40,21,playing?gold:haze,147,'left','monospace')
      text(g,title,485,40,22,teal,289,'right')
    }
    g.fillStyle='#274448';g.fillRect(26,52,462,2)
    for(let i=0;i<=8;i++)g.fillRect(27+i*57,65,1,77)
    for(let i=0;i<=4;i++)g.fillRect(27,66+i*18,456,1)
    let start=0,amp=0
    if(playing)for(let j=1;j<wave.length/4;j++)if(wave[j-1]<128&&wave[j]>=128){start=j;break}
    if(playing){
      for(let j=0;j<wave.length;j+=4)amp=Math.max(amp,Math.abs(wave[j]-128)/128)
      envelope=Math.max(.055,amp,envelope*.88)
    }
    g.beginPath()
    for(let i=0;i<=456;i++){
      const dy=playing?(wave[start+Math.floor(i*wave.length/940)]-128)/128:0
      g.lineTo(27+i,103+clamp(dy*31/envelope,-37,37));amp=Math.max(amp,Math.abs(dy))
    }
    g.strokeStyle=teal;g.lineWidth=2.4;g.shadowBlur=6;g.shadowColor='#37e8b8';g.stroke();g.shadowBlur=0
    let max=0
    for(let i=0;i<44;i++){
      const band=x=>Math.floor(Math.pow(Math.min(840,bins.length-1),x/44))
      const lo=band(i),hi=Math.min(bins.length,Math.max(lo+1,band(i+1)))
      let n=0
      if(playing)for(let j=lo;j<hi;j++)n=Math.max(n,bins[j])
      const v=(n/255)**1.8*17
      max=Math.max(n,max)
      heights[i]=Math.max(v,heights[i]-.95)
      peak[i]=Math.max(heights[i],peak[i]-.33)
      const x=28+i*10.43
      for(let row=0;row<17;row++){
        g.fillStyle=row<heights[i]?(row>13?gold:row>8?'#b9f4d7':'#48bfae'):'#0d2d32'
        g.fillRect(x,296-row*8.4,7.3,6.2)
      }
      g.fillStyle=gold;g.fillRect(x,294-peak[i]*8.4,7.3,2)
    }
    text(g,'30      125       500        2k       8k   16k',28,334,17,haze,451,'left','monospace')
    tick++;range=max;energy=amp;duration=analyser?.context.currentTime||0
  }
  return {
    tap,hover,choose:branch,advanceMouse,showQuote,clearQuote,
    paint(isMain,g,{bg,player,audio,bins}){
      g.save()
      if(isMain)drawMain(g,bg)
      else drawAux(g,player,audio,bins)
      g.restore();return true
    },
    get status(){return {beat,selected,over,choices:paths.map(p=>p.text),tick,energy,range,duration,sparks,input,title,quote:quote?.keyword??null}},
    update(dt){
      if(quote&&(performance.now()/1000>=appeared+16||occupied()||room.inspectAPI?.active||document.getElementById('crt')?.getAttribute('aria-pressed')==='false'))clearQuote()
      if(!sparks)return
      wait-=dt
      if(wait<=0&&room.sceneryAPI?.firework([.48,.69,.39][sparks-1],[.79,.68,.71][sparks-1])){sparks--;wait=.68}
    }
  }
}
