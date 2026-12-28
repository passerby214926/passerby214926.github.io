// One signal path after the meter for records, OPs, local files and the
// synthesizer. The microphone-free Web Audio graph uses the room's metre axes.
export function listeningField(ac,meter,master,rawAmbience){
  const fmax=ac.sampleRate*.46
  const gain=(x=1)=>{const g=ac.createGain();g.gain.value=x;return g}
  function filter(type,hz,db=0,Q=-1.5){
    const b=ac.createBiquadFilter()
    b.type=type;b.frequency.value=hz;b.gain.value=db
    if(type==='peaking'||type==='lowpass')b.Q.value=Q
    return b
  }
  const boxes=ac.createStereoPanner(),nearWall=filter('lowpass',fmax)
  const roomLevel=gain(.89),monitorLevel=gain(0)
  // Both sources use the same monitor EQ. The music box is physically on
  // the desk, not in the speaker cabinet, and has its own upstream meter.
  const deck=gain(),program=gain()
  meter.connect(deck).connect(program)
  program.connect(boxes).connect(nearWall).connect(roomLevel).connect(master)

  // Modest listening preset. Preserve centre image and increase only the
  // stereo difference by 10%. Explicit upmix protects mono records.
  const stereo=gain(),split=ac.createChannelSplitter(2),join=ac.createChannelMerger(2)
  stereo.channelCount=2;stereo.channelCountMode='explicit'
  program.connect(stereo).connect(split)
  for(let i=0;i<2;i++){
    split.connect(gain(1.05),i).connect(join,0,i)
    split.connect(gain(-.05),i).connect(join,0,1-i)
  }
  join.connect(filter('lowshelf',105,.72))
      .connect(filter('peaking',307,-.66,.85))
      .connect(filter('highshelf',5980,.92)).connect(monitorLevel).connect(master)

  // The aperture filter and its full-closure mute remain upstream. A separate
  // feed for the conducted chime also passes through the listener-relative pan.
  const windowField=ac.createStereoPanner(),behind=filter('lowpass',fmax)
  const windowLevel=gain()
  windowField.connect(behind).connect(windowLevel).connect(rawAmbience)
  const goals=new WeakMap()
  function approach(p,x,tc=.07,eps=.00075){
    if(Math.abs(x-goals.get(p))<eps)return
    goals.set(p,x)
    p.setTargetAtTime(x,ac.currentTime,tc)
  }
  let heads=false,atDesk=false,heading=0,speakerAzimuth,boxAzimuth,seaAzimuth,lastUpdate=-1
  function orient(yaw,meta){
    if(!Number.isFinite(yaw))return
    if(speakerAzimuth===undefined){
      const azimuth=id=>{
        const [a,,c]=meta.quads[id],o=meta.origin
        return Math.atan2(a[0]+c[0]-2*o[0],2*o[2]-a[2]-c[2])
      }
      speakerAzimuth=.5*(azimuth('speakers')+azimuth('speakerRight'))
      boxAzimuth=azimuth('musicbox')
      seaAzimuth=azimuth('window')
    }
    heading=yaw
    if(ac.currentTime-lastUpdate<.016)return
    lastUpdate=ac.currentTime
    const source=(atDesk?boxAzimuth:speakerAzimuth)-yaw,sea=seaAzimuth-yaw
    const back=(1-Math.cos(source))*.5,shadow=(1-Math.cos(sea))*.5
    // The return off the wooden desk reaches the right ear from behind,
    // giving a gentle right bias when looking directly at the bookcase.
    const pan=.62*Math.sin(source)*(1-.34*back*back)+(atDesk?0:.33*back**4)
    approach(boxes.pan,heads?0:pan)
    approach(nearWall.frequency,Math.min(fmax,19300-11100*back**1.6),.095,5)
    approach(roomLevel.gain,heads?0:.93-.216*back,.11)
    approach(windowField.pan,.61*Math.sin(sea))
    approach(behind.frequency,Math.min(fmax,18600-13500*shadow**1.37),.11,5)
    approach(windowLevel.gain,(1-.29*shadow)*(heads?.52:1),.11)
  }
  function setOrgel(on){
    atDesk=on;lastUpdate=-1
    approach(deck.gain,on?0:1,on?.015:.028)
    if(speakerAzimuth!==undefined)orient(heading)
  }
  function monitor(enabled){
    if(heads===!!enabled)return
    heads=!!enabled;lastUpdate=-1
    // Complementary gain curves for two correlated copies of the same audio.
    approach(monitorLevel.gain,heads?.952:0,.11)
    if(speakerAzimuth!==undefined)orient(heading)
  }
  function status(){
    return {yaw:heading,headphones:heads,pan:boxes.pan.value,cutoff:nearWall.frequency.value,
      speakers:roomLevel.gain.value,direct:monitorLevel.gain.value,
      windowPan:windowField.pan.value,windowCutoff:behind.frequency.value,windowGain:windowLevel.gain.value}
  }
  return {windowField,orient,monitor,status,program,setOrgel}
}
