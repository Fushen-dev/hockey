// Run inside Playwright in a fresh profile, after the Quick Play smoke test.
module.exports=async p=>{
 const results=await p.evaluate(async()=>{
  const m=await import('./js/gameplay.js'), rig=await import('./js/skater.js')
  const {state}=window.__bl, ok=(t,msg)=>{if(!t)throw Error(msg)}
  const report={}, actor=m.game.human
  actor.rotation.set(0,0,0); actor.position.set(0,0,0)
  const skin=actor.getObjectByName('jersey').skeleton
  ok(skin.bones.length===32,'Skeleton missing bones')
  ok(new Set(m.game.players.filter(p=>!p.userData.goalie).map(p=>p.getObjectByName('jersey').skeleton)).size===10,'Shared pose')
  const modes=['Stride','Ready','Idle','Reverse','CrossLeft','CrossRight','Brake','Reach','Handle','Check','Salute','Guard','Windup','Release']
  const stick=actor.getObjectByName('stick'), gloves=['glove.L','glove.R'].map(n=>actor.getObjectByName(n))
  const zero=new THREE.Vector3(),dir=new THREE.Vector3(),hit=new THREE.Vector3(),foot=new THREE.Vector3()
  let worst=0,penetration=0,clearance=0
  for(const mode of modes){
   for(let i=0;i<=60;i++){
    rig.replayPose(actor,mode,i/60)
    actor.updateMatrixWorld(true)
    skin.update()
    ok(skin.boneMatrices.every(Number.isFinite),'Bad matrix '+mode)
    zero.setFromMatrixPosition(stick.matrixWorld)
    dir.set(0,1,0).transformDirection(stick.matrixWorld)
    if(mode!=='Guard')for(const g of gloves){
     hit.setFromMatrixPosition(g.matrixWorld)
     worst=Math.max(worst,hit.sub(zero).cross(dir).length())
    }
    const heights=['skate.R','skate.L'].map(n=>{
     const idx=skin.bones.findIndex(b=>b.name===n)
     return foot.set(n.endsWith('R')?-.1:.1,0,0).applyMatrix4(skin.boneInverses[idx]).applyMatrix4(skin.bones[idx].matrixWorld).y
    })
    penetration=Math.min(penetration,...heights)
    clearance=Math.max(clearance,Math.min(...heights))
   }
  }
  report.clips=modes.length
  report.maxGripGapMM=Math.round(worst*1000)
  report.minRunnerMM=Math.round(penetration*1000)
  report.maxSupportHeightMM=Math.round(clearance*1000)
  ok(worst<.015&&penetration>-.01&&clearance<.012,JSON.stringify(report))
  state.mode='practice'
  m.startGame()
  const g=m.game, u=g.human.userData, keys=m.keys
  const trace=[]
  function move(expected,commands,frames){
   for(const key of ['w','a','s','d','c'])keys[key]=commands.includes(key)
   m.simulate(frames)
   const current=u.overlay||u.motion
   ok(expected.includes(current),'Expected '+expected+' got '+current)
   trace.push(current)
  }
  move('Stride','d',60)
  move('Brake','a',2)
  move(['CrossLeft','CrossRight'],'s',9)
  move('Reverse','sc',6)
  m.triggerDeke()
  move('Handle','d',6)
  move(['Stride','Reverse','CrossLeft','CrossRight','Brake','Ready'],'',23)
  g.charging=true
  move('Windup','',6)
  g.charging=false
  m.triggerShoot(.82)
  move('Release','',3)
  report.practice=trace
  state.mode='shootout'; m.startGame(); m.simulate(6)
  ok(m.game.players.length===2&&m.game.human.userData.rigged,'Shootout')
  report.shootout=true
  state.mode='5v5'; m.startOnlineGame({role:'host'})
  const packet=m.netSnapshot()
  m.startOnlineGame({role:'guest'}); m.applySnapshot(packet); m.simulate(5)
  ok(m.game.players.every(o=>o.userData.goalie||o.userData.rigged&&o.userData.net),'Guest')
  report.localSnapshot=true
  m.stopGame()
  const viewer=await import('./js/highlights.js')
  const hl={home:state.home,away:state.away,players:[{name:'Test',side:0,num:19,custom:true}],score:[1,0],label:'Test',date:Date.now(),frames:Array.from({length:90},(_,i)=>[0,.05,0,0,i*.05,0]),poses:Array.from({length:90},(_,i)=>[['Stride',(i%30)/30,null,0]])}
  ok(viewer.playHighlight(hl,()=>{}),'Highlight opening failed')
  return report
 })
 console.log(results)
 await p.waitForTimeout(600)
 await p.evaluate(async()=>{const h=await import('./js/highlights.js'); h.closeViewer(); if(h.viewerOpen())throw Error('Highlight exit failed')})
}


