// The tuning scale is part of the handheld FM receiver. Nothing is fetched
// when the pointer slides, and no new playback bus is needed.
export function tuning(ctx,unit){
  const needle={value:0},pulse={value:0}
  let current=0,target=0,taps=0,audio=0,age=1,seed=0x8203
  const local=new ctx.THREE.Vector3()
  function hiss(){
    const input=ctx.player.effects?.inside
    if(!input)return
    const ac=input.context
    if(ac.state!=='running')return
    const sr=ac.sampleRate,b=ac.createBuffer(1,Math.round(sr*.287),sr)
    const v=b.getChannelData(0)
    let poles=0,lf=0,freq=0
    for(let i=0;i<v.length;i++){
      const t=i/sr,x=i/v.length
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const white=seed/2147483648-1
      poles+=.25*(white-poles);lf+=.031*(white-lf)
      freq+=(1710-810*x+Math.abs(target)*6000)*6.283185/sr
      const transient=.033*Math.exp(-t*225)+.012*Math.exp(-Math.abs(t-.042)*550)
      v[i]=transient*white+(.062*(poles-lf)+.0018*Math.sin(freq))*Math.sin(Math.PI*x)*(1-x*x)
    }
    const source=ac.createBufferSource()
    source.buffer=b;source.connect(input)
    source.onended=()=>source.disconnect()
    source.start();audio++
  }
  function tap(hit){
    unit.worldToLocal(local.copy(hit.point))
    const dial=local.x<-.024&&Math.abs(local.y+.0026)<.016&&Math.abs(local.z-.035)<.028
    const wheel=local.x<-.026&&Math.hypot(local.y+.0376,local.z-.0476)<.015
    if(!dial&&!wheel)return false
    target=dial?Math.max(-.024,Math.min(.019,local.z-.0379)):target>.012?-.022:target+.007
    taps++;age=0;hiss();ctx.wake()
    return true
  }
  return {needle,pulse,tap,
    step(dt){
      if(age>1.65&&Math.abs(target-current)<1e-7)return
      age+=dt
      current+=(target-current)*(1-Math.exp(-dt*16))
      needle.value=current
      pulse.value=age>1.65?0:Math.exp(-age*5.4)
    },
    get status(){return {taps,audio,mhz:76+16*(.0253+current)/.04472}}
  }
}

