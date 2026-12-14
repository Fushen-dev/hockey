// A single download contains independent MP3s. Decode only the current call.
// The event priority and generation guard keep late network/decode results off air.
import { ROSTERS } from './rosters.js';
const byName=new Map(ROSTERS.flatMap(([t,players])=>players.map((p,i)=>[p[0],'name.'+t[0]+'.'+i])));
import { state, TM } from './data.js';
import { voiceContext, duckArena } from './audio.js';

let loading, catalog, clips, current, follow, hide, epoch=0;
const lastIndex=new Map(), lastCall=new Map();
const levels={
  pass:1, turn:1, loose:1, rush:1, slot:1, restart:1,
  intro:2, ready:2, quick:2, draw:2, second:2, third:2, minute:2, attempt:2, shootout:2, otstart:2,
  shot:3, one:3, backhand:3, hit:3,
  pad:4, glove:4, rebound:4, blocker:4, block:4, post:4, ice:4, offside:4,
  penalty:5, injury:5, fight:5, fightend:5, period:5, overtime:5,
  name:2, roar:6, win:6, goal:6, first:6, late:6, otgoal:6, sogoal:6, lead:6, tie:6, final:6, soend:6
};
const enabled=()=>state.commOn && !state.muted && state.commVol>0;

export function loadBooth(){
  if(loading) return loading;
  const get=async(name,method)=>{
    const res=await fetch('assets/booth/'+name+'?v=show2');
    if(!res.ok) throw Error('Audio unavailable');
    return res[method]();
  };
  loading=Promise.all([get('index.json','json'),get('calls.bin','arrayBuffer')])
    .then(([index,bytes])=>{catalog=index;clips=bytes;return true;})
    .catch(()=>{loading=null;return false;});
  return loading;
}

function caption(text,analyst=false){
  const el=document.getElementById('commBox');
  if(!el) return;
  clearTimeout(hide);
  el.hidden=!text;
  el.dataset.role=analyst?'analyst':'play';
  el.querySelector('b').textContent=analyst?'Analysis':'PXP';
  el.querySelector('#commText').textContent=text;
  if(text) hide=setTimeout(()=>{el.hidden=true;},Math.max(2800,text.length*60));
}
function cut(){
  epoch++;
  clearTimeout(follow);
  if(current?.node){
    current.node.onended=null;
    current.node.stop();
    current.node.disconnect();
  }
  if(current?.speech) window.speechSynthesis.cancel();
  current=null;
  duckArena(false);
}
export function stopBooth(){
  cut();
  caption('');
  lastCall.clear();
}
export function updateBooth(){
  if(!enabled() || (current?.analyst && !state.analysisOn)) cut();
  else if(current?.gain) current.gain.gain.value=state.commVol * (current.priority===6 ? 1.14 : 1);
}

export function call(key,detail='',after='',scorer=''){
  const now=performance.now(), type=key.split('.')[0];
  const analyst=type==='analysis', priority=levels[type]??1;
  if(analyst && !state.analysisOn) return;
  if(current && current.priority>=priority) return;
  // Leave space for skating, crowd noise and the sound of the puck.
  const gap=type==='name'?1650:priority===1?3100:priority===3?1150:priority===4?700:0;
  if(!after && now-(lastCall.get(priority)??-Infinity)<gap) return;
  if(priority<=3 && !after && now-(lastCall.get(key)??-Infinity)<(type==='name'?6500:type==='team'||type==='player'?15000:3200)) return;
  cut();
  lastCall.set(priority,now); lastCall.set(key,now);
  const ticket=epoch;
  current={priority,analyst};
  const ctx=enabled()?voiceContext():null;
  const done=()=>{
    if(epoch!==ticket) return;
    current=null;
    duckArena(false);
    if(scorer && enabled() && byName.has(scorer)){
      call(byName.get(scorer),scorer+'!',after);
      return;
    }
    if(after && state.analysisOn) follow=setTimeout(()=>{
      if(epoch===ticket) call('analysis.'+after);
    },320);
  };
  async function deliver(){
    const ready=catalog || await loadBooth();
    if(epoch!==ticket) return;
    if(priority<4 && performance.now()-now>1200){done();return;}
    const options=ready && catalog.calls[key];
    let entry;
    if(options?.length){
      const i=lastIndex.has(key)?(lastIndex.get(key)+1)%options.length:Math.floor(Math.random()*options.length);
      lastIndex.set(key,i); entry=options[i];
    }
    const words=entry?.[2]||detail;
    if(!words){done();return;}
    caption(detail||words,analyst);
    if(!enabled() || !ctx){done();return;}
    if(entry) {
      try {
        const [offset,length]=entry;
        const sound=await ctx.decodeAudioData(clips.slice(offset,offset+length));
        if(epoch!==ticket) return;
        if(!enabled() || ctx.state!=='running'){done();return;}
        const node=ctx.createBufferSource(),gain=ctx.createGain();
        node.buffer=sound;
        gain.gain.value=state.commVol;
        if(priority===6){
          gain.gain.value=state.commVol*1.14;
          if(type!=='roar'){
            const t=ctx.currentTime;
            node.playbackRate.setValueAtTime(1.04,t);
            node.playbackRate.linearRampToValueAtTime(1.16,t+.26);
            node.playbackRate.linearRampToValueAtTime(1.01,t+.89);
          }
        }
        node.connect(gain).connect(ctx.destination);
        current.node=node; current.gain=gain;
        node.onended=done;
        duckArena(true);
        node.start();
        return;
      } catch { /* Older browsers may lack an MP3 decoder. */ }
    }
    if(epoch!==ticket) return;
    if('speechSynthesis' in window && window.SpeechSynthesisUtterance){
      const speech=new SpeechSynthesisUtterance(words);
      speech.lang='en-US'; speech.rate=1.08; speech.volume=state.commVol;
      speech.onend=done; speech.onerror=done;
      current.speech=speech;
      window.speechSynthesis.speak(speech);
    } else done();
  }
  deliver().catch(()=>{if(epoch===ticket) done();});
}

function club(side){
  const team=TM[side===0?state.home:state.away];
  return team && catalog?.names[team.a]?.[0]===team.name ? team.a : null;
}

export function describeGoal(g,side,detail){
  const diff=g.score[side]-g.score[1-side];
  let key='goal';
  if(g.mode==='shootout') key='sogoal';
  else if(g.period==='OT') key='otgoal';
  else if(g.mode==='5v5'){
    if(g.period===3 && g.time<=60 && diff===1) key='late';
    else if(g.score[0]+g.score[1]===1) key='first';
    else if(diff===0) key='tie';
    else if(diff===1) key='lead';
  }
  const analysis=g.mode!=='5v5'||key==='otgoal'?'':key==='first'||key==='tie'?key:'goal';
  const scorer=g.goalEvents?.at(-1)?.scorer;
  if((key==='first'||key==='goal'||key==='lead') && (g.score[side]===1||Math.random()<.6)) key='roar';
  call(key,detail,analysis,scorer);
}
export function describeFinal(g){
  const id=club(g.score[0]>g.score[1]?0:1);
  if(id && g.score[0]!==g.score[1]) call('win.'+id);
  else call('final');
}

// Sample puck possession once per rendered frame, including network snapshots.
export function trackPlay(g){
  if(g.paused || g.over || g.fight || g.pregame || g.goalTimer>0 || g.replayMode ||
    g.mode!=='5v5' || g.stoppageTimer>0 || g.faceoff>0) {
    g.boothCarrier=null; g.boothZone=false;
    return;
  }
  const p=g.carrier;
  if(!p || p.userData.goalie) return;
  const u=p.userData,side=u.side,id=club(side);
  const x=p.position.x*(side===0?1:-1);
  const changed=g.boothCarrier!==p;
  const otherSide=g.boothCarrier && g.boothCarrier.userData.side!==side;
  const entered=x>6.8 && (!g.boothZone || otherSide);
  const close=x>13 && x<17.5 && Math.abs(p.position.z)<2.7;
  const name=u.info.name;
  if(changed && byName.has(name) && (!entered || Math.random()<.55)) call(byName.get(name),name);
  else if(entered) call(id?'team.'+id:'rush');
  else if(close && !g.boothSlot) call('slot');
  else if(changed && g.boothCarrier){
    if(id && name===catalog.names[id][1]) call('player.'+id);
    else if(otherSide) call('turn','Picked up by '+name+'.');
    else call('pass',name+' takes possession.');
  }
  g.boothZone=x>6.8; g.boothSlot=close; g.boothCarrier=p;
}
