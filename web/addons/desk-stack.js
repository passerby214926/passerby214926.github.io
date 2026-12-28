// All distances are metres. The game-box GLB is centred on its bottom face.
// The unblocked edges are +X (reveal in the hand) and +Z (feed the drive).
// Fit the fourth copy into the same 62 mm stack envelope. Only the outer
// jacket changes gauge. Centre the original asymmetric disc in its channel.
export const gauge=.735,discY=(.00695+.01245)*.5*gauge-.00011
const floorY=.7340278,faceY=.01978*gauge
const slot={x:.503,y:.7579,z:-.938}
const smooth=(x,start=0,end=1)=>{
  const a=Math.min(1,Math.max(0,(x-start)/(end-start)))
  return a*a*(3-2*a)
}

// Keep the disc level until its trailing edge clears the sleeve. Then lift
// into the free area in front of the desk and land vertically over the hub.
// Ejection evaluates exactly the same motion with t running backwards.
export function deskDiscPath(home,disc,t){
  const [x,y,z]=home.position
  const rise=smooth(t,.315,.535),drop=smooth(t,.725,1)
  const spread=.182*smooth(t,0,.365)
  const cross=smooth(t,.425,.803)
  const arc=Math.sin(cross*Math.PI)
  const startX=x+Math.sin(home.yaw)*spread
  const startZ=z+Math.cos(home.yaw)*spread
  const level=y+discY
  disc.position.set(
    startX+(slot.x-startX)*cross,
    level+(.872-level)*rise+(slot.y-.872)*drop+.013*arc,
    startZ+(slot.z-startZ)*cross)
  disc.rotation.set(-.115*arc,home.yaw*(1-cross)+.31*arc,.094*arc,'YXZ')
}

// Measured volumes in the same world basis as scene.json. Tray and drawers
// include the entire stroke; music includes the outline of its AO apron.
const furniture={
  drive:[[.42245,.7343,-1.1745],[.58355,.77989,-.99688]],
  tray:[[.43,.75021,-1.156],[.576,.76119,-.85499]],
  mouseAndMat:[[.15455,.73402,-1.15112],[.40738,.795,-.94110]],
  tea:[[.62195,.74375,-1.2593],[.72166,.89542,-1.15959]],
  coaster:[[.60472,.73402,-1.27653],[.73889,.74667,-1.14236]],
  musicbox:[[.79013,.73424,-1.25299],[1.10181,.844,-.98118]],
  cables:[[.28870,.59659,-1.80232],[.59048,.76651,-1.17427]],
  drawers:[[.42534,.05298,-1.45348],[.93383,.65675,-.39579]]
}

export function deskClearance(T,carriers,rows=[]){
  const boxes=carriers.map(o=>new T.Box3().setFromObject(o,true))
  const mm=x=>Math.round(1e7*x)/1e4
  const gap=(a,b)=>{
    const d=['x','y','z'].map(k=>Math.max(a.min[k]-b.max[k],b.min[k]-a.max[k]))
    const m=Math.max(...d)
    return m<=0?m:Math.hypot(...d.map(x=>Math.max(0,x)))
  }
  const distances={}
  for(const [key,[min,max]] of Object.entries(furniture)){
    const b=new T.Box3(new T.Vector3(...min),new T.Vector3(...max))
    distances[key]=mm(Math.min(...boxes.map(a=>gap(a,b))))
  }
  distances.frontEdge=mm(-.8890972-Math.max(...boxes.map(b=>b.max.z)))
  distances.surface=mm(Math.min(...boxes.map(b=>b.min.y))-floorY)
  const seams=boxes.slice(1).map((b,i)=>mm(boxes[i].min.y-b.max.y))
  const pairs=[]
  for(let a=0;a<boxes.length;a++)for(let b=a+1;b<boxes.length;b++){
    pairs.push([rows[a]?.id??a,rows[b]?.id??b,mm(gap(boxes[a],boxes[b]))])
  }
  return {units:'mm',seams,pairs,distances,height:mm(boxes[0].max.y-boxes.at(-1).min.y),
    minimum:Math.min(...seams,...Object.values(distances)),
    bounds:boxes.map(b=>[b.min.toArray().map(mm),b.max.toArray().map(mm)])}
}

// One penumbra on the tabletop and a small clipped contact patch for each
// receiving jacket. Never attach these patches to the inspected object.
function contact(ctx,table){
  const T=ctx.THREE
  const geometry=new T.PlaneGeometry(...(table?[.201,.248]:[.1436,.1886]))
  const uniforms={offset:{value:new T.Vector2()},angle:{value:0},opacity:{value:0}}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,uniforms,
    vertexShader:`
      varying vec2 plane; varying float worldZ;
      void main(){
        plane=vec2(position.x,-position.y);
        vec4 p=modelMatrix*vec4(position,1.);
        worldZ=p.z;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 plane; varying float worldZ;
      uniform vec2 offset;
      uniform float opacity,angle;
      void main(){
        float c=cos(angle),s=sin(angle);
        vec2 local=mat2(c,s,-s,c)*(plane-offset);
        vec2 d=abs(local)-vec2(.072,.0945);
        float edge=length(max(d,vec2(0.)))+min(max(d.x,d.y),0.)-.0015;
        float ao=.63*(1.-smoothstep(-.002,.006,edge))
                 +.37*(1.-smoothstep(-.008,.023,edge));
        gl_FragColor=vec4(.038,.014,.009,ao*opacity*(1.-smoothstep(-.902,-.892,worldZ)));
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.name=table?'DVD stack · tabletop contact':'DVD stack · jacket seam'
  mesh.raycast=()=>{}
  ctx.scene.add(mesh)
  return {
    set(receiver,caster,strength){
      mesh.visible=!!caster&&strength>.001
      if(!mesh.visible)return
      const target=receiver||caster
      const a=target.rotation.y
      mesh.rotation.set(-Math.PI/2,a,0,'YXZ')
      mesh.position.copy(target.position)
      mesh.position.y=table?floorY+.00019:target.position.y+faceY+.000085
      const x=caster.position.x-target.position.x,z=caster.position.z-target.position.z
      uniforms.offset.value.set(x*Math.cos(a)-z*Math.sin(a),z*Math.cos(a)+x*Math.sin(a))
      uniforms.angle.value=caster.rotation.y-a
      uniforms.opacity.value=strength*(table ? .68 : .37)
    },
    dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}
  }
}

// The public pose uses degrees in discs.json and radians in home(i).
export function createDeskStack(ctx,carriers,rows){
  const {THREE:T}=ctx
  if(!carriers.length||rows.length!==carriers.length)throw Error('游戏盒与摆位数量不一致')
  const homes=carriers.map((root,i)=>{
    const {x,y,z,yaw}=rows[i].pose
    const position=[x,y,z],angle=yaw*Math.PI/180
    root.position.fromArray(position)
    root.rotation.set(0,angle,0)
    root.updateMatrix()
    root.updateWorldMatrix(true,true)
    return {position,yaw:angle}
  })
  const length=homes.length
  const contacts=homes.map((_,i)=>contact(ctx,i===length-1))
  function shadows(out=-1,path=0){
    for(let k=0;k<length;k++){
      // At rest each patch is below case k. After extraction the case
      // immediately above takes over the lower receiver's contact patch.
      const receiver=carriers[k+1]
      const shifted=k===out&&path>=.306
      const caster=carriers[shifted?k-1:k]
      let strength=1
      if(k+1===out)strength=1-smooth(path,0,.085)
      if(k===out){
        strength=shifted?smooth(path,.322,.52):1-smooth(path,0,out ? .27 : .09)
      }
      contacts[k].set(receiver,caster,strength)
    }
  }
  shadows()
  const audit=deskClearance(T,carriers,rows)
  function inspect(i){
    const home=homes[i],row=carriers[i]
    const local=new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(.053,discY,0)
    const pose=new T.Matrix4().makeRotationY(home.yaw).setPosition(...home.position)
    // Raise the upper bundle by 4 mm. The chosen box slides straight towards
    // the player without yawing. Wait for > 214 mm of travel before either
    // raising it or closing the gap. Reverse these operations on return.
    const pitch=i?homes[i-1].position[1]-home.position[1]:0
    function support(path){
      const advance=smooth(path,0,.085)
      const settle=smooth(path,.314,.52)
      const dy=.004*advance*(1-settle)-pitch*settle
      for(let j=0;j<i;j++)carriers[j].position.y=homes[j].position[1]+dy
    }
    return {
      homeMatrix:pose.multiply(local).toArray(),
      exit:i?[0,0,.246]:[0,.122,.078],clearAt:i ? .478 : .32,
      onFrame(dt,h){
        const p=h.path
        if(i&&p<1){
          const lift=smooth(p,.294,.488)*(1-smooth(h.blend,0,.68))
          row.position.y+=.116*lift
          row.updateMatrix()
        }
        support(p)
        shadows(i,p)
        return smooth(h.blend,.06,.93)
      },
      onClose(){support(0);shadows()}
    }
  }
  return {
    home:i=>homes[i],inspect,clearance:audit,
    flight:(i,disc,t)=>deskDiscPath(homes[i],disc,t),
    dispose(){for(const c of contacts)c.dispose()}
  }
}
