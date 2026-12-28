// A shared edge is cut exactly once. Its neighbour traverses the same
// cubic control points backwards, including the wobbles around the neck.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
function random(seed){
  let n=seed>>>0
  return ()=>((n=(1664525*n+1013904223)>>>0)/4294967296)
}
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=Math.ceil(w);c.height=Math.ceil(h)
  return c
}
function cut(rng){
  const mid=.43+.14*rng(),w=.89+.17*rng()
  const h=(.178+.026*rng())*(rng()<.5?-1:1),p=x=>mid+w*x
  const bend=(rng()-.5)*.055
  return [[0,0],
    [.12,bend,p(-.096),-.24*h,p(-.065),.045*h],
    [p(-.041),.26*h,p(-.138),.32*h,p(-.128),.63*h],
    [p(-.12),.9*h,p(-.074),h,mid,h],
    [p(.077),h,p(.122),.9*h,p(.128),.63*h],
    [p(.14),.31*h,p(.041),.26*h,p(.065),.045*h],
    [p(.096),-.24*h,.88,-bend,1,0]]
}
function trace(p,edge,vertical,offset,span,unit,reverse=false){
  if(!edge){
    p.lineTo(vertical?offset:reverse?0:span,vertical?reverse?0:span:offset)
    return
  }
  for(let k=1;k<edge.length;k++){
    const i=reverse?edge.length-k:k
    const row=edge[i],pre=edge[i-1],a=[]
    for(const [f,t] of reverse?[[row[2],row[3]],[row[0],row[1]],pre.slice(-2)]:
      [[row[0],row[1]],[row[2],row[3]],row.slice(-2)]){
      if(vertical)a.push(t*unit+offset,f*span)
      else a.push(f*span,t*unit+offset)
    }
    p.bezierCurveTo(...a)
  }
}
export function shuffle(places,seed){
  const rng=random(seed+308)
  for(let i=places.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[places[i],places[j]]=[places[j],places[i]]
  }
  return places
}

// Fit the largest frame that leaves enough slots around the linen. Test
// both orientations so a narrow phone can keep the full width of the image.
export function layout(canvasWidth,canvasHeight,aspect,rows,cols,ratio){
  const width=Math.max(1,canvasWidth),height=Math.max(1,canvasHeight)
  const lip=clamp(Math.min(width,height)*.041,9,46),w=width-2*lip,h=height-2*lip
  const total=cols*rows
  let best
  for(let bw=Math.min(w*.95,h*aspect*.95);bw>0&&!best;bw-=Math.max(1,w*.002)){
    const bh=bw/aspect,cw=bw/cols,ch=bh/rows,unit=Math.min(cw,ch)
    const rim=clamp(unit*.175,8,30),edge=clamp(unit*.217,4,100)
    const sx=cw+2*edge+unit*.07,sy=ch+2*edge+unit*.07
    const x=(width-bw)*.5,y=(height-bh)*.5,mx=x-lip-rim,my=y-lip-rim
    if(mx<0||my<0)continue
    for(const longSides of [height<width,false,true]){
      const nx=Math.floor(mx/sx),ny=Math.floor(my/sy)
      const leftW=nx===0?0:longSides?mx:nx*sx
      const topH=ny===0?0:longSides?ny*sy:my
      const sideH=h-(longSides?0:2*topH),topW=w-(longSides?2*leftW:0)
      const cx=Math.floor(topW/sx),cy=Math.floor(sideH/sy)
      const count=nx*cy+ny*cx
      if(count*2<total)continue
      const slots=[]
      function bank(x0,y0,sw,sh,a,b){
        for(let i=0;i<a;i++)for(let j=0;j<b;j++){
          const dx=(i+.5)*sw/a,dy=(j+.5)*sh/b
          slots.push([x0+dx-cw*.5,y0+dy-ch*.5],[width-x0-dx-cw*.5,height-y0-dy-ch*.5])
        }
      }
      bank(lip,(height-sideH)*.5,leftW,sideH,nx,cy)
      bank((width-topW)*.5,lip,topW,topH,cx,ny)
      if(slots.length>total){
        const copy=slots.slice()
        slots.length=0
        for(let n=0;n<total/2;n++){
          const j=Math.floor((n+.5)*count*2/total)*2
          slots.push(copy[j],copy[j+1])
        }
      }
      best={width,height,x,y,bw,bh,cw,ch,unit,lip,rim,slots,cols,rows,ratio,pad:Math.ceil(edge+5)}
      break
    }
  }
  return best
}


// A single indexed mesh per piece. Form the shoulders *inside* the die line,
// so opposing edges meet without the overlap from outward extrusion bevels.
function stockGeometry(T,loop,x,y,width,height,shoulder){
  if(loop[0].equals(loop.at(-1)))loop.pop()
  if(T.ShapeUtils.isClockWise(loop))loop.reverse()
  const n=loop.length,positions=[],normal=[],uv=[],paper=[],index=[]
  const outside=loop.map((p,i)=>{
    const q=loop[(i+1)%n]
    return new T.Vector2(q.y-p.y,p.x-q.x).normalize()
  })
  const miter=outside.map((a,i)=>{
    const dir=a.clone().add(outside[(i+n-1)%n]).normalize()
    return dir.multiplyScalar(1/Math.max(.6,dir.dot(a)))
  })
  function ring(z,inset,side,tilt){
    const start=positions.length/3
    for(let i=0;i<n;i++){
      const p=loop[i],d=miter[i],u=p.x-d.x*inset,v=p.y-d.y*inset
      positions.push(u,v,z)
      const factor=Math.sqrt(Math.max(0,1-tilt*tilt))/d.length()
      normal.push(d.x*factor,d.y*factor,tilt)
      uv.push(.5+(x+u)/width,.5+(y+v)/height)
      paper.push(side)
    }
    return start
  }
  function skin(a,b){
    for(let i=0;i<n;i++){
      const j=(i+1)%n
      index.push(a+i,b+i,b+j, a+i,b+j,a+j)
    }
  }
  const front=ring(.002,shoulder,0,1),bottom=ring(0,shoulder,1,-1)
  const face=loop.map((p,i)=>p.clone().addScaledVector(miter[i],-shoulder))
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(face,[])){
    index.push(front+a,front+b,front+c,bottom+c,bottom+b,bottom+a)
  }
  skin(ring(.002,shoulder,3,.96),ring(.00174,0,3,.38))
  skin(ring(.00174,0,2,0),ring(.00022,0,2,0))
  skin(ring(.00022,0,2,-.38),ring(0,shoulder,2,-.96))
  const g=new T.BufferGeometry()
  const add=(name,data,size)=>g.setAttribute(name,new T.Float32BufferAttribute(data,size))
  add('position',positions,3);add('normal',normal,3);add('uv',uv,2);add('stock',paper,1)
  g.setIndex(index)
  return g
}

const vertex=`
  attribute float stock;
  varying vec2 st;
  varying vec3 N,V;
  varying float side,h;
  void main(){
    st=uv; N=normalMatrix*normal; side=stock; h=position.z*500.;
    vec4 p=modelViewMatrix*vec4(position,1.);
    V=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const fragment=`
  uniform sampler2D printMap,pulpMap;
  uniform vec3 irradiance;
  uniform float glow;
  varying vec2 st;
  varying vec3 N,V;
  varying float side,h;
  void main(){
    vec3 n=normalize(N),v=normalize(V),l=normalize(vec3(-.52,.65,1.1));
    float f=pow(1.-clamp(dot(n,v),0.,1.),4.);
    float nl=max(dot(n,l),0.);
    vec3 paper;
    if(side<.5 || side>2.5){
      paper=texture2D(printMap,st).rgb;
      if(side>2.5) {
        // Ink breaks into warm cut fibres along the lip of each tab.
        paper=mix(paper,vec3(.83,.62,.386),.1+.32*(1.-nl));
        paper*=.46+.75*nl;
        paper+=.13*pow(nl,9.);
      }
    }else if(side<1.5){
      paper=texture2D(pulpMap,vec2(1.-st.x,st.y)).rgb;
    }else{
      paper=vec3(.66,.416,.237)*(.57+.29*h+.14*sin(30.*h));
    }
    vec3 halfVec=normalize(l+v);
    float satin=.013*pow(max(dot(n,halfVec),0.),21.)+.035*f;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    vec3 ink=paper*(.77+.285*nl+.012*(grain-.5))+satin;
    gl_FragColor=vec4(ink*irradiance+glow*vec3(.17,.113,.061),1.);
    #include <colorspace_fragment>
  }`

function groundPrint(w,h){
  const c=canvas(w,h),g=c.getContext('2d'),u=Math.min(w,h)
  g.fillStyle='#efe1be';g.fillRect(0,0,w,h)
  // A repeat of seigaiha, letterpressed on uncoated buff board.
  const r=u/17
  g.lineWidth=u/620
  for(let j=0;j<h/(r*.6)+3;j++)for(let x=-r+(j%2)*r;x<w+r;x+=2*r){
    const y=j*r*.6
    g.fillStyle='#efe1be'
    g.beginPath();g.arc(x,y,r,Math.PI,2*Math.PI);g.fill()
    g.strokeStyle='#cdb98f'
    for(let i=1;i<=5;i++){
      g.beginPath();g.arc(x,y,r*i/5,Math.PI,2*Math.PI);g.stroke()
    }
  }
  const rand=random(823)
  for(let i=0;i<w*h/32;i++){
    g.fillStyle=rand()>.5?'#60320716':'#ffffef54'
    g.fillRect(rand()*w,rand()*h,1+rand()*4,1)
  }
  g.strokeStyle='#af8455'
  for(const t of [.022,.030])g.strokeRect(u*t,u*t,w-u*t*2,h-u*t*2)
  g.translate(w/2,h/2);g.scale(u/1000,u/1000)
  g.fillStyle='#f8edd4';g.lineWidth=2
  g.beginPath();g.arc(0,0,216,0,Math.PI*2);g.fill();g.stroke()
  g.beginPath();g.arc(0,0,201,0,Math.PI*2);g.stroke()
  g.textBaseline='middle';g.textAlign='center'
  g.fillStyle='#8e5533';g.font='500 79px "SimSun",serif';g.fillText('夏　影',0,-65)
  g.fillStyle='#b7633f';g.font='italic 43px Georgia,serif';g.fillText('Natsukage',0,14)
  g.fillStyle='#936241';g.font='21px Georgia,serif';g.fillText('0 8    /    2 3',0,91)
  return c
}

// These canvases supply only the weave, die marks and shadow atlas.
// All handling, artwork and silhouettes are real 3D geometry.
function linen(w,h,pad,contours){
  const width=w+2*pad,height=h+2*pad,f=1536/Math.max(width,height)
  const c=canvas(width*f,height*f),g=c.getContext('2d')
  g.scale(c.width/width,c.height/height)
  const tile=canvas(128,128),p=tile.getContext('2d'),rng=random(2012)
  p.fillStyle='#cbb291';p.fillRect(0,0,128,128)
  for(let t=0;t<128;t+=4){
    p.fillStyle='rgba(255,244,207,'+(.18+.34*rng())+')'
    p.fillRect(0,t,128,1);p.fillRect(t,0,1,128)
    p.fillStyle='#4f28162d';p.fillRect(t+1,0,1,128);p.fillRect(0,t+2,128,1)
  }
  g.save();g.scale(1/f,1/f);g.fillStyle=g.createPattern(tile,'repeat');g.fillRect(0,0,c.width+2,c.height+2);g.restore()
  g.strokeStyle='#fff0cb';g.lineWidth=pad*.15
  g.strokeRect(pad*.12,pad*.12,width-pad*.24,height-pad*.24)
  g.strokeStyle='#8d5a34';g.lineWidth=pad*.10
  g.setLineDash([pad*.34,pad*.23])
  g.strokeRect(pad*.5,pad*.5,width-pad,height-pad)
  g.setLineDash([])
  g.translate(pad,pad)
  g.fillStyle='#6c421e2c';g.fillRect(0,0,w,h)
  g.strokeStyle='#482b1c75';g.lineWidth=1.4/f
  for(const {path,left,top}of contours){
    g.save();g.translate(left,top);g.stroke(path);g.restore()
  }
  g.strokeStyle='#73482a';g.lineWidth=pad*.14;g.strokeRect(0,0,w,h)
  g.strokeStyle='#fff1c7';g.lineWidth=pad*.24
  for(const a of [0,1])for(const b of [0,1]){
    g.save();g.translate(a*w,b*h);g.scale(a?-1:1,b?-1:1)
    g.beginPath();g.moveTo(0,pad*1.6);g.lineTo(0,0);g.lineTo(pad*1.6,0);g.stroke()
    g.restore()
  }
  return c
}


// +Z faces the player. The local origin is at the centre of the cell on
// the cardboard back. A plate uses the very same UV and stock as the pieces.
export function buildKit(T,texture,{rows,cols,width,height,seed,lighting}){
  const cw=width/cols,ch=height/rows,unit=Math.min(cw,ch)
  const rng=random(seed),edges=(x,y)=>Array.from({length:y},()=>Array.from({length:x},()=>cut(rng)))
  const horizontal=edges(cols,rows-1),vertical=edges(cols-1,rows)
  const pieces=[],owned=new Set()
  function keep(o){owned.add(o);return o}
  function map(c){
    const t=keep(new T.CanvasTexture(c))
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
    return t
  }
  texture.colorSpace=T.SRGBColorSpace
  const imprint=1024/Math.max(width,height)
  const tint=new T.Color(),glow={value:0}
  const ink=keep(new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    toneMapped:false,uniforms:{
      printMap:{value:texture},pulpMap:{value:map(groundPrint(width*imprint,height*imprint))},
      irradiance:{value:tint},glow
    }}))
  function plane(w,h,t,opacity,order){
    const o=new T.Mesh(keep(new T.PlaneGeometry(w,h)),keep(new T.MeshBasicMaterial({
      map:t,transparent:true,depthWrite:false,opacity,toneMapped:false
    })))
    o.renderOrder=order;o.raycast=()=>{}
    return o
  }
  const gutters=unit*.39,sx=cw+2*gutters,sy=ch+2*gutters,tile=104
  const atlas=canvas(cols*tile,rows*tile),sg=atlas.getContext('2d')
  const shadowMap=map(atlas)
  const stamps=[]
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
    const outline=new T.Shape(),path=new Path2D(),id=c+cols*r
    const left=c*cw,top=r*ch
    for(const p of [path,outline]){
      p.moveTo(0,0)
      trace(p,horizontal[r-1]?.[c],false,0,cw,unit)
      trace(p,vertical[r][c],true,cw,ch,unit)
      trace(p,horizontal[r]?.[c],false,ch,cw,unit,true)
      trace(p,vertical[r][c-1],true,0,ch,unit,true)
      p.closePath()
    }
    stamps.push({path,left,top})
    const centred=outline.getPoints(7).map(v=>new T.Vector2(v.x-cw*.5,ch*.5-v.y))
    const cutout=stockGeometry(T,centred,left+cw*.5-width*.5,height*.5-top-ch*.5,
      width,height,Math.min(.00036,unit*.01))
    const mesh=new T.Mesh(keep(cutout),ink)
    mesh.name='Die cut '+(id+1);mesh.userData.pieceId=id
    const neighbours=[]
    if(c>0)neighbours.push(id-1)
    if(c<cols-1)neighbours.push(id+1)
    if(r>0)neighbours.push(id-cols)
    if(r<rows-1)neighbours.push(id+cols)
    sg.save();sg.translate(c*tile,r*tile)
    sg.beginPath();sg.rect(0,0,tile,tile);sg.clip()
    sg.scale(tile/sx,tile/sy);sg.translate(gutters,gutters)
    sg.filter='blur(3px)';sg.fillStyle='#200b09';sg.fill(path);sg.restore()
    const shadow=plane(sx,sy,shadowMap,.44,10)
    const attr=shadow.geometry.attributes.uv
    for(let i=0;i<attr.count;i++)attr.setXY(i,(c+attr.getX(i))/cols,1-(r+1-attr.getY(i))/rows)
    pieces.push({id,x:left,y:top,neighbours,edge:neighbours.length!==4,mesh,shadow})
  }
  const pad=unit*.128
  const frame=plane(width+2*pad,height+2*pad,map(linen(width,height,pad,stamps)),.82,8)
  const guide=plane(width,height,texture,.38,9)
  frame.name='Linen · 08.23';guide.name='Underprint'
  const a=width/2,b=height/2
  const border=new T.Shape()
  border.moveTo(-a,-b);border.lineTo(a,-b);border.lineTo(a,b);border.lineTo(-a,b);border.closePath()
  const plate=new T.Mesh(keep(stockGeometry(T,border.getPoints(),0,0,width,height,.00038)),ink)
  plate.name='Natsukage · 08.23'
  // A narrow contact penumbra falls on the wood only while the print rests.
  const shade=canvas(512,512),paint=shade.getContext('2d')
  paint.filter='blur(6px)';paint.fillStyle='#1e0d04'
  paint.fillRect(17,17,478,478)
  const contact=plane(width*1.074,height*1.074,map(shade),.63,7)
  contact.position.set(.0015,-.0015,-.00005)
  plate.add(contact)
  // The recorded coefficients already include wood bounce. Convert into a
  // smooth reflectance scale as the board clears the drawer's self-shadow.
  const field=lighting??{
    base:[.0048,.00476,.00424],sunset:[.15196,.05549,.04563],night:[.00578,.00636,.0141],
    lamp:[.05246,.01748,.0042],crt:[.00292,.00472,.0042],gal:[.06449,.03671,.02333]
  }
  const hand=new T.Color()
  function update(lights,drawer=0,winGlow=0){
    const {base=1,night=0,sunset=1-night,lamp=0,crt=0,gal=0}=lights
    function bounce(i){
      const v=base*field.base[i]+sunset*field.sunset[i]+night*field.night[i]+
        lamp*field.lamp[i]+crt*field.crt[i]+gal*field.gal[i]
      return Math.min(1.1,.019+1.97*Math.pow(v,.706))
    }
    hand.setRGB(1.02-.17*night+.067*lamp,.98-.07*night+.016*lamp,.943+.1*night+.015*crt)
    if(drawer>0)tint.setRGB(bounce(0),bounce(1),bounce(2)).lerp(hand,1-drawer)
    else tint.copy(hand)
    glow.value=winGlow
    contact.visible=drawer>.92
    contact.material.opacity=.63*Math.max(0,(drawer-.92)/.08)
    frame.material.color.copy(tint);guide.material.color.copy(tint)
  }
  return {pieces,plate,guide,frame,update,dispose(){
    for(const resource of owned)resource.dispose()
    owned.clear()
  }}
}

