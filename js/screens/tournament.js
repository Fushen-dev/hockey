import { register, h, btn, go, setFocus, ctx, dialog, toast } from '../ui.js';
import { TM, TEAM_IDS, state } from '../data.js';
import { crest, esc, stageMatchup } from '../app.js';
import { startMatch } from '../flow.js';
import { save, persist } from '../store.js';
import * as stage from '../stage.js';

const ROUNDS = ['Round of 16', 'Quarterfinals', 'Semifinals', 'Cup Final'];

function initBracket() {
  const pool = TEAM_IDS.filter(a => a !== state.home).sort(() => Math.random() - 0.5).slice(0, 15);
  const seeds = [state.home, ...pool];
  const r1 = [];
  for (let i = 0; i < 16; i += 2) r1.push({ a: seeds[i], b: seeds[i + 1], winner: null, score: '' });
  state.bracket = { round: 0, rounds: [r1, [], [], []], champ: null, team: state.home };
  save.bracket = state.bracket; persist();
}
function sim(a, b) {
  const pa = TM[a].ovr + (Math.random() * 10 - 5), pb = TM[b].ovr + (Math.random() * 10 - 5);
  const win = pa >= pb ? a : b;
  const sw = 2 + Math.floor(Math.random() * 3) + 1, sl = Math.min(sw - 1, Math.floor(Math.random() * 3) + 1);
  return { winner: win, score: win === a ? `${sw}-${sl}` : `${sl}-${sw}` };
}
const userTeam = () => state.bracket?.team || state.home;

// Called by gameplay.js when a bracket game ends.
export function advanceBracket(userWon, scoreStr) {
  const br = state.bracket; if (!br) return;
  const me = userTeam();
  const r = br.rounds[br.round];
  const m = r.find(x => x.a === me || x.b === me);
  if (m) { m.winner = userWon ? me : m.a === me ? m.b : m.a; m.score = m.a === me ? scoreStr : scoreStr.split('-').reverse().join('-'); }
  r.forEach(x => { if (!x.winner) Object.assign(x, sim(x.a, x.b)); });
  const next = () => { const q = br.rounds[br.round], n = []; for (let i = 0; i < q.length; i += 2) n.push({ a: q[i].winner, b: q[i + 1].winner, winner: null, score: '' }); br.round++; br.rounds[br.round] = n; };
  if (br.round === 3) br.champ = r[0].winner;
  else {
    next();
    while (!userWon && br.round <= 3) { // eliminated: simulate the rest so a champion is crowned
      br.rounds[br.round].forEach(x => Object.assign(x, sim(x.a, x.b)));
      if (br.round === 3) { br.champ = br.rounds[3][0].winner; break; }
      next();
    }
  }
  if (br.champ && br.champ === me) save.stats.cups++;
  // state.bracketActive is cleared by flow.exitGame — gameplay still reads it to build the final modal.
  save.bracket = br; persist();
}

function playNext() {
  const br = state.bracket;
  if (!br || br.champ) { initBracket(); }
  const me = userTeam();
  const m = state.bracket.rounds[state.bracket.round].find(x => x.a === me || x.b === me);
  if (!m) { initBracket(); return playNext(); }
  state.home = me;
  state.away = m.a === me ? m.b : m.a;
  state.homeUni = 'home'; state.awayUni = 'away';
  state.arena = TM[me].arena;
  state.bracketActive = true;
  startMatch('tournament');
}

register('tournament', {
  title: 'Continental Cup', kicker: 'Tournament',
  hints: [['NAV', 'Navigate'], ['A', 'Select'], ['Y', 'Play next game'], ['B', 'Back']],
  render(el) {
    if (!state.bracket && save.bracket) state.bracket = save.bracket;
    if (!state.bracket) initBracket();
    const br = state.bracket, me = userTeam();
    const alive = !br.champ && br.rounds[br.round].some(x => x.a === me || x.b === me);
    const nextM = alive ? br.rounds[br.round].find(x => x.a === me || x.b === me) : null;
    const opp = nextM ? (nextM.a === me ? nextM.b : nextM.a) : null;
    stage.setLineup([{ team: TM[me], info: { name: TM[me].roster[0].name, num: TM[me].roster[0].num }, x: 3.4, z: -2.5, ry: -0.5, pose: br.champ === me ? 'celebrate' : 'stand' }], [{ kind: 'trophy', x: 2.2, z: -2.2 }]);
    stage.setMood({ a: '#ffc82e', b: TM[me].c, board: { label: 'CONTINENTAL CUP' } });
    stage.setShot('plain');
    const status = br.champ
      ? (br.champ === me ? `Champions! ${TM[me].full} lift the Continental Cup.` : `${TM[br.champ].full} won the Cup. Start a new bracket to try again.`)
      : alive ? `${ROUNDS[br.round]} · ${TM[me].name} vs ${TM[opp].name}` : 'Eliminated.';
    const head = h('div', { class: 'br-head' },
      h('div', { 'data-a': '' }, h('div', { class: 'kicker' }, `Your team · ${TM[me].full}`), h('div', { class: 'h-l', style: { marginTop: '.4rem' } }, status)),
      h('div', { style: { display: 'flex', gap: '.6rem', flexWrap: 'wrap' } },
        btn(alive ? `Play ${ROUNDS[br.round]}` : 'New bracket & play', () => playNext(), 'primary', { key: 'play', 'data-autofocus': '' }),
        btn('New bracket', () => dialog('Start a new bracket?', 'The current bracket will be discarded. Your team will be the one selected on the main menu / team select.', [['Start new', () => { state.bracket = null; initBracket(); go('tournament', {}, { replace: true }); toast('New bracket drawn'); }], ['Cancel']]), '', { key: 'new' }),
        btn('Change team', () => { state.bracket = null; save.bracket = null; persist(); go('teams', { mode: 'quick' }); toast('Pick your team, then come back to Tournament'); }, '', { key: 'team' })));
    const cols = h('div', { class: 'bracket' }, ROUNDS.map((nm, ri) => h('div', { class: 'br-col', 'data-a': '' }, h('h4', {}, nm), h('div', { class: 'br-list' },
      ...(br.rounds[ri].length ? br.rounds[ri].map(m => {
        const user = m.a === me || m.b === me;
        const row = (t, s) => h('div', { class: m.winner ? (m.winner === t ? 'w' : 'l') : '' }, h('span', { class: 'mini-crest', html: crest(t, { wordmark: false }) }), h('span', {}, TM[t].name), h('span', {}, s));
        const [sa, sb] = (m.score || '').split('-');
        return h('div', { class: 'series' + (user ? ' user' : '') }, row(m.a, sa || ''), row(m.b, sb || ''));
      }) : [h('div', { class: 'series tbd' }, 'Awaiting previous round')])))));
    el.append(head, cols);
    ctx.onAction = k => { if (k === 'Y') playNext(); };
  }
});
