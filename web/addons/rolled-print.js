// A JIS B2 sheet in local metres. Keep the scan registered to arc length:
// it rolls away underneath, rather than stretching as the lower rail drops.
const TAU=2*Math.PI
const sat=t=>Math.max(0,Math.min(1,t))
const soft=t=>(t=sat(t),t*t*(3-2*t))

const vertex=`
  varying vec2 st;
  varying vec3 pt,eyeN,eyeV;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    pt=position;st=uv;
    eyeV=-p.xyz;
    eyeN=normalMatrix*normal;
    gl_Position=projectionMatrix*p;
  }`
const common=`
  varying vec2 st;
  varying vec3 pt,eyeN,eyeV;
  uniform float night,lamp,crt,gal;
  vec3 room(){
    vec3 ambient=mix(vec3(1.38,1.08,.83),vec3(.275,.386,.686),night);
    return ambient+lamp*vec3(.426,.301,.163)+crt*vec3(.08,.121,.15)+gal*vec3(.12,.102,.079);
  }
  float fib(vec2 p){
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float stripe(float t,float width,float aa){
    return 1.-smoothstep(width-aa,width+aa,abs(t));
  }
  float spec(vec3 N,vec3 V,float focus){
    vec3 reflected=reflect(-V,N);
    float window=dot(normalize(vec3(-.52,.59,.73)),reflected);
    float bulb=dot(normalize(vec3(.76,.25,.56)),reflected);
    return pow(max(0.,window),focus)+.55*lamp*pow(max(0.,bulb),focus*1.5);
  }
`
const output=`
    gl_FragColor=vec4(max(c,vec3(0.)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
const paper=common+`
  uniform sampler2D art;
  uniform vec2 page,imageSpan;
  uniform float cloth;
  varying float face;
  void main(){
    vec3 N=normalize(eyeN),V=normalize(eyeV);
    vec2 pos=page*(st-.5);
    vec2 q=pos/imageSpan+.5;
    vec2 edge=page*.5-abs(pos);
    float aa=clamp(length(fwidth(pos))*.54,.000045,.005);
    float d=min(edge.x,edge.y);
    vec2 artEdge=imageSpan*(.5-abs(q-.5));
    float printArea=smoothstep(-aa,aa,min(artEdge.x,artEdge.y));
    vec4 ink=texture2D(art,clamp(q,0.,1.));
    vec3 stock=mix(vec3(.884,.842,.735),vec3(.753,.702,.599),cloth);
    vec3 albedo=mix(stock,ink.rgb,ink.a*printArea*step(.5,face));
    // The back is warm stock, opaque even for transparent scans.
    if(face<-.5)albedo*=vec3(.91,.892,.86);
    if(abs(face)<.5)albedo*=vec3(.73,.65,.58);
    float thread=1.-smoothstep(.00016,.00097,aa);
    vec2 loom=cos(pos*vec2(9141.,11418.));
    float tooth=fib(floor(pos*3300.))-.5;
    albedo*=1.+thread*(.083*tooth+cloth*.037*(loom.x+loom.y));
    float inner=stripe(d-.0052,.00059,aa);
    float stitch=stripe(d-.0037,.00039,aa);
    float seam=mix(pos.y,pos.x,step(edge.y,edge.x));
    float dash=1.-smoothstep(.001,.00138,abs(mod(seam,.003)-.0015));
    float hems=1.-smoothstep(.0048,.0058,d);
    albedo*=1.-cloth*(.29*inner+.39*stitch*dash+.091*hems);
    albedo*=1.+cloth*.24*stripe(d-.0041,.00045,aa);
    float fluff=fib(floor(pos*vec2(520.,275.)))-.5;
    albedo*=1.+(.008+.023*cloth)*fluff;
    float ndv=max(.0,dot(N,V));
    float wash=dot(N,normalize(vec3(-.50,.51,.89)));
    float direct=.405+.764*max(.0,wash)+.089*ndv;
    float gradient=1.+.094*st.y-.087*st.x;
    float edgeAO=exp(-max(0.,edge.y)*167.);
    float glaze=spec(N,V,mix(21.,12.,cloth))*(.076-.039*cloth);
    vec3 sun=room();
    vec3 c=albedo*sun*direct*gradient*(1.-.46*cloth*edgeAO);
    c+=sun*(glaze+.095*pow(1.-clamp(ndv,0.,1.),3.5))*mix(.84,1.,ndv);
  `+output

const fittings=common+`
  uniform int finish;
  uniform float halfWidth;
  void main(){
    vec3 N=normalize(eyeN),V=normalize(eyeV);
    float ao=.49+.64*max(0.,dot(N,normalize(vec3(-.33,.64,.91))));
    float trim=abs(pt.x)-halfWidth;
    float metal=finish==1?1.:0.;
    float grain=pt.z*930.+pt.y*350.+.3*sin(pt.x*52.)+sin(pt.x*18.+pt.z*218.);
    vec3 pigment=vec3(.179,.061,.022)*(.93+.27*cos(grain)+.074*sin(grain*4.5));
    if(finish==0){
      metal=max(step(.003,trim)*(1.-step(.0063,trim)),step(.0146,trim));
      pigment*=1.-.39*stripe(trim-.0086,.00058,.00025);
    }
    if(finish==2){
      pigment=vec3(.264,.147,.056)*(.90+.22*sin(1927.*st.x+19.*st.y));
    }
    if(finish==3){
      float grainR=length(pt.yz);
      pigment=vec3(.742,.636,.469)*(.81+.19*sin(212.*grainR));
      ao*=.83;
    }
    vec3 sun=room();
    float polish=pow(max(0.,dot(reflect(-V,N),normalize(vec3(-.058,.56,.88)))),21.);
    vec3 c=sun*pigment*ao+sun*(.012+.062*spec(N,V,34.)+.154*polish)*max(0.,N.z);
    float highlight=pow(.5+.5*cos(11.*dot(reflect(-V,N),vec3(.13,.84,.31))),5.);
    c=mix(c,vec3(.79,.51,.203)*sun*(.154+.29*ao+.8*highlight+1.13*spec(N,V,33.)),metal);
  `+output

// Dowel made from a turned profile with brass collars and lacquered stops.
function spindle(T,w){
  const h=w*.5,steps=36
  const side=[[0,.0105],[.002,.0105],[.0028,.0112],[.0035,.0117],[.0056,.0117],
    [.0063,.0112],[.007,.0105],[.008,.0105],[.0087,.00995],[.0091,.0106],
    [.0104,.0124],[.0123,.0129],[.0139,.0124],[.0148,.0114],[.0165,.0102],
    [.0176,.0085],[.0181,.0058],[.0181,.00001]]
  const profile=[...side.slice().reverse().map(([x,r])=>[-h-x,r]),...side.map(([x,r])=>[h+x,r])]
  const p=[],uv=[],ix=[]
  for(let j=0;j<profile.length;j++){
    const [x,r]=profile[j]
    for(let k=0;k<steps;k++){
      const a=k*TAU/steps
      p.push(x,r*Math.cos(a),r*Math.sin(a));uv.push(x/w+.5,k/steps)
      if(j){
        const i=(j-1)*steps+k,n=(j-1)*steps+(k+1)%steps
        ix.push(i,n,i+steps,n,n+steps,i+steps)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix);g.computeVertexNormals()
  return g
}

// Two separate surfaces and four closed selvedges. The reverse has its own
// normals and receives no colour from the artwork, even inside the roll.
function clothGrid(T,nx,ny){
  const W=nx+1,n=W*(ny+1),count=2*n+4*(W+ny+1)
  const p=new Float32Array(count*3),nm=new Float32Array(count*3)
  const uv=new Float32Array(count*2),face=new Float32Array(count)
  const ix=[],rims=[]
  for(let j=0;j<=ny;j++)for(let i=0;i<W;i++){
    const k=j*W+i
    uv[k*2]=uv[(k+n)*2]=i/nx
    face[k]=1;face[k+n]=-1
    if(i&&j){
      const a=k-W-1,b=k-W,c=k-1,d=k
      ix.push(a,c,b,b,c,d,a+n,b+n,c+n,b+n,d+n,c+n)
    }
  }
  let next=n*2
  for(const [start,step,steps] of [[0,1,nx],[nx,W,ny],[n-1,-1,nx],[n-W,-W,ny]]){
    for(let i=0;i<=steps;i++){
      const v=start+i*step,b=next
      rims.push([v,b,i===steps?-1:1,step]);next+=2
      if(i)ix.push(b-2,b,b-1,b-1,b,b+1)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array,size] of [['position',p,3],['normal',nm,3],['uv',uv,2],['surface',face,1]]){
    const a=new T.BufferAttribute(array,size)
    if(name!=='surface')a.setUsage(T.DynamicDrawUsage)
    g.setAttribute(name,a)
  }
  g.setIndex(ix)
  function finish(thickness){
    for(let j=0;j<=ny;j++)for(let i=0;i<W;i++){
      const v=j*W+i,k=v*3,l=i?k-3:k,r=i<nx?k+3:k,t=j?k-3*W:k,b=j<ny?k+3*W:k
      const ux=p[r]-p[l],uy=p[r+1]-p[l+1],uz=p[r+2]-p[l+2]
      const vx=p[b]-p[t],vy=p[b+1]-p[t+1],vz=p[b+2]-p[t+2]
      const x=vy*uz-vz*uy,y=vz*ux-vx*uz,z=vx*uy-vy*ux
      const inv=1/Math.sqrt(x*x+y*y+z*z+1e-24)
      nm[k]=x*inv;nm[k+1]=y*inv;nm[k+2]=z*inv
      for(let a=k;a<k+3;a++){
        nm[a+3*n]=-nm[a]
        p[a+3*n]=p[a]-nm[a]*thickness
      }
      uv[(v+n)*2+1]=uv[v*2+1]
    }
    for(const [v,b,d,s] of rims){
      const a=v*3,k=(v+s*d)*3
      // Normal of the outer paper edge, orthogonal to both page and tangent.
      const tx=(p[k]-p[a])*d,ty=(p[k+1]-p[a+1])*d,tz=(p[k+2]-p[a+2])*d
      const x=nm[a+1]*tz-nm[a+2]*ty,y=nm[a+2]*tx-nm[a]*tz,z=nm[a]*ty-nm[a+1]*tx
      const inv=1/Math.sqrt(x*x+y*y+z*z+1e-24)
      for(let u=0;u<2;u++){
        const m=(b+u)*3,o=a+3*u*n
        p[m]=p[o];p[m+1]=p[o+1];p[m+2]=p[o+2]
        nm[m]=x*inv;nm[m+1]=y*inv;nm[m+2]=z*inv
        uv[(b+u)*2]=uv[2*v];uv[(b+u)*2+1]=uv[2*v+1]
      }
    }
    for(const a of ['position','normal','uv'])g.attributes[a].needsUpdate=true
    g.boundingBox=g.boundingSphere=null
  }
  return {p,uv,g,finish}
}

export function makePrint(T,texture,kind,lights={}){
  const woven=kind==='tapestry'
  const src=texture.image
  const aspect=(src.naturalWidth||src.width)/(src.naturalHeight||src.height)
  const w=aspect>1?.728:.515,h=aspect>1?.515:.728
  const margin=woven?.009:.0065
  const span=Math.min(w-2*margin,(h-2*margin)*aspect)
  const head=woven?.096:0,foot=woven?.0129:0
  const width=w+(woven?.0362:0),height=h+head+foot
  const top=height*.5-head
  const root=new T.Group()
  root.name=woven?'B2 · hanging scroll':'B2 · art paper'
  const materialSet=new Set(),geoSet=new Set()
  const power={}
  for(const name of ['night','lamp','crt','gal'])power[name]=lights[name]||{value:0}
  const finishes=[]
  function finish(index){
    if(!finishes[index])finishes[index]=new T.ShaderMaterial({uniforms:{...power,
      finish:{value:index},halfWidth:{value:w*.5}},vertexShader:vertex,
      fragmentShader:fittings,side:index===3?T.DoubleSide:T.FrontSide})
    return finishes[index]
  }
  function add(name,g,m,parent=root){
    const mesh=new T.Mesh(g,m);mesh.name=name;parent.add(mesh)
    geoSet.add(g);materialSet.add(m)
    return mesh
  }
  const nx=48,flatRows=40,coilRows=56
  const {g,p,uv,finish:complete}=clothGrid(T,nx,flatRows+coilRows)
  const sheet=new T.ShaderMaterial({
    uniforms:{...power,art:{value:texture},page:{value:new T.Vector2(w,h)},
      imageSpan:{value:new T.Vector2(span,span/aspect)},cloth:{value:woven?1:0}},
    vertexShader:'attribute float surface;varying float face;\n'+vertex.replace('pt=position;','pt=position;face=surface;'),
    fragmentShader:paper
  })
  const membrane=add('B2 · printed face, binding and lining',g,sheet)
  membrane.frustumCulled=false
  const roll=new T.Group()
  roll.name='Lower roll';root.add(roll)
  const core=woven?.01055:.009
  const thickness=woven?.00051:.000235
  const wall=woven?.000428:.000185
  let spindleBottom,lining,ends
  if(woven){
    const geo=spindle(T,w)
    const upper=add('Top · turned walnut',geo,finish(0))
    upper.position.set(0,top+.005,-.0085)
    spindleBottom=add('Foot · turned walnut',geo,finish(0),roll)
    const ringGeo=new T.TorusGeometry(.0107,.00145,7,36)
    const headY=top+head-.0079
    const link=add('Hanging loop',new T.TorusGeometry(.0066,.0013,8,32),finish(1))
    link.position.set(0,headY,-.008)
    for(const side of [-1,1]){
      const x=side*(w*.5-.019)
      const points=[]
      for(let j=0;j<7;j++){
        const t=j/6
        points.push(new T.Vector3(x*(1-t)+side*.003*t,
          top+.0158+(headY-top-.0205)*t-.0045*Math.sin(Math.PI*t),
          -.008+.0016*Math.sin(Math.PI*t)))
      }
      const cord=new T.CatmullRomCurve3(points)
      add('Braided suspension',new T.TubeGeometry(cord,26,.00129,7,false),finish(2))
      for(const dx of [-.0014,.0014]){
        const tie=add('Cord knot',ringGeo,finish(2))
        tie.rotation.y=Math.PI*.5;tie.position.set(x+dx,top+.005,-.0085)
      }
    }
  }else{
    lining=add('Inside of paper roll',new T.CylinderGeometry(core,core,w-.00045,42,1,true),finish(3),roll)
    lining.rotation.z=Math.PI*.5
    ends=[-1,1].map(sign=>{
      const g=new T.RingGeometry(1,2,48)
      const edge=add('Wound paper edge',g,finish(3),roll)
      edge.rotation.y=sign*Math.PI*.5
      edge.position.x=sign*(w/2-.00014)
      return edge
    })
  }
  let last=-1,tick=-1,disposed=false
  const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  function update(reveal,time=0,wind){
    if(disposed)return
    const show=sat(reveal),stamp=woven&&!reduced?Math.floor(time*30):0
    if(last===show&&stamp===tick)return
    last=show;tick=stamp
    const idle=stamp/30
    const flatMin=woven?.029:.015
    const curl=woven?.00042:.024
    const flat=flatMin+(h-flatMin-curl)*show
    const remain=h-flat
    // Conservation of cross-sectional area gives the outside winding radius.
    const rad=Math.sqrt(core*core+thickness*remain/Math.PI)
      +(woven?0:.035*soft((show-.826)/.174))
    const len=Math.min(remain,TAU*(rad-thickness*.65))
    const angle=len/(rad-thickness*.65)
    const y=top-flat
    roll.position.set(0,y,-rad)
    if(woven){
      spindleBottom.rotation.x=(rad-core)*TAU/thickness
    }else{
      lining.visible=remain>TAU*rad
      for(const edge of ends){
        edge.visible=lining.visible
        if(!edge.visible)continue
        const a=edge.geometry.attributes.position
        for(let i=0;i<a.count;i++){
          const r=i<a.count/2?core:rad-thickness*1.14
          const t=TAU*(i%49)/48
          a.setXYZ(i,r*Math.cos(t),r*Math.sin(t),0)
        }
        a.needsUpdate=true
        edge.geometry.boundingSphere=edge.geometry.boundingBox=null
      }
    }
    const scale=soft(show/.45)
    for(let j=0;j<=flatRows+coilRows;j++){
      const f=Math.min(1,j/flatRows)
      const s=Math.max(0,(j-flatRows)/coilRows)
      const phase=angle*s
      const winding=rad-thickness*phase/TAU*1.23
      const sy=top-f*flat-winding*Math.sin(phase)
      const sz=winding*Math.cos(phase)-rad
      const stretch=flat*f+len*s
      const envelope=scale*Math.sin(Math.PI*f)
      const loose=scale*soft((show-.815)/.185)
      for(let i=0;i<=nx;i++){
        const u=i/nx,x=(u-.5)*w,k=j*(nx+1)+i
        let z=sz,dy=0
        if(woven){
          const billow=Math.sin(6.28*u+idle*.94+1.3*f)*.0034+(wind?wind.strength*.014*Math.sin(wind.phase*1.8+u*4-f*3)+wind.drift*.007:0)
          const folds=.00223*Math.sin(x*47.+f*2.8+idle*.36)+.00106*Math.sin(x*88.-f*3.7)
          z+=envelope*(billow+folds+.0054)
          dy=-envelope*(1.-Math.pow(2*u-1,2))*.0025
        }else{
          const edge=Math.pow(Math.abs(2*u-1),9)
          z+=envelope*(.0012*Math.cos(12.*x+f)+.0021)+loose*edge*(-.004+.0014*Math.sin(3*f+u))
          // Slightly more spring at one lower corner, with no distortion of UVs.
          z-=loose*.0041*Math.pow(u,6)*Math.pow(f,6)
        }
        p[3*k]=x;p[3*k+1]=sy+dy;p[3*k+2]=z
        uv[2*k+1]=1.-stretch/h
      }
    }
    complete(wall)
  }
  function dispose(){
    if(disposed)return
    disposed=true;root.removeFromParent()
    for(const g of geoSet)g.dispose()
    for(const m of materialSet)m.dispose()
    sheet.uniforms.art.value=null
  }
  update(0,0)
  return {root,width,height,update,dispose}
}
