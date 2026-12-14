import { register, h, optRow, sliderRow, btn, setFocus, ctx, focused, toast, go, dialog, rerender } from '../ui.js';
import { TM, state, customPro, STICK_MODELS } from '../data.js';
import { persist } from '../store.js';
import * as stage from '../stage.js';
import { uiSound } from '../menuaudio.js';
import { car } from '../career.js';

const CATS = ['Profile', 'Body', 'Appearance', 'Equipment', 'Attributes', 'Motion'];
const SHOT = ['custom', 'custom', 'customHead', 'customGear', 'custom', 'motion'];
const DEFAULT = JSON.parse(JSON.stringify(customPro));
let cat = 0, t = 0, preview='Stride', rate=1;
const actions=[['Stride','Forward stride'],['Reverse','Backward C-cuts'],['CrossLeft','Left crossover'],
  ['CrossRight','Right crossover'],['Brake','Hockey stop'],['Handle','Stickhandling'],['Reach','Poke check'],
  ['Windup','Windup'],['Release','Follow-through'],['Check','Body check'],['Salute','Celebration'],['Idle','At rest']];

export const ovrOf = p => Math.round((p.spd * 1.1 + p.sht + p.chk * 0.8 + p.hnd * 1.1) / 4);
const SKIN = [['#f1c7a5', 'Tone 1'], ['#e0ac86', 'Tone 2'], ['#c99474', 'Tone 3'], ['#a8714f', 'Tone 4'], ['#7d4f35', 'Tone 5'], ['#53321f', 'Tone 6']];
const HAIRC = [['#1b1512', 'Black'], ['#3b2a1e', 'Dark brown'], ['#7a5232', 'Brown'], ['#c79a5b', 'Blond'], ['#a8462b', 'Red'], ['#b9b9b9', 'Grey']];
const COLOURS = [['', 'Team colour'], ['#11151c', 'Matte black'], ['#f2f5f8', 'White'], ['#f2c324', 'Gold'], ['#c8202f', 'Red'], ['#1b4fa0', 'Royal'], ['#0e1a33', 'Navy']];

function refresh() {
  clearTimeout(t);
  t = setTimeout(() => {
    stage.setLineup([{ team: TM[state.home], info: { name: customPro.name, num: customPro.num }, custom: customPro, x: -1.0, ry: cat===5?-.48:0, pose: 'stand', spin: true, clip:cat===5?preview:null, rate:cat===5?rate:1 }]);
  }, 40);
}

function nameRow() {
  const input = h('input', { type: 'text', value: customPro.name, maxlength: 22, spellcheck: 'false', 'aria-label': 'Player name' });
  input.addEventListener('input', () => { customPro.name = input.value.replace(/[^\p{L} .'\-]/gu, '').slice(0, 22) || 'Alex Mercer'; refresh(); paintCard(); });
  return h('div', { class: 'f text-row', 'data-key': 'name', 'data-a': '', 'data-desc': 'Shown on your back plate, the HUD and commentary. Enter to type.', onclick: () => input.focus() }, h('span', { class: 'opt-l' }, 'Name'), input);
}

let cardEl = null;
function paintCard() {
  if (!cardEl) return;
  const T = TM[state.home];
  cardEl.innerHTML = '';
  cardEl.append(
    h('div', { class: 'ovr' }, ovrOf(customPro), h('small', {}, 'OVERALL')),
    h('div', { class: 'nm' }, customPro.name),
    h('div', { class: 'ps' }, `#${customPro.num} · ${customPro.pos} · Shoots ${customPro.hand}`),
    h('div', { class: 'ps' }, `${T.full}`),
    h('div', { class: 'rbars', style: { marginTop: '1rem', textAlign: 'left' } },
      ...[['SPD', customPro.spd], ['SHT', customPro.sht], ['CHK', customPro.chk], ['HND', customPro.hnd]].map(([k, v]) => h('div', { class: 'rbar', html: `<span>${k}</span><i style="--v:${(v - 60) / 39 * 100}%"></i><b>${v}</b>` }))));
}

register('custom', {
  title: 'Create Player', kicker: 'Customize',
  hints: [['NAV', 'Navigate'], ['LR', 'Change'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['X', 'Rotate'], ['Y', 'Save'], ['B', 'Back']],
  render(el, p) {
    if (p.cat !== undefined) { cat = p.cat; p.cat = undefined; }
    stage.enableDrag(true);
    stage.setMood({ a: TM[state.home].c, b: '#58c8ff' });
    refresh();
    const list = h('div', { class: 'scroll' });
    const desc = h('div', { class: 'desc-box', 'data-a': '' });
    const bar = h('div', { class: 'cats', 'data-a': '' });
    const ch = () => { refresh(); paintCard(); };
    const build = () => {
      bar.innerHTML = '';
      bar.append(h('span', { class: 'tab-k k-LB' }, 'Q'));
      CATS.forEach((c, i) => bar.append(h('button', { class: 'cat' + (i === cat ? ' on' : ''), onclick: () => { cat = i; build(); } }, c)));
      bar.append(h('span', { class: 'tab-k k-RB' }, 'E'));
      stage.setShot(SHOT[cat]);
      refresh();
      list.innerHTML = '';
      const P = customPro;
      const R = (key, label, options, desc2) => optRow({ key, label, options, get: () => P[key], set: v => (P[key] = v), onChange: ch, desc: desc2 });
      let rows = [];
      if (cat === 0) rows = [
        nameRow(),
        optRow({ key: 'num', label: 'Jersey number', options: Array.from({ length: 98 }, (_, i) => [i + 1, String(i + 1)]), get: () => P.num, set: v => (P.num = v), onChange: ch }),
        R('pos', 'Position', [['C', 'Centre'], ['LW', 'Left wing'], ['RW', 'Right wing'], ['D', 'Defence']], 'Shown on your card. In this build your player always takes the home team’s top-line centre spot; positional play arrives with Player Career (Phase 5).'),
        R('hand', 'Shoots', [['L', 'Left'], ['R', 'Right']], 'Which side you carry the stick on — changes your model and stick side in game.')
      ];
      if (cat === 1) rows = [
        optRow({ key: 'height', label: 'Height', options: [[0.92, `5'8"`], [0.95, `5'10"`], [0.98, `5'11"`], [1.0, `6'0"`], [1.02, `6'1"`], [1.05, `6'2"`], [1.08, `6'4"`], [1.11, `6'6"`]], get: () => P.height, set: v => (P.height = v), onChange: ch, desc: 'Scales your model in menus and on the ice.' }),
        R('build', 'Body type', [['slim', 'Sniper · lean'], ['athletic', 'Two-way · athletic'], ['enforcer', 'Power · heavy']], 'Changes your frame in menus and in game.'),
        optRow({ key: 'weight', label: 'Weight', options: Array.from({ length: 15 }, (_, i) => [165 + i * 5, `${165 + i * 5} lb`]), get: () => P.weight, set: v => (P.weight = v), onChange: ch, desc: 'Listed on your profile. Weight-based checking physics come with Phase 3.' })
      ];
      if (cat === 2) rows = [
        R('skin', 'Skin tone', SKIN),
        R('hair', 'Hair', [['none', 'Shaved'], ['short', 'Short'], ['flow', 'Flow'], ['long', 'Long'], ['curly', 'Curly']], 'Hair shows under the back of the helmet.'),
        R('hairColor', 'Hair colour', HAIRC),
        R('beard', 'Facial hair', [['none', 'Clean'], ['stubble', 'Stubble'], ['goatee', 'Goatee'], ['short', 'Short beard'], ['full', 'Playoff beard']])
      ];
      if (cat === 3) rows = [
        R('helm', 'Helmet', COLOURS),
        R('visor', 'Visor', [['#9edcf4', 'Clear'], ['#2b3a4a', 'Smoke'], ['#ffd166', 'Gold mirror'], ['#4aa3ff', 'Blue iridium']]),
        R('gear', 'Gloves', [['team', 'Team colour'], ['black', 'Blackout'], ['white', 'Classic white']]),
        R('skates', 'Skates', [['#121822', 'Black'], ['#f2f5f8', 'White'], ['#0e1a33', 'Navy'], ['#c8202f', 'Red']]),
        R('stick', 'Stick', Object.entries(STICK_MODELS).map(([k, v]) => [k, v.label])),
        R('tape', 'Blade tape', [['#f8fafc', 'White'], ['#111111', 'Black'], ['#39ff14', 'Neon'], ['#38bdf8', 'Ice blue']]),
        R('jersey', 'Jersey override', COLOURS, 'Leave on Team colour to wear whatever uniform the team is dressed in.'),
        R('pants', 'Pants', [['', 'Default'], ['#11151c', 'Black'], ['#f2f5f8', 'White'], ['#5a1d23', 'Maroon']])
      ];
      if (cat === 4 && car()) rows = [
        ...[['spd', 'Skating speed'], ['sht', 'Shot power'], ['chk', 'Checking'], ['hnd', 'Puck handling']].map(([k, l]) => optRow({ key: k, label: l, options: [[P[k], String(P[k])]], get: () => P[k], set: () => {}, lock: 'Career' })),
        h('div', { class: 'desc-box', style: { margin: '1rem' } }, 'Your Player Career is active, so ratings grow only through Player Development (skill points earned in games).'),
        btn('Open Player Development', () => go('development'), 'primary', { key: 'godev' })
      ];
      else if (cat === 4) rows = [
        ...[['spd', 'Skating speed', 'Top speed and acceleration on the ice.'], ['sht', 'Shot power', 'How hard your wrist and slap shots come off the stick.'], ['chk', 'Checking', 'Strength of your body checks and fighting.'], ['hnd', 'Puck handling', 'Deking and passing control.']].map(([k, l, d2]) =>
          sliderRow({ key: k, label: l, min: 60, max: 99, step: 1, get: () => P[k], set: v => (P[k] = v), fmt: v => Math.round(v), onChange: ch, desc: d2 })),
        h('div', { class: 'desc-box', style: { margin: '1rem' } }, 'These ratings drive your skater in every game mode. Start a Player Career to earn upgrades through Player Development instead.')
      ];
      if (cat === 5) rows = [
        optRow({key:'motion',label:'Movement',options:actions,get:()=>preview,set:v=>{preview=v;stage.previewMotion(v,rate);},desc:'Drag the player to see how the edges, knees and hands move together.'}),
        optRow({key:'rate',label:'Playback',options:[[0,'Paused'],[.25,'Quarter speed'],[.5,'Half speed'],[1,'Real time']],get:()=>rate,set:v=>{rate=v;stage.previewMotion(preview,v);},desc:'Slow the animation or pause to check your stance. This only affects the preview.'}),
        btn('Rotate 45°',()=>stage.nudgeYaw(Math.PI/4),'',{key:'rotate'})
      ];
      rows.forEach(r => { list.append(r); if (r.dataset && r.dataset.desc === undefined && r.classList.contains('opt')) r.dataset.desc = ''; });
      const f = list.querySelector('.f'); if (f) setFocus(f, true);
      showDesc();
    };
    const showDesc = () => { const f = focused(); desc.textContent = (f && f.dataset.desc) || 'Changes preview instantly. Drag the player (or press X) to rotate.'; };
    el.addEventListener('focusin:ui', showDesc);
    cardEl = h('div', { class: 'pcard', 'data-a': '' });
    const save = () => { persist(); uiSound('select'); toast('Player saved'); window.dispatchEvent(new Event('chel:refresh')); };
    const right = h('div', { class: 'card-ovr' }, cardEl,
      btn('Save player', save, 'primary', { key: 'save' }),
      btn('Play as this player', () => { save(); go('teams', { mode: 'quick' }); }, '', { key: 'playas' }),
      btn('Reset to default', () => dialog('Reset your player?', 'Name, look, gear and ratings go back to the defaults.', [['Reset', () => { Object.assign(customPro, JSON.parse(JSON.stringify(DEFAULT))); persist(); rerender(); }], ['Cancel']]), '', { key: 'reset' }));
    el.append(h('div', { class: 'editor' },
      h('div', { class: 'list-panel' }, bar, list, desc),
      h('div', { class: 'drag-zone', 'data-stage-drag': '' }, h('span', { class: 'drag-hint' }, 'Drag to rotate')),
      right));
    paintCard();
    build();
    ctx.onTab = d => { cat = (cat + d + CATS.length) % CATS.length; uiSound('tab'); build(); };
    ctx.onAction = k => { if (k === 'X') stage.nudgeYaw(Math.PI / 4); if (k === 'Y') save(); };
  },
  leave() { clearTimeout(t); stage.enableDrag(false); persist(); }
});
