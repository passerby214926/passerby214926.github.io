// Two streamed, local recordings share a meter and a single reservation of
// the room's music bus. No full-length PCM buffers or duplicate media nodes.
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export function createOrgelAudio(ctx,room,tracks,onEnded){
  const {player}=ctx
  const voices=new Map(),wave=new Float32Array(2048)
  let meter,current,session,pending=false,disposed=false,revision=0
  let index=0,level=0,sampled=-1,error=null,restored=null

  function voiceFor(i){
    if(voices.has(i))return voices.get(i)
    const field=player.effects.spatial,ac=player.effects.master.context
    if(!meter){
      meter=ac.createAnalyser()
      meter.fftSize=wave.length;meter.smoothingTimeConstant=.67
      meter.connect(field.program)
    }
    const element=new Audio()
    element.preload='auto'
    element.src=new URL('../'+tracks[i].src,import.meta.url).href
    const source=ac.createMediaElementSource(element),fader=ac.createGain()
    fader.gain.value=0
    source.connect(fader).connect(meter)
    const v={element,source,fader,timer:0}
    element.onended=()=>{if(v===current&&!pending)finish('ended')}
    element.onerror=()=>{
      if(v===current&&!pending){
        error='media '+(element.error?.code||'unavailable')
        finish('error')
      }
    }
    voices.set(i,v)
    return v
  }
  function fade(v,target,ms){
    clearTimeout(v.timer)
    const p=v.fader.gain,t=meter.context.currentTime,start=p.value
    p.cancelScheduledValues(t);p.setValueAtTime(start,t)
    p.linearRampToValueAtTime(target,t+ms/1000)
    if(!target)v.timer=setTimeout(()=>v.element.pause(),ms+8)
  }
  function interrupt(){
    // Another explicit play request always wins, even during a load/fade.
    revision++;pending=false;session=null;current=null;restored=null
    for(const v of voices.values())fade(v,0,65)
    onEnded('interrupted')
  }
  function reserve(){
    const owner={
      get element(){return current?.element},
      get playing(){return !!current&&!current.element.paused&&!current.element.ended},
      get analyser(){return meter},
      get title(){return tracks[index].artist+' / '+tracks[index].title},
      disc:room.discAPI?.status.active,interrupt
    }
    session=owner
    owner.ready=player.parkForOrgel(owner)
    return owner
  }
  async function finish(reason){
    if(disposed)return false
    const mine=++revision,owner=session
    pending=true
    const tail=reason==='stop'?310:54
    for(const v of voices.values())fade(v,0,tail)
    if(owner)await wait(tail+14)
    if(mine!==revision)return false
    current=null;session=null;pending=false
    if(reason!=='stop')onEnded(reason)
    if(!player.releaseOrgel(owner))return false
    const drive=room.discAPI
    restored='idle'
    if(owner.previous==='dvd'&&drive?.status.active===owner.disc&&drive?.status.phase==='paused'){
      if(await drive.play()&&mine===revision)restored='dvd'
    }else if(owner.previous==='music'&&!player.state.videoPlaying){
      await player.play()
      if(mine===revision&&!player.state.paused)restored='music'
    }
    ctx.wake()
    return true
  }
  async function start(i=0){
    if(disposed||!Number.isInteger(i)||!tracks[i])return false
    if(session?.playing&&index===i&&!pending)return true
    const mine=++revision
    error=restored=null;pending=true
    try{
      await player.unlock()
      if(mine!==revision)return false
      const next=voiceFor(i),owner=session||reserve()
      const ready=await owner.ready
      if(mine!==revision)return false
      if(!ready)throw Error('Audio focus unavailable')
      clearTimeout(next.timer)
      if(next.element.error)next.element.load()
      if(next.element.paused||next.element.ended)next.element.currentTime=0
      await next.element.play()
      if(mine!==revision)return false
      for(const v of voices.values())if(v!==next)fade(v,0,230)
      fade(next,1,current?250:180)
      current=next;index=i;pending=false
      ctx.wake()
      return true
    }catch(e){
      if(mine!==revision)return false
      error=e.message||e.name
      await finish('error')
      return false
    }
  }
  function readLevel(){
    if(!session?.playing||player.state.muted||!player.state.volume)return 0
    const time=meter.context.currentTime
    if(time-sampled>=.02){
      sampled=time
      meter.getFloatTimeDomainData(wave)
      let sum=0
      for(let j=0;j<wave.length;j++)sum+=wave[j]*wave[j]
      level=Math.min(1,7*Math.sqrt(sum/wave.length))
    }
    return level
  }
  function dispose(){
    disposed=true;revision++
    player.releaseOrgel(session)
    session=current=null
    for(const v of voices.values()){
      clearTimeout(v.timer)
      v.element.onended=v.element.onerror=null
      v.element.pause();v.element.removeAttribute('src');v.element.load()
      v.source.disconnect();v.fader.disconnect()
    }
    voices.clear();meter?.disconnect()
  }
  return {
    start,switchTo:start,stop:()=>finish('stop'),dispose,
    get status(){
      const el=current?.element
      return {playing:!!session?.playing,index,time:el?.currentTime||0,
        duration:Number.isFinite(el?.duration)?el.duration:0,level:readLevel(),
        pan:session?player.effects.spatial.status().pan:0,restored,error}
    }
  }
}
