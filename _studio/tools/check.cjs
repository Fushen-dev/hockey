const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const root=path.resolve(process.argv[2]||'site')
fs.mkdirSync('reports',{recursive:true})
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost').pathname
 const file=path.resolve(root,url.slice(8)||'index.html')
 if(!url.startsWith('/chel27/')||!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return res.writeHead(404).end()
 res.setHeader('Content-Type',({js:'text/javascript',css:'text/css',glb:'model/gltf-binary',html:'text/html',json:'application/json',woff2:'font/woff2',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg'})[file.split('.').pop()]||'application/octet-stream')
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
 p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(0,340)); if(m.type()==='error')process.exitCode=1})
 p.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
 p.on('response',r=>{if(r.status()>=400){ console.log(r.status(),r.url());process.exitCode=1 }})
 await p.goto(url)
 await p.waitForSelector('#bootPress:enabled',{timeout:90000})
 await p.keyboard.press('Enter')
 await p.waitForSelector('.tile'); await p.waitForTimeout(1500)
 if(process.argv.includes('--show')) {
   await require('./show-test.cjs')(p)
   return
 }
 if(process.argv.includes('--booth')) {
   await require('./booth-test.cjs')(p)
   return
 }
 if(process.argv.includes('--arena')) {
   await require('./arena-test.cjs')(p)
   return
 }
 console.log(await p.evaluate(()=>[THREE.REVISION,Object.keys(__bl.TM).length,document.querySelectorAll('.tile').length]))
 await p.screenshot({path:'reports/'+path.basename(root)+'-home.png'})
 await p.evaluate(()=>window.__bl.go('custom',{cat:5},{root:true}))
 await p.waitForSelector('.scr-custom [data-key="motion"]')
 await p.waitForTimeout(1700)
 await p.screenshot({path:'reports/'+path.basename(root)+'-motion.png'})
 await p.locator('[data-key="motion"] [aria-label="Next"]').click()
 await p.locator('[data-key="rate"] [aria-label="Next"]').click()
 await p.locator('[data-key="rotate"]').click()
 await p.waitForTimeout(350)
 const preview=await p.locator('.scr-custom .opt-v').allTextContents()
 if(preview.join()!=='Backward C-cuts,Paused') throw Error('Preview controls failed')
 console.log('Preview',preview)
 await p.locator('.scr-custom .cat').filter({hasText:'Appearance'}).click()
 await p.waitForTimeout(1700)
 await p.screenshot({path:'reports/'+path.basename(root)+'-head.png'})
 for(const screen of ['teams','setup','custom','settings','franchise','career','online','highlights','arenaedit','shop','home']){
   await p.evaluate(name=>window.__bl.go(name,{}, {root:true}),screen)
   await p.waitForFunction(name=>document.querySelector('.scr-'+name+':not(.out)')?.innerText.trim().length>0,screen,{timeout:5000})
   console.log('Rendered',screen)
 }
 await p.evaluate(async()=>{(await import('./js/flow.js')).startMatch('quick');window.__skipIntro()})
 await p.waitForTimeout(1800)
 const match=await p.evaluate(async()=>{
   const m=await import('./js/gameplay.js'),g=m.game
   const intro=m.skipPregame(),before=g.time
   m.simulate(300)
   const actors=[...g.players,...g.refs]
   return {intro,players:g.players.length,refs:g.refs.length,clockAdvanced:g.time<before,
     finite:actors.every(p=>p.position.toArray().every(Number.isFinite)),
     skates:(actors.flatMap(p=>p.userData.legs||[]).filter(l=>l.getObjectByName('Skate-0')).length+actors.filter(p=>p.userData.rigged && p.getObjectByName('skate.L') && p.getObjectByName('skate.R')).length*2),rigs:g.players.filter(p=>p.userData.rigged).length}
 })
 console.log(match)
 if(!match.intro||match.players!==12||match.refs!==2||!match.clockAdvanced||!match.finite||match.skates!==28||match.rigs!==10) process.exitCode=1
 await p.waitForTimeout(1400)
 await p.screenshot({path:'reports/'+path.basename(root)+'-game.png'})
 await require('./player-test.cjs')(p)
 }catch(e){console.error(e);process.exitCode=1}finally{await browser?.close();server.close()}
})





