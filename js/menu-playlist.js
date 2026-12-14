export const selections = [
  ['NHL 26 Soundtrack', 'EA SPORTS NHL', 'playlist/3MmcRDXnOcGUGCefCDwL39'],
  ['Chelsea Dagger', 'The Fratellis', 'track/1bCmvezFg5MRcENzCGG1Cy'],
  ['All The Small Things', 'blink-182', 'track/2m1hi0nfMR9vdGC8UcrnwU'],
  ['Kernkraft 400', 'Zombie Nation · Sport Chant Stadium Remix', 'track/3f2fyR55BFMl3ZWS5S3BUZ']
];

const key='chel27.menu.spotify';
let selected='',panel=null;
try{selected=localStorage.getItem(key)||'';}catch{}
export function selectMusic(id){
  selected=selections.some(row=>row[2]===id)?id:'';
  try{localStorage.setItem(key,selected);}catch{}
  window.dispatchEvent(new Event('menu-source'));
}
export function closePlayer(){
  panel?.remove();panel=null;
}
export function openPlayer(){
  closePlayer();
  const entry=selections.find(row=>row[2]===selected);
  if(!entry)return false;
  panel=document.createElement('aside');
  panel.id='menuPlaylist';
  panel.setAttribute('aria-label','Menu music');
  const pick=document.createElement('select');
  pick.setAttribute('aria-label','Change menu music');
  for(const [title,,id] of selections)pick.add(new Option(title,id,false,id===selected));
  pick.add(new Option('Original / local track',''));
  pick.onchange=()=>selectMusic(pick.value);
  const close=document.createElement('button');
  close.textContent='×';close.title='Return to original or local track';
  close.setAttribute('aria-label',close.title);
  close.onclick=()=>selectMusic('');
  const embed=document.createElement('iframe');
  embed.src='https://open.spotify.com/embed/'+selected+'?theme=0';
  embed.title=entry[0];embed.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
  embed.height=152;
  const move=document.createElement('button');
  move.textContent='↔';move.title='Move player to the other side';
  move.setAttribute('aria-label',move.title);
  move.onclick=()=>panel.classList.toggle('left');
  const link=document.createElement('a');
  link.href='https://open.spotify.com/'+selected;link.target='_blank';link.rel='noopener noreferrer';
  link.textContent='Open in Spotify ↗';
  const note=document.createElement('small');
  note.textContent='Press play · Spotify may limit previews';
  panel.append(pick,move,close,embed,note,link);
  document.body.append(panel);
  return true;
}
