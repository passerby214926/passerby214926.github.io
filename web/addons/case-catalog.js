import {fetchWithRetry} from '../network.js'
import {collectionURL} from '../config.js?v=7.4'
import {textureURL} from '../art/hires.js?v=8.7b16'

// One catalogue fetch per session, shared by the in-hand editions and ink.
let request
async function read(url,key){
  const response=await fetchWithRetry(url,{cache:'no-cache'})
  if(!response.ok)throw Error('收藏目录加载失败 '+response.status)
  const rows=(await response.json())[key]
  return new Map(rows.map(item=>[item.v,item]))
}
export function loadCatalog(){
  return request??=Promise.all([
    read(new URL('./collection.json?v=8.7b2',collectionURL),'games'),
    read(new URL('../art/books/index.json?v=8.7b2',import.meta.url),'books')
  ]).then(([games,books])=>({games,books})).catch(error=>{request=null;throw error})
}

// Both the near-shelf LRU and the held mesh must evict old responses
// for fronts that previously shared a URL with a small catalogue image.
export function printURL(path){
  const u=new URL('../'+path,import.meta.url)
  if(path.endsWith('-front.webp'))u.searchParams.set('print','7b2')
  if(path.startsWith('art/lp/')&&path.endsWith('-back.webp'))u.searchParams.set('print','7b4')
  return textureURL(u)
}
