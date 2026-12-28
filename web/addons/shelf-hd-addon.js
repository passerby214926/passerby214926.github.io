import {fetchWithRetry} from '../network.js'
import {loadCatalog,printURL} from './case-catalog.js?v=8.7b4'

// Physical ink, never a camera-facing sprite. The room Z buffer still owns
// foreground occlusion, including shelf lips, glass and the ceramic pig.
const MAX_ACTIVE=24, MAX_TEXTURES=36, WORKERS=3
const keyOf=(source,id,face)=>source+'/'+id+'/'+face
const vertexShader=`
  precision highp sampler2DArray;
  uniform sampler2D image;
  uniform sampler2DArray lightMaps,extraLightMaps,detailLightMaps,depthMaps;
  uniform bool splitAtlas;
  uniform int insetCount;
  uniform float insetLayer[ROOM_INSETS],insetMix[ROOM_INSETS];
  uniform mat3 insetViews[ROOM_INSETS];
  uniform vec3 eye;
  uniform float night,lamp,crt,gal,opacity,farDepth;
  uniform vec2 trim,dimensions;
  varying vec2 st;
  varying vec3 field;
  varying float clearPatch;
  uniform float reach;
  uniform vec3 outward,across,up;
  vec3 passAt(sampler2DArray atlas,vec3 uv,float i){
    vec3 raw=textureLod(atlas,vec3(uv.xy,6.*uv.z+i),0.).rgb;
    return (exp2(raw*11.000704)-1.)/128.;
  }
  vec3 sampleAt(sampler2DArray atlas,vec3 uv){
    vec3 c=passAt(atlas,uv,0.);
    if(night<1.)c+=(1.-night)*passAt(atlas,uv,1.);
    if(night>0.)c+=night*passAt(atlas,uv,2.);
    if(lamp>.001)c+=lamp*passAt(atlas,uv,3.);
    if(crt>.001)c+=crt*passAt(atlas,uv,4.);
    if(gal>.001)c+=gal*passAt(atlas,uv,5.);
    return c;
  }
  vec3 faceUV(vec3 d){
    vec3 a=abs(d);
    vec3 p;
    if(a.z>=max(a.x,a.y))p=vec3((d.z<0.?d.x:-d.x)/a.z,-d.y/a.z,d.z<0.?0.:5.);
    else if(a.x>=a.y)p=vec3((d.x>0.?d.z:-d.z)/a.x,-d.y/a.x,d.x>0.?1.:2.);
    else p=vec3(d.x/a.y,(d.y>0.?-d.z:d.z)/a.y,d.y>0.?3.:4.);
    p.xy=.5+.5*p.xy;
    return p;
  }
  vec3 radiance(vec3 ray,out float metresPerTexel){
    // Use the exact active detail slots, feathering order and six linear
    // light coefficients. Slot indices can change on any turn of the eye.
    float left=1.;
    vec3 color=vec3(0.);
    metresPerTexel=0.;
    for(int i=0;i<ROOM_INSETS;i++){
      if(i>=insetCount)break;
      mat3 m=insetViews[i];
      vec3 h=m*ray;
      float edge=max(abs(h.x),abs(h.y));
      if(h.z<=edge)continue;
      float coverage=left*insetMix[i]*(1.-smoothstep(.73,1.,edge/h.z));
      if(coverage<=0.)continue;
      vec3 uv=vec3(.5+.5*h.xy/h.z,insetLayer[i]);
      color+=coverage*sampleAt(detailLightMaps,uv);
      float scale=length(vec3(m[0].x,m[1].x,m[2].x));
      metresPerTexel+=coverage*2.*h.z/(scale*float(textureSize(detailLightMaps,0).x));
      left-=coverage;
      if(left<.0008)break;
    }
    if(left>0.){
      vec3 uv=faceUV(ray);
      if(splitAtlas&&uv.z>=3.)color+=left*sampleAt(extraLightMaps,vec3(uv.xy,uv.z-3.));
      else color+=left*sampleAt(lightMaps,uv);
      vec3 a=abs(ray);
      metresPerTexel+=left*2.*max(a.x,max(a.y,a.z))/float(textureSize(lightMaps,0).x);
    }
    return color;
  }
  void main(){
    st=uv;
    field=vec3(0.);
    clearPatch=1.;
    if(opacity>.0001){
      // Bedside-print transfer on a sparse grid: divide matched patches
      // of the six incident passes by their source pigment. Doing this at
      // the same UV footprint removes the duplicate soft type around glyphs.
      vec3 lightEnergy=vec3(0.),pigment=vec3(0.);
      float seen=0.,total=0.;
      vec2 texels=vec2(textureSize(image,0))*trim/dimensions;
      vec2 border=.5*max(trim-1.,0.)/trim+min(vec2(.18),.003/dimensions);
      #ifdef LIGHTWEIGHT
        const int R=1;
      #else
        const int R=2;
      #endif
      for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){
        vec2 offset=vec2(i,j);
        vec2 q=clamp(uv+offset*(.006/float(R))/dimensions,border,1.-border);
        vec2 d=(q-uv)*dimensions;
        vec3 ray=position-eye+across*d.x+up*d.y;
        // Discard support on neighbouring boards or desk props. Feather
        // into the actual bake at depth steps instead of stamping ink over
        // the silhouette of the ceramic pig and the oblique book corners.
        vec2 z=textureLod(depthMaps,faceUV(ray),0.).rg;
        float front=dot(z,vec2(1.,256.))*farDepth/257.;
        float weight=exp2(-1.5*dot(offset,offset)/float(R*R));
        total+=weight;
        if(front+.009<length(ray))continue;
        seen+=weight;
        float pitch;
        vec3 lit=radiance(ray,pitch);
        float mip=log2(max(1.,1.94*pitch*sqrt(texels.x*texels.y)));
        vec3 ink=textureLod(image,.5+(q-.5)*trim,mip).rgb;
        lightEnergy+=weight*lit;
        pigment+=weight*(ink+.032);
      }
      field=lightEnergy/max(pigment,vec3(.0001));
      #ifdef NEW_JACKET
        // A different publisher layout cannot be divided by the ink of
        // the original thumbnail. Estimate incident light over the jacket,
        // preserving the real six-channel colour and shelf-lip falloff.
        vec3 avg=vec3(0.);
        for(int j=0;j<4;j++)for(int i=0;i<4;i++){
          vec2 centre=(vec2(i,j)+.5)/4.;
          vec2 dp=(centre-uv)*dimensions;
          float pitch;
          avg+=radiance(position-eye+across*dp.x+up*dp.y,pitch);
        }
        field=avg*(1./(16.*.43))*(.76+.24*smoothstep(0.,.12,1.-st.y));
      #endif
      clearPatch=seen/total;
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(position+reach*outward,1.);
  }
`
const fragmentShader=`
  uniform sampler2D image;
  uniform float opacity,glint,night;
  uniform vec2 trim;
  varying vec2 st;
  varying vec3 field;
  varying float clearPatch;
  void main(){
    vec2 margins=min(st,1.-st);
    vec2 edge=margins/max(fwidth(st),vec2(.00001));
    float px=min(edge.x,edge.y);
    float rim=exp(-.47*px);
    vec2 uv=.5+(st-.5)*trim;
    float mask=smoothstep(.0,1.2,px)*smoothstep(-.002,.003,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
    #ifdef NEW_JACKET
      mask=smoothstep(.0,1.2,px);
    #endif
    vec3 c=vec3(0.);
    float a=0.;
    if(opacity>.0001){
      c=field*(texture2D(image,uv).rgb+.032);
      #ifdef NEW_JACKET
        c=mix(c,field*vec3(.96,.95,.92),smoothstep(.0,.024,abs(uv.y-.5)-.5));
      #endif
      float peak=max(c.r,max(c.g,c.b)),hot=max(0.,peak-3.);
      c*=(min(peak,3.)+hot/(1.+.061*hot))/max(peak,1.e-6);
      a=opacity*mask*smoothstep(.37,.99,clearPatch);
    }
    float litEdge=glint*(.078+.42*rim)*smoothstep(0.,.9,px);
    float alpha=a+(1.-a)*litEdge;
    vec3 gold=mix(vec3(1.18,.69,.29),vec3(.69,.42,.17),night);
    gl_FragColor=vec4((c*a*(1.-litEdge)+gold*litEdge)/max(.0001,alpha),alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// TL/TR/BR/BL are already oriented as printed, including the three books
// lying on their boards. Preserve the protected gutters from pack_cases.py.
function inkScale(row,image){
  if(row.source!=='library')return [1,1]
  const unit=3.5/3.6,fold=.0028*unit
  const dx=row.width/(row.width+.0016*unit-1.47*fold)
  const dy=row.height/(row.height+.002*unit-1.75*fold)
  if(row.face==='spine')return [dx*100/104,dy*452/456]
  const ratio=image.width/image.height
  if(Math.abs(320/456-ratio)<=.046)return [dx*316/320,dy*452/456]
  const scale=Math.min(320/image.width,456/image.height)
  return [dx*316/(scale*image.width),dy*452/(scale*image.height)]
}

export function install(room){
  let ctx,T,disposed=false,api,catalog,requested=false,depthRef=null
  let clip,vec,eye,defaultMap,anisotropy
  let enabled=true,loaded=0,evicted=0,frame=0,away=0,hover='',signature='',lastPick=-1
  let restAt=0,yaw,pitch,fov,picked
  const entries=[],warm=new Map(),tasks=new Set(),failed=new Set(),focused=new Set()
  const coarse=matchMedia('(pointer:coarse)').matches
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')

  function surface(source,g,face,index){
    const points=(g.panels?.[face]||g.quad).map(p=>new T.Vector3(...p))
    const [a,b,c,d]=points,across=b.clone().sub(a),up=a.clone().sub(d)
    const center=a.clone().lerp(c,.5),outward=across.clone().cross(up).normalize()
    if(outward.dot(eye.clone().sub(center))<0)return
    const probes=[]
    for(const x of [.1,.5,.9])for(const y of [.08,.5,.92]){
      probes.push(d.clone().addScaledVector(across,x).addScaledVector(up,y).sub(eye))
    }
    const key=keyOf(source,g.id,face)
    const label=source==='books'?'book:'+index:'box:'+g.id
    const row={source,id:g.id,face,key,label,points,outward,width:across.length(),height:up.length(),
      probes,seen:true,opacity:0,glint:0,score:0,mesh:null,texture:null}
    entries.push(row)
  }

  // Only demand a texture if at least one point is not behind the permanent
  // woodwork or another volume. Dynamic props are occluded by real GL depth.
  function unblocked(p){
    const a=Math.abs(p.x),b=Math.abs(p.y),c=Math.abs(p.z)
    let x,y,f
    if(c>=a&&c>=b){x=(p.z<0?p.x:-p.x)/c;y=-p.y/c;f=p.z<0?0:5}
    else if(a>=b){x=(p.x>0?p.z:-p.z)/a;y=-p.y/a;f=p.x>0?1:2}
    else{x=p.x/b;y=(p.y>0?-p.z:p.z)/b;f=p.y>0?3:4}
    const {width:n,data}=depthRef.image
    const pixel=q=>Math.max(0,Math.min(n-1,Math.floor((q*.5+.5)*n)))
    const j=2*((f*n+pixel(y))*n+pixel(x))
    return p.length()<(data[j]+256*data[j+1])*ctx.meta.depthFar/65535+.010
  }
  function mesh(row){
    if(row.mesh)return row.mesh
    const [a,b,,d]=row.points,l=ctx.lightUniforms
    const across=b.clone().sub(a).normalize(),up=a.clone().sub(d).normalize()
    const interval=coarse?.018:.011
    const g=new T.PlaneGeometry(1,1,Math.ceil(row.width/interval),Math.ceil(row.height/interval))
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      vec.copy(d).addScaledVector(across,row.width*uv.getX(i)).addScaledVector(up,row.height*uv.getY(i))
      position.setXYZ(i,vec.x,vec.y,vec.z)
    }
    const uniforms={across:{value:across},up:{value:up},image:{value:defaultMap},reach:{value:0},outward:{value:row.outward},
      dimensions:{value:new T.Vector2(row.width,row.height)},trim:{value:new T.Vector2(1,1)},
      opacity:{value:0},glint:{value:0}}
    for(const k of ['eye','lightMaps','extraLightMaps','detailLightMaps','splitAtlas','depthMaps','farDepth','night','lamp','gal','crt',
      'insetCount','insetViews','insetLayer','insetMix'])uniforms[k]=l[k]
    const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      defines:{ROOM_INSETS:l.insetViews.value.length,...(coarse?{LIGHTWEIGHT:1}:{}),
        ...(row.source==='library'&&row.face==='front'&&catalog?.games.get(row.id)?.box?.frontNote?{NEW_JACKET:1}:{})},
      depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-.25,polygonOffsetUnits:-1})
    const m=row.mesh=new T.Mesh(g,mat)
    m.name='Print · '+row.key;m.renderOrder=0;m.visible=false;m.raycast=()=>{}
    m.matrixAutoUpdate=false
    ctx.scene.add(m)
    return m
  }
  function free(row){
    if(!row.texture)return
    if(row.mesh){
      row.mesh.material.uniforms.image.value=defaultMap
      row.mesh.visible=false
    }
    row.opacity=0
    row.texture.dispose()
    row.texture.image.close?.()
    row.texture=null
    warm.delete(row.key);evicted++
  }
  // Keep a loaned texture resident while its hand-held counterpart decodes.
  function isTaken(row){return picked&&picked.id===row.id&&picked.source===row.source}
  function reserve(){
    if(warm.size<MAX_TEXTURES)return true
    for(const row of warm.values())if(!focused.has(row)&&!isTaken(row)){
      free(row)
      return true
    }
    return false
  }

  async function load(row){
    tasks.add(row)
    let bitmap
    try{
      const ff=(row.source==='books'?catalog.books:catalog.games).get(row.id)
      const relative=ff?.box?.[row.face]||(row.face==='front'?ff?.file:null)
      if(!relative)throw Error('馆藏缺少图面 '+row.key)
      bitmap=await fetchWithRetry(printURL(relative),{cache:'force-cache',priority:'low'},async res=>
        createImageBitmap(await res.blob(),{imageOrientation:'flipY',premultiplyAlpha:'none'}))
      if(disposed||!focused.has(row)||!reserve()){bitmap.close();return}
      const t=new T.Texture(bitmap)
      t.flipY=false;t.colorSpace=T.SRGBColorSpace
      t.anisotropy=anisotropy;t.needsUpdate=true
      const mat=mesh(row).material
      // A hover can create the mesh before loadCatalog() has resolved.
      if(row.source==='library'&&row.face==='front'&&ff.box?.frontNote&&!mat.defines.NEW_JACKET){
        mat.defines.NEW_JACKET=1
        mat.needsUpdate=true
      }
      const u=mat.uniforms
      u.image.value=t;u.trim.value.set(...inkScale(row,bitmap))
      row.texture=t;warm.set(row.key,row);loaded++
      ctx.wake()
    }catch(e){
      failed.add(row.key)
      setTimeout(()=>{failed.delete(row.key);if(!disposed)pump()},15000)
      bitmap?.close()
      if(!disposed)ctx.notify('保留原始印刷 · '+row.id)
    }finally{
      tasks.delete(row)
      if(!disposed)pump()
    }
  }
  function pump(){
    if(!catalog||disposed||frame<restAt)return
    for(const row of focused){
      if(tasks.size>=WORKERS)break
      if(!row.texture&&!tasks.has(row)&&!failed.has(row.key))load(row)
    }
  }
  function projection(row){
    let minX=1,maxX=-1,minY=1,maxY=-1
    for(const p of row.points){
      vec.copy(p).applyMatrix4(clip)
      if(vec.z< -1||vec.z>1)return 0
      minX=Math.min(vec.x,minX);maxX=Math.max(vec.x,maxX)
      minY=Math.min(vec.y,minY);maxY=Math.max(vec.y,maxY)
    }
    minX=Math.max(-1,minX);maxX=Math.min(1,maxX)
    minY=Math.max(-1,minY);maxY=Math.min(1,maxY)
    if(maxX<=minX||maxY<=minY)return 0
    const r=(minX+maxX)**2+(minY+maxY)**2
    return Math.min(1,(maxX-minX)*(maxY-minY)*160)/(1+r*.62)
  }

  function rank(){
    clip.multiplyMatrices(ctx.camera.projectionMatrix,ctx.camera.matrixWorldInverse)
    const depth=ctx.lightUniforms.depthMaps.value
    if(depthRef!==depth){
      depthRef=depth
      for(const row of entries)row.seen=row.probes.some(unblocked)
    }
    const candidates=[]
    for(const row of entries){
      if(!row.seen||row.source==='console'||isTaken(row))continue
      const area=projection(row)
      if(area<=0)continue
      row.score=area+(focused.has(row)?.05:0)+(row.label===hover?2:0)
      candidates.push(row)
    }
    candidates.sort((a,b)=>b.score-a.score)
    focused.clear()
    for(const row of candidates.slice(0,MAX_ACTIVE)){
      focused.add(row)
      if(warm.delete(row.key))warm.set(row.key,row)
    }
    if(focused.size&&!requested){
      requested=true
      loadCatalog().then(data=>{if(!disposed){catalog=data;pump()}}).catch(()=>{
        if(!disposed){ctx.notify('收藏图面暂不可用');setTimeout(()=>{requested=false;signature=''},15000)}
      })
    }
    pump()
  }
  function init(context){
    ctx=context;T=ctx.THREE
    eye=ctx.lightUniforms.eye.value
    clip=new T.Matrix4();vec=new T.Vector3()
    defaultMap=new T.Texture()
    anisotropy=Math.min(16,ctx.renderer.capabilities.getMaxAnisotropy())
    ctx.meta.library.forEach((g,i)=>surface('library',g,g.front?'front':'spine',i))
    ctx.meta.consoleCases.forEach((g,i)=>surface('console',g,'spine',i))
    ctx.meta.artbooks.volumes.forEach((g,i)=>Object.keys(g.panels).forEach(f=>surface('books',g,f,i)))
    room.shelfHD=api={
      texture:(source,id,face)=>warm.get(keyOf(source,id,face))?.texture??null,
      setEnabled(value){enabled=!!value;signature='';ctx.wake()},
      get status(){
        const shown=[...warm.values()].filter(row=>row.opacity>.005&&row.mesh?.visible)
        return {enabled,visible:shown.length,cache:warm.size,hover,loaded,evicted,anisotropy,failed:[...failed],
          pending:[...focused].filter(r=>!r.texture&&!failed.has(r.key)).length,
          ids:shown.map(r=>r.id),keys:shown.map(r=>r.key)}
      }
    }
  }
  function update(dt,state){
    frame+=dt
    // A fast sweep can cross several rows in one animation. Keep resident
    // faces live but hold new requests until the current framing settles.
    if(fov!=null&&Math.max(Math.abs(yaw-state.yaw),Math.abs(pitch-state.pitch),Math.abs(fov-state.fov)*.017)>dt*.14)restAt=frame+.09
    yaw=state.yaw;pitch=state.pitch;fov=state.fov
    picked=room.casesAPI?.current
    const allowed=enabled&&state.fov<50
    const signatureNow=allowed?[state.yaw,state.pitch,state.fov,...ctx.camera.position.toArray()]
      .map(v=>Math.round(v*10000)).join(':')+'|'+state.hover+'|'+(picked?.source||'')+(picked?.id||'')+'|'+ctx.lightUniforms.depthMaps.value.image.width:''
    hover=state.hover||''
    if(allowed){
      if(signature!==signatureNow||frame-lastPick>.2){signature=signatureNow;rank();lastPick=frame}
      else if(focused.size)pump()
    }else{
      signature='';focused.clear()
    }
    for(const row of entries){
      const held=isTaken(row)
      const show=enabled&&row.label===hover&&!held
      const target=focused.has(row)&&row.texture&&!held
      if(!target&&!show&&!row.opacity&&!row.glint)continue
      row.opacity=held?0:row.opacity+((target?1:0)-row.opacity)*(reduced.matches?1:1-Math.exp(-dt*19))
      row.glint=held?0:row.glint+((show?1:0)-row.glint)*(reduced.matches?1:1-Math.exp(-dt*25))
      const m=mesh(row)
      if(row.opacity<.005&&!target)row.opacity=0
      if(row.glint<.005&&!show)row.glint=0
      m.visible=!!(row.opacity||row.glint)
      if(!m.visible)continue
      const u=m.material.uniforms
      u.glint.value=row.glint;u.opacity.value=row.opacity
      u.reach.value=reduced.matches?0:row.glint*.0018
    }
    away=focused.size?0:away+dt
    if(away>.55)for(const r of warm.values())if(!isTaken(r))free(r)
  }
  function dispose(){
    disposed=true
    for(const row of warm.values())free(row)
    for(const row of entries)if(row.mesh){
      row.mesh.removeFromParent();row.mesh.geometry.dispose();row.mesh.material.dispose()
    }
    defaultMap?.dispose()
    if(room.shelfHD===api)delete room.shelfHD
  }
  room.registerAddon('shelf-hd',{init,update,dispose})
}

