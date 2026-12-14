import { register, h, btn, go, setFocus, toast } from '../ui.js';
import { state } from '../data.js';
import { startMusic, stopMusic, musicPlaying } from '../menuaudio.js';
import { playSfx, playGoalSong, playEntrance, playOrgan, stopArenaMusic } from '../audio.js';
import { stageFor } from '../app.js';

// The player is only created on selection. Provider audio uses Spotify's
// own controls and never gets routed through the match audio graph.
const selections = [
  ['NHL 26 Soundtrack', 'EA SPORTS NHL', 'playlist/3MmcRDXnOcGUGCefCDwL39'],
  ['Chelsea Dagger', 'The Fratellis', 'track/1bCmvezFg5MRcENzCGG1Cy'],
  ['All The Small Things', 'blink-182', 'track/2m1hi0nfMR9vdGC8UcrnwU'],
  ['Kernkraft 400', 'Zombie Nation · Sport Chant Stadium Remix', 'track/3f2fyR55BFMl3ZWS5S3BUZ']
];
let resumeMenu=false;
register('music',{
  title:'Arena music',kicker:'CHEL 27',
  render(el) {
    stageFor('settings','plain');
    resumeMenu=musicPlaying();
    stopMusic(.22);
    const deck=h('div',{class:'panel music-deck'});
    const title=h('h1',{class:'h-l'},'Arena music');
    const list=h('div',{class:'music-list'});
    const now=h('div',{class:'kicker'},'In the rink');
    const reset=()=>{
      stopArenaMusic();
      for(const row of list.children) row.removeAttribute('aria-current');
      deck.replaceChildren(now,h('h2',{},'House mix'),
        h('p',{},'Canadian home games open with O Canada. A rink organ plays When the Saints Go Marching In after goals.'),
        h('div',{class:'cue-buttons'},...[
          ['Entrance',()=>playEntrance(13)],['Goal',()=>playGoalSong(state.home)],['Whistle',()=>{playSfx('whistle');playOrgan(0)}]
        ].map(([name,play])=>btn(name,()=>{
          if(state.muted || !state.musicVol) return toast('Turn up music and enable game audio in Settings','warn');
          play(); now.textContent='Preview  /  '+name;
        },'',{key:'cue-'+name})),btn('Stop',()=>{stopArenaMusic();now.textContent='In the rink';},'',{key:'stop'})),
        btn('Set your tracks',()=>go('settings',{cat:2}),'primary',{key:'dj'}),
        h('p',{class:'music-note'},'Choose a Spotify selection to listen here. Open it in Spotify to keep listening during a match. Some tracks have explicit lyrics.'));
      now.textContent='In the rink';
    };
    for(const [name,artist,id] of selections) {
      const button=h('button',{class:'f music-row','data-key':id,onclick:()=>{
        stopArenaMusic();
        for(const row of list.children) row.removeAttribute('aria-current');
        button.setAttribute('aria-current','true');
        if (matchMedia('(max-width:760px)').matches) requestAnimationFrame(()=>deck.scrollIntoView({block:'nearest'}));
        const link=h('a',{class:'f btn primary',target:'_blank',rel:'noopener noreferrer',href:'https://open.spotify.com/'+id},'Open in Spotify');
        deck.replaceChildren(h('div',{class:'kicker'},'Spotify  /  '+artist),
          h('iframe',{title:name,src:'https://open.spotify.com/embed/'+id+'?theme=0',width:'100%',height:id.startsWith('playlist')?232:152,allow:'autoplay; encrypted-media; fullscreen; picture-in-picture',referrerpolicy:'strict-origin-when-cross-origin'}),
          link,btn('Back to house mix',()=>{reset();setFocus(button,true);},'',{key:'house'}),
          h('p',{class:'music-note'},'Use the Spotify player to start playback. Availability and preview length depend on Spotify.'));
      }},h('span',{},h('b',{},name),h('small',{},artist)),h('span',{'aria-hidden':'true'},'▶'));
      list.append(button);
    }
    reset();
    el.append(h('div',{class:'music-layout scroll'},h('div',{},title,h('div',{class:'kicker'},'Listen on Spotify'),list),deck));
    setFocus(list.firstChild,true);
  },
  leave(){
    document.querySelector('.music-deck iframe')?.remove();
    stopArenaMusic();
    if(resumeMenu) startMusic();
  }
});
