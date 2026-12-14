// Run via node _studio/tools/check.cjs . --arena from the repository root.
// Set CHECK_PLAYER=1 to include an online Spotify frame check.
module.exports=async function checkArena(p) {
  const prefix='arena-'
  const assert=require('node:assert/strict')
  const shot=async name=>{await p.waitForTimeout(800);await p.screenshot({path:'reports/'+prefix+name+'.png'})}
  await p.locator('#shopBtn').click()
  await p.waitForSelector('.shop-feature img')
  await p.waitForFunction(()=>[...document.querySelectorAll('.shop img')].every(x=>x.naturalWidth>0))
  console.log('Store',await p.locator('.shop-card').allInnerTexts())
  await shot('shop')
  assert.equal(await p.locator('.shop-card').count(),3)
  assert.equal(await p.locator('.shop-card img[src*="game-day"]').count(),0)
  await p.locator('[data-key=p-coaster]').click()
  await p.waitForSelector('.pd-thumb')
  assert.equal(await p.locator('.pd-thumb').count(),3)
  assert.equal(await p.locator('.pd-price').innerText(),'$12.99')
  await p.locator('[data-key=img1]').click()
  await p.waitForSelector('.pd-main img[src*="coaster-angle"]')
  await p.waitForFunction(()=>document.querySelector('.pd-main img').naturalWidth>0)
  await p.waitForTimeout(750)
  await p.keyboard.press('Escape')
  await p.waitForSelector('.scr-shop:not(.out) [data-key=p-sticker]')
  await p.waitForTimeout(600)
  await p.locator('[data-key=p-sticker]').click()
  await p.locator('[data-key=img1]').click()
  await p.waitForSelector('.demo-caption')
  await shot('demo')
  await p.locator('[data-key=qty] button').last().click()
  assert.equal(await p.locator('.pd-price').innerText(),'$7.98')
  await p.locator('[data-key=buy]').click()
  await p.waitForSelector('.co-pay')
  assert.equal(await p.locator('a.co-pay').count(),0)
  console.log('Checkout disabled, quantity and gallery passed')
  await p.evaluate(()=>__bl.go('shop',{}, {root:true}))
  await p.setViewportSize({width:390,height:844})
  await p.waitForSelector('.shop-card')
  await shot('phone')
  console.log('Phone overflow',await p.locator('.shop').evaluate(node=>[node.scrollWidth,node.clientWidth,node.scrollHeight,node.clientHeight]))
  await p.setViewportSize({width:1280,height:720})
  await p.evaluate(()=>__bl.go('home',{}, {root:true}))
  await p.waitForTimeout(900)
  await p.locator('#musicBtn').click()
  await p.waitForSelector('.music-deck')
  await shot('music')
  assert.equal(await p.locator('.music-row').count(),4)
  assert.equal(await p.locator('.music-deck iframe').count(),0)
  if(process.env.CHECK_PLAYER){
    await p.locator('.music-row').first().click()
    await p.waitForSelector('.music-deck iframe')
    const frame=p.frameLocator('.music-deck iframe')
    await frame.getByText('NHL 26 Soundtrack',{exact:false}).first().waitFor({timeout:15000})
    await shot('spotify')
    console.log('Spotify playlist renders inside game')
    await p.locator('[data-key=house]').click()
  }
  await p.evaluate(()=>{
    window.__starts=0
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(){window.__song=this;return play.call(this)}
    const sound=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(Math.abs(this.buffer.duration-.48)<.001)window.__whistle=true
      return sound.apply(this,args)
    }
    const start=OscillatorNode.prototype.start
    OscillatorNode.prototype.start=function(...args){window.__starts++; return start.apply(this,args)}
  })
  for(const cue of ['Entrance','Goal','Whistle']){
    const count=await p.evaluate(()=>window.__starts)
    await p.locator('[data-key=cue-'+cue+']').click()
    if(cue==='Whistle'){
      await p.waitForFunction(()=>window.__whistle && window.__song?.currentTime>0 && __song.src.endsWith('break.mp3'),null,{timeout:5000})
    } else assert.ok(await p.evaluate(()=>window.__starts)>count+10)
    await p.locator('[data-key=stop]').click()
  }
  console.log('Entrance, goal, whistle and arena edit passed')
  await p.locator('[data-key=dj]').click()
  await p.waitForSelector('.dj-picker')
  await shot('settings')
  const file=Buffer.alloc(16044)
  file.write('RIFF');file.writeUInt32LE(16036,4);file.write('WAVEfmt ',8);file.writeUInt32LE(16,16)
  file.writeUInt16LE(1,20);file.writeUInt16LE(1,22);file.writeUInt32LE(8000,24);file.writeUInt32LE(16000,28)
  file.writeUInt16LE(2,32);file.writeUInt16LE(16,34);file.write('data',36);file.writeUInt32LE(16000,40)
  for(let i=0;i<8000;i++)file.writeInt16LE(Math.round(1000*Math.sin(i*.3)),44+i*2)
  await p.locator('input[aria-label="Goal song"]').setInputFiles({name:'test-cue.wav',mimeType:'audio/wav',buffer:file})
  await p.waitForSelector('[data-key=clear-goal]:visible')
  await p.reload()
  await p.waitForSelector('#bootPress:enabled')
  await p.keyboard.press('Enter')
  await p.waitForSelector('.tile')
  await p.evaluate(()=>__bl.go('settings',{cat:2},{root:true}))
  await p.waitForSelector('[data-key=clear-goal]:visible')
  assert.ok(await p.evaluate(async()=> (await import('./js/arena-dj.js')).playDJ('goal',1,.1)))
  await p.locator('[data-key=clear-goal]').click()
  await p.waitForSelector('[data-key=clear-goal]',{state:'hidden'})
  console.log('Browser audio file saved across reload, playable and cleared')
  await p.evaluate(()=>__bl.go('home',{}, {root:true}))
  await p.waitForTimeout(750)

  await p.evaluate(async()=>{(await import('./js/flow.js')).startMatch('quick');window.__skipIntro()})
  await p.waitForSelector('body.in-game #game3d canvas')
  await p.waitForFunction(async()=>!!(await import('./js/gameplay.js')).game?.pregame)
  const stage=async t=>p.evaluate(async t=>{
  const m=await import('./js/gameplay.js'),e=(await import('./js/engine3d.js')).engine, g=m.game
  g.paused=false;g.pregame.t=t;g.pregame.stage=-1;m.simulate(1);g.paused=true
  return {beams:e.beams.filter(b=>b.cone.visible).length,house:e.house.value}
  },t)
  assert.equal((await stage(1.1)).beams,6)
  await shot('intro')
  await stage(6.4)
  await shot('lineup')
  await p.evaluate(async()=>{(await import('./js/data.js')).state.reduceFlash=true})
  assert.equal((await stage(7.3)).beams,0)
  await p.evaluate(async()=>{const m=await import('./js/gameplay.js');m.skipPregame(); m.game.paused=false; m.simulate(154)})
  await shot('match')
  const lighting=await p.evaluate(async()=>{const e=(await import('./js/engine3d.js')).engine;return [e.house.value,e.entranceLights.reduce((sum,l)=>sum+l.intensity,0),e.contacts.count,e.jumbo.visible]})
  assert.deepEqual(lighting,[1,0,14,false])
  console.log('Lighting',lighting)
  await p.locator('#btnCamCycle').click()
  await p.waitForTimeout(1200)
  await shot('endzone')
  assert.equal(await p.evaluate(async()=> (await import('./js/data.js')).state.cam),'endzone')
  console.log('End zone camera selected')
  await p.evaluate(async()=>{
   const {game}=await import('./js/gameplay.js')
   game.puck.position.set(-17,.05,0);game.paused=true;game.goalTimer=3.0
  })
  await p.waitForTimeout(1000)
  await shot('goal')
  assert.ok(await p.evaluate(async()=> (await import('./js/engine3d.js')).engine.goalRibbon))
}
