// These three in-memory prints keep the example set usable offline. A texture
// path in drawers.json replaces the print without touching this renderer.
export function printSample(T,type){
  const paper=document.createElement('canvas')
  const w=768,h=type==='disc'?768:type==='note'?525:351
  paper.width=w*2;paper.height=h*2
  const c=paper.getContext('2d')
  c.scale(2,2)
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function text(value,x,y,font,color,align='left'){
    c.font=font;c.fillStyle=color;c.textAlign=align;c.fillText(value,x,y)
  }
  function ring(x,y,r,color,line=3){
    c.strokeStyle=color;c.lineWidth=line;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
  }
  const ink='#303444',red='#ab4634',blue='#356980',serif='Georgia, "Yu Mincho", "Songti SC", serif'
  if(type==='disc'){
    const sheen=c.createConicGradient(-.35,384,384)
    const highlights=['#a69ec1','#b4eff6','#ecf5dc','#f3babb','#939bb8','#d9e9ee','#b4dcd6','#a69ec1']
    highlights.forEach((t,i)=>sheen.addColorStop(i/7,t))
    rect(0,0,w,h,sheen)
    for(let i=55;i<384;i+=4)ring(384,384,i,'#4f60812a',1)
    c.fillStyle='#22516d';c.beginPath();c.arc(384,384,298,0,2*Math.PI);c.fill()
    for(let i=0;i<7;i++){
      c.strokeStyle='#9bc8d7';c.lineWidth=2;c.beginPath()
      for(let j=153;j<616;j++)c.lineTo(j,456+11*i+11*Math.sin(j*.02+.24*i))
      c.stroke()
    }
    ring(384,384,282,'#ffe3a9',4);ring(384,384,89,'#e9c486',5)
    text('海 風',384,253,'bold 95px '+serif,'#fff6d1','center')
    text('SUMMER    /    03',384,592,'bold 32px Georgia','#f4e6ca','center')
  }else if(type==='card'){
    rect(0,0,w,h,'#f7dab1')
    for(let y=0;y<h;y+=54)for(let x=0;x<w;x+=103)ring(x+(y%108?51:0),y,19,'#b668451d',3)
    rect(14,14,w-28,10,red);rect(14,h-24,w-28,10,red)
    rect(605,0,7,h,'#f4cca5')
    for(let y=23;y<h-23;y+=20)rect(607,y,3,9,'#734535')
    text('夏影電鉄    ／    普通乗車券',36,74,'bold 32px '+serif,red)
    text('夏影    ➜   海岸通',32,169,'bold 67px '+serif,ink)
    text('03. 8. 23',41,255,'bold 54px monospace',ink)
    text('18 : 26',405,253,'bold 42px monospace',red)
    text('発行当日限り有効',40,306,'25px '+serif,ink)
    text('¥ 230',679,94,'bold 33px Georgia',ink,'center');ring(680,184,47,red,5)
    text('済',680,202,'bold 54px '+serif,red,'center');text('0168',678,287,'bold 34px monospace',ink,'center')
  }else{
    rect(0,0,w,h,'#fff2ce')
    for(let x=-18;x<w;x+=38){
      c.save();c.translate(x,0);c.transform(1,0,-.75,1,0,0)
      rect(0,0,21,12,x%76===-18?red:blue);rect(.75*(h-12),h-12,21,12,x%76===-18?blue:red);c.restore()
    }
    text('Dear Summer,',47,107,'italic bold 58px Georgia',blue)
    text('8 / 23     ·     N A T S U K A G E',51,157,'bold 20px Georgia',red)
    for(let y=252;y<445;y+=56)rect(49,y,w-97,2,'#b2b5a8')
    text('海風と風鈴。',57,239,'40px '+serif,ink)
    text('夕暮れの駅で、また会おう。',57,297,'34px '+serif,ink)
    text('—  Natsu',468,409,'italic 50px Georgia',blue)
    rect(548,49,151,110,'#78b0cb');rect(548,117,151,42,'#276484')
    c.fillStyle='#ffde8e';c.beginPath();c.arc(655,91,19,0,Math.PI*2);c.fill()
    for(let i=0;i<4;i++)rect(554+12*i,126+7*i,119-19*i,2,'#f8e4ab')
    ring(549,136,53,'#9c493acc',4);ring(549,136,43,'#9c493acc',2)
    text('23',549,151,'bold 40px Georgia',red,'center')
  }
  const tex=new T.CanvasTexture(paper)
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}

// Print the note on the article itself. The centre hole and outer lip of
// the CD are real geometry; the two lines of liner notes avoid that area.
function verso(T,item,aspect){
  const paper=document.createElement('canvas'),w=1200,h=w/aspect
  const scale=1792/Math.max(w,h)
  paper.width=Math.round(w*scale);paper.height=Math.round(h*scale)
  const g=paper.getContext('2d')
  g.scale(scale,scale)
  let seed=8137
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const hand='"KaiTi","STKaiti","Kaiti SC","FangSong",serif',book='Georgia,"Songti SC",SimSun,serif'
  const ink='#163145',vermilion='#983226'
  const rect=(x,y,W,H,c)=>{g.fillStyle=c;g.fillRect(x,y,W,H)}
  function path(draw,c,fill=false,width=2){
    g.beginPath();draw()
    if(fill){g.fillStyle=c;g.fill()}
    else{g.strokeStyle=c;g.lineWidth=width;g.stroke()}
  }
  const line=(x,y,X,Y,c,n=2)=>path(()=>{g.moveTo(x,y);g.lineTo(X,Y)},c,false,n)
  const ring=(x,y,r,c,n=2)=>path(()=>g.arc(x,y,r,0,Math.PI*2),c,false,n)
  const frame=(x,y,W,H,c,n)=>path(()=>g.rect(x,y,W,H),c,false,n)
  function type(t,x,y,s,c,font=book,a='left',width=w){
    g.font=s+'px '+font;g.fillStyle=c;g.textAlign=a;g.fillText(t,x,y,width)
  }
  function stamp(x,y,r,words,when,c=vermilion){
    g.save();g.translate(x,y);g.rotate(-.18);g.scale(r/100,r/100)
    g.globalAlpha=.86;ring(0,0,96,c,5);ring(0,0,89,c,1.7)
    for(const Y of [-24,23])line(-87,Y,87,Y,c,3)
    type(words,0,-39,25,c,book,'center',123)
    type(when,0,11,31,c,'Georgia','center',155)
    type('夏　影',0,60,24,c,book,'center')
    g.restore()
  }
  function lines(text,max){
    const rows=[]
    for(const para of text.split(/\n+/)){
      // Keep dates and units together where both clauses fit on their own.
      const sections=para.split(/(?<=[，。！？])/u)
      if(sections.length>1&&g.measureText(para).width>max&&
         sections.every(s=>g.measureText(s).width<=max)){
        let row=''
        for(const sentence of sections){
          if(row&&g.measureText(row+sentence).width>max){rows.push(row);row=''}
          row+=sentence
        }
        if(row)rows.push(row)
        continue
      }
      let row=''
      for(const ch of para){
        if(row&&g.measureText(row+ch).width>max&&!/[。！、，：？」]/.test(ch)){
          rows.push(row);row=''
        }
        row+=ch
      }
      if(row)rows.push(row)
    }
    return rows
  }
  function memoir(text,x,y,width,height,size,c=ink,rule='#5d769742'){
    let rows
    for(;;){
      g.font=size+'px '+hand;rows=lines(text,width-size*.6)
      if(rows.length*size*1.48<=height||size<=16)break
      size--
    }
    const dy=Math.min(size*1.80,height/Math.max(1,rows.length))
    g.textAlign='left'
    rows.forEach((row,i)=>{
      const Y=y+(i+.72)*dy
      if(rule)line(x-5,Y+size*.25,x+width,Y+size*.25,rule,1.6)
      g.fillStyle=c;g.save();g.translate(x,Y);g.rotate((rand()-.5)*.009)
      // The downstroke has to survive mip reduction to a 300 px mobile card.
      g.lineWidth=size*.025;g.lineJoin='round';g.strokeStyle=c
      let X=0
      for(const ch of row){
        const offset=(rand()-.5)*size*.032
        g.globalAlpha=.83;g.strokeText(ch,X,offset)
        g.globalAlpha=.95+rand()*.05
        g.fillText(ch,X,offset);X+=g.measureText(ch).width
      }
      g.restore()
    })
  }
  function tide(x,y,n,span,c){
    for(let j=0;j<n;j++)path(()=>{
      for(let u=0;u<=1;u+=.005)g.lineTo(x+u*span,y+j*13+7*Math.sin(4*Math.PI*u+j*.23))
    },c,false,2)
  }
  function beacon(x,y,s){
    g.save();g.translate(x,y);g.scale(s,s);g.globalAlpha=.86
    rect(0,0,168,213,'#fffae9')
    rect(8,8,152,197,'#6b9fa5');rect(8,141,152,64,'#36566d')
    path(()=>g.arc(110,68,26,0,Math.PI*2),'#f8cc80',true)
    path(()=>{g.moveTo(31,157);g.lineTo(48,65);g.lineTo(71,65);g.lineTo(85,157)},'#fff4d9',true)
    rect(43,59,32,18,'#994334');rect(49,45,21,15,'#ffcf81');rect(43,42,33,5,'#67363e')
    rect(43,93,31,10,'#994334')
    tide(11,147,2,144,'#fff9c7')
    type('日  本  郵  便',17,194,14,'#fff4d9')
    type('50',151,194,28,'#fff4d9','Georgia','right')
    g.restore()
  }
  const body=item.body||'',id=item.id
  rect(0,0,w,h,'#f4e6c6')
  if(item.type==='disc'){
    rect(0,0,w,h,'#b4bdc2')
    ring(600,600,550,'#426269',2);ring(600,600,532,'#586958')
    ring(600,600,165,'#455d6c',5);ring(600,600,153,'#f2ece1')
    type('海　風',600,216,68,ink,book,'center')
    const [label,...text]=body.split(/\n+/)
    type(label,600,318,54,ink,'Georgia','center',765)
    tide(430,359,3,340,'#4e7487')
    memoir(text.join(''),273,780,658,209,44,ink,null)
    type('N A T S U K A G E   •   08 23',600,1030,23,ink,book,'center')
  }else if(id==='lighthouse-postcard'){
    type('P O S T　 C A R D',80,152,57,ink,'Georgia')
    type('郵 便 は が き',87,219,32,vermilion)
    for(let i=0;i<7;i++)frame(88+72*i,279,57,76,'#bd513fc9',3)
    beacon(865,80,1.47);stamp(820,337,133,'海岸通','03. 7. 19',ink)
    tide(941,258,5,202,'#253e51b3')
    line(80,510,1120,510,'#a98269',3)
    type('灯 塔 の 夏　　/　　海 岸 通 店',76,594,34,vermilion)
    memoir(body,92,680,1010,842,64)
    type('2003　　・　　予約特典',82,h-109,27,ink)
    type('Natsukage Books',1100,h-108,42,ink,'Georgia','right')
  }else if(id==='coast-polaroid'){
    rect(0,0,w,h,'#38312f')
    for(let i=0;i<5;i++)frame(32+5*i,29+6*i,w-64-10*i,h-58-12*i,'#2e2726',3)
    type('N A T S U　 I N S T A N T　 F I L M',89,133,35,'#dac9a7')
    g.save();g.translate(600,707);g.rotate(-.029)
    rect(-492,-422,989,941,'#231e1a');rect(-496,-429,989,941,'#efe7ce')
    rect(-175,-478,358,100,'#dec589ad')
    type('海岸通り',-430,-259,78,ink,hand)
    type('03　08　23',415,-264,39,vermilion,'monospace','right')
    memoir(body,-430,-208,861,631,50)
    g.restore()
    type('M 03　 K 7　 1826　 042',94,h-103,32,'#cfb593','monospace')
    for(let i=0;i<113;i++)rect(717+i*3.3,h-144,rand()*3.5,55,'#d3c9b2')
  }else if(id==='train-ticket'||id==='hanabi-ticket'){
    const rail=id==='train-ticket',tone=rail?'#994533':'#394471'
    rect(0,0,w,h,rail?'#efcf9e':'#ffedc7')
    for(let i=0;i<19;i++)tide(0,i*32,2,1200,rail?'#ae6b321e':'#a2434013')
    // Tear-off coupon on the right of the recto, left of the verso.
    const split=950
    g.save();g.translate(w-split,0)
    g.setLineDash([11,8]);line(0,0,0,h,tone,2);g.setLineDash([])
    rect(0,0,split,93,tone)
    type(rail?'乗 車 券 控　/　海岸通行':'花 火 大 会　/　東 堤',52,64,46,'#fcf4e5')
    type(rail?'N° 0168':'第 18 回',898,61,37,'#fcf4e5',book,'right')
    memoir(body,49,119,852,h-147,40,rail?'#49413c':'#343756','#885a483a')
    g.translate(-w,0)
    type(rail?'夏影電鉄':'海 岸 通',1073,94,39,tone,book,'center')
    stamp(1073,220,91,rail?'改　札':'入　場','03. 8.23',tone)
    type(rail?'18 : 26':'17 - 08',1071,398,45,ink,'Georgia','center')
    type(rail?'一人一回':'半　券',1072,461,29,tone,book,'center')
    g.restore()
  }else{
    frame(32,32,w-64,h-64,'#ad6b4d8f',2)
    type('夏 影　 /　 海 辺 の 便 り',75,131,40,ink)
    line(76,178,1122,178,'#a05340',3)
    memoir(body,82,216,1035,h-368,58)
    stamp(w-189,h-121,90,'海 岸 通','08. 23')
    type('Natsu',w-300,h-94,56,'#335978',hand,'right')
    tide(71,h-121,3,397,'#335978')
  }
  if(item.type!=='disc'){
    for(let i=0;i<18000;i++){
      const x=rand()*w,y=rand()*h
      line(x,y,x+rand()*8-3,y+rand()*5-1.5,i%2?'#86422511':'#fff4b925',rand()*1.26+.3)
    }
    for(const edge of [0,w]){
      const f=g.createLinearGradient(edge,0,edge===0?48:w-48,0)
      f.addColorStop(0,'#99543041');f.addColorStop(1,'#99543000')
      rect(edge===0?0:w-48,0,48,h,f)
    }
  }
  const t=new T.CanvasTexture(paper)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=6
  return t
}

// Both faces have independent, outward-facing UVs. The edges are a continuous
// strip around the same cut line, including the notches in the ticket stock.
function cardGeometry(T,w,h,stub){
  const shape=new T.Shape(),x=w*.5,y=h*.5,r=.00118
  const slit=w*(950/1200-.5),n=.00235
  shape.moveTo(-x+r,-y)
  if(stub){shape.lineTo(slit-n,-y);shape.absarc(slit,-y,n,Math.PI,0,true)}
  shape.lineTo(x-r,-y);shape.quadraticCurveTo(x,-y,x,-y+r)
  shape.lineTo(x,y-r);shape.quadraticCurveTo(x,y,x-r,y)
  if(stub){shape.lineTo(slit+n,y);shape.absarc(slit,y,n,0,-Math.PI,true)}
  shape.lineTo(-x+r,y);shape.quadraticCurveTo(-x,y,-x,y-r)
  shape.lineTo(-x,-y+r);shape.quadraticCurveTo(-x,-y,-x+r,-y)
  const g=new T.ShapeGeometry(shape,10),q=g.attributes.position
  for(let i=0;i<q.count;i++)g.attributes.uv.setXY(i,.5+q.getX(i)/w,.5+q.getY(i)/h)
  return {g,outline:shape}
}
function edgeGeometry(T,path,width){
  const verts=[],uv=[],idx=[]
  const points=path.getPoints(10)
  for(let j=0;j<points.length;j++){
    const {x,y}=points[j],v=2*j
    verts.push(x,y,-width,x,y,0);uv.push(j,0,j,1)
    if(j)idx.push(v-2,v,v+1,v-2,v+1,v-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}
export function stock(T,face,item,texture,w,h){
  const disc=item.type==='disc',stub=item.id==='train-ticket'||item.id==='hanabi-ticket'
  const thickness=disc?.0012:.00089
  const {g,outline}=disc?{g:new T.RingGeometry(.0075,w/2,144)}:cardGeometry(T,w,h,stub)
  if(disc){
    const p=g.attributes.position
    for(let i=0;i<p.count;i++)g.attributes.uv.setXY(i,.5+p.getX(i)/w,.5+p.getY(i)/w)
  }
  const front=new T.MeshStandardMaterial({map:texture,roughness:disc?.36:.83,metalness:disc?.26:.022})
  const back=new T.MeshStandardMaterial({roughness:disc?.21:.88,metalness:disc?.76:.016,color:0xede1c1})
  const edge=new T.MeshStandardMaterial({color:disc?0xceced3:0xc8a877,roughness:disc?.23:.79,metalness:disc?.46:.022})
  function add(name,geo,mat){
    const o=new T.Mesh(geo,mat)
    o.name=item.id+' / '+name;face.add(o);return o
  }
  add('front',g,front)
  const reverse=g.clone(),v=reverse.attributes.uv
  for(let j=0;j<v.count;j++)v.setX(j,1-v.getX(j))
  reverse.index.array.reverse()
  reverse.computeVertexNormals()
  add('back',reverse,back).position.z=-thickness
  if(disc){
    for(const radius of [w/2,.0075]){
      const edgeMesh=new T.CylinderGeometry(radius,radius,thickness,144,1,true).rotateX(Math.PI/2)
      if(radius===.0075){edgeMesh.index.array.reverse();edgeMesh.computeVertexNormals()}
      add('polycarbonate',edgeMesh,edge).position.z=-thickness*.5
    }
  }else add('cut edge',edgeGeometry(T,outline,thickness),edge)
  return {disc,front,back,edge,w,h}
}

// Keep the drawer shader (including its six radiance coefficients), then add
// soft reader-side bounce, short paper fibres and the CD's diffracted rays.
export function finishPrint(T,item,print){
  const lift={value:0},root=item.object.children[0]
  const {disc,front,back,edge,w,h}=print
  for(const mat of [front,back,edge]){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'/memory15/'+disc
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(mat,shader,renderer)
      shader.uniforms.reading=lift
      shader.fragmentShader='uniform float reading;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 vn=normalize(normal),vv=normalize(vViewPosition);
        float scatter=.71+.29*max(dot(vn,normalize(vec3(-.41,.57,.79))),0.);
        vec3 shade=mix(vec3(1.48,1.31,1.07),vec3(.83,.97,1.18),roomTime)+
                   vec3(.239,.102,.048)*roomLamp+vec3(.044,.098,.149)*roomCrt+.087*roomGal;
        outgoingLight=mix(outgoingLight,outgoingLight*.31+diffuseColor.rgb*shade*scatter,reading);
        ${disc?`
          vec2 q=localInk.xy/.06;
          float r=length(q),a=atan(q.y,q.x)+2.2*dot(vn,vv);
          float lobe=pow(max(.0,1.-abs(cos(a+vn.y*.41))),1.34);
          vec3 fringe=.47+.46*cos(vec3(0.,2.,-2.)+a*8.+r*5.+vn.x*7.);
          float track=smoothstep(.27,.30,r)*(1.-smoothstep(.972,.984,r));
          outgoingLight*=1.+.032*sin(833.*r)*(1.-smoothstep(.001,.005,fwidth(r)));
          float reflective=smoothstep(.27,.76,diffuseColor.b);
          outgoingLight*=1.-.23*reflective;
          outgoingLight+=shade*fringe*lobe*1.09*track*diffuseColor.rgb*reflective;
          outgoingLight*=1.-.22*exp(-170.*abs(r-.254))-.14*exp(-300.*abs(r-.971));
        `:`
          vec2 q=localInk.xy*vec2(2120.,5310.);
          q+=vec2(.43,.38)*sin(q.yx*.68);
          float grain=fract(sin(dot(floor(q),vec2(17.6,53.9)))*3357.);
          float fibre=(grain-.5)*(1.-smoothstep(.67,2.8,length(fwidth(q))));
          outgoingLight*=1.+.083*fibre;
          outgoingLight+=.041*shade*pow(1.-clamp(dot(vn,vv),0.,1.),3.);
        `}
        #include <opaque_fragment>
      `)
    }
    mat.needsUpdate=true
  }
  return {
    root,pick:false,size:h*root.scale.y,fitRatio:w/h,fitHeight:.765,
    label:item.title,tilt:[-.052,.078],exit:[0,.143,0],pickupMs:467,returnMs:366,
    onOpen(){
      if(!back.map){
        back.map=verso(T,item,w/h);back.color.set(0xffffff);back.needsUpdate=true
      }
    },
    onProgress(progress){lift.value=progress;if(!item.stand)item.shadow.visible=progress<.19}
  }
}

