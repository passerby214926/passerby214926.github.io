import {mergeGeometries} from '../vendor/BufferGeometryUtils.js'

// The neck is fixed to the nightstand. Turn the head around its trunnion,
// leaving the rotor's own (local) shaft and spin angle untouched.
export function faceSeat(ctx,root){
  const T=ctx.THREE,F=3.5/3.6,pi=Math.PI
  const vec=(x,y,z)=>new T.Vector3(x,y,z)
  const data=ctx.meta.animatedParts.fan
  const eye=vec(...ctx.meta.origin),center=vec(...data.bladesPivot),axis=vec(...data.bladesAxis)
  const joint=center.clone().add(vec(0,0,.141*F))
  const dir=eye.clone().sub(joint).normalize()
  const orientation=new T.Quaternion().setFromUnitVectors(axis,dir)
  root.quaternion.copy(orientation)
  root.position.copy(joint).sub(joint.clone().applyQuaternion(orientation))
  const head=new T.Group()
  head.position.copy(center)
  head.name='Kaze · rear cage and motor'
  root.add(head)
  const mat=(name,rgb,metalness,roughness)=>{
    const m=new T.MeshStandardMaterial({color:rgb,metalness,roughness})
    m.name=name
    return m
  }
  const rim=mat('Kaze jade / rear flange',0x286761,.24,.24)
  const nickel=mat('Nickel / rear grille',0x818c89,.68,.355)
  const steel=mat('Kaze nickel / collar',0xaab5b4,.63,.23)
  const shell=mat('Kaze porcelain ABS',0xe8d9c2,.08,.34)
  const jet=mat('Motor vents',0x272f2c,.19,.56)
  const sets=new Map()
  function add(g,m){
    if(!sets.has(m))sets.set(m,[])
    sets.get(m).push(g)
  }
  const hoop=(r,t,z,m)=>add(new T.TorusGeometry(r,t,8,108).translate(0,0,z),m)
  const cyl=(r,z0,z1,m)=>add(new T.CylinderGeometry(r,r,z1-z0,64).rotateX(pi/2).translate(0,0,(z0+z1)/2),m)
  function guardZ(r){return (.007+.072*Math.pow(Math.max(0,1-Math.pow((r-.050)/.207,1.8)),.66))}
  for(let j=0;j<48;j++){
    const path=[]
    for(let k=0;k<=19;k++){
      const t=k/19,r=.050+.207*Math.sin(1.31*t)/Math.sin(1.31)
      const a=2*pi*(j+.31)/48-.157*t+.028*Math.sin(pi*t)
      path.push(vec(r*Math.cos(a),r*Math.sin(a),guardZ(r)))
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(path),22,.00096,6,false),nickel)
  }
  for(const r of [.119,.188,.239])hoop(r,.0015,guardZ(r)+.00257,nickel)
  hoop(.257,.002,.008,rim)
  const profile=[[0,.069],[.051,.069],[.059,.077],[.09,.091],[.1,.103],[.103,.116],
    [.103,.182],[.1,.202],[.074,.222],[.005,.224],[0,.224]]
  add(new T.LatheGeometry(profile.map(([x,z])=>new T.Vector2(x,z)),84).rotateX(pi/2),shell)
  for(let j=0;j<38;j++)add(new T.BoxGeometry(.0024,.003,.032).translate(0,.102,.157).rotateZ(2*pi*j/38),jet)
  cyl(.015,.033,.084,steel);cyl(.054,.067,.086,rim)
  hoop(.103,.0022,.116,rim);hoop(.103,.002,.184,jet)
  hoop(.054,.0012,.068,steel)
  add(new T.CylinderGeometry(.004,.005,.025,24).translate(0,.111,.168),steel)
  add(new T.CylinderGeometry(.009,.012,.012,32).translate(0,.128,.168),rim)
  // Complete the short visible section of the inclined column below the
  // hinge. Its lower sleeve and all of the keys are still in the panorama.
  const toHead=p=>p.sub(joint).applyQuaternion(orientation.clone().invert()).add(joint).sub(center).divideScalar(F)
  const postBottom=toHead(center.clone().add(vec(0,-.437*F,.049*F)))
  const postTop=toHead(center.clone().add(vec(0,-.064*F,.141*F)))
  const postDir=postTop.clone().sub(postBottom).normalize()
  function shaft(r,from,to,m){
    const center=postBottom.clone().addScaledVector(postDir,(from+to)/2)
    const g=new T.CylinderGeometry(r,r,to-from,48)
    add(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),postDir)).translate(...center.toArray()),m)
  }
  shaft(.027,.092,.181,shell);shaft(.018,.155,.374,steel)
  shaft(.030,.097,.105,rim);shaft(.030,.169,.181,rim);shaft(.028,.182,.187,steel)
  shaft(.021,.317,.345,rim)
  const knob=postTop.clone().addScaledVector(postDir,-.041)
  add(new T.SphereGeometry(.041,28,16).translate(...knob.toArray()),rim)
  for(const [m,pieces] of sets){
    const g=mergeGeometries(pieces)
    for(const p of pieces)p.dispose()
    const mesh=new T.Mesh(g,m)
    mesh.name=m.name;mesh.scale.setScalar(F)
    head.add(mesh)
  }
  root.updateMatrixWorld(true)
  const aligned=center.clone().applyMatrix4(root.matrixWorld)
  const proxy=new T.Mesh(new T.CircleGeometry(.249,80),new T.MeshBasicMaterial({side:T.DoubleSide}))
  proxy.position.copy(aligned).addScaledVector(dir,.131)
  proxy.quaternion.setFromUnitVectors(vec(0,0,1),dir)
  // The hub and grille share this disk. The original foot and neck remain
  // clickable via their separate, measured quads.
  ctx.registerPick('fan',proxy,{label:'电风扇 · 开关',onClick:()=>ctx.partAPI.toggle('fan')})
  const stem=ctx.meta.hitSurfaces.fan
  const foot=ctx.registerHotspot('fan',{label:'电风扇 · 开关',quad:stem[1],onClick:()=>ctx.partAPI.toggle('fan')})
  ctx.registerHotspot('fanStem',{label:'电风扇 · 开关',quad:stem[0],onClick:()=>ctx.partAPI.toggle('fan')})
  root.userData.sightline={joint:joint.toArray(),center:aligned.toArray(),direction:dir.toArray()}
  ctx.lightUniforms.seatedFan.value=1
  return ()=>{ctx.lightUniforms.seatedFan.value=0;proxy.geometry.dispose();proxy.material.dispose();foot()}
}

