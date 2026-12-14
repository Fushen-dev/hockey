import { register, h, btn, go, setFocus, toast, dialog, rerender, ctx, optRow, focused } from '../ui.js';
import { TM, TEAM_IDS, state, customPro } from '../data.js';
import { crest, esc, cycleTeam, stageFor } from '../app.js';
import { startMatch, setMatchContext } from '../flow.js';
import * as CR from '../career.js';
import { uiSound } from '../menuaudio.js';
import * as stage from '../stage.js';
import { ovrOf } from './custom.js';

let last = null, chooseTeam = 'TOR';

function playCareerGame() {
  const C = CR.car(), g = CR.nextCareerGame(); if (!g) return;
  state.home = C.team; state.away = g.opp; state.homeG = 0; state.awayG = 0;
  state.homeUni = g.home ? 'home' : 'away'; state.awayUni = g.home ? 'away' : 'home';
  state.arena = TM[g.home ? C.team : g.opp].arena;
  setMatchContext({
    returnTo: 'career', params: {},
    onResult: r => {
      const me = customPro.name, ps = r.pstats[me] || { s: 0, h: 0 };
      const line = { g: r.goals.filter(e => e.scorer === me).length, a: r.goals.filter(e => e.assist === me).length, s: ps.s, h: ps.h, win: r.gf > r.ga, score: [r.gf, r.ga] };
      last = { ...CR.recordCareerGame(line), line };
    }
  });
  startMatch('quick');
}
function simCareerGame() {
  const line = CR.simLine();
  last = { ...CR.recordCareerGame(line), line };
  uiSound('select'); rerender();
}
const statLine = l => `${l.g} G · ${l.a} A · ${l.s} SOG · ${l.h} HIT${l.win !== undefined ? (l.win ? ' · W' : ' · L') : ''}`;

register('career', {
  title: 'Player Career', kicker: 'Career',
  hints: [['NAV', 'Navigate'], ['A', 'Select'], ['Y', 'Development'], ['B', 'Back']],
  render(el) {
    const C = CR.car() || CR.loadCareer();
    stageFor('career', 'custom');
    if (!C) {
      const crestBox = h('div', { class: 'ts-crest', style: { width: '7rem' } }), nm = h('div', { class: 'ts-nick', style: { fontSize: '2.2rem' } });
      const paint = () => { crestBox.innerHTML = crest(chooseTeam); nm.textContent = TM[chooseTeam].full; };
      const row = h('div', { class: 'f ts-team', 'data-key': 'team' }, crestBox, h('div', { class: 'ts-names' }, h('div', { class: 'ts-city' }, 'Sign with'), nm));
      row._step = d => { chooseTeam = cycleTeam(chooseTeam, d); uiSound('value'); paint(); };
      el.append(h('div', { class: 'two' },
        h('div', { class: 'list-panel', style: { gap: '1rem' } },
          h('h1', { class: 'h-xl', 'data-a': '' }, 'Player Career'),
          h('p', { class: 'lede', 'data-a': '' }, `Take ${customPro.name} (#${customPro.num}, ${customPro.pos}, ${ovrOf(customPro)} OVR) pro. Every game you play counts: hit your objectives, earn XP, turn it into skill points and climb the depth chart.`),
          btn('Enter the draft', () => { const c = CR.startCareer('draft'); toast(`Selected #${c.pick} overall by the ${TM[c.team].full}!`); go('career', {}, { replace: true }); }, 'primary', { key: 'draft', 'data-autofocus': '' }),
          row,
          btn('Sign with this team', () => { CR.startCareer('pick', chooseTeam); go('career', {}, { replace: true }); }, '', { key: 'sign' }),
          btn('Edit your player first', () => go('custom'), '', { key: 'edit' })),
        h('div', { class: 'pcard', 'data-a': '', style: { alignSelf: 'center', maxWidth: '20rem', width: '100%' } }, h('div', { class: 'ovr' }, ovrOf(customPro), h('small', {}, 'OVERALL')), h('div', { class: 'nm' }, customPro.name), h('div', { class: 'ps' }, `#${customPro.num} · ${customPro.pos}`))));
      paint();
      return;
    }
    const g = CR.nextCareerGame(), T = TM[C.team], tot = CR.careerTotals(), st = C.st;
    stage.setMood({ a: T.c, b: T.d });
    const main = [];
    if (last) {
      main.push(h('div', { class: 'panel sum-card cr-last', 'data-a': '' }, h('div', { class: 'kicker' }, `Last game ${last.line.score ? `· ${last.line.score[0]}-${last.line.score[1]}` : '· simulated'}`),
        h('b', { class: 'h-m', style: { display: 'block', margin: '.4rem 0' } }, statLine(last.line)),
        h('p', { class: 'lede', style: { maxWidth: 'none' } }, `+${last.xp} XP${last.gained ? ` · +${last.gained} skill point${last.gained > 1 ? 's' : ''}` : ''}${last.objectives && last.objectives.length ? ` · Objectives: ${last.objectives.map(CR.objectiveText).join(', ')}` : ''}${last.milestones && last.milestones.length ? ` · 🏅 ${last.milestones.join(', ')}` : ''}`),
        last.seasonEnd ? h('p', { class: 'lede' }, `Season over! ${last.seasonEnd.awards.length ? 'Awards: ' + last.seasonEnd.awards.join(', ') : 'No awards this year.'}`) : null));
    }
    if (g) {
      main.push(h('div', { class: 'panel fr-next', 'data-a': '' },
        h('div', { class: 'kicker' }, `Season ${C.season} · Game ${C.game + 1} of ${CR.SEASON_LEN} · ${g.home ? 'Home' : 'Road'}`),
        h('div', { class: 'fr-vs' }, h('div', { html: crest(g.home ? g.opp : C.team) + `<b>${esc(TM[g.home ? g.opp : C.team].name)}</b>` }), h('span', {}, '@'), h('div', { html: crest(g.home ? C.team : g.opp) + `<b>${esc(TM[g.home ? C.team : g.opp].name)}</b>` })),
        h('div', { class: 'ros-h' }, 'Objectives this game'), h('ul', { class: 'pd-details' }, C.obj.map(o => h('li', {}, `${CR.objectiveText(o)} · +100 XP`))),
        h('div', { class: 'fr-btns' }, btn('Play game', playCareerGame, 'primary', { key: 'play', 'data-autofocus': '' }), btn('Sim game', simCareerGame, '', { key: 'sim' }))));
    } else {
      main.push(h('div', { class: 'panel fr-next', 'data-a': '' }, h('div', { class: 'kicker' }, `Season ${C.season} complete`),
        h('p', { class: 'lede' }, `${st.g} goals, ${st.a} assists in ${st.gp} games. Stay with ${T.name} or test free agency.`),
        h('div', { class: 'fr-btns' }, btn(`Re-sign with ${T.name}`, () => { CR.nextSeason(); last = null; rerender(); }, 'primary', { key: 'stay', 'data-autofocus': '' }),
          btn('Sign elsewhere (random offer)', () => { const t = TEAM_IDS.filter(x => x !== C.team)[Math.floor(Math.random() * 31)]; CR.nextSeason(t); last = null; toast(`You sign with the ${TM[t].full}`); rerender(); }, '', { key: 'move' }))));
    }
    const lv = Math.floor(C.xp / 300);
    el.append(h('div', { class: 'fr-body' }, h('div', { class: 'fr-hub' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '.8rem', minHeight: 0 } }, ...main),
      h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, `${customPro.name} · ${T.full}`),
        h('div', { class: 'kv', style: { marginTop: '.7rem' } },
          h('span', {}, 'Role'), h('b', {}, C.role), h('span', {}, 'Draft'), h('b', {}, C.pick ? `#${C.pick} overall` : 'Signed'),
          h('span', {}, 'This season'), h('b', {}, `${st.gp} GP · ${st.g} G · ${st.a} A`), h('span', {}, 'Career'), h('b', {}, `${tot.gp} GP · ${tot.g} G · ${tot.a} A · ${tot.g + tot.a} P`),
          h('span', {}, 'XP'), h('b', {}, `${C.xp} (${300 - (C.xp % 300)} to next SP)`), h('span', {}, 'Skill points'), h('b', {}, C.sp)),
        h('div', { style: { marginTop: '1rem', display: 'flex', gap: '.5rem', flexWrap: 'wrap' } }, btn('Player Development', () => go('development'), 'primary', { key: 'dev' }), btn('Retire career', () => dialog('Retire this career?', 'Your career progress is deleted. Your created player keeps his current ratings.', [['Retire', () => { CR.deleteCareer(); last = null; go('career', {}, { replace: true }); }], ['Cancel']]), '', { key: 'retire' }))),
      h('div', { class: 'panel scroll fr-news', 'data-a': '' }, h('div', { class: 'ros-h' }, 'Milestones & awards'),
        ...(C.awards.length || C.milestones.length ? [...C.awards.map(a => h('p', {}, '🏆 ' + a)), ...C.milestones.map(m => h('p', {}, '🏅 ' + ({ g1: 'First pro goal', p1: 'First pro point', hat: 'Hat trick', g10: '10 career goals', p25: '25 career points', p50: '50 career points', g50: '50 career goals', p100: '100 career points' }[m] || m)))] : [h('p', {}, 'None yet — go earn them.')]),
        h('div', { class: 'ros-h' }, 'Game log'), ...C.log.slice(0, 12).map(l => h('p', {}, `G${l.n} vs ${TM[l.opp].a}: ${statLine(l)}${l.sim ? ' (sim)' : ''} · +${l.xp} XP`))))));
    ctx.onAction = k => { if (k === 'Y') go('development'); };
  }
});

register('development', {
  title: 'Player Development', kicker: 'Career',
  render(el) {
    const C = CR.car() || CR.loadCareer();
    stageFor('development', 'customGear');
    const rows = CR.ATTRS.map(([k, label]) => {
      const row = h('button', { class: 'f opt', 'data-key': k, onclick: () => { const r = CR.upgrade(k); if (r.ok) { uiSound('select'); toast(`${label} +1`); rerender(); } else toast(r.why, 'warn'); } },
        h('span', { class: 'opt-l' }, label), h('span', { class: 'opt-c', style: { gridTemplateColumns: '1fr auto' } }, h('span', { class: 'rbar', html: `<span></span><i style="--v:${(customPro[k] - 60) / 39 * 100}%"></i><b>${customPro[k]}</b>` }), h('b', { class: 'opt-v' }, `+1 · ${CR.costOf(k)} SP`)));
      return row;
    });
    el.append(h('div', { class: 'two' },
      h('div', { class: 'list-panel', style: { gap: '1rem' } },
        h('h1', { class: 'h-xl', 'data-a': '' }, 'Development'),
        h('p', { class: 'lede', 'data-a': '' }, C ? `You have ${C.sp} skill point${C.sp === 1 ? '' : 's'}. Earn more with XP from games (1 per 300 XP), milestones and season awards. Ratings above 90 cost 2 points.` : 'Start a Player Career to earn skill points. Until then, ratings are set freely in Create-a-Player.'),
        h('div', { class: 'ts-opts', 'data-a': '' }, ...rows)),
      h('div', { class: 'pcard', 'data-a': '', style: { alignSelf: 'center', maxWidth: '20rem', width: '100%' } }, h('div', { class: 'ovr' }, ovrOf(customPro), h('small', {}, 'OVERALL')), h('div', { class: 'nm' }, customPro.name), h('div', { class: 'ps' }, C ? `${C.sp} SP available` : 'No active career'))));
    if (!C) rows.forEach(r => (r.disabled = true));
    setFocus(el.querySelector('.f:not([disabled])') || el.querySelector('.f'), true);
  }
});
