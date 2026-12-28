// No external samples. Reuse short mono buffers, with a separate acoustic
// path for outdoor events. None of the effects can reach the CRT FFT.
const pi=Math.PI,TAU=pi*2,rand=(lo,hi)=>lo+(hi-lo)*Math.random()
const clamp=x=>Math.max(0,Math.min(1,x))
const hz=24000

// Once per sound, combine contact transients, decaying resonances, and
// shaped noise. Randomise the replay speed and position for each occurrence.
function synth(ac,key){
  const samples=new Float32Array(hz*3)
  let end=0
  function paint(start,duration,draw){
    const first=Math.round(start*hz),n=Math.round(duration*hz)
    end=Math.max(end,first+n)
    for(let i=0;i<n;i++)samples[first+i]+=draw(i/hz,i/n)
  }
  function ring(t,f,level,len,bend=1,attack=.0012){
    let phase=0
    paint(t,len,(s,u)=>{
      phase+=TAU/hz*f*(1+(bend-1)*(1-Math.exp(-5*u)))
      return Math.sin(phase)*level*Math.min(1,s/attack)*Math.exp(-6.4*u)
    })
  }
  function brush(t,len,amp,lo,hi,rise=.006,decay=4.3){
    let slow=0,quick=0
    const a=1-Math.exp(-TAU*lo/hz),b=1-Math.exp(-TAU*hi/hz)
    paint(t,len,(s,u)=>{
      const x=2*Math.random()-1
      quick+=(x-quick)*b;slow+=(x-slow)*a
      const body=Math.min(1,s/rise)*Math.exp(-decay*u)*Math.min(1,(1-u)*16)
      return amp*body*(quick-slow)
    })
  }
  function tick(t,f,g){
    brush(t,.044,.21*g,680,5400,.0006,9)
    ring(t,f,.12*g,.047,.87,.00045);ring(t,f*2.23,.036*g,.035)
  }
  function rustle(t,a){
    brush(t,.43,a*.29,310,2200,.095,2.8)
    for(let n=0;n<16;n++)brush(t+rand(0,.23),rand(.016,.084),a*rand(.02,.092),1800,6600,.004)
  }
  switch(key){
    case 'dawn':
      brush(0,1.71,.087,165,1730,.61,1.51)
      brush(.24,1.67,.046,690,3100,.44,1.76)
      for(const f of [1714,1721,3513,5473])
        ring(.197,f,f<2000?.025:.009,2.33,.999,.018)
      break
    case 'shutter':
      tick(0,625,.65);tick(.012,1625,.48)
      brush(.016,.065,.33,439,5027,.001,5.1)
      ring(.023,162,.18,.18,.62,.004)
      tick(.089,371,.62);tick(.097,1482,.67)
      brush(.127,.25,.104,312,1241,.051,3.6)
      for(let i=0;i<5;i++)tick(.166+i*.021,1260+i*45,.12-i*.019)
      break
    case 'earpads':
      brush(0,.39,.19,326,1697,.056,2.76)
      brush(.043,.32,.36,76,481,.037)
      ring(.092,138,.049,.202,.64,.012);tick(.13,718,.19)
      brush(.117,.267,.138,364,2750,.013);break
    case 'bogie':
      // Two damped pairs of axles at the same rail joint.
      for(const dt of [0,.066,.203,.273]){
        brush(dt,.095,.31,68,680,.004,4)
        ring(dt,124,.077,.165,.77,.004)
        ring(dt+.008,480,.032,.116,.88,.007)
        ring(dt+.011,1710,.013,.183,.992,.003)
      }
      break
    case 'crossing':
      for(const t of [0,.56]){
        for(const [f,amp] of [[824,.081],[837,.048],[1731,.032],[2358,.022]])ring(t,f,amp,1.51,.999,.007)
      }
      break
    case 'thunder':
      // Diffuse attack, rolling bass and a distant hillside reflection.
      brush(0,2.93,.45,26,204,.128,2.8)
      brush(.036,1.1,.16,60,623,.041,3.91)
      brush(.58,2.22,.33,29,146,.31,3.01)
      for(const t of [.026,.239,.51,.638,.976,1.53]){
        ring(t,rand(54,93),.083-.028*t,1.21,.62,.18)
        brush(t,1.04,.39,36,223,.12)
      }
      break
    case 'bakelite':
      brush(0,.036,.51,335,4650,.001,6);tick(0,718,.84)
      ring(.003,307,.142,.095,.82);tick(.032,1110,.96)
      ring(.034,198,.21,.159,.9);ring(.035,847,.084,.087,.83);break
    case 'ampPower':
      tick(0,1170,.96);brush(.007,.052,.31,380,4900,.0006,6)
      ring(.008,249,.196,.19,.86);tick(.042,554,.87)
      ring(.049,121,.147,.23,.94);ring(.051,1914,.046,.142);break
    case 'relay':
      tick(.002,2084,.82);tick(.028,1077,.68);ring(.028,579,.089,.094);break
    case 'voile':
      brush(0,.211,.155,670,4480,.054,2.06)
      brush(.048,.165,.124,310,2310,.036,2.42)
      for(let i=0;i<9;i++)brush(.014*i,.065,.052,1390,6750,.003,4)
      break
    case 'loopTap':
      tick(0,838,.32);ring(.002,530,.113,.11,.81);ring(.006,2257,.022,.145)
      tick(.029,983,.26);break
    case 'leafTurn':
      rustle(0,.72);brush(.094,.14,.13,660,7200,.038,3.2);tick(.221,693,.26);break
    case 'calendarFlip':{
      // Finger on coated paper, air under the full sheet, then a soft
      // double contact at the wire binding as the page settles behind it.
      brush(.002,.153,.195,320,3180,.009,3.4)
      brush(.045,.317,.17,950,6130,.039,1.65)
      brush(.115,.485,.28,166,2160,.136,1.33)
      for(let i=0;i<9;i++)brush(.16+i*.035,.101,.055,680,4140,.012,2.65)
      brush(.465,.274,.24,390,3420,.062,2.56)
      tick(.616,871,.23);tick(.649,637,.22)
      ring(.633,1673,.012,.101,.92)
      brush(.679,.172,.139,139,1700,.021,3.08)
      break
    }
    // Small dry sounds for the puzzle. A dull fall and a bright cardboard
    // click are separate gestures, routed through the same room attenuator.
    case 'paperLift':brush(0,.164,.167,530,3800,.014,3.8);tick(.024,526,.32);break
    case 'paperDrop':brush(.001,.082,.204,160,1440,.002);ring(0,267,.137,.116,.89);tick(.012,921,.48);break
    case 'paperSnap':tick(0,1151,.74);tick(.019,708,.84);ring(.023,472,.115,.153,.96);break
    case 'paperWin':
      for(const [f,g] of [[1723,.145],[1731,.061],[3488,.049],[5439,.031]])ring(.014,f,g,2.61,.998,.005)
      rustle(0,.29);break
    case 'quotePage':rustle(.01,.46);ring(.168,2186,.052,1.86);ring(.214,3541,.021,1.31);break
    case 'thirdPitcher':
      for(const [j,f]of [1732,2764,2100,3094].entries()){
        const t=j*.104
        tick(t,f,.42);ring(t+.03,f,.08,.61,1.004)
      }
      brush(.08,.53,.16,710,3200,.05,4);break
    case 'fireCrackle':
      for(let j=0;j<34;j++){
        const t=rand(.012,.785)
        brush(t,rand(.04,.168),rand(.055,.125),382,2930,.0011,6)
        ring(t,rand(123,487),rand(.018,.064),.06,.64)
      }
      break
    case 'purr':{
      let phase=0,lp=0
      paint(0,1.85,(t,u)=>{
        const breath=Math.sin(pi*u)**.63, carrier=25+3*Math.cos(t*4)
        phase+=TAU/hz*carrier
        lp=lp*.92+.08*(Math.random()-.5)
        const voice=.11*Math.sin(4*phase)+.031*Math.sin(8*phase)+lp
        return voice*breath*(.71+.28*Math.cos(phase))*(.58+.4*Math.cos(6.3*t))
      })
      ring(.24,461,.046,.501,1.36,.069);ring(.443,622,.043,.468,.7,.077)
      break
    }
    // A Codd bottle has three distinct sources. The pressure release, each
    // impact and the long effervescence start on their *own* physics events.
    case 'sodaPop':
      brush(0,.044,.71,1160,9280,.0006,6.9);tick(.003,1630,.61)
      ring(.002,462,.26,.109,.4,.001)
      ring(.004,209,.229,.146,.67,.0008)
      ring(.006,966,.13,.124,.38,.0036)
      brush(.012,.113,.35,376,3231,.007,4.68)
      break
    case 'sodaStrike':
      tick(0,2196,.76);brush(.001,.021,.23,1100,7960,.001,6.5)
      // A glass rim is not harmonic. The submerged shoulder loses its top
      // partials very quickly while the first bending modes ring out.
      for(const [hz,amp,d] of [[1169,.147,.32],[1654,.186,.45],[2673,.079,.215],
         [3100,.071,.153],[5132,.045,.106],[6444,.037,.057]])
        ring(.001,hz,amp,d,.995,.0007)
      break
    case 'sodaFizz':
      brush(0,2.96,.18,1850,10400,.055,2.54)
      brush(.067,2.58,.118,350,2670,.114,3.34)
      brush(.132,2.72,.132,4100,10100,.28,2.71)
      for(let i=0;i<234;i++){
        const t=.009+Math.random()**1.79*2.79
        const v=rand(.008,.043)*(1.-.29*t)
        ring(t,rand(740,5110),v,rand(.008,.061),rand(1.1,1.69),.00076)
        if(i%3===0)brush(t,.015,v*2.36,2760,10500,.00065)
      }
      break
    case 'lamunation':{
      // Four glass attacks, then the spray opens into a quiet major sixth.
      for(const [i,f] of [659.26,783.99,987.77,1174.66].entries()){
        const t=i*.045
        tick(t,1880+i*117,.69)
        ring(t+.006,f*1.98,.114,.53,1.003)
        ring(t+.021,f*3.12,.037,.27)
        ring(.32+t,f,.096,2.46,1,.012)
        ring(.32+t,f*2.005,.024,1.58)
      }
      brush(.012,.57,.42,410,4490,.045,2.96)
      brush(.055,2.13,.27,1680,9870,.106,3.94)
      for(let i=0;i<58;i++){
        const t=.035+Math.random()**1.6*1.36
        ring(t,rand(720,3380),rand(.016,.068),rand(.024,.11),rand(1.16,1.88))
      }
      break
    }
    case 'marble1':case 'marble2':case 'marble3':case 'marble4':{
      const f=[523.251,587.33,659.255,783.991][+key.at(-1)-1]
      tick(0,1821,.54)
      for(const [mul,amp,duration]of [[1,.178,1.47],[2.012,.064,.75],[3.731,.054,.44],[5.12,.021,.31]]){
        ring(.008,f*mul,amp,duration)
        ring(.069,f*mul,.19*amp,duration*.48)
      }
      brush(.09,1.14,.102,1190,7240,.075,3.7)
      for(let i=0;i<22;i++)ring(rand(.067,1.08),rand(430,1240),rand(.009,.033),rand(.037,.084),rand(1.25,2))
      break
    }
    case 'cicada':{
      // Descending calls, with a fine ribbed stridulation inside each pulse.
      let t=0
      for(let j=0;j<8;j++){
        const f=3030-j*41, duration=.162-.004*j
        let phase=0
        paint(t,duration,(s,u)=>{
          phase+=TAU/hz*(f+85*Math.sin(pi*u)-216*u+19*Math.sin(TAU*69*s))
          const env=Math.sin(pi*u)**1.25*(.64+.32*Math.cos(TAU*94*s))
          return (.79-.049*j)*env*(Math.sin(phase)+.15*Math.sin(2.027*phase))
        })
        t+=.21-.007*j
      }
      break
    }
    case 'cricket':{
      let phase=0
      paint(0,1.33,(s,u)=>{
        phase+=TAU/hz*(4195+19*Math.sin(TAU*5*s)+33*Math.sin(TAU*30*s))
        const trill=Math.max(0,Math.sin(TAU*(27*s+2*s*s)))
        const env=Math.min(1,s/.036)*Math.min(1,(1-u)*4.2)
        return Math.sin(phase)*env*(.065+.69*trill**1.55)*(.73+.26*Math.cos(TAU*2.1*s))
      })
      break
    }
    case 'windchime':
      for(const [f,g,l] of [[1867,.081,2.38],[1881,.036,2.03],[3813,.047,.91],[5631,.019,.38]]){
        ring(.001,f,g,l);ring(.271,f*.9968,g*.33,l*.8)
      }
      tick(0,1198,.21);break
    case 'ramune':
      tick(.002,1070,1)
      ring(.019,465,.1,.098,.62);ring(.052,2270,.087,.19,.95)
      brush(.042,1.28,.134,1400,6000,.085,3.3)
      for(let i=0;i<32;i++)ring(.05+rand(0,1.32),rand(355,1270),rand(.026,.069),rand(.031,.097),rand(1.4,2.16))
      break
    case 'tea':
      for(const dt of [0,.085,.335,.398]){
        const k=dt>.32?.54:1
        for(const [f,a,l] of [[1180,.075,.158],[2491,.071,.43],[3907,.022,.21]])ring(dt,f*rand(.98,1.018),a*k,l)
      }
      brush(.04,.39,.12,158,580,.038);break
    case 'teaSip':
      // Low throat resonance under two short, rising air pockets.
      brush(.004,.22,.117,510,3150,.037,2.7)
      for(const [dt,f] of [[.019,278],[.129,238]]){
        ring(dt,f,.077,.109,1.57,.005)
        ring(dt+.023,f*.49,.068,.121,.76,.005)
        brush(dt+.014,.11,.21,113,770,.01)
      }
      break
    case 'teaSet':
      brush(0,.072,.48,82,1352,.001)
      ring(.001,192,.12,.119,.83);ring(.002,476,.047,.059)
      ring(.004,1527,.038,.15);ring(.009,3052,.026,.207);break
    case 'teaPour':
      brush(0,1.04,.137,440,3850,.076,1.1)
      brush(.015,.96,.18,152,1100,.082,.85)
      for(let j=0;j<84;j++){
        const t=j/96+rand(0,.008)
        ring(.016+t,rand(226,748)*(1+.66*t),rand(.009,.034),rand(.034,.081),rand(1.1,1.7))
      }
      for(const t of [.865,.94,1.021])ring(t,rand(784,1080),.032,.064,1.5)
      break
    case 'stormglass':case 'stormShake':
      // The liquid runs up the glass, then rolls back in a softer wash.
      // A tiny air pocket rises after each impact, exciting the glass rim.
      for(const [t,k] of [[0,1],[.186,.64],[.373,.22]]){
        brush(t,.257,.2*k,118,1080,.026,2.8)
        brush(t+.023,.155,.096*k,660,3260,.018,3.3)
        ring(t+.026,1494,.036*k,.32,.992)
        ring(t+.031,3208,.02*k,.21,.996)
        for(let j=0;j<6;j++)ring(t+rand(.013,.125),rand(276,821),rand(.012,.034)*k,rand(.038,.092),rand(1.09,1.48))
      }
      break
    case 'drawer':
      tick(0,293,.53);brush(.02,.41,.49,122,604,.055,2.91)
      ring(.045,231,.041,.19,.83,.025);tick(.263,211,.25);break
    case 'drawerStop':
      brush(0,.13,.57,108,580,.002);ring(.005,132,.083,.146,.87);tick(.019,382,.56);break
    case 'quilt':
      brush(0,.85,.84,42,407,.103,3.3);rustle(0,.92);rustle(.248,.65);break
    case 'pillow':
      brush(.002,.24,.7,75,530,.009)
      ring(.006,154,.13,.17,.58,.007)
      brush(.022,.44,.23,630,1832,.018)
      brush(.059,.45,.37,70,650,.06);break
    case 'plush':brush(0,.36,.35,130,970,.055);brush(.119,.28,.29,500,1550,.042);break
    case 'ivy':
      // Several thin leaves turn and brush past one another, then settle.
      for(const [t,g] of [[0,.93],[.102,.72],[.24,.43],[.447,.25]]){
        brush(t,.174,.091*g,670,3460,.026,3.1)
        for(let j=0;j<6;j++){
          brush(t+rand(0,.068),rand(.029,.079),g*rand(.031,.068),1800,rand(4300,7700),.004)
        }
      }
      break
    case 'smoke':brush(0,.22,.104,2600,6400,.022);tick(0,1930,.46);break
    case 'sleeve':rustle(0,.89);rustle(.184,.47);tick(.36,409,.26);break
    case 'poster':rustle(0,.91);brush(.046,.46,.42,122,674,.18,1.7);tick(.33,401,.36);break
    case 'book':rustle(0,.43);tick(.017,392,.28);break
    case 'needle':
      tick(0,1211,.47);tick(.042,673,.34);brush(.014,.123,.39,187,1109)
      ring(.056,139,.081,.098,.53);break
    case 'crackle':
      brush(0,2.41,.0048,93,2400,.022,0)
      for(let n=0;n<47;n++){
        const dt=rand(.002,2.34)
        brush(dt,rand(.0015,.0076),rand(.009,.053),400,6400,.00018)
      }
      break
    case 'ac':ring(0,2250,.054,.151,1,.004);tick(.031,410,.25);break
    // Each trigger is a single physical event. Closing the inspection
    // cannot leave a pre-recorded string of future ratchet clicks behind.
    case 'gachapon':
      tick(0,625,.79);ring(.001,1250,.033,.035,.86)
      tick(.011,438,.34);ring(.003,215,.046,.048);break
    case 'capsuleChute':
      brush(0,.245,.39,62,830,.025,2.8)
      for(const t of [0,.086,.147,.187]){
        ring(t,236+270*t,.107,.072,.73);brush(t,.049,.39,145,1800,.002,6)
      }
      ring(.199,380,.053,.10,.87);break
    case 'capsuleDrop':
      brush(0,.045,.46,630,5270,.0004,9)
      ring(0,486,.155,.075,.84);ring(.001,1175,.122,.058,.93)
      ring(.002,2072,.051,.047,.89);ring(.002,192,.046,.060,.79);break
    case 'capsuleSettle':
      tick(0,1186,.51);brush(.008,.11,.135,375,1680,.006,4);break
    case 'capsule':
      brush(0,.051,.38,910,5090,.00052,7)
      ring(.002,415,.185,.092,1.93);ring(.003,826,.108,.062,1.19)
      tick(.025,1521,.69);ring(.038,2534,.036,.084,1.06);break
    case 'washiOpen':
      brush(0,.229,.137,480,3600,.042,4.6)
      for(let i=0;i<11;i++)brush(.011*i,.044,rand(.034,.068),2300,6620,.0024,6)
      brush(.069,.09,.16,140,1140,.003,6);break
    case 'keyboard':tick(0,746,.66);tick(.049,1320,.43);ring(.015,338,.045,.108);break
    case 'mouse':
      // The snap spring closes before the plastic key bottoms out. The
      // lighter, higher second transient is the microswitch opening again.
      brush(0,.019,.23,1140,7200,.00027,7)
      ring(.0005,1864,.084,.031,.94,.00028)
      ring(.002,3797,.033,.022,.98,.00032)
      ring(.005,684,.072,.05,.89,.00055)
      brush(.066,.016,.14,1680,6700,.0003,7)
      ring(.066,2315,.053,.029,1.04,.00025)
      ring(.068,943,.039,.037,.97,.0005)
      break
    case 'pencup':{
      // Two volleys of pencil shafts, with a short scrape against the
      // rim and a hollow wooden resonance as they settle in the cup.
      brush(.003,.209,.14,480,3650,.022,2.7)
      for(const [start,strength] of [[0,1],[.086,.76],[.214,.43]]){
        ring(start,314,.062*strength,.143,.93,.0014)
        for(let j=0;j<5;j++){
          const t=start+j*.013+rand(0,.009),f=rand(679,1542),a=strength*rand(.53,.95)
          brush(t,.033,a*.19,440,4780,.00041,6.)
          ring(t,f,.09*a,.054,.95,.00051)
          ring(t+.001,f*2.41,.026*a,.043,.91,.00073)
        }
      }
      break
    }
    case 'speakerLeft':case 'speakerRight':{
      // One knuckle tap excites the baffle, then the air inside the cabinet.
      const f=key==='speakerLeft'?109:116
      brush(0,.071,.58,112,1670,.00073,6.8)
      ring(.0007,f*4.21,.061,.073,.93,.00071)
      ring(.0012,f*1.73,.113,.137,.96,.0014)
      ring(.003,f,.136,.232,.92,.0022)
      ring(.009,f*.69,.051,.265,.99,.004)
      break
    }
    // Switch downstroke, bottom-out in the plate, and a separate return click.
    // Long keys excite the stabiliser and a lower-frequency cavity mode.
    case 'keyPress':
      tick(0,1155,.47);brush(.008,.033,.16,700,4800,.001)
      ring(.013,508,.082,.068,.87);ring(.015,232,.045,.082,.94);break
    case 'keyWide':
      tick(0,642,.57);tick(.005,874,.27)
      brush(.011,.048,.18,330,2500,.001)
      ring(.015,272,.102,.095,.88);ring(.017,147,.067,.111,.96);break
    case 'keyReturn':tick(0,1340,.37);ring(.006,758,.042,.048,1.08);break
    case 'keyReturnWide':tick(0,667,.35);tick(.006,983,.22);ring(.009,304,.046,.062);break
    case 'button':tick(0,1080,.51);tick(.031,790,.38);break
    case 'scope':tick(0,773,.51);brush(.016,.29,.127,340,2190,.031);tick(.195,1182,.44);break
    case 'lamp':case 'washi':case 'crt':case 'fan':
      tick(0,key==='lamp'?636:460,.85);tick(.047,1095,.46)
      ring(.043,271,.039,.115,.82)
      if(key==='crt')brush(.074,.58,.13,610,5200,.059)
      break
    case 'windup':
      brush(.008,.38,.11,1024,3500,.02)
      for(let j=0;j<8;j++){
        const t=.05*j+.012*Math.sin(j*.74)
        tick(t,rand(1190,1660),.38);ring(t+.006,766,.036,.052,.51)
      }
      tick(.407,508,.67);ring(.417,204,.027,.098,.69);break
    case 'orgelChange':
      brush(.011,.159,.27,390,1450,.005)
      tick(0,1222,.47);tick(.079,481,.78);tick(.104,1042,.38)
      ring(.083,318,.067,.109,.65);break
    case 'glass':tick(0,1397,.29);break
    case 'railEnd':
      brush(0,.102,.37,108,855,.003)
      tick(.006,314,.33);ring(.003,206,.064,.141,.72);break
    case 'firework':
      brush(0,.32,1.22,41,285,.023,3.79);ring(.024,110,.145,.57,.47,.018)
      brush(.128,1.54,.89,23,161,.16,4.5)
      for(let i=0;i<8;i++)brush(rand(.19,.81),rand(.083,.37),.162,152,657,.015)
      break
    default:return null
  }
  const b=ac.createBuffer(1,end,hz)
  b.copyToChannel(samples.subarray(0,end),0)
  return b
}


// The engine sleeps until a user gesture unlocks the existing player.
// Dedicated gain nodes keep already ringing sounds responsive to mute.
function engine(room){
  const player=room.player,bus=player.effects,ac=bus.inside.context
  bus.spatial.monitor(room.hifiAPI?.headphones)
  const bank=new Map(),playing=new Set(),nodes=[],loops=[]
  const wire=(node,into)=>{nodes.push(node);if(into)node.connect(into);return node}
  const volume=(into,v=0)=>{const g=wire(ac.createGain(),into);g.gain.value=v;return g}
  const inside=volume(bus.inside,1),outside=volume(bus.outside,1)
  // Keep the outdoor filter and the exact closure of rain/insects. The
  // glass also conducts a little vibration from the chime into the room.
  const pane=wire(ac.createBiquadFilter(),bus.spatial.windowField)
  pane.type='lowpass';pane.frequency.value=1420;pane.Q.value=-2
  const throughGlass=volume(pane,.31*Math.exp(-7*(room.windField?.open??1)))
  const chime=volume(outside,1)
  chime.connect(throughGlass)
  bank.set('windchime',synth(ac,'windchime'))
  const summer=volume(outside),dusk=volume(summer),night=volume(summer),bed=volume(bus.rawAmbience),vinyl=volume(inside)
  const targets=new WeakMap()
  function set(p,value,rate=.044){
    const before=targets.get(p)
    if(before===value||value!==0&&value!==1&&Math.abs(value-before)<.0001)return
    targets.set(p,value);p.setTargetAtTime(value,ac.currentTime,rate)
  }
  function hit(name,level=1,pan=0,bus=inside,delay=0,rate=rand(.944,1.055)){
    if(ac.state==='closed'||playing.size>=32)return false
    if(!bank.has(name))bank.set(name,synth(ac,name))
    const b=bank.get(name)
    if(!b)return false
    const node=ac.createBufferSource(),g=ac.createGain(),loc=ac.createStereoPanner()
    node.buffer=b;node.playbackRate.value=rate
    loc.pan.value=Math.max(-1,Math.min(1,pan));g.gain.value=level
    node.connect(g).connect(loc).connect(bus)
    node.onended=()=>{node.disconnect();g.disconnect();loc.disconnect();playing.delete(node)}
    node.start(ac.currentTime+delay+.003)
    playing.add(node)
    return true
  }
  let noise
  function layer(pan,lo,hi,flutter,destination=inside){
    // These loops are only attached while a mechanism is moving.
    let src,stopAt=0
    const g=volume(destination),point=wire(ac.createStereoPanner(),g)
    const top=wire(ac.createBiquadFilter(),point),cut=wire(ac.createBiquadFilter(),top)
    point.pan.value=pan
    top.type='lowpass';top.frequency.value=hi;top.Q.value=-1
    cut.type='highpass';cut.frequency.value=lo;cut.Q.value=-2
    function move(level,speed=1,colour=1){
      if(level&&!src){
        if(!noise){
          noise=ac.createBuffer(1,hz*3,hz)
          const pcm=noise.getChannelData(0)
          for(let i=0;i<pcm.length;i++)pcm[i]=Math.random()*2-1
        }
        src=ac.createBufferSource();src.loop=true;src.buffer=noise
        src.connect(cut);src.start(0,Math.random()*2)
      }
      if(!src)return
      if(level>0){
        stopAt=0
        set(src.playbackRate,speed,.037);set(top.frequency,hi*colour,.04)
      }else{
        if(!stopAt)stopAt=ac.currentTime+flutter*8
        if(ac.currentTime>stopAt){src.stop();src.disconnect();src=null;return}
      }
      set(g.gain,level,flutter)
    }
    loops.push(()=>{src?.stop();src?.disconnect()})
    return {move,g}
  }
  const rails=[-.48,-.24,.24,.48,-.42,.32].map((x,i)=>i<4?layer(x,147,1140,.029):layer(x,87,727,.044))
  const fan=layer(.28,47,379,.27,bus.rawAmbience),acWind=layer(.28,85,1070,.23,bus.rawAmbience)
  const railPan=wire(ac.createStereoPanner(),outside)
  const wheels=layer(0,46,417,.17,railPan)
  // The outdoor calls have different periods and shifted stereo positions.
  // Loop silence between phrases on the audio clock, so opening the gallery
  // (which parks the WebGL loop) cannot truncate the insect ambience.
  function calls(name,output,duration,starts,peak,offset,pan){
    const phrase=synth(ac,name).getChannelData(0)
    const source=ac.createBufferSource(),field=ac.createBuffer(2,Math.round(hz*duration),hz)
    for(const [index,start] of starts.entries()){
      const step=rand(.93,1.055),side=index%2?-pan:pan
      for(let ch=0;ch<2;ch++){
        const samples=field.getChannelData(ch),level=peak*Math.sqrt(.5+(ch?side:-side)*.5)
        for(let j=0;j*step<phrase.length-1;j++){
          const k=Math.floor(j*step)
          samples[Math.floor(hz*start)+j]+=level*(phrase[k]+(phrase[k+1]-phrase[k])*(j*step-k))
        }
      }
    }
    source.buffer=field;source.loop=true;source.connect(output);source.start(0,offset)
    loops.push(()=>{source.stop();source.disconnect()})
  }
  calls('cicada',dusk,9.07,[.16,3.07,6.53],.024,0,.45)
  calls('cricket',night,7.83,[.1,2.51,4.27,5.99],.028,1.51,.64)
  calls('cricket',bed,5.73,[.1,3.28],1,.32,.22)
  calls('crackle',vinyl,7.87,[0,2.55,5.22],.78,0,.24)

  const touches=Object.create(null),count=Object.create(null)
  const pan={ramune:-.44,tea:.25,teaSip:.04,teaSet:.29,teaPour:.23,stormglass:-.29,ac:.32,lamp:-.30,windchime:.25,poster:-.31,
    windup:.33,sleeve:.35,needle:.43,gachapon:-.32,fan:.32,
    mouse:.15,pencup:.32,speakerLeft:-.43,speakerRight:.43}
  function play(name,level=1,where,delay=0){
    const now=ac.currentTime
    // The keyboard already debounces by physical switch. Do not eat chords.
    if(name!=='windchime'&&!/^key(Press|Wide|Return)/.test(name)&&now-touches[name]<(name==='firework'?.145:.032))return false
    touches[name]=now
    const remote=name==='firework'||name==='fireCrackle'||name==='bogie'||name==='crossing'||name==='thunder'||name==='dawn'
    const path=name==='windchime'?chime:remote?outside:inside
    const rate=name.startsWith('marble')?1:name==='calendarFlip'?rand(.992,1.008):rand(.944,1.055)
    if(!hit(name,level,where??pan[name]??rand(-.14,.14),path,name==='firework'?rand(.41,.77):delay,rate))return false
    count[name]=(count[name]||0)+1
    return true
  }
  let trainLevel=0,trainX=null,passes=0,crossed=false,railBeat=-1,trainCentre=null
  function coast(x,ambient){
    // Drive the sound envelope from the very same carriage coordinate as
    // the fragment shader. Camera turns never reset or restart the train.
    const onTrack=Number.isFinite(x)&&x>=0&&x<=1
    if(onTrack&&trainX===null){passes++;crossed=false;railBeat=-1}
    trainX=onTrack?x:null
    trainLevel=onTrack&&ambient?Math.sin(pi*x)**3:0
    const position=onTrack?(x-.5)*.78:0
    set(railPan.pan,position,.095)
    wheels.move(trainLevel*.143,1.05-position*.06,.83+trainLevel*.37)
    if(trainLevel<.005)return
    const beat=Math.floor((x-.5)/.0165)
    if(beat!==railBeat){
      railBeat=beat
      play('bogie',trainLevel*.236,position)
    }
    if(!crossed&&x>=.5){
      trainCentre=x;crossed=true
      if(passes%3===1)play('crossing',.149,position)
    }
  }
  function update(data,yaw){
    const {ambient,rest,amount,rain,opening,air,fanOn,speed,record}=data
    const now=ac.currentTime
    bus.spatial.orient(yaw,room.meta)
    coast(room.sceneryAPI?.trainX,ambient)
    set(throughGlass.gain,.31*Math.exp(-7*opening),.036)
    set(summer.gain,ambient?(rain?.42:1):0,.23)
    set(dusk.gain,Math.cos(amount*pi*.5),.16)
    set(night.gain,Math.sin(amount*pi*.5),.16)
    set(bed.gain,rest?.019*(1-opening*.52):0,.16)
    set(vinyl.gain,record?1:0,.048)
    const gust=Math.sin(now*1.3)
    acWind.move(air?.068+.005*gust:0,.93,.92+.084*gust)
    fan.move(fanOn?.125+.014*Math.sin(11.1*now):0,.84,.78+.115*Math.sin(14.4*now))
    for(let i=0;i<rails.length;i++){
      const v=clamp(speed[i]/.91)
      const contact=.9+.1*Math.sin(now*(32+82*v))
      rails[i].move(v>.0002?Math.sqrt(v)*contact*(i>=4?.27:.215):0,.57+.73*v,.54+.79*v)
    }
  }
  function snapshot(){
    return {context:ac.state,master:bus.master.gain.value,mix:bus.metering(),cutoff:bus.filter.frequency.value,
      transmission:bus.transmission.gain.value,voices:playing.size,spatial:bus.spatial.status(),
      train:{x:trainX,level:trainLevel,centre:trainCentre,passes,gain:wheels.g.gain.value},
      chimePaneGain:throughGlass.gain.value,chimePaneHz:pane.frequency.value,
      dusk:dusk.gain.value,night:night.gain.value,bed:bed.gain.value,summer:summer.gain.value,
      railGain:rails.map(x=>x.g.gain.value),crackle:vinyl.gain.value,acWind:acWind.g.gain.value,
      counts:{...count}}
  }
  function dispose(){
    for(const node of playing)node.stop()
    for(const stop of loops)stop()
    for(const node of nodes)node.disconnect()
    bank.clear()
  }
  return {play,update,snapshot,dispose}
}

export function install(room){
  const {player}=room,listen=new AbortController()
  const data={opening:1,ambient:true,rest:false,speed:[0,0,0],air:false,fanOn:false,
    rain:false,record:false,amount:0}
  const railIds=['outerLeft','innerLeft','innerRight','outerRight','leftDoor','rightDoor']
  const positions=[],moving=[false,false,false],mechanisms={}
  let graph,dead=false,deck,poster,posterItem,unrolling=false,needleAt=0,armDown=false,lastId
  let lastLamp,lastCRT,lastAudioTime=0
  const sky={strikes:0,rumbles:0,next:null,flashAt:null,rumbleAt:null,delay:null,lastRumble:null}
  const reduced=matchMedia('(prefers-reduced-motion:reduce)')
  let flash=0,queuedDawn=null
  function weather(now){
    if(!data.rain)sky.next=null
    else if(sky.next===null)sky.next=now+rand(28,55)
    else if(now>=sky.next){
      sky.strikes++;sky.flashAt=now
      sky.delay=rand(1.5,2.5);sky.rumbleAt=now+sky.delay
      sky.next=now+rand(28,55)
      if(data.ambient)play('thunder',.625,rand(-.24,.24),sky.delay)
    }
    if(sky.rumbleAt!==null&&now>=sky.rumbleAt){
      sky.lastRumble=sky.rumbleAt;sky.rumbleAt=null;sky.rumbles++
    }
    const age=sky.flashAt===null?2:now-sky.flashAt
    // A single muted pulse under the clouds, never a full-screen flash.
    flash=!data.rain||reduced.matches||age>=1?0:clamp(Math.sin(pi*age)**2*Math.exp(-2.4*age)*2.65)
  }
  const drawers=new Map()
  function boot(){
    if(dead)return
    if(player.effects&&!graph){
      graph=engine(room)
      if(queuedDawn){graph.play('dawn',...queuedDawn);queuedDawn=null}
    }
    return graph
  }
  function activate(e){
    if(dead||!e.isTrusted||e.repeat||player.effects?.inside.context.state==='running')return
    if(e.type==='pointerdown'&&e.pointerType!=='mouse')return
    if(navigator.userActivation&&!navigator.userActivation.hasBeenActive)return
    player.unlock().catch(()=>{})
    boot()
  }
  function play(name,level=1,pan,delay){
    if(dead||!Number.isFinite(level))return false
    if(name==='dawn'&&!player.effects&&!navigator.userActivation?.hasBeenActive){
      queuedDawn=[level,pan,delay];return true
    }
    if(!player.effects&&navigator.userActivation?.hasBeenActive)player.unlock().catch(()=>{})
    return boot()?.play(name,Math.max(0,Math.min(1.35,level)),pan,delay)||false
  }
  function observeRail(dt){
    const parts=room.partAPI
    if(!parts)return
    data.opening=clamp(parts.getOpen('window'))
    player.setOpening(data.opening)
    for(let i=0;i<railIds.length;i++){
      const key=railIds[i],x=parts.getOpen(key)
      const v=Math.abs(x-(positions[i]??x))*Math.abs(parts.getPart(key).userData.part.travel[0])/Math.max(.004,dt)
      positions[i]=x
      data.speed[i]=v
      if(v>.014&&!moving[i])moving[i]=true
      if(v<.004&&moving[i]){
        if(x<.002||x>.998)play('railEnd',i>=4?1:.76,[-.44,-.23,.23,.44,-.42,.32][i])
        moving[i]=false
      }
    }
    for(const key of ['fan','ac']){
      const now=parts.isRunning(key)
      if(now!==mechanisms[key]){
        if(now||key==='fan'&&mechanisms[key])play(key)
        else if(mechanisms[key]&&key==='ac')play('ac',.55)
        mechanisms[key]=now
      }
    }
    data.air=!!mechanisms.ac;data.fanOn=!!mechanisms.fan
  }
  function observeDesk(now){
    const lp=room.vinylAPI?.getState()
    if(lp){
      if(deck!==lp.phase&&['return','show','extract'].includes(lp.phase))play('sleeve')
      deck=lp.phase
      const spinning=lp.phase==='start'||lp.phase==='idle'&&!player.state.paused
      if(spinning){
        if(!needleAt)needleAt=now+(lp.phase==='start'?.815:.887)
        if(!armDown&&now>=needleAt){
          play('needle');armDown=true
        }
      }else{
        if(armDown)play('needle',.44)
        needleAt=0;armDown=false
      }
      data.record=armDown&&!player.state.paused
    }
    const p=room.postersAPI?.state
    if(p?.container){
      if(p.container!==poster||p.work!==posterItem){unrolling=false;posterItem=p.work}
      if(p.progress>.46&&!p.returning&&!unrolling){play('poster');unrolling=true}
      if(p.returning&&unrolling){play('poster',.72);unrolling=false}
    }
    poster=p?.container
    const id=room.inspectAPI?.activeId
    if(id!==lastId){
      if(id?.startsWith('case3d:'))play('book')
      else if(id?.startsWith('lp'))play('sleeve')
      else if(id?.startsWith('charm'))play('glass')
      lastId=id
    }
    const rack=room.drawerAPI
    if(rack)for(const pair of drawers.values()){
      // Read the mounting group's displacement, avoiding per-frame
      // allocation of getState() snapshots and item lists.
      if(!pair.mount)pair.mount=rack.getMountGroup(pair.id)
      if(!pair.mount)continue
      const row=pair.mount.parent
      if(!row)continue
      const pos=row.position,location=pos.x+pos.y+pos.z
      if(pair.location!=null&&Math.abs(pair.location-location)>1e-6){
        if(!pair.moving)play('drawer',.97,pair.pan)
        pair.moving=true
      }else if(pair.moving){
        const status=rack.getState(pair.id)
        if(!status?.moving){
          if(!status?.open)play('drawerStop',.92,pair.pan)
          pair.moving=false
        }
      }
      pair.location=location
    }
  }
  function init(){
    for(const key of ['pointerdown','pointerup','touchend','keydown']){
      window.addEventListener(key,activate,{capture:true,passive:true,signal:listen.signal})
    }
    for(const {id} of room.meta.drawers)drawers.set(id,{id,pan:id.startsWith('archive')?-.57:.41})
    boot()
    room.sfxAPI={
      play,setRest(on){data.rest=!!on},setAmbient(on){data.ambient=!!on},
      get thunderFlash(){return flash},
      get state(){return {...data,speed:[...data.speed],thunderFlash:flash,weather:{...sky},...graph?.snapshot()}}
    }
  }
  function update(dt,{lights,yaw}){
    if(dead)return
    data.rain=player.state.rain
    data.amount=clamp(lights.night)
    const lamp=lights.lamp>.5,crt=lights.crt>.5
    if(lastLamp!=null&&lastLamp!==lamp)play('lamp')
    if(lastCRT!=null&&lastCRT!==crt)play('crt',.73)
    lastLamp=lamp;lastCRT=crt
    observeRail(dt)
    if(!boot())return
    const now=player.effects.inside.context.currentTime
    if(now-lastAudioTime>.35)needleAt=0
    lastAudioTime=now
    observeDesk(now)
    weather(now)
    graph.update(data,yaw)
  }
  function dispose(){
    dead=true;listen.abort()
    graph?.dispose()
    player.setOpening(1)
    delete room.sfxAPI
  }
  room.registerAddon('sfx',{init,update,dispose})
}


