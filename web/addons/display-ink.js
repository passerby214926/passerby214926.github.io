import {printLoader} from '../network.js'
import * as T from '../vendor/three.module.min.js'
import {textureURL} from '../art/hires.js?v=8.7b16'

// On touch devices keep the small shelf sheets. Only three close-up
// sheets stay resident, and their UVs remain identical to the originals.
const sources=new Map()
const detail=new Map()
const coarse=matchMedia('(pointer:coarse)').matches
export function displayInk(file,renderer,held=false){
  const store=coarse&&held?detail:sources
  if(store.has(file)){
    const map=store.get(file)
    store.delete(file);store.set(file,map)
    return map
  }
  const map=printLoader(T,held?'high':'low').load(coarse&&!held?new URL('../'+file,import.meta.url).href:textureURL(file))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy())
  store.set(file,map)
  if(detail.size>3){
    const oldest=detail.keys().next().value
    detail.get(oldest).dispose();detail.delete(oldest)
  }
  return map
}
