import * as T from './vendor/three.module.min.js'

// Sample the room's own six exposures once at start. The packed low-frequency
// sky is intentionally separate from the much larger, depth-aligned panorama.
function capture(src){
  const {data,width:n}=src.image,w=256,h=128
  const dest=new Uint8Array(w*h*4*6)
  const table=Uint8Array.from({length:256},(_,i)=>
    Math.min(255,Math.round(Math.sqrt((Math.pow(2049,i/255)-1)/2048)*255)))
  for(let row=0;row<h;row++){
    const lat=((row+.5)/h-.5)*Math.PI
    const y=Math.sin(lat),r=Math.cos(lat)
    for(let col=0;col<w;col++){
      const a=((col+.5)/w-.5)*2*Math.PI
      const x=r*Math.cos(a),z=r*Math.sin(a)
      const sx=Math.abs(x),sy=Math.abs(y),sz=Math.abs(z)
      let u,v,face
      if(sz>=sx && sz>=sy){
        face=z<0?0:5; u=(z<0?x:-x)/sz;v=-y/sz
      }else if(sx>=sy){
        face=x>0?1:2;u=(x>0?z:-z)/sx;v=-y/sx
      }else{
        face=y>0?3:4;u=x/sy;v=(y>0?-z:z)/sy
      }
      const i=Math.min(n-1,Math.floor((.5+.5*u)*n))
      const j=Math.min(n-1,Math.floor((.5+.5*v)*n))
      for(let g=0;g<6;g++){
        const ix=4*((face*6+g)*n*n+j*n+i)
        const pos=4*(g*w*h+row*w+col)
        for(let q=0;q<3;q++)dest[pos+q]=table[data[ix+q]]
        dest[pos+3]=255
      }
    }
  }
  const map=new T.DataArrayTexture(dest,w,h,6)
  map.wrapS=T.RepeatWrapping
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

const finish={
  satin:0, spoke:1, fan:2, rim:3, enamel:4, lid:5, brass:6, rubber:7,
  spindle:8, scale:9, jewel:10, label:11, comb:12, lacquer:13,
  walnut:14, contact:15, agedRim:16, wheel:17, barrel:18
}

function treatment(m){
  const key=m.name, type=m.userData.surface
  if(type==='lidGlass')return finish.lid
  if(type==='walnut')return finish.walnut
  if(type==='mbContact')return finish.contact
  if(type==='lidTrim')return finish.agedRim
  if(m.userData.section?.startsWith('gear'))return finish.wheel
  if(key==='MB / spun brass'&&m.userData.section==='drum')return finish.barrel
  if(type==='bladeRim')return finish.rim
  if(type==='blade')return finish.fan
  if(key.startsWith('Nickel wire'))return finish.spoke
  if(/Kaze jade|Kaze mint|vitreous|cinnabar/.test(key))return finish.enamel
  if(/Rubber|carbon rubber|mat ribs/.test(key))return finish.rubber
  if(/spun brass|polished 18k/.test(key))return finish.brass
  if(/nickel silver/.test(key))return finish.comb
  if(/Deck .*alloy|champagne nickel|Tonearm/.test(key))return finish.spindle
  if(/red jewel|pilot amber/.test(key))return finish.jewel
  if(/Deck .*slate|satin graphite/.test(key))return finish.lacquer
  return finish.satin
}

import {makeDeviceShadow,shadowChunk} from './device-shadow.js?v=7.4b-detail'
export function createMechanismLight(lights,meta){
  const small=matchMedia('(pointer:coarse)').matches
  const pt=a=>new T.Vector3().fromArray(a)
  const box=makeDeviceShadow(small?512:1024,.288,pt(meta.animatedParts.musicbox.pieces.glassLid.pivot),new T.Vector3(.27,1.,-.40))
  const table=makeDeviceShadow(small?512:1024,.644,pt(meta.platter),new T.Vector3(-.08,1.,-.46))
  const view=new T.Frustum(),vp=new T.Matrix4()

  let probe=null
  function apply(root,coeffs){
    if(!probe)probe=capture(lights.lightMaps.value)
    const section=root.userData.groupId
    const group=section==='musicbox'?1:section==='fan'?2:3
    if(group===1)box.attach(root,'drum',d=>d.surface!=='lidGlass'&&d.surface!=='mbContact')
    if(group===3)table.attach(root,'tonearm',d=>d.section==='tonearm')
    const sources=['base','sunset','night','lamp','crt','gal']
    const incident=new Float32Array(sources.flatMap(k=>coeffs[k]))
    const shared={roomProbe:{value:probe},insolation:{value:incident},
      orgelGlow:lights.orgelGlow,isNight:lights.night,deskLight:lights.lamp,screenLight:lights.crt,wallLight:lights.gal,
      observer:lights.eye,mechanism:{value:group}}
    const seen=new Set()
    root.traverse(obj=>{
      if(!obj.isMesh)return
      for(const material of [].concat(obj.material)){
        const role=treatment(material)
        const lid=role===finish.lid, blade=role===finish.fan||role===finish.rim
        obj.renderOrder=lid?16:blade?6:material.userData.section==='fanFront'?3:1
        if(seen.has(material))continue
        seen.add(material)
        if(lid||blade||role===finish.contact){
          material.transparent=true
          material.side=T.FrontSide
          material.depthTest=true
          material.depthWrite=false
          material.opacity=lid?.052:role===finish.contact?.18:role===finish.rim?.91:.86
        }
        material.customProgramCacheKey=()=> 'natsukage/mechanism-3/'+group
        material.onBeforeCompile=shader=>{
          Object.assign(shader.uniforms,shared,{finishKind:{value:role}})
          shader.vertexShader='varying vec3 deviceLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n deviceLocal=position;')
          if(group!==2)Object.assign(shader.uniforms,group===1?box.uniforms:table.uniforms)
          const shadows=group===2?'':'#define CONTACT_MAP\n'+shadowChunk
          shader.fragmentShader=shadows+header+shader.fragmentShader.replace('#include <opaque_fragment>',
            (group===1?clockworkLight:finishLight)+'\n#include <opaque_fragment>')
        }
        material.needsUpdate=true
      }
    })
    return root
  }
  apply.table=table
  apply.update=(renderer,camera)=>{
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    box.update(renderer,view);table.update(renderer,view)
  }
  apply.dispose=()=>{probe?.dispose();probe=null;box.dispose();table.dispose()}
  return apply
}

const header=`
uniform highp sampler2DArray roomProbe;
uniform vec3 insolation[6],observer;
uniform float orgelGlow,isNight,deskLight,screenLight,wallLight;
uniform int mechanism,finishKind;
varying vec3 deviceLocal;

vec3 reflectionLayer(vec2 st,float layer,float lod){
  vec3 x=textureLod(roomProbe,vec3(st,layer),lod).rgb;
  return 16.*x*x;
}
vec3 roomReflection(vec3 P,vec3 R,float r){
  // Project a reflected ray onto the walls from the actual point of contact.
  vec3 planes=mix(vec3(-1.75,.0,-1.945),vec3(1.75,2.735,1.945),step(vec3(0.),R));
  vec3 dist=(planes-P)/(sign(R)*max(vec3(1.e-5),abs(R))+vec3(1.e-7));
  float t=max(0.,min(dist.x,min(dist.y,dist.z)));
  vec3 d=normalize(P+t*R-observer);
  vec2 uv=.5+vec2(atan(d.z,d.x)*.15915494,asin(clamp(d.y,-1.,1.))*.31830989);
  float lod=clamp(.25+6.25*r,.65,6.);
  vec3 c=reflectionLayer(uv,0.,lod);
  c+=mix(reflectionLayer(uv,1.,lod),reflectionLayer(uv,2.,lod),isNight);
  if(deskLight>.001)c+=reflectionLayer(uv,3.,lod)*deskLight;
  if(screenLight>.001)c+=reflectionLayer(uv,4.,lod)*screenLight;
  if(wallLight>.001)c+=reflectionLayer(uv,5.,lod)*wallLight;
  return min(vec3(6.),c);
}
float flared(vec3 ray,vec3 direction,float width){
  float a=1.-clamp(dot(ray,normalize(direction)),0.,1.);
  return exp(-a/(width*width));
}
float boxFeature(float value,float width,float feather){
  return 1.-smoothstep(width,width+feather,abs(value));
}
`

const incidentLight=`
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  vec3 R=reflect(-V,N);
  vec3 P=cameraPosition-V*length(vViewPosition);
  float ndv=max(.001,dot(N,V));
  float edge=pow(1.-min(1.,ndv),4.);
  float ao=1.;
  float grain=fract(sin(dot(floor(deviceLocal.xy*4900.+deviceLocal.z*2114.),vec2(12.9898,78.233)))*43758.5453)-.5;
  float micro=1.-smoothstep(.00012,.00091,length(fwidth(deviceLocal)));
  #ifdef USE_COLOR
    ao=clamp(vColor.r,.2,1.);
  #endif
  vec3 pigment=diffuseColor.rgb*(1.+.082*micro*grain)/ao;
  vec3 field=insolation[0]+mix(insolation[1],insolation[2],isNight)
     +deskLight*insolation[3]+screenLight*insolation[4]+wallLight*insolation[5];
  vec3 sky=mix(vec3(1.,.685,.442),vec3(.245,.434,1.),isNight);
  vec3 warm=vec3(1.,.615,.292);
  vec3 cool=vec3(.36,.66,.98);
  vec3 W=normalize(vec3(-.14,1.73,-1.96)-P);
  vec3 L=normalize(vec3(-.723,1.24,-1.319)-P);
  vec3 C=normalize(vec3(.018,1.067,-1.5)-P);
  float overhead=.5+.5*N.y;
  float windowN=.5+.5*dot(N,W);
  vec3 bounce=vec3(.019,.016,.015)+sky*mix(.048,.159,overhead);
  if(mechanism==3)field=.86*field/(1.+field*.89);
  if(mechanism==2)field*=vec3(1.14,1.47,1.38);
  if(mechanism==1)field*=vec3(1.02,1.17,1.12);
  float direct=mix(1.,.17,isNight);
  bounce*=.36+.52*direct+.23*deskLight;
  vec3 light=field*(.49+.27*windowN+.36*overhead)+bounce;
  light+=sky*.20*direct*max(0.,dot(N,W));
  light+=deskLight*warm*.112*max(0.,dot(N,L))+screenLight*cool*.036*max(0.,dot(N,C));
  float aa=clamp(length(fwidth(N))*.18,0.,.31);
  float rough=clamp(roughnessFactor+aa+.026*micro*grain,.055,.88);
  vec3 env=roomReflection(P,R,rough);
  // Analytic window and narrow luminous card reflections on fine bevels.
  vec2 span=(R-W).xy;
  float stripe=boxFeature(span.x,.285,.08+rough*.48)*
    boxFeature(span.y,.057,.024+rough*.44)*smoothstep(.52,.90,dot(R,W));
  float horizon=dot(R,vec3(.15,.959,.24))-.44;
  float silk=boxFeature(horizon,.033,.042+rough*.31);
  float ceiling=flared(R,vec3(.06,.982,-.102),rough*.49+.123);
  vec3 accents=sky*direct*(.69*stripe+.41*silk+.74*ceiling);
  accents+=warm*deskLight*.54*flared(R,L,rough*.47+.084);
  accents+=screenLight*cool*.38*flared(R,C,rough*.42+.109);
  accents+=wallLight*vec3(1.,.77,.48)*.78*flared(R,vec3(.42,.86,.21),rough*.4+.11);
  vec3 studio=env*mix(.90,.46,rough)+light*(.127+.32*rough)+accents*(1.08-rough);
  float metal=clamp(metalnessFactor,0.,1.);
`

// Aged movement. Keep reflections in the six measured room exposures and
// soften sharp edge flashes on the glass beads, key and gear train. The
// recessed lacquer plate, timber veneer and pins share the same local frame.
const clockworkLight=incidentLight+`
  vec3 U=vec3(.96592583,0.,.25881905), B=vec3(-.25881905,0.,.96592583);
  vec3 rel=P-vec3(.9459722,.7340277,-1.1170833);
  vec3 mm=vec3(dot(rel,U),dot(rel,B),rel.y)*(1000.*36./35.);
  float mapAO=1.;
  #ifdef USE_AOMAP
    mapAO=texture2D(aoMap,vAoMapUv).r;
  #endif
  float occl=mapAO*pow(ao,1.31);
  float sunlight=1.-isNight;
  vec3 lampTint=vec3(1.,.702,.432);
  float powered=.14+.58*sunlight+.38*deskLight;
  vec3 softly=env/(1.+.68*env);
  vec3 reflection=reflectedLight.indirectSpecular;
  reflection/=1.+reflection;
  if(finishKind==15){
    // Integration of a finite contact patch under the curved foot.
    vec2 q=abs(mm.xy)-vec2(91.,62.);
    float dist=max(0.,length(max(q,0.))+min(0.,max(q.x,q.y))-7.);
    diffuseColor.a=(.24*exp(-.18*dist)+.17*exp(-.092*dist))
                     *(1.-smoothstep(23.,34.,dist));
    outgoingLight=vec3(.006,.002,.001);
  }else if(finishKind==5){
    float fresnel=.036+.35*edge;
    float topFace=smoothstep(.63,.975,abs(N.y));
    float skylight=topFace*boxFeature(dot(R,vec3(.313,.751,-.58))-.542,.051,.13);
    float ledge=.38*boxFeature(abs(mm.x)-94.,.69,2.4)
               +.40*boxFeature(abs(mm.y)-64.,.65,2.3);
    diffuseColor.a=clamp(fresnel+.047*skylight+.088*ledge,.028,.215);
    outgoingLight=softly*.79+(.13+.21*edge+.26*skylight+.27*ledge)
                   *(direct*sky+deskLight*.45*lampTint)+reflection*.16;
  }else{
    float shade=mechanismVisibility(P,N,84.);
    float towardWindow=max(0.,-dot(N,U));
    if(finishKind==14){
      // A grazing sunset stripe falls across the key side of the wooden
      // plinth. A worn wax finish returns only a broad, subdued highlight.
      float spill=smoothstep(-32.,28.,mm.y+.31*mm.z);
      vec3 fill=light*(.72+.35*towardWindow);
      fill+=sunlight*vec3(.98,.516,.255)*towardWindow*(.32+.68*spill);
      fill+=deskLight*lampTint*(.036+.27*towardWindow);
      vec3 glow=.022*softly+.066*accents+.10*reflection;
      outgoingLight=(pigment*fill*(1.09+.08*overhead)
          +glow*(1.-.79*rough)+metal*light*.055)*occl*mix(.65,1.,shade);
    }else{
      // Track the metal around the barrel, not across the image. UV1
      // carries the brushed machining and larger oxidised patches.
      float roll=dot(R,vec3(-.194,.923,.328));
      float highlight=boxFeature(roll-.38,.027,.21+rough*.59);
      float reflectedDesk=boxFeature(roll+.19,.019,.101+rough*.35);
      float wheel=finishKind==17?1.:0.;
      float barrel=finishKind==18?1.:0.;
      float trim=finishKind==16?1.:0.;
      float reed=finishKind==12?1.:0.;
      vec3 tint=mix(vec3(1.,.886,.697),vec3(.315,.534,.91),isNight);
      vec3 strip=tint*(.075+.47*highlight+.69*reflectedDesk)*powered;
      strip+=lampTint*deskLight*(.046+.26*flared(R,L,.276));
      float brush=1.+.13*micro*grain+.36*(.43-rough);
      float patina=pow(occl,1.16)*mix(.12,1.,shade);
      vec3 sheenBand=light*(.26+.17*overhead+.11*towardWindow)+.39*softly
          +accents*.23+strip*(.83+.51*barrel-.35*trim+.12*reed);
      float shine=1.-.57*rough;
      vec3 metalLight=(pigment*sheenBand*brush+reflection*.29*shine)
          *(.99-.21*trim+.14*wheel);
      vec3 dyed=pigment*light*.86+(.027+.041*edge)*(softly+.51*accents);
      // Dark lower plate and the soft penumbra cast under each bearing.
      vec2 well=abs(mm.xy-vec2(6.,22.))-vec2(63.,0.);
      float bearing=exp(-.112*length(max(abs(well)-vec2(7.,15.),0.)));
      float below=1.-smoothstep(52.7,66.,mm.z);
      float underDrum=exp(-.056*length(max(abs(mm.xy-vec2(6.,22.))-vec2(49.,11.),0.)));
      float outside=smoothstep(57.,65.,max(abs(mm.x)*.62,abs(mm.y)));
      patina*=1.-below*(1.-outside)*(.28+.44*max(bearing,underDrum));
      outgoingLight=mix(dyed,metalLight,metal)*patina;
      // Only the inside of the movement reflects the pilot light.
      vec3 fire=vec3(1.,.44,.098)*orgelGlow;
      float cone=exp(-.00125*dot(mm.xy-vec2(7.,18.),mm.xy-vec2(7.,18.)));
      outgoingLight+=fire*occl*(barrel*(.16+.32*highlight)+wheel*.094+cone*.132);
    }
  }
  outgoingLight+=totalEmissiveRadiance;
`

const finishLight=incidentLight+`
  vec3 dielectric=pigment*light*(.88+.12*ndv)+studio*(.04+.23*edge)*(1.-.73*rough);
  vec3 metalRGB=pigment*(studio+light*.165)+sky*.018*edge;
  outgoingLight=mix(dielectric,metalRGB,metal)*pow(ao,1.38);

  if(finishKind==1){
    // Nickel wire subtends only a few pixels. Use the integrated highlight.
    vec2 radial=normalize(deviceLocal.xy);
    float back=.5+.5*dot(radial,vec2(-.59,.807));
    float highlight=.29+.185*back+.194*ndv+.095*ndv*ndv;
    vec3 nickel=mix(vec3(1.,.835,.65),vec3(.56,.69,.95),isNight);
    outgoingLight=(highlight*nickel*(.047+.087*deskLight+.22*direct)+.119*light)*ao;
  }else if(finishKind==2||finishKind==3){
    float radius=length(deviceLocal.xy);
    float root=smoothstep(.045,.182,radius);
    float rim=finishKind==3?1.:0.;
    float glow=pow(max(0.,dot(N,normalize(V+W))),8.);
    vec3 resin=mix(vec3(.009,.137,.162),vec3(.019,.397,.429),root*.90+.09*ndv);
    vec3 thickness=resin*(light*.78+.33*(direct+.18+screenLight*.40)*vec3(.64,.85,1.));
    vec3 through=(.17+.74*root)*vec3(.055,.28,.268)*direct*max(-dot(N,W),0.);
    outgoingLight=(thickness+through+studio*(.11+.43*edge+.12*rim)
      +vec3(.155,.382,.348)*(.4*glow+.11*rim)*direct)*ao;
    diffuseColor.a=clamp(.89-.20*root+.11*edge+.12*rim,.68,.97);
  }else if(finishKind==4){
    outgoingLight=(pigment*light*(.75+.36*overhead)+studio*(.11+.27*edge))*ao;
  }else if(finishKind==5){
    float lid=smoothstep(.6,.96,abs(N.y));
    vec2 pane=vec2(dot(deviceLocal,vec3(.966,0.,.259)),dot(deviceLocal,vec3(.259,0.,-.966)));
    float w=pane.x+.48*pane.y;
    float band=.75*boxFeature(w-.018,.008,.014)+.58*boxFeature(w+.008,.004,.007)
      +.32*boxFeature(w+.046,.015,.006);
    band*=smoothstep(-.055,.052,pane.y)+.06;
    band+=.51*pow(max(0.,dot(N,normalize(vec3(-1.,.71,.143)))),6.);
    float lightStrength=.265+.49*direct+.20*deskLight;
    diffuseColor.a=clamp(.053+.022*lid+.235*band+.24*edge,.045,.38);
    outgoingLight=env*.52+lightStrength*(.34+.89*band+.74*edge)*mix(vec3(1.,.905,.785),cool,isNight);
  }else if(finishKind==6||finishKind==12){
    // Brushed brass and the cooler nickel silver comb.
    float t=dot(R,vec3(-.22,.901,.37));
    float broad=pow(.5+.5*cos(13.5*t+.39),5.);
    float fine=boxFeature(t+.18,.027,.09+aa*.72);
    float reflectivity=.33+.42*direct+.22*deskLight+.14*wallLight;
    vec3 sweep=(.083+1.03*broad+1.18*fine)*mix(vec3(1.,.915,.755),cool,.28*isNight);
    float etch=1.+.022*micro*sin(dot(deviceLocal,vec3(.966,0.,.259))*28813.);
    outgoingLight=pigment*etch*(studio*.61+light*.124+sweep*reflectivity)*pow(ao,1.33);
  }else if(finishKind==7){
    vec2 xy=deviceLocal.xz;
    float radius=length(xy);
    float glint=pow(.5+.5*dot(normalize(xy+vec2(1.e-7)),vec2(.488,-.873)),6.);
    vec3 rubber=vec3(.016,.017,.022)*light+studio*.009;
    outgoingLight=(rubber+(.008+.012*glint)*sky*direct)*ao;
  }else if(finishKind==8){
    float facet=boxFeature(dot(R,vec3(.31,.79,-.43))-.36,.034,.13+aa);
    float rail=pow(.5+.5*cos(14.*dot(R,vec3(.39,.87,.146))),4.);
    outgoingLight*=.55;
    outgoingLight+=pigment*(.63*facet+.62*rail)*ao*mix(vec3(.97,.925,.868),cool,isNight)*(.24+.61*direct+.23*deskLight);
  }else if(finishKind==13){
    outgoingLight=(pigment*light*.63+studio*(.032+.085*edge))*ao;
  }
  #ifdef CONTACT_MAP
    if(finishKind!=5)outgoingLight*=mechanismVisibility(P,N,mechanism==1?78.:54.);
  #endif
  outgoingLight+=totalEmissiveRadiance+.26*reflectedLight.indirectSpecular;
`

