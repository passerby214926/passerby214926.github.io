// Original silkscreen on the backs of the four in-hand objects. This atlas
// contains only ink, so shell curvature, highlights and shadows stay live.
export function createPrinting(T){
  const tile=512,depth=272,canvas=document.createElement('canvas')
  canvas.width=2*tile;canvas.height=4*depth
  const g=canvas.getContext('2d')
  function paint(k,draw){
    g.save();g.translate(tile*(k%2),depth*Math.floor(k/2))
    g.beginPath();g.rect(0,0,tile,depth);g.clip();draw();g.restore()
  }
  function label(x,y,s,size,color='#282727',font='monospace'){
    g.fillStyle=color;g.font='bold '+size+'px '+font;g.textAlign='center';g.fillText(s,x,y)
  }
  function plate(x,y,w,h,r,color,stroke){
    g.beginPath();g.roundRect(x,y,w,h,r)
    if(color){g.fillStyle=color;g.fill()}
    if(stroke){g.lineWidth=2;g.strokeStyle=stroke;g.stroke()}
  }
  function screw(x,y){
    plate(x-6,y-5,12,12,6,'#fff7e26c')
    plate(x-6,y-6,12,12,6,'#16191799')
    plate(x-4,y-4,8,8,4,'#908577')
    plate(x-3,y-1,6,2,1,'#2e2826')
    plate(x-1,y-3,2,6,1,'#2e2826')
  }
  function barcode(x,y,w,h){
    plate(x,y,w,h,3,'#fff9e6')
    for(let n=0;n<(w-16);n+=3+n%5)plate(x+n+8,y+4,1+n%3,h-8,0,'#372d34')
  }
  function slots(x,y,w,n){
    for(let i=0;i<n;i++){
      plate(x,y+i*10,w,6,3,'#fff6de81')
      plate(x,y+i*10,w,5,3,'#191b22b0')
    }
  }
  paint(0,()=>{
    plate(28,28,456,216,18,null,'#ffffff53')
    plate(30,30,452,212,16,null,'#473c393f')
    plate(214,82,84,49,10,null,'#675940')
    plate(214,141,84,49,10,null,'#675940')
    plate(236,108,40,56,5,'#d09663','#664f3d')
    label(256,224,'N A T S U   /   D U A L',11,'#604532')
  })
  paint(1,()=>{
    for(const x of [38,474])for(const y of [40,232])screw(x,y)
    plate(64,63,177,137,7,null,'#34272398')
    plate(134,65,37,14,3,'#2c252377')
    label(150,135,'BATTERY',14,'#4e403b')
    label(150,156,'3.7 V    Li-ion',10,'#4e403b')
    plate(259,64,183,136,6,'#443936')
    label(350,95,'NATSU   DUAL',17,'#f7e7c7')
    label(350,121,'MODEL   ND-01  /  JPN',10,'#f7e7c7')
    barcode(281,133,137,23)
    label(350,180,'NO.  0823-1826',12,'#f7e7c7')
    slots(88,215,127,3);slots(297,215,127,3)
  })
  paint(2,()=>{
    for(const x of [38,474])for(const y of [40,232])screw(x,y)
    plate(82,145,350,96,9,null,'#203836aa')
    plate(231,146,53,15,5,'#23383299')
    label(257,205,'DC   3V   ·   AA    ×    2',13,'#233832cf')
    slots(322,48,100,8)
    plate(84,46,196,82,6,'#264442')
    label(182,73,'NATSU   SR-8',16,'#fff3d5')
    label(182,96,'AM  /  FM    STEREO',12,'#fff3d5')
    label(182,113,'MADE IN JAPAN',9,'#fff3d5')
  })
  paint(3,()=>{
    plate(21,18,470,235,8,'#c9986c41','#dfc191')
    label(256,95,'A U G U S T',25,'#f3d5a7','Georgia')
    label(256,118,'FIELD NOTES  /  No.23',11,'#f3d5a7')
    barcode(193,166,126,40)
    label(256,230,'NATSU  PAPER   •   32 SHEETS',11,'#f3d5a7')
  })
  paint(4,()=>{
    for(const x of [20,492])for(const y of [21,251])screw(x,y)
    plate(36,30,440,168,10,'#fff3db')
    plate(36,167,440,15,0,'#eb9755')
    plate(36,182,440,10,0,'#73ada2')
    plate(51,42,38,38,3,'#d64935')
    label(70,71,'B',25,'#fff3db')
    label(257,67,'AUG   23     /     MIX   TAPE',15)
    label(428,73,'60',34,'#d64935')
    plate(63,85,386,72,35,'#261f24')
    for(const x of [150,362]){
      plate(x-30,91,60,60,30,'#fff3db')
      plate(x-22,99,44,44,22,'#261f24')
    }
  })
  paint(5,()=>{
    // Graphite and warm penumbra underneath the real loose pencil.
    g.save()
    g.scale(512/159,272/176)
    g.translate(79.5,88)
    g.rotate(-.3316)
    for(let i=0;i<8;i++)plate(-69,-1-i*.6,143,7+i*1.25,4,'#5329191b')
    g.restore()
    label(436,24,'08.23',12,'#775241')
    label(86,250,'NOTES   /  23',10,'#72615d')
    for(let i=0;i<6;i++)plate(55+77.25*i,3,15,11,6,'#593f2e91')
  })
  paint(6,()=>{
    function ring(x,y,r){
      const halo=g.createRadialGradient(x,y,0,x,y,r)
      halo.addColorStop(0,'#111519c9');halo.addColorStop(.79,'#12191a89');halo.addColorStop(1,'#11151900')
      g.fillStyle=halo;g.fillRect(x-r,y-r,2*r,2*r)
    }
    ring(151,139,150);ring(327,196,48);ring(427,197,56)
    label(386,22,'S T E R E O   /   8',11,'#143b38')
  })
  paint(7,()=>{
    for(let i=0;i<8;i++){
      plate(119-i,28-i,274+i*2,222+i*2,9,'#291e1822')
      plate(33-i,93-i,45+i*2,48+i*2,10,'#291e181b')
    }
    for(const [x,y] of [[487,127],[422,127],[453,93],[453,161]]){
      for(let i=0;i<7;i++)plate(x-16-i,y-16-i,32+i*2,32+i*2,17,'#2819111d')
    }
  })
  const atlas=new T.CanvasTexture(canvas)
  atlas.flipY=false;atlas.colorSpace=T.SRGBColorSpace
  atlas.anisotropy=4
  function uv(part,mesh){
    const p=mesh.geometry.attributes.position,n=mesh.geometry.attributes.normal
    const st=new Float32Array(3*p.count)
    const {id}=part,name=mesh.material.name
    const right=new T.Vector3().fromArray(part.homeMatrix)
    const up=new T.Vector3().fromArray(part.homeMatrix,4)
    const v=new T.Vector3(),normal=v.clone()
    function map(index,x,y,w,h,c){
      const axis=x.clone().cross(y).normalize()
      for(let i=0;i<p.count;i++){
        if(normal.fromBufferAttribute(n,i).dot(axis)<.89)continue
        v.fromBufferAttribute(p,i).sub(c)
        const u=.5+v.dot(x)/w,b=.5-v.dot(y)/h
        if(Math.abs(v.dot(axis))>.003)continue
        st[i*3]=u;st[i*3+1]=b;st[i*3+2]=index+1
      }
    }
    const rv=right.clone().negate()
    if(id==='nds'&&name.startsWith('Raster ABS')){
      const back=new T.Vector3().fromArray(part.hinge.liftDirection).cross(right)
      const c=back.clone().multiplyScalar(-.04375)
      map(1,rv,back,.187,.089,c.clone().setY(-.0292))
      map(7,right,back,.191,.09,c.clone().setY(-.0029))
    }else if(id==='nds'&&name.startsWith('ABS')){
      const points=part.screens.upper.quad
      const y=new T.Vector3().fromArray(points[3]).sub(new T.Vector3().fromArray(points[0])).normalize()
      const c=y.clone().multiplyScalar(-.05056).addScaledVector(right.clone().cross(y),.00729)
      map(0,right,y,.181,.101,c)
    }else if(id==='pocketRadio'&&name.includes('seafoam')){
      map(2,rv,up,.139,.093,new T.Vector3(.0272,-.019,0))
      map(6,right,up,.139,.093,new T.Vector3(-.02625,-.019,0))
    }else if(id==='notebook'&&name==='Walnut'){
      map(3,rv,up,.161,.176,new T.Vector3(0,-.00989,0))
    }else if(id==='notebook'&&(name==='Ivory'||name==='Indigo')){
      map(5,right,up,.155,.171,new T.Vector3(0,.00624,0))
    }else if(id==='cassette'&&name.includes('persimmon')){
      map(4,rv,new T.Vector3(.3098,.9508,0),.132,.084,new T.Vector3(-.01595,.0314,0))
    }
    mesh.geometry.setAttribute('printCoord',new T.BufferAttribute(st,3))
  }
  return {atlas,uv}
}
