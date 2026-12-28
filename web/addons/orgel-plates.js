// Draw the engraved slides in their own coordinate space. Texture alpha
// describes the cut edge, separate from the silver density in RGB.
function plate(size){
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=size
  const g=sheet.getContext('2d')
  g.scale(size/1024,size/1024)
  g.lineJoin=g.lineCap='round'
  return g
}

// Paths correspond to the full, uncropped 4:5 basket artwork. The second
// silhouettes pick out the wisps of hair floating behind the dress.
const tracing=`
M523 26Q521 7 538 -1Q549 -5 548 17Q545 3 539 4Q526 10 524 24
C548 26 593 79 575 143L521 253
C496 389 454 426 432 436Q411 474 380 500L374 548Q371 570 359 593Q382 634 354 653Q376 670 374 691
Q352 715 328 708Q325 693 302 695L287 707Q262 709 271 680L250 693Q224 733 192 735L166 800L105 800L142 713L128 707L48 800L-1 800L-1 766Q64 704 84 663
Q78 652 98 606L80 617L99 590Q68 608 77 583L96 553Q102 530 78 543
Q60 547 52 522Q50 503 73 499Q41 483 66 457Q53 444 42 461Q19 411 49 398
Q15 386 39 364Q48 344 69 348L77 365Q94 359 108 365Q139 371 165 403
Q202 373 236 339L251 313L275 265Q246 264 211 282Q188 296 196 330Q184 298 210 276Q267 243 325 191Q378 155 398 82
C422 24 494 7 523 26Z
M378 105Q389 92 412 65Q438 16 408 63C441 13 515 15 511 22Q453 15 422 58Q379 96 350 135Q382 113 373 152Z
M385 117C348 139 266 170 201 239Q277 166 355 129L390 112Z
M365 161Q306 193 183 238Q77 262 66 318Q59 270 193 233Q290 205 365 161Z
M325 189Q224 229 161 269Q109 325 109 365L117 368Q145 299 256 264L281 246Q220 265 219 273Q274 231 325 189Z
M234 305Q174 320 140 379L147 383Q162 342 234 305Z
M385 179Q318 232 247 271Q195 309 197 359Q199 311 258 270Q328 233 385 179Z
M262 294Q205 347 203 385Q197 358 235 306Z
M549 201Q505 330 486 393Q469 441 393 495Q475 428 484 392Q504 318 549 201Z
`
const gaps=`
M168 404Q199 358 247 317Q195 357 202 394Z
M207 390L260 320L272 331L247 357Z
M221 397L257 376L252 387Z
M461 422Q495 351 513 289Q492 385 461 422Z
M180 316L233 292L244 309Q210 349 178 375Z
M387 483L386 461L419 448Z
`

export async function shadowSlide(){
  const image=new Image()
  image.decoding='async'
  image.src=new URL('../art/puzzle/basket.webp',import.meta.url)
  await image.decode()
  const g=plate(1280)
  // Centre the figure between the basket and the sunlit cowlick.
  g.translate(512,512);g.rotate(-.478);g.scale(1.075,1.075);g.translate(-305,-386)
  const cut=new Path2D(tracing)
  g.save();g.clip(cut)
  g.drawImage(image,0,0,640,800)
  g.restore()
  g.globalCompositeOperation='destination-out'
  g.fill(new Path2D(gaps))
  g.globalCompositeOperation='source-atop'
  g.strokeStyle='#fff6d97a';g.lineWidth=1.56;g.stroke(cut)
  return g.canvas
}

// Five-bud relief with the notch at the end of each petal, fine filaments
// and two tones of gilt. Hand-placed boughs are tapered to each node.
export function blossomSlide(){
  const g=plate(1024)
  const stem=(d)=>new Path2D(d)
  const limb=(d,w,ink='#683947')=>{
    const p=stem(d)
    g.strokeStyle='#ffe7b7';g.lineWidth=w+2.3;g.stroke(p)
    g.strokeStyle=ink;g.lineWidth=w;g.stroke(p)
    if(w>6){g.strokeStyle='#ce9878';g.lineWidth=1.6;g.stroke(p)}
  }
  limb('M176 851 Q214 757 255 739 L352 714 Q402 708 466 603 L553 528',22)
  limb('M480 590 L554 527 L630 499 L670 412 L737 374 L861 282',13)
  limb('M630 498 L762 466 L846 390 L941 384',7)
  limb('M712 383 Q752 324 752 258 Q786 205 868 179',6)
  limb('M850 292 Q914 272 949 203 M907 267 L926 284',3)
  limb('M318 724 L334 629 L416 496 L428 411 Q440 358 393 280',12)
  limb('M416 495 L505 430 L538 315 L613 238 L631 164',8)
  limb('M538 308 L499 207 L529 125 M496 217 L436 171',4)
  limb('M479 453 L532 431 L644 307 M608 350 L705 313',5)
  limb('M338 618 L252 580 L204 473 L107 428 M250 572 L262 504 L332 389 L322 302',7)
  limb('M261 505 L195 459 L139 340 M318 410 L361 344 M320 330 L290 248',3)
  limb('M359 706 L478 713 L544 665 L653 657 L760 577 L884 587',8)
  limb('M648 654 L720 694 L805 692 M740 585 L846 538 M460 589 L530 564 L602 579',4)
  limb('M235 741 Q238 652 156 575 L137 509 M184 612 L89 576',4)
  const petal=stem('M0 1 C-15 -4 -35 -34 -14 -55 Q-6 -61 0 -49 Q11 -69 22 -44 C31 -23 14 -6 0 1Z')
  const bud=(x,y,size,a)=>{
    g.save();g.translate(x,y);g.scale(size,size);g.rotate(a)
    g.strokeStyle='#ffe7b7';g.lineWidth=2
    g.fillStyle='#dc8482';g.fill(petal);g.stroke(petal)
    g.fillStyle='#8d5b55';g.fill(stem('M1 4 Q-16 1 -24 -23L0 -7 L23 -23 Q16 1 1 4Z'));g.restore()
  }
  const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}
  function sakura(x,y,s,rot,tilt){
    g.save();g.translate(x,y);g.rotate(rot);g.scale(s,s*tilt)
    const dye=g.createRadialGradient(0,0,0,0,0,56)
    dye.addColorStop(0,'#92354e');dye.addColorStop(.58,'#ffb3b4');dye.addColorStop(1,'#fff7e8')
    for(let j=0;j<5;j++){
      g.rotate(2*Math.PI/5);g.fillStyle=dye;g.strokeStyle='#fff6dd';g.lineWidth=2.2
      g.fill(petal);g.stroke(petal)
      g.strokeStyle='#b5536b8c';g.lineWidth=1.2
      g.stroke(stem('M0 -6L0 -43 M-2 -9 Q-11 -23 -11 -36 M3 -12 Q12 -22 13 -31'))
    }
    dot(0,0,10,'#d15161')
    g.strokeStyle='#fff2bf';g.lineWidth=1
    for(let j=0;j<15;j++){
      g.rotate(2*Math.PI/15);g.beginPath();g.moveTo(0,0)
      const r=11+6*Math.sin(j*5.84)**2
      g.lineTo(1,-r);g.stroke();dot(1,-r,2.1,'#ffefd4')
    }
    g.restore()
  }
  const flowers=[[225,596,.82],[203,456,1.07],[129,405,.67],[132,350,.81],[319,403,.72],
    [333,325,1.24],[281,274,.86],[411,314,.69],[517,203,.7],[443,168,.58],[520,280,1.33],
    [597,232,1.03],[528,412,.88],[652,322,.82],[707,360,1.2],[762,309,.76],[754,239,.93],
    [815,197,.56],[877,282,.82],[846,391,1.21],[777,448,.72],[886,571,.64],[733,582,1.12],
    [790,629,.65],[691,676,.71],[564,649,.93],[369,604,.81],[391,509,1.28],[326,548,.62],
    [619,486,1.28],[670,514,.71],[521,563,.82],[419,747,.65],[164,584,.76],[104,548,.56]]
  flowers.forEach(([x,y,s],i)=>sakura(x,y,s,i*2.69,.76+.24*Math.sin(i*4.7)**2))
  ;[[87,575,-1.6],[133,493,-.19],[535,123,.27],[630,156,.17],[884,167,1.16],[931,281,2.1],[948,193,.6],[914,392,1.4],[819,686,1.27],[867,525,.71],[380,273,-.62],[606,583,1.94]].forEach(([x,y,a])=>bud(x,y,.58,a))
  return g.canvas
}

// A pierced paper register. The musical notes use paths so that no external
// font, fallback glyph or typesetting service is needed.
export function registerSlide(notes){
  const g=plate(1024)
  g.translate(512,512);g.fillStyle=g.strokeStyle='#fff3ce'
  const circle=(r,w,a=1,end=2*Math.PI)=>{
    g.globalAlpha=a;g.lineWidth=w;g.beginPath();g.arc(0,0,r,0,end);g.stroke()
  }
  const line=(y,d,w)=>{g.lineWidth=w;g.beginPath();g.moveTo(0,y);g.lineTo(0,y+d);g.stroke()}
  const spark=new Path2D('M0 -17 Q1 -1 11 0 Q1 1 0 17 Q-1 1 -11 0 Q-1 -1 0 -17Z')
  if(notes){
    for(let i=0;i<3;i++)circle(418+i*15,1.85,.53)
    g.globalAlpha=1
    for(let i=0;i<13;i++){
      g.rotate(Math.PI*2/13)
      g.save();g.translate(-2,-442);g.rotate(.12)
      g.fill(new Path2D('M-3 -11 L2 -11 L2 27 C4 39 -21 43 -21 32 C-21 26 -11 22 -3 24Z'))
      if(i%3)g.fill(new Path2D('M0 -11 Q0 -16 6 -13 Q24 -5 14 9 Q15 -3 0 -3Z'))
      else g.fill(new Path2D('M0 -11 L32 -21 L32 18 C32 28 11 34 10 27 C9 19 21 15 27 16 L27 -12 L0 -5 Z'))
      g.restore()
    }
  }else{
    circle(384,2.2,.75);circle(432,2.7,.85);circle(465,1.6,.52,3.8)
    for(let j=0;j<96;j++){
      g.rotate(Math.PI/48);g.globalAlpha=.73
      line(-432,j%4?8:21,j%4?2.8:4)
      if(j%12===0){g.save();g.translate(0,-460);g.fill(spark);g.restore()}
      g.lineWidth=3
      g.stroke(new Path2D('M-11 -383 L-8 -402 L8 -402 L11 -383'))
    }
    g.setLineDash([2,8]);circle(321,2.3,.51)
  }
  return g.canvas
}
