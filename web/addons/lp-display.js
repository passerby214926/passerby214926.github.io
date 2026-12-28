import {loadPrint} from '../network.js'
import {cutSleeve} from './lp-paper.js?v=8.7b21.lp3'
import {textureURL} from '../art/hires.js?v=8.7b16'

// The on-shelf index label has a different aspect ratio. Typeset the
// actual 1.47 mm fold separately, at near-isotropic print density.
function foldPrint(T,row){
  const c=document.createElement('canvas')
  c.width=96;c.height=3072
  const g=c.getContext('2d')
  g.fillStyle=row.color;g.fillRect(0,0,c.width,c.height)
  g.translate(48,1536);g.rotate(Math.PI/2)
  g.fillStyle=new T.Color(row.color).getHSL({}).l<.44?'#fff8e6':'#2b2020'
  g.textBaseline='middle';g.textAlign='center'
  g.font='bold 58px Georgia, "Microsoft YaHei", sans-serif'
  g.fillText(row.short,0,1,1100)
  g.font='bold 47px Georgia'
  g.fillText(row.id.slice(-2),-965,0)
  g.fillText(row.catalog,984,0,614)
  for(const x of [-1228,-1216,-689,689,1365,1377])g.fillRect(x,-27,4,54)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return map
}

// The cabinet's rack markers stay fixed. Only the jacket in hand needs
// the full cut sheet, the inner record and the high resolution prints.
export function displaySleeve(ctx,root,{front,back,spine,obi,color,disc=true}){
  const T=ctx.THREE,l=ctx.lightUniforms,lift={value:0}
  const owned=new Set(),pending=[]
  const keep=o=>(owned.add(o),o)
  const prints=new Map()
  function print(url){
    const map=keep(new T.Texture())
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=Math.min(16,ctx.renderer.capabilities.getMaxAnisotropy())
    prints.set(map,url)
    pending.push(loadPrint(T,url,obi?'low':'high',map).then(()=>ctx.wake()))
    return map
  }
  function promote(){
    for(const [map,url] of prints)if(!map.image)
      loadPrint(T,url,'high',map).then(()=>ctx.wake(),()=>ctx.notify('封套暂未载入'))
  }
  const maps={front:print(textureURL(front)),back:print(textureURL(back)),spine:spine&&keep(foldPrint(T,spine)),obi}
  const stock={edge:'#ab9675',spine:color,inside:'#423631',liner:'#776d60',rim:'#15141a'}
  function satin(key){
    const ink=maps[key],bag=key==='liner'
    return keep(new T.ShaderMaterial({
      transparent:bag,opacity:bag?.52:1,depthWrite:!bag,toneMapped:false,
      defines:ink?{INK:1}:{},uniforms:{ink:{value:ink||null},lift,night:l.night,lamp:l.lamp,gal:l.gal,crt:l.crt,
        tint:{value:new T.Color(stock[key]||color)},alpha:{value:bag?.52:1}},
      vertexShader:`
        varying vec2 st;varying vec3 N,V;attribute float density;varying float ao;
        void main(){
          vec4 view=modelViewMatrix*vec4(position,1.);
          N=normalMatrix*normal;V=-view.xyz;st=uv;ao=density;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec2 st;varying vec3 N,V;varying float ao;
        uniform float night,lamp,gal,crt,lift,alpha;
        uniform sampler2D ink;uniform vec3 tint;
        void main(){
          vec3 n=normalize(N),v=normalize(V);
          vec3 paper=tint;
          #ifdef INK
            paper=texture2D(ink,st).rgb;
          #endif
          vec3 shelf=mix(vec3(.214,.103,.057),vec3(.019,.033,.074),night)
            +lamp*vec3(.087,.045,.02)+gal*vec3(.14,.088,.05)+crt*vec3(.008,.017,.024);
          float diffuse=.73+.29*max(0.,dot(n,normalize(vec3(-.46,.62,.82))));
          vec3 hand=diffuse*mix(vec3(1.12,1.04,.985),vec3(.96,1.,1.1),night);
          vec3 light=mix(shelf,hand,smoothstep(.01,.86,lift));
          float grain=fract(52.982*fract(dot(st*1671.,vec2(.06711,.005838))))-.5;
          float sheen=.014*pow(1.-clamp(dot(n,v),0.,1.),3.)+.009*pow(max(dot(n,normalize(vec3(.21,.27,.93))),0.),11.);
          gl_FragColor=vec4((paper*(1.+.023*grain)*ao+sheen)*light,alpha);
          #include <colorspace_fragment>
        }`
    }))
  }
  const {parts}=cutSleeve({display:true,band:!!obi})
  for(const [key,data] of Object.entries(parts)){
    const g=keep(new T.BufferGeometry())
    if(key==='spine'&&spine){
      for(let k=1;k<data.uv.length;k+=2)data.uv[k]=.5+(data.uv[k]-.5)*6.65
    }
    g.setAttribute('position',new T.Float32BufferAttribute(data.pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2))
    g.setAttribute('density',new T.Float32BufferAttribute(data.tone,1))
    g.setIndex(data.index);g.computeVertexNormals()
    const o=new T.Mesh(g,satin(key))
    o.name=key==='obi'?'Paper obi':'Paper jacket / '+key
    root.add(o)
  }
  if(disc){
    const g=keep(new T.CylinderGeometry(.1524,.1524,.00156,128))
    g.setAttribute('density',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1))
    const o=new T.Mesh(g,satin('rim'));o.rotation.x=Math.PI/2
    o.name='Inner pressing';root.add(o)
  }
  return {lift,promote,ready:Promise.all(pending).catch(()=>ctx.notify('封套图读取失败')),
    dispose(){root.clear();for(const o of owned)o.dispose()}}
}
