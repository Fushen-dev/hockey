import { register, h, optRow, btn, setFocus, toast, focused } from '../ui.js';
import { ARENAS, ARENA_STYLES, state, TM } from '../data.js';
import { save, persist } from '../store.js';
import { uiSound } from '../menuaudio.js';
import * as stage from '../stage.js';

const STYLE_NAMES = { harbor: 'Harbour · glass & steel', citadel: 'Citadel · stone & banners', foundry: 'Foundry · brick & iron', garden: 'Garden · timber roof', dome: 'Dome · LED halo rings' };
const SEATS = [['#17304d', 'Navy'], ['#2a1d2e', 'Plum'], ['#3a1a14', 'Oxblood'], ['#14301f', 'Forest'], ['#1d1640', 'Violet'], ['#202428', 'Charcoal'], ['#5a0f14', 'Red'], ['#0f3d4a', 'Teal']];
const TRIM = [['#2fa7d9', 'Ice blue'], ['#e3b448', 'Gold'], ['#ff6a1a', 'Orange'], ['#3fbf6f', 'Green'], ['#9b6bff', 'Purple'], ['#d6262f', 'Red'], ['#f2f5f8', 'White']];
const SKY = [['#0a0f1c', 'Night'], ['#081626', 'Deep blue'], ['#140c08', 'Warm'], ['#08140e', 'Forest'], ['#0a0a18', 'Indigo']];

register('arenaedit', {
  title: 'Arena Creator', kicker: 'Customize',
  render(el) {
    const A = save.arena || { name: 'My Arena', style: 'dome', seats: '#1d1640', kick: '#9b6bff', sky: '#0a0a18', city: 'Hometown', cap: 18500, tag: 'Custom arena', light: 0xffffff };
    const desc = h('div', { class: 'desc-box', 'data-a': '' });
    const preview = () => { stage.setMood({ a: A.kick, b: A.seats, led: A.name.toUpperCase() + '  ·  CHEL 27' }); stage.setShot('wide'); };
    const name = h('input', { type: 'text', value: A.name, maxlength: 24, spellcheck: 'false', 'aria-label': 'Arena name' });
    name.addEventListener('input', () => { A.name = name.value.slice(0, 24) || 'My Arena'; preview(); });
    const rows = [
      h('div', { class: 'f text-row', 'data-key': 'name', 'data-a': '', 'data-desc': 'Shown on the boards, the intro and Team Select.', onclick: () => name.focus() }, h('span', { class: 'opt-l' }, 'Arena name'), name),
      optRow({ key: 'style', label: 'Architecture', options: ARENA_STYLES.map(s => [s, STYLE_NAMES[s]]), get: () => A.style, set: v => (A.style = v), onChange: preview, desc: 'Roof, walls and lighting rig built around the bowl.' }),
      optRow({ key: 'seats', label: 'Seat colour', options: SEATS, get: () => A.seats, set: v => (A.seats = v), onChange: preview }),
      optRow({ key: 'kick', label: 'Boards trim & LEDs', options: TRIM, get: () => A.kick, set: v => (A.kick = v), onChange: preview }),
      optRow({ key: 'sky', label: 'Lighting mood', options: SKY, get: () => A.sky, set: v => (A.sky = v), onChange: preview }),
      optRow({ key: 'cap', label: 'Capacity', options: [15000, 16500, 17500, 18500, 19500, 21000].map(c => [c, c.toLocaleString()]), get: () => A.cap, set: v => (A.cap = v) })
    ];
    const saveIt = () => { save.arena = { ...A, tag: STYLE_NAMES[A.style] }; ARENAS.custom = { ...save.arena, id: 'custom', city: 'Custom' }; persist(); uiSound('select'); toast('Arena saved — pick it in Team Select'); };
    el.append(h('div', { class: 'two' },
      h('div', { class: 'list-panel' }, h('div', { class: 'scroll' }, ...rows), desc),
      h('div', { class: 'sum' },
        h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Your arena'), h('p', { class: 'lede', style: { marginTop: '.6rem' } }, 'Saved arenas appear as the last option in the Arena picker on Team Select, and in Quick Play, Tournament and Franchise home games you choose.')),
        btn('Save arena', saveIt, 'primary', { key: 'save' }),
        btn('Use it in Quick Play', () => { saveIt(); state.arena = 'custom'; import('../ui.js').then(m => m.go('teams', { mode: 'quick' })); }, '', { key: 'use' }))));
    const showDesc = () => { const f = focused(); desc.textContent = (f && f.dataset.desc) || '←/→ to change. The background previews your colours.'; };
    el.addEventListener('focusin:ui', showDesc);
    preview(); showDesc();
    setFocus(el.querySelector('.f'), true);
  }
});
