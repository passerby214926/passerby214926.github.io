// Millimetres in the movement frame. The existing drum and bed share an
// origin. U follows the axle, V points away from the player, Z is up.
const fit=35/36000,C=Math.cos(Math.PI/12),S=Math.sin(Math.PI/12)
const turn=2*Math.PI,lanes=144,pitches=lanes/2
const axisX=j=>(j-71.5)*.65+(.5*(j%2)-.25)*(-.074)+(Math.floor(j/24)-2.5)*.38

// Remove only complete connected features from the *loaded* meshes. Keep
// the shell, bearings, lettering on the clamp and the baked GLB untouched.
function retire(root){
  const edits=[]
  const old=[
    ['drum','MB / aged bronze',22*64*6],
    ['drum','Burnished gold',155*60],
    ['drum','MB / nickel silver',52*60],
    ['movement','MB / heat blued steel',23*12],
    ['movement','MB / nickel silver',23*44],
    ['movement','Burnished gold',218]
  ]
  for(const [section,name,count] of old){
    const part=root.getObjectByName(section)
    const mesh=part.children.find(m=>m.material?.name===name)
    if(!mesh?.geometry?.index)return false
    const g=mesh.geometry,pos=g.attributes.position,idx=g.index.array
    const cut=new Uint8Array(pos.count)
    for(let j=0;j<cut.length;j++){
      const x=(C*pos.getX(j)+S*pos.getZ(j))/fit
      const y=(S*pos.getX(j)-C*pos.getZ(j))/fit,z=pos.getY(j)/fit
      if(section==='drum')cut[j]=Math.abs(x)<48.01&&Math.hypot(y,z)>22.73
      else if(name==='Burnished gold')cut[j]=Math.abs(x+6)<41.9&&Math.abs(y+78.92)<.2&&Math.abs(z+20)<4.45
      else cut[j]=Math.abs(x)<49.1&&y>-70.2&&y<-25.19&&z>-.19&&z<2.2
    }
    const keep=[]
    for(let j=0;j<idx.length;j+=3){
      const n=cut[idx[j]]+cut[idx[j+1]]+cut[idx[j+2]]
      if(n&&n!==3)return false
      if(!n)keep.push(idx[j],idx[j+1],idx[j+2])
    }
    if((idx.length-keep.length)!==count*3)return false
    edits.push([g,keep])
  }
  for(const [g,keep] of edits)g.setIndex(keep)
  return true
}

function surface(T,parent,name,metal,tint){
  const xyz=[],rgb=[],ix=[]
  const vertex=(x,y,z,k=1)=>{
    xyz.push((x*C+y*S)*fit,z*fit,(x*S-y*C)*fit)
    rgb.push(k,k,k)
    return xyz.length/3-1
  }
  function triangle(a,b,c){ix.push(a,b,c)}
  function quad(a,b,c,d){ix.push(a,b,d,b,c,d)}
  function mesh(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere()
    const m=new T.MeshStandardMaterial({color:tint,vertexColors:true,metalness:.89,
      roughness:.365,side:T.DoubleSide})
    m.name=metal;m.userData={section:parent.name,surface:'solid'}
    const obj=new T.Mesh(g,m);obj.name=name;parent.add(obj)
    return obj
  }
  return {vertex,triangle,quad,mesh}
}

// A single batch for the tapered reeds. Each has a rolled bevel, darker
// flanks, a lifted toe and a short weighted section on the bass side.
function reeds(T,bed){
  const s=surface(T,bed,'Twin comb · 144','MB / nickel silver',0xdbc197)
  const flex=[],count=8,profile=[
    [-1,-.68,.28],[-.71,-1,.34],[.71,-1,.34],[1,-.68,.28],
    [1,.54,.36],[.73,1,.99],[-.73,1,.99],[-1,.54,.36]
  ]
  for(let j=0;j<lanes;j++){
    const x=axisX(j),low=1-Math.floor(j/2)/(pitches-1)
    const toe=-24.87+.13*low
    const sections=[
      [-68,.85,.258,.91],[-55.5,.85,.258,.88],[-54.4,.87,.253,.81],
      [-51+.74*low,.94,.241,.44+.30*low],
      [-30-9*low,.99,.227,.27+.18*low],
      [toe-3.4,1.06,.209,.24+.17*low],[toe-.94,1.19,.182,.32],[toe,1.32,.148,.134]
    ]
    for(let k=0;k<sections.length;k++){
      const [y,z,w,h]=sections[k]
      const f=Math.max(0,(y+55)/(toe+55))
      for(const [u,v,ao] of profile){
        s.vertex(x+u*w,y,z+h*v,ao*(k<2?.71:k<4?.87:1))
        flex.push(f*f*(1.5-.5*f))
      }
      const row=(j*sections.length+k)*count
      if(!k)continue
      for(let p=0;p<count;p++){
        const a=row+p,b=row+(p+1)%count
        s.quad(a-count,a,b,b-count)
      }
      if(k===sections.length-1){
        for(let p=1;p<count-1;p+=2)s.quad(row,row+p+2,row+p+1,row+p)
      }
    }
  }
  const comb=s.mesh(),pos=comb.geometry.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const ref=pos.array.slice(),steps=pos.count/lanes
  comb.userData.tines=lanes
  const weight=Float32Array.from(flex)
  return {comb,draw(j,travel){
    const last=(j+1)*steps
    for(let u=j*steps+16;u<last;u++)pos.array[3*u+1]=ref[3*u+1]+weight[u]*travel*fit
  },commit(){pos.needsUpdate=true}}
}

function pinTrain(T,drum){
  const s=surface(T,drum,'Chased stud rows','Burnished gold',0xf5c77a)
  const offsets=[],n=7
  let seed=7244
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  let total=0
  // Fixed, decorative stud spacing. Audio stays entirely in the two local
  // masters. This pattern neither encodes a score nor selects a melody.
  for(let j=0;j<lanes;j++){
    const x=axisX(j),row=[]
    const num=4+Math.floor(rand()*3)
    for(let k=0;k<num;k++){
      const phi=(k+.12+.76*rand())*turn/num,cs=Math.cos(phi),sn=Math.sin(phi)
      row.push(phi);total++
      let start=-1
      for(const [r,w,ao] of [[22.93,.192,.52],[23.35,.167,.86],[24.88,.147,1],[25.01,.082,.93]]){
        let a
        for(let l=0;l<n;l++){
          const t=turn*l/n,q=w*Math.sin(t)
          const i=s.vertex(x+w*Math.cos(t),cs*r-sn*q,sn*r+cs*q,ao)
          if(!l)a=i
        }
        if(start>=0)for(let l=0;l<n;l++){
          const b=(l+1)%n
          s.quad(start+l,a+l,a+b,start+b)
        }
        start=a
      }
      s.quad(start,start+3,start+2,start+1)
      s.quad(start,start+5,start+4,start+3)
      s.triangle(start,start+6,start+5)
    }
    offsets.push(row)
  }
  const mesh=s.mesh();mesh.userData.rows=lanes;mesh.userData.studs=total
  // Five fine bronze lines divide the six octaves without crossing a stud.
  const bands=surface(T,drum,'Octave divisions','MB / aged bronze',0x99602c)
  for(let j=24;j<lanes;j+=24){
    const x=(axisX(j-1)+axisX(j))*.5
    let prev
    for(let k=0;k<=112;k++){
      const a=k*turn/112,y=23.045*Math.cos(a),z=23.045*Math.sin(a)
      const left=bands.vertex(x-.084,y,z,.78)
      bands.vertex(x+.084,y,z,.78)
      if(k)bands.quad(prev,left,left+1,prev+1)
      prev=left
    }
  }
  bands.mesh()
  return {offsets,total}
}

function maker(T,bed){
  const line=surface(T,bed,'Maker’s plate · 144','Burnished gold',0xffdf91)
  // Engraved strokes on the original vitreous plaque, in its own frame.
  const letters={
    N:'0,0 0,1 1,0 1,1',A:'0,0 .5,1 1,0|.2,.4 .8,.4',
    T:'0,1 1,1|.5,1 .5,0',S:'1,.87 .8,1 .2,1 0,.84 0,.64 .2,.53 .8,.47 1,.36 1,.16 .8,0 .2,0 0,.13',
    U:'0,1 0,.2 .2,0 .8,0 1,.2 1,1',O:'0,.22 0,.78 .21,1 .79,1 1,.78 1,.22 .79,0 .21,0 0,.22',
    E:'1,1 0,1 0,0 1,0|0,.51 .78,.51','/':'0,0 1,1',
    '1':'.14,.8 .55,1 .55,0|.1,0 1,0','4':'.8,0 .8,1 0,.29 1,.29'
  }
  const text='NATSU / 144 NOTES'
  for(let i=0;i<text.length;i++){
    if(!letters[text[i]])continue
    for(const path of letters[text[i]].split('|')){
      const points=path.split(' ').map(pair=>pair.split(',').map(Number))
      for(let j=1;j<points.length;j++){
        const x=-6+(i-8)*4.58-1.18,z=-21.86
        const [ax,ay]=points[j-1],[bx,by]=points[j]
        const t=Math.atan2((by-ay)*3.77,(bx-ax)*2.36),u=Math.sin(t)*.145,v=Math.cos(t)*.145
        const ink=(a,b,m)=>line.vertex(x+a*2.36+m*u,-78.95,z+b*3.77-m*v)
        line.quad(ink(ax,ay,1),ink(bx,by,1),ink(bx,by,-1),ink(ax,ay,-1))
      }
    }
  }
  line.mesh()
}

export function fitOrgelComb(T,root){
  if(!retire(root))return null
  const bed=root.getObjectByName('movement'),drum=root.getObjectByName('drum')
  const bank=reeds(T,bed),{offsets,total}=pinTrain(T,drum)
  maker(T,bed)
  const amount=new Float32Array(lanes),previous=new Float32Array(lanes)
  let last=-1,ringing=false,peak=0
  return {
    get status(){return {tines:lanes,pitches,pairs:pitches,studs:total,peakMm:peak*fit*1000}},
    tick(angle,drive){
      if(angle===last&&!ringing)return
      last=angle;ringing=false;peak=0
      for(let j=0;j<lanes;j++){
        let lift=0
        for(const a of offsets[j]){
          const phase=(a+angle+turn-Math.PI+.085)%turn
          if(phase<.112){
            // Downstroke at the pin, then a short free ring at the toe.
            const bend=phase<.05?-Math.sin(phase*31.416):
              -Math.cos((phase-.05)*173)*Math.exp(-65*(phase-.05))
            lift=bend*(.34+.26*drive)
          }
        }
        amount[j]=lift
        if(previous[j]===amount[j])continue
        bank.draw(j,lift);previous[j]=amount[j];peak=Math.max(peak,Math.abs(lift))
        ringing=true
      }
      if(ringing)bank.commit()
    }
  }
}
