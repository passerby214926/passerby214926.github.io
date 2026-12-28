// 编辑这里即可更换站点资料和内容。
export const site = {
  title:'夏影', latin:'NATSUKAGE', author:'夏影', github:'https://github.com/passerby214926',
  caption:'八月二十三日', date:'08.23',
  lines:[
    '从阁楼望出去，海面像一卷金箔。',
    '「最后一班电车，还赶得上吗？」',
    '我合上那本只剩两页的夏日历。',
    '楼下的风铃响了两声。是她的暗号。',
    '「走吧，明年再把结局读完。」',
    '后来，每到八月，我总会打开这扇窗。'
  ],
  quotes:['相纸会褪色，风吹过窗帘的那一秒却一直留着。','那年暑假，我们把整片海都钉在了墙上。','照片背面只有日期，和一行写得很轻的「明年见」。']
}
// 书柜抽盒与实体封面共用的收藏清单。
export const collectionURL=new URL('./art/collection.json?v=7.4',import.meta.url)
// 每首为独立的原创八小节循环。音符使用 MIDI 音高，0 为休止。
export const tracks=[
  {title:'风经过旧窗',voice:'钢琴',bpm:76,roots:[48,43,45,41,50,45,41,43],
   melody:[[76,79,0,83,81,0,79,0],[74,0,71,74,79,0,0,0],[72,76,81,0,83,84,0,81],[79,0,76,0,72,0,0,0],[77,81,0,84,86,0,84,81],[76,0,72,74,76,0,0,0],[69,72,77,0,76,74,0,72],[71,0,74,0,79,0,0,0]]},
  {title:'玻璃星屑',voice:'八音盒',bpm:88,roots:[53,48,50,46,43,48,53,48],
   melody:[[81,0,84,88,0,86,0,84],[79,0,84,0,83,0,0,0],[77,81,86,0,89,0,84,0],[82,0,77,0,74,0,0,0],[79,82,0,86,0,84,82,0],[76,79,84,0,88,0,86,0],[84,81,0,77,0,81,0,84],[83,0,79,0,76,0,0,0]]},
  {title:'放学后的慢车',voice:'Lo-Fi 键琴',bpm:70,roots:[50,43,47,45,43,42,40,45],
   melody:[[0,66,69,0,73,0,71,0],[0,67,0,71,74,0,69,0],[66,0,62,0,0,66,69,71],[0,73,0,69,64,0,0,0],[67,0,71,0,76,0,74,0],[0,69,66,0,61,64,0,0],[64,67,71,0,74,0,0,76],[73,0,0,69,0,64,0,0]]},
  {title:'八月的回信',voice:'柔音钢琴',bpm:64,roots:[51,46,48,44,41,43,44,46],
   melody:[[79,0,77,75,0,70,0,0],[74,0,77,0,82,0,0,0],[84,0,79,75,0,74,75,0],[72,0,0,68,70,0,0,0],[65,68,72,0,75,0,77,0],[74,0,70,0,67,0,0,0],[68,72,75,0,79,0,80,0],[77,0,74,0,70,0,0,0]]}
]
export const directory=[
  {title:'夏日图库',note:'插画与风景',href:'./gallery/',art:'lighthouse'},
  {title:'夏日拼图 · 祈莉',note:'白裙、野餐与三幅夏日风景',href:'#puzzle',cover:'./art/puzzle/cover.webp?v=8.7b12a'},
  {title:'书架收藏',note:'随机抽一盒游戏',href:'#shelf',art:'bookmark'},
  {title:'CRT 点唱机',note:'合成音乐与环境音',href:'#music',art:'piano'},
  {title:'GitHub ↗',note:'个人主页',href:site.github,art:'screen'}
]
export const channels=[
  {id:'home',title:'桌前',target:'main',fov:83,mobile:97},
  {id:'gallery',title:'画墙',target:'gallery',fov:47,mobile:100},
  {id:'music',title:'点唱机',target:'sub',fov:34,mobile:57},
  {id:'shelf',title:'书架',target:'shelf',fov:94,mobile:99},
  {id:'night',title:'窗边',target:'window',fov:52,mobile:68},
  {id:'rest',title:'榻榻米',target:'rear',fov:79,mobile:90},
  {id:'vinyl',title:'黑胶',target:'turntable',fov:86,mobile:99}
]
