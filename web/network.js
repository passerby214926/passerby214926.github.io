// The panorama and all physical models share one background pool.
const waits=[400,1200,2500],queue=[],large=new Set()
const multiplexed=/^(h2|h3)/.test(performance.getEntriesByType('navigation')[0]?.nextHopProtocol||'')
const limit=multiplexed?(matchMedia('(pointer:coarse)').matches?4:6):4
let urgent=0,active=0
export const pause=ms=>new Promise(done=>setTimeout(done,ms))
function drain(){
  while(!urgent&&active<limit&&queue.length){active++;queue.shift()()}
}
function background(signal,promote){
  return new Promise((resolve,reject)=>{
    const remove=()=>{
      const i=queue.indexOf(start)
      if(i<0)return false
      queue.splice(i,1);signal?.removeEventListener('abort',stop)
      return true
    }
    const start=()=>{signal?.removeEventListener('abort',stop);resolve(false)}
    const stop=()=>{if(remove())reject(signal.reason)}
    queue.push(start)
    signal?.addEventListener('abort',stop,{once:true})
    // A queued back cover can jump the queue once the front is decoded.
    promote?.then(ok=>{if(ok&&remove())resolve(true)})
    drain()
  })
}
function enter(){
  if(++urgent!==1)return
  // Finish the oldest large transfer. Yield the other 2048/GLB connections
  // until the held print arrives. This is not counted as a failed attempt.
  for(const job of [...large].slice(1))job.abort()
}
function deadline(caller,job,ms){
  const timer=AbortSignal.timeout?.(ms)
  const sources=[caller,job?.signal,timer].filter(Boolean)
  if(timer&&AbortSignal.any)return {signal:AbortSignal.any(sources),dispose(){}}
  const controller=new AbortController()
  const stop=e=>controller.abort(e.target.reason)
  const id=timer?null:setTimeout(()=>controller.abort(new DOMException('Request timed out','TimeoutError')),ms)
  for(const s of sources){
    if(s.aborted)controller.abort(s.reason)
    else s.addEventListener('abort',stop,{once:true})
  }
  return {signal:controller.signal,dispose(){
    clearTimeout(id)
    for(const s of sources)s.removeEventListener('abort',stop)
  }}
}
export async function fetchWithRetry(url,options={},decode=r=>r){
  const {promote,...params}=options
  let high=params.priority==='high',low=params.priority==='low'
  const heavy=/\/(?:data\/2048\/|models\/.*\.glb\b)/.test(new URL(url,document.baseURI).pathname)
  if(high)enter()
  try{
    for(let attempt=0;;){
      params.signal?.throwIfAborted()
      if(low&&await background(params.signal,promote)){
        high=true;low=false;params.priority='high';enter()
      }
      const job=low&&heavy?new AbortController():null
      if(job)large.add(job)
      const clock=deadline(params.signal,job,high?10000:30000)
      let onAbort
      try{
        // Cover the body and decoder as well as the response headers.
        const init={...params,signal:clock.signal}
        if(attempt)init.cache='reload'
        const interrupted=new Promise((_,reject)=>{
          onAbort=()=>reject(clock.signal.reason)
          clock.signal.addEventListener('abort',onAbort,{once:true})
        })
        clock.signal.throwIfAborted()
        const transfer=fetch(url,init).then(r=>{
          clock.signal.throwIfAborted()
          if(!r.ok)throw Error(r.status+' '+url)
          return decode(r)
        })
        return await Promise.race([transfer,interrupted])
      }catch(err){
        if(params.signal?.aborted)throw params.signal.reason
        if(job?.signal.aborted)continue
        if(attempt>=waits.length)throw err
      }finally{
        clock.signal.removeEventListener('abort',onAbort)
        clock.dispose()
        if(job)large.delete(job)
        if(low){active--;drain()}
      }
      await pause(waits[attempt++])
    }
  }finally{if(high){urgent--;drain()}}
}
export const readJSON=(url,options)=>fetchWithRetry(url,options,r=>r.json())
export function loadPrint(T,url,priority='high',out=new T.Texture(),signal,promote){
  return fetchWithRetry(url,{priority,signal,promote,cache:'force-cache'},async r=>{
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
