import {createGlassRig} from './orgel-glass.js?v=8.7b19'
import {registerSlide} from './orgel-plates.js?v=8.7b19'

const still=matchMedia('(prefers-reduced-motion: reduce)')
const ease=t=>t*t*(3-2*t)

// The LP's print is already resident in the physical sleeve. Its glTF UVs
// run downwards and its sRGB map is sampled in linear space.
const albumGlass=`
uniform sampler2D artwork,centre;
uniform float labelRadius,emboss,exposure;
void main(){
  vec2 p=at-.5;
  vec2 uv=vec2(at.x,1.-at.y);
  float r=length(p);
  float cut=labelRadius>0.?1.:0.;
  vec3 ink=texture2D(artwork,uv).rgb;
  float aa=max(fwidth(r),.00065);
  if(labelRadius>0.){
    vec3 label=texture2D(centre,.5+(uv-.5)/labelRadius).rgb;
    ink=mix(ink,label,1.-smoothstep(.5*labelRadius-aa,.5*labelRadius+aa,r));
  }
  ink=pow(max(ink,vec3(0.)),vec3(.45455));
  // The minori sleeve is white blind embossing. Deepen only its recesses.
  ink=max(vec3(0.),1.-(1.-ink)*(1.+2.45*emboss));
  float l=dot(ink,vec3(.262,.598,.14));
  float relief=clamp(dot(vec2(-.43,.32),vec2(dFdx(l),dFdy(l))),-.091,.092);
  vec2 q=abs(p)-.44;
  float edge=mix(.06-length(max(q,0.))-min(max(q.x,q.y),0.),.5-r,cut);
  float side=smoothstep(.0,.045,edge);
  float bevel=exp(-abs(edge-.012)*145.);
  float glint=exp(-abs(edge-.023)*325.);
  float sweep=p.x-.32*p.y+.74*cos(clock*.61);
  float flare=exp(-sweep*sweep*110.);
  float veil=sin(p.y*9.+p.x*4.+clock*.75);
  vec3 bronze=mix(vec3(.125,.048,.058),vec3(.086,.062,.156),night);
  vec3 amber=mix(vec3(.83,.49,.18),vec3(.67,.50,.42),night);
  vec3 ivory=mix(vec3(1.,.906,.716),vec3(.92,.875,.89),night);
  float silver=pow(l,1.5);
  vec3 metal=mix(bronze,amber,smoothstep(.0,.6,silver));
  metal=mix(metal,ivory,smoothstep(.47,1.,silver));
  vec3 color=mix(ink,metal,.37+.095*lamp-.05*night);
  vec3 light=gold();
  color+=light*(.022+.064*flare+relief+.008*veil+.012*beat);
  color=mix(color,ivory,clamp(.48*bevel+.22*glint,0.,1.));
  float opacity=side*(.85+.095*(1.-l)+.021*veil)+.46*bevel;
  opacity*=mix(1.,smoothstep(.019-aa,.019+aa,r),cut);
  float develop=smoothstep(-.24,.18,1.44*exposure-at.y-.20);
  gl_FragColor=vec4(min(color,vec3(.998,.96,.96)),min(1.,opacity)*burn*develop);
}`

// Three 7-inch window sleeves use the illustrated pressing as their cover
// in the catalogue. Borrow the same A-side art and its separate centre print.
export function albumPrint(record){
  const id=record.data.id
  if(/^TRINO-0[123]$/.test(id)){
    const pressing=record.bodies.find(layer=>layer.mat.userData.surface==='vinyl')
    if(pressing?.original&&record.paper?.original){
      const geometry=record.paper.node.geometry
      if(!geometry.boundingBox)geometry.computeBoundingBox()
      return {map:pressing.original,label:record.paper.original,
        radius:geometry.boundingBox.max.x*2/record.diameter}
    }
  }
  let front
  record.sleeve.traverse(o=>{
    const m=o.material
    if(m?.map&&m.userData.ink==='front')front=m.map
  })
  return front?{map:front,emboss:id==='LOCAL-MINORI'}:null
}

// All distances are measured from the turntable spindle, in metres.
// One optical assembly for the deck, never one per record or per song.
export function createAlbumProjection(ctx,room){
  const anchor=ctx.meta.vinylTurntable.discCenter
  let rig,art,cover,register,beam,aura,emitter,inverse
  let source=null,exposure=0,pulse=0,average=0,delay=0,angle=0
  function mount(){
    rig=createGlassRig(ctx,anchor,'Vinyl')
    const {origin,sheet,u,shader,tex}=rig
    inverse=origin.quaternion.clone().invert()
    emitter=sheet('reflected light',.22,.22,.015,shader(rig.lampGlass,u,true),0,12)
    emitter.rotation.x=-Math.PI/2
    beam=sheet('light cone',.49,.38,.185,shader(rig.beam,u,true),-.016,13)
    aura=sheet('penumbra',.62,.52,.303,shader(rig.penumbra,u),-.056,12)
    register=sheet('brass register',.308,.308,.108,shader(rig.ring,{
      ...u,notes:{value:0},seal:{value:tex(registerSlide(false))}
    },true),0,14)
    register.rotation.order='YXZ'
    register.rotation.x=-1.53
    art={...u,artwork:{value:null},centre:{value:null},labelRadius:{value:0},
      emboss:{value:0},exposure:{value:0}}
    cover=sheet('album glass',.294,.294,.302,shader(albumGlass,art),0,16)
    cover.rotation.order='YXZ'
    cover.rotation.x=-.118
    const dust=rig.dust()
    dust.scale.set(1.46,1.73,1.18)
  }
  function clear(){
    source=null;exposure=pulse=average=delay=angle=0
    if(!rig)return
    rig.origin.visible=false
    rig.u.burn.value=0
    // Textures belong to the GLB. Never dispose them from the projector.
    art.artwork.value=art.centre.value=null
  }
  function update(dt,record,level){
    const audio=ctx.player.state
    const ownsDeck=record?.print&&record.data.id===audio.recordId&&
      !audio.videoPlaying&&!ctx.player.orgel
    // Maintain continuity across short gaps between tracks on one album.
    delay=ownsDeck&&record===source&&audio.loading?delay+dt:0
    const lit=ownsDeck&&((!audio.paused&&!audio.loading)||(delay>0&&delay<.4))
    if(lit&&record!==source){
      if(!rig)mount()
      const print=record.print
      source=record
      art.artwork.value=print.map
      art.centre.value=print.label||print.map
      art.labelRadius.value=print.radius||0
      art.emboss.value=+!!print.emboss
      rig.origin.visible=true
    }
    if(!source)return
    const step=dt/(still.matches ? .16 : lit ? .98 : record ? .67 : .37)
    exposure=Math.max(0,Math.min(1,exposure+(lit?step:-step)))
    if(exposure===0){clear();return}
    const {u}=rig
    // Emphasise attacks relative to the song's recent bass energy. A loud
    // master should still breathe instead of pinning the lamp to full gain.
    const bass=lit&&!audio.muted&&audio.volume>0&&!still.matches?level:0
    average+=(bass-average)*(1-Math.exp(-2.5*dt))
    const signal=Math.min(1,.64*bass+2.1*Math.max(0,bass-average))
    pulse+=(signal-pulse)*(1-Math.exp(-(signal>pulse?19:8)*dt))
    const t=u.clock.value+=still.matches?0:Math.min(.045,dt)
    const brightness=ease(exposure)
    u.burn.value=brightness
    u.pixels.value=ctx.renderer.domElement.height
    u.beat.value=pulse
    const wind=room.windField
    if(wind)u.breeze.value.set(wind.drift||0,0,(wind.throughFabric||0)*wind.gust-.4*wind.fan).applyQuaternion(inverse)
    art.exposure.value=exposure
    angle=.21*Math.sin(t*.49)
    cover.rotation.y=angle
    cover.position.y=.302+.004*Math.sin(t*1.1)-.018*(1-brightness)
    register.rotation.z=-.175*t
    register.scale.setScalar(.953+.047*brightness+.018*pulse)
    beam.rotation.z=.021*Math.sin(.54*t)
    emitter.scale.setScalar(.87+.22*pulse)
    aura.scale.setScalar(.98+.031*Math.sin(t*.86)+.046*pulse)
  }
  return {update,dispose(){clear();rig?.dispose()},
    get status(){return {active:!!source,id:source?.data.id??null,strength:exposure,
      opacity:ease(exposure),pulse,angle}}}
}
