// All lengths are metres in the crank frame. The existing scoop projects
// 15.36 mm past the pivot. The lip below sits just beyond its depth samples.
const vert=`
 varying vec3 n,v,local;
 void main(){
   vec4 q=modelViewMatrix*vec4(position,1.);
   n=normalMatrix*normal;v=-q.xyz;local=position;
   gl_Position=projectionMatrix*q;
 }
`
const frag=`
 varying vec3 n,v,local;
 uniform vec3 tint;
 uniform float night,lamp,crt,gal,clearCap,exposure;
 float window(vec2 p){
   float pane=1.-smoothstep(.003,.029,max(abs(p.x)-.265,abs(p.y)-.195));
   vec2 mullion=smoothstep(vec2(.006),vec2(.018),abs(p));
   return pane*(.31+.69*mullion.x*mullion.y);
 }
 void main(){
   vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
   vec3 V=normalize(v),R=reflect(-V,N);
   float view=clamp(dot(N,V),0.,1.);
   float fres=pow(1.-view,3.);
   float key=max(0.,dot(N,normalize(vec3(-.55,.8,.58))));
   float sky=window(R.xy+vec2(.42,-.55))*smoothstep(-.1,.22,R.z);
   float glint=pow(max(0.,dot(R,normalize(vec3(.55,.67,.71)))),83.);
   float edge=pow(max(0.,1.-abs(R.x+.856)),24.)*smoothstep(-.26,.3,R.y);
   vec3 shine=mix(vec3(1.,.815,.577),vec3(.34,.54,1.),night);
   vec3 ambient=vec3(.059,.046,.038)+mix(vec3(.89,.64,.46),vec3(.091,.153,.30),night)
     +lamp*vec3(.53,.26,.11)+crt*vec3(.02,.044,.059)+gal*vec3(.06,.048,.028);
   vec3 resin=mix(tint,tint*.12+vec3(.62,.63,.61),clearCap);
   float inside=gl_FrontFacing?1.:.47;
   float falloff=.48+.18*N.y+.55*key+.08*N.z;
   float lip=1.-.28*(1.-smoothstep(.001,.003,abs(local.y)));
   vec3 diffuse=resin*ambient*falloff*inside*lip;
   vec3 spec=shine*(.042+.53*sky+.21*edge+.38*fres+glint*.83)*(.51+.35*lamp+.49*(1.-night));
   float alpha=mix(1.,clamp(.18+.08*key+.58*fres+.52*sky+.63*glint,.17,.93),clearCap);
   gl_FragColor=vec4((diffuse+spec*inside)*exposure,alpha);
   #include <colorspace_fragment>
 }`

export function capsuleHardware(ctx,hand,frame,radius){
  const T=ctx.THREE,bag=new Set()
  const keep=o=>(bag.add(o),o)
  const rack=new T.Group(),ball=new T.Group(),upper=new T.Group(),lower=new T.Group()
  rack.name='Dispenser / porcelain chute'
  ball.name='Capsule / snap joint'
  upper.name='Pearl lid';lower.name='Enamel cup'
  rack.applyMatrix4(frame)
  ctx.scene.add(rack)
  ball.add(lower,upper)
  const mat=(color,roughness=.43,metalness=.05)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}))
  function mesh(parent,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(keep(g),m)
    o.position.set(x,y,z);parent.add(o)
    return o
  }
  function contour(path,w,h,r){
    const x=w*.5,y=h*.5
    return path.moveTo(-x+r,-y).lineTo(x-r,-y).quadraticCurveTo(x,-y,x,-y+r)
      .lineTo(x,y-r).quadraticCurveTo(x,y,x-r,y).lineTo(-x+r,y)
      .quadraticCurveTo(-x,y,-x,y-r).lineTo(-x,-y+r).quadraticCurveTo(-x,-y,-x+r,-y)
  }
  function mould(w,h,r,d,b,hole){
    const section=contour(new T.Shape(),w,h,r)
    if(hole)section.holes.push(contour(new T.Path(),...hole))
    return new T.ExtrudeGeometry(section,{depth:d,bevelEnabled:true,bevelThickness:b,bevelSize:b,
      bevelSegments:4,curveSegments:6}).translate(0,0,-d*.5)
  }
  const blue=mat(0x58b8c4,.25,.19),navy=mat(0x192327,.91,0),felt=mat(0x384a48,.79,0)
  const trim=mat(0xe4cc96,.32,.68),cream=mat(0xfce7bc,.31,.12)
  // A 55 mm clear throat over the old closed lip. A recessed back plate
  // masks the part of the ball still in the chute by ordinary depth testing.
  mesh(rack,mould(.103,.064,.010,.019,.00125,[.092,.058,.009]),blue,0,-.060,.011)
  mesh(rack,mould(.098,.061,.008,.002,.0005),navy,0,-.060,.0177)
  mesh(rack,mould(.102,.004,.0016,.053,.0016),blue,0,-.090,.042)
  mesh(rack,mould(.087,.001,.00044,.044,.00028),felt,0,-.087,.043)
  const rail=mould(.004,.012,.00175,.048,.0011)
  for(const sign of [-1,1])mesh(rack,rail,blue,.048*sign,-.0855,.044)
  mesh(rack,mould(.100,.010,.004,.005,.0016),blue,0,-.085,.069)
  mesh(rack,mould(.053,.0014,.00065,.0007,.00025),trim,0,-.084,.0726)
  // Raised copper wicket. Its arc clears the arriving capsule before it rolls forward.
  const hinge=new T.Group()
  hinge.position.set(0,-.032,.023);rack.add(hinge)
  mesh(hinge,mould(.084,.024,.004,.0019,.00055),felt,0,-.012,0)
  mesh(hinge,mould(.054,.0022,.001,.0017,.00035),trim,0,-.019,.0017)
  const pin=new T.CylinderGeometry(.0017,.0017,.089,20)
  mesh(hinge,pin,trim).rotation.z=Math.PI/2
  const shadow=mesh(rack,new T.PlaneGeometry(.060,.046),keep(new T.ShaderMaterial({
    vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float contact;varying vec2 p;void main(){gl_FragColor=vec4(.03,.012,.008,.75*contact*exp(-4.*dot(p,p)));}',
    uniforms:{contact:{value:0}},transparent:true,depthWrite:false
  })),0,-.08595,.044)
  shadow.rotation.x=-Math.PI/2
  shadow.visible=false
  rack.userData.groupId='gachapon'
  ctx.applyRoomLighting(rack,ctx.meta.animatedParts.gachapon.lighting)
  // Broad reflected window on the enamel shoulders, soft occlusion inside
  // the recess. Use the same six radiance fields as the chrome crank.
  for(const [role,m] of Object.entries({blue,navy,trim,felt})){
    const main=m.onBeforeCompile,tag=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>tag+'/chute/'+role
    m.onBeforeCompile=(s,r)=>{
      main.call(m,s,r)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float side=radians(33.);
        vec3 front=vec3(cos(side),0.,sin(side));
        float v=dot(N,front);
        float centre=max(0.,1.-abs(localInk.x)*18.);
        float top=smoothstep(-.029,.032,localInk.y);
        float slope=dot(N,vec3(.55,.79,-.27));
        vec3 warm=mix(vec3(1.,.82,.6),vec3(.35,.57,.98),roomTime);
        float bright=pow(max(0.,dot(R,normalize(vec3(.67,.59,-.39)))),9.);
        float lobe=exp(-33.*abs(dot(R,vec3(-.54,0.,.84))+.17))*.45;
        float glint=max(0.,slope)*(.36+lobe)+bright+.21*max(0.,N.y);
        float enamel=pow(max(0.,1.-abs(localInk.y-.010)*30.),4.);
        vec3 lacquer=warm*(.13*glint+.035*enamel+.021*centre)*(.28+.72*max(0.,1.-roomTime)+.25*roomLamp);
        `+({
          blue:`outgoingLight*=max(.26,.65+.24*top+.12*centre+.29*N.y);
             outgoingLight+=lacquer+.18*glint*warm*max(0.,1.-v);`,
          trim:`outgoingLight*=.72+.38*centre+.45*N.y;
                outgoingLight+=warm*(.09*glint+.17*bright);`,
          navy:`outgoingLight*=.41+.27*centre+.32*top;
                outgoingLight+=warm*.010*centre*(1.-top);`,
          felt:`outgoingLight*=.44+.56*top;
                outgoingLight+=lacquer*.23;`
        })[role]+'\n#include <opaque_fragment>')
    }
  }
  const light=ctx.lightUniforms,tint={value:new T.Color()},exposure={value:1}
  const rings=new T.Group()
  const groove=mat(0xb26539,.39,.20)
  const line=new T.TorusGeometry(radius-.0002,.00037,8,80)
  const joint=new T.TorusGeometry(radius,.00062,12,88)
  const stud=new T.CylinderGeometry(.0011,.0011,.00078,16)
  const stars=new T.Shape()
  for(let j=0;j<10;j++){
    const a=Math.PI*j/5,r=j%2?.00064:.00148
    stars[j?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  stars.closePath()
  const foil=new T.ShapeGeometry(stars)
  for(const [part,s]of [[lower,-1],[upper,1]]){
    const group=new T.Group()
    rings.add(group)
    const transparent=s>0
    const material=keep(new T.ShaderMaterial({
      uniforms:{night:light.night,lamp:light.lamp,crt:light.crt,gal:light.gal,tint,exposure,clearCap:{value:+transparent}},
      vertexShader:vert,fragmentShader:frag,side:T.DoubleSide,
      transparent,depthWrite:!transparent,toneMapped:false
    }))
    hand.prewarm(material)
    const globe=mesh(part,new T.SphereGeometry(radius,80,36,0,2*Math.PI,s>0?0:Math.PI/2,Math.PI/2),material)
    globe.renderOrder=transparent?7:0
    mesh(group,joint,s>0?cream:groove,0,s*.0006,0).rotation.x=Math.PI/2
    mesh(group,line,trim,0,s*.00265,0).rotation.x=Math.PI/2
    for(const side of [-1,1]){
      const nipple=mesh(group,stud,cream,radius*side,s*.0011,0)
      nipple.rotation.z=side*Math.PI/2
    }
    if(s<0)for(let k=0;k<14;k++){
      const angle=k*Math.PI/7,y=-.0085,h=Math.sqrt((radius+.00011)**2-y*y)
      const star=mesh(group,foil,cream,h*Math.sin(angle),y,h*Math.cos(angle))
      star.rotation.order='YXZ';star.rotation.y=angle;star.rotation.x=Math.asin(-y/radius)
      if(k%2)star.scale.setScalar(.47)
    }
  }
  ctx.applyRoomLighting(rings)
  lower.add(rings.children[0]);upper.add(rings.children[0])
  return {ball,upper,lower,rack,tint,exposure,
    feed(flare,contact,x,z){
      hinge.rotation.x=-1.952*flare
      shadow.position.x=x;shadow.position.z=Math.max(.042,Math.min(.044,z))
      shadow.material.uniforms.contact.value=contact
      shadow.visible=contact>.004
    },
    dispose(){rack.removeFromParent();ball.removeFromParent();for(const o of bag)o.dispose()}
  }
}
