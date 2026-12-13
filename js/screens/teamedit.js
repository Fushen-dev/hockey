import { register, h, optRow, btn, setFocus, ctx, focused, toast, dialog, rerender } from '../ui.js';
import { TM, TEAM_IDS, applyTeamEdit } from '../data.js';
import { save, persist } from '../store.js';
import { crestSVG, SHAPE_IDS, EMBLEM_IDS } from '../logos.js';
import { cycleTeam, esc } from '../app.js';
import * as stage from '../stage.js';
import { uiSound } from '../menuaudio.js';

const CATS = ['Identity', 'Uniforms', 'Crest', 'Roster'];
const PALETTE = [
  ['#0d2a4a', 'Deep navy'], ['#1f4fb8', 'Royal'], ['#58c8ff', 'Ice'], ['#00a3ad', 'Teal'], ['#0f6b4a', 'Forest'], ['#3fbf6f', 'Kelly'],
  ['#4b2a8a', 'Purple'], ['#6e1630', 'Maroon'], ['#b3122e', 'Crimson'], ['#c8202f', 'Red'], ['#ff6a1a', 'Orange'], ['#ff8a1f', 'Sunset'],
  ['#e3b448', 'Gold'], ['#f2c324', 'Yellow'], ['#f1e6cf', 'Cream'], ['#e9f4ff', 'White'], ['#b8c2cc', 'Silver'], ['#3a4552', 'Steel'], ['#17181c', 'Black'], ['#101d3a', 'Midnight']
];
const SHAPES = { shield: 'Shield', roundel: 'Roundel', hex: 'Hexagon', diamond: 'Diamond', banner: 'Banner' };
const EMBLEMS = { wave: 'Wave', tower: 'Tower', hammer: 'Hammer', anchor: 'Anchor', peak: 'Peak', bolt: 'Bolt', horns: 'Horns', orbit: 'Orbit', flake: 'Snowflake', flame: 'Flame', star: 'Star', chevron: 'Chevrons', crown: 'Crown' };
let cat = 0, id = 'VIC', t = 0;

const edit = () => (save.teamEdits[id] = save.teamEdits[id] || {});
const withPalette = cur => (PALETTE.some(p => p[0] === cur) ? PALETTE : [[cur, 'Original'], ...PALETTE]);

function preview() {
  clearTimeout(t);
  t = setTimeout(() => {
    const T = TM[id];
    const info = { name: T.roster[0].name, num: T.roster[0].num };
    const base = { ...T, awayJersey: '#f2f5f8' };
    const alt = { ...T, c: T.alt.c, d: T.alt.d };
    stage.setLineup([
      { team: base, info, x: -1.35, z: -0.3, ry: 0.35, pose: 'stand' },
      { team: base, info, x: 0, z: 0, ry: 0, pose: 'stand', away: true },
      { team: alt, info, x: 1.35, z: -0.3, ry: -0.35, pose: 'stand' }
    ]);
    stage.setMood({ a: T.c, b: T.d, board: { home: T, away: alt, label: 'HOME · AWAY · ALTERNATE' } });
  }, 50);
}

function textRow(key, label, max, get, set, descTxt) {
  const input = h('input', { type: 'text', value: get(), maxlength: max, spellcheck: 'false', 'aria-label': label });
  input.addEventListener('input', () => { set(input.value.slice(0, max)); apply(); });
  return h('div', { class: 'f text-row', 'data-key': key, 'data-a': '', 'data-desc': descTxt || 'Enter to type, Enter again to confirm.', onclick: () => input.focus() }, h('span', { class: 'opt-l' }, label), input);
}

let crestBox = null, nameBox = null;
function apply() {
  applyTeamEdit(id, save.teamEdits[id]);
  persist();
  if (crestBox) crestBox.innerHTML = crestSVG(TM[id]);
  if (nameBox) nameBox.innerHTML = `<div class="ts-city">${esc(TM[id].city)}</div><div class="ts-nick" style="font-size:2.4rem">${esc(TM[id].name)}</div>`;
  preview();
}

register('teamedit', {
  title: 'Team Customization', kicker: 'Customize',
  hints: [['NAV', 'Navigate'], ['LR', 'Change'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['B', 'Back']],
  render(el, p) {
    if (p.tab !== undefined) { cat = p.tab; p.tab = undefined; }
    this.title = cat === 1 ? 'Jersey Creator' : 'Team Customization';
    stage.setShot('teams');
    const list = h('div', { class: 'scroll' });
    const desc = h('div', { class: 'desc-box', 'data-a': '' });
    const bar = h('div', { class: 'cats', 'data-a': '' });
    const teamRow = optRow({ key: 'team', label: 'Club', options: TEAM_IDS.map(x => [x, TM[x].full]), get: () => id, set: v => (id = v), onChange: () => { build(); apply(); }, desc: 'Choose the club to edit. Edits apply everywhere: menus, team select and on the ice.' });
    const build = () => {
      bar.innerHTML = '';
      bar.append(h('span', { class: 'tab-k k-LB' }, 'Q'));
      CATS.forEach((c, i) => bar.append(h('button', { class: 'cat' + (i === cat ? ' on' : ''), onclick: () => { cat = i; build(); } }, c)));
      bar.append(h('span', { class: 'tab-k k-RB' }, 'E'));
      list.innerHTML = '';
      const T = TM[id], E = edit();
      let rows = [teamRow];
      if (cat === 0) rows.push(
        textRow('city', 'City', 18, () => T.city, v => (E.city = v.trim())),
        textRow('nick', 'Team name', 16, () => T.name, v => (E.name = v.trim())),
        textRow('abbr', 'Abbreviation', 3, () => T.a, v => (E.short = v.replace(/[^a-z0-9]/gi, '').toUpperCase()), 'Three letters — used on the score bug, crest and centre ice.'));
      if (cat === 1) rows.push(
        h('div', { class: 'opt-group' }, 'Home uniform'),
        optRow({ key: 'c', label: 'Primary (jersey)', options: withPalette(T.base.c), get: () => T.c, set: v => (E.c = v), onChange: apply }),
        optRow({ key: 'd', label: 'Secondary (trim & helmet)', options: withPalette(T.base.d), get: () => T.d, set: v => (E.d = v), onChange: apply }),
        h('div', { class: 'opt-group' }, 'Away uniform'),
        h('div', { class: 'opt' }, h('span', { class: 'opt-l' }, 'Jersey'), h('span', { class: 'opt-c', style: { gridTemplateColumns: '1fr' } }, h('b', { class: 'opt-v' }, 'White · primary trim'))),
        h('div', { class: 'opt-group' }, 'Alternate uniform'),
        optRow({ key: 'ac', label: 'Alt jersey', options: withPalette(T.base.ac), get: () => T.alt.c, set: v => (E.ac = v), onChange: apply }),
        optRow({ key: 'ad', label: 'Alt trim', options: withPalette(T.base.ad), get: () => T.alt.d, set: v => (E.ad = v), onChange: apply }));
      if (cat === 2) rows.push(
        optRow({ key: 'shape', label: 'Crest shape', options: SHAPE_IDS.map(s => [s, SHAPES[s]]), get: () => T.logo.shape, set: v => (E.shape = v), onChange: apply }),
        optRow({ key: 'emblem', label: 'Emblem', options: EMBLEM_IDS.map(s => [s, EMBLEMS[s]]), get: () => T.logo.emblem, set: v => (E.emblem = v), onChange: apply }),
        h('div', { class: 'desc-box', style: { margin: '1rem' } }, 'Crests use your primary and secondary colours. Change them on the Uniforms tab.'));
      if (cat === 3) {
        rows.push(h('div', { class: 'desc-box', style: { margin: '.8rem 1rem' } }, 'Read-only in this build. Line editing, trades and signings arrive with Franchise (Phase 5).'));
        const tbl = h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Pos'), h('th', {}, '#'), h('th', {}, 'Player'), h('th', { class: 'n' }, 'Age'), h('th', { class: 'n' }, 'Ht'), h('th', { class: 'n' }, 'OVR')),
          ...T.roster.map(p => h('tr', { class: 'f', 'data-key': 'r' + p.num }, h('td', {}, p.pos), h('td', {}, p.num), h('td', {}, p.name), h('td', { class: 'n' }, p.age), h('td', { class: 'n' }, p.ht), h('td', { class: 'n' }, p.ovr))));
        rows.push(tbl);
      }
      rows.forEach(r => list.append(r));
      const f = list.querySelector('.f'); if (f && !list.contains(focused())) setFocus(f, true);
      showDesc();
    };
    const showDesc = () => { const f = focused(); desc.textContent = (f && f.dataset.desc) || 'Changes save automatically and preview live: home, away and alternate uniforms.'; };
    el.addEventListener('focusin:ui', showDesc);
    crestBox = h('div', { class: 'crest-big' });
    nameBox = h('div', { style: { textAlign: 'center' } });
    const right = h('div', { class: 'card-ovr' },
      h('div', { class: 'panel', style: { padding: '1.2rem' }, 'data-a': '' }, crestBox, nameBox),
      btn('Restore original', () => dialog(`Restore ${TM[id].base.city} ${TM[id].base.name}?`, 'Name, colours and crest go back to the original club identity.', [['Restore', () => { delete save.teamEdits[id]; apply(); rerender(); toast('Original identity restored'); }], ['Cancel']]), '', { key: 'restore' }));
    el.append(h('div', { class: 'editor' },
      h('div', { class: 'list-panel' }, bar, list, desc),
      h('div', { class: 'drag-zone' }, h('span', { class: 'drag-hint' }, 'Home · Away · Alternate')),
      right));
    build(); apply();
    ctx.onTab = d => { cat = (cat + d + CATS.length) % CATS.length; uiSound('tab'); build(); };
  },
  leave() { persist(); window.dispatchEvent(new Event('blueline:refresh')); }
});
