const assert = require('node:assert/strict');
module.exports = async function testBooth(p) {
  const shot = async name => {
    await p.waitForTimeout(900);
    await p.screenshot({path:'reports/'+(process.env.LIVE?'live-':'local-')+name+'.png'});
  };
  await p.locator('#shopBtn').click();
  await p.waitForSelector('[data-key=p-print3d] img[src*="print-front"]');
  await shot('crest-shop');
  await p.locator('[data-key=p-print3d]').click();
  await p.waitForSelector('.pd-thumb');
  assert.equal(await p.locator('.pd-price').innerText(),'$24.99');
  assert.equal(await p.locator('.pd-thumb').count(),3);
  for (const i of [0,1,2]) {
    await p.locator('[data-key=img'+i+']').click();
    await p.waitForFunction(()=>document.querySelector('.pd-main img')?.naturalWidth>=1200);
    if(i===0) await shot('crest');
  }
  const stats=await p.evaluate(async()=>{
    const {loadBooth}=await import('./js/commentary.js');
    if(!await loadBooth()) throw Error('Voice bank unavailable');
    const dir='assets/booth/';
    const map=await (await fetch(dir+'index.json')).json();
    const data=await (await fetch(dir+'calls.bin')).arrayBuffer();
    const ctx=new AudioContext();
    const parts=Object.values(map.calls).flat();
    let count=0,seconds=0;
    for(const [pos,len] of parts){
      const buffer=await ctx.decodeAudioData(data.slice(pos,pos+len));
      if(buffer.duration<.15 || !buffer.getChannelData(0).some(v=>Math.abs(v)>.09)) throw Error('Silent call at '+pos);
      count++;seconds+=buffer.duration;
    }
    await ctx.close();
    return {count,seconds:Math.round(seconds),teams:Object.keys(map.names).length};
  });
  console.log('Clip checks',stats);
  assert.equal(stats.teams,32);
  assert.ok(stats.count>=200);
  await p.evaluate(()=>{
    const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop;
    window.calls=[];
    proto.start=function(...args){
      if(this.buffer?.duration && !this.loop) {
        window.calls.push({len:this.buffer.duration,label:document.querySelector('#commBox b').textContent});
        this.__probe=window.calls.at(-1);
      }
      return start.apply(this,args);
    };
    proto.stop=function(...args){ if(this.__probe) this.__probe.stopped=true;return stop.apply(this,args); };
    window.__bl.go('settings',{cat:2},{root:true});
  });
  await p.locator('[data-key=preview-voice]').click();
  await p.waitForFunction(()=>window.calls.some(c=>!c.stopped&&c.len>1&&c.label==='PXP'));
  await shot('booth-options');
  await p.waitForFunction(()=>window.calls.some(c=>!c.stopped&&c.len>1&&c.label==='Analysis'),null,{timeout:7000});
  await p.locator('[data-key=stop-voice]').click();
  assert.ok(await p.evaluate(()=>calls.some(c=>c.label==='Analysis'&&c.stopped)));
  console.log('Commentary preview, analyst handoff and stop passed');
  await p.evaluate(async()=>{
    const {state}=await import('./js/data.js');
    const {call,stopBooth}=await import('./js/commentary.js');
    state.commOn=false;
    window.calls=[];
    call('goal','Test goal');
    if(document.querySelector('#commText').textContent!=='Test goal') throw Error('Missing caption');
    stopBooth();state.commOn=true;
    state.analysisOn=false;
    call('analysis.first');
    state.analysisOn=true;
    if(calls.length) throw Error('Audio leaked while disabled');
    __bl.go('home',{}, {root:true});
  });
  await p.waitForTimeout(900);
  await p.evaluate(async()=>{(await import('./js/flow.js')).startMatch('quick');window.__skipIntro()});
  await p.waitForFunction(async()=>!!(await import('./js/gameplay.js')).game?.pregame);
  await p.waitForFunction(()=>window.calls.some(c=>!c.stopped&&c.len>2&&c.label==='PXP'));
  await p.evaluate(async()=>{
    const m=await import('./js/gameplay.js'),g=m.game;
    m.skipPregame();
    if(!calls.some(c=>c.stopped&&c.len>2)) throw Error('Intro call survived skip');
    g.faceoff=0; g.carrier=null;g.lastTouch=g.players.find(p=>p.userData.side===0&&!p.userData.goalie);
    g.puck.position.set(17.52,.05,0);g.puckVel.set(2,0,0);
    window.calls=[];
    m.simulate(1);
    if(g.score[0]!==1)throw Error('Did not score');
  });
  await p.waitForFunction(()=>window.calls.some(c=>!c.stopped&&c.len>1&&c.label==='PXP'));
  await shot('goal-call');
  await p.waitForFunction(()=>window.calls.some(c=>!c.stopped&&c.label==='Analysis'),null,{timeout:6500});
  await p.evaluate(async()=>{
    const m=await import('./js/gameplay.js');
    m.togglePause();
    if(!calls.some(c=>c.label==='Analysis'&&c.stopped)) throw Error('Analyst did not stop');
    m.stopGame();
  });
  console.log('Pregame, skip, goal, analysis, pause and exit passed');
};
