import {loadCatalog,printURL} from './case-catalog.js?v=8.7b2'
import {printing} from './washi-print.js?v=8.7b9'

// SI units. Rigid paper lengths are conserved through both bends. A narrow
// 1.12 mm strip (several subdivisions) forms each crease instead of
// intersecting three quads or scaling a flat texture.
const width=.038,height=.084,leaf=height/3,half=leaf/2,bend=.00112,thick=.000102
const ease=(x,a,b)=>{const v=Math.max(0,Math.min(1,(x-a)/(b-a)));return v*v*(3-2*v)}
const vertex=`
  uniform float clock;
  uniform float unfurl;
  attribute float reverse;
  varying float verso;
  varying vec2 printUV;
  varying vec3 p,n;
  void main(){
    printUV=uv;
    verso=reverse;
    vec3 point=position;
    vec3 basis=normal;
    float wave=point.y*126.+point.x*59.+clock*1.59;
    float k=unfurl*point.y*point.y;
    point.z+=k*.042*sin(wave);
    basis.xy-=k*.042*cos(wave)*vec2(59.,126.)*basis.z;
    vec4 eye=modelViewMatrix*vec4(point,1.);
    p=eye.xyz;
    n=normalize(normalMatrix*basis);
    gl_Position=projectionMatrix*eye;
  }
`
const fragment=`
  varying vec2 printUV;
  varying vec3 n,p;
  varying float verso;
  uniform sampler2D frontPrint,backPrint,pulp;
  uniform float night,lamp,crt,gal,unfurl;
  void main(){
    bool back=verso>.5;
    vec2 v=printUV;
    vec3 ink=back?texture2D(backPrint,vec2(1.-v.x,v.y)).rgb:texture2D(frontPrint,v).rgb;
    vec4 fibres=texture2D(pulp,v*vec2(1.7,3.758));
    vec4 fleck=texture2D(pulp,v.yx*vec2(9.55,4.32));
    if(verso>.001&&verso<.999){
      gl_FragColor=vec4(.53,.42,.27,1.);
      #include <colorspace_fragment>
      return;
    }
    vec3 N=normalize(n);
    vec3 V=normalize(-p);
    vec3 B=normalize(dFdy(p)*dFdx(v.x)-dFdx(p)*dFdy(v.x));
    vec3 T=normalize(cross(B,N));
    vec2 tangent=(fibres.rg-.5)*.49+(fleck.gr-.5)*.16;
    float creaseY=v.y-(v.y>.5?.6666667:.3333333);
    float footprint=fwidth(v.y);
    float mark=abs(creaseY)/(.00108+.42*footprint);
    float cut=exp(-mark*mark);
    float veil=exp(-abs(creaseY)*101.);
    tangent.y+=sign(creaseY)*(cut*.22+veil*.034);
    N=normalize(N+T*tangent.x+B*tangent.y);
    float rough=.85+.08*fibres.b;
    float grain=.86+.31*fibres.a+.10*(fleck.a-.5);
    float paperTone=dot(ink,vec3(.22,.70,.08));
    ink=mix(ink,vec3(.97,.83,.63),.17*smoothstep(.66,.92,fibres.a)*(1.-paperTone));
    float age=smoothstep(.39,.5,max(abs(v.x-.5),abs(v.y-.5)));
    ink*=grain*(1.-age*vec3(.030,.061,.098));
    vec3 W=normalize((vec4(N,0.)*viewMatrix).xyz);
    // Kōzo reflects raking light from a broad area. Its backlit fibres
    // scatter some incident light to the other side of the sheet too.
    float sun=max(0.,dot(W,normalize(vec3(-.45,.46,-1.))));
    float desk=max(0.,dot(W,normalize(vec3(-.6,.83,-.55))));
    float soft=.82+.13*N.y+.14*N.z;
    vec3 base=vec3(.056,.055,.062);
    vec3 sunset=vec3(.998,.821,.739)*(.85+.24*sun);
    vec3 moon=vec3(.375,.476,.641)*(.85+.21*sun);
    vec3 tungsten=vec3(.424,.249,.111)*(.84+.29*desk);
    vec3 tube=vec3(.056,.078,.082)*(.78+.22*N.z);
    vec3 gallery=vec3(.115,.086,.056)*(.83+.17*W.x);
    vec3 L=(base+mix(sunset,moon,night)+lamp*tungsten+crt*tube+gal*gallery)*soft;
    vec3 card=ink*L;
    vec3 H=normalize(V+normalize(vec3(-.45,.76,.89)));
    float glint=pow(max(0.,dot(H,N)),mix(21.,6.,rough));
    float rim=pow(1.-max(0.,dot(V,N)),3.);
    float shadow=.075*veil+.13*cut+(1.-unfurl)*.12*exp(-31.*abs(creaseY));
    card*=1.-shadow;
    card+=L*((.005+.015*fibres.a+.022*cut)*glint+.012*rim+.022*cut*max(0.,sign(creaseY)*N.y));
    gl_FragColor=vec4(card,1.);
    #include <colorspace_fragment>
  }
`

// Build a periodic embossing map. RG are normal slopes, B encodes roughness
// and A is paper density. All fibres wrap across tile boundaries.
function fibreArray(){
  let s=80823
  const rnd=()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)
  const size=512,mask=size-1
  const height=new Float32Array(size*size),rgba=new Uint8Array(size*size*4)
  for(let j=0;j<7800;j++){
    const x=size*rnd(),y=size*rnd(),a=6.283185*rnd()
    const dx=Math.cos(a),dy=Math.sin(a),curve=(rnd()-.5)*.65
    const intensity=(rnd()-.5)*.63
    const len=5+Math.floor(36*rnd())
    for(let k=0;k<len;k++){
      const mx=x+k*(dx+dy*curve*(k/len-.5)),my=y+k*(dy-dx*curve*(k/len-.5))
      const u=Math.floor(mx),v=Math.floor(my),fx=mx-u,fy=my-v
      const d=intensity*(1-Math.abs(k*2/len-1))
      const i=(v&mask)*size,p=((v+1)&mask)*size
      height[i+(u&mask)]+=d*(1-fx)*(1-fy)
      height[i+((u+1)&mask)]+=d*fx*(1-fy)
      height[p+(u&mask)]+=d*(1-fx)*fy
      height[p+((u+1)&mask)]+=d*fx*fy
    }
  }
  const enc=x=>Math.max(0,Math.min(255,128+255*x))
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,r=4*i
    const long=height[i],small=rnd()-.5
    rgba[r]=enc((height[y*size+((x-1)&mask)]-height[y*size+((x+1)&mask)])*.85)
    rgba[r+1]=enc((height[(i-size)&(size*size-1)]-height[(i+size)&(size*size-1)])*.85)
    rgba[r+2]=enc(long+.58*small)
    rgba[r+3]=enc(long*1.27+.33*small)
  }
  return rgba
}
// Paper is printed during the crank animation. Prepare its shared CPU tile
// in spare time, without keeping any sampler or GPU attachment alive.
let stock
if(globalThis.requestIdleCallback)requestIdleCallback(()=>{stock??=fibreArray()})
function fibreMap(T){
  const map=new T.DataTexture(stock??=fibreArray(),512,512)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
function paperMesh(T,mat){
  const xs=36,ny=108,grid=[]
  for(let i=0;i<=ny;i++){
    const y=height*(i/ny-.5)
    if(Math.abs(Math.abs(y)-half)>bend*.55)grid.push(y)
  }
  for(const dir of [-1,1])for(let i=-5;i<=5;i++)grid.push(dir*half+i*bend/10)
  // Perforated knuckle at either end of the ticket stub.
  for(let i=-3;i<=3;i++)grid.push(height*(.5-1917/2210)+i*.00012)
  grid.sort((a,b)=>a-b)
  const ys=grid.length-1,count=(xs+1)*(ys+1)
  const pos=new T.BufferAttribute(new Float32Array(count*2*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(count*2*3),3).setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(count*2*2),2)
  const indices=[]
  const strip=(a,b)=>indices.push(a,b+count,b,a,a+count,b+count)
  const local=new Float32Array(count*3)
  for(let j=0;j<=ys;j++)for(let i=0;i<=xs;i++){
    const k=j*(xs+1)+i,x=i/xs-.5,y=grid[j],s=j*17+i*57+9
    const deckle=.000038*Math.sin(s*14.17)+.000018*Math.sin(.86*s)
    const cut=Math.max(0,1-Math.abs(y-height*(.5-1917/2210))/.00035)
    local[3*k]=x*width+(i===0||i===xs?deckle-Math.sign(x)*cut*.00037:0)
    local[3*k+1]=j===0||j===ys?deckle:0
    local[3*k+2]=Math.sin(7.1*x+y*87.)*.000125+.00048*(x*x-.068)
    uv.setXY(k,x+.5,.5+y/height);uv.setXY(k+count,x+.5,.5+y/height)
    if(i<xs&&j<ys){
      const b=k+xs+1,c=b+1
      indices.push(k,k+1,c,k,c,b)
      indices.push(k+count,c+count,k+1+count,k+count,b+count,c+count)
    }
    if(j===0&&i<xs)strip(k,k+1)
    if(j===ys&&i<xs)strip(k+1,k)
    if(i===0&&j<ys)strip(k+xs+1,k)
    if(i===xs&&j<ys)strip(k,k+xs+1)
  }
  const geo=new T.BufferGeometry()
  const side=new Float32Array(count*2)
  side.fill(1,count)
  geo.setAttribute('reverse',new T.BufferAttribute(side,1))
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal);geo.setAttribute('uv',uv);geo.setIndex(indices)
  geo.boundingSphere=new T.Sphere(new T.Vector3(),.049)
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Washi · three-fold omikuji'
  let last=-1
  const update=v=>{
    if(v===last)return
    last=v
    const top=ease(v,0,.81),bot=ease(v,.23,1)
    const bendTop=3.133*(1-top)+.057*top-.18*Math.sin(top*Math.PI)*top**3
    const bendBottom=3.133*(1-bot)+.046*bot-.11*Math.sin(bot*Math.PI)*bot**3
    for(let j=0;j<=ys;j++){
      const s=grid[j],dir=s>0?1:-1
      const dist=Math.max(0,Math.abs(s)-half+bend*.5)
      const theta=dir>0?bendTop:bendBottom
      const b=Math.min(dist/bend,1)*theta,cos=Math.cos(b),sin=Math.sin(b)
      const pitch=bend/Math.max(theta,.0001),straight=Math.max(0,dist-bend)
      const y=s+dir*(sin*pitch+cos*straight-dist),z=dir*((1-cos)*pitch+sin*straight)
      for(let i=0;i<=xs;i++){
        const k=j*(xs+1)+i,x=local[k*3],edge=local[k*3+1],wave=local[k*3+2]*v
        const offY=y+edge*cos,offZ=z+edge*sin+wave
        const nx=-v*(.00089*Math.cos(7.1*x/width+s*87.)+.00096*x/width)*cos/width
        pos.setXYZ(k,x,offY-sin*thick*.5,offZ+cos*thick*.5)
        pos.setXYZ(k+count,x,offY+sin*thick*.5,offZ-cos*thick*.5)
        normal.setXYZ(k,nx,-sin,cos)
        normal.setXYZ(k+count,-nx,sin,-cos)
      }
    }
    pos.needsUpdate=true;normal.needsUpdate=true
  }
  return {mesh,update,count}
}

export function makeWashi(ctx,{game,rank='吉',line='下一站，有一位旧友在等你。',number=1}){
  const T=ctx.THREE,L=ctx.lightUniforms,root=new T.Group()
  root.name='Summer fortune'
  const makeTexture=(w,h)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h
    const t=new T.CanvasTexture(c)
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,ctx.renderer.capabilities.getMaxAnisotropy())
    return t
  }
  const front=makeTexture(912,2016),back=makeTexture(608,1344),pulp=fibreMap(T)
  const material=new T.ShaderMaterial({
    uniforms:{frontPrint:{value:front},backPrint:{value:back},pulp:{value:pulp},
      night:L.night,lamp:L.lamp,crt:L.crt,gal:L.gal,clock:{value:0},unfurl:{value:0}},
    vertexShader:vertex,fragmentShader:fragment,side:T.FrontSide,toneMapped:false
  })
  const paper=paperMesh(T,material)
  root.add(paper.mesh)
  let active=true
  function ink(side,item,cover){
    const t=side==='front'?front:back
    printing(t.image.getContext('2d'),side,item,{rank,line,number},cover)
    t.needsUpdate=true
    // Upload during the individual print jobs rather than on the frame
    // when both folded sides and the shell first clear the dispenser.
    ctx.renderer.initTexture(t)
    ctx.wake()
  }
  let frontDone=false
  const backTimer=setTimeout(()=>{if(active)ink('back',game)},0)
  const fallbackTimer=setTimeout(()=>{if(active&&!frontDone)ink('front',game)},390)
  const ready=(async()=>{
    const item=game.box?game:(await loadCatalog()).games.get(game.id||game.v)
    if(!active||!item?.box?.front)return false
    const img=new Image()
    img.src=printURL(item.box.front)
    await img.decode()
    if(!active)return false
    ink('front',item,img);frontDone=true;clearTimeout(fallbackTimer)
    return true
  })().catch(()=>false)
  function update(unfold,time=0){
    const f=Math.min(1,Math.max(0,unfold))
    paper.update(f);material.uniforms.clock.value=time;material.uniforms.unfurl.value=f
  }
  update(0)
  return {root,width,height,ready,update,
    ticket(hit){return hit?.object===paper.mesh&&hit?.face?.a<paper.count&&hit.uv?.y<.145},
    prewarm(hand){hand.prewarm(material)},
    dispose(){
      if(!active)return
      active=false;clearTimeout(fallbackTimer);clearTimeout(backTimer)
      root.removeFromParent();paper.mesh.geometry.dispose();material.dispose()
      front.dispose();back.dispose();pulp.dispose()
    }
  }
}
