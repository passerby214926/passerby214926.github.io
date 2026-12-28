// Shared by the offline GLB packer and both display bays. Dimensions in mm.
// Local +Z is the front, +X is the open mouth. Distinct, recessed leaves
// replace the four walls of the former rigid cases.
export function cutSleeve({width=315,ep=false,display=false,band=false,windows=[]}={}){
  const R=width/2, sheet=ep?.28:.35, half=ep?1.25:display?1.61:1.46
  const edge=ep?.66:.735, radius=.22, inset=ep?1.91:2.84, bag=.08
  const parts={}
  const smooth=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x))
  const steps=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
  const cuts=ep?[0,.16,.34,.48,.73,1,1.25,1.6,1.9,3,7,14]:[0,.2,.48,.7,1,1.38,1.8,2.25,2.7,4,8,17]
  function axis(a,b){
    const out=[a,b,...steps(-R,R,12),...cuts.flatMap(t=>[-R+radius+t,R-radius-t])]
    return [...new Set(out.filter(x=>x>=a&&x<=b))].sort((x,y)=>x-y)
  }
  const X=axis(-R+radius,R),Y=axis(-R+radius,R-radius)
  const pressed=(x,y)=>Math.min(x+R,R-Math.abs(y))-radius
  function surface(x,y){
    const d=pressed(x,y), roll=smooth(d/(ep?1.55:2.4))
    const score=d<.001?0:.049*Math.exp(-(((d-(ep?.48:.7))/.17)**2))
    // Stock is fullest over the label. A flat lead-in at the mouth
    // leaves the pressing a straight, unobstructed extraction path.
    const body=half-(ep?.018:band?.278:display?.216:.117)*smooth(Math.hypot(x,y)/R)
    const lip=ep?1.25:1.345
    const z=body+(lip-body)*smooth((x-R+17)/17)
    return edge+(z-edge)*roll-score
  }
  // Indexed strips; reverse winding for opposing sheets. UV origin here
  // is bottom left. Only the GLB writer flips V for glTF image convention.
  function patch(key,U,V,vertex,rev=false){
    const p=parts[key]??={pos:[],uv:[],index:[],tone:[]}, stride=U.length
    for(let j=0;j<V.length;j++)for(let i=0;i<stride;i++){
      const [x,y,z,u,v,t=1]=vertex(U[i],V[j])
      const k=p.pos.length/3
      p.pos.push(x*.001,y*.001,z*.001);p.uv.push(u,v);p.tone.push(t)
      if(i&&j){
        const a=k-stride-1,b=k-stride,c=k-1
        if(rev)p.index.push(a,c,b,b,c,k)
        else p.index.push(a,b,c,c,b,k)
      }
    }
  }
  const insetY=y=>y-Math.sign(y)*.42*Math.max(0,1-(R-radius-Math.abs(y))/1.4)
  const ix=axis(-R+.64,R),iy=Y.map(insetY)
  const bx=axis(-R+inset,R-.18),by=axis(-R+inset,R-inset)
  for(const s of [1,-1]){
    // Some white EP jackets have die-cut label windows. Leave the actual
    // aperture empty, including on the liner, so it works with a moving disc.
    const hole=windows.includes(s)
    const ring=steps(-3*Math.PI/4,5*Math.PI/4,160)
    function face(key,U,V,vertex,reverse){
      if(!hole)return patch(key,U,V,vertex,reverse)
      const mid=row=>row.filter(x=>Math.abs(x)<R*.7)
      const X0=mid(U),Y0=mid(V)
      for(const part of [U.filter(u=>u<=X0[0]),U.filter(u=>u>=X0.at(-1))])patch(key,part,V,vertex,reverse)
      for(const part of [V.filter(v=>v<=Y0[0]),V.filter(v=>v>=Y0.at(-1))])patch(key,X0,part,vertex,reverse)
      // Join each coarse square grid interval to five circular segments.
      const p=parts[key],r=key==='liner'?46.12:45.5
      const square=[...X0.map(x=>[x,Y0[0]]),...Y0.slice(1).map(y=>[X0.at(-1),y]),
        ...X0.slice(0,-1).reverse().map(x=>[x,Y0.at(-1)]),...Y0.slice(0,-1).reverse().map(y=>[X0[0],y])]
      const outer=p.pos.length/3
      patch(key,square,[0],([x,y])=>vertex(x,y))
      const inner=p.pos.length/3
      patch(key,ring,[0],a=>vertex(r*Math.cos(a),r*Math.sin(a)))
      const tri=(a,b,c)=>reverse?p.index.push(a,c,b):p.index.push(a,b,c)
      for(let k=0;k<square.length-1;k++){
        const o=outer+k,i=inner+5*k
        for(let j=0;j<5;j++)tri(o+(j>=2?1:0),i+j+1,i+j)
        tri(o,o+1,i+2)
      }
    }
    face(s>0?'front':'back',X,Y,(x,y)=>[x,y,s*surface(x,y),.5+s*x/width,.5+y/width,
      .84+.16*smooth(pressed(x,y)/1.8)],s<0)
    face('inside',ix,iy,(x,y)=>[x,y,s*(surface(x,y)-sheet),.5+x/width,.5+y/width],s>0)
    // Card end grain at the mouth. No strip bridges the opening.
    patch('edge',Y,[0,1],(y,t)=>{
      const insideY=insetY(y)
      return [R,t?y:insideY,s*(t?surface(R,y):surface(R,insideY)-sheet),.5+y/width,t]
    },s<0)
    // Inner bag is a pair of 80 micron membranes with a visible cut edge.
    const liner=(x,y,t)=>s*(surface(x,y)-sheet-.01-bag*t)
    for(const t of [0,1])face('liner',bx,by,(x,y)=>[x,y,liner(x,y,t),x/width+.5,y/width+.5],t?s>0:s<0)
    if(hole)for(const [key,r] of [['edge',45.5],['liner',46.12]]){
      patch(key,ring,[1,0],(a,t)=>{
        const x=r*Math.cos(a),y=r*Math.sin(a)
        return [x,y,key==='edge'?s*(surface(x,y)-sheet*t):liner(x,y,t),a/(2*Math.PI)+.375,t]
      },s>0)
    }
    patch('liner',by,[1,0],(y,t)=>[R-.18,y,liner(R-.18,y,t),y/width+.5,t],s<0)
  }
  // Rounded folds continue around the top, spine and foot. Miter the
  // corners so the returns meet without stacking separate box end caps.
  const profile=[...steps(-Math.PI/2,0,4).map(a=>[radius*Math.cos(a),-edge+radius+radius*Math.sin(a)]),
    ...steps(0,Math.PI/2,4).map(a=>[radius*Math.cos(a),edge-radius+radius*Math.sin(a)])]
  for(const s of [-1,1]){
    // Only the two ends of the glued folds close across the mouth.
    const innerZ=surface(R,R-.64)-sheet
    patch('edge',[0,1],profile,(t,[r,z])=>[R,s*(t?R-radius+r:R-.64),t?z:z*innerZ/edge,t,.5+z/(2*edge)],s<0)
    patch('edge',X,profile,(x,[r,z])=>[x-r*(R-x)/(width-radius),s*(R-radius+r),z,.5+x/width,.5+z/(2*edge)],s>0)
    patch('inside',ix,[-1,1],(x,t)=>[x,s*(R-.64),t*(surface(x,R-.64)-sheet),x/width+.5,.5+t*.5],s<0)
  }
  patch('spine',profile,Y,([r,z],y)=>[-R+radius-r,y*(1+r/(R-radius)),z,.5+z/(2*edge),.5+y/width])
  patch('inside',[-1,1],iy,(t,y)=>[-R+.64,y,t*(surface(-R+.64,y)-sheet),.5+t*.5,.5+y/width],true)
  if(band){
    const L=-153.5,B=-110.5, xs=axis(L,B)
    // Fold the 0.25 mm obi tightly over both seams, front to back.
    for(const s of [-1,1]){
      for(const t of [.006,.256])patch('obi',xs,Y,(x,y)=>[x,y,s*(surface(x,y)+t),(x-L)/(B-L),.5+s*y/width],s*(t>.1?1:-1)<0)
      patch('obi',xs,profile,(x,[r,z])=>{
        const offset=(.256/radius)*Math.max(0,Math.abs(z)-edge+radius)
        return [x,s*(R-radius+r*(1+.256/radius)),z+Math.sign(z)*offset,(x-L)/(B-L),s>0?1:0]
      },s>0)
      for(const x of [L,B])patch('obi',Y,[.006,.256],(y,t)=>[x,y,s*(surface(x,y)+t),(x-L)/(B-L),.5+s*y/width],(x===L)===(s>0))
    }
  }
  return {parts,sheet,bag,half,edge,inset}
}
