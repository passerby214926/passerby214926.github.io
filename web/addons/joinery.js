import {woodLight} from './joinery-probes.js?v=8.7b18'

// Project each drawer into across, height, rail coordinates. The cavity,
// screws and edge shadows follow the box, the shade of the cap does not.
const declarations=`
  varying vec3 stock;
  uniform vec3 woodProbe[6],rest,slideAt,stockBox,lane;
  uniform float dusk,studyLamp,monitor,prints,transom,season;
  uniform vec2 drape;
  float recess(float distance,float radius){
    return exp(-max(0.,distance)/radius);
  }
  float grainLobe(float x,float w){return exp(-x*x/(w*w));}
`
const common=`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 refl=reflect(-V,N);
  float nv=clamp(dot(V,N),0.,1.);
  float roughFilm=clamp(roughnessFactor,.28,.93);
  float fres=pow(1.-nv,4.);
  vec3 albedo=diffuseColor.rgb;
  float sun=(1.-dusk)*(1.-.104*(drape.x+drape.y));
  vec3 field=woodProbe[0]+sun*woodProbe[1]+dusk*woodProbe[2]+studyLamp*woodProbe[3]+monitor*woodProbe[4]+prints*woodProbe[5];
  float ao=1.,access=1.;
  vec3 light=field;
  float grainCoord=stock.x+stock.z;
  float polish=1.;
`
const drawer=`
  float reach=dot(stock,lane);
  float across=dot(stock,vec3(lane.z,0.,-lane.x));
  float y=stock.y;
  float travel=dot(slideAt-rest,lane);
  float extent=travel/stockBox.z;
  float sideDist=stockBox.x-abs(across);
  float topDist=stockBox.y-y;
  float floorDist=y-floorY;
  float aboveLip=reach+travel;

  // Calibrate using outgoing energy on the dark frame, not direct sun.
  // The drawer face is oiled elm. The inner boards catch more skylight.
  #ifdef USE_MAP
    albedo=mix(albedo,diffuse*.71,.165);
    albedo=mix(albedo,vec3(dot(albedo,vec3(.22,.68,.10))),.05);
  #endif
  light/=vec3(.239,.098,.049);
  float upwards=max(0.,N.y);
  float facing=max(0.,dot(N,lane));
  float rear=1.-smoothstep(-frontDepth-.002,-frontDepth+.003,reach);
  float topShade=recess(topDist,.024)*(1.-smoothstep(.002,.103,aboveLip));
  float mouth=smoothstep(-.048,.058,aboveLip);
  float cover=1.-smoothstep(-.075,.10,aboveLip-.31*topDist);
  float floorAO=recess(floorDist,.027);
  float cheekAO=recess(sideDist-lining,.021);
  float returnAO=recess(endDepth+reach-.014,.019);
  float seamAO=recess(-frontDepth-reach,.010);
  // Darken corners in the tangent planes, not an entire upright wall.
  float sideN=abs(dot(N,vec3(lane.z,0.,-lane.x)));
  float corner=cheekAO*(1.-sideN)+floorAO*(1.-abs(N.y))+
    (returnAO+seamAO)*(1.-abs(dot(N,lane)));
  float shell=rear*smoothstep(-.017,.0,sideDist);
  ao*=1.-.54*topShade;
  ao*=1.-.43*recess(min(sideDist,stockBox.y-abs(y)),.0055)*(1.-rear);
  ao*=1.-shell*min(.78,corner*.415);
  ao*=1.-.42*rear*floorAO*cheekAO;
  access=mix(1.,(.28+.72*mouth)*(.26+.74*(1.-cover)),rear);
  light*=mix(.85,1.15,clamp(.5+.5*y/stockBox.y,0.,1.));
  light*=mix(1.-sideBias,1.+sideBias,smoothstep(-stockBox.x,stockBox.x,across));
  light*=.71+.29*facing+.58*upwards;
  vec3 outside=woodProbe[0]+sun*woodProbe[1]+dusk*woodProbe[2]+studyLamp*woodProbe[3]+monitor*woodProbe[4]+prints*woodProbe[5];
  light+=extent*(.28*light+upwards*outside*vec3(2.8,6.7,11.5));
  light+=smoothstep(-.02,.20,aboveLip)*upwards*(sun*vec3(.080,.042,.026)+dusk*vec3(.005,.009,.028)+studyLamp*vec3(.062,.041,.026));
  if(reach>0. && reach<frontDepth+.014){
    float collar=length(vec2(abs(across)-screwX,y-screwY));
    float pull=length(vec2(max(0.,abs(across)-screwX),y-screwY+.014));
    if(hasPull>.5)ao*=(1.-.57*recess(collar-.010,.0055))*(1.-.25*recess(pull,.018));
    else {
      vec2 q=abs(vec2(across,y-.008))-vec2(min(stockBox.x-.008,.074),.024);
      if(reach<.0085)ao*=1.-.55*recess(length(max(q,0.)),.004);
    }
  }
  grainCoord=across;
  polish=.61+.39*mouth;
`
const entry=`
  vec3 worldPos=cameraPosition-V*length(vViewPosition);
  float foot=smoothstep(.025,.55,worldPos.y);
  float frame=smoothstep(.006,.114,min(worldPos.x-.292,1.329-worldPos.x));
  float rail=smoothstep(.00,.14,2.034-worldPos.y);
  float jamb=smoothstep(.000,.026,.261-abs(stock.x));
  float upright=abs(fract(stock.x/.07078)-.5)*.07078;
  float crossbar=abs(fract((stock.y+.001)/.18357+.5)-.5)*.18357;
  float rise=transom*exp(-2.75*pow(abs(worldPos.x-1.42),2.)-1.52*pow(abs(worldPos.y-1.03),2.));
  light+=vec3(.26,.099,.036)*rise;
  ao*=.59+.20*foot+.10*frame+.11*rail;
  ao*=.86+.14*jamb;
  float around=length(max(abs(stock.xy-vec2(.177,-.090))-vec2(.018,.064),0.));
  ao*=1.-.5*recess(around,.006);
  light*=.61+.39*max(0.,-N.z)+.19*max(0.,N.y);
  grainCoord=stock.y;
`
const paper=`
  float shadow=.53+.47*smoothstep(.001,.019,min(upright-.003,crossbar-.004));
  float backlight=.86+.14*cos(5.9*stock.y+1.24*stock.x);
  vec3 hallLamp=vec3(.12,.055,.018)*(.28+.49*dusk+.18*transom);
  // The paper sees a soft reflected corridor through the wooden lattice.
  // Direct room light only scatters at a very shallow angle.
  float thinness=clamp(1.6-albedo.r,.58,1.22);
  light=light*.83+hallLamp*(1.+.29*thinness)*backlight;
  ao*=shadow*(.91+.09*frame);
  polish=.095;
`
const exit=`
  vec3 result=albedo*light;
  vec3 tint=vec3(1.,.649,.372)*sun+vec3(.17,.27,.62)*dusk+vec3(.59,.31,.123)*studyLamp;
  vec3 env=min(reflectedLight.indirectSpecular,vec3(.9));
  if(metalnessFactor>.35){
    float rail=dot(refl,vec3(.41,.76,-.38));
    float glint=grainLobe(rail-.37,.029+roughFilm*.09)+.41*grainLobe(rail+.16,.065);
    float grain=sin(grainCoord*18210.+2.95*sin(stock.y*1081.))*(1.-smoothstep(.00010,.00044,fwidth(grainCoord)));
    float aged=.89+.07*cos(grainCoord*272.+1.7*cos(53.*stock.y))+.035*grain;
    vec3 edge=vec3(.122,.135,.167)*dusk+vec3(.57,.435,.33)*sun+studyLamp*vec3(.34,.20,.095);
    vec3 metal=albedo*(.29*light+(.135+1.08*glint+.44*fres)*edge)+env*.17;
    result=metal*aged;
  }else{
    float sheen=pow(max(0.,dot(refl,normalize(vec3(-.23,.57,-.81)))),14.);
    float lift=clamp(dot(light,vec3(.37,.51,.12)),0.,1.);
    result+=polish*(tint*(.016*sheen+.010*fres)*lift+env*.050*(.05+lift));
  }
  result*=max(.12,ao)*access;
  float luma=dot(result,vec3(.2126,.7152,.0722));
  float cool=1.-smoothstep(.016,.206,luma);
  vec3 late=result+cool*(luma*vec3(.048,.049,.245)-.053*result);
  float amber=smoothstep(-.28,.4,(result.r-result.b)/(.055+luma));
  vec3 midnight=result*mix(vec3(.883,.979,1.128),vec3(1.108,1.018,.916),amber);
  outgoingLight=mix(late,midnight,dusk);
  if(season>0.){
    float a=smoothstep(0.,.33,season)*(1.-smoothstep(.41,.84,season));
    float b=smoothstep(.32,.65,season)*(1.-smoothstep(.69,1.,season));
    outgoingLight*=vec3(1.)+a*vec3(.115,-.073,.132)+b*vec3(-.156,-.084,.327);
  }
`
const profile=`
  uniform float lining,frontDepth,endDepth,floorY,screwX,screwY,hasPull,sideBias;
`

export function joinery(T,root,lights,info,slide,coeffs){
  const door=!slide,kind=door?'door':info.id.replace(/\d+$/,'')
  const {quad:q,innerBounds:box,travel,axis}=info||{}
  const side=kind==='bedside',archive=kind==='archive'
  const samples=door?coeffs:Float32Array.from(woodLight[info.id],x=>x/1e5)
  const across=archive?2:0
  const half=door?0:Math.abs(q[0][across]-q[2][across])*.5
  const depth=door?0:Math.abs(archive?box.max[0]:side?box.min[2]:box.max[2])-.002
  const value=value=>({value})
  const uniforms={
    woodProbe:value(samples),dusk:lights.night,studyLamp:lights.lamp,monitor:lights.crt,prints:lights.gal,
    transom:lights.fxPaper||lights.lamp,season:lights.twilight,drape:lights.curtains
  }
  if(!door)Object.assign(uniforms,{
    rest:value(new T.Vector3(...info.closed)),slideAt:value(slide.position),
    stockBox:value(new T.Vector3(half,(q[0][1]-q[2][1])*.5,travel)),lane:value(new T.Vector3(...axis)),
    lining:value(half-box.size[across]*.5-.002),frontDepth:value(depth),
    endDepth:value(depth+box.size[archive?0:2]+.016),floorY:value(box.min[1]-.0005),
    hasPull:value(archive?0:1),screwX:value(side?0:.0651),screwY:value(side?0:.0214),
    sideBias:value(side?.31:archive?.075:.135)
  })
  const seen=new Set()
  root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    if(seen.has(m))return
    seen.add(m)
    if(m.map)m.map.anisotropy=6
    const type=m.userData.surface
    let body=drawer
    if(door){
      const details=type==='mulberry'?paper:type==='wood'?
        'ao*=1.-.42*recess(length(vec2(upright,crossbar)),.013);':''
      body=entry+details
    }
    m.customProgramCacheKey=()=>['joinery18',kind,type].join('/')
    m.onBeforeCompile=s=>{
      Object.assign(s.uniforms,uniforms)
      s.vertexShader='varying vec3 stock;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n stock=position;')
      s.fragmentShader=declarations+(door?'':profile)+s.fragmentShader.replace('#include <opaque_fragment>',
        common+body+exit+'\n#include <opaque_fragment>')
    }
    m.needsUpdate=true
  })
  return root
}
