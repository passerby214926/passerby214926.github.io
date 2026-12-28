// Run from the repository root. Only derived delivery files are written.
const esbuild=require('esbuild'), fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const web=path.resolve('web'), boot=path.join(web,'boot')
const read=f=>fs.readFileSync(path.join(web,f))
const digest=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,14)
const write=(f,b)=>fs.writeFileSync(path.join(web,f),b)
const meta=JSON.parse(read('data/scene.json'))
const names=['nz','px','nx','py','ny','pz'].flatMap(face=>[face+'.r16',...meta.layers.map(k=>face+'-'+k+'.webp')])
const files=names.map(f=>read('data/256/'+f))
const head=Buffer.alloc(8+4*(files.length+1))
head.write('NSP1');head.writeUInt32LE(files.length,4)
let pos=head.length
files.forEach((f,i)=>{head.writeUInt32LE(pos,8+i*4);pos+=f.length})
head.writeUInt32LE(pos,head.length-4)
const pack=Buffer.concat([head,...files])
const styles=['room','gallery/gallery','addons/roam','addons/keepsakes','addons/inspect','addons/orgel','addons/cinema']
async function build(){
 const css=esbuild.transformSync(styles.map(x=>read(x+'.css')).join('\n'),{loader:'css',minify:true}).code
 const result=await esbuild.build({entryPoints:['web/main.js'],outdir:boot,format:'esm',splitting:true,bundle:true,write:false,
   charset:'utf8',target:'es2022',minify:true,legalComments:'inline',chunkNames:'[name]-[hash]',metafile:true,
   plugins:[{name:'original-paths',setup(b){
     b.onResolve({filter:/three\.module\.min\.js$/},()=>({path:'../vendor/three.module.min.js',external:true}))
     b.onResolve({filter:/\.js\?/},a=>({path:path.resolve(a.resolveDir,a.path.split('?')[0])}))
     b.onLoad({filter:/\.js$/},({path:file})=>{
       // Original URLs remain valid in modules moved into boot/.
       const src='../'+path.relative(web,file).replaceAll('\\','/')
       return {contents:fs.readFileSync(file,'utf8').replaceAll('import.meta.url','new URL('+JSON.stringify(src)+',import.meta.url).href')}
     })
   }}]})
 const modules=result.outputFiles.map(o=>[path.basename(o.path),o.text])
 const shared=modules.filter(([k])=>k.startsWith('chunk-'))
 const entry=modules.find(([k])=>k==='main.js')[1]
 const preload=shared.filter(([n])=>entry.includes(n)).map(([n])=>'<link rel="modulepreload" href="./boot/'+n+'">').join('\n')
 const page=read('index.html').toString().replace(/<!-- chunks -->[\s\S]*?<!-- end chunks -->/,'<!-- chunks -->\n'+preload+'\n<!-- end chunks -->')
   .replace(/(boot\/main.js\?v=)[\w.-]+/g,'$1'+digest(entry))
   .replace(/<style id="room-style">[\s\S]*?<\/style>/,()=>'<style id="room-style">'+css+'</style>')
   .replace(/(opening.pack\?v=)[\w.-]+/g,'$1'+digest(pack))
   .replace(/id="openingPack"(?: data-bytes="\d+")?/, 'id="openingPack" data-bytes="'+pack.length+'"')
 fs.mkdirSync(boot,{recursive:true})
 write('data/256/opening.pack',pack)
 for(const [name,source] of modules)write('boot/'+name,source)
 write('index.html',page)
 for(const f of fs.readdirSync(boot))if(/^(chunk|manifest)-[A-Z0-9]{8}\.js$/.test(f)&&!modules.some(([n])=>n===f))fs.unlinkSync(path.join(boot,f))
 console.log(names.length,pack.length,modules.map(([name,s])=>[name,Buffer.byteLength(s)]))
}
build().catch(e=>{console.error(e);process.exitCode=1})
