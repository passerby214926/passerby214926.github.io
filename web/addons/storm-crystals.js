// All lengths in local metres. The one common free surface also bounds
// the moving flakes. Integrate the unfilled circular segments by height so
// that tipping a bottle changes neither its liquid volume nor the headspace.
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(x,y,f)=>x+(y-x)*f
const tau=2*Math.PI
export function waterline(T,profile){
  const bottom=profile[0][0],tip=profile.at(-1)[0],rows=192,step=(tip-bottom)/rows
  const r=new Float32Array(rows+1),levels=new Float32Array(111)
  for(let i=0,j=1;i<=rows;i++){
    const h=bottom+step*i
    while(j<profile.length-1&&profile[j][0]<h)j++
    const [a,x]=profile[j-1],[b,y]=profile[j]
    r[i]=Math.max(0,mix(x,y,clamp((h-a)/(b-a||1)))-.00035)
  }
  const radius=h=>{
    if(h<bottom||h>=tip)return 0
    const x=(h-bottom)/step,i=Math.min(rows-1,x|0)
    return mix(r[i],r[i+1],x-i)
  }
  // Areas share one constant slice thickness, which cancels out.
  const volume=(ny,nx,h)=>{
    let sum=0
    for(let i=0;i<rows;i++){
      const R=(r[i]+r[i+1])*.5,d=h-(bottom+step*(i+.5))*ny
      if(d>=nx*R)continue
      if(d<=-nx*R){sum+=Math.PI*R*R;continue}
      const f=d/(nx*R)
      sum+=R*R*(Math.acos(f)-f*Math.sqrt(1-f*f))
    }
    return sum
  }
  const air=volume(1,0,.18958)
  for(let k=0;k<levels.length;k++){
    let lo=-.22,hi=.3,a=k*Math.PI/180
    for(let j=0;j<16;j++){
      const m=(lo+hi)*.5
      if(volume(Math.cos(a),Math.sin(a),m)>air)lo=m
      else hi=m
    }
    levels[k]=k?(lo+hi)*.5:.18958
  }
  const axis=new T.Vector3(0,1,0),gravity=axis.clone(),up=axis.clone(),goal=axis.clone(),q=new T.Quaternion()
  const velocity=new T.Vector3(),d=new T.Vector3()
  let level=.18958
  function tick(model,dt,shake){
    model.getWorldQuaternion(q)
    gravity.copy(axis).applyQuaternion(q.invert())
    goal.copy(gravity);goal.x+=shake*.85;goal.normalize()
    velocity.addScaledVector(d.copy(goal).sub(up),dt*116).multiplyScalar(Math.exp(-dt*10))
    up.addScaledVector(velocity,dt).normalize()
    const angle=clamp(Math.acos(clamp(up.y,-1,1))*180/Math.PI,0,109.99),i=angle|0
    level=mix(levels[i],levels[i+1],angle-i)
  }
  // A thin, curved cap. Shoot rays from a point inside the cross section
  // instead of rotating the original circular mouth through the glass wall.
  const g=new T.BufferGeometry(),segments=96,verts=new Float32Array(segments*4*3),indices=[]
  const radial=[0,.76,.967,.994],rises=[0,0,.00027,.00128]
  for(let i=0;i<segments;i++)for(let j=0;j<3;j++){
    const a=i*4+j,b=(i+1)%segments*4+j
    indices.push(a,a+1,b+1,a,b+1,b)
  }
  const pos=new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',pos);g.setIndex(indices)
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.14,0),.13)
  const u=new T.Vector3(),v=new T.Vector3(),c=new T.Vector3(),prev=new T.Vector3()
  function updateCap(){
    if(up.distanceToSquared(prev)<1e-7)return
    prev.copy(up)
    u.set(1,0,0)
    if(Math.abs(up.x)>.85)u.set(0,0,1)
    u.addScaledVector(up,-up.dot(u)).normalize()
    v.crossVectors(up,u)
    // Intersect the plane with the vertical profile in the tilt direction.
    const t=Math.hypot(up.x,up.z)
    c.set(0,level/up.y,0)
    if(t>.006){
      let largest=-1
      for(let i=0;i<rows;i++){
        const y=bottom+i*step,l=(level-up.y*y)/t,w=r[i]*r[i]-l*l
        if(w>largest){largest=w;c.set(up.x*l/t,y,up.z*l/t)}
      }
    }
    for(let i=0;i<segments;i++){
      const a=tau*i/segments
      d.copy(u).multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a))
      let lo=0,hi=.24
      for(let k=0;k<12;k++){
        const s=(lo+hi)*.5,x=c.x+s*d.x,z=c.z+s*d.z,R=radius(c.y+s*d.y)
        if(x*x+z*z<R*R)lo=s
        else hi=s
      }
      for(let j=0;j<4;j++){
        const l=lo*radial[j],h=rises[j]
        pos.setXYZ(i*4+j,c.x+d.x*l+up.x*h,c.y+d.y*l+up.y*h,c.z+d.z*l+up.z*h)
      }
    }
    pos.needsUpdate=true
    g.computeVertexNormals()
  }
  return {up,gravity,tick,radius,updateCap,geo:g,get level(){return level}}
}

// Two little faceted crystals. Both sides have a shallow central ridge so
// their glints change when a current turns them edge-on.
function snowShape(T,needle){
  const xyz=[]
  function vertex(a,r,y=0){return [Math.cos(a)*r,y,Math.sin(a)*r]}
  for(let j=0;j<6;j++){
    const a=tau*j/6,b=a+tau/6,m=(a+b)*.5
    const u=vertex(a,needle?.23:.68),v=vertex(b,needle?.23:.68),tip=vertex(m,1)
    xyz.push(0,.15,0,...tip,...u,0,.15,0,...v,...tip,
             0,-.12,0,...u,...tip,0,-.12,0,...tip,...v)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.computeVertexNormals()
  return geo
}

export function createSnow(T,model,water,material){
  const count=156
  let seed=823
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const sets=[false,true].map(needle=>{
    const mesh=new T.InstancedMesh(snowShape(T,needle),material,count/2)
    mesh.name=needle?'Camphor needles':'Camphor plates'
    mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.134,0),.118);mesh.renderOrder=16
    mesh.raycast=()=>{}
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    model.add(mesh)
    return mesh
  })
  const pieces=Array.from({length:count},(_,i)=>{
    const p=random()*tau,h=.054+random()*.005
    const a=random()*tau,r=Math.sqrt(random())*.038
    return {p,s:.00065+random()**1.35*.00155,rate:.78+random()*.53,spin:random()*tau,
      x:r*Math.cos(a),y:i<9?.08+.065*random():h,z:r*Math.sin(a),
      vx:0,vy:0,vz:0,bed:h,rank:i/count,swim:.074+random()*.076}
  })
  const stamp=new T.Object3D()
  let whirl=0,rain=0,clock=0,airborne=0,high=0
  function stir(strength,sign){
    whirl=clamp(whirl*.4+sign*strength,-1.35,1.35)
    for(const f of pieces){
      const v=strength*(.22+random()*.31)
      f.vx=clamp(f.vx*.45-f.z*sign*3.1+Math.cos(f.p)*.07,-.23,.23)
      f.vz=clamp(f.vz*.45+f.x*sign*3.1+Math.sin(f.p)*.07,-.23,.23)
      f.vy=clamp(f.vy*.2+(f.y>.134?-.45:1)*v,-.23,.56)
    }
  }
  function tick(dt,wet,paint){
    clock+=dt
    rain+=(Number(wet)-rain)*(1-Math.exp(-dt*.77))
    const {gravity:G,up:N,level}=water
    const shear=whirl*=Math.exp(-dt*1.72)
    const drag=1-Math.exp(-dt*5.9)
    airborne=high=0
    for(let i=0;i<count;i++){
      const f=pieces[i],phase=f.p+clock*f.rate
      const flow=shear*(4.6+28*(f.y-.06))
      const lift=clamp((.066+.48*rain-f.rank)*19)*Math.max(0,G.y)
      const floatY=f.swim+.008*Math.sin(phase*.94)
      const speed=.015*f.rate
      const drive=lift*(speed+.93*(floatY-f.y))
      const brown=.00145+.003*rain+.024*Math.abs(shear)
      f.vx+=(-G.x*speed-f.z*flow+brown*Math.sin(phase*1.41)-f.vx)*drag
      f.vz+=(-G.z*speed+f.x*flow+brown*Math.cos(phase*1.87)-f.vz)*drag
      f.vy+=(-G.y*speed+drive+brown*Math.sin(phase*1.15)+Math.abs(shear)*(.023+Math.sin(f.p)*.035)-f.vy)*drag
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt
      const head=f.x*N.x+f.y*N.y+f.z*N.z-level+f.s+.0013
      if(head>0){
        f.x-=N.x*head;f.y-=N.y*head;f.z-=N.z*head
        const impact=Math.max(.005,f.vx*N.x+f.vy*N.y+f.vz*N.z)*1.26
        f.vx-=N.x*impact;f.vy-=N.y*impact;f.vz-=N.z*impact
      }
      if(f.y<f.bed){f.y=f.bed;f.vy=Math.abs(f.vy)*.16}
      f.y=Math.min(f.y,.224)
      const R=Math.max(.0001,water.radius(f.y)-f.s-.0015),r2=f.x*f.x+f.z*f.z
      if(r2>R*R){
        const inv=1/Math.sqrt(r2),nx=f.x*inv,nz=f.z*inv
        const b=1.34*Math.max(f.vx*nx+f.vz*nz,0)
        f.x=R*nx;f.z=R*nz;f.vx-=b*nx;f.vz-=b*nz
      }
      // At steep pitch the curved wall can move a flake back through
      // the water plane. Pull it just inside along a segment to the belly.
      // Unlike another normal projection this also clears the narrow neck.
      const limit=level-f.s*Math.max(1,f.rate)-.00055
      const above=f.x*N.x+f.y*N.y+f.z*N.z-limit
      if(above>0){
        const keep=(limit-.09*N.y)/(limit-.09*N.y+above)
        f.x*=keep;f.z*=keep;f.y=.09+(f.y-.09)*keep
      }
      if(f.y>.07)airborne++
      high=Math.max(high,f.y)
      f.spin+=dt*(f.rate+.86*Math.abs(flow)+2.1*Math.abs(f.vy))*clamp((f.y-f.bed)*330)
      if(paint){
        stamp.position.set(f.x,f.y,f.z)
        stamp.rotation.set(f.p+f.spin,phase*.69,f.spin*.69)
        stamp.scale.set(f.s,f.s*.74,f.s*f.rate)
        stamp.updateMatrix()
        sets[i%2].setMatrixAt(i>>1,stamp.matrix)
      }
    }
    if(paint)for(const mesh of sets)mesh.instanceMatrix.needsUpdate=true
  }
  return {tick,stir,stats:()=>({count,airborne,high,rain,whirl}),dispose:()=>sets.forEach(o=>o.dispose())}
}
