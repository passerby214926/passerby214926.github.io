// Pencil pivot = bottom face of a shaft in metres. The integrator operates
// in the horizontal cross-section of the baked turned cedar cup's lip.
const field={
  base:[.018,.021,.034],sunset:[1.13,.67,.375],night:[.063,.131,.341],
  lamp:[.54,.267,.122],crt:[.082,.175,.196],gal:[.102,.065,.039]
}
const rim=.0401,diameter=.00855,lipHeight=.87597222-.75595
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function install(room){
  let model,ctx,age=10,taps=0,impacts=0,dead=false,up,axis
  const sticks=[]
  function pulse(){
    const bias=taps++*.81
    age=0
    for(const p of sticks){
      const a=p.phase*3.7+.64*Math.sin(p.phase*2)+bias
      const speed=.169+.055*Math.cos(p.phase*5.4-bias)
      p.u=clamp(p.u+Math.cos(a)*speed,-.263,.263)
      p.v=clamp(p.v+Math.sin(a)*speed,-.263,.263)
    }
    ctx.wake()
  }
  function wall(p){
    const m=Math.hypot(p.x,p.z)
    if(m<=rim)return
    const x=p.x/m,z=p.z/m,normal=p.u*x+p.v*z
    p.x=x*rim;p.z=z*rim
    if(normal>0){
      if(normal>.057)impacts++
      p.u-=x*normal*1.36;p.v-=z*normal*1.36
    }
  }
  function collide(a,b){
    // Check the closest section along the *shared* shaft height, not only
    // the endpoints. Return the normal impulses to the lip coordinates.
    const dx=a.bx-b.bx,dz=a.bz-b.bz
    const sx=a.x-b.x-dx,sz=a.z-b.z-dz
    const t=clamp(-(dx*sx+dz*sz)/(sx*sx+sz*sz+1e-12),.015,Math.min(a.span,b.span))
    const x=dx+t*sx,z=dz+t*sz,m=Math.hypot(x,z)
    if(m>=diameter||m<1e-7)return
    const nx=x/m,nz=z/m,resolve=(diameter-m)*.502/t
    a.x+=resolve*nx;a.z+=resolve*nz
    b.x-=resolve*nx;b.z-=resolve*nz
    const vel=(a.u-b.u)*nx+(a.v-b.v)*nz
    if(vel<0){
      if(vel<-.04)impacts++
      const f=vel*.705
      a.u-=f*nx;a.v-=f*nz;b.u+=f*nx;b.v+=f*nz
    }
  }
  function step(dt){
    for(const p of sticks){
      const k=p.speed*p.speed
      p.u+=dt*((p.x0-p.x)*k-p.drag*p.u)
      p.v+=dt*((p.z0-p.z)*k-p.drag*p.v)
      p.x+=p.u*dt;p.z+=p.v*dt
    }
    for(let pass=0;pass<4;pass++){
      for(let i=0;i<sticks.length;i++)for(let j=i+1;j<sticks.length;j++)collide(sticks[i],sticks[j])
      for(const p of sticks)wall(p)
    }
  }
  function update(dt){
    if(age>=1.27)return
    const n=Math.max(1,Math.ceil(240*dt))
    for(let i=0;i<n;i++)step(dt/n)
    age+=dt
    for(const p of sticks){
      if(age>=1.27){p.x=p.x0;p.z=p.z0;p.u=p.v=0}
      p.obj.quaternion.setFromUnitVectors(up,axis.set(p.x-p.bx,lipHeight,p.z-p.bz).normalize())
    }
    ctx.wake()
  }
  async function init(c){
    ctx=c
    model=await c.loadModel('models/parts/pencils.glb')
    if(dead){c.disposeModel(model);return}
    up=new c.THREE.Vector3(0,1,0);axis=new c.THREE.Vector3()
    for(let i=0;i<13;i++){
      const obj=model.getObjectByName('pencil'+String(i+1).padStart(2,'0'))
      const {bottom:[bx,bz],rim:[x,z],length,phase}=obj.userData
      sticks.push({obj,bx,bz,x,z,x0:x,z0:z,u:0,v:0,phase,span:length/lipHeight,
        speed:19.4+3.7*Math.sin(phase*3.6),drag:9.75+1.4*Math.cos(phase*2)})
    }
    c.applyRoomLighting(model,field)
    c.scene.add(model)
    c.registerPick('pencup',model,{label:'彩铅 · 轻拨',recursive:true})
    room.pencilsAPI={pulse,model,get state(){return {age,taps,impacts,
      moving:age<1.27,radii:sticks.map(p=>Math.hypot(p.x,p.z)),
      positions:sticks.map(p=>[p.x,p.z]),
      offsetsMM:sticks.map(p=>1000*Math.hypot(p.x-p.x0,p.z-p.z0))}}}
  }
  function dispose(){dead=true;if(model)ctx.disposeModel(model);delete room.pencilsAPI}
  return room.registerAddon('pencils',{init,update,dispose})
}
