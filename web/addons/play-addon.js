import {crtConsole} from './play-crt.js?v=8.7b19'
import {pocket} from './play-pocket.js?v=8.7b18'
import {capsule} from './play-capsule.js?v=8.7b9'

export function install(room){
  let crt,nds,gacha,dead=false
  return room.registerAddon('play',{
    async init(ctx){
      const inspect=await ctx.inspectReady
      if(dead)return
      room.crtAPI=crt=crtConsole(ctx,room)
      room.ndsAPI=nds=pocket(ctx,room,inspect)
      room.gachaponAPI=gacha=capsule(ctx,room,inspect)
      ctx.wake()
    },
    update(dt,state){
      crt.update(dt)
      nds.update(dt)
    },
    dispose(){
      dead=true;gacha?.dispose();nds?.dispose()
      delete room.crtAPI;delete room.ndsAPI;delete room.gachaponAPI
    }
  })
}
