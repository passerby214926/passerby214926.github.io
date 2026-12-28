// Share one priority gate across the panorama, room models and printed matter.
// Keep completed responses and in-flight bytes. Pause *new* background reads
// until the visible print has decoded, including during transient backoff.
const waits=[400,1200,2500],queue=[]
const multiplexed=/^(h2|h3)/.test(performance.getEntriesByType('navigation')[0]?.nextHopProtocol||'')
const limit=multiplexed?(matchMedia('(pointer:coarse)').matches?9:16):4
let urgent=0,active=0
export const pause=ms=>new Promise(done=>setTimeout(done,ms))
function drain(){
  while(!urgent&&active<limit&&queue.length){active++;queue.shift()()}
}
function background(){return new Promise(done=>{queue.push(done);drain()})}
export async function fetchWithRetry(url,options={},decode=r=>r){
  const high=options.priority==='high',low=options.priority==='low'
  if(high)urgent++
  try{
    for(let attempt=0;;attempt++){
      if(low)await background()
      try{
        options.signal?.throwIfAborted()
        const init=attempt?{...options,cache:'reload'}:{...options}
        // A stalled connection should also enter retry, not occupy a slot forever.
        if(!init.signal&&AbortSignal.timeout)init.signal=AbortSignal.timeout(45000)
        const r=await fetch(url,init)
        if(!r.ok)throw Error(r.status+' '+url)
        return await decode(r)
      }catch(err){
        if(options.signal?.aborted||err.name==='AbortError'||attempt>=waits.length)throw err
      }finally{if(low){active--;drain()}}
      await pause(waits[attempt])
    }
  }finally{if(high){urgent--;drain()}}
}
export const readJSON=(url,options)=>fetchWithRetry(url,options,r=>r.json())
export function loadPrint(T,url,priority='high',out=new T.Texture(),signal){
  return fetchWithRetry(url,{priority,signal,cache:'force-cache'},async r=>{
    const image=new Image(),src=URL.createObjectURL(await r.blob())
    try{
      image.src=src;await image.decode()
      out.image=image;out.needsUpdate=true
      return out
    }finally{URL.revokeObjectURL(src)}
  })
}
export function printLoader(T,priority='low'){
  return {load(url,ready,_,failed){
    const t=new T.Texture()
    loadPrint(T,url,priority,t).then(ready,failed||(()=>{}))
    return t
  }}
}
