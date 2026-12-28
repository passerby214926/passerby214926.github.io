import {layout,shuffle} from './puzzle-pieces.js?v=8.7b13'

export const sizes=[[3,4],[4,6],[6,8]]
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
export const smooth=v=>clamp(v)**2*(3-2*clamp(v))
const prefix='natsukage.puzzle.3d.v1/'
export function load(key){
  try{return JSON.parse(localStorage.getItem(prefix+key))}catch{return null}
}
export function save(key,data){
  try{localStorage.setItem(prefix+key,JSON.stringify(data));return true}catch{return false}
}
export function dimensions(aspect,level){
  const [rows,cols]=aspect<1?sizes[level].slice().reverse():sizes[level]
  const height=Math.min(.255,.276/aspect)
  return {width:height*aspect,height,rows,cols}
}

// All group offsets are relative to the top-left corner of the image.
// A locked group has precisely zero offset. Persist free group centres
// as fractions of the viewport so rotation and reload don't lose a joint.
export function session(spec,kit,prior){
  const {rows,cols,width,height,seed}=spec
  const {pieces}=kit
  let L,groups=[],order=0
  const game={seed,won:false,ms:0,started:false,best:0}
  const pos=id=>[(id%cols+.5)*L.cw-L.bw/2,(Math.floor(id/cols)+.5)*L.ch-L.bh/2]
  function bounds(g){
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(const id of g.ids){
      const [x,y]=pos(id)
      x0=Math.min(x0,x);x1=Math.max(x1,x)
      y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    return {x0,x1,y0,y1,x:(x0+x1)/2,y:(y0+y1)/2}
  }
  function limit(g){
    const b=bounds(g),mx=(L.screenW-L.cw)/2-L.pad-3,my=(L.screenH-L.ch)/2-L.pad-3
    g.x=clamp(g.x,-mx-b.x0,mx-b.x1);g.y=clamp(g.y,-my-b.y0,my-b.y1)
  }
  function snapshot(){
    return {...game,shape:[rows,cols],aspect:L.screenW/L.screenH,groups:groups.map(g=>{
      const b=bounds(g)
      return {ids:g.ids,locked:g.locked,x:(g.x+b.x)/L.screenW,y:(g.y+b.y)/L.screenH}
    })}
  }
  function valid(entry){
    if(!entry||entry.shape?.[0]!==rows||entry.shape?.[1]!==cols||!Array.isArray(entry.groups))return false
    const ids=entry.groups.flatMap(g=>g?.ids||[])
    return ids.length===pieces.length&&new Set(ids).size===pieces.length&&
      ids.every(id=>Number.isInteger(id)&&!!pieces[id])&&entry.groups.every(g=>
        Array.isArray(g.ids)&&g.ids.length&&Number.isFinite(g.x)&&Number.isFinite(g.y))
  }
  function fit(w,h){
    if(L?.screenW===w&&L.screenH===h)return false
    const old=L?snapshot():prior
    const dx=Math.min(32,w*.021),dy=Math.min(58,h*.078)
    const next=layout(w-2*dx,h-2*dy,width/height,rows,cols,1)
    if(!next)return false
    L={...next,screenW:w,screenH:h,x:(w-next.bw)*.5,y:(h-next.bh)*.5,metres:width/next.bw}
    if(valid(old)){
      game.ms=Math.max(0,Number(old.ms)||0);game.started=!!old.started;game.best=Number(old.best)||0
      groups=old.groups.map(g=>{
        const b=bounds(g),r={ids:[...g.ids],locked:!!g.locked,x:0,y:0}
        if(!g.locked){r.x=g.x*w-b.x;r.y=g.y*h-b.y;limit(r)}
        return r
      })
      game.won=groups.every(g=>g.locked)
      if(!game.won&&Math.abs(Math.log(old.aspect*h/w))>.13)organize()
    }else{
      groups=pieces.map(p=>({ids:[p.id],x:0,y:0,locked:false}))
      organize()
    }
    return true
  }
  function organize(){
    const slots=shuffle(L.slots.map(([x,y])=>[x+L.cw*.5-L.width*.5,y+L.ch*.5-L.height*.5]),seed+order++)
    const fixed=groups.filter(g=>!g.locked&&g.ids.length>1)
    if(fixed.length){
      for(const slot of slots){
        slot[2]=Infinity
        for(const g of fixed)for(const id of g.ids){
          const [x,y]=pos(id)
          slot[2]=Math.min(slot[2],Math.hypot((x+g.x-slot[0])/L.cw,(y+g.y-slot[1])/L.ch))
        }
      }
      slots.sort((a,b)=>b[2]-a[2])
    }
    for(const g of groups)if(!g.locked&&g.ids.length===1){
      const [x,y]=pos(g.ids[0]),slot=slots.shift()
      g.x=slot[0]-x;g.y=slot[1]-y
    }
  }
  function seat(g){
    const distance=clamp(L.unit*.235,9,32)
    if(Math.hypot(g.x,g.y)<distance){g.x=g.y=0;g.locked=true}
    let joined=false
    for(;;){
      const near=new Set(g.ids.flatMap(i=>pieces[i].neighbours))
      const gap=h=>Math.hypot(h.x-g.x,h.y-g.y)
      const hit=groups.filter(h=>h!==g&&(!g.locked||h.locked)&&gap(h)<distance&&h.ids.some(i=>near.has(i)))
        .sort((a,b)=>gap(a)-gap(b))[0]
      if(!hit)break
      if(hit.locked||!joined){g.x=hit.x;g.y=hit.y}
      g.locked||=hit.locked
      g.ids.push(...hit.ids);groups.splice(groups.indexOf(hit),1)
      joined=true
    }
    if(g.ids.length===pieces.length){g.x=g.y=0;g.locked=true}
    if(!g.locked)limit(g)
    game.won=groups.every(h=>h.locked)
    return joined||g.locked
  }
  return {game,snapshot,fit,pos,organize,seat,limit,
    get groups(){return groups},get L(){return L},
    get pinned(){return groups.reduce((n,g)=>n+(g.locked?g.ids.length:0),0)}
  }
}

// A seeded shuffle plus conservative *rotated* tile bounds. Candidates
// touching a lower layer rest on its top rather than cutting through it.
export const restPose={yaw:-1.31,x:.052,z:.019}
export function scatter(kit,spec){
  let seed=spec.seed>>>0
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const result=[]
  for(const p of kit.pieces){
    const geom=p.mesh.geometry
    geom.computeBoundingBox()
    const {min,max}=geom.boundingBox
    let best,cost=Infinity
    for(let j=0;j<96;j++){
      const angle=(random()-.5)*1.45+(random()<.18?Math.PI:0)
      const co=Math.cos(angle),si=Math.sin(angle)
      const a=(max.x-min.x)*.5,b=(max.y-min.y)*.5
      const hw=Math.abs(co)*a+Math.abs(si)*b,hh=Math.abs(co)*b+Math.abs(si)*a
      const u=(random()-.5)*(.305-hw*2)+.05,v=(random()-.5)*(.35-hh*2)-.025
      let depth=0
      for(const t of result)if(Math.abs(t.u-u)<t.hw+hw+.0006&&Math.abs(t.v-v)<t.hh+hh+.0006)
        depth=Math.max(depth,t.depth+1)
      const rank=depth*10+Math.hypot(u,v)*2+random()*.21
      if(rank<cost){
        cost=rank
        best={u,v,hw,hh,depth,x:u-((min.x+max.x)*co-(min.y+max.y)*si)/2,
          y:v-((min.x+max.x)*si+(min.y+max.y)*co)/2,z:depth*.00205,angle}
      }
    }
    result.push(best)
  }
  // The completed image faces the seated visitor. Express the floor-aligned
  // scatter in that same tilted carrier without changing the tested bounds.
  const c=Math.cos(-restPose.yaw),s=Math.sin(-restPose.yaw)
  for(const p of result){
    const x=p.x-restPose.x,z=-p.y-restPose.z
    p.x=c*x+s*z;p.y=s*x-c*z;p.angle-=restPose.yaw
  }
  return result
}
