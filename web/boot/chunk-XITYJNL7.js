function Ma(e,a){let r=u=>document.querySelector(u),o=document.body,t=new AbortController,s=t.signal,c=[],n=()=>[...document.querySelectorAll("dialog[open]")].at(-1);function i(){if(e.puzzleAPI?.active)return"puzzle";if(o.dataset.caseCatalog)return"catalog";if(e.inspectAPI?.active)return e.postersAPI?.state.container?"poster":"held";if(e.fxAPI?.modal)return"optics";let u=n();if(u)return u.id==="vinylPicker"?"vinyl":"dialog";if(!r("#mixer").hidden||!r("#tuner").hidden)return"menu";if(o.classList.contains("in-album"))return"gallery";if(e.keepsakesAPI?.active)return"keepsake";let l=e.vinylAPI?.getState()?.phase;return l&&l!=="idle"?"vinyl":c.length?"drawer":a.study()||o.dataset.channel==="gallery"?"focus":"roam"}function b(){let u=i();if(e.ramuneAPI?.lamunation.active&&["roam","focus","drawer","vinyl"].includes(u))return e.ramuneAPI.cancelShow();if(e.cinemaAPI?.zen&&["roam","focus","drawer","menu"].includes(u))return e.cinemaAPI.setZen(!1),!0;if(["roam","focus","drawer"].includes(u)&&e.fxAPI?.cancelBed?.()||["roam","focus","drawer"].includes(u)&&e.eggsAPI?.cancel())return!0;switch(u){case"puzzle":return e.puzzleAPI.dismiss();case"optics":return e.fxAPI.back();case"catalog":return e.casesAPI?.dismiss?.()??!1;case"poster":case"held":return e.inspectAPI.close(),!0;case"menu":case"gallery":return a.backUI();case"dialog":case"vinyl":{let l=n();return l?(l.id==="viewer"?l.querySelector("#close")?.click():l.close(),!0):a.backFocus()}case"keepsake":return e.keepsakesAPI.close();case"drawer":return e.drawerAPI.close(c.at(-1));case"focus":return a.backFocus();default:return!1}}let f={get mode(){return i()},get blocked(){return["puzzle","menu","gallery","dialog","vinyl","optics"].includes(i())},take(){a.cancel(),e.keepsakesAPI?.close(!1),a.hideMenu()},release:a.cancel,back:b,drawer(u,l){let h=c.indexOf(u);h>=0&&c.splice(h,1),l&&c.push(u)}};e.interaction=f;function d(u){if(o.dataset.caseCatalog)return;let l=u.type==="contextmenu";if(!l&&u.key!=="Escape"||l&&u.target.closest?.("input,textarea,[contenteditable=true]"))return;(u.repeat||b()||l)&&(u.preventDefault(),u.stopImmediatePropagation(),a.cancel())}window.addEventListener("keydown",d,{capture:!0,signal:s}),window.addEventListener("contextmenu",d,{capture:!0,signal:s}),window.addEventListener("blur",a.cancel,{signal:s}),window.addEventListener("hashchange",()=>{e.inspectAPI?.restoreNow(),a.cancel()},{capture:!0,signal:s}),window.addEventListener("pagehide",u=>{u.persisted||t.abort()},{signal:s})}var ht=[400,1200,2500],Te=[],We=new Set,Qt=/^(h2|h3)/.test(performance.getEntriesByType("navigation")[0]?.nextHopProtocol||""),$t=Qt?matchMedia("(pointer:coarse)").matches?4:6:4,Ke=0,Xe=0,Jt=e=>new Promise(a=>setTimeout(a,e));function Ye(){for(;!Ke&&Xe<$t&&Te.length;)Xe++,Te.shift()()}function ea(e,a){return new Promise((r,o)=>{let t=()=>{let n=Te.indexOf(s);return n<0?!1:(Te.splice(n,1),e?.removeEventListener("abort",c),!0)},s=()=>{e?.removeEventListener("abort",c),r(!1)},c=()=>{t()&&o(e.reason)};Te.push(s),e?.addEventListener("abort",c,{once:!0}),a?.then(n=>{n&&t()&&r(!0)}),Ye()})}function mt(){if(++Ke===1)for(let e of[...We].slice(1))e.abort()}function ta(e,a,r){let o=AbortSignal.timeout?.(r),t=[e,a?.signal,o].filter(Boolean);if(o&&AbortSignal.any)return{signal:AbortSignal.any(t),dispose(){}};let s=new AbortController,c=i=>s.abort(i.target.reason),n=o?null:setTimeout(()=>s.abort(new DOMException("Request timed out","TimeoutError")),r);for(let i of t)i.aborted?s.abort(i.reason):i.addEventListener("abort",c,{once:!0});return{signal:s.signal,dispose(){clearTimeout(n);for(let i of t)i.removeEventListener("abort",c)}}}async function Pe(e,a={},r=o=>o){let{promote:o,...t}=a,s=t.priority==="high",c=t.priority==="low",n=/\/(?:data\/2048\/|models\/.*\.glb\b)/.test(new URL(e,document.baseURI).pathname);s&&mt();try{for(let i=0;;){t.signal?.throwIfAborted(),c&&await ea(t.signal,o)&&(s=!0,c=!1,t.priority="high",mt());let b=c&&n?new AbortController:null;b&&We.add(b);let f=ta(t.signal,b,s?1e4:3e4),d;try{let u={...t,signal:f.signal};i&&(u.cache="reload");let l=new Promise((A,v)=>{d=()=>v(f.signal.reason),f.signal.addEventListener("abort",d,{once:!0})});f.signal.throwIfAborted();let h=fetch(e,u).then(A=>{if(f.signal.throwIfAborted(),!A.ok)throw Error(A.status+" "+e);return r(A)});return await Promise.race([h,l])}catch(u){if(t.signal?.aborted)throw t.signal.reason;if(b?.signal.aborted)continue;if(i>=ht.length)throw u}finally{f.signal.removeEventListener("abort",d),f.dispose(),b&&We.delete(b),c&&(Xe--,Ye())}await Jt(ht[i++])}}finally{s&&(Ke--,Ye())}}var Ta=(e,a)=>Pe(e,a,r=>r.json());function aa(e,a,r="high",o=new e.Texture,t,s){return Pe(a,{priority:r,signal:t,promote:s,cache:"force-cache"},async c=>{let n=new Image,i=URL.createObjectURL(await c.blob());try{return n.src=i,await n.decode(),o.image=n,o.needsUpdate=!0,o}finally{URL.revokeObjectURL(i)}})}function de(e,a="low"){return{load(r,o,t,s){let c=new e.Texture;return aa(e,r,a,c).then(o,s||(()=>{})),c}}}function Ca(e,a){let{width:r,data:o}=a.image,t=r>>1,s=t*t,c=new Uint8Array(s*6*4),n=Float32Array.from({length:256},(h,A)=>(2**(A*11.000704/255)-1)/128),i=new Float32Array(s),b=new Float32Array(s),f=new Float32Array(s);function d(h,A,v,T,C){let E=1/(2*C+1);for(let B=0;B<t;B++){let p=B*T,M=C*h[p];for(let k=0;k<=C;k++)M+=h[p+v*k];for(let k=0;k<t;k++)A[p+k*v]=M*E,M+=h[p+Math.min(t-1,k+1+C)*v]-h[p+Math.max(0,k-C)*v]}}let u=h=>.47*n[o[h]]+.41*n[o[h+1]]+.12*n[o[h+2]];for(let[h,A,v]of[[0,1,1.17],[1,3,1.03],[2,2,.52],[3,5,1.31]])for(let T=0;T<6;T++){let C=(T*6+A)*4*r*r;for(let E=0,B=0;E<t;E++)for(let p=0;p<t;p++,B++){let M=C+8*(p+r*E),k=M+4*r,P=u(M),y=u(M+4),m=u(k),x=u(k+4),S=Math.max(0,.17*(P+y+m+x)+.32*Math.max(P,y,m,x)-v);i[B]=S/(1.7+S)}d(i,b,1,t,1),d(b,i,t,1,1),f.set(i);for(let E=0;E<2;E++)d(i,b,1,t,4),d(b,i,t,1,4);for(let E=0;E<s;E++)c[4*(T*s+E)+h]=Math.round(255*Math.sqrt(.51*f[E]+.49*i[E]))}let l=new e.DataArrayTexture(c,t,t,6);return l.minFilter=l.magFilter=e.LinearFilter,l.generateMipmaps=!1,l.needsUpdate=!0,{filmGlow:{value:l}}}var qa=`
varying vec2 screen;
void main(){screen=position.xy;gl_Position=vec4(position.xy,0.,1.);}
`,ra=`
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
`,Ra=`
precision highp sampler2DArray;
${ra}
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
`;var $={title:"夏影",latin:"NATSUKAGE",author:"夏影",github:"https://github.com/passerby214926",caption:"八月二十三日",date:"08.23",lines:["从阁楼望出去，海面像一卷金箔。","「最后一班电车，还赶得上吗？」","我合上那本只剩两页的夏日历。","楼下的风铃响了两声。是她的暗号。","「走吧，明年再把结局读完。」","后来，每到八月，我总会打开这扇窗。"],quotes:["相纸会褪色，风吹过窗帘的那一秒却一直留着。","那年暑假，我们把整片海都钉在了墙上。","照片背面只有日期，和一行写得很轻的「明年见」。"]},Ia=new URL("./art/collection.json?v=7.4",new URL("../config.js",import.meta.url).href),be=[{title:"风经过旧窗",voice:"钢琴",bpm:76,roots:[48,43,45,41,50,45,41,43],melody:[[76,79,0,83,81,0,79,0],[74,0,71,74,79,0,0,0],[72,76,81,0,83,84,0,81],[79,0,76,0,72,0,0,0],[77,81,0,84,86,0,84,81],[76,0,72,74,76,0,0,0],[69,72,77,0,76,74,0,72],[71,0,74,0,79,0,0,0]]},{title:"玻璃星屑",voice:"八音盒",bpm:88,roots:[53,48,50,46,43,48,53,48],melody:[[81,0,84,88,0,86,0,84],[79,0,84,0,83,0,0,0],[77,81,86,0,89,0,84,0],[82,0,77,0,74,0,0,0],[79,82,0,86,0,84,82,0],[76,79,84,0,88,0,86,0],[84,81,0,77,0,81,0,84],[83,0,79,0,76,0,0,0]]},{title:"放学后的慢车",voice:"Lo-Fi 键琴",bpm:70,roots:[50,43,47,45,43,42,40,45],melody:[[0,66,69,0,73,0,71,0],[0,67,0,71,74,0,69,0],[66,0,62,0,0,66,69,71],[0,73,0,69,64,0,0,0],[67,0,71,0,76,0,74,0],[0,69,66,0,61,64,0,0],[64,67,71,0,74,0,0,76],[73,0,0,69,0,64,0,0]]},{title:"八月的回信",voice:"柔音钢琴",bpm:64,roots:[51,46,48,44,41,43,44,46],melody:[[79,0,77,75,0,70,0,0],[74,0,77,0,82,0,0,0],[84,0,79,75,0,74,75,0],[72,0,0,68,70,0,0,0],[65,68,72,0,75,0,77,0],[74,0,70,0,67,0,0,0],[68,72,75,0,79,0,80,0],[77,0,74,0,70,0,0,0]]}],vt=[{title:"夏日图库",note:"插画与风景",href:"./gallery/",art:"lighthouse"},{title:"夏日拼图 · 祈莉",note:"白裙、野餐与三幅夏日风景",href:"#puzzle",cover:"./art/puzzle/cover.webp?v=8.7b12a"},{title:"书架收藏",note:"随机抽一盒游戏",href:"#shelf",art:"bookmark"},{title:"CRT 点唱机",note:"合成音乐与环境音",href:"#music",art:"piano"},{title:"GitHub ↗",note:"个人主页",href:$.github,art:"screen"}],he=[{id:"home",title:"桌前",target:"main",fov:83,mobile:97},{id:"gallery",title:"画墙",target:"gallery",fov:47,mobile:100},{id:"music",title:"点唱机",target:"sub",fov:34,mobile:57},{id:"shelf",title:"书架",target:"shelf",fov:94,mobile:99},{id:"night",title:"窗边",target:"window",fov:52,mobile:68},{id:"rest",title:"榻榻米",target:"rear",fov:79,mobile:90},{id:"vinyl",title:"黑胶",target:"turntable",fov:86,mobile:99}];var wt={"art/cases/v15282-front.webp":["art/hires/cases/v15282-front.webp",1200,848,"66d3c2e9e"],"art/cases/v57740-front.webp":["art/hires/cases/v57740-front.webp",850,1200,"bfc02f0ec"],"art/cases/v56650-front.webp":["art/hires/cases/v56650-front.webp",846,1200,"ee4772e8d"],"art/cases/v51477-front.webp":["art/hires/cases/v51477-front.webp",1200,856,"7bbffa4d9"],"art/cases/v47552-front.webp":["art/hires/cases/v47552-front.webp",848,1200,"e422523fe"],"art/cases/v43448-front.webp":["art/hires/cases/v43448-front.webp",714,1024,"8b7686a36"],"art/cases/v15077-front.webp":["art/hires/cases/v15077-front.webp",822,1120,"bc0180785"],"art/cases/v18115-front.webp":["art/hires/cases/v18115-front.webp",1061,1200,"68c9c21ec"],"art/cases/v14069-front.webp":["art/hires/cases/v14069-front.webp",822,1120,"5b77d847b"],"art/cases/v31632-front.webp":["art/hires/cases/v31632-front.webp",1200,840,"44408c728"],"art/cases/v10957-front.webp":["art/hires/cases/v10957-front.webp",772,1024,"5aeead8e2"],"art/cases/v10957-back.webp":["art/hires/cases/v10957-back.webp",903,1200,"5d17936b4"],"art/cases/v29884-front.webp":["art/hires/cases/v29884-front.webp",1200,743,"ec9b2bc02"],"art/cases/v55002-front.webp":["art/hires/cases/v55002-front.webp",1200,968,"714db7ca2"],"art/cases/v55002-back.webp":["art/fullback/cases/v55002-back.webp",2176,1759,"728168228"],"art/cases/v16515-front.webp":["art/hires/cases/v16515-front.webp",1200,837,"dae9c3681"],"art/cases/v16889-front.webp":["art/hires/cases/v16889-front.webp",844,1200,"ee226909e"],"art/cases/v60462-front.webp":["art/hires/cases/v60462-front.webp",843,1200,"617a2595f"],"art/cases/v58598-front.webp":["art/hires/cases/v58598-front.webp",1200,758,"46d5e12c7"],"art/cases/v32624-front.webp":["art/hires/cases/v32624-front.webp",1200,824,"3611b6cc8"],"art/cases/v12435-front.webp":["art/hires/cases/v12435-front.webp",850,1200,"a1044761f"],"art/cases/v11726-front.webp":["art/hires/cases/v11726-front.webp",822,1120,"39bba0d39"],"art/cases/v5834-front.webp":["art/hires/cases/v5834-front.webp",852,1200,"86dc4705f"],"art/cases/v28034-front.webp":["art/hires/cases/v28034-front.webp",1024,732,"e0e14bdde"],"art/cases/v26180-front.webp":["art/hires/cases/v26180-front.webp",958,1200,"0261c48cf"],"art/cases/v21295-front.webp":["art/hires/cases/v21295-front.webp",1200,822,"31163667c"],"art/cases/v20466-front.webp":["art/hires/cases/v20466-front.webp",1120,174,"3fc99dbd0"],"art/cases/v26999-front.webp":["art/hires/cases/v26999-front.webp",800,1200,"b3cd53161"],"art/cases/v17038-front.webp":["art/hires/cases/v17038-front.webp",1200,848,"10c21d55d"],"art/cases/v14887-front.webp":["art/hires/cases/v14887-front.webp",800,1200,"4f8a327ef"],"art/cases/v31262-front.webp":["art/hires/cases/v31262-front.webp",822,1120,"4d6ae2dd0"],"art/cases/v18187-front.webp":["art/hires/cases/v18187-front.webp",1200,848,"031d9b588"],"art/cases/v26765-front.webp":["art/hires/cases/v26765-front.webp",800,1200,"5f9926955"],"art/cases/v32797-front.webp":["art/hires/cases/v32797-front.webp",1200,848,"ec5bd68eb"],"art/cases/v36687-front.webp":["art/hires/cases/v36687-front.webp",824,1200,"7a7766611"],"art/cases/v10979-front.webp":["art/hires/cases/v10979-front.webp",1200,846,"70b0abd3e"],"art/cases/v9093-front.webp":["art/hires/cases/v9093-front.webp",1200,846,"68f8f613f"],"art/cases/v24803-front.webp":["art/hires/cases/v24803-front.webp",928,1024,"cfd8eb0c3"],"art/cases/v2835-front.webp":["art/hires/cases/v2835-front.webp",794,1120,"bd0215548"],"art/cases/v48420-front.webp":["art/hires/cases/v48420-front.webp",800,1200,"39321288f"],"art/cases/v19347-front.webp":["art/hires/cases/v19347-front.webp",863,1200,"d5a971d8d"],"art/cases/v52702-front.webp":["art/hires/cases/v52702-front.webp",1200,848,"3ed115ebc"],"art/cases/v28562-front.webp":["art/hires/cases/v28562-front.webp",734,1024,"cca5c5e60"],"art/cases/v15637-front.webp":["art/hires/cases/v15637-front.webp",1018,1024,"71bdb7a61"],"art/cases/v562-front.webp":["art/hires/cases/v562-front.webp",1024,712,"d74c154f9"],"art/cases/v20491-front.webp":["art/hires/cases/v20491-front.webp",1200,743,"5cdefd94b"],"art/cases/v26000-front.webp":["art/hires/cases/v26000-front.webp",800,1200,"662029c61"],"art/cases/v21405-front.webp":["art/hires/cases/v21405-front.webp",1200,804,"94a54bb26"],"art/cases/v19841-front.webp":["art/hires/cases/v19841-front.webp",1200,835,"ee7ac836c"],"art/cases/v13108-front.webp":["art/hires/cases/v13108-front.webp",822,1120,"61881ae33"],"art/cases/v19294-front.webp":["art/hires/cases/v19294-front.webp",1200,826,"ef682f98e"],"art/cases/v29187-front.webp":["art/hires/cases/v29187-front.webp",1200,827,"f98b15cf0"],"art/cases/v10557-front.webp":["art/hires/cases/v10557-front.webp",1200,881,"82976120b"],"art/cases/v17516-front.webp":["art/hires/cases/v17516-front.webp",822,1120,"c2fe7fee9"],"art/cases/v24002-front.webp":["art/hires/cases/v24002-front.webp",1024,1024,"fb6b4b187"],"art/cases/v18670-front.webp":["art/hires/cases/v18670-front.webp",1200,1015,"6cd283a31"],"art/cases/v10597-front.webp":["art/hires/cases/v10597-front.webp",871,1200,"9c4c25d96"],"art/cases/v6678-front.webp":["art/hires/cases/v6678-front.webp",869,1200,"4e985e9c3"],"art/cases/v22583-front.webp":["art/hires/cases/v22583-front.webp",1200,862,"99e19552a"],"art/cases/v26307-front.webp":["art/hires/cases/v26307-front.webp",1200,844,"cdd0eea00"],"art/cases/v18852-front.webp":["art/hires/cases/v18852-front.webp",845,1200,"a144aaf37"],"art/cases/v22303-front.webp":["art/hires/cases/v22303-front.webp",1200,818,"a1b04c3eb"],"art/cases/v22880-front.webp":["art/hires/cases/v22880-front.webp",800,1200,"96a4f022b"],"art/cases/v22847-front.webp":["art/hires/cases/v22847-front.webp",1200,782,"89ab8349f"],"art/cases/v31669-front.webp":["art/hires/cases/v31669-front.webp",800,1200,"c1dcc64c7"],"art/cases/v11269-front.webp":["art/hires/cases/v11269-front.webp",786,1120,"2e609cccf"],"art/cases/v23458-front.webp":["art/hires/cases/v23458-front.webp",752,1024,"7f0d98bf1"],"art/cases/v21523-front.webp":["art/hires/cases/v21523-front.webp",778,1100,"39c1b2c03"],"art/cases/v23863-front.webp":["art/hires/cases/v23863-front.webp",852,1200,"0b1297fce"],"art/cases/v24275-front.webp":["art/hires/cases/v24275-front.webp",1200,842,"1d184bf10"],"art/cases/v19712-front.webp":["art/hires/cases/v19712-front.webp",1200,818,"318bc1bcc"],"art/cases/v25931-front.webp":["art/hires/cases/v25931-front.webp",800,1200,"bb90c0b25"],"art/cases/v20002-front.webp":["art/hires/cases/v20002-front.webp",822,1120,"2f68adb53"],"art/cases/v50283-front.webp":["art/hires/cases/v50283-front.webp",800,1200,"947815bd1"],"art/cases/v10529-front.webp":["art/hires/cases/v10529-front.webp",1200,688,"36d6e541c"],"art/cases/v28634-front.webp":["art/hires/cases/v28634-front.webp",800,1200,"307efa972"],"art/cases/v3738-front.webp":["art/hires/cases/v3738-front.webp",1200,860,"1c0506ea8"],"art/cases/v3992-front.webp":["art/hires/cases/v3992-front.webp",703,1200,"7f9080ce6"],"art/cases/v1740-front.webp":["art/hires/cases/v1740-front.webp",866,1200,"c4c928162"],"art/cases/v13802-front.webp":["art/hires/cases/v13802-front.webp",822,1120,"aa9fdc7d1"],"art/cases/v2044-front.webp":["art/hires/cases/v2044-front.webp",1200,1187,"496abba16"],"art/cases/v20802-front.webp":["art/hires/cases/v20802-front.webp",950,1200,"ec6d1fe92"],"art/cases/v17642-front.webp":["art/hires/cases/v17642-front.webp",954,1200,"a9553e007"],"art/cases/v14022-front.webp":["art/hires/cases/v14022-front.webp",1002,1140,"f284e3a16"],"art/cases/v14022-spine.webp":["art/hires/cases/v14022-spine.webp",116,1140,"32228db27"],"art/cases/v16208-front.webp":["art/hires/cases/v16208-front.webp",800,1200,"86f2cb45c"],"art/cases/v16103-front.webp":["art/hires/cases/v16103-front.webp",845,1200,"a6a5e083d"],"art/cases/v16103-back.webp":["art/hires/cases/v16103-back.webp",854,1200,"83889c326"],"art/cases/v22746-front.webp":["art/hires/cases/v22746-front.webp",1200,848,"72abe19d1"],"art/cases/v20622-front.webp":["art/hires/cases/v20622-front.webp",800,1200,"f430695ac"],"art/cases/v29908-front.webp":["art/hires/cases/v29908-front.webp",800,1200,"859e67916"],"art/cases/v2045-front.webp":["art/hires/cases/v2045-front.webp",864,1200,"ee929fcfe"],"art/cases/v25135-front.webp":["art/hires/cases/v25135-front.webp",1142,1120,"aebfc8eb0"],"art/cases/v25838-front.webp":["art/hires/cases/v25838-front.webp",800,1200,"cf412c195"],"art/cases/v23199-front.webp":["art/hires/cases/v23199-front.webp",845,1200,"0ed10d4e4"],"art/cases/v38037-front.webp":["art/hires/cases/v38037-front.webp",800,1200,"e68585528"],"art/cases/v62758-front.webp":["art/hires/cases/v62758-front.webp",858,1200,"daad11e2c"],"art/cases/v1115-front.webp":["art/hires/cases/v1115-front.webp",800,1200,"0acac9d5b"],"art/cases/v30715-front.webp":["art/hires/cases/v30715-front.webp",1200,848,"7c3b83f64"],"art/cases/v47458-front.webp":["art/hires/cases/v47458-front.webp",1200,876,"f21765f34"],"art/cases/v27449-front.webp":["art/hires/cases/v27449-front.webp",1200,764,"b2cef1b7e"],"art/cases/v15584-front.webp":["art/hires/cases/v15584-front.webp",1200,856,"a1c0f59a5"],"art/cases/v16610-front.webp":["art/hires/cases/v16610-front.webp",848,1200,"bcb912285"],"art/cases/v22899-front.webp":["art/hires/cases/v22899-front.webp",800,1200,"f04d0d0d0"],"art/cases/v23388-front.webp":["art/hires/cases/v23388-front.webp",1200,845,"119430f38"],"art/cases/v61834-front.webp":["art/hires/cases/v61834-front.webp",1200,848,"22dd5c6fd"],"art/cases/v9984-front.webp":["art/hires/cases/v9984-front.webp",778,1120,"817b7ea9c"],"art/cases/v25884-front.webp":["art/hires/cases/v25884-front.webp",849,1200,"12adc8962"],"art/cases/v60663-front.webp":["art/hires/cases/v60663-front.webp",800,1200,"a8ae1f5d4"],"art/cases/v18681-front.webp":["art/hires/cases/v18681-front.webp",1200,960,"aaebbfcf0"],"art/cases/v18681-back.webp":["art/fullback/cases/v18681-back.webp",2176,1742,"ea7ffc7e5"],"art/cases/v14005-spine.webp":["art/hires/cases/v14005-spine.webp",88,1200,"6ee6b0e56"],"art/books/dc2-front.webp":["art/hires/books/dc2-front.webp",860,1200,"55e628eae"],"art/books/dearest-front.webp":["art/hires/books/dearest-front.webp",845,1200,"1257054a0"],"art/books/key-front.webp":["art/hires/books/key-front.webp",848,1200,"2c22c87b1"],"art/books/mono-front.webp":["art/hires/books/mono-front.webp",850,1200,"faf23471a"],"art/books/poem-front.webp":["art/hires/books/poem-front.webp",845,1200,"148836914"],"art/books/huke-front.webp":["art/hires/books/huke-front.webp",851,1200,"9d4aa05d0"],"art/screen.webp":["art/hires/screen.webp",1200,801,"a50550dad"],"gallery/raw/screen.webp":["art/hires/screen.webp",1200,801,"a50550dad"],"art/display/chara_icon1.png":["art/hires/display/chara_icon1.webp",784,940,"9f41f513e"],"art/display/chara_icon2.png":["art/hires/display/chara_icon2.webp",784,940,"5c956ba60"],"art/display/chara_icon3.png":["art/hires/display/chara_icon3.webp",784,940,"5a12f7ab9"],"art/display/chara_icon4.png":["art/hires/display/chara_icon4.webp",784,940,"7d9180afc"],"art/display/chara_icon7.png":["art/hires/display/chara_icon7.webp",784,940,"85ec69b84"],"art/display/chara_icon8.png":["art/hires/display/chara_icon8.webp",784,940,"dd67cd7a9"],"art/display/chara_stand1.png":["art/hires/display/chara_stand1.webp",1120,1536,"9af9e6ce8"],"art/display/chara_stand2.png":["art/hires/display/chara_stand2.webp",1097,1536,"773a50c82"],"art/display/chara_stand3.png":["art/hires/display/chara_stand3.webp",1114,1536,"159a3798b"],"art/display/chara_stand4.png":["art/hires/display/chara_stand4.webp",1254,1536,"c9ffb0132"],"art/display/floral-01.png":["art/hires/display/floral-01.webp",1015,1536,"214c9e617"],"art/display/floral-02.png":["art/hires/display/floral-02.webp",726,1536,"139e0531e"],"art/display/hero1.png":["art/hires/display/hero1.webp",1100,1484,"623f0998e"],"art/display/hero2.png":["art/hires/display/hero2.webp",1100,1484,"50e451aec"],"art/display/hero4.png":["art/hires/display/hero4.webp",1100,1484,"edd5fa12e"],"art/display/kimi-chara01.png":["art/hires/display/kimi-chara01.webp",723,1536,"383f14bbd"],"art/display/kimi-chara02.png":["art/hires/display/kimi-chara02.webp",723,1536,"12270a5d5"],"art/display/kimi-chara03.png":["art/hires/display/kimi-chara03.webp",723,1536,"5eae391ae"],"art/records/kanon.webp":["art/hires/records/kanon.webp",1200,1200,"08b811791"],"art/records/sakura-uta.webp":["art/hires/records/sakura-uta.webp",1182,1200,"bc90ceede"],"gallery/raw/bookmark.png":["art/hires/gallery/raw/bookmark.webp",768,1024,"6e8fcf78d"],"gallery/raw/fireflies.png":["art/hires/gallery/raw/fireflies.webp",768,1024,"c7701e022"],"gallery/raw/lighthouse.png":["art/hires/gallery/raw/lighthouse.webp",768,1024,"2ed4c9fd7"],"gallery/raw/maple.png":["art/hires/gallery/raw/maple.webp",768,1024,"85865c600"],"gallery/raw/matsuri.png":["art/hires/gallery/raw/matsuri.webp",768,1024,"605734baf"],"gallery/raw/piano.png":["art/hires/gallery/raw/piano.webp",768,1024,"4a672a22c"],"gallery/raw/sakura.png":["art/hires/gallery/raw/sakura.webp",768,1024,"ac3d4891c"],"gallery/raw/sunflowers.png":["art/hires/gallery/raw/sunflowers.webp",768,1024,"f7327161d"],"gallery/posters/kitchen.jpg":["art/hires/gallery/posters/kitchen.webp",1280,720,"cf5b77b27"],"gallery/posters/picnic.jpg":["art/hires/gallery/posters/picnic.webp",1800,1013,"ea7cae508"],"gallery/posters/walk-home.jpg":["art/hires/gallery/posters/walk-home.webp",1800,1013,"df1900ad6"],"art/cases/v15282-back.webp":["art/fullback/cases/v15282-back.webp",2176,1538,"d0ef14701"],"art/cases/v57740-back.webp":["art/fullback/cases/v57740-back.webp",1544,2176,"6ce41782d"],"art/cases/v56650-back.webp":["art/fullback/cases/v56650-back.webp",1536,2176,"149f65e81"],"art/cases/v51477-back.webp":["art/fullback/cases/v51477-back.webp",2176,1556,"35b6d24aa"],"art/cases/v47552-back.webp":["art/fullback/cases/v47552-back.webp",1538,2176,"d03fece3e"],"art/cases/v43448-back.webp":["art/fullback/cases/v43448-back.webp",1517,2176,"40bc8367c"],"art/cases/v15077-back.webp":["art/fullback/cases/v15077-back.webp",1597,2176,"ccd435e96"],"art/cases/v18115-back.webp":["art/fullback/cases/v18115-back.webp",1924,2176,"1524d7ded"],"art/cases/v14069-back.webp":["art/fullback/cases/v14069-back.webp",1597,2176,"ea9a879dd"],"art/cases/v59027-back.webp":["art/fullback/cases/v59027-back.webp",1540,2176,"03b4e6bad"],"art/cases/v31632-back.webp":["art/fullback/cases/v31632-back.webp",2176,1522,"d3d8aef46"],"art/cases/v15869-back.webp":["art/fullback/cases/v15869-back.webp",1533,2176,"afa03c723"],"art/cases/v29884-back.webp":["art/fullback/cases/v29884-back.webp",2176,1347,"3c03f2796"],"art/cases/v52031-back.webp":["art/fullback/cases/v52031-back.webp",2176,1505,"2d582f5b2"],"art/cases/v16515-back.webp":["art/fullback/cases/v16515-back.webp",2176,1517,"9c86448f4"],"art/cases/v16889-back.webp":["art/fullback/cases/v16889-back.webp",1529,2176,"dc9db336a"],"art/cases/v60462-back.webp":["art/fullback/cases/v60462-back.webp",1529,2176,"f384eb9de"],"art/cases/v58598-back.webp":["art/fullback/cases/v58598-back.webp",2176,1377,"7798790cc"],"art/cases/v32624-back.webp":["art/fullback/cases/v32624-back.webp",2176,1488,"f0b863a0b"],"art/cases/v14812-back.webp":["art/fullback/cases/v14812-back.webp",2176,1510,"927cf5348"],"art/cases/v12435-back.webp":["art/fullback/cases/v12435-back.webp",1540,2176,"d822bba33"],"art/cases/v11726-back.webp":["art/fullback/cases/v11726-back.webp",1597,2176,"ee1245315"],"art/cases/v5834-back.webp":["art/fullback/cases/v5834-back.webp",1546,2176,"f80fc7f19"],"art/cases/v47547-back.webp":["art/fullback/cases/v47547-back.webp",2176,1511,"677fb47ef"],"art/cases/v28034-back.webp":["art/fullback/cases/v28034-back.webp",2176,1556,"9bc726a00"],"art/cases/v26180-back.webp":["art/fullback/cases/v26180-back.webp",1735,2176,"329090247"],"art/cases/v21295-back.webp":["art/fullback/cases/v21295-back.webp",2176,1488,"8d6508a06"],"art/cases/v20466-back.webp":["art/fullback/cases/v20466-back.webp",2176,808,"20eb888c4"],"art/cases/v26999-back.webp":["art/fullback/cases/v26999-back.webp",1451,2176,"57cb0cd74"],"art/cases/v17038-back.webp":["art/fullback/cases/v17038-back.webp",2176,1538,"78b857c7d"],"art/cases/v14887-back.webp":["art/fullback/cases/v14887-back.webp",1540,2176,"1fbdf576d"],"art/cases/v27653-back.webp":["art/fullback/cases/v27653-back.webp",2176,1590,"b68ad5ee9"],"art/cases/v31262-back.webp":["art/fullback/cases/v31262-back.webp",1597,2176,"ce1aee1d4"],"art/cases/v18187-back.webp":["art/fullback/cases/v18187-back.webp",2176,1538,"8ea880351"],"art/cases/v26765-back.webp":["art/fullback/cases/v26765-back.webp",1451,2176,"4c5c24c04"],"art/cases/v11856-back.webp":["art/fullback/cases/v11856-back.webp",1501,2176,"71f514783"],"art/cases/v32797-back.webp":["art/fullback/cases/v32797-back.webp",2176,1538,"44e6c5bbf"],"art/cases/v46116-back.webp":["art/fullback/cases/v46116-back.webp",1540,2176,"fbd82312b"],"art/cases/v24725-back.webp":["art/fullback/cases/v24725-back.webp",1552,2176,"1169dc84b"],"art/cases/v10979-back.webp":["art/fullback/cases/v10979-back.webp",2176,1534,"e421a5e81"],"art/cases/v24803-back.webp":["art/fullback/cases/v24803-back.webp",1973,2176,"ebc8d19e0"],"art/cases/v2835-back.webp":["art/fullback/cases/v2835-back.webp",1544,2176,"44f4f421d"],"art/cases/v48420-back.webp":["art/fullback/cases/v48420-back.webp",1451,2176,"16caf62b5"],"art/cases/v19347-back.webp":["art/fullback/cases/v19347-back.webp",1564,2176,"ada8ae9bc"],"art/cases/v52702-back.webp":["art/fullback/cases/v52702-back.webp",2176,1538,"99b0fd0a4"],"art/cases/v28562-back.webp":["art/fullback/cases/v28562-back.webp",1560,2176,"8e1623ab4"],"art/cases/v15637-back.webp":["art/fullback/cases/v15637-back.webp",2164,2176,"53acfd3dc"],"art/cases/v20491-back.webp":["art/fullback/cases/v20491-back.webp",2176,1347,"8a5b0d9f5"],"art/cases/v22313-back.webp":["art/fullback/cases/v22313-back.webp",2176,1465,"06febe07e"],"art/cases/v18778-back.webp":["art/fullback/cases/v18778-back.webp",2030,2176,"331f1fdd6"],"art/cases/v26000-back.webp":["art/fullback/cases/v26000-back.webp",1451,2176,"f515836b3"],"art/cases/v21405-back.webp":["art/fullback/cases/v21405-back.webp",2176,1462,"581c6dade"],"art/cases/v19841-back.webp":["art/fullback/cases/v19841-back.webp",2176,1513,"866e9e5ab"],"art/cases/v23466-back.webp":["art/fullback/cases/v23466-back.webp",1544,2176,"6430f1aac"],"art/cases/v13108-back.webp":["art/fullback/cases/v13108-back.webp",1597,2176,"f9d8248be"],"art/cases/v19294-back.webp":["art/fullback/cases/v19294-back.webp",2176,1497,"6c184d6d3"],"art/cases/v29187-back.webp":["art/fullback/cases/v29187-back.webp",2176,1496,"d3c1f8139"],"art/cases/v10557-back.webp":["art/fullback/cases/v10557-back.webp",2176,1597,"aa390084a"],"art/cases/v17516-back.webp":["art/fullback/cases/v17516-back.webp",1597,2176,"ab9878d6e"],"art/cases/v24002-back.webp":["art/fullback/cases/v24002-back.webp",2176,2176,"5b89eec04"],"art/cases/v18670-back.webp":["art/fullback/cases/v18670-back.webp",2176,1844,"b4d6ff5ee"],"art/cases/v10597-back.webp":["art/fullback/cases/v10597-back.webp",1581,2176,"1231c68a2"],"art/cases/v6678-back.webp":["art/fullback/cases/v6678-back.webp",1575,2176,"ea545b865"],"art/cases/v31740-back.webp":["art/fullback/cases/v31740-back.webp",1616,2176,"b573fc8a3"],"art/cases/v22583-back.webp":["art/fullback/cases/v22583-back.webp",2176,1564,"0472550d0"],"art/cases/v21552-back.webp":["art/fullback/cases/v21552-back.webp",1521,2176,"f056cd565"],"art/cases/v17827-back.webp":["art/fullback/cases/v17827-back.webp",1556,2176,"6b470528f"],"art/cases/v26307-back.webp":["art/fullback/cases/v26307-back.webp",2176,1531,"d43c586e0"],"art/cases/v18852-back.webp":["art/fullback/cases/v18852-back.webp",1531,2176,"99d73b823"],"art/cases/v22303-back.webp":["art/fullback/cases/v22303-back.webp",2176,1479,"4d7e3fbbb"],"art/cases/v10972-back.webp":["art/fullback/cases/v10972-back.webp",2176,1503,"0104fadea"],"art/cases/v22880-back.webp":["art/fullback/cases/v22880-back.webp",1451,2176,"345dbb778"],"art/cases/v22847-back.webp":["art/fullback/cases/v22847-back.webp",2176,1411,"2ee5cc316"],"art/cases/v31669-back.webp":["art/fullback/cases/v31669-back.webp",1451,2176,"3510246c0"],"art/cases/v11269-back.webp":["art/fullback/cases/v11269-back.webp",1525,2176,"1963265e6"],"art/cases/v23458-back.webp":["art/fullback/cases/v23458-back.webp",1597,2176,"4922f1dac"],"art/cases/v21523-back.webp":["art/fullback/cases/v21523-back.webp",1540,2176,"16e4b65f7"],"art/cases/v23863-back.webp":["art/fullback/cases/v23863-back.webp",1544,2176,"ecc5c831e"],"art/cases/v24275-back.webp":["art/fullback/cases/v24275-back.webp",2176,1527,"0279f1970"],"art/cases/v19712-back.webp":["art/fullback/cases/v19712-back.webp",2176,1479,"8b1e1459d"],"art/cases/v25931-back.webp":["art/fullback/cases/v25931-back.webp",1451,2176,"f026332b8"],"art/cases/v20002-back.webp":["art/fullback/cases/v20002-back.webp",1597,2176,"7554888ad"],"art/cases/v50283-back.webp":["art/fullback/cases/v50283-back.webp",1451,2176,"2193edc50"],"art/cases/v10529-back.webp":["art/fullback/cases/v10529-back.webp",2176,1247,"ced1fe869"],"art/cases/v28634-back.webp":["art/fullback/cases/v28634-back.webp",1451,2176,"3f30fef3a"],"art/cases/v3738-back.webp":["art/fullback/cases/v3738-back.webp",2176,1556,"b6f534e8f"],"art/cases/v17632-back.webp":["art/fullback/cases/v17632-back.webp",1540,2176,"494b4be72"],"art/cases/v1740-back.webp":["art/fullback/cases/v1740-back.webp",1570,2176,"2a85725ba"],"art/cases/v13802-back.webp":["art/fullback/cases/v13802-back.webp",1597,2176,"de5fbfb21"],"art/cases/v2044-back.webp":["art/fullback/cases/v2044-back.webp",2176,1916,"6528eb915"],"art/cases/v20802-back.webp":["art/fullback/cases/v20802-back.webp",1724,2176,"04e5585bb"],"art/cases/v17642-back.webp":["art/fullback/cases/v17642-back.webp",1731,2176,"5fc07dfad"],"art/cases/v14022-back.webp":["art/fullback/cases/v14022-back.webp",1913,2176,"28182f5fb"],"art/cases/v16208-back.webp":["art/fullback/cases/v16208-back.webp",1451,2176,"a4c3e8ce8"],"art/cases/v22746-back.webp":["art/fullback/cases/v22746-back.webp",2176,1538,"4177af5c9"],"art/cases/v20622-back.webp":["art/fullback/cases/v20622-back.webp",1451,2176,"ee92a2919"],"art/cases/v18842-back.webp":["art/fullback/cases/v18842-back.webp",1544,2176,"0f3bed2df"],"art/cases/v29908-back.webp":["art/fullback/cases/v29908-back.webp",1451,2176,"eecf9930e"],"art/cases/v57252-back.webp":["art/fullback/cases/v57252-back.webp",1544,2176,"3468ee6ff"],"art/cases/v2045-back.webp":["art/fullback/cases/v2045-back.webp",1566,2176,"708468d85"],"art/cases/v25135-back.webp":["art/fullback/cases/v25135-back.webp",2176,2134,"5ecc8e35f"],"art/cases/v34022-back.webp":["art/fullback/cases/v34022-back.webp",1566,2176,"70a6202c3"],"art/cases/v25838-back.webp":["art/fullback/cases/v25838-back.webp",1451,2176,"5ded87af5"],"art/cases/v23199-back.webp":["art/fullback/cases/v23199-back.webp",1531,2176,"5360f114c"],"art/cases/v38037-back.webp":["art/fullback/cases/v38037-back.webp",1451,2176,"3410ee3bf"],"art/cases/v62758-back.webp":["art/fullback/cases/v62758-back.webp",1556,2176,"f912285d0"],"art/cases/v1115-back.webp":["art/fullback/cases/v1115-back.webp",1451,2176,"d33ce1676"],"art/cases/v30715-back.webp":["art/fullback/cases/v30715-back.webp",2176,1538,"3e657fc3d"],"art/cases/v43113-back.webp":["art/fullback/cases/v43113-back.webp",1540,2176,"19232637d"],"art/cases/v51922-back.webp":["art/fullback/cases/v51922-back.webp",1527,2176,"bcc87e27c"],"art/cases/v19431-back.webp":["art/fullback/cases/v19431-back.webp",2176,1224,"2ac2bb45d"],"art/cases/v31136-back.webp":["art/fullback/cases/v31136-back.webp",2176,1521,"95e6d965b"],"art/cases/v47458-back.webp":["art/fullback/cases/v47458-back.webp",2176,1589,"f7deae942"],"art/cases/v9124-back.webp":["art/fullback/cases/v9124-back.webp",1560,2176,"5899935ed"],"art/cases/v27449-back.webp":["art/fullback/cases/v27449-back.webp",2176,1386,"fd9927725"],"art/cases/v15584-back.webp":["art/fullback/cases/v15584-back.webp",2176,1556,"1b0ca2db0"],"art/cases/v16610-back.webp":["art/fullback/cases/v16610-back.webp",1540,2176,"835e8bf7d"],"art/cases/v22899-back.webp":["art/fullback/cases/v22899-back.webp",1451,2176,"f3466a07e"],"art/cases/v24987-back.webp":["art/fullback/cases/v24987-back.webp",1501,2176,"8ab6a5e09"],"art/cases/v23388-back.webp":["art/fullback/cases/v23388-back.webp",2176,1530,"9b7787a1d"],"art/cases/v17369-back.webp":["art/fullback/cases/v17369-back.webp",1546,2176,"b4042e2aa"],"art/cases/v61834-back.webp":["art/fullback/cases/v61834-back.webp",2176,1538,"a3c23211b"],"art/cases/v9984-back.webp":["art/fullback/cases/v9984-back.webp",1513,2176,"1aea00ed5"],"art/cases/v25884-back.webp":["art/fullback/cases/v25884-back.webp",1540,2176,"67e072062"],"art/cases/v15870-back.webp":["art/fullback/cases/v15870-back.webp",1478,2176,"ac9955a22"],"art/cases/v62721-back.webp":["art/fullback/cases/v62721-back.webp",2176,1657,"a9a5cad22"],"art/cases/v60663-back.webp":["art/fullback/cases/v60663-back.webp",1451,2176,"7b9f9b451"],"art/cases/v11194-back.webp":["art/fullback/cases/v11194-back.webp",1597,2176,"437d3cad3"],"art/cases/v61215-back.webp":["art/fullback/cases/v61215-back.webp",2176,1386,"0aa263c3d"],"art/cases/v14005-back.webp":["art/fullback/cases/v14005-back.webp",2176,1505,"52b2b5138"],"art/books/dc1-back.webp":["art/fullback/books/dc1-back.webp",1189,1664,"5c67b499f"],"art/books/dc2-back.webp":["art/fullback/books/dc2-back.webp",1194,1664,"69687e2a7"],"art/books/dc3-back.webp":["art/fullback/books/dc3-back.webp",1169,1664,"ee68759e8"],"art/books/dearest-back.webp":["art/fullback/books/dearest-back.webp",1171,1664,"54fcebf21"],"art/books/lime-back.webp":["art/fullback/books/lime-back.webp",1177,1664,"78a23484c"],"art/books/witch-back.webp":["art/fullback/books/witch-back.webp",1177,1664,"0a8f7bb01"],"art/books/senren-back.webp":["art/fullback/books/senren-back.webp",1177,1664,"1cb3714d6"],"art/books/riddle-back.webp":["art/fullback/books/riddle-back.webp",1177,1664,"78016bc63"],"art/books/rewrite-back.webp":["art/fullback/books/rewrite-back.webp",1232,1664,"e79d3ad18"],"art/books/key-back.webp":["art/fullback/books/key-back.webp",1177,1664,"0b2202044"],"art/books/white-back.webp":["art/fullback/books/white-back.webp",1177,1664,"4638bccc1"],"art/books/colors-back.webp":["art/fullback/books/colors-back.webp",1177,1664,"7ab046d54"],"art/books/mono-back.webp":["art/fullback/books/mono-back.webp",1179,1664,"6ac706f88"],"art/books/huke-back.webp":["art/fullback/books/huke-back.webp",1180,1664,"3d4f86bae"],"art/books/night-back.webp":["art/fullback/books/night-back.webp",1664,1177,"0c30767bc"]},Fe=new URL("../",new URL("../art/hires.js",import.meta.url).href).href,sa=new URLSearchParams(location.search).get("sr")!=="0";function Ze(e){let a=new URL(e,Fe).href,r=a.startsWith(Fe)?a.slice(Fe.length).split(/[?#]/,1)[0]:"",o=sa&&Object.hasOwn(wt,r)&&wt[r];if(!o)return{url:a,width:0,height:0};let[t,s,c,n]=o;return{url:new URL(t+"?sr="+n+"-7b16",Fe).href,width:s,height:c}}var ze=e=>Ze(e).url;import*as Qe from"../vendor/three.module.min.js";var oa=new Map,Ce=new Map,gt=matchMedia("(pointer:coarse)").matches;function yt(e,a,r=!1){let o=gt&&r?Ce:oa;if(o.has(e)){let s=o.get(e);return o.delete(e),o.set(e,s),s}let t=de(Qe,r?"high":"low").load(gt&&!r?new URL("../"+e,new URL("../addons/display-ink.js",import.meta.url).href).href:ze(e));if(t.colorSpace=Qe.SRGBColorSpace,t.anisotropy=Math.min(16,a.capabilities.getMaxAnisotropy()),o.set(e,t),Ce.size>3){let s=Ce.keys().next().value;Ce.get(s).dispose(),Ce.delete(s)}return t}import*as R from"../vendor/three.module.min.js";var qe=[],Be=e=>new URL("./gallery/"+e.raw,new URL("../board.js",import.meta.url).href).href,$e=`
varying vec2 st;
varying vec3 world;
void main(){
  st=uv;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`,na=`
varying vec2 st;
varying vec3 world;
uniform sampler2D image;
uniform vec4 uvWindow;
uniform vec3 pin;
uniform vec3 field[24];
vec3 irradiance(int offset){
  return mix(mix(field[offset],field[offset+1],st.x),mix(field[offset+2],field[offset+3],st.x),st.y);
}
uniform float night,lamp,crt,gal,highlight,fade;
void main(){
  vec3 ink=texture2D(image,uvWindow.xy+st*uvWindow.zw).rgb;
  vec3 lit=irradiance(0)+mix(irradiance(4),irradiance(8),night);
  lit+=lamp*irradiance(12)+crt*irradiance(16)+gal*irradiance(20);
  vec2 margin=min(st,1.-st)/max(fwidth(st),vec2(.0001));
  float px=min(margin.x,margin.y);
  // Let the photographed pushpin occlude the print, even on a downsampled depth map.
  vec3 ray=normalize(world-cameraPosition);
  float pinDist=length(cross(pin-cameraPosition,ray));
  float mask=smoothstep(.0087,.0136,pinDist);
  float edge=exp(-.23*px);
  // Keep the pigment legible where direct sun and gallery spots overlap.
  vec3 density=pow(max(ink,vec3(0.)),vec3(1.13));
  vec3 c=density*lit/(1.+.29*dot(lit,vec3(.2126,.7152,.0722)));
  c+=vec3(1.,.57,.19)*highlight*(edge*.44+.025);
  gl_FragColor=vec4(c,.89*fade*mask*smoothstep(0.,1.15,px));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;function Va(e,a,r,o){qe.splice(0,qe.length,...a.posterCards);let[t,,s,c]=a.quads.gallery.map(M=>new R.Vector3(...M)),n=s.clone().sub(c),i=t.clone().sub(c),b=n.normalize(),f=i.normalize(),d=b.clone().cross(f).normalize(),u=a.prints,l=[],h=new Map,A=de(R),v=new R.InstancedMesh(new R.SphereGeometry(.00982,24,16),new R.ShaderMaterial({uniforms:{night:r.night,lamp:r.lamp,gal:r.gal},vertexShader:`
      varying vec3 n,p,tint;
      void main(){
        n=normal;
        tint=instanceColor;
        vec4 world=instanceMatrix*vec4(position,1.);
        p=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,fragmentShader:`
      uniform float night,lamp,gal;
      varying vec3 n,p,tint;
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        vec3 L=normalize(vec3(-.48,.71,-.59));
        float key=max(0.,dot(N,L));
        float gloss=pow(max(dot(N,normalize(V+L)),0.),44.);
        vec3 c=mix(vec3(.94,.66,.51),vec3(.064,.109,.295),night);
        c+=vec3(1.,.71,.44)*(.56*gal+.09*lamp);
        gl_FragColor=vec4(c*(tint*(.26+.66*key)+gloss*1.5),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),u.length);v.count=0;let T=Math.min(8,o.capabilities.getMaxAnisotropy());for(let[M,k]of u.entries()){let{width:P,height:y,angle:m,lift:x,irradiance:S}=k,L=qe.find(H=>H.id===k.id);if(!L)continue;let I=new R.Vector3(...k.center),U=new R.Vector3(...k.pin);v.setMatrixAt(v.count,new R.Matrix4().makeScale(.61,1,1).setPosition(U)),v.setColorAt(v.count,new R.Color("#"+k.tint)),v.count++;let g=new Float32Array(S.flat(2)),q={image:{value:null},uvWindow:{value:new R.Vector4(...k.crop)},pin:{value:U},field:{value:g},highlight:{value:0},fade:{value:0},night:r.night,lamp:r.lamp,gal:r.gal,crt:r.crt},D=new R.ShaderMaterial({uniforms:q,vertexShader:$e,fragmentShader:na,transparent:!0,depthTest:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-2}),G=new R.PlaneGeometry(P,y,24,28),{position:F,uv:j}=G.attributes;for(let H=0;H<F.count;H++){let ee=j.getX(H),ae=j.getY(H);F.setZ(H,x*(ee**7*(1-ae)**6+.54*(1-ee)**6*ae**6))}let _=new R.Mesh(G,D);_.position.copy(I),_.quaternion.setFromRotationMatrix(new R.Matrix4().makeBasis(b,f,d)),_.rotateZ(-m),_.name="print-"+M,_.visible=!1,_.userData={item:L,index:M,legacy:k.legacy},_.renderOrder=-1,e.add(_),_.updateMatrixWorld(),l.push(_)}v.count&&e.add(v);function C(M){for(let k of l){let P=k.userData.item;if(M&&M!==P.id)continue;if(h.has(P.id)){let m=h.get(P.id);if(!M||m.image||m.userData.promoted)continue;m.userData.promoted=!0}let y=(M?de(R,"high"):A).load(ze(Be(P)),m=>{m.colorSpace=R.SRGBColorSpace,m.anisotropy=T;for(let x of l)P===x.userData.item&&(x.material.uniforms.image.value=m,x.visible=!0)},null,()=>setTimeout(()=>h.delete(P.id),15e3));y.userData.promoted=!!M,h.set(P.id,y)}}function E(M,k,P){k&&!k.visible&&C(k.userData.item.id);for(let y of l){if(!y.visible)continue;let{highlight:m,fade:x}=y.material.uniforms;m.value+=((M===y.name?1:k===y?.16:0)-m.value)*P,x.value+=(1-x.value)*P}}function B(M,k){let P=t.clone().lerp(s,.5),y=P.sub(M),m=Math.atan2(y.x,-y.z),x=Math.atan2(y.y,Math.hypot(y.x,y.z))-.016,S=new R.Quaternion().setFromEuler(new R.Euler(x,-m,0,"YXZ")).invert(),L=a.quads.gallery.map(U=>new R.Vector3(...U).sub(M).applyQuaternion(S)),I=Math.max(...L.map(U=>Math.max(Math.abs(U.y)*1.35,Math.abs(U.x)*1.12/k)/-U.z));return{yaw:m,pitch:x,fov:Math.min(107,2*R.MathUtils.radToDeg(Math.atan(I)))}}function p(M,k,P,y){let m=new R.Quaternion().setFromEuler(new R.Euler(P,-k,0,"YXZ")).invert(),x=new R.Vector3(...a.origin),S=new R.Vector3,L=M.geometry.attributes.position,I=0;for(let U of[0,24,L.count-25,L.count-1])S.fromBufferAttribute(L,U).applyMatrix4(M.matrixWorld).sub(x).applyQuaternion(m),I=Math.max(I,Math.abs(S.x)*1.27/(-S.z*y),Math.abs(S.y)*(y<1?1.85:1.61)/-S.z);return R.MathUtils.clamp(2*R.MathUtils.radToDeg(Math.atan(I)),11.5,81)}return{sheets:l,load:C,update:E,frame:B,printFov:p,find:M=>l.find(k=>k.name===M)}}function Oa(e,a,r,o){let t=de(R,"high"),s=!1,c=!1;function n(b){let f=b.kind==="badges"?1:0,d=b.kind==="console",u=new R.PlaneGeometry(b.width,b.height),l={image:{value:null},rect:{value:new R.Vector4(...b.crop)},cleanShadow:{value:b.profile==="kimi"?1:0},roundFace:{value:f},glint:{value:0},opacity:{value:0},field:{value:new Float32Array(b.irradiance.flat(2))},night:r.night,lamp:r.lamp,gal:r.gal,crt:r.crt},h=new R.ShaderMaterial({transparent:!0,depthWrite:!1,uniforms:l,defines:d?{JACKET:1}:{},vertexShader:$e,fragmentShader:`
        varying vec2 st;
        uniform sampler2D image;
        uniform vec4 rect;
        uniform vec3 field[24];
        uniform float night,lamp,crt,gal,opacity,roundFace,cleanShadow,glint;
        vec3 lightAt(int i){
          return mix(mix(field[i],field[i+1],st.x),mix(field[i+2],field[i+3],st.x),st.y);
        }
        void main(){
          vec4 ink=texture2D(image,rect.xy+rect.zw*st);
          float mask=mix(1.,1.-smoothstep(.464,.50,length(st-.5)),roundFace);
          float a=opacity*mix(ink.a,smoothstep(.77,.94,ink.a),cleanShadow)*mask;
          if(a<.01)discard;
          vec3 energy=lightAt(0)+mix(lightAt(4),lightAt(8),night)+lamp*lightAt(12)+crt*lightAt(16)+gal*lightAt(20);
          #ifdef JACKET
          // Keep the actual folds, shelf shadows and contact lines from Cycles.
          vec2 d=min(st,1.-st);
          float rim=smoothstep(0.,.059,d.x)*smoothstep(0.,.013,d.y);
          vec3 paper=ink.rgb*energy;
          gl_FragColor=vec4(paper*(1.+.13*glint)+vec3(.11,.061,.021)*glint*(1.-rim),a*(.5+.5*rim));
          #else
          vec3 density=pow(max(ink.rgb,vec3(0.)),vec3(1.19));
          vec3 pigment=max(vec3(0.),mix(vec3(dot(density,vec3(.2126,.7152,.0722))),density,1.12));
          gl_FragColor=vec4(pigment*energy*.69,a);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}),A=new R.Mesh(u,h),v=new R.Vector3(...b.right),T=new R.Vector3(...b.up);return A.position.set(...b.center),A.quaternion.setFromRotationMatrix(new R.Matrix4().makeBasis(v,T,v.clone().cross(T).normalize())),A.renderOrder=-1,A.visible=!1,e.add(A),d?t.load(ze(b.file),C=>{C.colorSpace=R.SRGBColorSpace,C.anisotropy=Math.min(8,o.capabilities.getMaxAnisotropy()),l.image.value=C,A.visible=!0}):(l.image.value=yt(b.file,o),A.name="Shelf ink · "+b.hotspot,A.visible=!0),l}let i=[];return(b,f,d,u,l)=>{if(!s&&Math.sin(b)<-.32){s=!0;for(let h of a.display)i.push([n(h),h.kind==="badges"?.82:.91,h.hotspot])}if(!c&&Math.sin(b)>.65&&d<-.065){c=!0;for(let h of a.consoleCases)i.push([n(h),.92,"box:"+h.id])}for(let[{opacity:h,glint:A},v,T]of i){if(T===l){h.value=0,A.value=0;continue}h.value+=(v-h.value)*f,T&&(A.value+=((u===T?1:0)-A.value)*f)}}}function Na(e,a,r,o,t){if(!t)return()=>{};let[s,c,n,i]=a.map(v=>new R.Vector3(...v)),b=new R.PlaneGeometry(s.distanceTo(c),s.distanceTo(i)),f=c.clone().sub(s).normalize(),d=s.clone().sub(i).normalize(),u=new R.Vector4(...r.crop),l={image:{value:null},rect:{value:u},basis:{value:t.basis},slice:{value:0},fade:{value:0},eye:o.eye,maps:o.detailLightMaps,night:o.night,lamp:o.lamp,gal:o.gal,crt:o.crt},h=new R.Mesh(b,new R.ShaderMaterial({transparent:!0,depthWrite:!1,uniforms:l,vertexShader:$e,fragmentShader:`
      precision highp sampler2DArray;
      varying vec2 st;
      varying vec3 world;
      uniform sampler2D image;
      uniform sampler2DArray maps;
      uniform vec4 rect;
      uniform mat3 basis;
      uniform vec3 eye;
      uniform float slice,fade,night,lamp,gal,crt;
      vec3 passAt(vec2 p,float i){
        return (exp2(texture(maps,vec3(p,slice+i)).rgb*11.000704)-1.)/128.;
      }
      void main(){
        vec3 h=basis*(world-eye);
        vec2 p=.5+.5*h.xy/h.z;
        vec3 baked=passAt(p,0.)+mix(passAt(p,1.),passAt(p,2.),night)
                    +lamp*passAt(p,3.)+crt*passAt(p,4.)+gal*passAt(p,5.);
        vec2 uv=rect.xy+rect.zw*st;
        vec3 ink=texture(image,uv).rgb;
        vec3 soft=textureLod(image,uv,2.35).rgb;
        vec3 ratio=clamp((ink+.045)/(soft+.045),vec3(.17),vec3(2.65));
        vec2 d=min(st,1.-st);
        float a=fade*smoothstep(.001,.013,min(d.x,d.y));
        gl_FragColor=vec4(baked*ratio,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}));h.position.copy(s).lerp(n,.5),h.quaternion.setFromRotationMatrix(new R.Matrix4().makeBasis(f,d,f.clone().cross(d))),h.renderOrder=-1,h.visible=!1,e.add(h);let A=!1;return(v,T)=>{let C=Math.cos(v)<-.55&&t.slot>=0&&t.fade>0;l.slice.value=6*Math.max(t.slot,0),C&&!A&&(A=!0,de(R,"high").load(ze(Be(r)),E=>{E.colorSpace=R.SRGBColorSpace,l.image.value=E},null,()=>setTimeout(()=>{A=!1},15e3))),h.visible=C&&!!l.image.value,h.visible?l.fade.value+=(.96*t.fade-l.fade.value)*T:l.fade.value=0}}var Ue=new URL("./record-tracks.json?v=7b23",new URL("../record-library.js",import.meta.url).href),Je=e=>e.normalize("NFC").toLowerCase();function kt(){let e={},a=new Set,r=new Map,o=(async()=>{document.querySelector("#view")?.dataset.interactive!=="true"&&await new Promise(n=>window.addEventListener("room-panorama",n,{once:!0}));let c=await Pe(Ue,{cache:"no-cache"});if(!c.ok)throw Error("无法读取唱片曲目清单");if(e=(await c.json()).records,c.headers.get("X-Natsukage-Library")==="1"){let n=await Pe(new URL("./__local/status.json",Ue),{cache:"no-store"});n.ok&&(a=new Set((await n.json()).available))}})();function t(c){return(e[c]||[]).map(n=>{let i=r.get(Je(n.filename)),b=n.src?new URL(n.src,Ue).href:null,f=i||b||(a.has(n.trackId)?new URL("./__local/audio/"+encodeURIComponent(n.trackId)+".mp3",Ue).href:null);return{...n,src:f,local:!!i||!b&&!!f}})}function s(c){let n=new Set(Object.values(e).flat().map(b=>Je(b.filename))),i=0;for(let b of c){let f=Je(b.name);!n.has(f)||r.has(f)||(r.set(f,URL.createObjectURL(b)),i++)}return i}return window.addEventListener("pagehide",c=>{if(!c.persisted){for(let n of r.values())URL.revokeObjectURL(n);r.clear()}}),{ready:o,list:t,attach:s}}function xt(e,a){let r=document.querySelector("#recordQueue"),o=r.querySelector(".rq-tracks"),t=r.querySelector("input"),s=r.querySelector(".rq-attach"),c=r.querySelector(".rq-info"),n=r.querySelector(".rq-prev"),i=r.querySelector(".rq-next");n.onclick=()=>e.stepTrack(-1),i.onclick=()=>e.stepTrack(1),s.onclick=()=>t.click(),t.onchange=async()=>{let f=Array.from(t.files);if(t.value="",!f.length)return;let d=await e.attachRecords(f);a(d?"已关联 "+d+" 首本地歌曲":"没有新增匹配，请选择清单中的原文件")};let b=null;return()=>{let f=e.state,d=f.album;if(r.hidden=!d,!!d){if(b!==d){b=d,r.querySelector("strong").textContent=d.title;let u=d.songs.filter(v=>v.src).length,l=u<d.songs.length,h=!d.songs.length,A=r.querySelector("img");d.thumb?(A.src=d.thumb,A.hidden=!1):(A.hidden=!0,A.removeAttribute("src")),c.textContent=h?"没有关联录音 · 内置试听":u===0?"选择对应 MP3 即可播放 · 当前为内置试听":(l?u+" / "+d.songs.length:(d.songs.some(v=>v.local)?"含本地 · ":"在线 · ")+u)+" 首 · 循环播放",s.hidden=h,s.textContent=l?"关联本地 MP3":"用本地 MP3 替换",o.hidden=h,n.hidden=i.hidden=u<2,o.replaceChildren(),d.songs.forEach((v,T)=>{let C=document.createElement("button"),E=document.createElement("span"),B=document.createElement("span"),p=document.createElement("b"),M=document.createElement("small");C.type="button",C.disabled=!v.src,E.textContent=String(T+1).padStart(2,"0"),p.textContent=v.title;let k=v.match==="matching_title"?v.role:v.match==="local_collection"?"精选 · "+v.role:"同作关联";M.textContent=v.artist+" · "+k+(v.src?"":" · 未关联"),C.title=v.title+" / "+v.artist+" · "+v.role+" · "+v.album,C.onclick=()=>f.index===-2&&f.track===T?e.toggle():e.playTrack(T),B.append(p,M),C.append(E,B),o.append(C)})}for(let u=0;u<o.children.length;u++){let l=o.children[u],h=f.index===-2&&f.track===u,A=l.getAttribute("aria-pressed")!==String(h);l.setAttribute("aria-pressed",String(h)),l.firstChild.textContent=h&&!f.paused?"Ⅱ":String(u+1).padStart(2,"0"),A&&h&&o.clientHeight&&(o.scrollTop=Math.max(0,l.offsetTop-o.clientHeight*.5+l.clientHeight*.5))}}}}function zt(e,a,r,o){let t=e.sampleRate*.46,s=(g=1)=>{let q=e.createGain();return q.gain.value=g,q};function c(g,q,D=0,G=-1.5){let F=e.createBiquadFilter();return F.type=g,F.frequency.value=q,F.gain.value=D,(g==="peaking"||g==="lowpass")&&(F.Q.value=G),F}let n=e.createStereoPanner(),i=c("lowpass",t),b=s(.89),f=s(0),d=s(),u=s();a.connect(d).connect(u),u.connect(n).connect(i).connect(b).connect(r);let l=s(),h=e.createChannelSplitter(2),A=e.createChannelMerger(2);l.channelCount=2,l.channelCountMode="explicit",u.connect(l).connect(h);for(let g=0;g<2;g++)h.connect(s(1.05),g).connect(A,0,g),h.connect(s(-.05),g).connect(A,0,1-g);A.connect(c("lowshelf",105,.72)).connect(c("peaking",307,-.66,.85)).connect(c("highshelf",5980,.92)).connect(f).connect(r);let v=e.createStereoPanner(),T=c("lowpass",t),C=s();v.connect(T).connect(C).connect(o);let E=new WeakMap;function B(g,q,D=.07,G=75e-5){Math.abs(q-E.get(g))<G||(E.set(g,q),g.setTargetAtTime(q,e.currentTime,D))}let p=!1,M=!1,k=0,P,y,m,x=-1;function S(g,q){if(!Number.isFinite(g))return;if(P===void 0){let H=ee=>{let[ae,,ye]=q.quads[ee],Me=q.origin;return Math.atan2(ae[0]+ye[0]-2*Me[0],2*Me[2]-ae[2]-ye[2])};P=.5*(H("speakers")+H("speakerRight")),y=H("musicbox"),m=H("window")}if(k=g,e.currentTime-x<.016)return;x=e.currentTime;let D=(M?y:P)-g,G=m-g,F=(1-Math.cos(D))*.5,j=(1-Math.cos(G))*.5,_=.62*Math.sin(D)*(1-.34*F*F)+(M?0:.33*F**4);B(n.pan,p?0:_),B(i.frequency,Math.min(t,19300-11100*F**1.6),.095,5),B(b.gain,p?0:.93-.216*F,.11),B(v.pan,.61*Math.sin(G)),B(T.frequency,Math.min(t,18600-13500*j**1.37),.11,5),B(C.gain,(1-.29*j)*(p?.52:1),.11)}function L(g){M=g,x=-1,B(d.gain,g?0:1,g?.015:.028),P!==void 0&&S(k)}function I(g){p!==!!g&&(p=!!g,x=-1,B(f.gain,p?.952:0,.11),P!==void 0&&S(k))}function U(){return{yaw:k,headphones:p,pan:n.pan.value,cutoff:i.frequency.value,speakers:b.gain.value,direct:f.gain.value,windowPan:v.pan.value,windowCutoff:T.frequency.value,windowGain:C.gain.value}}return{windowField:v,orient:S,monitor:I,status:U,program:u,setOrgel:L}}var At={钢琴:[[1,1],[2.002,.33],[3.007,.13],[4.02,.064]],八音盒:[[1,.83],[2,.28],[3.98,.16],[5.43,.084]],"Lo-Fi 键琴":[[1,1],[2,.16],[3.004,.13],[6.98,.036]],柔音钢琴:[[1,1],[2.001,.23],[3.001,.057]]},ia=new Set([2,4,9]);async function ca(e){let{voice:a,bpm:r,roots:o,melody:t}=e,s=30/r,c=s*8*o.length,n=32e3,i=Math.round(c*n),b=new AudioBuffer({length:i,numberOfChannels:2,sampleRate:n}),f=b.getChannelData(0),d=b.getChannelData(1),u=new Map;function l(M,k){let P=M+"/"+k;if(u.has(P))return u.get(P);let y=new Float32Array(Math.ceil(k*n)),m=n*(a==="八音盒"?.004:.013);for(let[x,S]of At[a]||At.钢琴){let L=440*2**((M-69)/12)*x;if(L>n*.46)continue;let I=2*Math.PI*L/n,U=Math.exp(-8.6*Math.sqrt(x)/y.length),g=2*Math.cos(I)*U,q=U*U,D=0,G=S*Math.sin(I);for(let F=1;F<y.length;F++){y[F]+=G;let j=g*G-q*D;D=G,G=j}}for(let x=0;x<m;x++)y[x]*=x/m;return u.set(P,y),y}function h(M,k,P,y,m){if(!M)return;let x=l(M,y),S=P*Math.sqrt((1-m)*.5),L=P*Math.sqrt((1+m)*.5),I=Math.round(k*n)%i;for(let U=0;U<x.length;U++)f[I]+=x[U]*S,d[I]+=x[U]*L,++I===i&&(I=0)}let A=o[0];for(let M=0;M<o.length;M++){let k=(M+o.length)%o.length,P=o[k],y=M*s*8,m=ia.has((P-A+12)%12)?3:4,x=[P,P+7,P+12,P+12+m,P+7,P+12,P+m+12,P+7];h(P-12,y,.125,2.85,-.08),t[k].forEach((S,L)=>{let I=a.includes("Lo-Fi")&&L%2?.102*s:0,U=y+L*s+I;if(h(S,U,L%2?.103:.134,a==="八音盒"?2.65:1.97,.14),(L%2===0||a==="钢琴")&&h(x[L],U+.02,L%2?.035:.061,1.79,-.28),L===4&&h(P-5,U,.052,1.76,-.1),a.includes("Lo-Fi")&&(L===1||L===6))for(let g of[7,12,12+m])h(P+g,U,.043,2.15,-.18)})}let v=Math.round(1.5*s*n),T=1-Math.exp(-2*Math.PI*(a.includes("Lo-Fi")?1700:6300)/n),C=f.slice(),E=d.slice(),B=0,p=0;for(let M=-64;M<i;M++){let k=M<0?M+i:M,P=(k-v+i)%i;B+=T*(C[k]+.15*E[P]-B),p+=T*(E[k]+.15*C[P]-p),f[k]=B,d[k]=p}return b}function Mt(e,a){let r=kt(),o=r.ready.catch(()=>a("唱片清单暂不可用，已保留内置音乐")),t=new Audio,s=new Map,c={},n,i,b,f,d,u="",l=0,h=0,A=0,v,T,C=1;function E(w){if(!Number.isFinite(w))return;let V=Math.max(0,Math.min(1,w));V!==C&&(C=V,T?.follow(V))}function B(){let w=n.createGain(),V=n.createBiquadFilter(),O=n.createGain();V.type="lowpass",V.Q.value=-3;let N=n.createGain(),W=n.createGain(),re=n.createGain(),le=n.createGain(),ke=n.createAnalyser(),Ve=n.createAnalyser();ke.fftSize=Ve.fftSize=2048;let pt=zt(n,i,b,le);w.connect(V).connect(O).connect(pt.windowField),le.connect(ke).connect(N).connect(Ve).connect(b),W.connect(b),re.connect(i);let Oe=1;function Kt(se){if(se===Oe)return;Oe=se;let fe=n.currentTime;for(let[oe,Se]of[[N.gain,se],[W.gain,se<1?.75:1]]){let xe=oe.value;oe.cancelScheduledValues(fe),oe.setValueAtTime(xe,fe),oe.linearRampToValueAtTime(Se,fe+(Se<xe?.6:.9))}}let Ne=new Float32Array(2048);function ut(se){se.getFloatTimeDomainData(Ne);let fe=0;for(let oe of Ne)fe+=oe*oe;return Math.sqrt(fe/Ne.length)}function Zt(){return{raw:ut(ke),mixed:ut(Ve),gain:N.gain.value,foley:W.gain.value,target:Oe}}let dt=(se,fe=!1)=>{let oe=se**.81,Se=Math.min(n.sampleRate*.43,245+17850*se**1.36);if(fe){O.gain.value=oe,V.frequency.value=Se;return}let xe=n.currentTime;for(let[He,bt]of[[V.frequency,Se],[O.gain,oe]])He.cancelScheduledValues(xe),He.setTargetAtTime(bt,xe,.036),se||He.setValueAtTime(bt,xe+.34)};return dt(C,!0),{outside:w,filter:V,transmission:O,inside:W,master:b,rawAmbience:le,ambienceDuckGain:N,media:re,follow:dt,duck:Kt,metering:Zt,spatial:pt}}let p={album:null,recordId:null,track:-1,index:0,paused:!0,loading:!1,muted:!1,volume:.52,rain:!1,wind:!1,bins:new Uint8Array(1024),get videoPlaying(){return!!x&&!x.paused&&!x.ended&&x.readyState>=2},get videoTitle(){return S},get song(){return this.index===-2?this.album?.songs[this.track]:null},get title(){return this.song?.title??(this.index<0?u:be[this.index].title)}};function M(){n&&b.gain.setTargetAtTime(p.muted?0:p.volume,n.currentTime,.023)}let k=!1;function P(w){k=!!w,f&&f.gain.setTargetAtTime(k?.092:1,n.currentTime,.35)}function y(){return n||(n=new AudioContext,i=n.createAnalyser(),i.fftSize=2048,i.smoothingTimeConstant=.68,b=n.createGain(),f=n.createGain(),f.gain.value=k?.092:1,b.gain.value=p.muted?0:p.volume,n.createMediaElementSource(t).connect(f),f.connect(i),b.connect(n.createDynamicsCompressor()).connect(n.destination),T=B()),n.resume()}let m=!1,x=null,S="",L=null,I=null;function U(){T?.duck(I?.32:m?.25:p.paused?1:.39)}async function g(w){if(I||!T)return!1;if(I=w,w.previous=m?"dvd":!p.paused||p.loading?"music":"idle",T.spatial.setOrgel(!0),U(),w.previous!=="idle"){if(await new Promise(V=>setTimeout(V,85)),I!==w)return!1;m&&L?.(),(!p.paused||p.loading)&&(F(),e())}return!0}function q(w){return!I||I!==w?!1:(I=null,T.spatial.setOrgel(!1),U(),!0)}function D(){let w=I;q(w)&&w.interrupt()}function G(w,V=null,O=null,N=""){w&&D(),m=w,x=w?O:null,S=w?N:"",L=w?V:null,w&&(!p.paused||p.loading)&&(F(),e()),U()}function F(){l++,d&&(h=(n.currentTime-A+h)%d.buffer.duration,d.stop(),d.disconnect(),d=null),t.pause(),p.paused=!0,p.loading=!1,U()}function j(w){return s.has(w)||s.set(w,ca(be[w])),s.get(w)}function _(){!document.hidden&&!s.size&&j(0).catch(()=>s.delete(0))}"requestIdleCallback"in window?requestIdleCallback(_,{timeout:2200}):setTimeout(_,1200);async function H(w,V=!1,O=null){if(w===void 0&&(w=p.index,O=p.recordId),D(),m&&L?.(),F(),w===-2){let W=p.album?.songs[p.track];if(!W?.src){a("请先关联本地歌曲"),e();return}t.src!==W.src&&(ee(),t.src=W.src)}(p.index!==w||V)&&(h=0,w<0&&t.currentTime&&(t.currentTime=0)),p.recordId=w===-2?p.album.id:O,p.index=w,p.loading=!0,e();let N=l;try{if(await y(),N!==l)return;if(w<0)await t.play();else{let W=await j(w);if(N!==l)return;d=n.createBufferSource(),d.loop=!0,d.buffer=W,d.connect(f),d.start(0,h),A=n.currentTime}if(N!==l)return;p.loading=!1,p.paused=!1,U(),e(),p.album&&(w===-2||w===p.album.fallback&&w>=0)&&window.NatsukageRoom?.visits?.note("vinyl:"+p.album.id)}catch{if(N!==l)return;s.delete(w),F(),a("播放失败，请尝试其他曲目或文件"),e()}}t.onended=()=>{p.paused||!t.ended||(p.index===-2?Me(1):p.index===-1&&(F(),e()))};function ee(){p.index===-1&&t.src.startsWith("blob:")&&URL.revokeObjectURL(t.src)}function ae(w,V,O=!1){let N=r.list(w.id);p.album={id:w.id,title:w.title,thumb:w.thumb,songs:N,fallback:V};let W=N.findIndex(re=>re.src);if(!O&&(!p.paused||p.loading||p.index===-1)){p.track=W,e();return}if(F(),ee(),p.track=W,p.index=W<0?V:-2,h=0,p.recordId=w.id,O)return H(p.index,!0,w.id);e()}function ye(w){return p.album?.songs[w]?.src?(p.track=w,H(-2,!0).then(()=>!p.paused)):Promise.resolve(!1)}function Me(w){let V=p.album?.songs||[];for(let O=1;O<=V.length;O++){let N=(p.track+O*Math.sign(w)+V.length)%V.length;if(V[N].src)return ye(N)}return Promise.resolve(!1)}function lt(){if(!p.album)return H();if(p.index===-2)return H(-2);let w=p.album.songs.findIndex(V=>V.src);return w>=0?ye(w):H(p.album.fallback,!1,p.album.id)}function Nt(){return!p.paused||p.loading?ft():lt()}async function Ht(w){await o;let V=r.attach(w),O=p.album;if(V&&O){let N=r.list(O.id);p.album={...O,songs:N},p.index>=0&&p.paused&&!p.loading&&N.some(W=>W.src)&&(p.index=-2,p.recordId=O.id,p.track=N.findIndex(W=>W.src)),e()}return V}function Wt(w){w&&(F(),ee(),u=w.name,t.src=URL.createObjectURL(w),H(-1,!0))}function ft(){p.paused&&!p.loading?H():(F(),e())}function Xt(w){if(y().catch(()=>a("请允许浏览器播放声音")),!v){v=n.createBuffer(2,n.sampleRate*9,n.sampleRate);for(let O=0;O<2;O++){let N=v.getChannelData(O);for(let W=0;W<N.length;W++)N[W]=Math.random()*2-1}}p[w]=!p[w];let V=n.currentTime;if(p[w]){let O=w==="rain",N=n.createGain(),W=n.createBufferSource(),re=n.createBiquadFilter(),le=n.createOscillator(),ke=n.createGain();re.type=O?"bandpass":"lowpass",re.Q.value=O?.52:1.25,re.frequency.value=O?1530:390,le.frequency.value=O?.128:.087,ke.gain.value=O?280:235,le.connect(ke).connect(re.frequency),le.start(),W.buffer=v,W.loop=!0,W.connect(re).connect(N),W.start(0,O?0:3.23),N.gain.value=0,N.gain.setTargetAtTime(O?.114:.29,V,.3),N.connect(T.outside),c[w]={output:N,s:W,lfo:le}}else{let{output:O,s:N,lfo:W}=c[w];O.gain.setTargetAtTime(0,V,.09),N.stop(V+.5),W.stop(V+.5),N.onended=()=>O.disconnect(),delete c[w]}e()}function Yt(){return!i||p.paused&&!p.videoPlaying?(p.bins.fill(0),0):(i.getByteFrequencyData(p.bins),p.bins.slice(1,11).reduce((w,V)=>w+V,0)/2550)}return{get analyser(){return i||null},get effects(){return T||null},setOpening:E,setRestMix:P,videoFocus:G,state:p,play:H,local:Wt,toggle:ft,sample:Yt,ambient:Xt,get orgel(){return I},parkForOrgel:g,releaseOrgel:q,ready:o,cueRecord:ae,playTrack:ye,stepTrack:Me,playRecord:lt,toggleRecord:Nt,attachRecords:Ht,recordSongs:w=>r.list(w),unlock(w){return Number.isInteger(w)&&be[w]&&j(w).catch(()=>s.delete(w)),y()},mute(){p.muted=!p.muted,M(),e()},volume(w){p.volume=w,p.muted=!1,M(),e()}}}var Y=[{id:"piano",title:"海风的练习曲",subtitle:"夏日画册",raw:"./raw/piano.png",thumb:"./thumbs/piano.webp",width:384,height:512,r:.75,glow:[141,157,190],isCut:!1,order:0},{id:"sunflowers",title:"向日葵坡道",subtitle:"夏日画册",raw:"./raw/sunflowers.png",thumb:"./thumbs/sunflowers.webp",width:384,height:512,r:.75,glow:[221,189,164],isCut:!1,order:1},{id:"lighthouse",title:"灯塔来信",subtitle:"夏日画册",raw:"./raw/lighthouse.png",thumb:"./thumbs/lighthouse.webp",width:384,height:512,r:.75,glow:[230,199,185],isCut:!1,order:2},{id:"maple",title:"猫与秋日",subtitle:"夏日画册",raw:"./raw/maple.png",thumb:"./thumbs/maple.webp",width:384,height:512,r:.75,glow:[164,131,129],isCut:!1,order:3},{id:"sakura",title:"樱雨",subtitle:"夏日画册",raw:"./raw/sakura.png",thumb:"./thumbs/sakura.webp",width:384,height:512,r:.75,glow:[232,207,199],isCut:!1,order:4},{id:"matsuri",title:"花火散场后",subtitle:"夏日画册",raw:"./raw/matsuri.png",thumb:"./thumbs/matsuri.webp",width:384,height:512,r:.75,glow:[216,192,187],isCut:!1,order:5},{id:"bookmark",title:"午后的书签",subtitle:"夏日画册",raw:"./raw/bookmark.png",thumb:"./thumbs/bookmark.webp",width:384,height:512,r:.75,glow:[235,217,200],isCut:!1,order:6},{id:"fireflies",title:"萤火入夜",subtitle:"夏日画册",raw:"./raw/fireflies.png",thumb:"./thumbs/fireflies.webp",width:384,height:512,r:.75,glow:[110,116,137],isCut:!1,order:7},{id:"screen",title:"海湾的末班车",subtitle:"窗外风景",raw:"./raw/screen.webp",thumb:"./thumbs/screen.webp",width:640,height:427,r:1.4988290398126465,glow:[221,158,154],isCut:!1,order:8},{id:"camera",title:"胶片里的夏天",subtitle:"夏日画册",raw:"./raw/camera.png",thumb:"./thumbs/camera.webp",width:768,height:1024,r:.75,glow:[232,198,164],isCut:!1,order:9},{id:"lantern",title:"河畔灯影",subtitle:"夏日画册",raw:"./raw/lantern.png",thumb:"./thumbs/lantern.webp",width:768,height:1024,r:.75,glow:[211,179,177],isCut:!1,order:10}];var la=`<div class="album-top"><a id="back" href="../#gallery">回到房间</a></div>
<div class="album-content">
<header class="album-head">

<div class="headline"><h1>图库</h1><div class="edition"><span id="brand"></span><b id="count"></b></div></div>
</header>
<main id="grid" aria-label="图片集"></main>
</div>
<span class="sr" aria-live="polite" id="msg"></span>
`,et=e=>String(e).padStart(2,"0"),ne=(e,a,r="")=>{let o=document.createElement(e);return o.className=a,o.textContent=r,o},tt=new WeakMap;function at(e){clearTimeout(tt.get(e)),e.dataset.initial&&(e.textContent=e.dataset.initial),e.classList.remove("done")}async function _e(e,a,r){e.dataset.initial||=e.textContent;let o=!1;try{await navigator.clipboard.writeText(a),o=!0}catch{let t=ne("textarea","sr");t.value=a,(document.querySelector("#viewer[open]")||document.body).append(t),t.focus({preventScroll:!0}),t.select();try{o=document.execCommand("copy")}catch{}t.remove(),e.focus({preventScroll:!0})}clearTimeout(tt.get(e)),e.textContent=o?"已复制":"复制失败",e.classList.toggle("done",o),r&&(r.textContent=e.textContent),tt.set(e,setTimeout(()=>at(e),1400))}var Ge;function St(){if(Ge)return Ge;let e=ne("div","album viewer-host");e.innerHTML=`<dialog id="viewer" aria-labelledby="title">
  <div id="panel">
    <div id="stage" class="frame"><img id="full" alt=""><i class="rail"></i></div>
    <footer class="viewer-foot">
      <div id="caption"><strong id="title"></strong><small id="subtitle"></small></div>
      <div id="actions"><button id="link">复制链接</button><button id="md">复制 Markdown</button><a id="download" download>下载原图</a></div>
      <nav><button id="prev" aria-label="上一张" title="上一张">←</button><button id="next" aria-label="下一张" title="下一张">→</button><button id="close" aria-label="关闭" title="关闭">×</button></nav>
    </footer>
    <span class="sr" aria-live="polite" id="viewerMsg"></span>
  </div>
</dialog>
`,document.body.append(e);let a=i=>e.querySelector(i),r=a("#viewer"),o,t,s=i=>o(i),c=()=>t();a("#next").onclick=()=>s(1),a("#prev").onclick=()=>s(-1),a("#close").onclick=c,r.addEventListener("cancel",i=>{i.preventDefault(),c()}),r.addEventListener("click",i=>{i.target===r&&c()}),r.addEventListener("keydown",i=>{i.altKey||i.ctrlKey||i.metaKey||["ArrowRight","ArrowLeft"].includes(i.key)&&(i.preventDefault(),i.stopPropagation(),s(i.key==="ArrowRight"?1:-1))});function n(i,b,f,d,u){o=d,t=u;let l=i[b],h=(T,C)=>_e(T,C,a("#viewerMsg"));r.style.setProperty("--v-glow",l.glow.join(" "));let A=l.visibleHeight||l.height;r.style.setProperty("--r",l.width/A),a("#full").style.objectFit=l.visibleHeight?"cover":"contain",a("#full").style.objectPosition=l.visibleHeight?"center top":"center center";let v=Ze(f(l.raw));r.style.setProperty("--maxw",Math.max(720,l.width,v.width)+"px"),a("#stage").classList.toggle("is-cut",l.isCut),a("#full").alt=l.title,a("#full").src=v.url,a("#title").textContent=l.title,a("#subtitle").textContent=l.subtitle+"　"+l.width+" × "+l.height+"　"+et(b+1)+" / "+et(i.length),a("#download").href=f(l.raw),a("#download").download=decodeURIComponent(l.raw.split("/").pop()),at(a("#link")),at(a("#md")),a("#link").onclick=T=>h(T.currentTarget,f(l.raw)),a("#md").onclick=T=>h(T.currentTarget,"!["+l.title+"]("+f(l.raw)+")"),r.open||r.showModal()}return Ge={viewer:r,show:n},Ge}function Tt(e,a,r,o){let t=St(),s=e.indexOf(a);function c(n){s=(s+n+e.length)%e.length,t.show(e,s,r,c,o||(()=>t.viewer.close()))}return c(0),t.viewer}function fa({root:e,prefix:a="./",onBack:r,onSelect:o,onClose:t}){e.innerHTML=la;let s=y=>e.querySelector(y),c=s("#grid"),n=St(),i=n.viewer,b=e===document.body?document.scrollingElement:e,f=new URL(a,document.baseURI),d=y=>new URL(y,f).href;s("#brand").textContent=$.latin,s("#count").textContent=et(Y.length)+" / GALLERY",r&&(s("#back").href="#gallery",s("#back").onclick=y=>{y.preventDefault(),r()});let u=-1,l=null,h=0,A=Y.map((y,m)=>{let x=ne("article","card"),S=ne("button","frame"),L=ne("img",""),I=ne("div","info");x.style.setProperty("--i",Math.min(m,10)),x.style.setProperty("--glow",y.glow.join(" ")),x.style.setProperty("--r",y.r),S.classList.toggle("is-cut",y.isCut),S.setAttribute("aria-label","查看 "+y.title),L.alt=y.title,L.width=y.width,L.height=y.height,m>5&&(L.loading="lazy"),L.src=d(y.thumb),S.append(L,ne("i","rail")),S.onclick=()=>o(y.id,!1);let U=ne("button","copy","复制链接");return U.onclick=()=>_e(U,d(y.raw),s("#msg")),I.append(ne("span","name",y.title),U),x.append(S,I),x}),v=0,T,C=0;function E(){C=0;let y=c.getBoundingClientRect().width,m=matchMedia("(max-width:639px)").matches;if(!y||v===y&&m===T)return;v=y,T=m;let x=parseFloat(getComputedStyle(c).columnGap),S=Math.max(265,Math.min(510,y*.383)),L=document.createDocumentFragment(),I=0;for(;I<Y.length;){let U=ne("div","row"),g=0,q=I,D=()=>(y-x*(q-I-1))/g;do{let F=Y[q].r;if(q>I&&D()<=S*1.23&&Math.abs(D()-S)<Math.abs((y-x*(q-I))/(g+F)-S))break;g+=F,q++}while(q<Y.length&&!m&&D()>S);let G=q===Y.length?Math.min(D(),S):D();U.style.setProperty("--h",G+"px"),U.append(...A.slice(I,q)),L.append(U),I=q}c.replaceChildren(L)}let B=()=>{C||(C=requestAnimationFrame(E))};E(),new ResizeObserver(B).observe(c),window.addEventListener("resize",B);function M(){if(!i.open)return;let y=l;i.close(),u=-1,l=null,y.trigger.focus({preventScroll:!0});let m=()=>{b.scrollTop=y.top,b.scrollLeft=y.left};m(),h=requestAnimationFrame(m)}function k(y,m=!1){let x=Y.findIndex(L=>L.id===y);if(x<0){M();return}cancelAnimationFrame(h),u=x;let S=Y[u];if(!i.open){let L=A[x];m&&L.scrollIntoView({block:"center",behavior:"instant"}),l={top:b.scrollTop,left:b.scrollLeft,trigger:L.querySelector(".frame")}}n.show(Y,x,d,P,t)}let P=y=>o(Y[(u+y+Y.length)%Y.length].id,!0);return{sync:k,dismiss:M,viewer:i,back:s("#back"),schedule:B}}function Pt({root:e,prefix:a,onBack:r,hashPrefix:o="",listHash:t=""}){let s=n=>o+encodeURIComponent(n),c=fa({root:e,prefix:a,onBack:r,onSelect(n,i){i?history.replaceState(history.state,"","#"+s(n)):history.pushState({natsu:"photo"},"","#"+s(n)),c.sync(n)},onClose(){history.state?.natsu==="photo"?history.back():(history.replaceState(null,"",location.pathname+location.search+t),c.dismiss())}});return c}function De(e){try{return decodeURIComponent(e)}catch{return""}}var z=e=>document.querySelector(e),nt=e=>String(e).padStart(2,"0"),pa=e=>"./gallery/thumbs/"+encodeURIComponent(e)+".webp",Ct;function Lt(e){clearTimeout(Ct),z("#status").hidden=!1,z("#status").textContent=e,Ct=setTimeout(()=>z("#status").hidden=!0,2400)}var ie={night:0,lamp:1,crt:1},X=Mt(Et,Lt),ua=xt(X,Lt),Re=0,te=null,Ee=()=>{},It=()=>{},Q=()=>he[Re],Ae=z("#mixer"),we=z("#tuner");function Z(e,a){for(let[r,o]of[[Ae,"#sound"],[we,"#channel"]])r.hidden=r!==e||!a,z(o).setAttribute("aria-expanded",String(!r.hidden))}function it(){switch(Q().id){case"gallery":return"打开完整图库";case"vinyl":case"music":return X.state.loading?"准备中…":X.state.paused?"播放":"暂停";case"night":return ie.night?"切换黄昏":"切换月夜";case"rest":return"回到桌前";case"shelf":return"随便抽一盒";default:return"下一句"}}function Et(){let e=X.state;z("#play use").setAttribute("href",e.paused?"#i-play":"#i-pause"),z("#play").ariaLabel=z("#play").title=e.paused?"播放":"暂停",z("#sound span").textContent=e.loading?"准备中…":e.title,z("#sound").title=e.song?e.song.title+" · "+e.song.artist+" / 查看唱片曲目":"点唱机与本地音乐",ua(),z("#mute use").setAttribute("href",e.muted||!e.volume?"#i-muted":"#i-speaker"),z("#mute").setAttribute("aria-pressed",e.muted),z("#mute").title=e.muted?"取消静音":"静音";for(let a of["rain","wind"])z("#"+a).setAttribute("aria-pressed",e[a]),z('[data-layer="'+a+'"]').setAttribute("aria-pressed",e[a]);z("#volume").value=z("#volumeMobile").value=Math.round(e.volume*100),document.querySelectorAll("#playlist button").forEach((a,r)=>{a.setAttribute("aria-pressed",e.index===r),a.firstChild.textContent=(e.index===r&&!e.paused?"Ⅱ":nt(r+1))+"　"+be[r].title}),z("#go").textContent=it()}function lr(e){ge("night",Number(e),!0)}function ge(e,a=1-ie[e],r=!1){e==="night"&&!r&&window.NatsukageRoom?.cinemaAPI?.stopTime(),ie[e]=a,z("#"+e).setAttribute("aria-pressed",a===1),z("#clock").textContent=ie.night?"23:41":"18:26",z("#night span").textContent=ie.night?"黄昏":"月夜",z("#go").textContent=it()}var ot=(e,a)=>window.NatsukageRoom?.casesAPI?.openGame(e,a);function fr(e=0){return Z(null,!1),window.NatsukageRoom?.casesAPI?.openBook(e)}function da(){Z(null,!1)}function pr(){return!Ae.hidden||!we.hidden?(da(),!0):K?(ct(),!0):!1}var me=z("#galleryLayer"),Le=z("#room"),ve,K=!1,Ft=[],rt="gallery/";function je(e){te=e;let a=z("#printHud");if(a.hidden=!e,z("#wallExit span").textContent=e?"返回画板":"回到桌前",!e){delete document.body.dataset.print;return}let{item:r}=e.userData;document.body.dataset.print=e.name,z("#printName").textContent=r.title,z("#printSub").textContent=r.subtitle+"　/　"+r.width+" × "+r.height,z("#printCopy").textContent="复制链接",z("#printCopy").classList.remove("done")}function ba(e){if(!e){te&&Ie();return}if(e===te){Bt();return}history[te?"replaceState":"pushState"]({natsu:"print",desk:history.state?.desk},"","#board/"+encodeURIComponent(e.userData.item.id)),je(e),Ee(Q(),"print")}function Bt(){te&&(history.pushState({natsu:"original",desk:history.state?.desk},"",location.hash+"/full"),Ut())}function Ut(){Z(null,!1),Tt(qe,te.userData.item,e=>new URL("./gallery/"+e,new URL("../interface.js",import.meta.url).href).href,()=>{history.state?.natsu==="original"?history.back():(history.replaceState(null,"",location.hash.replace(/\/full$/,"")),ce())})}function Gt(){history.state?.desk?history.go(te?-2:-1):(history.replaceState(null,"","#home"),ce())}function Ie(){return K||Q().id!=="gallery"||document.querySelector("dialog[open]")?!1:(te?history.state?.natsu==="print"?history.back():(history.replaceState(null,"","#gallery"),ce()):Gt(),!0)}function qt(){K||(history.pushState({natsu:"album",from:Q().id},"","#gallery/all"),ce())}function ct(){history.state?.natsu==="album"?history.back():(history.replaceState(null,"","#gallery"),ce())}function ce(){let e=window.NatsukageRoom?.eggsAPI;if(location.hash==="#puzzle"&&!e)return;if(location.hash==="#puzzle"&&e){K&&(K=!1,ve.dismiss(),me.inert=!0,me.classList.remove("is-open"),Le.inert=!1,document.body.classList.remove("in-album"),pe("home","exit")),document.body.dataset.channel||pe("home"),Z(null,!1);for(let r of document.querySelectorAll("dialog[open]"))r.close();if(window.NatsukageRoom.keepsakesAPI?.close(!1),e.route())return}else if(e?.route())return;K||z("#viewer[open]")?.close();let a=location.hash.slice(1);if(a.startsWith("board/")&&!K){let[,r,o]=a.split("/"),t=Ft.find(s=>s.userData.item.id===De(r)||s.userData.legacy===De(r));if(t){Q().id!=="gallery"&&pe("gallery"),je(t),Ee(Q(),"print"),o==="full"&&Ut();return}history.replaceState(null,"","#gallery"),a="gallery"}if(!K&&a==="gallery"&&te){je(null),Ee(Q(),"board");return}if(a.startsWith(rt)){let r=De(a.slice(rt.length));K||(K=!0,pe("gallery","enter"),Le.inert=!0,me.inert=!1,document.body.classList.add("in-album"),ve||=Pt({root:me,prefix:"./gallery/",onBack:ct,hashPrefix:rt,listHash:"#gallery/all"}),ve.back.textContent=(history.state?.from||"gallery")==="gallery"?"返回画板":"回到房间",me.classList.add("is-open"),ve.schedule(),ve.back.focus({preventScroll:!0}),document.title="图库 · "+$.title),ve.sync(r==="all"?"":r,!0);return}K?(K=!1,ve.dismiss(),me.inert=!0,me.classList.remove("is-open"),document.body.classList.remove("in-album"),Le.inert=!1,pe(a,"exit"),z("#go").focus({preventScroll:!0})):pe(a)}function pe(e,a){let r=he.findIndex(s=>s.id===e);Re=Math.max(0,r);let o=Q();r<0&&history.replaceState(null,"","#home"),Z(null,!1);for(let s of Le.querySelectorAll("dialog[open]"))s.close();document.body.dataset.channel=o.id,document.title=$.title+" · "+o.title+" / "+$.latin,z("#channel small").textContent="CH "+nt(Re+1),z("#channel strong").textContent=o.title,document.querySelectorAll("#tuner a").forEach((s,c)=>s.setAttribute("aria-current",Re===c?"page":"false")),je(null),o.id==="night"&&ge("night",1);let t=z("#go");o.id==="gallery"?(t.href="#gallery/all",t.removeAttribute("role")):(t.href="#"+o.id,t.setAttribute("role","button")),t.textContent=it(),Ee(o,a)}function ue(e){if(e==="gallery"&&Q().id==="home"){history.pushState({natsu:"wall",desk:!0},"","#gallery"),ce();return}location.hash==="#"+e?pe(e):location.hash=e}function st(e){ue(he[(Re+e+he.length)%he.length].id)}function Rt(e,a=null){if(e?.startsWith("box:"))return ot(e.slice(4));switch(e){case"turntable":X.toggleRecord();break;case"window":window.NatsukageRoom?.partAPI?.toggle("window");break;case"lamp":ge("lamp");break;case"main":ge("crt",1),It();break;case"sub":Q().id!=="music"&&(history.pushState(null,"","#music"),pe("music")),Z(Ae,!0);break;case"shelf":ot();break;case"gallery":Q().id!=="gallery"?ue("gallery"):a?ba(a):Ie();break}}function ur(e,a,r){Ft=r,Ee=e,It=a,z("h1").textContent=z("#loading h2").textContent=$.title,z("#latin").textContent=$.latin,z("#date").textContent=$.date,z("#signature").textContent=$.author+"　/　"+$.latin;for(let t of he){let s=document.createElement("a");s.href="#"+t.id,s.textContent=t.title;let c=document.createElement("small");c.textContent=nt(we.children.length+1),s.prepend(c),s.onclick=n=>{n.preventDefault(),ue(t.id)},we.append(s)}for(let t of vt){let s=document.createElement("a"),c=document.createElement("img");c.alt="",c.loading="lazy",c.src=t.cover||pa(t.art),s.href=t.href,/^https?:/.test(t.href)&&(s.target="_blank",s.rel="noopener noreferrer");let n=document.createElement("b"),i=document.createElement("small");n.textContent=t.title,i.textContent=t.note,s.append(c,n,i),s.onclick=b=>{if(z("#directory").close(),t.href==="#puzzle"){b.preventDefault(),window.NatsukageRoom.eggsAPI?.openPuzzle()??ue("puzzle");return}if(t.href==="./gallery/"){b.preventDefault(),qt();return}t.href.startsWith("#")&&(b.preventDefault(),ue(t.href.slice(1)))},z("#links").append(s)}be.forEach((t,s)=>{let c=document.createElement("button"),n=document.createElement("small");n.textContent=t.voice,c.append(document.createElement("span"),n),c.onclick=()=>s===X.state.index?X.toggle():X.play(s),z("#playlist").append(c)}),z("#sound").onclick=()=>Z(Ae,Ae.hidden),z("#mixClose").onclick=()=>Z(null,!1),z("#channel").onclick=()=>Z(we,we.hidden),z("#local").onclick=()=>z("#file").click(),z("#file").onchange=t=>{X.local(t.target.files[0]),t.target.value=""},z("#play").onclick=X.toggle,z("#mute").onclick=X.mute;for(let t of["#volume","#volumeMobile"])z(t).oninput=s=>X.volume(+s.target.value/100);for(let t of["rain","wind"])z("#"+t).onclick=z('[data-layer="'+t+'"]').onclick=()=>X.ambient(t);z("#pages").onclick=()=>{Z(null,!1),z("#directory").showModal()},z("#leaveBoard").onclick=z("#printHome").onclick=Gt,z("#wallExit").onclick=Ie,z("#printZoom").onclick=Bt,z("#printCopy").onclick=()=>{te&&_e(z("#printCopy"),Be(te.userData.item))},z("#printBack").onclick=Ie;for(let t of Le.querySelectorAll("dialog"))t.querySelector(".close").onclick=()=>t.close(),t.onclick=s=>{let c=t.getBoundingClientRect();s.target===t&&(s.clientX<c.left||s.clientX>c.right||s.clientY<c.top||s.clientY>c.bottom)&&t.close()};document.addEventListener("pointerdown",t=>{t.target.closest("#mixer,.tools,#channel,#tuner")||Z(null,!1)}),z("#go").onclick=t=>{if(t.preventDefault(),Q().id==="gallery"){qt();return}switch(Q().id){case"vinyl":Rt("turntable");break;case"music":ge("crt",1),X.toggle();break;case"night":ge("night");break;case"rest":ue("home");break;case"shelf":ot();break;default:Rt("main")}},z("#previous").onclick=()=>st(-1),z("#following").onclick=()=>st(1),z("#reset").onclick=()=>ue("home"),z("#logo").onclick=t=>{t.preventDefault(),ue("home")};for(let t of Object.keys(ie))z("#"+t).onclick=()=>ge(t);addEventListener("keydown",t=>{if(!(window.NatsukageRoom?.puzzleAPI?.active||window.NatsukageRoom?.inspectAPI?.active||document.body.dataset.caseCatalog)){if(t.key==="Escape"&&t.repeat){t.preventDefault();return}if(!(document.querySelector("dialog[open]")||t.altKey||t.ctrlKey||t.metaKey)){if(K){t.key==="Escape"&&(t.preventDefault(),Z(null,!1),ct());return}if(t.key==="Escape"){!Ae.hidden||!we.hidden?Z(null,!1):Ie()&&t.preventDefault();return}t.target.matches("input,textarea,select")||((t.key==="ArrowLeft"||t.key==="ArrowRight")&&(t.preventDefault(),st(t.key==="ArrowRight"?1:-1)),t.key===" "&&t.target===z("#go")&&(t.preventDefault(),z("#go").click()))}}}),history.scrollRestoration="manual";let o=location.hash;o.startsWith("#board/")&&!history.state?.natsu&&(history.replaceState(null,"","#gallery"),history.pushState({natsu:"print"},"",o.replace(/\/full$/,"")),o.endsWith("/full")&&history.pushState({natsu:"original"},"",o)),o.startsWith("#gallery/")&&!history.state?.natsu&&(history.replaceState(null,"","#gallery"),history.pushState({natsu:"album"},"","#gallery/all"),o!=="#gallery/all"&&history.pushState({natsu:"photo"},"",o)),addEventListener("hashchange",ce),addEventListener("pageshow",t=>{t.persisted&&ce()}),ce(),Et()}function _t(e){let a=e.THREE,r=[],o=[],t=e.scene,s=e.lightUniforms,c=new a.Vector3(...e.meta.katoributa.smokeOrigin),n=new a.Vector3(...e.meta.animatedParts.ac.pivot),i={value:0},b={value:new a.Vector3},f={value:0},d={value:0};function u(m){return m.visible=!1,m.frustumCulled=!1,m.raycast=()=>{},m.renderOrder=9,r.push(m),t.add(m),m}let l={t:i,flow:b,night:s.night},h=new a.BufferGeometry,A=new Float32Array(252);for(let m=0;m<84;m++)A[m*3]=m*31%83/83-.5,A[m*3+1]=m*47%89/89,A[m*3+2]=m*37%97/97;h.setAttribute("position",new a.BufferAttribute(A,3));let v={value:1},T=u(new a.Points(h,new a.ShaderMaterial({uniforms:{...l,amount:f,viewport:v},vertexShader:`uniform float t,amount,viewport;uniform vec3 flow;varying float alpha;
      void main(){
        float k=fract(position.y+t*(.215+.098*position.z));
        float u=position.x, f=t*1.18+position.z*13.;
        float stretch=k*(1.25+.56*position.z);
        vec3 p=vec3((.72+.54*k)*u+.047*k*sin(f*1.4),-.063-stretch*(.36+.08*cos(.84*t)),-.105-.59*stretch);
        p+=flow*k*k*.13;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(viewport*(.079+.35*k)*projectionMatrix[1][1]/max(.2,-2.*view.z),1.,310.);
        alpha=.114*amount*(1.-smoothstep(.0,1.,k))*(.58+.42*sin(f)*sin(f))*smoothstep(-.025,.13,k);
      }`,fragmentShader:`varying float alpha;uniform float night;
    void main(){vec2 d=gl_PointCoord-.5;d.x+=d.y*.22;
      float a=exp(-dot(d,d)*19.)*(1.-smoothstep(.33,.5,length(d)));
      gl_FragColor=vec4(mix(vec3(.82,.956,1.),vec3(.44,.74,1.),night),a*alpha);
    }`,depthWrite:!1,transparent:!0,blending:a.AdditiveBlending,toneMapped:!1})));T.position.copy(n),T.name="AC · chilled air";let C=[];for(let m=0;m<3;m++){let x=u(new a.Mesh(new a.PlaneGeometry(1,1,1,96),new a.ShaderMaterial({uniforms:{...l,amount:d,phase:{value:m*2.09}},vertexShader:`uniform float t,amount,phase;uniform vec3 flow;
      varying vec2 st;
      void main(){
        st=uv;
        float h=uv.y, w=t*.67+phase*.42;
        float phi=h*13.-w*2.1;
        vec3 p=vec3(-.016,.004,.015)+vec3(-.085,.404,.046)*h;
        p.x+=h*(.044*sin(phi*.84)+.02*cos(phi*.57+phase));
        p.z+=h*(.022*cos(phi)+.035*sin(phi*.47-phase))+.012*sin(h*27.-w)*h;
        p+=flow*h*h*.168;
        p.x+=flow.z*.018*h*sin(w*.85-h*5.1);
        p.y-=h*h*min(.078,.037*dot(flow,flow));
        vec4 view=modelViewMatrix*vec4(p,1.);
        view.x+=position.x*(.008+.071*h)*(.88+.31*sin(phi+phase));
        gl_Position=projectionMatrix*view;
      }`,fragmentShader:`varying vec2 st;uniform float t,phase,amount,night;
      void main(){
        float h=st.y;
        float x=st.x-.5+.06*sin(31.*h-1.7*t+phase);
        float pulse=.75+.23*sin(22.*h-2.24*t+phase);
        float edge=exp(-x*x*24.)*(1.-smoothstep(.24,.5,abs(x)));
        float a=edge*pulse*(1.-smoothstep(.16,1.,h))*smoothstep(.0,.033,h)*amount;
        gl_FragColor=vec4(mix(vec3(.80,.89,.95),vec3(.49,.71,.83),night),.31*a);
      }`,transparent:!0,depthWrite:!1,toneMapped:!1,side:a.DoubleSide})));x.material.forceSinglePass=!0,x.position.copy(c),x.name="Incense · silk "+m,C.push(x)}function E(m){let x=document.createElement("canvas");x.width=x.height=128;let S=x.getContext("2d");if(m)S.fillStyle="#ff9878",S.shadowColor="#ffac7a",S.shadowBlur=12,S.beginPath(),S.moveTo(64,107),S.bezierCurveTo(-33,34,38,1,64,40),S.bezierCurveTo(91,1,162,34,64,107),S.fill(),S.fillStyle="#fff4dc",S.beginPath(),S.ellipse(40,37,8,5,-.64,0,Math.PI*2),S.fill();else{let I=S.createRadialGradient(64,64,0,64,64,64);I.addColorStop(0,"#fff5b9"),I.addColorStop(.121,"#ff6831"),I.addColorStop(.27,"#e1441790"),I.addColorStop(1,"#bd300000"),S.fillStyle=I,S.fillRect(0,0,128,128)}let L=new a.CanvasTexture(x);return L.colorSpace=a.SRGBColorSpace,o.push(L),u(new a.Sprite(new a.SpriteMaterial({map:L,depthWrite:!1,toneMapped:!1,blending:m?a.NormalBlending:a.AdditiveBlending})))}let B=E(!1);B.position.copy(c).addScaledVector(new a.Vector3(...e.meta.katoributa.openingNormal),.015),B.scale.setScalar(.035),B.name="Coil · ember";let p=Array.from({length:10},()=>E(!0)),M=-10,k=!1,P=!1,y=-10;return{get smoke(){return{height:d.value,flow:b.value.toArray(),ignition:i.value-y,ember:B.material.opacity}},pet(m=!1){k=m,M=i.value,e.wake()},cancelPet(){M=-10,k=!1},update(m,x,S){let L=i.value+=m,I=1-Math.exp(-m*3.4);v.value=e.renderer.domElement.height,x&&!P&&(y=L),P=x;let U=S.drift+.24*S.fan+.12*S.strength*Math.sin(S.phase*1.72),g=S.throughFabric*S.gust*1.22-.64*S.cool-.91*S.fan;b.value.x+=(U-b.value.x)*I,b.value.z+=(g-b.value.z)*I,f.value+=(S.cool-f.value)*I,d.value+=(+x-d.value)*I,T.visible=f.value>.004;for(let F of C)F.visible=d.value>.004;let q=L-y,D=x?Math.exp(-64*(q-.123)**2):0;B.visible=d.value>.004,B.scale.setScalar(.034+.049*D),B.material.opacity=Math.min(1,D+.66*d.value*(.79+.17*Math.sin(L*3.1)));let G=L-M;return p.forEach((F,j)=>{let _=(G-j*(k?.092:.131))/(k?1.45:1.21);F.visible=(k||j<3)&&_>=0&&_<1,F.visible&&(F.position.set(1.088-.026*_,.944+(k?.27:.184)*_,.466+.053*(j%3-1)+(k?.061:.022)*Math.sin(j*2+4*_)),F.scale.setScalar((.05+.012*(j%2))*Math.pow(Math.sin(Math.PI*_),.41)),F.material.opacity=Math.min(1,_*9,(1-_)*3),F.material.rotation=.21*Math.sin(j*2+4*_))}),k?G>=0&&G<.99?1.22*Math.sin(G*Math.PI*4/.99)*Math.sin(G*Math.PI/.99):0:G<.86?Math.sin(G*15)*Math.exp(-G*4.8):0},dispose(){for(let m of r)m.removeFromParent(),m.isSprite||m.geometry.dispose(),m.material.dispose();for(let m of o)m.dispose()}}}var ha=`
precision highp sampler2DArray;
uniform sampler2DArray depthMaps;
uniform float farDepth;
uniform vec4 impulses[4]; // X, Z, normalised lifetime, signed impulse
varying vec3 linenRay;
varying vec3 linenResult;
float taper(float a,float b,float k,float x){
  return smoothstep(a,a+k,x)*(1.-smoothstep(b-k,b,x));
}
void main(){
  vec3 d=normalize(position-cameraPosition);
  // This rear patch straddles the floor/rear cube seam but no side face.
  vec3 uv;
  if(abs(d.x)>max(-d.y,d.z))uv=vec3(vec2(sign(d.x)*d.z,-d.y)/abs(d.x)*.5+.5,d.x>0.?1.:2.);
  else if(-d.y>d.z)uv=vec3(vec2(d.x,d.z)/(-d.y)*.5+.5,4.);
  else uv=vec3(-d.xy/d.z*.5+.5,5.);
  vec2 rg=textureLod(depthMaps,uv,0.).rg;
  float depth=dot(rg,vec2(1.,256.))*farDepth/257.;
  vec3 rest=cameraPosition+depth*d;
  // Propagate in undeformed cloth coordinates. World Z can jump several
  // centimetres at a folded hem, which must not tear the travelling wave.
  vec2 a=position.xz;
  float h=smoothstep(.059,.128,rest.y)*(1.-smoothstep(.32,.43,rest.y));
  float quilt=taper(-.55,1.035,.222,a.x)*taper(.704,1.802,.316,a.y);
  // The two pillow cases have rounded, independently anchored seams.
  vec2 pillows=abs(vec2(a.x+.787,min(abs(a.y-1.072),abs(a.y-1.509))))/vec2(.239,.211);
  float mask=1.-smoothstep(.36,1.,length(pillows*pillows));
  vec3 offset=vec3(0.);
  float shade=0.,weight=0.;
  for(int i=0;i<4;i++){
    vec4 wave=impulses[i];
    float t=wave.z;
    if(t>=1.||wave.w==0.)continue;
    vec2 delta=a-wave.xy;
    float finish=1.-smoothstep(.78,1.,t);
    if(wave.w>0.){
      float r=length(vec3(delta*vec2(.87,1.15),.047));
      float phase=t*16.35-3.45*r;
      float ripple=sin(phase)+.28*sin(phase*1.26+5.*a.y+1.7*a.x);
      float w=wave.w*quilt*h*finish*exp(-2.9*t-.75*r*r)*smoothstep(.0,.094,t-.076*r);
      offset.y+=.085*w*ripple;
      offset.z+=.023*w*cos(phase-.26);
      offset.x+=.022*w*sin(phase-.91);
      shade+=w*(.31*cos(phase+.54)+.18*ripple);
      weight+=w;
    }else{
      float r=length(delta);
      float local=exp(-r*r*47.);
      float t0=t-.16*r;
      float w=-wave.w*mask*h*finish*smoothstep(0.,.105,t0)*exp(-2.4*t);
      float spring=sin(14.6*t0);
      float nearCase=abs(delta.y)<.24?1.:.36;
      offset.y-=.071*w*spring*(local+.29*nearCase);
      offset.x+=.032*w*sin(t0*17.-.59)*nearCase;
      offset.z+=.017*w*cos(t0*15.)*nearCase;
      shade+=w*(.29-1.18*local)*spring;
      weight+=w;
    }
  }
  // Soft travel limits keep repeated taps within the loft of the cotton.
  offset*=inversesqrt(1.+dot(offset,offset)*54.);
  vec4 mv=viewMatrix*vec4(rest+offset,1.);
  linenRay=depth*d;
  linenResult=vec3(weight,clamp(shade,-.47,.38),-mv.z);
  gl_Position=projectionMatrix*mv;
}`,ma=[.754,.682];function Dt(e,a){let r=e.THREE,o=e.scene.getObjectByName("room-probe"),t=Array.from({length:4},()=>new r.Vector4(0,0,1,0)),s=matchMedia("(prefers-reduced-motion:reduce)"),c=new r.ShaderMaterial({uniforms:{...e.lightUniforms,impulses:{value:t}},defines:{...o.material.defines,LINEN:1},vertexShader:ha,fragmentShader:o.material.fragmentShader,depthFunc:r.AlwaysDepth,depthWrite:!0,side:r.DoubleSide}),n=new r.PlaneGeometry(2.54,1.79,174,116).rotateX(-Math.PI/2).translate(0,.182,1.501),i=new r.Mesh(n,c);i.name="Summer cotton · first-hit lattice",i.visible=!1,i.renderOrder=o.renderOrder+1,i.raycast=()=>{},e.scene.add(i);let b=new r.Scene;b.add(i),i.visible=!0,e.renderer.compileAsync(b,e.camera).catch(()=>{}),e.scene.add(i),i.visible=!1;let f=0,d="",u=null;function l(v,T){let C=t[f++%t.length],E=T,B=v?-.785:.245,p=v?1.084:1.24,M=v?Math.max(-.88,Math.min(-.68,E?.x??B)):Math.max(-.34,Math.min(.83,E?.x??B)),k=v?(E?.z??p)>1.29?1.51:1.072:Math.max(.94,Math.min(1.59,E?.z??p));return C.set(M,k,0,(v?-1:1)*(s.matches?.12:1)),u=C,d=v?"pillow":"quilt",e.wake(),!0}function h(){return d?(d="",!0):!1}function A(v){if(!u)return;let T=!1;for(let C of t)if(C.z<1){let E=s.matches?.18:ma[+(C.w<0)];C.z=Math.min(1,C.z+v/E),C.z<1&&(T=!0)}if(i.visible=T,!T){u=null;let C=d;d="",C&&a(C)}}return{kick:l,update:A,cancel:h,get state(){return{mode:d,count:f,progress:u?.z??1,active:i.visible,impulses:t.filter(v=>v.z<1).length}},dispose(){i.removeFromParent(),n.dispose(),c.dispose()}}}var va={fxOrigin:{value:new Float32Array(3)},fxInverse:{value:new Float32Array([0,0,0,1])},fxPaper:{value:1},fxCool:{value:0},fxGalaxy:{value:0},fxSpin:{value:0},fxPet:{value:0},fxMouse:{value:0},fxClock:{value:0},fxButtonX:{value:0}},wa=e=>Math.max(0,Math.min(1,e)),ga=e=>e*e*(3-2*e),J=va;function ya(){let e=document.createElement("div");e.id="eyeLens",e.innerHTML=`<svg viewBox="-250 -250 500 500" aria-hidden="true">
  <g fill="none" stroke="#faedce" stroke-width=".6" opacity=".57">
    <circle r="235" opacity=".4"/><circle r="229" stroke-dasharray=".9 9.092"/>
    <path d="M-210 0H-16 M16 0H210 M0 -210V-16 M0 16V210" opacity=".55"/>
    <circle r="9"/><circle r="1"/>
    ${Array.from({length:20},(r,o)=>{let t=(o%10+1)*18*(o<10?1:-1),s=o%5===4?6:2.7;return'<path d="M'+t+" "+-s+"v"+2*s+" M"+-s+" "+t+"h"+2*s+'"/>'}).join("")}
  </g><text fill="#fff0cc" opacity=".6" font-family="Georgia" letter-spacing="2.3" text-anchor="middle" y="192" font-size="7">NATSUKAGE · 8 × 24</text></svg>`;let a=document.createElement("style");return a.textContent=`#eyeLens{pointer-events:none;position:fixed;inset:0;z-index:33;opacity:0;transition:opacity .42s;background:radial-gradient(circle closest-side,transparent 61%,#17152318 78%,#130e1973 88%,#52463496 91%,#0a080bef 93%,#07070a 96%);display:grid;place-items:center}#eyeLens svg{height:100vmin;width:100vmin}
  body[data-optics=scope] #eyeLens{opacity:1}
  body[data-optics] .tools,body[data-optics] #room>:not(#view):not(#status):not(#shade){opacity:0!important;pointer-events:none!important}
  body[data-optics] #room button,body[data-optics] #room a{pointer-events:none!important}
  @media(prefers-reduced-motion:reduce){#eyeLens{transition:none}}`,document.head.append(a),document.body.append(e),()=>{a.remove(),e.remove()}}function gr(e){let a,r,o,t,s,c,n="",i=null,b=null,f=!1,d=!1,u=!0,l={yaw:0,pitch:0,fov:54},h=0,A=0,v,T=null,C=new AbortController,E=g=>e.sfxAPI?.play(g),B=()=>[l.yaw,l.pitch,l.fov];function p(g,q){!!ie[g]!=!!q&&document.getElementById(g).click()}function M(g){for(let q of["rain","wind"])!!e.player.state[q]!=!!g[q]&&e.player.ambient(q)}function k(){if(!i)i={...ie,planet:t.isRunning("planetarium"),paper:u,wallTarget:T,rain:e.player.state.rain,wind:e.player.state.wind,eye:B()},p("lamp",!1),p("crt",!1),p("night",!0),M({}),e.sfxAPI?.setRest(!0),e.player.setRestMix(!0),t.setOpen("planetarium",!0),o.focusView(-2.966,-.151,103),o.notify("晚安。把今天交给星星吧。");else{let g=i;i=null;for(let q of["night","lamp","crt"])p(q,g[q]);u=g.paper,T=g.wallTarget,t.setOpen("planetarium",g.planet),e.sfxAPI?.setRest(!1),e.player.setRestMix(!1),M(g),o.focusView(...g.eye),o.notify("睡得好吗？窗边还有一点风。")}return o.wake(),!0}function P(g=!0){if(!n)return!1;let q=b;return n==="scope"&&t.setSashes(...q.window),n="",delete document.body.dataset.optics,b=null,g&&o.focusView(...q.eye),o.wake(),!0}function y(g){return n?P():(b={eye:B(),window:["innerLeft","innerRight","outerLeft","outerRight"].map(q=>t.getOpen(q))},n=g,document.body.dataset.optics=g,g==="scope"?(t.setSashes(1,1),E("scope"),o.focusView(.023,.228,21)):(o.focusView(-2.54,.775,77),o.notify("闭一会儿眼睛，听听远处的海。")),o.wake(),!0)}function m(g,q){let D=q?.ray,G=D&&D.at(((g?.255:.203)-D.origin.y)/D.direction.y,new o.THREE.Vector3);return E(g?"pillow":"quilt"),v.kick(g,G)}function x(g,q,D,G){if(!n){if(g==="bedPillow"||g==="bedQuilt"||g==="bed")return m(g==="bedPillow",G);if(v.cancel()&&!g)return!0}if(!n)return!1;if(n==="scope"&&Math.hypot(innerWidth*.5-q.clientX,innerHeight*.5-q.clientY)<Math.min(innerWidth,innerHeight)*.453){let j=e.sceneryAPI,_=j?.project(G);if(!ie.night)return p("night",!0),!0;if(_&&_.y>.43)return j.firework(_.x,_.y),!0}return P()}function S(g){switch(g){case"bedPillow":return m(!0);case"bedQuilt":case"bed":return m(!1);case"washi":u=!u,E("washi");break;case"scope":return y("scope");case"katoributa":d=!d,E("smoke");break;case"plush":if(e.eggsAPI?.plush()){s.pet(!0),h++;break}s.pet(),E("plush"),o.notify(["小黑把脑袋凑了过来。","再摸一下，就陪你看海。","嗯，今天也辛苦啦。"][h++%3]);break;case"keyboard":E("keyboard");break}return o.wake(),!0}function L(g){o=g;let q=o.meta.quads.bed,D=(j,_,H,ee,ae)=>[[j,H,ae],[_,H,ae],[_,H,ee],[j,H,ee]],G=(j,_,H)=>o.registerHotspot(j,{label:_,quad:H,onClick:()=>S(j)}),F=-.534;return G("bedPillow","轻拍枕头 · 躺一会儿",D(F,q[1][0]-.012,.255,.826,q[0][2])),G("bedQuilt","被子 · 晚安或醒来",D(q[0][0]+.024,F,.237,.749,q[0][2])),G("bed","被子 · 晚安或醒来"),G("scope","望远镜 · 眺望海面"),G("keyboard","轻敲键盘"),G("washi","和纸落地灯 · 开关"),G("plush","摸摸小黑"),G("katoributa","蚊香猪 · 点燃或熄灭"),s=_t(o),c=ya(),v=Dt(o,j=>{e.interaction?.blocked||e.inspectAPI?.active||n||!t||(j==="pillow"?y("nap"):k())}),window.addEventListener("hashchange",()=>{v.cancel(),P(!1)},{capture:!0,signal:C.signal}),e.fxAPI={tap:x,cancelHugs:()=>s.cancelPet(),back:P,quilt:()=>m(!1),nap:()=>m(!0),scope:()=>y("scope"),setPaper(j){u=!!j,o.wake()},togglePair(){u=!u,T=+u,o.wake()},get wallTarget(){return T},get paper(){return u},cancelBed:v.cancel,get linen(){return v.state},toggle:j=>S(j),get modal(){return!!n},get state(){return{mode:n,sleeping:!!i,paper:u,fire:d,hugs:h,smoke:s.smoke,galaxy:J.fxGalaxy.value,spin:J.fxSpin.value,cool:J.fxCool.value,pet:J.fxPet.value}}},g.partsReady.then(j=>{t=j})}function I(g,q){if(!t||f)return;l=q,v.update(g);let D=t.getPart("globe"),F=t.getPart("planetarium").position.length(),j=t.isRunning("planetarium")?ga(wa((F-.86)/.28)):0;if(A+=(j-A)*(1-Math.exp(-g*5.5)),A<1e-4&&(A=0),j>.01){let _=D.quaternion,H=D.axis;J.fxSpin.value=2*Math.atan2(_.x*H.x+_.y*H.y+_.z*H.z,_.w)}A>0&&(a??=new o.THREE.Vector3,r??=new o.THREE.Quaternion,D.updateWorldMatrix(!0,!1),D.getWorldPosition(a).toArray(J.fxOrigin.value),D.getWorldQuaternion(r).invert().toArray(J.fxInverse.value)),J.fxGalaxy.value=A,J.fxPet.value=s.update(g,d,e.windField),J.fxCool.value=t.airflow.cool,J.fxPaper.value+=(+u-J.fxPaper.value)*(1-Math.exp(-g*9))}function U(){f=!0,C.abort(),P(!1),c?.(),s?.dispose(),v?.dispose(),i&&(e.sfxAPI?.setRest(!1),e.player.setRestMix(!1)),delete e.fxAPI}e.registerAddon("room-fx",{init:L,update:I,dispose:U})}var kr=`
varying vec2 st;
varying vec3 point;
void main(){
  st=uv;
  point=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`,jt=`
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
`,xr=jt+`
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
}`,zr=`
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
`,Ar=jt+`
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
}`,Mr=`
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
}`,Sr=`
varying vec3 glow;
varying float intensity;
void main(){
  vec2 q=gl_PointCoord-.5;
  float d=dot(q,q);
  vec3 fringe=mix(glow,vec3(1.,.526,.213),.36);
  vec3 emission=glow*(.878*exp2(-43.*d))+fringe*(.123*exp2(-12.*d));
  gl_FragColor=vec4(emission,intensity*(1.-smoothstep(.125,.25,d)));
}`;import{BufferAttribute as ka,BufferGeometry as xa,Float32BufferAttribute as Cr,InstancedBufferAttribute as qr,InterleavedBuffer as Rr,InterleavedBufferAttribute as Lr,TriangleFanDrawMode as Vt,TriangleStripDrawMode as za,TrianglesDrawMode as Aa,Vector3 as Ir}from"../vendor/three.module.min.js";function Er(e,a=!1){let r=e[0].index!==null,o=new Set(Object.keys(e[0].attributes)),t=new Set(Object.keys(e[0].morphAttributes)),s={},c={},n=e[0].morphTargetsRelative,i=new xa,b=0;for(let f=0;f<e.length;++f){let d=e[f],u=0;if(r!==(d.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let l in d.attributes){if(!o.has(l))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+'. All geometries must have compatible attributes; make sure "'+l+'" attribute exists among all geometries, or in none of them.'),null;s[l]===void 0&&(s[l]=[]),s[l].push(d.attributes[l]),u++}if(u!==o.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+". Make sure all geometries have the same number of attributes."),null;if(n!==d.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let l in d.morphAttributes){if(!t.has(l))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+".  .morphAttributes must be consistent throughout all geometries."),null;c[l]===void 0&&(c[l]=[]),c[l].push(d.morphAttributes[l])}if(a){let l;if(r)l=d.index.count;else if(d.attributes.position!==void 0)l=d.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+f+". The geometry must have either an index or a position attribute"),null;i.addGroup(b,l,f),b+=l}}if(r){let f=0,d=[];for(let u=0;u<e.length;++u){let l=e[u].index;for(let h=0;h<l.count;++h)d.push(l.getX(h)+f);f+=e[u].attributes.position.count}i.setIndex(d)}for(let f in s){let d=Ot(s[f]);if(!d)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+f+" attribute."),null;i.setAttribute(f,d)}for(let f in c){let d=c[f][0].length;if(d===0)break;i.morphAttributes=i.morphAttributes||{},i.morphAttributes[f]=[];for(let u=0;u<d;++u){let l=[];for(let A=0;A<c[f].length;++A)l.push(c[f][A][u]);let h=Ot(l);if(!h)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+f+" morphAttribute."),null;i.morphAttributes[f].push(h)}}return i}function Ot(e){let a,r,o,t=-1,s=0;for(let b=0;b<e.length;++b){let f=e[b];if(a===void 0&&(a=f.array.constructor),a!==f.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(r===void 0&&(r=f.itemSize),r!==f.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(o===void 0&&(o=f.normalized),o!==f.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(t===-1&&(t=f.gpuType),t!==f.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;s+=f.count*r}let c=new a(s),n=new ka(c,r,o),i=0;for(let b=0;b<e.length;++b){let f=e[b];if(f.isInterleavedBufferAttribute){let d=i/r;for(let u=0,l=f.count;u<l;u++)for(let h=0;h<r;h++){let A=f.getComponent(u,h);n.setComponent(u+d,h,A)}}else c.set(f.array,i);i+=f.count*r}return t!==void 0&&(n.gpuType=t),n}function Fr(e,a){if(a===Aa)return console.warn("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles."),e;if(a===Vt||a===za){let r=e.getIndex();if(r===null){let c=[],n=e.getAttribute("position");if(n!==void 0){for(let i=0;i<n.count;i++)c.push(i);e.setIndex(c),r=e.getIndex()}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible."),e}let o=r.count-2,t=[];if(a===Vt)for(let c=1;c<=o;c++)t.push(r.getX(0)),t.push(r.getX(c)),t.push(r.getX(c+1));else for(let c=0;c<o;c++)c%2===0?(t.push(r.getX(c)),t.push(r.getX(c+1)),t.push(r.getX(c+2))):(t.push(r.getX(c+2)),t.push(r.getX(c+1)),t.push(r.getX(c)));t.length/3!==o&&console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.");let s=e.clone();return s.setIndex(t),s.clearGroups(),s}else return console.error("THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:",a),e}export{Ma as a,Jt as b,Pe as c,Ta as d,aa as e,de as f,Er as g,Fr as h,kr as i,xr as j,zr as k,Ar as l,Mr as m,Sr as n,Ca as o,qa as p,ra as q,Ra as r,$ as s,Ia as t,be as u,he as v,ze as w,yt as x,Va as y,Oa as z,Na as A,Lt as B,ie as C,X as D,te as E,Q as F,lr as G,fr as H,da as I,pr as J,Ie as K,Rt as L,ur as M,va as N,gr as O};
