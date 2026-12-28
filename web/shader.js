// Panorama uses top-down byte rows. Face basis matches room.py exactly.
// Extract light, never the albedo/print data. Two separable tents approximate
// the film's short red fringe and broader amber scatter. The four channels
// remain independent as the room changes. One shared lookup, no screen copy.
export function filmPlate(T,opening){
  const {width:n,data:src}=opening.image,m=n>>1,count=m*m
  const out=new Uint8Array(count*6*4)
  const radiance=Float32Array.from({length:256},(_,i)=>(2**(i*11.000704/255)-1)/128)
  const row=new Float32Array(count),tmp=new Float32Array(count),near=new Float32Array(count)
  function tent(a,b,stride,axis,r){
    const div=1/(2*r+1)
    for(let i=0;i<m;i++){
      const k=i*axis
      let t=r*a[k]
      for(let j=0;j<=r;j++)t+=a[k+stride*j]
      for(let j=0;j<m;j++){
        b[k+j*stride]=t*div
        t+=a[k+Math.min(m-1,j+1+r)*stride]-a[k+Math.max(0,j-r)*stride]
      }
    }
  }
  const yy=i=>.47*radiance[src[i]]+.41*radiance[src[i+1]]+.12*radiance[src[i+2]]
  for(const [channel,layer,knee] of [[0,1,1.17],[1,3,1.03],[2,2,.52],[3,5,1.31]]){
    for(let f=0;f<6;f++){
      const base=(f*6+layer)*4*n*n
      for(let y=0,j=0;y<m;y++)for(let x=0;x<m;x++,j++){
        const i=base+8*(x+n*y),z=i+4*n
        const a=yy(i),b=yy(i+4),c=yy(z),d=yy(z+4)
        const excess=Math.max(.0,.17*(a+b+c+d)+.32*Math.max(a,b,c,d)-knee)
        row[j]=excess/(1.7+excess)
      }
      tent(row,tmp,1,m,1);tent(tmp,row,m,1,1)
      near.set(row)
      for(let k=0;k<2;k++){tent(row,tmp,1,m,4);tent(tmp,row,m,1,4)}
      for(let j=0;j<count;j++){
        out[4*(f*count+j)+channel]=Math.round(255*Math.sqrt(.51*near[j]+.49*row[j]))
      }
    }
  }
  const map=new T.DataArrayTexture(out,m,m,6)
  map.minFilter=map.magFilter=T.LinearFilter
  map.generateMipmaps=false;map.needsUpdate=true
  return {filmGlow:{value:map}}
}
export const vertexShader=`
varying vec2 screen;
void main(){screen=position.xy;gl_Position=vec4(position.xy,0.,1.);}
`
// Project dust and air through the same opening and the same Cycles SUN vector.
// World units are metres. The insets correspond to the outer shoji lattice.
export const sunlight=`
uniform vec4 aperture;
uniform vec2 sunSlope;
uniform float windowOpen;
uniform vec2 curtains;
float windowLight(vec3 p,float footprint){
  float h=p.z-aperture.w;
  vec2 w=p.xy+sunSlope*h;
  float x=abs(w.x);
  float edge=.011+max(0.,h)*.014+footprint;
  float gate=smoothstep(-edge,edge,min(aperture.x-x,min(w.y-aperture.y,aperture.z-w.y)));
  float meeting=.63*windowOpen;
  float rice=smoothstep(meeting-edge,meeting+edge,x);
  // The five stiles and seven crosspieces soften with distance from the paper.
  vec2 cell=vec2(.175,.174028);
  float centre=x<.632?meeting+.316:.948;
  vec2 d=abs(fract((vec2(x,w.y)-vec2(centre+.0875,aperture.y+.007))/cell+.5)-.5)*cell;
  float shadow=1.-smoothstep(.005,edge+.009,min(d.x,d.y));
  float transmit=1.-rice*(.22+.53*shadow);
  // The heavy meeting rails remain legible beyond the fine crosspieces.
  transmit*=.21+.79*smoothstep(.016,edge+.035,abs(x-meeting));
  float draw=w.x<0.?curtains.x:curtains.y;
  transmit*=1.-.67*smoothstep(.825*(1.-draw)-.06,.825*(1.-draw)+.06,x);
  return gate*transmit*(1.-smoothstep(.42,2.26,h))*smoothstep(-.02,.12,h);
}
`
export const fragmentShader=`
precision highp sampler2DArray;
${sunlight}
uniform sampler2DArray lightMaps,extraLightMaps,previousMaps,depthMaps,motionDepth;
uniform sampler2DArray detailLightMaps,detailDepthMaps;
uniform sampler2DArray filmGlow;
uniform float filmTime,filmStrength,twilight;
uniform bool splitAtlas;
uniform float tierMix,previewFace,previewSlice,previewMix;
uniform float insetMix[ROOM_INSETS];
uniform mat3 axes;
uniform int insetCount;
uniform mat3 insetViews[ROOM_INSETS];
uniform float insetLayer[ROOM_INSETS];
uniform vec3 shift,eye;
uniform vec2 lens,clipRange;
uniform float farDepth,night,lamp,crt,gal,viewportHeight;
uniform float fxPaper,fxCool,fxGalaxy,fxSpin,fxPet;
uniform float fxMouse,fxClock,fxButtonX;
uniform vec3 fxOrigin;
uniform vec4 fxInverse;
uniform float seatedFan;
float sunAtHit;
float lampAtHit;
#ifdef LINEN
varying vec3 linenRay,linenResult;
#else
varying vec2 screen;
#endif
vec3 faceUV(vec3 v){
  vec3 a=abs(v);
  vec2 uv; float f;
  if(a.z>=max(a.x,a.y)){
    if(v.z<0.){uv=vec2(v.x,-v.y);f=0.;}
    else{uv=vec2(-v.x,-v.y);f=5.;}
    uv/=a.z;
  }else if(a.x>=a.y){
    if(v.x>0.){uv=vec2(v.z,-v.y);f=1.;}
    else{uv=vec2(-v.z,-v.y);f=2.;}
    uv/=a.x;
  }else{
    if(v.y>0.){uv=vec2(v.x,-v.z);f=3.;}
    else{uv=vec2(v.x,v.z);f=4.;}
    uv/=a.y;
  }
  return vec3(.5+.5*uv,f);
}
float radial(sampler2DArray atlas,vec3 coord){
  vec2 b=texture(atlas,coord).rg;
  return max(.02,dot(b,vec2(1.,256.))*farDepth/257.);
}
vec3 layer(sampler2DArray atlas,vec3 p,float i){
  vec3 v=textureLod(atlas,vec3(p.xy,6.*p.z+i),0.).rgb;
  return (exp2(v*11.000704)-1.)/128.;
}
vec3 incident(sampler2DArray atlas,vec3 p){
  vec3 c=layer(atlas,p,0.);
  if(night<1.)c+=sunAtHit*layer(atlas,p,1.);
  if(night>0.)c+=night*layer(atlas,p,2.);
  if(lampAtHit>.001)c+=lampAtHit*layer(atlas,p,3.);
  if(crt>.001)c+=crt*layer(atlas,p,4.);
  if(gal>.001)c+=gal*layer(atlas,p,5.);
  return c;
}
// Five-tap Catmull-Rom. Fuse the positive central pair along each axis
// with hardware bilinear filtering, omit the four tiny corner products and
// renormalise. All taps on a face share the *same* array slice and light mix.
vec3 lighting(sampler2DArray atlas,vec3 p,float cone){
  float n=float(textureSize(atlas,0).x);
  float footprint=cone*n;
  // Minification wants the original linear filter. A continuous transition
  // avoids a ring of sharpness while zooming between overlapping probes.
  vec3 result=vec3(0.);
  if(footprint>=1.48){
    result=incident(atlas,p);
  }else{
    vec2 u=p.xy*n-.5;
    vec2 f=fract(u),g=1.-f;
    vec2 w0=-.5*f*g*g,w3=-.5*g*f*f,w12=1.-w0-w3;
    vec2 w2=f*(.5+f*(2.-1.5*f));
    vec2 base=floor(u)+.5;
    float blend=1.-smoothstep(.94,1.48,footprint);
    vec2 mid=(base+mix(f,w2/w12,blend))/n;
    vec2 lo=(base-1.)/n,hi=(base+2.)/n;
    vec3 C=incident(atlas,vec3(mid,p.z));
    vec3 L=incident(atlas,vec3(lo.x,mid.y,p.z));
    vec3 R=incident(atlas,vec3(hi.x,mid.y,p.z));
    vec3 T=incident(atlas,vec3(mid.x,lo.y,p.z));
    vec3 B=incident(atlas,vec3(mid.x,hi.y,p.z));
    vec3 low=min(C,min(min(L,R),min(T,B)));
    vec3 high=max(C,max(max(L,R),max(T,B)));
    vec2 outside=(w0+w3);
    float norm=1.-outside.x*outside.y;
    vec3 slope=(w12.y*(w0.x*(L-C)+w3.x*(R-C))
               +w12.x*(w0.y*(T-C)+w3.y*(B-C)))/norm;
    // Reuse the cross for a luma-gated microcontrast pass in linear light.
    // Reject quiet gradients, dark grain and large specular transitions.
    const vec3 Y=vec3(.2126,.7152,.0722);
    float contrast=dot(high-low,Y)/(.047+dot(high+low,Y));
    float quiet=smoothstep(.012,.064,contrast);
    float edge=1.-smoothstep(.52,.91,contrast);
    float gain=.17*smoothstep(.048,.22,contrast)*edge;
    vec3 detail=C-.25*(L+R+T+B);
    // A small negative lobe beside a bright filament can overwhelm a dark
    // texel. Keep the central pair and damp that lobe at HDR boundaries.
    vec3 cr=clamp(C+blend*quiet*(.05+.95*edge)*slope,low,high);
    result=clamp(cr+blend*gain*detail,low,high);
  }
  return result;
}
// Integrate window shafts only up to the reconstructed hit.
float shafts(vec3 d,float t){
  vec3 start=eye+shift;
  // Never integrate beyond the sill into the sea, even on long sky rays.
  float reach=min(t,(start.z-aperture.w)/max(.001,-d.z));
  reach=min(reach,(aperture.w+2.26-start.z)/max(.001,d.z));
  #ifdef LITE
    const int steps=4;
  #else
    const int steps=10;
  #endif
  float ds=reach/float(steps);
  float footprint=.33*ds*length(d.xy+d.z*sunSlope);
  float sum=0.;
  for(int i=0;i<steps;i++){
    float s=ds*(float(i)+.5);
    sum+=windowLight(start+d*s,footprint)*smoothstep(.06,.56,s);
  }
  float forward=max(dot(d,normalize(vec3(sunSlope,-1.))),0.);
  float cone=forward*forward;
  float phase=.072+cone*cone*(.545+.383*cone*cone);
  return .103*sum*ds*phase*(.78+.22*windowOpen);
}
// The projector maps directions from the actual globe to reconstructed
// surfaces. Its pattern is independent of the viewer's yaw and zoom.
float randomCell(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float cloudCell(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(randomCell(i),randomCell(i+vec2(1,0)),f.x),
    mix(randomCell(i+vec2(0,1)),randomCell(i+1.),f.x),f.y);
}
// Stereographic projection with a bounded pixel footprint. Do not smear
// disjoint depth samples across the edges of beams.
vec3 constellations(vec2 uv,float n,float aa,float seed){
  vec2 p=uv*n+seed,cell=floor(p);
  float f=randomCell(cell);
  vec2 delta=fract(p)-.5-.72*(vec2(randomCell(cell+3.32),randomCell(cell-22.14))-.5);
  float mag=pow(f,12.);
  float sigma=.016+.030*mag;
  float den=sigma*sigma+aa*aa*n*n;
  float pin=dot(delta,delta)/den;
  float core=exp(-pin)+.052*exp(-pin*.109);
  vec3 hue=mix(vec3(.61,.76,1.),vec3(1.,.899,.71),smoothstep(.59,.85,randomCell(cell.yx+12.)));
  return hue*core*(sigma*sigma/den)*(.105+1.26*mag)*smoothstep(.24,.93,f);
}
vec3 ceilingLight(vec3 P){
  vec3 v=P-fxOrigin;
  vec3 dir=normalize(v);
  vec3 q=dir+2.*cross(fxInverse.xyz,cross(fxInverse.xyz,dir)+fxInverse.w*dir);
  vec2 u=q.xz/max(.38,1.+q.y);
  float aa=min(.00125,.37*max(length(dFdx(u)),length(dFdy(u))));
  float mag=cloudCell(u*15.)+.27*cloudCell(u*43.);
  float dist=u.x+.44*u.y+.078+.075*sin(8.*u.y)+.108*(mag-.67);
  float band=exp(-dist*dist*110.);
  vec3 dots=constellations(u,39.,aa,12.)*1.14+constellations(u,82.,aa,34.)*.59;
  dots+=band*constellations(u,158.,aa,67.)*.63;
  vec3 silver=vec3(.052,.102,.21)*band*(.013+.13*mag*cloudCell(u*235.));
  return (dots+silver)*fxGalaxy*mix(.23,1.,night)*smoothstep(.01,.41,dir.y)
     *smoothstep(1.65,2.11,P.y)*min(1.2,6.8/(.4+dot(v,v)));
}
void main(){
#ifdef LINEN
  if(linenResult.x<.0001)discard;
  vec3 d=normalize(linenRay);
  vec3 local=transpose(axes)*d;
#else
  vec3 local=normalize(vec3(screen*lens,-1.));
  vec3 d=axes*local;
#endif
  if(abs(fxPet)>.0001&&d.x>.35){
    vec3 point=eye+shift+d*((1.232-eye.x-shift.x)/d.x);
    vec2 spot=(point.zy-vec2(.448,.798))/vec2(.196,.238);
    float weight=1.-smoothstep(.35,1.,dot(spot,spot));
    d=normalize(d+weight*fxPet*vec3(0.,-.018*spot.y-.006,.009*spot.x));
  }
  vec3 p=faceUV(d);
  float delta=dot(d,shift);
  float along=max(.02,radial(motionDepth,p)-delta);
  vec3 fromProbe=d*along+shift;
  // Button travel along the local surface normal. Move the source rays
  // before sampling the insets so the moving artwork and depth stay together.
  float keyShadow=0.;
  if(fxClock>0. && d.z>.51 && d.y<-.1){
    vec3 key=eye+fromProbe*((.6086-eye.y)/fromProbe.y);
    vec2 edge=abs(key.xz-vec2(fxButtonX,1.23375));
    float stroke=(1.-smoothstep(.013,.018,edge.x))*(1.-smoothstep(.020,.029,edge.y))*fxClock;
    fromProbe.y+=.0036*stroke*(fromProbe.y/(.6086-eye.y));
    keyShadow=.26*stroke;
  }
  if(fxMouse>0. && d.z<-.37 && d.y<-.17){
    vec3 cap=eye+fromProbe*((.782-eye.y)/fromProbe.y);
    vec2 uv=cap.xz-vec2(.263,-1.068);
    float mask=1.-smoothstep(.64,1.1,length(uv/vec2(.022,.037)));
    float stroke=mask*fxMouse;
    fromProbe.y+=.00148*stroke*(fromProbe.y/(.782-eye.y));
    keyShadow=stroke*(.132+.18*smoothstep(.006,.018,abs(uv.x)));
    vec3 hub=eye+fromProbe*((.794-eye.y)/fromProbe.y);
    vec2 rim=hub.xz-vec2(.28097,-1.062);
    float seat=(1.-smoothstep(.0035,.0055,abs(rim.x)))*(1.-smoothstep(.009,.017,abs(rim.y)));
    fromProbe.z+=.0022*seat*fxMouse*(fromProbe.y/(.794-eye.y));
    keyShadow+=.27*seat*fxMouse*(.55+.45*cos(2300.*rim.y+5.5*fxMouse));
  }
  // Continue the vertical plaster and jamb from just above the former
  // rear switch. Apply the same lookup to every pass, inset and depth.
  if(fromProbe.z>0. && d.z>.97){
    vec2 at=eye.xy+fromProbe.xy*((1.919-eye.z)/fromProbe.z);
    vec2 rel=at-vec2(.221,1.096);
    float cover=(1.-smoothstep(.051,.067,abs(rel.x)))*(1.-smoothstep(.087,.108,abs(rel.y)));
    if(cover>0.){
      float src=1.096+(rel.y<0.?-.112:.112)+.16*rel.y;
      fromProbe.y=mix(fromProbe.y,(src-eye.y)*fromProbe.z/(1.919-eye.z),cover);
    }
  }
  // The original hoops were in the static panorama. Continue the
  // adjacent rod grain across each old ring seat before sampling colour
  // AND depth. Retain the original finials and supports.
  if(d.z<-.57&&d.y>.34){
    vec3 rail=eye+fromProbe*((-1.79278-eye.z)/fromProbe.z);
    float side=sign(rail.x),a=abs(rail.x);
    if(rail.y>2.032&&rail.y<2.133&&a>.794&&a<1.317){
      float lo=.82542;
      float mid=side<0.?1.03866:1.05939;
      float end=side<0.?1.25708:1.28819;
      float stepX=a<mid?(mid-lo)/3.:(end-mid)/3.;
      float k=clamp(floor((a-mid)/stepX+.5),-3.,3.);
      float seat=mid+k*stepX;
      float patchWidth=mix(.028,.014,smoothstep(.019,.039,abs(rail.y-2.09417)));
      float edge=(1.-smoothstep(.84*patchWidth,patchWidth,abs(a-seat)))*
        smoothstep(2.032,2.042,rail.y)*(1.-smoothstep(2.124,2.133,rail.y));
      float sampleX=seat+(k>1.5?-.5:.5)*stepX+.084*(a-seat);
      fromProbe.x=mix(fromProbe.x,(side*sampleX-eye.x)*fromProbe.z/(-1.79278-eye.z),edge);
    }
  }
  // The previous rear basket and motor live in the static probe. Reproject
  // background only inside their footprint, before sampling any light group
  // or depth. Keep vertical wood grain and both frame edges registered.
  float fanFill=0.;
  vec3 originalRay=fromProbe;
  if(seatedFan>.5&&d.z>.65&&d.x<-.25&&d.y<.03){
    const vec3 hub=vec3(-1.2429166,.9683334,1.5322222);
    vec3 ray=d+shift/max(1.,(1.91-eye.z)/d.z);
    vec2 q=eye.xy+(hub.z-eye.z)*ray.xy/ray.z-hub.xy;
    float radius=length(q-vec2(.004,.001));
    if(radius<.288){
      float end=sqrt(max(.0001,.267*.267-(q.x-.004)*(q.x-.004)));
      vec2 b=q;
      if(q.x<-.086){
        // Keep the post's grain in the same column on both sides of the rim.
        b.y=sign(q.y)*max(abs(q.y),end+.011+.08*(end-abs(q.y)));
      }else if(q.x>.135&&q.y>.132){
        // Continue the moulding along its two edges, leaving the photo intact.
        if(q.y<.159)b.x=.311+.23*q.x;
        else b.y=.31+.15*q.y;
      }else if(q.y>.122){
        b.y=max(q.y,.279+.12*(.261-q.y));
      }else if(q.y<-.107&&q.x<.16){
        // Sample the shadow on the wall at the foot of the basket. Avoid
        // the small strip of the original neck which continues below it.
        b.x=q.x>.005&&q.x<.093?(q.x<.052?-.002:.099):q.x;
        b.y=min(q.y,-.271+.17*(q.y+.26));
      }else{
        b.x=.33-.205*q.x;
        b.y=min(.117,q.y);
      }
      fromProbe=vec3(hub.xy+b,hub.z)-eye;
      fanFill=1.-smoothstep(.254,.288,radius);
    }
  }
  // The old fixed sash had two tenons at the foot (one is below
  // the first lattice row). Reuse the grain above on the SAME post,
  // before both cube and inset lookups. The groove itself stays dark.
  float reveal=0.;
  if(fromProbe.z<0. && abs(fromProbe.x)>.1){
    float tJ=(sign(fromProbe.x)*1.266319-eye.x)/fromProbe.x;
    vec3 jamb=eye+fromProbe*tJ;
    if(jamb.z> -1.956 && jamb.z< -1.833 && jamb.y>.971 && jamb.y<2.04){
      float zGate=smoothstep(-1.950,-1.936,jamb.z)*(1.-smoothstep(-1.870,-1.853,jamb.z));
      float row=clamp(floor((jamb.y-.98291667)/.17402778+.5),1.,5.);
      float dy=abs(jamb.y-.98291667-row*.17402778);
      float foot=step(.975,jamb.y)*(1.-smoothstep(1.025,1.050,jamb.y));
      float band=1.-smoothstep(.014,.029,dy);
      reveal=zGate*max(foot,band);
      if(foot*zGate>0.){
        float source=1.031+.26*(jamb.y-.975);
        fromProbe.y=mix(fromProbe.y,(source-eye.y)/tJ,foot*zGate);
      }
    }
  }
  p=faceUV(fromProbe);
  // Keep a single smooth reprojection for every co-located view.
  // A second, independent sample preserves 16-bit per-pixel occlusion.
  float t=max(.02,radial(depthMaps,p)-delta);
  // Separate the local washi contribution inside the existing lamp pass.
  // No additional texture or additional light-map sample is needed.
  vec3 offset=(eye+shift+t*d-vec3(1.5235,1.366,1.5293))*vec3(1.,.76,1.);
  float zone=1.-smoothstep(.275,1.035,length(offset));
  lampAtHit=mix(lamp,fxPaper,zone);
  // Modulate direct daylight only. Other layers and the exterior sea
  // retain their independent, linear contributions.
  sunAtHit=1.-night;
  float veiling=.5*(curtains.x+curtains.y);
  if(veiling>.0001){
    vec3 surface=eye+shift+t*d;
    float distanceToGlass=surface.z+1.78;
    vec2 rayAtGlass=surface.xy+distanceToGlass*sunSlope;
    float draped=max((1.-smoothstep(-.071,.071,rayAtGlass.x+.8254*(1.-curtains.x)))*smoothstep(.0,.17,curtains.x),
        smoothstep(-.071,.071,rayAtGlass.x-.8254*(1.-curtains.y))*smoothstep(.0,.17,curtains.y));
    float lit=(1.-smoothstep(1.25,1.51,abs(rayAtGlass.x)))*(1.-smoothstep(.54,.76,abs(rayAtGlass.y-1.51)));
    sunAtHit*=1.-smoothstep(-.014,.15,distanceToGlass)*(.135*veiling+.375*draped*lit);
  }
  // The top tier occupies two 18-slice pages. Fade only in scene-linear
  // light; the previous optical depth must never mask the new foreground.
  // Evaluate narrow views first. Where a probe has full coverage no cube
  // colour fetches are needed. Keep the original first-hit depth independent.
  float pixel=lens.y*(-local.z)/max(viewportHeight,1.);
  vec3 c=vec3(0.);
  float leftover=1.,zBase=t;
  for(int i=0;i<ROOM_INSETS;i++){
    if(i>=insetCount)break;
    vec3 h=insetViews[i]*fromProbe;
    if(h.z<=max(abs(h.x),abs(h.y)))continue;
    vec2 xy=h.xy/h.z;
    float edge=max(abs(xy.x),abs(xy.y));
    if(edge>=1.)continue;
    vec3 uv=vec3(xy*.5+.5,insetLayer[i]);
    // Feather the narrowest view into its next broadest neighbour, then the cube.
    float coverage=insetMix[i]*leftover*(1.-smoothstep(.73,1.,edge));
    coverage*=1.-reveal;
    if(coverage<=0.)continue;
    mat3 basis=insetViews[i];
    float zoom=length(vec3(basis[0].x,basis[1].x,basis[2].x));
    float cone=pixel*zoom*length(fromProbe)/h.z;
    c+=coverage*lighting(detailLightMaps,uv,cone);
    t+=coverage*(max(.02,radial(detailDepthMaps,uv)-dot(d,shift))-zBase);
    leftover-=coverage;
    if(leftover<.0008)break;
  }
  if(leftover>0.){
    vec3 a=abs(fromProbe);
    float cone=pixel*length(a)/max(max(a.x,a.y),a.z);
    vec3 background=vec3(0.);
    if(splitAtlas&&p.z>=3.)background=lighting(extraLightMaps,vec3(p.xy,p.z-3.),cone);
    else background=lighting(lightMaps,p,cone);
    if(p.z==previewFace)
      background=mix(background,lighting(extraLightMaps,vec3(p.xy,previewSlice),cone),previewMix);
    if(tierMix<1.&&p.z!=previewSlice)background=mix(incident(previousMaps,p),background,tierMix);
    c+=leftover*background;
  }
  if(fanFill>0.){
    t=max(t,(1.82-eye.z-shift.z)/d.z);
    if(fanFill<1.){
      vec3 natural=faceUV(originalRay);
      vec3 edge;
      if(splitAtlas&&natural.z>=3.)edge=incident(extraLightMaps,vec3(natural.xy,natural.z-3.));
      else edge=incident(lightMaps,natural);
      c=mix(edge,c,fanFill);
    }
  }
  c*=1.-keyShadow;
  if(night<.999)c+=vec3(1.,.565,.201)*shafts(d,t)*(1.-night)*(1.-.37*veiling);
  c*=vec3(1.-.035*fxCool,1.+.009*fxCool,1.+.062*fxCool);
  if(fxGalaxy>.0001){
    vec3 P=eye+shift+t*d;
    if(P.y>1.70&&P.z> -1.84&&P.z<1.994&&abs(P.x)<1.82)
      c+=ceilingLight(P);
  }
  // Apply one scale to all three channels, preserving hue on bright varnish,
  // glass and the source of the sun. Leave shadows and midtones untouched.
#ifdef LINEN
  c*=1.+linenResult.y;
#endif
  // Work on the linear panorama before AgX. The cool bias is proportional
  // to exposed shadow detail so that the black point stays black.
  float luma=dot(c,vec3(.2126,.7152,.0722));
  float cool=1.-smoothstep(.016,.206,luma);
  float hotWood=smoothstep(.09,.94,luma)*(1.-smoothstep(1.85,5.,luma));
  vec3 dusk=c*vec3(.99,.985,1.)+cool*(luma*vec3(.048,.049,.245)-.053*c);
  dusk+=hotWood*c*vec3(.114,.040,-.061);
  float amber=smoothstep(-.28,.4,(c.r-c.b)/(.055+luma));
  vec3 midnight=c*mix(vec3(.883,.979,1.128),vec3(1.108,1.018,.916),amber);
  c=mix(dusk,midnight,night);
  // Preserve a pink afterglow at intermediate sun angles.
  if(twilight>0.){
    float rim=smoothstep(0.,.33,twilight)*(1.-smoothstep(.41,.84,twilight));
    float blue=smoothstep(.32,.65,twilight)*(1.-smoothstep(.69,1.,twilight));
    c*=vec3(1.)+rim*vec3(.115,-.073,.132)+blue*vec3(-.156,-.084,.327);
  }
  vec4 plate=textureLod(filmGlow,p,0.);
  plate*=plate;
  float red=dot(plate,vec4(.24*sunAtHit*(1.-.4*veiling),.17*lampAtHit,.0,.108*gal));
  vec2 edgeUV=min(p.xy,1.-p.xy);
  float gain=smoothstep(.0,.045,min(edgeUV.x,edgeUV.y))*(.22+.78*filmStrength);
  c+=gain*(vec3(1.,.333,.102)*red+vec3(.014,.028,.064)*plate.b*night)/(1.+.48*luma);
  float peak=max(c.r,max(c.g,c.b));
  float hot=max(peak-3.,0.);
  c*=(min(peak,3.)+hot/(1.+.061*hot))/max(peak,1.e-6);
  float z=max(clipRange.x,-(t+.012)*local.z);
#ifdef LINEN
  z=max(clipRange.x,linenResult.z+.012);
#endif
  gl_FragDepth=clamp(clipRange.y*(z-clipRange.x)/(z*(clipRange.y-clipRange.x)),0.,1.);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if(filmStrength>.001){
    vec2 frame=local.xy/max(.01,-local.z)/lens;
    float shoulder=dot(frame,frame);
    float grain=randomCell(floor(gl_FragCoord.xy)+mod(floor(filmTime*24.),127.)*vec2(17.,31.))-.5;
    vec3 tone=gl_FragColor.rgb;
    tone*=1.-vec3(.017,.023,.027)*shoulder*shoulder;
    tone+=grain*.019*(.41+.59*smoothstep(.015,.24,tone.g))*(1.-smoothstep(.79,1.,tone.g));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,tone,filmStrength);
  }
}
`

