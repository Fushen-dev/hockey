// Files stay in the current browser. A storage error leaves the session usable.
let active=null, timer=null;
const tracks=new Map();
const dbReady=new Promise((resolve,reject)=>{
  const request=indexedDB.open('chel27-arena-dj',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('cues');
  request.onsuccess=()=>{request.result.onversionchange=()=>request.result.close();resolve(request.result);};
  request.onerror=()=>reject(request.error);
}).catch(()=>null);

async function storage(cue,file) {
  const db=await dbReady;
  if(!db) throw Error('Local storage unavailable');
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('cues',file===undefined?'readonly':'readwrite');
    const store=tx.objectStore('cues');
    const request=file===undefined?store.get(cue):file===null?store.delete(cue):store.put(file,cue);
    tx.oncomplete=()=>resolve(request.result);
    tx.onabort=()=>reject(tx.error);
  });
}
function assign(cue,file){
  const prior=tracks.get(cue);
  if(prior) URL.revokeObjectURL(prior.url);
  tracks.set(cue,file?{name:file.name,url:URL.createObjectURL(file)}:null);
}
const restored=Promise.all(['entrance','goal','stoppage','menu','break'].map(async cue=>{
  const file=await storage(cue).catch(()=>null);
  if(file && !tracks.has(cue)) assign(cue,file);
}));
export async function chooseTrack(cue,file) {
  if(cue!=='menu') stopDJ();
  assign(cue,file);
  if(cue==='menu') window.dispatchEvent(new Event('menu-track'));
  return storage(cue,file).then(()=>true,()=>false);
}
export async function menuTrack(){
  await restored;
  return tracks.get('menu')?.url || 'assets/overtime.mp3';
}
let duck=1;
export function duckDJ(on){duck=on ? .32 : 1;}
export function stopDJ(){
  clearInterval(timer); timer=null;
  if(active){active.pause(); active.removeAttribute('src'); active.load(); active=null;}
}
export function playDJ(cue,seconds,volume) {
  const track=tracks.get(cue) || (cue==='break'||cue==='stoppage'?{url:'assets/break.mp3'}:null);
  if(!track || volume<=0) return false;
  stopDJ();
  const a=active=new Audio(track.url);
  a.loop=cue==='break';
  a.volume=Math.min(1,volume)*duck;
  a.onended=()=>{if(active===a) stopDJ();};
  a.play().catch(()=>{if(active===a) stopDJ();});
  const end=performance.now()+seconds*1000;
  timer=setInterval(()=>{
    const remaining=end-performance.now();
    if(remaining<=0 || a!==active) {if(a===active) stopDJ();return;}
    a.volume=Math.min(1,volume)*duck*Math.min(1,remaining/400);
  },40);
  return true;
}
export function trackPicker(cue,label){
  const wrap=document.createElement('div'); wrap.className='dj-picker';
  const title=document.createElement('span'), input=document.createElement('input'), clear=document.createElement('button');
  input.type='file'; input.accept='audio/*'; input.setAttribute('aria-label',label);
  clear.textContent='Reset'; clear.className='f dj-reset'; clear.dataset.key='clear-'+cue;
  clear.setAttribute('aria-label','Reset '+label);
  function paint(note=''){
    title.textContent=label+' · '+(tracks.get(cue)?.name || (cue==='menu'?'Overtime':cue==='break'||cue==='stoppage'?'Overtime · Arena edit':'House mix'))+note;
    clear.hidden=!tracks.get(cue);
  }
  async function select(file){
    if(file && (!file.size || (file.type && !document.createElement('audio').canPlayType(file.type)))){
      paint(' · Unsupported audio'); input.value='';return;
    }
    const saved=await chooseTrack(cue,file);
    input.value='';
    paint(saved?'':file?' · This session only':' · Could not clear saved track');
  }
  clear.onclick=()=>select(null);
  input.onchange=()=>{if(input.files[0]) select(input.files[0]);};
  wrap.append(title,input,clear); paint(); restored.then(()=>paint());
  return wrap;
}
