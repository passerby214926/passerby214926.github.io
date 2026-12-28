// Relight the protected 7B-13 sash meshes in memory. UV0 follows each
// timber's grain. UV1 stays fixed to the mortises under slider motion.
export function finishSashes(T,root){
  const W=1024,H=512,N=W*H
  let seed=0x8234
  function rng(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const shade=new Uint8Array(N*4),normal=new Uint8Array(N*4),orm=new Uint8Array(N*4)
  const raw=new Float32Array(N),fibre=new Float32Array(W)
  for(let i=0;i<W;i++)fibre[i]=rng()-.5
  for(let j=0;j<H;j++){
    const y=2*Math.PI*j/H
    const wave=1.9*Math.sin(y)+.85*Math.sin(2*y)+.45*Math.cos(3*y)
    for(let i=0;i<W;i++){
      const k=j*W+i,u=i*2*Math.PI/W
      const x=i+wave+3.9*Math.sin(4*u+y)+.54*Math.sin(13*u-y)+.27*Math.cos(36*u+2*y)
      const grain=x*Math.PI*2*47/W+.68*Math.sin(16*u+y)+.5*Math.sin(6*u-2*y)
      const bands=Math.pow(.5+.5*Math.cos(grain),7)
      const pores=fibre[(Math.floor(x)+W)%W]
      const rays=.035*Math.sin(u*127+wave+Math.sin(23*u))+.025*Math.sin(y*2+u*301)
      const speck=rng()-.5
      const value=clamp(.855-.211*bands+.048*Math.sin(grain*.12766)+rays+.1*pores+.047*speck)
      raw[k]=.61*value+.064*pores+speck*.021
      shade[4*k]=255*clamp(value+.085);shade[4*k+1]=255*value;shade[4*k+2]=251*value;shade[4*k+3]=255
      orm[4*k]=255;orm[4*k+1]=255*(.483+.094*bands+.063*(.5+pores)+.01*speck)
      orm[4*k+2]=255;orm[4*k+3]=255
    }
  }
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const k=j*W+i
    normal[k*4]=128+118*(raw[j*W+(i+W-1)%W]-raw[j*W+(i+1)%W])
    normal[k*4+1]=128+64*(raw[((j+H-1)%H)*W+i]-raw[((j+1)%H)*W+i])
    normal[k*4+2]=255;normal[k*4+3]=255
  }
  function clamp(x){return Math.min(1,Math.max(0,x))}
  function texture(data,name){
    const t=new T.DataTexture(data,W,H,T.RGBAFormat)
    t.name=name;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6;t.generateMipmaps=true
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;return t
  }
  const wood=texture(shade,'Quarter-sawn hinoki'),nmap=texture(normal,'Long fibres'),finish=texture(orm,'Oil and latewood')
  // Corner AO is measured perpendicular to each tenon on a separate UV set.
  const c=document.createElement('canvas');c.width=1024;c.height=2048
  const g=c.getContext('2d')
  g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)
  g.scale(1024/.56,2048/1.06);g.translate(.28,.53)
  for(const x of [-.246,-.0875,.0875,.246])for(let j=0;j<7;j++){
    const y=(j-3)*.1740278
    for(const t of [j===0?-.486:j===6?.486:y]){
      const grad=g.createRadialGradient(x,t,0,x,t,.033)
      grad.addColorStop(0,'#504238');grad.addColorStop(.34,'#c1b9ae');grad.addColorStop(1,'#ffffff')
      g.fillStyle=grad;g.fillRect(x-.033,t-.033,.066,.066)
    }
  }
  const ao=new T.CanvasTexture(c);ao.flipY=false;ao.channel=1;ao.name='Kumiko tenon seats'
  const unique=new Set(),assigned=new Set(),retired=new Set()
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return
    const m=o.material,glass=m.userData.surface==='windowGlass'
    if(glass)return
    const brass=m.name==='Brass',upright=m.name.includes('upright')
    if(!unique.has(o.geometry)){
      unique.add(o.geometry)
      const geo=o.geometry,p=geo.attributes.position
      const a=new Float32Array(p.count*2),b=a.slice()
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        const vertical=upright||brass||m.name==='Walnut'&&Math.abs(y)<.4
        a[2*i]=(vertical?x+z*.81:y+z*.81)*4.3+.42
        a[2*i+1]=(vertical?y:x)*1.33+.46
        b[2*i]=.5+x/.56;b[2*i+1]=.5+y/1.06
      }
      geo.setAttribute('uv',new T.BufferAttribute(a,2));geo.setAttribute('uv1',new T.BufferAttribute(b,2))
    }
    if(assigned.has(m))return
    assigned.add(m)
    for(const k of ['map','normalMap','roughnessMap','metalnessMap','aoMap'])if(m[k])retired.add(m[k])
    m.map=brass?null:wood;m.normalMap=nmap;m.normalScale.setScalar(brass?.42:.88)
    m.roughnessMap=finish;m.roughness=brass?.66:1
    m.aoMap=brass?null:ao;m.aoMapIntensity=.78;m.metalnessMap=null
    if(brass){m.color.setRGB(.48,.227,.071);m.metalness=.83}
    else if(upright)m.color.setRGB(.31,.122,.05)
    else if(m.name==='Japanese elm')m.color.setRGB(.386,.174,.072)
    m.needsUpdate=true
  })
  for(const t of retired)t.dispose()
  // Recessed crescent catches are children of the front meeting stiles.
  const metal=new T.MeshStandardMaterial({color:0xb67c42,roughness:.34,metalness:.79})
  const antiqued=new T.MeshStandardMaterial({color:0x503528,roughness:.46,metalness:.68})
  const plate=new T.CylinderGeometry(.0125,.0128,.0026,40)
  const hook=new T.TorusGeometry(.012,.0022,10,42,3.97)
  const rivet=new T.CylinderGeometry(.0027,.003,.0016,24)
  for(const sign of [-1,1]){
    const node=root.getObjectByName(sign<0?'innerLeft':'innerRight')
    function mount(shape,material,x,y,z,tilt){
      const o=new T.Mesh(shape,material)
      o.name='Crescent latch';o.position.set(x,y,z);o.rotation.x=tilt;node.add(o);return o
    }
    const x=-sign*.2624
    mount(plate,antiqued,x,-.074,.0122,Math.PI/2)
    const arc=mount(hook,metal,x,-.074,.015,0);arc.rotation.z=sign<0?1.16:-1.98
    mount(rivet,metal,x,-.074,.0149,Math.PI/2)
    mount(rivet,metal,x,-.159,.0128,Math.PI/2)
  }
}
