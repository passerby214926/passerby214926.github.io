import {deskProbe} from './inspect-probes.js?v=8.7b18'
import {tuning} from './receiver-tuning.js?v=8.7b18'
// The paired LCD textures are in image-space UV0, like the exported glTF.
function standby(T,key){
  const c=document.createElement('canvas')
  c.width=512;c.height=320
  const g=c.getContext('2d')
  const rect=(x,y,w,h,col)=>{g.fillStyle=col;g.fillRect(x,y,w,h)}
  const text=(s,x,y,font,col,align='center')=>{
    g.textAlign=align;g.fillStyle=col;g.font=font;g.fillText(s,x,y)
  }
  function poly(col,pts){
    g.beginPath()
    for(const [x,y] of pts)g.lineTo(x,y)
    g.closePath();g.fillStyle=col;g.fill()
  }
  if(key==='upper'){
    const sky=g.createLinearGradient(0,0,0,320)
    ;['#366698','#df9391','#ffd38a','#4a7292'].forEach((color,i)=>sky.addColorStop(i/3,color))
    rect(0,0,512,320,sky)
    g.beginPath();g.arc(379,144,36,0,2*Math.PI);g.fillStyle='#ffeda2';g.fill()
    poly('#836e87',[[0,126],[100,169],[155,171],[240,193],[380,188],[464,171],[512,146],[512,225],[0,225]])
    poly('#344768',[[0,163],[60,172],[80,189],[150,187],[160,201],[250,211],[432,211],[512,190],[512,256],[0,256]])
    const sea=g.createLinearGradient(0,207,0,320)
    sea.addColorStop(0,'#eebd8c');sea.addColorStop(.34,'#a07d85');sea.addColorStop(1,'#364b71')
    rect(0,207,512,113,sea)
    for(let i=0;i<79;i++){
      const k=(i*79)%90
      rect(366+Math.round(57*Math.sin(i)*(k/90+.4)),208+k,6+i%25,1+i%3,'#ffde9996')
    }
    const dark='#263350'
    rect(428,115,17,89,dark);rect(433,107,7,8,'#ffe589')
    rect(420,113,34,5,dark);rect(424,102,25,5,dark)
    poly(dark,[[416,205],[425,190],[446,187],[461,177],[499,179],[512,170],[512,228],[434,212]])
    text('夏 影',185,132,'bold 73px SimSun,serif','#fffade')
    text('N A T S U K A G E',185,164,'italic bold 18px Georgia','#fffade')
    text('08.23     /     18:26',256,285,'bold 19px monospace','#fff6d8')
  }else{
    rect(0,0,512,320,'#efe5ce')
    for(let i=0;i<512;i+=25)rect(i,0,1,320,'#a89f8852')
    for(let i=0;i<320;i+=25)rect(0,i,512,1,'#a89f8852')
    rect(0,0,512,47,'#396268')
    text('NATSU   /   Pocket',23,32,'bold 20px monospace','#fff4dc','left')
    for(let i=0;i<4;i++)rect(444+i*12,15,8,17,i===3?'#86a5a1':'#f8e1a5')
    poly('#497379',[[199,137],[256,74],[314,137]])
    poly('#e1935e',[[256,74],[314,137],[257,137]])
    poly('#2d5264',[[175,125],[255,147],[338,125],[299,176],[210,176]])
    poly('#599996',[[175,125],[255,147],[298,176],[210,176]])
    for(let i=0;i<3;i++)rect(182+Math.sin(i*4)*18,185+i*6,145-i*18,2,'#7da4a2')
    text('海 边 手 记',256,247,'bold 34px SimSun,serif','#203d54')
    text('·   S T A N D B Y   ·',256,282,'bold 17px monospace','#8a5245')
  }
  for(let y=1;y<320;y+=3)rect(0,y,512,1,'#2e1d3417')
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.flipY=false
  return map
}

const probeShader=`
uniform float iqNight,iqLamp,iqCrt,iqGal,iqLift;
uniform sampler2D iqProbe;
uniform vec4 iqRect;
uniform vec2 iqDrape,iqSlope;
uniform float iqDesk,iqPulse;
vec3 leaf(vec2 ij,float index){
  vec3 t=texture2D(iqProbe,vec2(ij.x,(index+ij.y)/6.)).rgb;
  return 4.*t*t;
}
vec3 support(vec3 pos){
  vec2 plane=(pos.xz-iqRect.xy)/iqRect.zw;
  vec2 ij=clamp(plane+.5,.06251,.93749);
  // Remap the stored six passes with the same curtain gate as the panorama.
  float through=1.-iqNight;
  if(through>.0001&&iqDrape.x+iqDrape.y>.0001){
    vec2 onGlass=pos.xy+iqSlope*(pos.z+1.78);
    float covered=max((1.-smoothstep(-.071,.071,onGlass.x+.8254*(1.-iqDrape.x)))*smoothstep(.0,.17,iqDrape.x),
        smoothstep(-.071,.071,onGlass.x-.8254*(1.-iqDrape.y))*smoothstep(.0,.17,iqDrape.y));
    float beam=(1.-smoothstep(1.25,1.51,abs(onGlass.x)))*(1.-smoothstep(.54,.76,abs(onGlass.y-1.51)));
    through*=1.-.0675*(iqDrape.x+iqDrape.y)-.375*covered*beam;
  }
  vec3 L=leaf(ij,0.)+through*leaf(ij,1.)+iqNight*leaf(ij,2.)
      +iqLamp*leaf(ij,3.)+iqCrt*leaf(ij,4.)+iqGal*leaf(ij,5.);
  // Follow the warm/cool balance of the displayed wood at the same position.
  float luma=dot(L,vec3(.2126,.7152,.0722));
  vec3 d=L*vec3(.99,.985,1.)+(1.-smoothstep(.016,.206,luma))*(luma*vec3(.048,.049,.245)-.053*L);
  d+=smoothstep(.09,.94,luma)*(1.-smoothstep(1.85,5.,luma))*L*vec3(.114,.040,-.061);
  vec3 m=L*mix(vec3(.883,.979,1.128),vec3(1.108,1.018,.916),smoothstep(-.28,.4,(L.r-L.b)/(.055+luma)));
  // The vertical face of the two receivers sits in front of the recess.
  // Compensate for the lip above the wooden sample with its sky visibility.
  vec3 planeGain=mix(vec3(2.25,2.95,3.35),vec3(.849,.855,.829),iqDesk);
  return mix(d,m,iqNight)*planeGain;
}
`
const shade=`
  vec3 n=inverseTransformDirection(normal,viewMatrix);
  vec3 v=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 r=reflect(-v,n);
  vec3 p=cameraPosition-v*length(vViewPosition);
  float rim=pow(clamp(1.-dot(n,v),0.,1.),3.);
  vec3 sky=normalize(vec3(.03,1.45,-1.8)-p);
  vec3 bulb=normalize(vec3(-.709,1.16,-1.156)-p);
  vec3 lamp=vec3(1.,.605,.32);
  vec3 hand=mix(vec3(1.,.738,.563),vec3(.33,.393,.59),iqNight)+lamp*(.058+.154*iqLamp);
  float lifted=smoothstep(.10,.89,iqLift);
  vec3 field=mix(support(p),hand,lifted);
  // Both the diffuse term and the specular ceiling are tied to the same
  // probe. Nothing adds daylight in the dark, not even the PMREM probe.
  float top=max(0.,n.y);
  float up=clamp(.61+.40*top+.078*n.z,.29,1.);
  vec3 light=field*mix(up, .73+.22*top+.12*max(0.,normal.z),lifted);
  light*=.89+.11*max(0.,dot(normal,normalize(vec3(.42,.77,.51))));
  float gloss=1.-clamp(roughnessFactor,.06,.96);
  float broad=pow(max(0.,dot(r,sky)),mix(5.,28.,gloss));
  float spot=pow(max(0.,dot(r,bulb)),mix(7.,83.,gloss));
  float soft=.5+.5*cos(dot(r,vec3(7.13,15.9,-4.16)));
  float slot=round(iqPrint.z)-1.;
  vec2 coords=iqPrint.xy;
  vec2 loc=(clamp(coords,.003,.997)+vec2(mod(slot,2.),floor(slot*.5)))*vec2(.5,.25);
  vec4 ink=texture2D(iqMarks,loc);
  if(slot<0.||abs(iqPrint.z-slot-1.)>.0002||any(greaterThan(abs(coords-.5),vec2(.5))))ink.a=0.;
  float ao=1.;
  #ifdef USE_COLOR
    ao=clamp(vColor.r,.16,1.);
  #endif
  float micro=1.-smoothstep(.00012,.0015,length(fwidth(iqSpace)));
  float grain=fract(sin(dot(floor(iqSpace.xy*3850.+iqSpace.z*3300.),vec2(23.34,73.61)))*3421.)-.5;
  vec3 pigment=mix(diffuseColor.rgb/ao,ink.rgb,ink.a)*(1.+.082*grain*micro);
  #ifdef USE_AOMAP
    ao*=mix(1.,texture2D(aoMap,vAoMapUv).r,.61);
  #endif
  float sweep=pow(max(0.,1.-2.7*abs(dot(r,vec3(.69,.38,-.87))-.22)),2.);
  float lobe=(.52*broad*(1.-.81*iqNight)+.63*spot*iqLamp+.20*sweep+.14*rim)*gloss;
  vec3 spec=pigment*field*(.129+.33*soft+.92*pow(soft,6.)+.37*rim+.14*n.y);
  vec3 env=min(reflectedLight.indirectSpecular,vec3(1.55));
  outgoingLight=mix(light*pigment,spec,metalnessFactor)
       +field*(lobe*(.12+.83*metalnessFactor+.184*gloss)+(.008+.047*gloss)*rim)
       +field/(1.+field)*env*(.12+.52*metalnessFactor)+totalEmissiveRadiance;
  #ifdef USE_CLEARCOAT
    outgoingLight+=field/(1.+field)*(.036*rim+.065*lobe);
  #endif
  #ifdef TUNING_GLASS
    outgoingLight+=field*(.051+.352*sweep+.11*rim)+iqPulse*vec3(.24,.129,.027);
  #endif
  #ifdef SMOKE_PC
    outgoingLight+=field*(.061+.27*sweep+.14*rim);
  #endif
  outgoingLight*=pow(ao,1.26);
`


export function finishObject(ctx,root,part,printing){
  const T=ctx.THREE,u=ctx.lightUniforms
  const lift={value:0},lcd={value:0}
  const desk=part.id==='nds'||part.id==='notebook'
  const probe=deskProbe(T,part.id)
  const tune=part.id==='pocketRadio'?tuning(ctx,root.getObjectByName('mintRadio')):null
  const uniforms={iqMarks:{value:printing.atlas},iqNight:u.night,iqCrt:u.crt,iqLamp:u.lamp,iqGal:u.gal,
    iqLift:lift,iqProbe:{value:probe.map},iqRect:{value:probe.rect},iqDrape:u.curtains,iqSlope:u.sunSlope,
    iqDesk:{value:desk?1:0},iqPulse:tune?.pulse??{value:0},iqNeedle:tune?.needle??{value:0}}
  const screens={},originals=new Map(),copies=new Map()
  root.traverse(o=>{
    if(!o.isMesh)return
    const old=o.material
    originals.set(o,old)
    printing.uv(part,o)
    if(copies.has(old)){o.material=copies.get(old);return}
    const m=o.material=old.clone()
    copies.set(old,m)
    const key=Object.keys(part.screens||{}).find(k=>m.name===part.screens[k].material)
    if(key){
      m.toneMapped=false
      const texture=standby(T,key)
      m.map=texture
      screens[key]={node:o,material:m,texture,meta:part.screens[key]}
      m.customProgramCacheKey=()=> 'natsu-inspect-display1'
      m.onBeforeCompile=s=>{
        Object.assign(s.uniforms,uniforms);s.uniforms.glow=lcd
        s.fragmentShader=probeShader+'uniform float glow;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec2 uvp=vMapUv;
          vec3 panel=texture2D(map,uvp).rgb;
          float spec=.018+.029*pow(.5+.5*normal.x,2.)+.04*smoothstep(.12,.35,uvp.y-.4*uvp.x);
          vec3 pos=cameraPosition-inverseTransformDirection(normalize(vViewPosition),viewMatrix)*length(vViewPosition);
          vec3 surround=support(pos);
          vec3 glimmer=surround*vec3(.013,.023,.043)+spec*.14*sqrt(surround);
          outgoingLight=mix(glimmer,1.02*panel+vec3(spec*.33),glow);
          #include <opaque_fragment>`)
      }
    }else{
      if(m.name==='C60 / clear edge'){
        m.transparent=true;m.depthWrite=false;m.opacity=.17;m.side=T.FrontSide
      }
      if(m.name==='Pocket power')m.emissive.setRGB(.18,.66,.06)
      const radio=tune&&['SR-8 / enamel index','SR-8 / piping'].includes(m.name)
      if(radio)m.defines={...m.defines,[m.name.endsWith('index')?'RADIO_INDEX':'RADIO_KNOB']:1}
      if(m.name==='SR-8 / crystal')m.defines={...m.defines,TUNING_GLASS:1}
      if(m.name==='C60 / clear edge'||m.name==='C60 / window')m.defines={...m.defines,SMOKE_PC:1}
      m.customProgramCacheKey=()=> 'natsu-inspect-satin18'
      m.onBeforeCompile=s=>{
        Object.assign(s.uniforms,uniforms)
        s.vertexShader='uniform float iqNeedle;attribute vec3 printCoord;varying vec3 iqPrint;varying vec3 iqSpace;\n'+
          s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
            iqPrint=printCoord; iqSpace=position;
            #ifdef RADIO_INDEX
              if(position.x<-.026)transformed.z+=iqNeedle;
            #endif
            #ifdef RADIO_KNOB
              if(position.x<-.036&&position.z>.031){
                vec2 center=vec2(-.0376,.04764);
                float angle=iqNeedle*89.;
                float c=cos(angle),s=sin(angle);
                transformed.yz=center+mat2(c,s,-s,c)*(position.yz-center);
              }
            #endif`)
        s.fragmentShader=probeShader+'uniform sampler2D iqMarks; varying vec3 iqPrint; varying vec3 iqSpace;\n'+
          s.fragmentShader.replace('#include <opaque_fragment>',shade+'\n#include <opaque_fragment>')
      }
    }
    m.needsUpdate=true
  })

  // Diffuse contact fades immediately on lift. Never burn the footprint into
  // the room texture, even on the dark console shelf.
  const bounds=new T.Box3().setFromObject(root,true)
  const c=bounds.getCenter(new T.Vector3())
  const sizes={nds:[.194,.098],notebook:[.155,.171],cassette:[.09,.14],pocketRadio:[.051,.137]}
  const [w,d]=sizes[part.id]
  const floor=new T.ShaderMaterial({
    uniforms:{opacity:{value:1},span:{value:new T.Vector2(w,d)},radius:{value:part.id==='nds'?.008:.0021}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;uniform vec2 span;void main(){
      q=(uv-.5)*(span+.088);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 q;uniform float radius,opacity;uniform vec2 span;
    float edge(vec2 xy){
      vec2 a=abs(xy)-.5*span+radius;
      return length(max(a,vec2(0.)))+min(max(a.x,a.y),0.)-radius;
    }
    void main(){
      float contact=1.-smoothstep(-.003,.003,edge(q));
      float ambient=1.-smoothstep(-.008,.011,edge(q));
      float penumbra=1.-smoothstep(-.010,.028,edge(q-vec2(.004,.006)));
      gl_FragColor=vec4(.013,.009,.012,opacity*(.30*contact+.26*ambient+.30*penumbra));
    }`})
  const contact=new T.Mesh(new T.PlaneGeometry(w+.088,d+.088),floor)
  contact.position.set(c.x,desk?.73476:.34563,c.z)
  if(part.id==='nds'){
    const [x,,z]=part.pivot
    contact.position.set(x+.015,.73476,z+.046)
  }
  contact.rotation.order='YXZ';contact.rotation.x=-Math.PI*.5
  if(desk)contact.rotation.y=part.id==='nds'?Math.PI*.1:Math.PI*14/180
  contact.renderOrder=-2;contact.raycast=()=>{}
  ctx.scene.add(contact)
  return {screens,tune,progress:t=>{
    lift.value=t;lcd.value=Math.max(0,Math.min(1,(t-.2)*2.55))
    floor.uniforms.opacity.value=Math.pow(1.-t,7.)
    contact.visible=t<.63
  },dispose(){
    probe.map.dispose()
    contact.removeFromParent();contact.geometry.dispose();floor.dispose()
    for(const [node,m] of originals)node.material=m
    for(const m of copies.values())m.dispose()
    Object.values(screens).forEach(s=>s.texture.dispose())
  }}
}
