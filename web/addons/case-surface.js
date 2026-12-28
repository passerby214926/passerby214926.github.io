import {loadPrint} from '../network.js'
import {printURL} from './case-catalog.js?v=8.7b4'
// The exported rectangles are TL, TR, BR, BL in the printed image's UV
// space, including cartons on their side in the cabinet and horizontal books.
function basis(T,quad){
  const [a,b,c,d]=quad.map(p=>new T.Vector3(...p))
  const x=b.clone().sub(a).normalize(),y=a.clone().sub(d).normalize()
  const z=x.clone().cross(y).normalize()
  y.crossVectors(z,x)
  return {x,y,z,center:a.clone().lerp(c,.5),w:a.distanceTo(b),h:a.distanceTo(d)}
}

export function measure(T,entry){
  const {row,box}=entry,rect=basis(T,entry.quad)
  const {x,y,z,center}=rect
  let w,h,d,wide=false,axisX,axisY,axisZ,mid
  if(row.panels){
    const front=basis(T,row.panels.front),back=basis(T,row.panels.back)
    // Use the actual jacket coordinates rather than a desk yaw approximation.
    wide=front.w>front.h
    w=front.w;h=front.h;d=front.center.distanceTo(back.center)
    mid=front.center.lerp(back.center,.5)
    // The rounded book spine projects several mm beyond the printed face.
    // Expand only towards that edge so its centre starts exactly on the UV.
    const lip=center.clone().sub(mid).dot(z)-.5*(wide?h:w)
    mid.addScaledVector(z,.5*lip)
    if(wide)h+=lip
    else w+=lip
    axisX=front.x;axisY=front.y;axisZ=front.z
  }else{
    wide=box.ratio>1.18&&!box.lid
    const r=wide?1/box.ratio:box.ratio
    // A face-out bay can be wider than the printed carton. Fit a rigid
    // object inside the bay; the separate hole still covers the entire slot.
    h=row.front?Math.min(rect.h,rect.w/r):rect.h
    w=h*r
    d=row.front?h*box.thickness:rect.w
    const across=row.front?x:z.clone().negate()
    axisZ=row.front?z:x
    axisX=wide?y:across
    axisY=wide?across.clone().negate():y
    mid=center.clone().addScaledVector(z,-.5*(row.front?d:w))
    if(wide)[w,h]=[h,w]
  }
  // Physical artbooks likewise have fixed dimensions.
  const home=new T.Matrix4().makeBasis(axisX,axisY,axisZ).setPosition(mid)
  const run=row.front?d:wide?h:w
  const exit=z.clone().multiplyScalar(run+.022)
  // The two portrait volumes laid flat are bound on the opposite edge
  // relative to their printed front. Read the actual normal, not a row index.
  const spineRight=!!row.panels&&!wide&&axisX.dot(z)>.5
  return {w,h,d,ratio:w/h,wide,spineRight,spineBelow:!!row.panels&&wide,home,exit}
}

// A separate UV island per physical side, with rounded lip normals and
// denser rings at the edge. All six faces are raycastable at any angle.
function jacketGeometry(T,shape){
  const {w,h,d,wide}=shape,radius=Math.min(.00128,d*.041)
  const geo=new T.BoxGeometry(w,h,d,8,8,8)
  const {position:p,normal,uv}=geo.attributes
  const half=[w/2,h/2,d/2]
  const pt=new T.Vector3(),closest=pt.clone(),n=pt.clone()
  const levels=[0,.45,.755,1]
  for(let i=0;i<p.count;i++){
    pt.fromBufferAttribute(p,i)
    for(let j=0;j<3;j++){
      const v=pt.getComponent(j),h=half[j],index=Math.round(4*Math.abs(v)/h)
      const a=index?Math.sign(v)*(h-levels[4-index]*radius):0
      pt.setComponent(j,a)
      closest.setComponent(j,Math.max(radius-h,Math.min(h-radius,a)))
    }
    n.subVectors(pt,closest).normalize()
    pt.copy(closest).addScaledVector(n,radius)
    p.setXYZ(i,pt.x,pt.y,pt.z)
    const group=Math.floor(i/81)
    const a=pt.x/w,b=pt.y/h,c=pt.z/d
    let u=group===0?-c:group===1?c:group===5?-a:a
    let v=group===2?-c:group===3?c:b
    if(wide&&(group===2||group===3))[u,v]=shape.spineBelow?[v,-u]:[-v,u]
    if(shape.spineRight&&group===0)[u,v]=[-u,-v]
    uv.setXY(i,.5+u,.5+v)
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  return geo
}

const vertexShader=`
  varying vec2 st;
  varying vec3 N,V;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    st=uv;N=normalMatrix*normal;V=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`
const fragmentShader=`
  varying vec2 st;
  varying vec3 N,V;
  uniform sampler2D ink;
  uniform vec3 stock;
  uniform vec2 span;
  uniform float progress,night,lamp,gal,crt,awaiting,phase;
  uniform float hasInk,folded,leaf,fore,glossy,jewel,cover,head,framing,frontFit;
  float edge(float x,float w){
    float fw=max(.00003,.70*fwidth(x));
    return 1.-smoothstep(max(.0,w-fw),w+fw,abs(x));
  }
  void main(){
    vec3 n=normalize(N),v=normalize(V);
    vec3 r=reflect(-v,n);
    vec2 d=min(st,1.-st)*span;
    float mm=min(d.x,d.y);
    // Unprinted carton flaps: a thin scoring line, paper grain and a
    // restrained spine-colour strip. Do not invent labels or editions.
    vec2 t=st;
    if(folded>.5)t=span.x<span.y?st:vec2(st.y,st.x);
    t.x=(t.x-.5)*framing+.5;
    t.y=(t.y-.5)*frontFit+.5;
    vec3 pigment=texture2D(ink,t).rgb;
    // Preserve the printed aspect of a wide title band or a square
    // promotional sheet on the original carton. Never stretch the artwork.
    if(frontFit>1.){
      float margin=max(0.,abs(t.y-.5)-.5);
      pigment=mix(pigment,frontFit>2.?mix(pigment,stock,.48):vec3(.96,.95,.92),smoothstep(.0,.024,margin));
    }
    // Legacy portrait proofs on landscape boxes have unprinted margins.
    // Never repeat a clamped row of the photo across the whole margin.
    if(framing>1.&&abs(t.x-.5)>.5)pigment=stock*.87+vec3(.045,.04,.035);
    vec3 base=mix(stock,pigment,hasInk);
    if(awaiting>.5&&hasInk<.5){
      float fibre=fract(52.982*fract(dot(st*920.,vec2(.06711,.005838))))-.5;
      float rim=edge(mm-.004,.00036)+edge(mm-.0054,.00016);
      float shine=1.-smoothstep(0.,.22,abs(st.x+.34*st.y+1.-mod(phase,2.6)));
      base=mix(stock,pigment,step(.1,hasInk))*(.83+.096*fibre+.05*cos(33.*st.y-9.*st.x))
           +vec3(1.,.78,.47)*(.03+.115*rim+.083*shine);
    }
    if(folded>.5){
      vec3 paper=stock*.87+vec3(.083,.071,.058);
      float band=smoothstep(.0014,.0039,d.x)*smoothstep(.001,.0035,d.y);
      base=mix(paper,pigment,.62*hasInk*band);
      float score=edge(d.x-.0035,.00031)+edge(d.y-.002,.00028);
      vec2 flap=span.x<span.y?d.yx:d;
      float tab=edge(flap.x-.004-flap.y,.00033);
      float join=edge(flap.y-min(span.x,span.y)*.499,.00024);
      base*=1.-min(.49,.30*score+.29*tab+.07*join*(1.-head));
      base+=.048*edge(flap.y-.0026,.00034);
    }
    if(leaf>.5){
      // Along the cut edge, cloth covers project beyond the page block.
      float v=fore>.5?st.x:st.y;
      float line=v*98.;
      float weave=cos(6.28318*line)*(1.-smoothstep(.13,.84,fwidth(line)));
      float sig=cos(6.28318*line/7.)*(1.-smoothstep(.5,3.7,fwidth(line)));
      vec3 paper=vec3(.87,.816,.681)*(.895+.055*weave+.06*sig+.065*cos(v*4.));
      base=mix(stock,paper,smoothstep(.00185,.0022,mm));
      base*=1.-.41*edge(mm-.0022,.00031);
    }
    if(cover>.5){
      base*=1.-.22*edge(d.x-.006,.00046);
      base+=.04*edge(d.x-.0067,.00039);
    }
    if(jewel>.5)base=mix(base,vec3(.16,.17,.21),.64*(1.-smoothstep(.001,.003,d.x)));
    // The same room lights tint the book edges. In the hand a neutral key
    // keeps the ink legible at night, without raising the room's exposure.
    vec3 ambient=mix(vec3(.55,.32,.185),vec3(.058,.093,.205),night);
    ambient+=lamp*vec3(.26,.131,.054)+gal*vec3(.19,.131,.083)+crt*vec3(.022,.041,.055);
    float sky=max(0.,dot(n,normalize(vec3(-.32,.57,.95))));
    float fill=.725+.26*sky+.04*n.y;
    vec3 hand=vec3(fill)*mix(vec3(1.036,1.,.948),vec3(.918,.952,1.033),night);
    vec3 lit=base*mix(ambient,hand,smoothstep(.035,.88,progress));
    float fres=pow(1.-max(0.,dot(n,v)),3.);
    float strip=pow(max(0.,1.-abs(dot(r,vec3(.844,.39,.20))+.24)*1.68),5.);
    float glint=pow(max(0.,dot(r,normalize(vec3(.62,.54,.62)))),92.);
    float rim=1.-smoothstep(.00012,.00104,mm);
    float shine=(.056*strip+.145*glint+.072*fres+.021*rim)*(.56+.44*progress);
    shine*=1.+.91*glossy+1.26*jewel-.81*leaf;
    lit+=shine*mix(vec3(1.,.865,.725),vec3(.82,.92,1.),night);
    gl_FragColor=vec4(lit,1.);
    #include <colorspace_fragment>
  }`

export const jacketProgram={shader:{vertexShader,fragmentShader,toneMapped:false}}
// Only full front/back scans enter this per-room LRU. It owns their GPU
// lifetime. A borrowed shelf texture or a cancelled preview is never inserted.
export function printCache(){
  const maps=new Map()
  return {
    get size(){return maps.size},
    get(path){
      const t=maps.get(path)
      if(t){maps.delete(path);maps.set(path,t)}
      return t
    },
    keep(path,t){
      maps.set(path,t)
      if(maps.size>16){
        const key=maps.keys().next().value
        maps.get(key).dispose();maps.delete(key)
      }
    },
    dispose(){for(const t of maps.values())t.dispose();maps.clear()}
  }
}
export function makeCase(ctx,room,entry,shape,cache){
  const {THREE:T,lightUniforms:l}=ctx
  const {wide,w,h,d}=shape,{box,record,source,id}=entry
  const book=source==='books'
  const stock=new T.Color(record.color||'#d8c49c')
  const u=value=>({value}),progress=u(0)
  const loaded=new Map(),phase=u(0)
  // A temporary two-colour letterpress still identifies a title if both
  // print servers are slow. It is local to the held object and never cached.
  let proof
  function paper(){
    if(proof)return proof
    const c=document.createElement('canvas'),g=c.getContext('2d')
    c.width=620;c.height=Math.round(c.width/shape.ratio)
    const w=c.width,h=c.height,m=Math.min(w,h)*.067
    g.fillStyle=stock.clone().lerp(new T.Color('#eedec1'),.54).getStyle();g.fillRect(0,0,w,h)
    g.strokeStyle='#785a48';g.lineWidth=1.5
    for(const inset of [m,m+5])g.strokeRect(inset,inset,w-2*inset,h-2*inset)
    g.textAlign='center';g.fillStyle='#54352a';g.font='bold 18px Georgia'
    g.fillText('N A T S U K A G E',w/2,h*.26)
    g.font='bold 36px "Yu Mincho",serif';g.fillText(record.name||id,w/2,h*.51,w-3*m)
    g.font='19px Georgia,serif';g.fillText([record.studio,record.year].filter(Boolean).join('   /   '),w/2,h*.63,w-3*m)
    g.fillStyle='#963924';g.fillRect(w*.46,h*.76,w*.08,3)
    proof=new T.CanvasTexture(c);proof.colorSpace=T.SRGBColorSpace
    return proof
  }
  const cancel=new AbortController(),previewCancel=new AbortController()
  const owned=new Set()
  let disposed=false,full=false,release,resolveFront
  const printed=new Promise(resolve=>{resolveFront=resolve})
  const secondary=new Promise(resolve=>{release=resolve})
  const timer=setTimeout(release,350)
  function finishFront(ok){
    full=ok
    resolveFront(ok)
    clearTimeout(timer)
    release()
    if(ok)previewCancel.abort()
  }
  function prepare(t){
    t.colorSpace=T.SRGBColorSpace
    t.anisotropy=Math.min(16,ctx.renderer.capabilities.getMaxAnisotropy())
    return t
  }
  async function print(path,key){
    const primary=key==='front'
    if(!primary)await secondary
    if(disposed)return null
    const url=printURL(path)
    try{
      const priority=primary||full?'high':'low'
      const t=await loadPrint(T,url,priority,undefined,cancel.signal,primary?undefined:printed)
      if(disposed){t.dispose();return null}
      prepare(t)
      if(primary||key==='back')cache.keep(url,t)
      else owned.add(t)
      return t
    }catch{
      if(!disposed&&key==='front'&&book)ctx.notify('暂时无法读取封面，再次取出可重试')
      return null
    }
  }
  if(!box.front)finishFront(false)
  // +X, -X, +Y, -Y, +Z, -Z. For a landscape release the long,
  // printed edge is the upper edge (the lower edge on a flat artbook).
  const sides=wide?(book?['foot','lid','other','spine','front','back']:
                         ['lid','foot','spine','other','front','back']):
    shape.spineRight?['spine','other','lid','foot','front','back']:
                     ['other','spine','lid','foot','front','back']
  // Request the front before the much smaller spine and the back.
  const materials=sides.map((face,i)=>{
    const end=face==='lid'||face==='foot'
    const leaf=book&&(end||face==='other')
    const fold=!book&&end&&!box[face]
    const key=face==='other'&&!box.other?'spine':fold&&face==='lid'?'spine':face
    const path=leaf?null:box[key]
    const span=wide&&(i===2||i===3)?[d,w]:i<2?[d,h]:i<4?[w,d]:[w,h]
    const uniforms={ink:u(null),stock:u(stock),progress,awaiting:u(+!!path),phase,span:u(new T.Vector2(...span)),framing:u(1),frontFit:u(1),
      lamp:l.lamp,night:l.night,gal:l.gal,crt:l.crt,
      hasInk:u(0),folded:u(+fold),leaf:u(+leaf),fore:u(+(i<2)),
      head:u(+(face==='lid')),jewel:u(+(box.structure==='jewel')),
      glossy:u(+(box.structure==='spot')),cover:u(+(book&&i>=4))}
    const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,toneMapped:false})
    material.name=face
    if(path){
      const cached=(key==='front'||key==='back')&&cache.get(printURL(path))
      const preview=!entry.alternate&&room.shelfHD?.texture(source,id,key)
      function show(map){
        if(disposed||!map)return
        uniforms.ink.value=map;uniforms.hasInk.value=1
        const ratio=map.image.width/(shape.ratio*map.image.height)
        uniforms.frontFit.value=i===4&&ratio>1.11?ratio:1
        uniforms.framing.value=i===5&&ratio<1/1.16?1/ratio:1
        ctx.wake()
      }
      if(cached){
        show(cached)
        if(key==='front')finishFront(true)
      }else{
        if(preview)show(preview)
        else if(i>=4){uniforms.ink.value=paper();uniforms.hasInk.value=.35}
        if(key==='front'&&!preview&&!book&&/^v\d+$/.test(id)){
          const thumb=new URL('art/covers/'+id+'.jpg',document.baseURI)
          loadPrint(T,thumb,'high',undefined,previewCancel.signal).then(t=>{
            if(disposed||full){t.dispose();return}
            owned.add(t);show(prepare(t))
          },()=>{}) // The independent full scan can still succeed.
        }
        if(!loaded.has(path))loaded.set(path,print(path,key))
        loaded.get(path).then(map=>{
          show(map)
          if(key==='front')finishFront(!!map)
        })
      }
    }
    return material
  })
  const geometry=jacketGeometry(T,shape)
  // The two D.C.5 top scans originate from opposite sides of an unfolded
  // sheet. Their writing should face the reader as the lid tips forward.
  if(id==='v36687'&&box.lid){
    const uv=geometry.attributes.uv,start=81*sides.indexOf('lid')
    for(let i=start;i<start+81;i++)uv.setXY(i,entry.alternate?1-uv.getX(i):uv.getX(i),1-uv.getY(i))
  }
  const mesh=new T.Mesh(geometry,materials)
  mesh.name='Case · '+entry.key
  mesh.userData.faces=sides
  entry.root.add(mesh)
  return {mesh,ready:Promise.all([...loaded.values()]),update(t){
    phase.value=performance.now()*.00097
    progress.value=t
  },dispose(){
    disposed=true;finishFront(false);cancel.abort();previewCancel.abort();proof?.dispose()
    mesh.removeFromParent()
    mesh.geometry.dispose()
    materials.forEach(m=>m.dispose())
    for(const map of owned)map.dispose()
  }}
}

