import {site} from '../config.js?v=7.4'
import {photoHistory,decodeId} from './gallery.js?v=8.7b2'

document.title='图库 · '+site.title
history.scrollRestoration='manual'
const album=photoHistory({root:document.body,prefix:'./'})
const sync=()=>album.sync(decodeId(location.hash.slice(1)),true)
addEventListener('hashchange',sync)
sync()
