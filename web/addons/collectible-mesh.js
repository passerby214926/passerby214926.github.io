import {cradleGeometry} from './badge-rack.js?v=8.7b9'

// The display poses measure the printed area. All carrier and hardware
// dimensions below are in metres, in the plane of the original ink.
const vertex=`
  varying vec2 st;
  varying vec3 P,N,V;
  void main(){
    vec4 placed=vec4(position,1.);
    #ifdef USE_INSTANCING
    placed=instanceMatrix*placed;
    #endif
    vec4 view=modelViewMatrix*placed;
    st=uv;P=position;N=normalMatrix*normal;V=-view.xyz;
    gl_Position=projectionMatrix*view;
  }`

const light=`
  varying vec2 st;
  varying vec3 P,N,V;
  uniform float lift,night,lamp,gal,crt;
  uniform vec3 field[24],tint;
  uniform vec2 printSize;
  vec3 fit(int i,vec2 p){
    return mix(mix(field[i],field[i+1],p.x),mix(field[i+2],field[i+3],p.x),p.y);
  }
  vec3 lighting(vec2 p,vec3 n){
    p=clamp(p,0.,1.);
    vec3 shelf=fit(0,p)+mix(fit(4,p),fit(8,p),night)+lamp*fit(12,p)+crt*fit(16,p)+gal*fit(20,p);
    float key=.71+.26*max(dot(normalize(vec3(-.42,.76,.84)),n),0.)+.04*n.y;
    vec3 softbox=mix(vec3(1.075,1.029,.965),vec3(.962,.979,1.049),night);
    return mix(shelf*.78,key*softbox,smoothstep(.025,.85,lift));
  }
  // Moving highlights from the shoji and two soft strip lights. Reflection
  // vectors are in view space, so a turn of the wrist moves the highlights.
  float pane(vec3 r){
    vec2 c=vec2(.865*r.x+.499*r.y,-.499*r.x+.865*r.y);
    float window=1.-smoothstep(.12,.149,abs(c.x+.39));
    float mullion=1.-smoothstep(.008,.027,abs(c.x+.41));
    return window*(1.-.78*mullion)*(.42+.58*smoothstep(-.84,.79,c.y));
  }
  float strip(vec3 r){
    float edge=1.-smoothstep(.028,.078,abs(.94*r.x-.341*r.y-.565));
    return edge+.85*pow(max(dot(r,normalize(vec3(.16,.65,.64))),0.),55.);
  }
  vec3 white(){
    return mix(vec3(1.,.915,.819),vec3(.82,.91,1.),night);
  }
`
const metal=light+`
  uniform float grain;
  void main(){
    vec3 n=normalize(N),v=normalize(V),r=reflect(-v,n);
    float f=1.-clamp(dot(n,v),0.,1.);
    float area=.12+.37*smoothstep(-.35,.55,r.y);
    float wall=.16+.18*(.5+.5*cos(10.*(r.x+r.z*.82)));
    float comb=1.-smoothstep(.041,.12,abs(dot(r,vec3(.227,.953,-.196))-.376));
    float lathe=length(P.xy)*14810.;
    float satin=1.+grain*(.037*cos(lathe)*(1.-smoothstep(.9,2.4,fwidth(lathe)))+
        .034*(fract(43758.54*sin(dot(floor(P.xy*5050.),vec2(3.22,17.28))))-.5));
    vec3 gloss=white()*(.56*pane(r)+.55*strip(r)+.47*comb+.224*f*f);
    vec3 outColor=tint*((area*.58+wall)*satin+gloss);
    if(grain>.5&&P.z<-.007&&n.z>.0){
      float end=max(0.,abs(P.x)-.27*printSize.x);
      float bar=length(vec2(end,P.y+.002));
      vec2 tab=abs(vec2(abs(P.x)-.27*printSize.x,P.y+.0009))-.5*vec2(.0101,.015);
      outColor*=1.-.31*exp(-bar*333.)-.43*exp(-length(max(tab,0.))*545.);
    }
    if(lift<1.){
      vec3 fieldAtRim=lighting(vec2(.5,.5),n);
      vec3 lightTint=mix(vec3(.67,.73,.87),vec3(.92,.795,.67),min(1.,1.-night+lamp));
      vec3 soft=white()*(.08+.13*smoothstep(-.5,.68,r.y)+.05*area);
      vec3 rested=mix(tint,vec3(.86,.74,.62),.32)
        *(lightTint*(.065+.14*area+.12*wall)+.19*fieldAtRim+soft)
        +min(gloss,vec3(.72))*.09*lightTint;
      rested*=clamp(.17+dot(fieldAtRim,vec3(.38,.68,.12)),.16,.98);
      outColor=mix(rested,outColor,smoothstep(0.,.84,lift));
    }
    gl_FragColor=vec4(outColor,1.);
    #include <colorspace_fragment>
  }`
const printFace=light+`
  uniform sampler2D artwork;
  uniform vec4 crop;
  uniform float cleanShadow,kind;
  void main(){
    vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.),v=normalize(V),r=reflect(-v,n);
    vec2 uv=P.xy/printSize+.5;
    vec4 tex=texture2D(artwork,crop.xy+crop.zw*clamp(uv,0.,1.));
    vec3 base=tex.rgb;
    float a=tex.a;
    if(kind<.5){
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))discard;
      if(cleanShadow>.5)a=smoothstep(.77,.94,a);
      if(a<.40)discard;
      if(!gl_FrontFacing)base=base*.90+.036;
    }else{
      // Pastel enamel behind the image and a thin printed keyline inside.
      vec2 d=min(uv,1.-uv);
      float frame=1.-smoothstep(.00026,.00127,min(d.x*printSize.x,d.y*printSize.y));
      vec3 enamel=mix(tint,vec3(.997,.94,.87),.26+.35*uv.y);
      base=mix(enamel,base,a);
      if(kind>1.5)base=mix(base,vec3(.965,.855,.675),.60*frame);
    }
    float ndv=clamp(dot(n,v),0.,1.);
    float fres=pow(1.-ndv,4.);
    vec3 booth=lighting(uv,n);
    vec3 c=base*booth;
    if(kind>.5&&kind<1.5){
      float radius=length(2.*uv-1.);
      float rim=smoothstep(.938,1.,radius);
      float glow=pow(max(0.,dot(r,normalize(vec3(-.25,.32,.94)))),85.);
      // Match the fitted shelf ink, then return to clean paper in the hand.
      vec3 density=pow(max(base,vec3(0.)),vec3(1.09));
      float gray=dot(density,vec3(.2126,.7152,.0722));
      vec3 ink=mix(vec3(gray),density,.83);
      float shadow=1.-smoothstep(.025,.85,lift);
      vec3 onShelf=ink*booth*.806;
      #ifdef TONE_MAPPING
        onShelf=toneMapping(onShelf);
      #endif
      c=mix(c,onShelf,shadow);
      c*=1.-.115*rim;
      float exposure=mix(1.,clamp(dot(booth,vec3(.25,.63,.12)),.07,.55),shadow);
      c+=white()*(.013+.096*pane(r)+.159*glow+.079*strip(r)+.41*fres+.08*rim)
        *(.46+.54*lift)*exposure;
      // The convex sleeve reflects a broad, warm LED strip. Keep the faint
      // milky scatter strongest in the dark ink and under grazing light.
      float spread=exp(-19.*pow(abs(.20*r.x+r.y-.48),2.));
      float low=(1.-smoothstep(.05,.39,uv.y))*(.36+.64*radius);
      vec3 opal=vec3(.96,.84,.68)*lamp*vec3(.036+.054*spread+.055*low);
      vec3 sky=mix(vec3(.043,.022,.013),vec3(.004,.008,.015),night);
      c+=shadow*(opal+sky)*(.98-.64*gray);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`
const acrylic=light+`
  uniform sampler2D roomBuffer;
  uniform vec2 pixel;
  uniform float handMix,thickness,foot;
  void main(){
    vec3 v=normalize(V),n=normalize(N);
    float cosine=clamp(dot(v,n),0.,1.);
    vec3 r=reflect(-v,n);
    float f=.04+.96*pow(1.-cosine,4.);
    // Refraction through PMMA, n = 1.49. The previous room resolve contains
    // no hand mesh. Only sample it where the actual cut edge exposes it.
    vec3 bent=refract(-v,n,1./1.49);
    vec3 face=normalize(cross(dFdx(P),dFdy(P)));
    float edge=smoothstep(.01,.57,1.-abs(mix(face.z,face.y,min(1.,foot))));
    float streak=.87*pane(r)+.64*strip(r);
    float rim=edge*(.33+.43*streak)+f*(.28+.34*streak);
    vec3 reflected=white()*(.32+.57*streak+.18*max(n.y,0.))+.092*tint;
    reflected*=mix(.38+.29*lamp+.29*(1.-night),1.,lift);
    float alpha=clamp(.051+.14*streak+rim,0.,.89);
    if(foot>1.5){
      float darkSeat=1.-smoothstep(.002,.006,P.y);
      vec3 shelf=lighting(vec2(.5,.04),n);
      vec3 enamel=vec3(.35,.39,.43)*shelf+.05*vec3(.72,.86,.92);
      reflected=mix(reflected,enamel,.67+.19*darkSeat);
      reflected+=.17*streak*white();
      alpha=min(.81,.37*alpha+.31*edge+.16*darkSeat);
    }
    gl_FragColor=vec4(reflected,alpha);
    #include <colorspace_fragment>
    if(handMix>0.&&edge>.01){
      vec2 offset=(bent.xy+v.xy)*thickness*pixel;
      vec2 at=gl_FragCoord.xy*pixel;
      vec3 through=texture2D(roomBuffer,clamp(at+offset,vec2(.002),vec2(.998))).rgb;
      float k=.77*handMix*edge;
      vec3 distorted=mix(through*vec3(.79,.83,.84),gl_FragColor.rgb,.15+.54*alpha);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,distorted,k);
      gl_FragColor.a=mix(alpha,1.,k);
    }
  }`

// Image contour samples are row bounds from bottom to top. Round sharp
// changes by less than a millimetre while keeping the routed margin.
function dieLine(T,pose){
  const {width:w,height:h,contour}=pose
  const rows=contour.map(([a,b,y])=>[(a-.5)*w,(b-.5)*w,(y-.5)*h])
  const poly=[]
  for(const side of [1,0]){
    const line=side?rows:[...rows].reverse()
    for(let j=0;j<line.length;j++){
      const prev=line[Math.max(0,j-1)],next=line[Math.min(line.length-1,j+1)],cur=line[j]
      const correction=(prev[side]+next[side]-2*cur[side])*.225
      const x=cur[side]+Math.max(-.00071,Math.min(.00071,correction))
      poly.push(new T.Vector2(x,cur[2]))
    }
  }
  return new T.Shape(poly)
}

function rounded(T,w,h,r){
  const p=new T.Shape(),x=w/2,y=h/2
  p.moveTo(-x+r,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
   .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y)
   .lineTo(-x+r,y).quadraticCurveTo(-x,y,-x,y-r)
   .lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y)
  return p
}

function nameplate(T,pose,color){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')
  const bg=g.createLinearGradient(39,328,369,172)
  bg.addColorStop(0,color);bg.addColorStop(1,'#403036')
  g.fillStyle=bg;g.fillRect(0,0,512,512)
  g.translate(256,256);g.strokeStyle='#ffdda5'
  for(const r of [212,218]){
    g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.lineWidth=r===218?2:1;g.stroke()
  }
  g.textAlign='center';g.fillStyle='#fff0d8';g.font='bold 28px Georgia'
  g.fillText(pose.name.split('').join(' '),0,158,245)
  for(let i=0;i<24;i++){
    g.rotate(Math.PI/12)
    if(!i||i===1||i===11||i===12||i===23)continue
    g.fillRect(-1.75,193,3.5,3.5)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

export function collectiblePrograms(T){
  return [metal,metal,printFace,printFace,acrylic].map((fragmentShader,j)=>({
    instance:j===1,shader:{vertexShader:vertex,fragmentShader,toneMapped:j===2,
      side:j===3?T.DoubleSide:T.FrontSide,transparent:fragmentShader===acrylic}
  })).concat({material:new T.MeshBasicMaterial({map:new T.Texture(),side:T.DoubleSide,toneMapped:false})})
}

export function createCollectible(ctx,pose,map){
  const {THREE:T,lightUniforms:l}=ctx
  const {width:w,height:h,kind}=pose
  const stand=kind==='stands',badge=kind==='badges',socket=pose.socket
  const index=Number(pose.hotspot.slice(-2))-1
  const root=new T.Group()
  root.name='Collector · '+pose.hotspot
  const V=(x,y,z)=>new T.Vector3(x,y,z)
  const gold='#efba74',silver='#eaf2fa',smoke='#504b53'
  const colour=stand?
    ['#7b5b48','#b55054','#405374','#a45d77','#7895af','#b77155','#3c4c6c','#a45d77'][index]:
    badge?'#ffede8':['#a2bbb2','#f9e0bb','#efebe4'][index]
  const lift={value:0},buffer={value:null},pixel={value:new T.Vector2()},handMix={value:0}
  const common={lift,night:l.night,lamp:l.lamp,gal:l.gal,crt:l.crt,
    field:{value:new Float32Array(pose.irradiance.flat(2))},printSize:{value:new T.Vector2(w,h)}}
  const materials=new Map(),geo=new Set(),localMaps=[]
  let cradle,portrait
  const hardware=[]
  function finish(type,color=colour){
    const key=type+color
    if(materials.has(key))return materials.get(key)
    const crystal=type==='glass'||type==='base'||type==='cradle',print=type==='print'
    const uniforms={...common,tint:{value:new T.Color(color)}}
    if(crystal)Object.assign(uniforms,{roomBuffer:buffer,pixel,handMix,thickness:{value:stand?39:58},foot:{value:type==='cradle'?2:+(type==='base')}})
    if(type==='cradle')Object.assign(uniforms,{lift:{value:0},handMix:{value:0}})
    if(print)Object.assign(uniforms,{artwork:{value:map},crop:{value:new T.Vector4(...pose.crop)},
      kind:{value:stand?0:badge?1:2},cleanShadow:{value:+(pose.profile==='kimi')}})
    if(!crystal&&!print)uniforms.grain={value:+(type==='brushed')}
    const m=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:print?printFace:crystal?acrylic:metal,
      transparent:crystal,depthWrite:!crystal,side:print&&!badge?T.DoubleSide:T.FrontSide,
      toneMapped:print&&badge,uniforms})
    materials.set(key,m)
    return m
  }
  function part(name,geometry,mat,x=0,y=0,z=0){
    const o=new T.Mesh(geometry,mat)
    geo.add(geometry);o.position.set(x,y,z);o.name=name;root.add(o)
    if(mat.transparent)o.renderOrder=6
    return o
  }
  const polish=finish('metal',silver),brass=finish('metal',gold),black=finish('metal',smoke)
  const film=finish('print')
  function ring(name,x,y,z,r,d,m){
    return part(name,new T.TorusGeometry(r,d,10,r>.024?100:36),m,x,y,z)
  }
  function wire(name,points,d,m){
    const curve=new T.CatmullRomCurve3(points,false,'centripetal')
    return part(name,new T.TubeGeometry(curve,Math.max(12,points.length*3),d,10,false),m)
  }
  function acrylicSlab(shape,d,z,bevel){
    const geometry=new T.ExtrudeGeometry(shape,{steps:1,curveSegments:12,
      depth:d-2*bevel,bevelSize:bevel,bevelSegments:3,bevelThickness:bevel})
    // The lathed cut line is only 0.4 mm wide and catches the light even
    // when the clear slab is being held square to the eye.
    const outline=shape.getPoints(12).map(p=>V(p.x,p.y,z-.0002))
    if(outline[0].equals(outline.at(-1)))outline.pop()
    const path=new T.CatmullRomCurve3(outline,true,'centripetal')
    const tube=new T.TubeGeometry(path,stand?768:172,.00023,6,true)
    const lip=part('Buffed rim',tube,finish('glass','#e6ffff'))
    lip.renderOrder=7
    return part('Polished edges · PMMA',geometry,finish('glass',silver),0,0,z-d+bevel)
  }
  if(stand){
    const shape=dieLine(T,pose)
    acrylicSlab(shape,.00292,.00039,.00043)
    part('Two-sided UV ink',new T.ShapeGeometry(shape),film)
    const r=pose.radius,y=-h*.5
    const base=part('Clear circular plinth',new T.CylinderGeometry(r-.0006,r,.0107,100),finish('base',silver),0,y-.006,0)
    base.renderOrder=4
    ring('Polished foot',0,y-.009,0,r-.00022,.00062,polish).rotation.x=Math.PI/2
    ring('Gold inlay',0,y-.0015,0,r-.0078,.00076,brass).rotation.x=Math.PI/2
    const printed=nameplate(T,pose,colour)
    localMaps.push(printed)
    const disk=new T.MeshBasicMaterial({map:printed,side:T.DoubleSide,toneMapped:false})
    materials.set('name',disk)
    part('Inscribed base',new T.CircleGeometry(r-.004,96),disk,0,y-.00265,0).rotation.x=-Math.PI/2
    part('Enamel base',new T.CylinderGeometry(r-.004,r-.004,.004,96),finish('metal',colour),0,y-.005,0)
    const foot=((pose.contour[0][0]+pose.contour[0][1])*.5-.5)*w
    part('Recessed tenon',new T.BoxGeometry(.036,.0026,.0065),black,foot,y-.001,0)
    for(const s of [-1,1]){
      part('Brass locating screw',new T.CylinderGeometry(.0021,.0021,.0027,24),brass,r*.58*s,y-.001,0)
    }
  }else if(badge){
    const r=w*.5
    const profile=[[0,-.0076],[r*.73,-.0076],[r*.78,-.0078],[r*.81,-.0083],[r*.858,-.0083],
      [r*.883,-.0079],[r-.002,-.0079],[r,-.0088],[r+.0012,-.0091],[r+.00255,-.0083],
      [r+.0035,-.0069],[r+.00395,-.003],[r+.0036,-.001],[r+.003,.00023],[r,.00076],[0,.0002]]
    const metalFace=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),112)
    metalFace.rotateX(Math.PI/2)
    part('Spun tin back and rolled lip',metalFace,finish('brushed','#d7d4cf'))
    const seam=ring('Crimp seam',0,0,-.0086,r-.00057,.00071,black)
    ring('Steel bezel',0,0,.0003,r+.0014,.00166,index%2?brass:polish)
    const capRim=ring('Cap edge',0,0,.00086,r-.00036,.00039,polish)
    const dome=new T.RingGeometry(0,r,128,18)
    const p=dome.attributes.position,n=dome.attributes.normal
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),u=x/r,v=y/r
      p.setZ(i,.00525-.00452*(u*u+v*v))
      const norm=V(.00904*u/r,.00904*v/r,1).normalize()
      n.setXYZ(i,norm.x,norm.y,norm.z)
    }
    portrait=part('Domed PET portrait',dome,film)
    const grip=root.children.length
    // Spring pin: the exposed bar folds around a helix, seats inside a
    // hooked catch and locks into two pressed tabs riveted to the back.
    const x=r*.54
    for(const s of [-1,1]){
      part('Anchor plate',new T.BoxGeometry(.0101,.015,.0018),polish,s*x,0,-.00812)
      for(const t of [-1,1])part('Pressed rivet',new T.SphereGeometry(.00135,16,8),black,s*x,.005*t,-.009).scale.z=.4
    }
    const helix=[]
    for(let k=0;k<=38;k++){
      const a=k*Math.PI/8
      helix.push(V(-x+.0032*Math.sin(a),.0038-.000183*k,-.01345+.0032*Math.cos(a)))
    }
    wire('Pin return spring',helix,.00073,polish)
    wire('Fastening pin',[V(-x-.0032,-.0031,-.0151),V(-x+.003,-.0024,-.016),
      V(.001,-.0003,-.01585),V(x+.003,0,-.0146)],.00082,polish)
    wire('Throat',[V(x,-.003,-.0086),V(x,-.0033,-.0142),V(x,-.0027,-.0163),V(x,0,-.0172),
      V(x,.0027,-.0162),V(x,.0029,-.0139)],.00138,polish)
    wire('Fixed pin rail',[V(-x,.0037,-.0102),V(0,.003,-.0097),V(x+.001,.003,-.0092)],.00085,polish)
    if(socket){
      // Keep one physical object. Only cull the unseen rear hardware until
      // the tin starts to leave its seat; it stays part of the same mesh tree.
      hardware.push(seam,capRim,...root.children.slice(grip))
      for(const part of hardware)part.visible=false
      const bed=cradleGeometry(T,pose)
      geo.add(bed)
      cradle=new T.Mesh(bed,finish('cradle',silver))
      cradle.name='PMMA badge cradle · '+pose.hotspot
      cradle.rotation.y=Math.PI/2
      cradle.position.set(pose.center[0],socket.step,pose.center[2])
      cradle.renderOrder=4
      ctx.scene.add(cradle)
    }
  }else{
    const body=rounded(T,w+.009,h+.024,.0055)
    const hole=new T.Path()
    hole.absarc(0,h*.5+.006,.0046,0,Math.PI*2,true)
    body.holes.push(hole)
    acrylicSlab(body,.0068,.0008,.00067)
    part('Enamel charm',new T.ShapeGeometry(rounded(T,w,h,.0014),12),film)
    const top=h*.5+.006
    ring('Eyelet',0,top,.00046,.0048,.00099,polish)
    ring('Split ring',0,top+.007,-.002,.0091,.0009,polish).rotation.y=1.34
    const beads=26
    const strand=[]
    for(let i=0;i<=beads;i++){
      const a=i/beads*Math.PI*2
      strand.push(V(.012*Math.sin(a),top+.017-.012*Math.cos(a),-.002+.004*Math.sin(a)))
    }
    wire('Ball chain core',strand,.00043,polish)
    const ballGeometry=new T.SphereGeometry(.00161,16,12)
    const links=new T.InstancedMesh(ballGeometry,polish,beads)
    for(let i=0;i<beads;i++)links.setMatrixAt(i,new T.Matrix4().setPosition(strand[i]))
    links.name='Ball links';root.add(links);geo.add(ballGeometry)
    const ferrule=part('Chain fastener',new T.CylinderGeometry(.002,.002,.006,24),brass,0,top+.029,-.002)
    ferrule.rotation.z=Math.PI/2
    for(const s of [-1,1]){
      part('Inlaid line',new T.CylinderGeometry(.00044,.00044,h+.003,12),brass,s*(w*.5+.002),0,.00037)
    }
  }
  root.userData.bindCollectibleGlass=(texture,width,height,weight)=>{
    buffer.value=texture;pixel.value.set(1/width,1/height);handMix.value=weight
  }
  return {root,portrait,cradle,
    setInk(map){film.uniforms.artwork.value=map},
    progress(t){
      lift.value=t
      if(t<.248){handMix.value=0;buffer.value=null}
      if(hardware.length&&hardware[0].visible!==(t>0))for(const part of hardware)part.visible=t>0
    },
    dispose(){
      root.removeFromParent()
      cradle?.removeFromParent()
      for(const o of root.children)if(o.isInstancedMesh)o.dispose()
      for(const g of geo)g.dispose()
      for(const m of materials.values())m.dispose()
      for(const map of localMaps)map.dispose()
      buffer.value=null;root.clear()
    }
  }
}
