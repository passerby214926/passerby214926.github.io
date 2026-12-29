import {recordLibrary} from './record-library.js?v=7.4b-tracks'
import {listeningField} from './addons/listening-field.js?v=8.7b19'
import { tracks } from './config.js?v=7.4'

// One loop per piece, pre-rendered with Web Audio so switching tabs cannot disrupt timing.
const profiles={
  '钢琴':[[1,1],[2.002,.33],[3.007,.13],[4.02,.064]],
  '八音盒':[[1,.83],[2,.28],[3.98,.16],[5.43,.084]],
  'Lo-Fi 键琴':[[1,1],[2,.16],[3.004,.13],[6.98,.036]],
  '柔音钢琴':[[1,1],[2.001,.23],[3.001,.057]]
}
const minor=new Set([2,4,9])
async function compose(track){
  const {voice,bpm,roots,melody}=track, step=30/bpm, seconds=step*8*roots.length, rate=32000
  // Cache each piano key once. A damped sinusoid recurrence avoids a separate
  // oscillator graph for every harmonic of every note in the loop.
  const length=Math.round(seconds*rate)
  const result=new AudioBuffer({length,numberOfChannels:2,sampleRate:rate})
  const left=result.getChannelData(0),right=result.getChannelData(1)
  const keys=new Map()
  function instrument(midi,duration){
    const key=midi+'/'+duration
    if(keys.has(key))return keys.get(key)
    const samples=new Float32Array(Math.ceil(duration*rate))
    const attack=rate*(voice==='八音盒'?.004:.013)
    for(const [harmonic,amp] of profiles[voice]||profiles['钢琴']){
      const frequency=440*2**((midi-69)/12)*harmonic
      if(frequency>rate*.46)continue
      const angle=2*Math.PI*frequency/rate
      const decay=Math.exp(-8.6*Math.sqrt(harmonic)/samples.length)
      const c=2*Math.cos(angle)*decay,r=decay*decay
      let prev=0,now=amp*Math.sin(angle)
      for(let k=1;k<samples.length;k++){
        samples[k]+=now
        const next=c*now-r*prev;prev=now;now=next
      }
    }
    for(let k=0;k<attack;k++)samples[k]*=k/attack
    keys.set(key,samples)
    return samples
  }
  function note(midi,at,velocity,duration,pan){
    if(!midi)return
    const sample=instrument(midi,duration)
    const l=velocity*Math.sqrt((1-pan)*.5),r=velocity*Math.sqrt((1+pan)*.5)
    let j=Math.round(at*rate)%length
    for(let i=0;i<sample.length;i++){
      left[j]+=sample[i]*l;right[j]+=sample[i]*r
      if(++j===length)j=0
    }
  }

  const key=roots[0]
  for(let bar=0;bar<roots.length;bar++){
    const b=(bar+roots.length)%roots.length,base=roots[b],time=bar*step*8
    const third=minor.has((base-key+12)%12)?3:4
    const chord=[base,base+7,base+12,base+12+third,base+7,base+12,base+third+12,base+7]
    note(base-12,time,.125,2.85,-.08)
    melody[b].forEach((pitch,i)=>{
      const swing=voice.includes('Lo-Fi')&&i%2?.102*step:0
      const t=time+i*step+swing
      note(pitch,t,i%2?.103:.134,voice==='八音盒'?2.65:1.97,.14)
      if(i%2===0||voice==='钢琴')note(chord[i],t+.02,i%2?.035:.061,1.79,-.28)
      if(i===4)note(base-5,t,.052,1.76,-.1)
      if(voice.includes('Lo-Fi')&&(i===1||i===6)){
        for(const x of [7,12,12+third])note(base+x,t,.043,2.15,-.18)
      }
    })
  }
  // A short cross-channel echo and gentle low pass operate across the loop seam.
  const delay=Math.round(1.5*step*rate)
  const mix=1-Math.exp(-2*Math.PI*(voice.includes('Lo-Fi')?1700:6300)/rate)
  const a=left.slice(),b=right.slice()
  let l=0,r=0
  for(let i=-64;i<length;i++){
    const j=i<0?i+length:i,k=(j-delay+length)%length
    l+=mix*(a[j]+.15*b[k]-l)
    r+=mix*(b[j]+.15*a[k]-r)
    left[j]=l;right[j]=r
  }
  return result
}

export function makePlayer(update,notify){
  const library=recordLibrary()
  const ready=library.ready.catch(()=>notify('唱片清单暂不可用，已保留内置音乐'))
  const audio=new Audio(),songs=new Map(),layers={}
  let ctx,fft,master,bus,source,localName='',token=0,offset=0,start=0,noise,effects
  let aperture=1
  function setOpening(value){
    if(!Number.isFinite(value))return
    const x=Math.max(0,Math.min(1,value))
    if(x===aperture)return
    aperture=x
    effects?.follow(x)
  }
  function createEffects(){
    // Exterior ambience and indoor foley share the master, never the music
    // analyser. Rain and wind pass through the same aperture as the insects.
    const outside=ctx.createGain(),filter=ctx.createBiquadFilter(),transmission=ctx.createGain()
    filter.type='lowpass';filter.Q.value=-3
    const ambienceDuckGain=ctx.createGain(),inside=ctx.createGain(),media=ctx.createGain()
    const rawAmbience=ctx.createGain()
    const before=ctx.createAnalyser(),after=ctx.createAnalyser()
    before.fftSize=after.fftSize=2048
    const spatial=listeningField(ctx,fft,master,rawAmbience)
    outside.connect(filter).connect(transmission).connect(spatial.windowField)
    rawAmbience.connect(before).connect(ambienceDuckGain).connect(after).connect(master)
    // Both music and the DVD enter the same pre-fader meter. The analyser
    // feeds both sides of the listening crossfade; never double-route media.
    inside.connect(master);media.connect(fft)
    let target=1
    function duck(to){
      if(to===target)return
      target=to
      const t=ctx.currentTime
      for(const [p,value] of [[ambienceDuckGain.gain,to],[inside.gain,to<1?.75:1]]){
        const first=p.value
        p.cancelScheduledValues(t);p.setValueAtTime(first,t)
        p.linearRampToValueAtTime(value,t+(value<first?.6:.9))
      }
    }
    const scratch=new Float32Array(2048)
    function rms(an){
      an.getFloatTimeDomainData(scratch)
      let total=0
      for(const x of scratch)total+=x*x
      return Math.sqrt(total/scratch.length)
    }
    function metering(){return {raw:rms(before),mixed:rms(after),gain:ambienceDuckGain.gain.value,foley:inside.gain.value,target}}
    const follow=(x,initial=false)=>{
      const gain=x**.81, hz=Math.min(ctx.sampleRate*.43,245+17850*x**1.36)
      if(initial){transmission.gain.value=gain;filter.frequency.value=hz;return}
      const now=ctx.currentTime
      for(const [p,v] of [[filter.frequency,hz],[transmission.gain,gain]]){
        p.cancelScheduledValues(now)
        p.setTargetAtTime(v,now,.036)
        // Make full closure sample-silent even during a long rain loop.
        if(!x)p.setValueAtTime(v,now+.34)
      }
    }
    follow(aperture,true)
    return {outside,filter,transmission,inside,master,rawAmbience,ambienceDuckGain,media,follow,duck,metering,spatial}
  }
  const state={album:null,recordId:null,track:-1,index:0,paused:true,loading:false,muted:false,volume:.52,rain:false,wind:false,bins:new Uint8Array(1024),
    // Keep audio.paused specific to the deck. A film should light the CRT
    // without spinning the record or moving its tonearm.
    get videoPlaying(){return !!videoOwner&&!videoOwner.paused&&!videoOwner.ended&&videoOwner.readyState>=2},
    get videoTitle(){return videoTitle},
    get song(){return this.index===-2?this.album?.songs[this.track]:null},
    get title(){return this.song?.title??(this.index<0?localName:tracks[this.index].title)}}
  function gain(){if(ctx)master.gain.setTargetAtTime(state.muted?0:state.volume,ctx.currentTime,.023)}
  // The bedtime mix rides the music bus without altering playback position,
  // the user's volume, or the indoor and outdoor ambience channels.
  let resting=false
  function setRestMix(value){
    resting=!!value
    if(bus)bus.gain.setTargetAtTime(resting?.092:1,ctx.currentTime,.35)
  }
  function ensure(){
    if(!ctx){
      ctx=new AudioContext()
      fft=ctx.createAnalyser();fft.fftSize=2048;fft.smoothingTimeConstant=.68
      master=ctx.createGain();bus=ctx.createGain();bus.gain.value=resting?.092:1
      master.gain.value=state.muted?0:state.volume
      ctx.createMediaElementSource(audio).connect(bus)
      bus.connect(fft)
      master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
      effects=createEffects()
    }
    return ctx.resume()
  }
  let videoActive=false,videoOwner=null,videoTitle='',unloadVideo=null,orgel=null
  function syncMix(){effects?.duck(orgel ? .32 : videoActive ? .25 : state.paused ? 1 : .39)}
  // One temporary focus owner across both music-box tracks. Pause existing
  // transports in place only after their output has faded, retaining the
  // currentTime of media elements and the sample offset of built-in loops.
  async function parkForOrgel(owner){
    if(orgel||!effects)return false
    orgel=owner
    owner.previous=videoActive?'dvd':!state.paused||state.loading?'music':'idle'
    effects.spatial.setOrgel(true)
    syncMix()
    if(owner.previous!=='idle'){
      await new Promise(done=>setTimeout(done,85))
      if(orgel!==owner)return false
      if(videoActive)unloadVideo?.()
      if(!state.paused||state.loading){stop();update()}
    }
    return true
  }
  function releaseOrgel(owner){
    if(!orgel||orgel!==owner)return false
    orgel=null
    effects.spatial.setOrgel(false)
    syncMix()
    return true
  }
  function claimProgram(){
    const owner=orgel
    if(releaseOrgel(owner))owner.interrupt()
  }
  function videoFocus(on,release=null,element=null,title=''){
    if(on)claimProgram()
    videoActive=on
    videoOwner=on?element:null
    videoTitle=on?title:''
    unloadVideo=on?release:null
    if(on&&(!state.paused||state.loading)){stop();update()}
    syncMix()
  }
  function stop(){
    token++
    if(source){
      offset=(ctx.currentTime-start+offset)%source.buffer.duration
      source.stop();source.disconnect();source=null
    }
    audio.pause()
    state.paused=true;state.loading=false;syncMix()
  }
  // Warm the first instrument in idle time. Only a user gesture starts the output context.
  function prepare(index){
    if(!songs.has(index))songs.set(index,compose(tracks[index]))
    return songs.get(index)
  }
  function prime(){
    if(!document.hidden&&!songs.size)prepare(0).catch(()=>songs.delete(0))
  }
  if('requestIdleCallback' in window)requestIdleCallback(prime,{timeout:2200})
  else setTimeout(prime,1200)
  // A built-in loop can be either a selection in the mixer or the preview
  // for an unbound LP. Only the latter carries the physical sleeve identity.
  async function play(index,restart=false,recordId=null){
    if(index===undefined){index=state.index;recordId=state.recordId}
    claimProgram()
    if(videoActive)unloadVideo?.()
    stop()
    if(index===-2){
      const t=state.album?.songs[state.track]
      if(!t?.src){notify('请先关联本地歌曲');update();return}
      if(audio.src!==t.src){releaseFile();audio.src=t.src}
    }
    if(state.index!==index||restart){offset=0;if(index<0&&audio.currentTime)audio.currentTime=0}
    state.recordId=index===-2?state.album.id:recordId
    state.index=index;state.loading=true;update()
    const ticket=token
    try{
      await ensure()
      if(ticket!==token)return
      if(index<0)await audio.play()
      else{
        const loop=await prepare(index)
        if(ticket!==token)return
        source=ctx.createBufferSource();source.loop=true;source.buffer=loop
        source.connect(bus);source.start(0,offset);start=ctx.currentTime
      }
      if(ticket!==token)return
      state.loading=false;state.paused=false;syncMix();update()
      if(state.album&&(index===-2||index===state.album.fallback&&index>=0))
        window.NatsukageRoom?.visits?.note('vinyl:'+state.album.id)
    }catch(e){
      if(ticket!==token)return
      songs.delete(index);stop();notify('播放失败，请尝试其他曲目或文件');update()
    }
  }
  audio.onended=()=>{
    if(state.paused||!audio.ended)return
    if(state.index===-2)stepTrack(1)
    else if(state.index===-1){stop();update()}
  }
  function releaseFile(){
    if(state.index===-1&&audio.src.startsWith('blob:'))URL.revokeObjectURL(audio.src)
  }
  // The deck owns the album. Choosing a built-in piece or an uploaded file
  // temporarily overrides it without losing the physical disc or queue.
  function cueRecord(record,fallback,playNow=false){
    const songs=library.list(record.id)
    state.album={id:record.id,title:record.title,thumb:record.thumb,songs,fallback}
    const first=songs.findIndex(t=>t.src)
    if(!playNow&&(!state.paused||state.loading||state.index===-1)){state.track=first;update();return}
    stop();releaseFile()
    state.track=first
    state.index=first<0?fallback:-2
    offset=0
    state.recordId=record.id
    if(playNow)return play(state.index,true,record.id)
    update()
  }
  function playTrack(i){
    if(!state.album?.songs[i]?.src)return Promise.resolve(false)
    state.track=i
    return play(-2,true).then(()=>!state.paused)
  }
  function stepTrack(dir){
    const songs=state.album?.songs||[]
    for(let n=1;n<=songs.length;n++){
      const i=(state.track+n*Math.sign(dir)+songs.length)%songs.length
      if(songs[i].src)return playTrack(i)
    }
    return Promise.resolve(false)
  }
  function playRecord(){
    if(!state.album)return play()
    if(state.index===-2)return play(-2)
    const i=state.album.songs.findIndex(t=>t.src)
    return i>=0?playTrack(i):play(state.album.fallback,false,state.album.id)
  }
  function toggleRecord(){
    if(!state.paused||state.loading)return toggle()
    return playRecord()
  }
  async function attachRecords(files){
    await ready
    const n=library.attach(files),a=state.album
    if(n&&a){
      const songs=library.list(a.id)
      state.album={...a,songs}
      if(state.index>=0&&state.paused&&!state.loading&&songs.some(t=>t.src)){
        state.index=-2;state.recordId=a.id;state.track=songs.findIndex(t=>t.src)
      }
      update()
    }
    return n
  }
  function local(f){
    if(!f)return
    stop()
    releaseFile()
    localName=f.name;audio.src=URL.createObjectURL(f);play(-1,true)
  }
  function toggle(){if(state.paused&&!state.loading)play();else{stop();update()}}
  function ambient(name){
    ensure().catch(()=>notify('请允许浏览器播放声音'))
    if(!noise){
      noise=ctx.createBuffer(2,ctx.sampleRate*9,ctx.sampleRate)
      for(let ch=0;ch<2;ch++){
        const data=noise.getChannelData(ch)
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      }
    }
    state[name]=!state[name]
    const now=ctx.currentTime
    if(state[name]){
      const rain=name==='rain'
      const output=ctx.createGain(),s=ctx.createBufferSource()
      const filter=ctx.createBiquadFilter(),lfo=ctx.createOscillator(),mod=ctx.createGain()
      filter.type=rain?'bandpass':'lowpass';filter.Q.value=rain?.52:1.25
      filter.frequency.value=rain?1530:390
      lfo.frequency.value=rain?.128:.087;mod.gain.value=rain?280:235
      lfo.connect(mod).connect(filter.frequency);lfo.start()
      s.buffer=noise;s.loop=true;s.connect(filter).connect(output);s.start(0,rain?0:3.23)
      output.gain.value=0;output.gain.setTargetAtTime(rain?.114:.29,now,.3);output.connect(effects.outside)
      layers[name]={output,s,lfo}
    }else{
      const {output,s,lfo}=layers[name]
      output.gain.setTargetAtTime(0,now,.09);s.stop(now+.5);lfo.stop(now+.5)
      s.onended=()=>output.disconnect()
      delete layers[name]
    }
    update()
  }
  function sample(){
    if(!fft||(state.paused&&!state.videoPlaying)){state.bins.fill(0);return 0}
    fft.getByteFrequencyData(state.bins)
    return state.bins.slice(1,11).reduce((a,v)=>a+v,0)/2550
  }
  return {get analyser(){return fft||null},get effects(){return effects||null},setOpening,setRestMix,videoFocus,state,play,local,toggle,sample,ambient,
    get orgel(){return orgel},parkForOrgel,releaseOrgel,
    ready,cueRecord,playTrack,stepTrack,playRecord,toggleRecord,attachRecords,
    recordSongs:id=>library.list(id),
    unlock(index){
      if(Number.isInteger(index)&&tracks[index])prepare(index).catch(()=>songs.delete(index))
      return ensure()
    },
    mute(){state.muted=!state.muted;gain();update()},
    volume(v){state.volume=v;state.muted=false;gain();update()}}
}
