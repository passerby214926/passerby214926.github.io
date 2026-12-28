import {printLoader} from './network.js'
import {displayInk} from './addons/display-ink.js?v=8.7b2'
import {textureURL} from './art/hires.js?v=8.7b16'
import * as T from './vendor/three.module.min.js'
// Wall prints have their own CG sources. The personal gallery remains independent.
export const boardWorks=[]
export const original=item=>new URL('./gallery/'+item.raw,import.meta.url).href

const vertexShader=`
varying vec2 st;
varying vec3 world;
void main(){
  st=uv;
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const fragmentShader=`
varying vec2 st;
varying vec3 world;
uniform sampler2D image;
uniform vec4 uvWindow;
uniform vec3 pin;
uniform vec3 field[24];
vec3 irradiance(int offset){
  return mix(mix(field[offset],field[offset+1],st.x),mix(field[offset+2],field[offset+3],st.x),st.y);
}
uniform float night,lamp,crt,gal,highlight,fade;
void main(){
  vec3 ink=texture2D(image,uvWindow.xy+st*uvWindow.zw).rgb;
  vec3 lit=irradiance(0)+mix(irradiance(4),irradiance(8),night);
  lit+=lamp*irradiance(12)+crt*irradiance(16)+gal*irradiance(20);
  vec2 margin=min(st,1.-st)/max(fwidth(st),vec2(.0001));
  float px=min(margin.x,margin.y);
  // Let the photographed pushpin occlude the print, even on a downsampled depth map.
  vec3 ray=normalize(world-cameraPosition);
  float pinDist=length(cross(pin-cameraPosition,ray));
  float mask=smoothstep(.0087,.0136,pinDist);
  float edge=exp(-.23*px);
  // Keep the pigment legible where direct sun and gallery spots overlap.
  vec3 density=pow(max(ink,vec3(0.)),vec3(1.13));
  vec3 c=density*lit/(1.+.29*dot(lit,vec3(.2126,.7152,.0722)));
  c+=vec3(1.,.57,.19)*highlight*(edge*.44+.025);
  gl_FragColor=vec4(c,.89*fade*mask*smoothstep(0.,1.15,px));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function createBoard(scene,meta,light,renderer){
  boardWorks.splice(0,boardWorks.length,...meta.posterCards)
  const [tl,,br,bl]=meta.quads.gallery.map(p=>new T.Vector3(...p))
  const horizontal=br.clone().sub(bl),vertical=tl.clone().sub(bl)
  const right=horizontal.normalize(),up=vertical.normalize()
  const normal=right.clone().cross(up).normalize(),poses=meta.prints
  const sheets=[],textures=new Map(),loader=printLoader(T)
  // Metallic tacks and paper edges follow their exact Blender transforms.
  const pins=new T.InstancedMesh(new T.SphereGeometry(.00982,24,16),new T.ShaderMaterial({
    uniforms:{night:light.night,lamp:light.lamp,gal:light.gal},
    vertexShader:`
      varying vec3 n,p,tint;
      void main(){
        n=normal;
        tint=instanceColor;
        vec4 world=instanceMatrix*vec4(position,1.);
        p=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform float night,lamp,gal;
      varying vec3 n,p,tint;
      void main(){
        vec3 N=normalize(n),V=normalize(cameraPosition-p);
        vec3 L=normalize(vec3(-.48,.71,-.59));
        float key=max(0.,dot(N,L));
        float gloss=pow(max(dot(N,normalize(V+L)),0.),44.);
        vec3 c=mix(vec3(.94,.66,.51),vec3(.064,.109,.295),night);
        c+=vec3(1.,.71,.44)*(.56*gal+.09*lamp);
        gl_FragColor=vec4(c*(tint*(.26+.66*key)+gloss*1.5),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }),poses.length)
  pins.count=0
  const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  for(const [index,pose] of poses.entries()){
    const {width:w,height:h,angle,lift,irradiance}=pose
    const item=boardWorks.find(x=>x.id===pose.id)
    if(!item)continue
    const center=new T.Vector3(...pose.center),pin=new T.Vector3(...pose.pin)
    pins.setMatrixAt(pins.count,new T.Matrix4().makeScale(.61,1,1).setPosition(pin))
    pins.setColorAt(pins.count,new T.Color('#'+pose.tint))
    pins.count++
    const field=new Float32Array(irradiance.flat(2))
    const uniforms={image:{value:null},uvWindow:{value:new T.Vector4(...pose.crop)},pin:{value:pin},field:{value:field},
      highlight:{value:0},fade:{value:0},night:light.night,lamp:light.lamp,gal:light.gal,crt:light.crt}
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,
      depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
    const paper=new T.PlaneGeometry(w,h,24,28)
    const {position,uv}=paper.attributes
    for(let i=0;i<position.count;i++){
      const a=uv.getX(i),b=uv.getY(i)
      position.setZ(i,lift*(a**7*(1-b)**6+.54*(1-a)**6*b**6))
    }
    const mesh=new T.Mesh(paper,material)
    mesh.position.copy(center)
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,normal))
    mesh.rotateZ(-angle)
    mesh.name='print-'+index
    mesh.visible=false
    mesh.userData={item,index,legacy:pose.legacy}
    mesh.renderOrder=-1
    scene.add(mesh)
    mesh.updateMatrixWorld()
    sheets.push(mesh)
  }
  if(pins.count)scene.add(pins)
  // Each physical print uses a distinct full-resolution source.
  function load(selected){
    for(const mesh of sheets){
      const item=mesh.userData.item
      if(selected&&selected!==item.id)continue
      if(textures.has(item.id)){
        const current=textures.get(item.id)
        if(!selected||current.image||current.userData.promoted)continue
        current.userData.promoted=true
      }
      const tex=(selected?printLoader(T,'high'):loader).load(textureURL(original(item)),image=>{
        image.colorSpace=T.SRGBColorSpace
        image.anisotropy=anisotropy
        for(const other of sheets){
          if(item!==other.userData.item)continue
          other.material.uniforms.image.value=image
          other.visible=true
        }
      },null,()=>setTimeout(()=>textures.delete(item.id),15000))
      tex.userData.promoted=!!selected; textures.set(item.id,tex)
    }
  }
  function update(hover,selected,ease){
    if(selected&&!selected.visible)load(selected.userData.item.id)
    for(const mesh of sheets){
      if(!mesh.visible)continue
      const {highlight,fade}=mesh.material.uniforms
      highlight.value+=((hover===mesh.name?1:selected===mesh ? .16 : 0)-highlight.value)*ease
      fade.value+=(1-fade.value)*ease
    }
  }
  // Fit the entire cork frame with room for navigation, independent of the
  // viewing distance. Use the same symmetric camera for the desk and board.
  function frame(eye,aspect){
    const center=tl.clone().lerp(br,.5),ray=center.sub(eye)
    const yaw=Math.atan2(ray.x,-ray.z)
    const pitch=Math.atan2(ray.y,Math.hypot(ray.x,ray.z))-.016
    const inverse=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,0,'YXZ')).invert()
    const corners=meta.quads.gallery.map(p=>new T.Vector3(...p).sub(eye).applyQuaternion(inverse))
    const half=Math.max(...corners.map(v=>Math.max(Math.abs(v.y)*1.35,Math.abs(v.x)*1.12/aspect)/-v.z))
    return {yaw,pitch,fov:Math.min(107,2*T.MathUtils.radToDeg(Math.atan(half)))}
  }
  // A landscape print is fitted by its projected width. For a portrait
  // the height usually limits the frame. Include the curled corners.
  function printFov(mesh,yaw,pitch,aspect){
    const inverse=new T.Quaternion().setFromEuler(new T.Euler(pitch,-yaw,0,'YXZ')).invert()
    const lens=new T.Vector3(...meta.origin),point=new T.Vector3()
    const a=mesh.geometry.attributes.position
    let half=0
    for(const i of [0,24,a.count-25,a.count-1]){
      point.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld).sub(lens).applyQuaternion(inverse)
      half=Math.max(half,Math.abs(point.x)*1.27/(-point.z*aspect),Math.abs(point.y)*(aspect<1?1.85:1.61)/(-point.z))
    }
    return T.MathUtils.clamp(2*T.MathUtils.radToDeg(Math.atan(half)),11.5,81)
  }
  return {sheets,load,update,frame,printFov,find:name=>sheets.find(m=>m.name===name)}
}


// The die-cut profiles and gloss are in the Cycles passes. Only the ink
// gets a matched higher-resolution surface when the shelf enters view.
export function shelfInk(scene,meta,light,renderer){
  const loader=printLoader(T,'high')
  let loaded=false,rackLoaded=false
  function add(pose){
    const shape=pose.kind==='badges'?1:0,carton=pose.kind==='console'
    const geometry=new T.PlaneGeometry(pose.width,pose.height)
    const uniforms={image:{value:null},rect:{value:new T.Vector4(...pose.crop)},
      cleanShadow:{value:pose.profile==='kimi'?1:0},roundFace:{value:shape},glint:{value:0},opacity:{value:0},field:{value:new Float32Array(pose.irradiance.flat(2))},
      night:light.night,lamp:light.lamp,gal:light.gal,crt:light.crt}
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
      defines:carton?{JACKET:1}:{}, 
      vertexShader,
      fragmentShader:`
        varying vec2 st;
        uniform sampler2D image;
        uniform vec4 rect;
        uniform vec3 field[24];
        uniform float night,lamp,crt,gal,opacity,roundFace,cleanShadow,glint;
        vec3 lightAt(int i){
          return mix(mix(field[i],field[i+1],st.x),mix(field[i+2],field[i+3],st.x),st.y);
        }
        void main(){
          vec4 ink=texture2D(image,rect.xy+rect.zw*st);
          float mask=mix(1.,1.-smoothstep(.464,.50,length(st-.5)),roundFace);
          float a=opacity*mix(ink.a,smoothstep(.77,.94,ink.a),cleanShadow)*mask;
          if(a<.01)discard;
          vec3 energy=lightAt(0)+mix(lightAt(4),lightAt(8),night)+lamp*lightAt(12)+crt*lightAt(16)+gal*lightAt(20);
          #ifdef JACKET
          // Keep the actual folds, shelf shadows and contact lines from Cycles.
          vec2 d=min(st,1.-st);
          float rim=smoothstep(0.,.059,d.x)*smoothstep(0.,.013,d.y);
          vec3 paper=ink.rgb*energy;
          gl_FragColor=vec4(paper*(1.+.13*glint)+vec3(.11,.061,.021)*glint*(1.-rim),a*(.5+.5*rim));
          #else
          vec3 density=pow(max(ink.rgb,vec3(0.)),vec3(1.19));
          vec3 pigment=max(vec3(0.),mix(vec3(dot(density,vec3(.2126,.7152,.0722))),density,1.12));
          gl_FragColor=vec4(pigment*energy*.69,a);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`})
    const o=new T.Mesh(geometry,material)
    const right=new T.Vector3(...pose.right),up=new T.Vector3(...pose.up)
    o.position.set(...pose.center)
    o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,right.clone().cross(up).normalize()))
    o.renderOrder=-1;o.visible=false;scene.add(o)
    if(carton){
      loader.load(textureURL(pose.file),img=>{
        img.colorSpace=T.SRGBColorSpace
        img.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
        uniforms.image.value=img;o.visible=true
      })
    }else{
      uniforms.image.value=displayInk(pose.file,renderer)
      o.name='Shelf ink · '+pose.hotspot
      o.visible=true
    }
    return uniforms
  }
  const fades=[]
  return (yaw,ease,pitch,hover,taken)=>{
    if(!loaded && Math.sin(yaw)<-.32){
      loaded=true
      for(const pose of meta.display)fades.push([add(pose),pose.kind==='badges' ? .82 : .91,pose.hotspot])
    }
    if(!rackLoaded && Math.sin(yaw)>.65 && pitch<-.065){
      rackLoaded=true
      for(const pose of meta.consoleCases)fades.push([add(pose),.92,'box:'+pose.id])
    }
    for(const [{opacity,glint},limit,id] of fades){
      if(id===taken){opacity.value=0;glint.value=0;continue}
      opacity.value+=(limit-opacity.value)*ease
      if(id)glint.value+=((hover===id?1:0)-glint.value)*ease
    }
  }
}

// The matte and window shadow remain baked. Add only the missing detail of
// the rear print. Sample the same six groups in the original probe basis.
export function bedsideInk(scene,quad,entry,light,probe){
  if(!probe)return ()=>{}
  const [tl,tr,br,bl]=quad.map(p=>new T.Vector3(...p))
  const geometry=new T.PlaneGeometry(tl.distanceTo(tr),tl.distanceTo(bl))
  const right=tr.clone().sub(tl).normalize(),up=tl.clone().sub(bl).normalize()
  const pad=new T.Vector4(...entry.crop)
  const uniforms={image:{value:null},rect:{value:pad},basis:{value:probe.basis},
    slice:{value:0},fade:{value:0},eye:light.eye,maps:light.detailLightMaps,
    night:light.night,lamp:light.lamp,gal:light.gal,crt:light.crt}
  const sheet=new T.Mesh(geometry,new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms,vertexShader,fragmentShader:`
      precision highp sampler2DArray;
      varying vec2 st;
      varying vec3 world;
      uniform sampler2D image;
      uniform sampler2DArray maps;
      uniform vec4 rect;
      uniform mat3 basis;
      uniform vec3 eye;
      uniform float slice,fade,night,lamp,gal,crt;
      vec3 passAt(vec2 p,float i){
        return (exp2(texture(maps,vec3(p,slice+i)).rgb*11.000704)-1.)/128.;
      }
      void main(){
        vec3 h=basis*(world-eye);
        vec2 p=.5+.5*h.xy/h.z;
        vec3 baked=passAt(p,0.)+mix(passAt(p,1.),passAt(p,2.),night)
                    +lamp*passAt(p,3.)+crt*passAt(p,4.)+gal*passAt(p,5.);
        vec2 uv=rect.xy+rect.zw*st;
        vec3 ink=texture(image,uv).rgb;
        vec3 soft=textureLod(image,uv,2.35).rgb;
        vec3 ratio=clamp((ink+.045)/(soft+.045),vec3(.17),vec3(2.65));
        vec2 d=min(st,1.-st);
        float a=fade*smoothstep(.001,.013,min(d.x,d.y));
        gl_FragColor=vec4(baked*ratio,a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}))
  sheet.position.copy(tl).lerp(br,.5)
  sheet.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,right.clone().cross(up)))
  sheet.renderOrder=-1;sheet.visible=false;scene.add(sheet)
  let requested=false
  return (yaw,ease)=>{
    const near=Math.cos(yaw)<-.55 && probe.slot>=0 && probe.fade>0
    uniforms.slice.value=6*Math.max(probe.slot,0)
    if(near&&!requested){
      requested=true
      printLoader(T,'high').load(textureURL(original(entry)),t=>{
        t.colorSpace=T.SRGBColorSpace
        uniforms.image.value=t
      },null,()=>setTimeout(()=>{requested=false},15000))
    }
    sheet.visible=near&&!!uniforms.image.value
    if(sheet.visible)uniforms.fade.value+=(.96*probe.fade-uniforms.fade.value)*ease
    else uniforms.fade.value=0
  }
}
