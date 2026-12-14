const assert=require('node:assert/strict');
module.exports=async p=>{
  const snap=name=>p.screenshot({path:'reports/'+(process.env.LIVE?'live-':'local-')+name+'.png'});
  await p.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.includes('overtime.mp3')));
  await p.evaluate(async()=>{
    const {state}=await import('./js/data.js');
    state.home='DAL';state.away='TOR';state.homeUni='alt';
    (await import('./js/flow.js')).startMatch('quick');window.__skipIntro();
  });
  await p.waitForFunction(async()=>!!(await import('./js/gameplay.js')).game?.pregame);
  const glow=await p.evaluate(async()=>{
    const m=await import('./js/gameplay.js'),g=m.game;
    m.skipPregame();
    let n=0;
    g.players.forEach(p=>p.traverse(o=>{if(o.name==='trim'&&o.material.emissiveIntensity===.74)n++}));
    return n;
  });
  console.log('Neon trim',glow);assert.ok(glow>=5);
  await p.waitForTimeout(600);await snap('dallas');
  await p.evaluate(async()=>{
    const m=await import('./js/gameplay.js'),g=m.game;
    const play=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(){window.cue=this;return play.call(this)};
    g.faceoff=0;g.time=.001;m.simulate(1);
  });
  await p.waitForSelector('.ice-break.on',{timeout:4500});
  await p.waitForFunction(()=>window.cue?.currentTime>.3&&cue.src.endsWith('break.mp3'));
  await p.waitForTimeout(700);await snap('icecrew');
  await p.locator('#modBtns button').first().click();
  assert.ok(await p.evaluate(async()=>{const g=(await import('./js/gameplay.js')).game;return !g.crew&&!g.paused&&g.period===2&&g.players.some(p=>p.visible)}));
  console.log('Menu, intermission music, resurfacer and restart passed');
};