// The original storage GLB owns the hinges, transform hierarchy, scale and
// pickup bounds. Revolve the same profiles in their local frames for the
// foreground and give them continuous UVs (including the winding seam).
const fit=3.5/3.6,tau=Math.PI*2
function generator(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
}
function makeStock(T){
  // One tile per 15 cm, shared across ten moving subassemblies. The mottled
  // sheet makes up the large pulp clumps, thin fibres also perturb the normals.
  const n=768,rng=generator(823),tile=document.createElement('canvas')
  tile.width=tile.height=n
  const g=tile.getContext('2d',{willReadFrequently:true})
  g.fillStyle='#b7b7b7';g.fillRect(0,0,n,n)
  const grain=document.createElement('canvas');grain.width=grain.height=192
  const c=grain.getContext('2d')
  for(const [size,scale] of [[9,.12],[36,.15],[192,.22]]){
    const im=c.createImageData(size,size)
    for(let i=0;i<im.data.length;i+=4){
      const a=94+158*rng()
      im.data[i]=im.data[i+1]=im.data[i+2]=a;im.data[i+3]=255
    }
    c.putImageData(im,0,0)
    g.globalAlpha=scale;g.drawImage(grain,0,0,size,size,0,0,n,n)
  }
  g.globalAlpha=1;g.lineCap='round'
  for(let pass=0;pass<2;pass++){
    g.strokeStyle=pass?'#ffeede56':'#5a493863'
    for(let j=0;j<20;j++){
      g.lineWidth=.28+rng()*.85
      g.beginPath()
      for(let i=0;i<450;i++){
        const x=rng()*n,y=rng()*n,a=rng()*tau,d=1+rng()**3*15
        const dx=Math.cos(a)*d,dy=Math.sin(a)*d*.68
        g.moveTo(x,y);g.quadraticCurveTo(x+.48*dx+1,y+.5*dy+1,x+dx,y+dy)
      }
      g.stroke()
    }
  }
  const data=g.getImageData(0,0,n,n).data,normal=new Uint8ClampedArray(n*n*4)
  const height=new Uint8ClampedArray(n*n)
  for(let k=0;k<n*n;k++)height[k]=data[k*4]+(rng()-.5)*49
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k++){
    const i=k*4,a=height[k]
    normal[i]=128+.78*(height[k+(x===n-1?1-n:1)]-height[k+(x?-1:n-1)])
    normal[i+1]=128+.78*(height[(k+n)%height.length]-height[(k+height.length-n)%height.length])
    normal[i+2]=255;normal[i+3]=255
    const shade=a+39
    data[i]=shade;data[i+1]=shade*.99;data[i+2]=shade*.94;data[i+3]=255
  }
  function texture(bytes,label){
    const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n,T.RGBAFormat)
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
    t.anisotropy=4;t.generateMipmaps=true;t.needsUpdate=true;t.name=label
    return t
  }
  return {pulp:texture(data,'Kraft / kozo fibres'),relief:texture(normal,'Kraft / felted grain')}
}

function roll(T,c,node,name){
  const cap=node.name===c.lid
  const profiles=[]
  // Preserve the original wall thickness and hollow mouth. Small return
  // bevels keep the paint and the darker cardboard laminations separate.
  if(name.startsWith('B2 kraft'))profiles.push([[51,14],[51,792],[50,793],[48,793],[48,14],[51,14]])
  if(name==='Storage / oxblood cloth')profiles.push(cap?
    [[0,1],[48,1],[50.5,1.4],[51.6,2.6],[51.85,4],[51.8,23.5],[51.7,24],[51.25,24],[51.25,5],[49,4],[0,4]]:
    [[0,789],[52,789],[53,791],[53,808],[52.7,809.8],[51,812],[0,812]])
  if(name==='Ivory')for(const t of [85,710])profiles.push([[50.96,t],[51.42,t+.25],[51.42,t+24.75],[50.96,t+25]])
  if(name==='Signal red')for(const t of [85,710])profiles.push([[51.47,t+8],[51.47,t+10]])
  if(name==='Madder')for(const t of [164,648])profiles.push([[51,t-3],[52.7,t-2.5],[53,t-1.8],[53,t+1.8],[52.7,t+2.5],[51,t+3]])
  if(name==='Brass')for(const t of cap?[18]:[391,412]){
    const r=cap?52.16:51.66
    profiles.push([[r-.62,t-1.42],[r-.2,t-1.27],[r,t-.95],[r,t+.95],[r-.2,t+1.27],[r-.62,t+1.42]])
  }
  if(!profiles.length)return
  const axis=new T.Vector3(...c.right).negate(),eye=new T.Vector3(...c.front),top=new T.Vector3(...c.up)
  const center=new T.Vector3(...c.center).sub(node.position)
  const p=[],normal=[],uv=[],uv1=[],index=[]
  const steps=96,d=fit*.001
  for(const profile of profiles)for(let j=0;j+1<profile.length;j++){
    const [r,a]=profile[j],[R,b]=profile[j+1]
    const len=Math.hypot(R-r,b-a)
    for(let i=0;i<=steps;i++){
      const u=i/steps,angle=tau*(u-.5)
      const radial=eye.clone().multiplyScalar(Math.cos(angle)).addScaledVector(top,Math.sin(angle))
      const N=radial.clone().multiplyScalar((b-a)/len).addScaledVector(axis,(r-R)/len)
      const k=p.length/3
      for(const [radius,t] of [profile[j],profile[j+1]]){
        const v=center.clone().addScaledVector(axis,(t-406)*d).addScaledVector(radial,radius*d)
        p.push(...v.toArray());normal.push(...N.toArray())
        uv.push(t/156+radius*.008,u*2);uv1.push(t*d,u)
      }
      if(i<steps)index.push(k,k+2,k+1,k+2,k+3,k+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [id,a,n]of [['position',p,3],['normal',normal,3],['uv',uv,2],['uv1',uv1,2]])g.setAttribute(id,new T.Float32BufferAttribute(a,n))
  return g
}

function tag(T,c){
  const tube=c.kind==='tube',canvas=document.createElement('canvas'),rng=generator(2002)
  const w=canvas.width=tube?512:1536
  const width=c.label.size[0],height=tube?.029:c.label.size[1],h=canvas.height=Math.round(w*height/width)
  const g=canvas.getContext('2d')
  g.textAlign='center';g.textBaseline='middle'
  if(tube){
    g.fillStyle='#fae8bd';g.fillRect(0,0,w,h)
    for(let i=0;i<5600;i++){
      g.fillStyle=rng()>.5?'#70453130':'#fdf6e162'
      g.fillRect(rng()*w,rng()*h,1+rng()*5,1)
    }
    g.strokeStyle='#913526';g.lineWidth=6;g.strokeRect(13,13,w-26,h-26)
    g.lineWidth=2;g.strokeRect(23,23,w-46,h-46)
    g.font='bold 172px Georgia';g.fillStyle='#5d3324';g.fillText('B2',w/2,h*.406)
    g.fillStyle='#922d24';g.font='bold 38px Georgia';g.fillText('515  ×  728  mm',w/2,h*.78)
  }else{
    g.fillStyle='#442215';g.font='bold 101px Georgia';g.fillText(c.label.lines[0],w/2,h*.31)
    g.fillStyle='#843723';g.font='bold 61px Georgia'
    g.fillText(c.label.lines[1].split('').join(' '),w/2,h*.784)
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const mat=new T.MeshStandardMaterial({map,roughness:.89,alphaTest:.42,alphaToCoverage:true,side:T.DoubleSide})
  mat.name='Letterpress';mat.userData.surface='press'
  const geo=new T.PlaneGeometry(width,height,tube?10:1,tube?28:1)
  if(tube){
    const p=geo.attributes.position,r=.05013
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),k=y/r
      const lift=.0028*Math.pow(Math.max(0,x/width-y/height-.62)/.38,2)
      p.setXYZ(i,x,r*Math.sin(k),r*Math.cos(k)-.0525*fit+lift)
    }
    geo.computeVertexNormals()
  }
  const stamp=new T.Mesh(geo,mat)
  stamp.position.fromArray(c.label.center)
  const v=a=>new T.Vector3(...a)
  stamp.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(v(c.right),v(c.up),v(c.front)))
  stamp.name=c.id+' / letterpress'
  return stamp
}

// Replace only the coarse *depth* in the three fixed shelf openings.
// Purge an 8 mm band either side of each r16 contour, then re-seat the
// shelf and its narrow cantilevers with hardware-resolved MSAA samples.
function shelfDepth(T,stock){
  const set=new T.Group();set.name='Top shelf / subpixel depth'
  const mask=new T.ShaderMaterial({colorWrite:false,depthWrite:true,depthFunc:T.AlwaysDepth,
    vertexShader:`void main(){
      vec4 p=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      // Put the new surface at the shelf back, preserving the aperture in XY.
      gl_Position=vec4(p.xy,-projectionMatrix[2][2]*p.w+projectionMatrix[3][2]/1.28,p.w);
    }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}'})
  const bottom=2.138*fit,x=(-1.696+.312+.01)*fit,top=2.445*fit
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mask,3)
  const depth=new T.MeshBasicMaterial({colorWrite:false})
  const cuboid=new T.InstancedMesh(new T.BoxGeometry(),depth,16)
  let n=0
  const mx=new T.Matrix4()
  function proxy(x,y,z,w,h,d){
    mx.makeScale(w,h,d);mx.setPosition(x,y,z)
    cuboid.setMatrixAt(n++,mx)
  }
  for(const [i,[cy,w]]of [[-1.158,.68],[-.15,1.298],[.858,.68]].entries()){
    const z=-(cy+.52)*fit,extent=(w-.064)*fit
    mx.makeRotationY(Math.PI/2).scale(new T.Vector3(extent+.016,top-bottom+.016,1))
    mx.setPosition(x,(top+bottom)*.5,z)
    mesh.setMatrixAt(i,mx)
    for(const sign of [-1,1]){
      proxy(x-.01*fit,(sign<0?bottom:top)+sign*.017*fit,z,.02*fit,.034*fit,(w-.034)*fit)
      proxy((-1.881+.312)*fit,(top+bottom)*.5,z+sign*(w-.032)*.5*fit,.365*fit,top-bottom+.016,.032*fit)
    }
  }
  mesh.renderOrder=-19;set.add(mesh)
  for(const c of [stock.tube01,stock.tube02])for(const t of [.066,.679]){
    const center=new T.Vector3(...c.center).addScaledVector(new T.Vector3(...c.right),(.406-t)*fit)
    const y=center.y-(.051/Math.sqrt(1-c.right[1]**2)+.0007)*fit
    const lower=c.id==='tube02'?y-.007*fit:2.137*fit
    const cx=c.id==='tube02'?-1.572:-1.499,w=c.id==='tube02'?.266:.122
    proxy(cx*fit,(y+lower)*.5,center.z,w*fit,y-lower,.018*fit)
  }
  cuboid.renderOrder=-18;set.add(cuboid)
  return set
}

const finished=new WeakSet()
export function prepareStorage(T,root){
  if(finished.has(root)||!root.userData.part?.containers)return
  finished.add(root)
  const {containers}=root.userData.part
  const {pulp,relief}=makeStock(T),used=new Set(),retired=new Set()
  for(const c of Object.values(containers)){
    for(const key of [c.body,c.lid]){
      const owner=root.getObjectByName(key),tube=c.kind==='tube'
      owner.traverse(obj=>{
        if(!obj.isMesh)return
        const m=obj.material,name=m.name
        if(tube){
          const geo=roll(T,c,owner,name)
          if(geo){obj.geometry.dispose();obj.geometry=geo}
        }else{
          const geo=obj.geometry,p=geo.attributes.position,n=geo.attributes.normal,uv=geo.attributes.uv
          for(let j=0;j<p.count;j++){
            const vertical=Math.abs(n.getY(j))>.6
            const x=(Math.abs(n.getZ(j))>.6?p.getX(j):p.getZ(j)),y=vertical?p.getX(j):p.getY(j)
            uv.setXY(j,x*6.1,y*6.1)
          }
          // Negative winding coordinate identifies flat board, even when a
          // tube end and a binder share the same oxblood cloth material.
          geo.setAttribute('uv1',new T.BufferAttribute(new Float32Array(p.count*2).fill(-1),2))
        }
        obj.geometry.setAttribute('stockUV',obj.geometry.attributes.uv1)
        if(used.has(m))return
        used.add(m)
        const foil=name==='Brass',paper=name.startsWith('B2 kraft')
        const linen=['Aged ivory','Storage / oxblood cloth','Cork','Heri','Madder'].includes(name)
        m.userData.surface=paper?'kraft':foil?'foil':linen?'linen':'parchment'
        for(const k of ['map','normalMap','aoMap','roughnessMap','metalnessMap'])if(m[k])retired.add(m[k])
        m.map=pulp;m.normalMap=relief;m.normalScale.setScalar(foil?.12:paper?.49:.36)
        m.aoMap=m.roughnessMap=m.metalnessMap=null
        m.metalness=foil?.78:0;m.roughness=foil?.48:paper?.832:linen?.878:.858
        if(paper)m.color.setHex(name.includes('001')?0xb98a58:0xdab37a)
        if(foil)m.color.setHex(0xbb8b52)
        m.needsUpdate=true
      })
    }
    const body=root.getObjectByName(c.body)
    const stamp=tag(T,c);stamp.position.sub(body.position);body.add(stamp)
  }
  for(const t of retired)t.dispose()
  root.add(shelfDepth(T,containers))
}
