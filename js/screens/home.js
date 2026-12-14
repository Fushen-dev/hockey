import { register, h, go, ctx, setFocus, wipe } from '../ui.js';
import { TABS, artStyle, stageHome, esc, MODES, crest } from '../app.js';
import { TM, state, customPro } from '../data.js';
import { save, level } from '../store.js';
import {selections,selectMusic} from '../menu-playlist.js';
import { uiSound } from '../menuaudio.js';

let tabIdx = 0;

function paintTabs() {
  const nav = document.getElementById('tabs');
  nav.innerHTML = '';
  nav.append(h('span', { class: 'tab-k k-LB' }, 'Q'));
  TABS.forEach((t, i) => nav.append(h('button', { class: 'tab' + (i === tabIdx ? ' on' : ''), role: 'tab', 'aria-selected': i === tabIdx, onclick: () => switchTab(i - tabIdx) }, t.label)));
  nav.append(h('span', { class: 'tab-k k-RB' }, 'E'));
}

function switchTab(d) {
  if (!d) return;
  tabIdx = (tabIdx + d + TABS.length) % TABS.length;
  uiSound('tab');
  go('home', { tab: tabIdx }, { replace: true });
}

function tile(t) {
  const road = t.road ? h('em', { class: 'tag road t-tag' }, `Phase ${t.road}`) : (t.id === 'quick' ? h('em', { class: 'tag live t-tag' }, 'Playable') : null);
  return h('button', {
    class: 'f tile' + (t.big ? ' big' : ''), 'data-key': t.id, 'data-a': '',
    onclick: () => { if (t.to === 'teams') wipe(); go(t.to, t.p || {}); }
  },
  h('div', { class: 'tile-art', style: artStyle(t.art) }),
  road,
  h('div', { class: 't-k' }, t.k),
  h('div', { class: 't-t' }, t.t),
  h('div', { class: 't-d' }, t.d),
  h('div', { class: 't-go' }, t.road ? 'View plan' : 'Enter', ' ›'));
}

function rail(tab) {
  const home = TM[state.home], away = TM[state.away];
  const lv = level();
  const s = save.stats;
  const cards = [];
  if (tab.id === 'play') {
    cards.push(h('button', { class: 'f news feat', 'data-key': 'n-modes', 'data-a': '', onclick: () => go('modes') },
      h('div', { class: 'news-art', style: artStyle('online') }),
      h('small', {}, 'Game modes'), h('b', {}, 'All seven modes'), h('p', {}, 'Browse every mode, what it offers today and what is coming next.')));
  } else {
    cards.push(h('button', { class: 'f news feat', 'data-key': 'n-match', 'data-a': '', onclick: () => { wipe(); go('teams', { mode: 'quick' }); } },
      h('div', { class: 'news-art', style: artStyle('quick') }),
      h('small', {}, 'Tonight · Featured matchup'), h('b', {}, `${esc(away.name)} at ${esc(home.name)}`), h('p', {}, `${esc(away.full)} visit ${esc(home.full)}. Jump straight in.`)));
  }
  cards.push(h('button', { class: 'f news', 'data-key': 'n-career', 'data-a': '', onclick: () => go('stats') },
    h('small', {}, 'Your season'),
    h('b', {}, s.gp ? `${s.w}-${s.l}-${s.otl} · LV ${lv.lv}` : 'No games played yet'),
    h('p', {}, s.gp ? `${s.gf} goals for, ${s.ga} against across ${s.gp} game${s.gp === 1 ? '' : 's'}.` : 'Finish a Quick Play or Tournament game and it will be recorded here.')));
  cards.push(h('button',{class:'f news soundtrack','data-key':'nhl26','data-a':'', onclick:()=>{
    if(!state.musicVol) return go('settings',{cat:2});
    if(!document.getElementById('menuPlaylist'))selectMusic(selections[0][2]);
    else document.querySelector('#menuPlaylist select').focus();
  }},h('small',{},'Spotify  /  Menu music'),h('b',{},'▶  NHL 26 Soundtrack')));
  cards.push(h('button', { class: 'f news', 'data-key': 'n-build', 'data-a': '', onclick: () => go('credits', { roadmap: true }) },
    h('small', {}, 'Build notes'), h('b', {}, 'Broadcast update'), h('p', {}, 'Meet the new commentary team. See the 3D crest in Shop.')));
  return h('aside', { class: 'rail' }, h('div', { class: 'rail-h', 'data-a': '' }, h('span', { class: 'kicker' }, 'Featured')), cards);
}

register('home', {
  tabs: true,
  hints: [['NAV', 'Navigate'], ['A', 'Select'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['Y', 'Game modes']],
  render(el, p) {
    if (p.tab !== undefined) tabIdx = p.tab;
    const tab = TABS[tabIdx];
    paintTabs();
    stageHome();
    const tiles = h('div', { class: `home-tiles n${tab.tiles.length}` }, tab.tiles.map(tile));
    const hero = h('div', { class: 'home-hero' },
      h('div', { class: 'kicker', 'data-a': '' }, `${TM[state.home].full}`),
      h('div', { class: 'hero-name', 'data-a': '' }, customPro.name),
      h('div', { class: 'hero-sub', 'data-a': '' }, `#${customPro.num} · ${customPro.pos || 'C'} · ${level().lv > 1 ? 'Level ' + level().lv : 'Rookie season'}`));
    el.append(h('div', { class: 'home' }, tiles, hero, rail(tab)));
    ctx.onTab = switchTab;
    ctx.onAction = k => { if (k === 'Y') go('modes'); };
    const first = el.querySelector('.tile');
    if (first) setFocus(first, true);
  },
  leave() { document.getElementById('tabs').classList.remove('on'); }
});
