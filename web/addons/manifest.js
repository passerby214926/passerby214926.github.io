import {install as curtains} from './curtains.js?v=8.7b14'
import {install as calendar} from './calendar-addon.js?v=8.7b21.1'
import {install as hifi} from './hifi-addon.js?v=8.7b16'
import {install as switches} from './wall-switches.js?v=8.7b19'
import {install as pencils} from './pencils-addon.js?v=8.7b14'
import {install as deskFoley} from './desk-foley-addon.js?v=8.7b18'
import {install as ivy} from './ivy-addon.js?v=8.7b14'
import {install as dvd} from './optical-drive-addon.js?v=8.7b19'
import {install as probe} from './probe-addon.js?v=8.7b5'
import {install as drawerIndex} from './drawer-index.js?v=8.7b17'
import {install as drawers} from './drawers-addon.js?v=8.7b18'
import {install as parts} from './parts-addon.js?v=8.7b19.144'
import {install as inspect} from './inspect-addon.js?v=8.7b18'
import {install as vinyl} from './vinyl-addon.js?v=8.7b21.lp1'
import {install as clock} from './clock-addon.js?v=8.7b18'
// import {install as companions} from './companions-addon.js'
import {install as effects} from './sfx-addon.js?v=8.7b21.1'
import {install as fx} from './room-fx-addon.js?v=8.7b19'
import {install as play} from './play-addon.js?v=8.7b19'
import {install as posters} from './posters-addon.js?v=8.7b15'
import {install as keepsakes} from './keepsakes-addon.js?v=8.7b18'
import {install as cases} from './case3d-addon.js?v=8.7b4'
import {install as scenery} from './window-scenery-addon.js?v=8.7b16'
import {install as air} from './air-addon.js?v=8.7b18'
import {install as shelfHD} from './shelf-hd-addon.js?v=8.7b4'
import {install as roam} from './roam-addon.js?v=8.7b1'
import {install as collectibles} from './collectibles-addon.js?v=8.7b9'
import {install as lpCovers} from './lp-covers.js?v=8.7b21.lp3'
import {install as ost} from './ost-addon.js?v=8.7b7'
import {install as keyboard} from './keyboard-addon.js?v=8.7b6'
import {install as tea} from './tea-addon.js?v=8.7b6'
import {install as stormglass} from './stormglass-addon.js?v=8.7b11'
import {install as eggs} from './easter-eggs-addon.js?v=8.7b21.1'
import {install as puzzle} from './puzzle-addon.js?v=8.7b13'
import {install as cinema} from './cinema-addon.js?v=8.7b19'
import {install as photo} from './photo-mode-addon.js?v=8.7b16'
import {install as ramune} from './ramune-addon.js?v=8.7b17'
import {install as orgel} from './orgel-addon.js?v=8.7b19.144'
import {install as visitors} from './visitors.js'
export function install(room){
  try{visitors(room)}catch{/* Statistics must never block room setup. */}
  cinema(room)
  photo(room)
  probe(room)
  drawers(room)
  drawerIndex(room)
  parts(room)
  inspect(room)
  hifi(room)
  curtains(room)
  calendar(room)
  posters(room)
  vinyl(room)
  clock(room)
  keepsakes(room)
  cases(room)
  collectibles(room)
  lpCovers(room)
  shelfHD(room)
  roam(room)
  scenery(room)
  air(room)
  // companions(room)
  effects(room)
  fx(room)
  switches(room)
  play(room)
  dvd(room)
  deskFoley(room)
  pencils(room)
  keyboard(room)
  ost(room)
  tea(room)
  ivy(room)
  stormglass(room)
  puzzle(room)
  eggs(room)
  ramune(room)
  orgel(room)
}


