import { register, h, btn, go, setFocus, toast, dialog, rerender, ctx, optRow, focused } from '../ui.js';
import { TM, TEAM_IDS, state } from '../data.js';
import { crest, esc, cycleTeam, stageFor } from '../app.js';
import { startMatch, setMatchContext } from '../flow.js';
import * as FR from '../franchise.js';
import { uiSound } from '../menuaudio.js';
import * as stage from '../stage.js';

const TABS = ['Hub', 'Standings', 'Schedule', 'Roster', 'Trades', 'Leaders', 'Finances'];
let tab = 0, setup = { team: 'TOR', len: 20, series: 3 }, tradeWith = 'EDM', tradeGive = new Set(), tradeGet = new Set();
const money = v => `$${(+v).toFixed(2)}M`;
const rec = id => { const t = FR.fr().table[id]; return `${t.w}-${t.l}-${t.otl}`; };
const mini = id => h('span', { class: 'mini-crest', html: crest(id, { wordmark: false }) });

export function playFranchiseGame() {
  const F = FR.fr(), g = FR.nextGame(), ser = F.phase === 'playoffs' ? FR.mySeries() : null;
  let home, away;
  if (g) { home = g.h; away = g.a; }
  else if (ser) { const n = ser.wa + ser.wb; home = [0, 1, 4, 6].includes(n) ? ser.a : ser.b; away = home === ser.a ? ser.b : ser.a; }
  else return toast('No game to play right now', 'warn');
  const issues = FR.rosterIssues(); if (issues.length) return toast(issues[0], 'warn');
  const meHome = home === F.team, opp = meHome ? away : home;
  // The user always controls the "home" side in the engine; when actually on the road, wear whites in their barn.
  state.home = F.team; state.away = opp; state.homeG = 0; state.awayG = 0;
  state.homeUni = meHome ? 'home' : 'away'; state.awayUni = meHome ? 'away' : 'home';
  state.arena = TM[home].arena;
  const restore = FR.applyRosters([F.team, opp]);
  setMatchContext({
    returnTo: 'franchise', params: { tab: 0 }, cleanup: restore,
    onResult: r => { restore(); FR.simDay({ gf: r.gf, ga: r.ga, ot: r.ot, sog: r.sog, goals: r.goals.map(e => ({ side: e.side, scorer: e.scorer, assist: e.assist })) }); }
  });
  startMatch('quick');
}

function setupScreen(el) {
  const crestBox = h('div', { class: 'ts-crest', style: { width: '9rem' } }), nm = h('div', { class: 'ts-nick' });
  const paint = () => { crestBox.innerHTML = crest(setup.team); nm.textContent = TM[setup.team].full; stage.setMood({ a: TM[setup.team].c, b: TM[setup.team].d }); };
  const teamRow = h('div', { class: 'f ts-team', 'data-key': 'team', 'data-a': '' }, crestBox, h('div', { class: 'ts-names' }, h('div', { class: 'ts-city' }, 'Your club'), nm, h('div', { class: 'ts-city' }, '← → to change')));
  teamRow._step = d => { setup.team = cycleTeam(setup.team, d); uiSound('value'); paint(); };
  el.append(h('div', { class: 'two' },
    h('div', { class: 'list-panel', style: { gap: '1rem' } },
      h('h1', { class: 'h-xl', 'data-a': '' }, 'New Franchise'),
      h('p', { class: 'lede', 'data-a': '' }, 'Take over any of the 32 clubs. Play or simulate a schedule, chase a playoff spot, make trades under the cap, then re-sign, draft and sign free agents every offseason.'),
      teamRow,
      h('div', { class: 'ts-opts', 'data-a': '' },
        optRow({ key: 'len', label: 'Season length', options: [[20, '20 games'], [41, '41 games'], [82, '82 games']], get: () => setup.len, set: v => (setup.len = v) }),
        optRow({ key: 'ser', label: 'Playoff series', options: [[1, 'Single game'], [3, 'Best of 3'], [5, 'Best of 5'], [7, 'Best of 7']], get: () => setup.series, set: v => (setup.series = v) }))),
    h('div', { class: 'sum' },
      h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'How it works'),
        h('ul', { class: 'pd-details', style: { marginTop: '.6rem' } }, h('li', {}, 'Every day of the schedule, all 32 teams play. Play your game for real or simulate it.'), h('li', {}, 'Top 8 in each conference make the playoffs. Win four rounds to lift the Chel Cup.'), h('li', {}, 'Offseason: players age and develop, contracts expire, two-round draft, free agency.'))),
      btn('Start franchise', () => { FR.newFranchise(setup.team, setup); toast(`Welcome to ${TM[setup.team].full}`); tab = 0; go('franchise', {}, { replace: true }); }, 'primary', { key: 'start', 'data-autofocus': '' }))));
  paint();
}

function hub(F) {
  const g = FR.nextGame(), ser = F.phase === 'playoffs' ? FR.mySeries() : null;
  const T = TM[F.team], out = [];
  let card;
  if (F.phase === 'season' && g) {
    const opp = g.h === F.team ? g.a : g.h;
    card = h('div', { class: 'panel fr-next', 'data-a': '' },
      h('div', { class: 'kicker' }, `Game ${F.day + 1} of ${F.len} · ${g.h === F.team ? 'Home' : 'Road'}`),
      h('div', { class: 'fr-vs' }, h('div', { html: crest(g.a) + `<b>${esc(TM[g.a].name)}</b><small>${rec(g.a)}</small>` }), h('span', {}, '@'), h('div', { html: crest(g.h) + `<b>${esc(TM[g.h].name)}</b><small>${rec(g.h)}</small>` })),
      h('div', { class: 'fr-btns' },
        btn('Play game', playFranchiseGame, 'primary', { key: 'play', 'data-autofocus': '' }),
        btn('Sim game', () => { FR.simDay(); afterSim(); }, '', { key: 'sim1' }),
        btn('Sim 7 days', () => { FR.simDays(7); afterSim(); }, '', { key: 'sim7' }),
        btn('Sim to playoffs', () => dialog('Simulate the rest of the season?', `${F.len - F.day} days remain.`, [['Simulate', () => { FR.simDays(999); afterSim(); }], ['Cancel']]), '', { key: 'simall' })));
  } else if (F.phase === 'playoffs') {
    card = h('div', { class: 'panel fr-next', 'data-a': '' },
      h('div', { class: 'kicker' }, F.playoffs.final ? 'Chel Cup Final' : `Playoffs · Round ${F.playoffs.round + 1}`),
      ser ? h('div', { class: 'fr-vs' }, h('div', { html: crest(ser.a) + `<b>${esc(TM[ser.a].name)}</b><small>${ser.wa} wins</small>` }), h('span', {}, 'vs'), h('div', { html: crest(ser.b) + `<b>${esc(TM[ser.b].name)}</b><small>${ser.wb} wins</small>` }))
          : h('p', { class: 'lede' }, `${T.full} are out. The playoffs continue without you.`),
      h('div', { class: 'fr-btns' },
        ser ? btn('Play playoff game', playFranchiseGame, 'primary', { key: 'play', 'data-autofocus': '' }) : null,
        btn(ser ? 'Sim game' : 'Sim playoff day', () => { FR.simDay(); afterSim(); }, ser ? '' : 'primary', { key: 'sim1' }),
        btn('Sim to the end', () => { FR.simPlayoffs(); afterSim(); }, '', { key: 'simall' })));
  } else {
    card = offseasonCard(F);
  }
  out.push(h('div', { class: 'fr-hub' },
    card,
    h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, `${T.full} · ${F.year}–${String(F.year + 1).slice(2)}`),
      h('div', { class: 'kv', style: { marginTop: '.7rem' } },
        h('span', {}, 'Record'), h('b', {}, rec(F.team)),
        h('span', {}, 'Conference rank'), h('b', {}, `#${FR.standings(FR.confOf(F.team)).findIndex(x => x.id === F.team) + 1} ${FR.confOf(F.team)}`),
        h('span', {}, 'Payroll / cap'), h('b', {}, `${money(FR.payroll(F.team))} / ${money(FR.CAP)}`),
        h('span', {}, 'Cash'), h('b', {}, money(F.cash)),
        h('span', {}, 'Team OVR'), h('b', {}, FR.teamOvr(F.team).ovr))),
    h('div', { class: 'panel scroll fr-news', 'data-a': '' }, h('div', { class: 'ros-h' }, 'League news'), ...F.news.slice(0, 14).map(n => h('p', {}, n))),
    h('div', { 'data-a': '' }, btn('Delete franchise', () => dialog('Delete this franchise?', 'Your season, roster moves and history will be lost.', [['Delete', () => { FR.deleteFranchise(); go('franchise', {}, { replace: true }); }], ['Cancel']]), '', { key: 'del' }))));
  return out;
}
function afterSim() { uiSound('select'); rerender(); }

function offseasonCard(F) {
  const kids = [h('div', { class: 'kicker' }, `Offseason ${F.year}`)];
  if (F.champ) kids.push(h('p', { class: 'lede' }, `${TM[F.champ].full} won the Chel Cup.`));
  if ((F.expiring || []).length) {
    kids.push(h('div', { class: 'ros-h' }, 'Expiring contracts — keep or let walk'));
    F.expiring.forEach(p => kids.push(h('div', { class: 'fr-row' }, h('span', {}, `${p.pos} ${p.name} · ${p.ovr} · age ${p.age}`), h('span', {}, money(p.ask)),
      btn('Re-sign', () => { const r = FR.resign(p.id, true); r.ok ? rerender() : toast(r.why, 'warn'); }, 'sm', { key: 'rs' + p.id }),
      btn('Let go', () => { FR.resign(p.id, false); rerender(); }, 'sm', { key: 'lg' + p.id }))));
  } else if (F.draft) {
    const mine = FR.draftAdvance();
    if (mine && F.draft) {
      kids.push(h('div', { class: 'ros-h' }, `Draft · you're on the clock with pick #${F.draft.pick + 1}`));
      F.draft.cls.slice(0, 12).forEach(p => kids.push(h('div', { class: 'fr-row' }, h('span', {}, `${p.pos} ${p.name} · age ${p.age}`), h('span', {}, `OVR ${p.ovr} · POT ${Math.round(p.pot)}`),
        btn('Draft', () => { FR.draftPick(p.id); rerender(); }, 'sm', { key: 'dp' + p.id }))));
    } else kids.push(h('p', { class: 'lede' }, 'The draft is complete.'), btn('Continue', () => rerender(), 'primary', { key: 'cont' }));
  } else {
    kids.push(h('div', { class: 'ros-h' }, `Free agency · cap space ${money(FR.CAP - FR.payroll(F.team))}`));
    F.fa.slice().sort((a, b) => b.ovr - a.ovr).slice(0, 12).forEach(p => kids.push(h('div', { class: 'fr-row' }, h('span', {}, `${p.pos} ${p.name} · ${p.ovr} · age ${p.age}`), h('span', {}, money(p.ask)),
      btn('Sign', () => { const r = FR.signFA(p.id); r.ok ? rerender() : toast(r.why, 'warn'); }, 'sm', { key: 'fa' + p.id }))));
    const issues = FR.rosterIssues();
    kids.push(btn(`Start ${F.year + 1}–${String(F.year + 2).slice(2)} season`, () => issues.length ? toast(issues[0], 'warn') : (FR.startNextSeason(), rerender()), 'primary', { key: 'next', 'data-autofocus': '' }));
  }
  return h('div', { class: 'panel fr-next scroll', 'data-a': '' }, ...kids);
}

function standingsView() {
  return h('div', { class: 'info' }, ...['East', 'West'].map(c => h('div', { class: 'panel scroll', 'data-a': '' }, h('div', { class: 'ros-h' }, `${c}ern Conference`),
    h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Team'), h('th', { class: 'n' }, 'GP'), h('th', { class: 'n' }, 'W'), h('th', { class: 'n' }, 'L'), h('th', { class: 'n' }, 'OTL'), h('th', { class: 'n' }, 'PTS'), h('th', { class: 'n' }, 'DIFF'), h('th', {}, 'STRK')),
      ...FR.standings(c).map((t, i) => h('tr', { class: 'f' + (t.id === FR.fr().team ? ' me' : ''), 'data-key': 's' + t.id }, h('td', {}, i + 1 + (i === 7 ? ' ·' : '')), h('td', {}, mini(t.id), TM[t.id].name), h('td', { class: 'n' }, t.gp), h('td', { class: 'n' }, t.w), h('td', { class: 'n' }, t.l), h('td', { class: 'n' }, t.otl), h('td', { class: 'n' }, h('b', {}, t.pts)), h('td', { class: 'n' }, t.gf - t.ga), h('td', {}, t.strk)))))));
}
function scheduleView(F) {
  const rows = F.sched.map((d, i) => ({ i, g: d.find(x => x.h === F.team || x.a === F.team) })).filter(x => x.g);
  return h('div', { class: 'panel scroll', 'data-a': '' }, h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Day'), h('th', {}, 'Opponent'), h('th', {}, ''), h('th', { class: 'n' }, 'Result')),
    ...rows.map(({ i, g }) => { const opp = g.h === F.team ? g.a : g.h, me0 = g.h === F.team; const sc = g.done ? (me0 ? g.score : [g.score[1], g.score[0]]) : null;
      return h('tr', { class: 'f', 'data-key': 'd' + i }, h('td', {}, i + 1), h('td', {}, mini(opp), TM[opp].full), h('td', {}, me0 ? 'Home' : '@ Road'), h('td', { class: 'n' }, sc ? `${sc[0] > sc[1] ? 'W' : g.ot ? 'OTL' : 'L'} ${sc[0]}-${sc[1]}${g.ot ? ' OT' : ''}` : i === F.day ? 'Next' : '—')); })));
}
function rosterView(F) {
  const r = FR.fr().rosters[F.team];
  return h('div', { class: 'two' }, h('div', { class: 'panel scroll', 'data-a': '' },
    h('div', { class: 'ros-h' }, 'Enter = move up the depth chart (first C / LW / RW / LD / RD and the first goalie start) · X = release'),
    h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Pos'), h('th', {}, 'Player'), h('th', { class: 'n' }, 'Age'), h('th', { class: 'n' }, 'OVR'), h('th', { class: 'n' }, 'GP'), h('th', { class: 'n' }, 'G'), h('th', { class: 'n' }, 'A'), h('th', { class: 'n' }, 'PTS'), h('th', { class: 'n' }, 'Salary'), h('th', { class: 'n' }, 'Yrs')),
      ...r.map((p, i) => { const tr = h('tr', { class: 'f', 'data-key': 'r' + p.id, onclick: () => { if (i > 0) { r.splice(i, 1); r.splice(Math.max(0, r.findIndex(q => q.pos === p.pos)), 0, p); FR.saveFranchise(); uiSound('value'); rerender(); } } },
        h('td', {}, p.pos), h('td', {}, p.name), h('td', { class: 'n' }, p.age), h('td', { class: 'n' }, p.ovr), h('td', { class: 'n' }, p.st.gp), h('td', { class: 'n' }, p.pos === 'G' ? `${p.st.w}W` : p.st.g), h('td', { class: 'n' }, p.pos === 'G' ? `${p.st.sa ? (1 - p.st.ga / p.st.sa).toFixed(3) : '—'}` : p.st.a), h('td', { class: 'n' }, p.pos === 'G' ? '' : p.st.g + p.st.a), h('td', { class: 'n' }, money(p.sal)), h('td', { class: 'n' }, p.yrs));
        tr._del = () => dialog(`Release ${p.name}?`, 'He becomes a free agent. His salary comes off your books.', [['Release', () => { FR.releasePlayer(p.id); rerender(); }], ['Cancel']]); return tr; }))),
    h('div', { class: 'sum' }, h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Lines used in played games'),
      h('p', { class: 'lede', style: { marginTop: '.6rem' } }, 'The first centre, left wing, right wing, left and right defenceman in this list start; the extra skater replaces injuries. Your created player always takes the top centre spot in played games.'))));
}
function tradeView(F) {
  const mine = F.rosters[F.team], theirs = F.rosters[tradeWith];
  const give = mine.filter(p => tradeGive.has(p.id)), get = theirs.filter(p => tradeGet.has(p.id));
  const ev = FR.evaluateTrade(give, get, tradeWith);
  const list = (arr, set) => arr.map(p => h('button', { class: 'f fr-pick' + (set.has(p.id) ? ' on' : ''), 'data-key': 't' + p.id, onclick: () => { set.has(p.id) ? set.delete(p.id) : set.add(p.id); rerender(); } }, h('span', {}, `${p.pos} ${p.name}`), h('span', {}, `${p.ovr} · ${p.age}y · ${money(p.sal)}`)));
  return h('div', { class: 'fr-trade' },
    h('div', { class: 'panel scroll', 'data-a': '' }, h('div', { class: 'ros-h' }, `You give · ${TM[F.team].name}`), ...list(mine, tradeGive)),
    h('div', { class: 'sum' },
      h('div', { class: 'ts-opts', 'data-a': '' }, optRow({ key: 'with', label: 'Trade with', options: TEAM_IDS.filter(x => x !== F.team).map(x => [x, TM[x].full]), get: () => tradeWith, set: v => { tradeWith = v; tradeGet.clear(); }, onChange: () => rerender() })),
      h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'GM response'), h('p', { class: 'lede', style: { marginTop: '.5rem' } }, ev.why)),
      btn('Propose trade', () => { if (!ev.ok) return toast(ev.why, 'warn'); FR.doTrade(give, get, tradeWith); tradeGive.clear(); tradeGet.clear(); toast('Trade completed'); rerender(); }, ev.ok ? 'primary' : '', { key: 'propose' })),
    h('div', { class: 'panel scroll', 'data-a': '' }, h('div', { class: 'ros-h' }, `You get · ${TM[tradeWith].name}`), ...list(theirs, tradeGet)));
}
function leadersView() {
  const tbl = (t, k) => h('div', { class: 'panel scroll', 'data-a': '' }, h('div', { class: 'ros-h' }, t), h('table', { class: 'tbl' }, ...FR.leaders(k, 10).map((p, i) => h('tr', { class: 'f', 'data-key': k + i }, h('td', {}, i + 1), h('td', {}, mini(p.team), p.name), h('td', { class: 'n' }, h('b', {}, p.v))))));
  return h('div', { class: 'fr-trade' }, tbl('Points', 'pts'), tbl('Goals', 'g'), tbl('Assists', 'a'));
}
function financeView(F) {
  return h('div', { class: 'two' }, h('div', { class: 'list-panel' }, h('div', { class: 'ts-opts', 'data-a': '' },
    optRow({ key: 'ticket', label: 'Average ticket price', options: [45, 65, 85, 105, 125, 150].map(v => [v, `$${v}`]), get: () => F.ticket, set: v => { F.ticket = v; FR.saveFranchise(); }, desc: 'Higher prices bring in more per game; winning fills more seats.' }))),
    h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'This season'), h('div', { class: 'kv', style: { marginTop: '.7rem' } },
      h('span', {}, 'Gate revenue'), h('b', {}, money(F.finances.rev)), h('span', {}, 'Player salaries paid'), h('b', {}, money(F.finances.exp)),
      h('span', {}, 'Payroll'), h('b', {}, money(FR.payroll(F.team))), h('span', {}, 'Cap space'), h('b', {}, money(FR.CAP - FR.payroll(F.team))), h('span', {}, 'Cash on hand'), h('b', {}, money(F.cash)))));
}

register('franchise', {
  title: 'Franchise', kicker: 'Career',
  hints: [['NAV', 'Navigate'], ['A', 'Select'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['X', 'Release / remove'], ['B', 'Back']],
  render(el, p) {
    if (p.tab !== undefined) { tab = p.tab; p.tab = undefined; }
    const F = FR.fr() || FR.loadFranchise();
    stageFor('franchise', 'plain');
    if (!F) { setupScreen(el); ctx.onTab = null; return; }
    const bar = h('div', { class: 'cats', 'data-a': '' }, h('span', { class: 'tab-k k-LB' }, 'Q'), ...TABS.map((t, i) => h('button', { class: 'cat' + (i === tab ? ' on' : ''), onclick: () => { tab = i; rerender(); } }, t)), h('span', { class: 'tab-k k-RB' }, 'E'));
    const body = h('div', { class: 'fr-body' });
    const name = TABS[tab];
    if (name === 'Hub') hub(F).forEach(x => body.append(x));
    if (name === 'Standings') body.append(standingsView());
    if (name === 'Schedule') body.append(scheduleView(F));
    if (name === 'Roster') body.append(rosterView(F));
    if (name === 'Trades') body.append(tradeView(F));
    if (name === 'Leaders') body.append(leadersView());
    if (name === 'Finances') body.append(financeView(F));
    el.append(bar, body);
    ctx.onTab = d => { tab = (tab + d + TABS.length) % TABS.length; uiSound('tab'); rerender(false); };
    ctx.onAction = k => { if (k === 'X') { const f = focused(); if (f && f._del) f._del(); } };
    stage.setMood({ a: TM[F.team].c, b: TM[F.team].d });
  }
});
