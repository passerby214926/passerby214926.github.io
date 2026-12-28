// At the V8 eye the sea meets the shore at v=.409 of the clear aperture.
export const paneVertex=`
varying vec2 st;
varying vec3 point;
void main(){
  st=uv;
  point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`
const noise=`
varying vec2 st;
varying vec3 point;
uniform float t,night,rain;
float hash(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float sq(float x){return x*x;}
float fade(float a,float b,float x){return 1.-smoothstep(a,b,x);}
float gaussian(vec2 p){return exp2(-dot(p,p));}
`
export const air=noise+`
uniform float flock,meteor,cloudSeed;uniform vec3 eye;uniform vec4 shells[3];
uniform float twilight,train,lightning;
uniform vec2 comet;
uniform vec4 flashes[3];
uniform sampler2D mist;
float field(vec2 p){return texture(mist,p*(1./128.)).r;}
// Each pair of curved wings shares a joint at the body.
float flockInk(vec2 q,float fw){
  float a=flock-.5;
  vec2 u=q-vec2(.416+1.53*a,.568+.017*sin(10.*a+cloudSeed)+.065*a);
  float b=0.;
  for(int i=0;i<3;i++){
    float j=float(i),s=.018-.0033*j;
    vec2 x=(u+vec2(.061*j,.027*sin(j*3.8-.6)+.012*j+.009*sin(t*1.6-j)))/s;
    float d=abs(x.x), width=max(.008,fw*.72/s);
    float wing=.19+.23*sin(t*(5.4-.53*j)+3.*j)+.075*sin(t*2.+j);
    float gap=abs(x.y-wing*d-.24*sin(d*3.14159))-.105*(1.-d)-.043*exp2(-125.*d*d);
    b=max(b,fade(-width,width,gap)*fade(.93,1.04,d));
  }
  return b*smoothstep(0.,.23,flock)*fade(.81,1.,flock);
}
float glitter(vec2 q,float density,float fw){
  vec2 p=q*density,k=floor(p);
  float h=hash(k);
  vec2 d=fract(p)-.5-.72*vec2(h-.5,hash(k.yx+3.3)-.5);
  float r=density*(.00085+.00047*h+.30*fw);
  float glint=gaussian(d/r)+.125*gaussian(d/(3.5*r));
  float pulse=.5+.5*sin(t*(.9+h*2.37)+518.*h);
  return glint*smoothstep(.41,.88,h)*(.15+.77*pulse*pulse);
}
// Soft, short, slanted strokes in two speeds and scales at different distances.
float drizzle(vec2 q,float speed,float fw){
  q.x-=1.73*q.y;
  float x=floor(q.x);
  q.y+=x*7.2+t*speed*(.64+.67*hash(vec2(x,83.)));
  float r=hash(floor(q));
  vec2 d=fract(q)-vec2(.147+.7*r,.5);
  float w=.026+fw;
  return fade(.0,w,abs(d.x))*fade(.03,.44,abs(d.y))*(.6-.54*r)*min(1.,.09/w);
}
void main(){
  vec3 ray=point-cameraPosition;
  vec2 cut=cameraPosition.xy+ray.xy*((-1.884-cameraPosition.z)/ray.z);
  if(abs(cut.x)>1.304||abs(cut.y-1.50646)>.545)discard;
  // Ray intersections at four depths behind the outer rail, in the
  // original angular coordinates of the sunset card.
  vec2 q=(st-.5)*vec2(2.56,1.12)+.5;
  vec2 eyeShift=(cameraPosition.xy-eye.xy)-(cameraPosition.z-eye.z)*ray.xy/ray.z;
  vec2 water=q+eyeShift*.039;
  vec2 town=q-eyeShift*.031;
  vec2 ridge=q-eyeShift*.049;
  vec2 cirrus=q-eyeShift*.072;
  float fw=max(fwidth(q.x),fwidth(q.y));
  float coast=.409-.007*(q.x-.5);
  float hills=.439+.094*clamp(ridge.x,-.21,1.18);
  float sky=smoothstep(hills,hills+.026,q.y);
  float sea=smoothstep(.19,.34,water.y)*fade(.0,.006,water.y-coast+.002);
  float dry=1.-.47*rain;
  vec3 shine=vec3(0.),pigment=vec3(0.);
  float haze=exp2(-sq(12.*(ridge.y-hills+.024)));
  float opacity=(.155+.141*rain)*haze;
  pigment+=opacity*mix(vec3(1.,.657,.405),vec3(.099,.193,.372),night);
  float aura=gaussian((cirrus-vec2(.271,.56))*vec2(4.8,6.2));
  shine+=vec3(.157,.077,.028)*aura*sky*dry*(1.-night);
  float afterglow=smoothstep(.01,.34,twilight)*fade(.39,.87,twilight);
  float violet=smoothstep(.26,.59,twilight)*fade(.68,.996,twilight);
  float highSky=smoothstep(.525,.951,cirrus.y);
  // As the lit portion of the clouds sinks below the sea the upper sky
  // cools first. Composite pigment and additive glints separately.
  vec3 rose=mix(vec3(1.,.482,.245),vec3(.433,.328,.611),highSky);
  vec3 indigo=mix(vec3(.694,.352,.502),vec3(.089,.119,.381),highSky);
  float sunset=sky*dry*clamp(.23*afterglow+.36*violet+.135*(1.-night),0.,.61);
  pigment=mix(pigment,mix(rose,indigo,violet),sunset);
  opacity=mix(opacity,1.,sunset);
  shine+=vec3(1.,.396,.18)*afterglow*aura*.113*sky*dry;
  for(int j=0;j<3;j++){
    vec4 f=flashes[j];
    float glow=exp(-2.3*shells[j].z)*gaussian((cirrus-vec2(f.x,shells[j].y))*vec2(5.,9.));
    shine+=night*sky*mix(f.yzw,vec3(1.,.48,.174)*f.y,.34)*glow*.255;
  }
  // The audio passage uses this same position rather than a second clock.
  float track=.424+.009*sin(4.5*town.x);
  vec2 carriage=(town-vec2(train,track))*vec2(115.,450.);
  float lamp=exp(-sq(carriage.y))*fade(4.5,5.1,abs(carriage.x));
  float frame=fade(.92,1.36+275.*fw,abs(carriage.y))*fade(4.68,4.98+81.*fw,abs(carriage.x));
  float window=smoothstep(.04,.56,cos(6.28*carriage.x));
  pigment=mix(pigment,vec3(.226,.141,.132),frame*.46);
  opacity=mix(opacity,1.,frame*.46);
  shine+=lamp*(.59+.18*night)*vec3(1.,.76,.418)*window;
  shine+=vec3(1.,.744,.464)*(.53+.25*night)*gaussian((carriage-vec2(4.76,-.35))*vec2(2.81,.53));
  if(night<.999&&sky>.0){
    vec2 u=vec2(cirrus.x-.005*t,cirrus.y)*vec2(4.5,20.);
    u.y+=1.6*field(u*.61+.025*t)+.29*field(u*3.1);
    float folds=field(u+vec2(0.,.79*field(u*1.64)))+.47*field(u*2.7+vec2(-.043*t,0.));
    float cloud=smoothstep(.47,1.36,folds)*.216*sky*dry*(1.-night);
    folds+=.16*field(u*5.1+.15*t);
    vec3 puff=mix(vec3(.844,.509,.677),vec3(1.,.871,.617),clamp(folds*.6,0.,1.));
    puff=mix(puff,vec3(1.,.591,.487),afterglow*.72);
    pigment+=puff*cloud;
    opacity+=cloud;
    if(flock>=0.&&flock<1.){
      float b=flockInk(q,fw)*.81*dry*(1.-night);
      pigment=mix(pigment,vec3(.29,.204,.251),b);
      opacity=mix(opacity,1.,b);
    }
  }
  if(night>.001){
    if(sky>.0){
      shine+=night*sky*dry*vec3(.76,.838,1.)*(glitter(cirrus,16.,fw)+.56*glitter(cirrus.yx+.27,39.,fw)+.31*glitter(cirrus+.141,71.,fw));
      if(meteor>=0.&&meteor<1.){
        vec2 v=vec2(-.839,-.544);
        vec2 r=comet+v*(.65*meteor)-q;
        float x=dot(r,v);
        float y=dot(r,vec2(-v.y,v.x));
        float trail=fade(.0,.27,x)*smoothstep(-.003,.0,x)*fade(.0,.0017+.44*fw,abs(y));
        float spark=gaussian(r/(.0027+fw))+.33*gaussian(r/.011);
        shine+=night*dry*vec3(.69,.857,1.)*(.87*trail+spark)*sky*
          smoothstep(0.,.16,meteor)*fade(.61,.96,meteor);
      }
    }
    float strip=fade(0.,.012,abs(q.y-coast-.004));
    if(strip>0.){
      vec2 blocks=vec2(town.x*98.,(town.y+.03)*419.);
      float h=hash(floor(blocks));
      vec2 p=fract(blocks)-vec2(h*.66+.2,.5);
      float light=strip*gaussian(p*vec2(6.,2.))*smoothstep(.28,.84,h);
      shine+=night*vec3(1.,.69,.35)*light*(.27+.26*cos(t*(.83+3.7*h)+h*142.));
    }
  }
  if(sea>.0){
    vec2 w=water*vec2(45.,350.);
    float rows=field(vec2(w.x*.17,w.y+.47*t));
    float wave=field(w+vec2(.71*t+rows*1.22,.17*t))+.51*field(w*2.2-vec2(.66*t,.135*t));
    float gold=smoothstep(.853,1.315,wave);
    float roll=sin(water.y*466.+rows*6.3+1.9*t+12.*water.x);
    float sun=exp2(-sq((water.x-.285+.056*roll)*4.7));
    float moon=exp2(-sq((water.x-.715+.036*roll)*6.4));
    float facets=smoothstep(.74,1.24,wave+roll*.11);
    float foil=gold*smoothstep(.58,.93,roll)*fade(.0,.006,fw);
    vec3 sunTint=mix(vec3(1.,.683,.221),vec3(1.,.427,.278),afterglow);
    shine+=sea*dry*mix(sunTint*(.101*gold+(.13+.525*facets)*sun+.35*foil*(.18+sun)),
      vec3(.34,.616,1.)*(.07*gold+moon*(.048+.39*facets)),night);
    float lantern=smoothstep(.52,.993,field(vec2(100.*town.x+rows*.31,31.)));
    shine+=sea*night*vec3(.443,.244,.083)*lantern*exp(-23.*abs(water.y-coast))*(.35+facets);
    for(int i=0;i<3;i++){
      vec4 f=flashes[i];
      float streak=exp2(-sq((q.x-f.x+.045*(rows-.5))*13.5));
      shine+=sea*streak*(.035+.53*gold)*f.yzw;
    }
  }
  if(rain>.001){
    vec2 showers=water+.007*sin(t*.72)*water.y;
    float drops=.57*drizzle(showers*vec2(75.,10.),13.4,fw*58.)+.31*drizzle(q*vec2(151.,21.),13.,fw*104.)+.31*drizzle(ridge*vec2(268.,36.),11.,fw*122.);
    if(lightning>.001){
      float cloud=gaussian((cirrus-vec2(.56,.685))*vec2(2.35,4.25));
      float body=.34+.39*field(cirrus*6.)+.27*field(cirrus*vec2(11.,54.));
      float echo=exp2(-sq((water.x-.56)*5.))*sea;
      shine+=rain*lightning*vec3(.596,.704,1.)*(.153*cloud*body*sky+.017*echo);
    }
    drops*=.57+.49*field(vec2(q.x*5.-.18*t,q.y));
    float veil=rain*(.113+.148*haze+.11*sea+.062*field(vec2(q.x,q.y*.45)*4.+.06*t));
    pigment=mix(pigment,mix(vec3(.531,.584,.665),vec3(.12,.19,.284),night),veil);
    opacity=mix(opacity,1.,veil);
    shine+=rain*drops*mix(vec3(.95,.9,.94),vec3(.475,.655,.874),night);
  }
  // Premultiplied overlay preserves additive points and dark silhouettes.
  gl_FragColor=vec4(pigment+shine,opacity);
}`


// Clear soda-lime glass, IOR 1.52. Reflect the warm desk, the wood lintel
// and cool sky very faintly near normal incidence. No grey fill coat.
export const dryPane=`
  vec2 q=localInk.xy;
  float F=.0426+.9574*pow(1.-nv,5.);
  float edge=min(.24597-abs(q.x),.4866-abs(q.y));
  float mullion=min(abs(abs(q.x)-.0875)-.00584,
      abs(q.y-.174028*clamp(floor(.5+q.y/.174028),-2.,2.))-.00535);
  float bevel=1.-smoothstep(.0002,.0022+fwidth(q.x),min(edge,mullion));
  vec3 hit=cameraPosition-V*length(vViewPosition);
  vec2 ref=hit.xy+R.xy/max(.13,R.z)*.96;
  float hood=exp(-dot((ref-vec2(-.825,1.24))*vec2(6.,10.),(ref-vec2(-.825,1.24))*vec2(6.,10.)));
  float screenLight=1.-smoothstep(.17,.31,length((ref-vec2(-.11,1.04))*vec2(1.,1.31)));
  float ridge=exp(-196.*pow(abs(ref.y-2.06+.28*abs(ref.x)),2.));
  vec3 sky=mix(vec3(1.8,1.14,.69),vec3(.096,.19,.45),roomTime);
  vec3 inside=vec3(1.63,.78,.246)*roomLamp*(.069+hood*3.)+roomCrt*screenLight*vec3(.33,.68,.86);
  outgoingLight=sky*(.36+.31*ridge+.61*bevel)+inside;
  diffuseColor.a=clamp(.012+F*.24+.044*bevel+.084*hood*roomLamp+.038*screenLight*roomCrt,.009,.21);
`
// Transparent lenslets on the interior surface of each sliding pane.
// Reproject into the original nz light atlas, never a framebuffer copy.
export const glass=noise+`
precision highp sampler2DArray;
uniform sampler2DArray lights;
uniform sampler2D wiped;
uniform float wet,seed;uniform vec2 paneSize;
uniform vec3 eye;
vec3 sampleSky(vec2 uv){
  vec3 a=night>.999?vec3(0.):texture(lights,vec3(uv,1.)).rgb;
  vec3 b=night<.001?vec3(0.):texture(lights,vec3(uv,2.)).rgb;
  return (mix(exp2(a*11.000704),exp2(b*11.000704),night)-1.)/128.;
}
vec3 beads(vec2 p,float fw){
  vec2 id=floor(p);
  float k=hash(id);
  vec2 offset=vec2(k,hash(id+2.28))*.55+.225;
  vec2 d=fract(p)-offset;
  float size=.034+.133*sq(hash(id+1.41));
  float a=fade(size-fw,size+fw,length(d))*smoothstep(.24,.71,k);
  return vec3(d/size,a);
}
// A crawling bead tends to stick, swell, and slip. Its wake is a broken
// thread of smaller droplets, kept continuous in the pane's coordinates.
// Every column keeps a stable winding path, with drops sticking and
// accelerating along it. Small droplets break away in the wake.
vec4 rivulets(vec2 p,float rate,float fw){
  float col=floor(p.x),key=hash(vec2(col,4.2));
  float time=t*rate*(.58+.86*key)+99.*key;
  float travel=time-.147*sin(6.28318*time);
  float cell=p.y+travel;
  float y=fract(cell)-.53;
  float freq=.055*sin(9.1*p.y+19.*key)+.013*sin(p.y*42.+col);
  float x=fract(p.x)-.5+freq+.49*(key-.5);
  float scale=.043+.083*key;
  vec2 cap=vec2(x,y*4.2)/scale;
  cap.x*=1.+.22*clamp(cap.y,-1.,1.);
  float mask=fade(1.-fw/scale,1.+fw/scale,length(cap));
  float wake=smoothstep(.0,.05,y)*fade(.05,.45,y);
  float run=fade(.008,.052+fw,abs(x))*wake;
  float beads=hash(vec2(col,floor(p.y*33.)));
  vec2 s=vec2(x+.036*(beads-.5),(fract(p.y*33.)-.5)*.143)/(.011+.021*beads);
  float drop=fade(.65,1.25,length(s))*wake;
  return vec4(drop>mask?s:cap,max(drop,mask),run);
}
void main(){
  vec3 ray=point-cameraPosition;
  vec2 q=st*paneSize+vec2(seed,0.);
  float fw=max(fwidth(q.x),fwidth(q.y))*.59;
  float wipe=texture(wiped,st).r;
  float ridge=4.*wipe*(1.-wipe);
  float film=wet*(1.-wipe);
  if(film<.003)discard;
  vec4 drip=rivulets(q*vec2(14.,3.3),.264,fw*14.);
  vec4 drizzle=rivulets((q+3.7)*vec2(27.,6.12),.316,fw*27.);
  float trail=max(drip.w,drizzle.w);
  vec3 a=beads(q*58.,fw*58.);
  vec3 b=beads(q*139.,fw*139.);
  vec3 lens=a.z>b.z?a:b;
  lens.z*=1.-trail;
  if(drip.z>lens.z)lens=drip.xyz;
  if(drizzle.z>lens.z)lens=drizzle.xyz;
  vec2 rim=min(st,1.-st)*paneSize;
  float edge=exp(-19.*min(rim.x,rim.y));
  float contact=exp(-96.*abs(abs(st.x-.5)-.178));
  float frost=.045+.31*edge+.237*sq(1.-st.y)+.023*sin(st.y*18.+q.x*6.)+.067*contact;
  vec2 uv=.5+.5*vec2(ray.x,-ray.y)/(-ray.z);
  vec2 cap=clamp(lens.xy,-1.,1.);
  float radius=min(1.,length(cap));
  vec2 bend=cap*vec2(-.031,.041)*(.68+.46*radius)*lens.z;
  vec2 sampleUv=clamp(uv+bend,vec2(.123,.245),vec2(.953,.565));
  vec3 light=sampleSky(sampleUv);
  if(lens.z<.39){
    vec2 v=vec2(.004+.006*edge,.002);
    light=(light+sampleSky(uv+v)+sampleSky(uv-v)+sampleSky(uv+v.yx)+sampleSky(uv-v.yx))*.2;
  }
  gl_FragColor=vec4(light,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float key=gaussian((cap-vec2(-.34,.55))*5.6)+.27*gaussian((cap-vec2(.29,-.74))*2.9);
  float rimLight=smoothstep(.625,1.,radius);
  vec3 refracted=gl_FragColor.rgb*(1.07-.73*rimLight)+vec3(.81,.932,1.)*(key*.82+.165*rimLight*max(.0,-cap.y));
  vec3 tint=mix(vec3(.785,.813,.89),vec3(.287,.39,.584),night);
  vec3 haze=mix(gl_FragColor.rgb,tint,.51)+.049*ridge;
  float aFilm=clamp(frost+.13*ridge-.175*trail,.026,.63);
  gl_FragColor=vec4(mix(haze,refracted,lens.z),film*mix(aFilm,.913,lens.z));
}`

// Chrysanthemum shells. Each spark carries its own drag, gravity, decay,
// and a short history of tail samples. All shells share one point buffer.
export const sparkVertex=`
uniform vec4 shells[3];
uniform vec4 flashes[3];
uniform vec2 span;
uniform float px,night;
attribute vec3 path;
varying vec3 glow;
varying float intensity;
void main(){
  int i=int(path.x);
  vec4 f=shells[i];
  float age=f.z, h=path.z;
  float elapsed=max(.0,age-h*.315);
  float fade=1.-smoothstep(.51+.5*path.y,1.75+.5*path.y,age);
  vec2 drift=position.xy*f.w*(1.-exp(-2.73*elapsed));
  drift.y-=.058*elapsed*elapsed;
  vec2 q=f.xy+drift;
  float radius=.00253*(1.72-.58*h)*(1.+.15*sin(47.*age+path.y*80.));
  vec4 at=modelViewMatrix*vec4((q-.5)*span,0.,1.);
  gl_Position=projectionMatrix*at;
  gl_PointSize=clamp(1.31*px*radius*span.y/(-at.z),1.8,12.);
  vec3 d=(modelMatrix*vec4((q-.5)*span,0.,1.)).xyz-cameraPosition;
  float xFrame=abs(cameraPosition.x+d.x*((-1.884-cameraPosition.z)/d.z));
  intensity=night*fade*exp(-2.33*h)*smoothstep(.0,.055,elapsed)*(1.-smoothstep(1.255,1.294,xFrame));
  intensity*=.86+.14*cos(14.*age+position.z*63.);
  intensity*=smoothstep(.448+.089*q.x,.49+.089*q.x,q.y);
  glow=mix(flashes[i].yzw,vec3(1.,.91,.81),.38*position.z);
}`
export const sparkFragment=`
varying vec3 glow;
varying float intensity;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=dot(q,q);
  vec3 fringe=mix(glow,vec3(1.,.526,.213),.36);
  vec3 emission=glow*(.878*exp2(-43.*d))+fringe*(.123*exp2(-12.*d));
  gl_FragColor=vec4(emission,intensity*(1.-smoothstep(.125,.25,d)));
}`

