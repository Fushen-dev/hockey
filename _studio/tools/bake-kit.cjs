const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(process.argv[2]||'site')
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost').pathname
 const file=path.resolve(root,url.slice(8)||'index.html')
 if(!url.startsWith('/chel27/')||!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
 res.setHeader('Content-Type',({js:'text/javascript',css:'text/css',html:'text/html',json:'application/json',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png'})[file.split('.').pop()]||'application/octet-stream')
 fs.createReadStream(file).pipe(res)
})
server.listen(process.argv.includes('--serve')?8027:0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+server.address().port+'/chel27/'
 console.log(url)
 if(process.argv.includes('--serve'))return
 let browser
 try{
 const {chromium}=require(require.resolve('playwright',{paths:[__dirname,path.dirname(process.execPath)]}))
 browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,340))})
 p.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
 p.on('response',r=>{if(r.status()>=400){ console.log(r.status(),r.url());process.exitCode=1 }})
 await p.goto(url)
 await p.waitForSelector('#bootPress:enabled',{timeout:90000})
 const maps=await p.evaluate(async()=>{
  const {createSkater}=await import('./js/engine3d.js')
  const {TM}=await import('./js/data.js')
  const model=createSkater(TM.TOR,{name:'Alex Mercer',num:19})
  await new Promise(r=>setTimeout(r,400))
  return Object.fromEntries(['crest','digits','number'].map(id=>[id,model.getObjectByName(id).material.map.image.toDataURL()]))
 })
 for(const [n,uri] of Object.entries(maps))fs.writeFileSync('art/'+n+'.png',Buffer.from(uri.split(',')[1],'base64'))
 }finally{await browser?.close();server.close()}
})
