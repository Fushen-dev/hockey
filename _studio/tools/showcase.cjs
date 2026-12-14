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
 fs.mkdirSync('reports/sequence',{recursive:true})
 await p.exposeFunction('saveFrame',(id,url)=>fs.writeFileSync('reports/sequence/'+Number(id)+'.jpg',Buffer.from(url.split(',')[1],'base64')))
 await p.evaluate(async()=>{
   const stage=await import('./js/stage.js'),{posePlayer}=await import('./js/skater.js')
   const {TM,customPro}=await import('./js/data.js')
   const S=stage.initStage()
   stage.pauseStage(true)
   stage.setMood({a:'#2084db',b:'#cc4256',led:'TORONTO MAPLE LEAFS   •   CHEL 27   •   SKATING'})
   stage.setLineup([{team:TM.TOR,info:customPro,custom:customPro,pose:'ready'}])
   S.renderer.setSize(1280,720,false);S.renderer.toneMappingExposure=1.08
   const actor=S.actors.children[0],mirror=S.mirror.children[0]
   const camera=S.camera
   S.rimA.color.set('#6ecbff'); S.rimB.color.set('#ff685a')
   camera.aspect=16/9; camera.fov=28;camera.updateProjectionMatrix()
   const frame=document.createElement('canvas')
   frame.width=1280;frame.height=720
   const ctx=frame.getContext('2d')
   const copy=(a,b)=>{b.position.copy(a.position);b.quaternion.copy(a.quaternion);b.scale.copy(a.scale);a.children.forEach((child,i)=>copy(child,b.children[i]))}
   await new Promise(res=>setTimeout(res,300))
   for(let i=0;i<240;i++){
     const index=Math.floor(i/60), name=['Stride','CrossLeft','Reverse','Stride'][index]
     const angle=-.39-i*Math.PI*2/240
     actor.rotation.y=angle
     posePlayer(actor,1/30,name,5.8)
     copy(actor,mirror)
     camera.position.set(-.12,1.03+.21*Math.sin(i*.026),4.5)
     camera.lookAt(-.27,.9,0)
     S.renderer.render(S.scene,camera)
     ctx.drawImage(S.renderer.domElement,0,0)
     ctx.fillStyle='#5bd4ff'; ctx.fillRect(48,50,5,65)
     ctx.font='italic 900 31px "Saira Condensed",sans-serif'
     ctx.fillText('CHEL 27    /    SKATING',68,75)
     ctx.font='italic 800 27px "Saira Condensed",sans-serif'
     ctx.fillStyle='white';ctx.fillText(['FORWARD STRIDE','CROSSOVER','BACKWARD C-CUTS','FORWARD STRIDE'][index],68,110)
     ctx.fillStyle='#ffffff38';ctx.fillRect(48,659,235,3)
     ctx.fillStyle='#63d7ff';ctx.fillRect(48,659,235*((i%60)+1)/60,3)
     await window.saveFrame(i,frame.toDataURL('image/jpeg',.94))
   }
 })
 }finally{await browser?.close();server.close()}
})
