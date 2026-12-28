import {joinery} from './addons/joinery.js?v=8.7b18'
import {createMechanismLight} from './mechanism-light.js?v=8.7b19'
import * as T from './vendor/three.module.min.js'
import {dryPane} from './addons/window-atmosphere.js?v=8.7b16'
import {prepareStorage} from './addons/poster-stock.js?v=8.7b15'

// Coefficients are RGB incident radiance in scene-linear space. The shader
// follows the same six uniforms as the panorama, before the renderer's AgX.
const slots=['base','sunset','night','lamp','crt','gal']
const fallback=[[.014,.018,.033],[.85,.43,.195],[.056,.115,.285],[.38,.183,.042],[.052,.105,.132],[.175,.117,.065]]
import {shadowChunk} from './device-shadow.js?v=7.4b-detail'
export function makeLighting(lights,meta){
  const seen=new WeakSet()
  const machinery=createMechanismLight(lights,meta)
  function applyRoomLighting(root,coeffs={},slide=null){
    if(['turntable','musicbox','fan'].includes(root.userData.groupId))return machinery(root,coeffs)
    const field=new Float32Array(slots.flatMap((k,i)=>coeffs[k]??fallback[i]))
    const group=root.userData.groupId
    if(group==='posters')prepareStorage(T,root)
    const isDrawer=!!coeffs.finish
    const origin=slide?.position.clone()||new T.Vector3()
    const item=!!slide&&!root.parent
    const surface=isDrawer&&!item
    if(group==='door')return joinery(T,root,lights,null,null,field)
    if(surface){
      const info=meta.drawers.find(row=>row.id===slide.userData.drawerId)
      if(info)return joinery(T,root,lights,info,slide)
    }
    const uniforms={roomField:{value:field},roomTime:lights.night,roomLamp:lights.lamp,roomCrt:lights.crt,roomGal:lights.gal}
    const convert=(source,object)=>{
      if(!source||seen.has(source)||!source.isMeshStandardMaterial)return source
      const profile=source.userData.surface
      const glass=profile==='glass',vinyl=profile==='vinyl'
      const m=source
      if(profile==='ostLid'||profile==='ostRim'){m.transparent=true;m.depthWrite=false;m.side=T.FrontSide}
      if(profile==='windowGlass'){m.transparent=true;m.depthWrite=false;m.side=T.FrontSide}
      seen.add(m)
      const tag=[group||'extra',profile,isDrawer,surface,item].join('/')
      m.customProgramCacheKey=()=>tag
      m.onBeforeCompile=s=>{
        Object.assign(s.uniforms,uniforms)
        if(group==='recordLibrary') {
          Object.assign(s.uniforms,machinery.table.uniforms)
          s.fragmentShader=shadowChunk+s.fragmentShader
        }
        s.uniforms.homePoint={value:origin}
        s.uniforms.drawerPosition={value:slide?.position||origin}
        s.vertexShader='varying vec3 localInk;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n localInk=position;')
        if(group==='posters'&&profile!=='press'){
          s.vertexShader='attribute vec2 stockUV; varying vec2 sheet;\n'+s.vertexShader.replace('localInk=position;','localInk=position;sheet=stockUV;')
          s.fragmentShader='varying vec2 sheet;\n'+s.fragmentShader
          if(profile==='kraft')s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
            #include <normal_fragment_maps>
            // A compressed paper overlap catches a very narrow rim of light.
            // Derivatives are taken before fract so the back join stays clean.
            float wind=sheet.x/.158-sheet.y+.11;
            float bandWidth=fwidth(wind);
            float relief=fract(wind+.5)-.5;
            vec3 seam=dFdx(vViewPosition)*dFdy(wind)-dFdy(vViewPosition)*dFdx(wind);
            vec3 slope=cross(normal,seam*inversesqrt(max(dot(seam,seam),1.e-24)));
            float roll=relief*294.;
            normal=normalize(normal+.45*roll*exp(-roll*roll)*(1.-smoothstep(.009,.03,bandWidth))*slope);
            float pulpTone=diffuseColor.r/max(.016,diffuse.r);
            roughnessFactor=clamp(.89-.32*(pulpTone-.65),.78,.88);
          `)
        }
        s.fragmentShader=`
          uniform vec3 roomField[6],homePoint,drawerPosition;
          uniform float roomTime,roomLamp,roomCrt,roomGal;
          varying vec3 localInk;
        `+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 N=inverseTransformDirection(normal,viewMatrix);
          vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
          vec3 R=reflect(-V,N);
          float nv=clamp(dot(N,V),0.,1.);
          float fres=pow(1.-nv,4.);
          vec3 sunlight=mix(roomField[1],roomField[2],roomTime);
          vec3 ambient=roomField[0]+sunlight+roomField[3]*roomLamp+roomField[4]*roomCrt+roomField[5]*roomGal;
          vec3 albedo=diffuseColor.rgb;
          float bounce=.70+.3*max(dot(N,V),0.)+.28*max(0.,N.y);
          vec3 hue=mix(vec3(1.,.676,.403),vec3(.325,.535,1.),roomTime);
          float gloss=pow(max(0.,dot(R,normalize(vec3(-.22,.51,-1.)))),mix(64.,6.,roughnessFactor));
          float filament=pow(max(0.,dot(R,normalize(vec3(-1.,.8,.24)))),mix(61.,8.,roughnessFactor));
          vec3 shine=(gloss*hue+.63*filament*roomLamp*vec3(1.,.6,.28));
          vec3 metalTint=mix(vec3(1.),albedo,metalnessFactor);
          ${isDrawer?`
            float extent=clamp(length(drawerPosition-homePoint)*3.,0.,1.);
            vec3 direct=mix(vec3(.36,.19,.092),vec3(.052,.108,.25),roomTime)+roomLamp*vec3(.157,.095,.041)+roomCrt*vec3(.021,.055,.07);
            ambient=min(ambient,vec3(.69,.396,.279));
            ambient*=mix(vec3(.89,.91,.96),vec3(1.03,.98,.94),smoothstep(-.1,.12,localInk.x));
            ambient+=direct*(.26+.94*extent)*(.32+max(N.y,0.));
            ambient+=vec3(.008,.007,.008);
            bounce*=.93-.032*abs(sin(localInk.y*69.));
            ambient+=direct*.45;
          `:''}
          outgoingLight=albedo*ambient*bounce+metalTint*shine*(.09+.93*metalnessFactor)+metalTint*fres*(.009+.091*metalnessFactor)*hue;
          ${profile==='pencil'?`
            // Long grain follows the cedar core up each of the six lacquered flats.
            float az=atan(localInk.x,localInk.z+.0000001);
            float pore=sin(az*52.+1.7*sin(az*4.+localInk.y*315.)+localInk.y*49.);
            float rimAO=.60+.40*smoothstep(.11,.18,localInk.y);
            float keySide=max(0.,dot(N,normalize(vec3(.86,.29,.43))));
            float windowSide=max(0.,dot(N,normalize(vec3(-.4,.5,-.88))));
            float heel=pow(max(0.,dot(R,normalize(vec3(.74,.16,.56)))),16.);
            outgoingLight*=rimAO*(.58+.46*keySide+.22*windowSide+.024*pore);
            outgoingLight+=hue*(.026*heel+.008*fres)*rimAO;
          `:''}
          if(metalnessFactor>.36){
            // A broad cool window, two narrow rails and a warm card in the metal.
            float curve=dot(R,vec3(.347,.84,-.184));
            float strip=pow(max(0.,1.-abs(curve-.48)*6.),1.5)+.34*pow(max(0.,1.-abs(curve-.79)*24.),1.3);
            float lo=.026+.16*pow(.5+.5*cos(11.*curve+R.z*4.),3.);
            float spec=.5*pow(max(0.,dot(R,normalize(vec3(-.75,.4,-.42)))),29.);
            float bright=.48+.45*roomLamp+.5*(1.-roomTime)+.4*roomGal;
            vec3 env=mix(vec3(.97,.86,.69),vec3(.44,.62,1.),roomTime);
            vec3 metal=metalTint*(ambient*(.105+.18*max(N.y,.0))+bright*(lo*env+strip*env+shine*.81+spec*vec3(1.,.76,.51)));
            outgoingLight=mix(outgoingLight,metal,clamp(1.4*metalnessFactor,0.,1.));
          }
          ${group==='window'&&profile==='windowGlass'?dryPane:''}
          ${group==='window'&&profile==='wood'?`
            float edge=max(.0,dot(N,normalize(vec3(-.35,.16,-.94))));
            float ao=texture2D(aoMap,vAoMapUv).r;
            float rim=pow(1.-nv,2.)*.029;
            outgoingLight*=.86*mix(.23,1.,ao);
            outgoingLight+=edge*ao*albedo*mix(vec3(.97,.61,.31),vec3(.095,.238,.71),roomTime);
            outgoingLight+=ao*hue*(rim+.023*shine)*(.92-roughnessFactor);
          `:''}
          ${group==='window'&&profile==='solid'?`
            float brushed=sin(8250.*localInk.x+3.*sin(827.*localInk.y));
            outgoingLight*=.864+.078*brushed;
            outgoingLight+=albedo*vec3(.166,.092,.048)*fres;
          `:''}
          ${group==='recordLibrary'?`
            // The print has its own colour. Fit it to the six room light
            // groups and attenuate only inside the shaded crate below the deck.
            vec3 hit=cameraPosition-V*length(vViewPosition);
            float exposure=mix(.29,1.,smoothstep(.172,.478,hit.y));
            float lipShadow=1.-smoothstep(.25,.358,hit.y);
            exposure*=1.-.26*lipShadow;
            float inHand=1.-smoothstep(.46,.81,length(vViewPosition));
            vec3 tint=mix((ambient+vec3(.009,.009,.014))*exposure,vec3(1.16,1.128,1.09),inHand);
            float shade=mechanismVisibility(hit,N,68.);
            tint*=mix(1.,shade,.76*(1.-inHand));
            float soft=clamp(.83+.17*nv+.095*N.y,.7,1.15);
            outgoingLight=albedo*tint*soft+.035*shine+.018*fres*tint;
            ${vinyl?`
              // Intersection of the local groove and the projected surface.
              // This tangent is in WORLD space: the print rotates, while the
              // two reflected fans stay anchored to the window and lamp.
              float radius=length(localInk.xy);
              vec3 tangent=dFdx(hit)*dFdy(radius)-dFdy(hit)*dFdx(radius);
              tangent*=inversesqrt(max(dot(tangent,tangent),1e-24));
              vec3 windowH=normalize(V+normalize(vec3(-.64,.82,-.78)));
              vec3 lampH=normalize(V+normalize(vec3(.33,.72,.49)));
              float wx=dot(tangent,windowH),lx=dot(tangent,lampH);
              float shape=mix(150.,57.,roughnessFactor);
              float lobes=.71*exp(-shape*wx*wx)+.43*exp(-7.*shape*wx*wx);
              float bounceLobe=.62*exp(-116.*lx*lx);
              // The normal map resolves the fine tracks. Wider bands form
              // anti-aliased lead-in and separation grooves at a distance.
              float px=fwidth(radius);
              float cuts=abs(fract(radius*74.+.23)-.5);
              float band=1.-smoothstep(.005,.014+px*58.,cuts);
              float ridge=1.+(.115*cos(radius*8031.)-.26*band)*(1.-smoothstep(.00017,.0012,px));
              vec3 glossTint=mix(vec3(1.,.884,.73),vec3(.44,.65,1.),roomTime);
              float lightLevel=mix(.49+.3*roomGal+.28*roomLamp+.29*(1.-roomTime),1.,inHand);
              outgoingLight+=ridge*lightLevel*(glossTint*(.005+.176*lobes)
                +vec3(1.,.64,.285)*bounceLobe*(.025+.149*roomLamp+.116*roomGal));
            `:profile==='sleeve'?`
              float sheen=pow(max(0.,1.-nv),3.);
              outgoingLight+=tint*(.005+.039*sheen)*clamp(1.3-roughnessFactor,.26,.82);
            `:profile==='antistatic'?`
              outgoingLight+=tint*(.019+.18*fres)+shine*.146;
            `:profile==='sleeveInner'?`
              outgoingLight*=.54;
            `:''}
          `:''}
          ${group==='ost'?`
            float grip=1.-smoothstep(.49,.88,length(vViewPosition));
            vec3 inkLight=mix(ambient*(.65+.29*nv+.12*N.y),vec3(1.18,1.14,1.12),grip);
            ${profile==='paper'?`
              outgoingLight=albedo*inkLight+.008*shine;
            `:profile==='ostLid'||profile==='ostRim'?`
              float edge=${profile==='ostRim'?'1.':'0.'};
              diffuseColor.a=.037+edge*.138+(.38+.16*edge)*fres;
              outgoingLight=(.26+fres)*inkLight+shine+.29*edge*inkLight;
            `:`
              outgoingLight+=.28*grip*albedo;
            `}
          `:''}
          ${profile==='diffraction'?`
            float h=atan(localInk.x,localInk.z)+dot(R,vec3(.2,.63,.29));
            vec3 fringe=.5+.5*cos(4.*h+vec3(0.,2.09,4.18)+320.*length(localInk.xz));
            outgoingLight+=.52*fringe*pow(abs(cos(h*2.)),3.)+.11;
          `:''}
          ${group==='optical'?`
            float palm=1.-smoothstep(.45,.70,length(vViewPosition));
            outgoingLight+=albedo*vec3(.24,.38,.48)*palm;
          `:''}
          #ifdef USE_AOMAP
          float occlusion=texture2D(aoMap,vAoMapUv).r;
          outgoingLight*=mix(1.,occlusion,.68);
          #endif
          ${group==='posters'?`
            vec3 w=cameraPosition-V*length(vViewPosition);
            float archive=1.-smoothstep(-1.399,-1.02,w.x);
            float shade=1.-.58*smoothstep(2.24,2.425,w.y)-.48*(1.-smoothstep(2.069,2.16,w.y));
            float bay=1.-smoothstep(-1.558,-1.402,w.x);
            vec3 ink=albedo;
            float ao=1.,emboss=0.;
            ${profile==='kraft'?`
              // Winding pitch is the 162 mm helix of the original rolled stock.
              float pitch=sheet.x/.158-sheet.y+.11;
              float radius=abs(fract(pitch+.5)-.5);
              float aa=max(.0005,fwidth(pitch)*.56);
              float groove=1.-smoothstep(.0021-aa,.0021+aa,radius);
              float ridge=1.-smoothstep(.002-aa,.002+aa,abs(fract(pitch+.495)-.5));
              emboss=(.163*ridge-.418*groove)*(1.-smoothstep(.01,.064,aa));
              float t=sheet.x/.9722222;
              float band=min(abs(t-.164),abs(t-.648));
              float trim=min(abs(t-.391),abs(t-.412));
              ao-=.26*exp(-max(0.,band-.002)*442.)+.30*exp(-max(0.,trim-.001)*642.);
              ao-=.36*exp(-max(0.,min(t-.024,.789-t))*247.);
              ao-=.18*exp(-max(0.,min(abs(t-.0975),abs(t-.7225))-.0125)*394.);
              ao-=archive*.23*exp(-85.*min(abs(t-.679),abs(t-.066)))*(1.-smoothstep(-.88,-.05,N.y));
            `:profile==='linen'?`
              vec2 uv=vMapUv*vec2(122.,156.);
              vec2 warp=cos(uv*6.283)*(1.-smoothstep(vec2(.12),vec2(.53),fwidth(uv)));
              emboss=.055*(warp.x+warp.y)+.031*warp.x*warp.y;
              if(sheet.y>=0.&&sheet.y<=1.&&sheet.x>.0&&length(localInk.xy)<.097){
                // Crimp marks on the rim, concentrated near the rubbed ends.
                float pinch=abs(fract(sheet.y*47.+.11*sin(sheet.y*69.)+.5)-.5);
                float foot=min(sheet.x,.78944-sheet.x);
                emboss-=.16*(1.-smoothstep(.0,.094,pinch))*(1.-smoothstep(.008,.019,foot));
              }
            `:''}
            vec3 key=normalize(vec3(.56,-.04,-.82));
            float lit=.41+.49*max(0.,dot(N,key))+.15*max(0.,N.y)+.12*nv;
            float atten=mix(1.,shade*(1.-.56*bay),archive);
            vec3 light=mix(ambient,vec3(1.08,.89,.69)+ambient*.73,(1.-archive)*.43);
            ${profile==='foil'?`
              float brush=sin(13830.*sheet.x+1.8*sin(112.*sheet.y))*(1.-smoothstep(.00012,.00048,fwidth(sheet.x)));
              float patina=.85+.1*sin(176.*sheet.x+5.*sheet.y)+.07*brush;
              outgoingLight=(.51*outgoingLight+.48*ink*lit*light)*atten*patina;
            `:`
              outgoingLight=ink*light*lit*clamp(ao,.36,1.)*(1.+emboss)*atten;
              outgoingLight+=hue*(.006*shine+.015*fres)*atten;
            `}
            outgoingLight+=min(reflectedLight.indirectSpecular,vec3(1.1))*(.038+.39*metalnessFactor)*atten;
          `:'outgoingLight+=min(reflectedLight.indirectSpecular,vec3(1.64))*(.28+.48*metalnessFactor);'}
          outgoingLight+=totalEmissiveRadiance;
          ${glass?`
            diffuseColor.a=.036+.57*fres;
            outgoingLight=(.22+fres)*mix(vec3(1.67,1.15,.83),vec3(.29,.64,1.09),roomTime)+shine*.5;
          `:''}
          ${group==='amp'?'outgoingLight=vec3(.013,.008,.006);':''}
          #include <opaque_fragment>
        `)
      }
      m.needsUpdate=true
      return m
    }
    root.traverse(node=>{
      if(!node.isMesh||node.material?.colorWrite===false)return
      node.material=Array.isArray(node.material)?node.material.map(m=>convert(m,node)):convert(node.material,node)
      node.renderOrder=node.material?.userData?.surface==='windowGlass'?-6:0
    })
    return root
  }
  applyRoomLighting.update=machinery.update
  applyRoomLighting.dispose=machinery.dispose
  return applyRoomLighting
}
