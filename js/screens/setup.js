import { register, h, optRow, sliderRow, btn, setFocus, ctx, focused, go } from '../ui.js';
import { TM, state, ARENAS } from '../data.js';
import { crest, DIFF, fmtLen, MODES, stageMatchup, starter, esc } from '../app.js';
import { startMatch } from '../flow.js';
import { persist, save } from '../store.js';
import { keyName } from '../input.js';

const ONOFF = [[true, 'On'], [false, 'Off']];
let cat = 0;

export function ruleRows(onChange) {
  const preset = () => (state.penalties && state.icing && state.offside && state.fighting ? 'sim' : !state.penalties && !state.icing && !state.offside ? 'arcade' : 'custom');
  return [
    optRow({ key: 'rules', label: 'Rule set', options: [['sim', 'Simulation'], ['arcade', 'Arcade'], ['custom', 'Custom']], get: preset,
      set: v => { if (v === 'sim') Object.assign(state, { penalties: true, icing: true, offside: true, fighting: true }); if (v === 'arcade') Object.assign(state, { penalties: false, icing: false, offside: false, fighting: true }); state.rules = v; },
      onChange: () => onChange && onChange(true), desc: 'Simulation enables every whistle. Arcade removes penalties, icing and offside for non-stop play.' }),
    optRow({ key: 'per', label: 'Period length', options: [[60, '1:00'], [120, '2:00'], [180, '3:00'], [240, '4:00'], [300, '5:00']], get: () => state.periodLen, set: v => (state.periodLen = v), onChange, desc: 'Running clock per period. Three periods, then sudden-death overtime if tied.' }),
    optRow({ key: 'pen', label: 'Penalties', options: ONOFF, get: () => state.penalties, set: v => (state.penalties = v), onChange, desc: 'Late hits and fights send players to the box and create power plays.' }),
    optRow({ key: 'icing', label: 'Icing', options: ONOFF, get: () => state.icing, set: v => (state.icing = v), onChange, desc: 'Dumping the puck from behind centre past the opposing goal line stops play.' }),
    optRow({ key: 'offside', label: 'Offside', options: ONOFF, get: () => state.offside, set: v => (state.offside = v), onChange, desc: 'Attackers may not enter the zone ahead of the puck.' }),
    optRow({ key: 'fight', label: 'Fighting', options: ONOFF, get: () => state.fighting, set: v => (state.fighting = v), onChange, desc: 'Allow dropping the gloves (G). Off disables fights entirely.' }),
    optRow({ key: 'inj', label: 'Injuries', options: [[false, 'Off'], [true, 'On']], get: () => !!state.injuries, set: v => (state.injuries = v), onChange, desc: 'Big open-ice hits can injure a skater. He leaves the game and the team’s extra forward takes his spot. Your created player and goalies are never injured.' })
  ];
}
export function gameplayRows() {
  return [
    optRow({ key: 'diff', label: 'Difficulty', options: DIFF, get: () => state.diff, set: v => (state.diff = v), desc: 'How sharp the CPU skaters and goalie are: reaction time, passing and positioning.' }),
    optRow({ key: 'speed', label: 'Game speed', options: [[0.75, 'Slow'], [1, 'Normal'], [1.25, 'Fast']], get: () => state.gameSpeed, set: v => (state.gameSpeed = v), desc: 'Scales the whole simulation.' }),
    optRow({ key: 'puck', label: 'Puck visibility', options: [['normal', 'Normal'], ['large', 'Large'], ['glow', 'Large + glow']], get: () => state.puck, set: v => (state.puck = v), desc: 'Makes the puck easier to track on smaller screens.' }),
    optRow({ key: 'ind', label: 'Player indicator', options: [[1, 'Normal'], [1.6, 'Large']], get: () => state.ind, set: v => (state.ind = v), desc: 'Size of the ring under your controlled skater.' })
  ];
}
export function presentationRows() {
  return [
    optRow({ key: 'cam', label: 'Camera', options: [['broadcast', 'Broadcast'], ['endzone', 'End zone'], ['chase', 'Chase'], ['overhead', 'Overhead'], ['action', 'Low action']], get: () => state.cam, set: v => (state.cam = v), desc: 'End zone looks up the ice. Press up to skate toward the far goal. Use Cam to switch views during play.' }),
    optRow({ key: 'shake', label: 'Camera shake', options: ONOFF, get: () => state.camShake, set: v => (state.camShake = v), desc: 'Screen shake on big hits and goals.' }),
    optRow({ key: 'comm', label: 'Play-by-play voice', options: ONOFF, get: () => state.commOn, set: v => (state.commOn = v), desc: 'Spoken commentary uses your browser’s built-in speech voice. Text commentary always shows.' }),
    optRow({ key: 'flash', label: 'Reduce flashing', options: ONOFF, get: () => state.reduceFlash, set: v => (state.reduceFlash = v), desc: 'Tones down goal-light strobes and arena flashes.' })
  ];
}

register('setup', {
  title: 'Match Setup', kicker: 'Quick Play',
  hints: [['NAV', 'Navigate'], ['LR', 'Change value'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['Y', 'Drop the puck'], ['B', 'Back']],
  render(el, p) {
    const mode = p.mode || 'quick';
    this.kicker = MODES[mode]?.title || 'Match';
    const cats = mode === 'quick' ? ['Rules', 'Gameplay', 'Presentation', 'Controls & Audio'] : ['Gameplay', 'Presentation', 'Controls & Audio'];
    if (cat >= cats.length) cat = 0;
    const list = h('div', { class: 'scroll' });
    const desc = h('div', { class: 'desc-box', 'data-a': '' }, '');
    const catBar = h('div', { class: 'cats', 'data-a': '' });
    const sumBox = h('div', { class: 'sum' });
    const paintCats = () => {
      catBar.innerHTML = '';
      catBar.append(h('span', { class: 'tab-k k-LB' }, 'Q'));
      cats.forEach((c, i) => catBar.append(h('button', { class: 'cat' + (i === cat ? ' on' : ''), onclick: () => { cat = i; build(); } }, c)));
      catBar.append(h('span', { class: 'tab-k k-RB' }, 'E'));
    };
    const build = () => {
      paintCats();
      list.innerHTML = '';
      const name = cats[cat];
      let rows = [];
      if (name === 'Rules') rows = ruleRows(rebuild => { if (rebuild) build(); paintSum(); });
      if (name === 'Gameplay') rows = gameplayRows();
      if (name === 'Presentation') rows = presentationRows();
      if (name === 'Controls & Audio') {
        const b = save.bindings;
        rows = [
          sliderRow({ key: 'sfx', label: 'Game sound effects', get: () => state.sfxVol, set: v => (state.sfxVol = v) }),
          sliderRow({ key: 'crowd', label: 'Crowd volume', get: () => state.crowdVol, set: v => (state.crowdVol = v) }),
          h('div', { class: 'opt-group' }, 'Your controls'),
          ...[['Skate', `${keyName(b.up)}${keyName(b.left)}${keyName(b.down)}${keyName(b.right)} / Arrows`], ['Shoot (hold to charge)', keyName(b.shoot)], ['Pass / poke check', keyName(b.pass)], ['Saucer pass', keyName(b.saucer)], ['Deke', `${keyName(b.deke)} / ${keyName(b.deke2)}`], ['Hustle / block shots', keyName(b.hustle)], ['Skate backwards (hold)', keyName(b.back)], ['Switch skater', keyName(b.switch)]]
            .map(([a, k]) => h('div', { class: 'opt', style: { minHeight: '2.5rem' } }, h('span', { class: 'opt-l' }, a), h('span', { class: 'opt-c', style: { gridTemplateColumns: '1fr' } }, h('b', { class: 'opt-v' }, k)))),
          h('div', { style: { padding: '1rem 1.1rem' } }, btn('Edit controls', () => go('settings', { cat: 3 }), '', { key: 'editctl' }))
        ];
      }
      rows.forEach(r => list.append(r));
      const f = list.querySelector('.f');
      if (f) setFocus(f, true);
      showDesc();
    };
    const showDesc = () => { const f = focused(); desc.textContent = (f && f.dataset.desc) || 'Use ← → to change a setting. Settings are remembered for next time.'; };
    el.addEventListener('focusin:ui', showDesc);
    const paintSum = () => {
      const H = TM[state.home], A = TM[state.away], ar = ARENAS[state.arena];
      sumBox.innerHTML = '';
      sumBox.append(
        h('div', { class: 'panel sum-card', 'data-a': '' },
          h('div', { class: 'sum-match' },
            h('div', { html: crest(A) + `<b>${esc(A.name)}</b><small>Away · CPU</small>` }),
            h('div', { class: 'sum-at' }, '@'),
            h('div', { html: crest(H) + `<b>${esc(H.name)}</b><small>Home · You</small>` }))),
        h('div', { class: 'panel sum-card', 'data-a': '' },
          h('div', { class: 'kv' },
            h('span', {}, 'Mode'), h('b', {}, MODES[mode]?.title || ''),
            h('span', {}, 'Arena'), h('b', {}, ar.name),
            ...(mode === 'quick' ? [h('span', {}, 'Length'), h('b', {}, `3 × ${fmtLen(state.periodLen)}`)] : []),
            h('span', {}, 'Difficulty'), h('b', {}, (DIFF.find(d => d[0] === state.diff) || DIFF[1])[1]),
            ...(mode === 'quick' ? [h('span', {}, 'Rules'), h('b', {}, [state.penalties && 'Pen', state.icing && 'Icing', state.offside && 'Offside', state.fighting && 'Fights'].filter(Boolean).join(' · ') || 'Arcade')] : []),
            h('span', {}, 'Your goalie'), h('b', {}, (starterName(state.home, state.homeG))),
            h('span', {}, 'CPU goalie'), h('b', {}, (starterName(state.away, state.awayG))))),
        btn('Drop the puck', () => go_play(), 'primary', { key: 'play', style: 'width:100%;min-height:3.8rem;font-size:1.45rem' }));
    };
    const starterName = (id, i) => { const gs = TM[id].roster.filter(p => p.pos === 'G'); return (gs[i || 0] || gs[0]).name; };
    const go_play = () => { persist(); startMatch(mode); };
    el.append(h('div', { class: 'two' }, h('div', { class: 'list-panel' }, catBar, list, desc), sumBox));
    build(); paintSum();
    el.addEventListener('change:ui', () => paintSum());
    ctx.onTab = d => { cat = (cat + d + cats.length) % cats.length; build(); };
    ctx.onAction = k => { if (k === 'Y') go_play(); };
    this._paintSum = paintSum;
    stageMatchup('setup');
  },
  leave() { persist(); }
});
