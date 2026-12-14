import { register, h, go, optRow, btn, setFocus, focused, ctx, wipe } from '../ui.js';
import { TM, TEAM_IDS, state, ARENAS } from '../data.js';
import { crest, cycleTeam, stageMatchup, MODES, esc, starter } from '../app.js';
import { uiSound } from '../menuaudio.js';
import { persist } from '../store.js';

const UNI = [['home', 'Home'], ['away', 'Away'], ['alt', 'Alternate']];
let showFull = false;
let stageT = 0;

function refreshStage() { clearTimeout(stageT); stageT = setTimeout(() => stageMatchup('teams'), 90); }

function side(kind, el, mode) {
  const key = kind === 'home' ? 'home' : 'away';
  const wrap = h('div', { class: `ts-side ${kind}` });
  const crestBox = h('div', { class: 'ts-crest' });
  const city = h('div', { class: 'ts-city' });
  const nick = h('div', { class: 'ts-nick' });
  const label = h('div', { class: 'ts-label', 'data-a': '' }, h('i'), kind === 'home' ? (mode === 'shootout' ? 'Your shooters' : 'Home · You') : (mode === 'shootout' ? 'Opposing goalie' : mode === 'practice' ? 'Opponent' : 'Away · CPU'));
  const arrows = h('div', { class: 'ts-arrows' },
    h('button', { class: 'ts-arr', tabindex: -1, 'aria-label': 'Previous team', onclick: e => { e.stopPropagation(); row._step(-1); } }, '‹'),
    h('button', { class: 'ts-arr', tabindex: -1, 'aria-label': 'Next team', onclick: e => { e.stopPropagation(); row._step(1); } }, '›'));
  const row = h('div', { class: 'f ts-team', 'data-key': `team-${kind}`, 'data-a': '' }, crestBox, h('div', { class: 'ts-names' }, city, nick, arrows));
  row._step = d => { state[key] = cycleTeam(state[key], d, state[kind === 'home' ? 'away' : 'home']); state[kind + 'G'] = 0; uiSound('value'); update(true); };
  const strip = h('div', { class: 'ts-strip', 'data-a': '' });
  const big = h('div', { class: 'big' });
  const bars = h('div', { class: 'rbars' });
  const ovr = h('div', { class: 'ts-ovr', 'data-a': '' }, big, bars);
  const opts = h('div', { class: 'ts-opts', 'data-a': '' });
  const roster = h('div', { class: 'ts-roster scroll', 'data-a': '' });
  wrap.append(label, row, strip, ovr, opts, roster);

  function buildOpts() {
    const id = state[key];
    const gs = TM[id].roster.filter(p => p.pos === 'G');
    const prevKey = focused()?.dataset.key;
    opts.innerHTML = '';
    opts.append(
      optRow({ key: `uni-${kind}`, label: 'Uniform', options: state[kind]==='DAL'?[...UNI.slice(0,2),['alt','Neon Black']]:UNI, get: () => state[kind + 'Uni'], set: v => (state[kind + 'Uni'] = v), onChange: refreshStage }),
      optRow({ key: `g-${kind}`, label: 'Starting goalie', options: gs.map((g, i) => [i, `${g.name.split(' ').pop()} · ${g.ovr}`]), get: () => state[kind + 'G'] || 0, set: v => (state[kind + 'G'] = v), onChange: () => paintRoster() })
    );
    if (prevKey && prevKey.endsWith(kind) && (prevKey.startsWith('uni') || prevKey.startsWith('g-'))) setFocus(opts.querySelector(`[data-key="${prevKey}"]`), true);
  }
  function paintRoster() {
    const t = TM[state[key]];
    const gs = t.roster.filter(p => p.pos === 'G');
    const g = gs[state[kind + 'G'] || 0] || gs[0];
    const skaters = t.roster.filter(p => p.pos !== 'G');
    const list = showFull ? skaters : skaters.slice(0, 5);
    roster.innerHTML = '';
    roster.append(h('div', { class: 'ros-h' }, showFull ? 'Full roster' : 'Starting lineup'));
    list.forEach(p => roster.append(h('div', { class: 'ros-row' }, h('span', { class: 'pos' }, p.pos), h('span', { class: 'num' }, `#${p.num}`), h('span', {}, p.name), h('span', { class: 'ov' }, p.ovr))));
    roster.append(h('div', { class: 'ros-h' }, 'In goal'));
    (showFull ? gs : [g]).forEach(p => roster.append(h('div', { class: 'ros-row' }, h('span', { class: 'pos' }, 'G'), h('span', { class: 'num' }, `#${p.num}`), h('span', {}, p.name + (p === g ? ' ★' : '')), h('span', { class: 'ov' }, p.ovr))));
  }
  function update(anim) {
    const t = TM[state[key]];
    wrap.style.setProperty('--tc', t.c === '#17181c' || t.c === '#101d3a' ? t.d : t.c);
    crestBox.innerHTML = crest(t);
    if (anim) { crestBox.classList.remove('swap'); void crestBox.offsetWidth; crestBox.classList.add('swap'); }
    city.textContent = t.city; nick.textContent = t.name;
    strip.innerHTML = '';
    TEAM_IDS.forEach(id => {
      const other = state[kind === 'home' ? 'away' : 'home'];
      if (id === other) return;
      strip.append(h('button', { class: 'ts-chip' + (id === state[key] ? ' on' : ''), title: TM[id].full, tabindex: -1, html: crest(id, { wordmark: false }), onclick: () => { state[key] = id; state[kind + 'G'] = 0; uiSound('value'); update(true); el._sync(); } }));
    });
    big.innerHTML = `${t.ovr}<small>OVERALL</small>`;
    bars.innerHTML = [['OFF', t.off], ['DEF', t.def], ['GOAL', t.gol]].map(([k, v]) => `<div class="rbar"><span>${k}</span><i style="--v:${Math.max(4, (v - 70) / 29 * 100)}%"></i><b>${v}</b></div>`).join('') +
      `<div class="rbar"><span>STYLE</span><i style="--v:0%;background:none"></i><b style="font-size:.78rem;white-space:nowrap">${esc(t.book)}</b></div>`;
    buildOpts();
    paintRoster();
    refreshStage();
    if (anim) el._sync && el._sync();
  }
  wrap._update = update;
  wrap._paintRoster = paintRoster;
  return wrap;
}

register('teams', {
  title: 'Team Select', kicker: 'Quick Play',
  hints: [['NAV', 'Navigate'], ['LR', 'Change'], ['A', 'Continue'], ['X', 'Swap sides'], ['Y', 'Full roster'], ['B', 'Back']],
  render(el, p) {
    const mode = p.mode || 'quick';
    this.kicker = MODES[mode]?.title || 'Play';
    state.mode = mode === 'quick' ? '5v5' : mode;
    if (!ARENAS[state.arena]) state.arena = TM[state.home].arena;
    const homeSide = side('home', el, mode), awaySide = side('away', el, mode);
    const arenaRow = optRow({ key: 'arena', label: 'Arena', options: Object.values(ARENAS).map(a => [a.id, a.name]), get: () => state.arena, set: v => (state.arena = v), onChange: () => { arenaInfo.textContent = ARENAS[state.arena].tag; refreshStage(); } });
    const arenaInfo = h('small', { class: 'lede', style: { fontSize: '.78rem', textAlign: 'center' } }, ARENAS[state.arena].tag);
    const cont = btn(mode === 'practice' ? 'Hit the ice' : 'Continue', () => go('setup', { mode }), 'primary', { key: 'continue', 'data-autofocus': '' });
    const swap = btn('Swap sides', () => doSwap(), '', { key: 'swap' });
    const mid = h('div', { class: 'ts-mid' },
      h('div', { class: 'vs-badge', 'data-a': '' }, 'VS'),
      h('div', { class: 'ts-arena', 'data-a': '' }, h('small', {}, MODES[mode]?.title || 'Match'), h('b', {}, mode === 'shootout' ? 'Best of 5' : mode === 'practice' ? 'No clock' : 'Exhibition')),
      h('div', { class: 'ts-opts', style: { width: '100%' }, 'data-a': '' }, arenaRow),
      arenaInfo,
      h('div', { class: 'ts-foot', style: { flexDirection: 'column', width: '100%', gap: '.6rem' } }, cont, swap));
    const bg = h('div', { class: 'ts-bg', 'aria-hidden': 'true' }, h('div', { class: 'ts-bgh home' }), h('div', { class: 'ts-bgh away' }));
    el.append(bg, h('div', { class: 'ts' }, homeSide, mid, awaySide));
    const paintBg = () => {
      [['home', state.home], ['away', state.away]].forEach(([k, id]) => {
        const t = TM[id], half = bg.querySelector('.' + k);
        const lum = x => (parseInt(x.slice(1, 3), 16) * 0.299 + parseInt(x.slice(3, 5), 16) * 0.587 + parseInt(x.slice(5, 7), 16) * 0.114) / 255;
        const glow = lum(t.c) < 0.16 && lum(t.d) < 0.85 && lum(t.d) > lum(t.c) ? t.d : t.c;
        half.style.setProperty('--tc', glow); half.style.setProperty('--td', t.d);
        half.innerHTML = `<div class="ts-wall">${Array.from({ length: 7 }, () => `<span>${(t.a + ' ').repeat(6)}</span>`).join('')}</div><div class="ts-giant">${crest(t, { wordmark: false })}</div><div class="ts-bigname">${esc(t.name)}</div>`;
      });
    };
    el._sync = () => { homeSide._update(false); awaySide._update(false); paintBg(); };
    paintBg();
    homeSide._update(false); awaySide._update(false);
    stageMatchup('teams');
    function doSwap() { [state.home, state.away] = [state.away, state.home]; [state.homeG, state.awayG] = [state.awayG, state.homeG]; uiSound('tab'); el._sync(); }
    ctx.onAction = k => {
      if (k === 'X') doSwap();
      if (k === 'Y') { showFull = !showFull; homeSide._paintRoster(); awaySide._paintRoster(); }
    };
    setFocus(el.querySelector('.ts-team'), true);
  },
  leave() { persist(); }
});
