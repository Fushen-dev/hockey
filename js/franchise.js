// Franchise mode engine (Phase 5): league season, schedule, simulation, standings, playoffs,
// player stats, contracts & salary cap, trades, finances and the offseason (aging, re-signing,
// draft, free agency). Saved to localStorage. Rosters live inside the franchise save so the
// exhibition modes keep the real rosters from rosters.js.
import { TM, TEAM_IDS, expandPlayer } from './data.js';

const KEY = 'chel27.franchise.v1';
export const CAP = 78; // $M — cap for the listed (top-of-roster) players
const CONF = { East: ['BOS', 'BUF', 'DET', 'FLA', 'MTL', 'OTT', 'TBL', 'TOR', 'CAR', 'CBJ', 'NJD', 'NYI', 'NYR', 'PHI', 'PIT', 'WSH'] };
export const confOf = id => (CONF.East.includes(id) ? 'East' : 'West');

let F = null;
export const fr = () => F;

// ---------- helpers ----------
function rngFrom(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
let R = Math.random;
const pois = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= R(); } while (p > L); return k - 1; };
const pick = (arr, w) => { const t = w.reduce((a, b) => a + b, 0); let x = R() * t; for (let i = 0; i < arr.length; i++) { x -= w[i]; if (x <= 0) return arr[i]; } return arr[arr.length - 1]; };
export const salaryFor = p => +Math.max(0.8, Math.min(13.5, 0.8 + Math.pow(Math.max(0, p.ovr - 74), 1.75) * 0.075 * (p.pos === 'G' ? 0.9 : 1) * (p.age > 33 ? 0.75 : 1))).toFixed(2);
export const payroll = id => +F.rosters[id].reduce((a, p) => a + p.sal, 0).toFixed(2);
export const teamOvr = id => {
  const r = F.rosters[id], top = (pos, n) => r.filter(p => pos.includes(p.pos)).sort((a, b) => b.ovr - a.ovr).slice(0, n);
  const f = top(['C', 'LW', 'RW'], 6), d = top(['LD', 'RD'], 4), g = top(['G'], 1);
  const av = a => a.reduce((x, p) => x + p.ovr, 0) / Math.max(1, a.length);
  return { off: Math.round(av(f)), def: Math.round(av(d)), gol: g[0] ? g[0].ovr : 75, ovr: Math.round(av(f) * 0.45 + av(d) * 0.3 + (g[0] ? g[0].ovr : 75) * 0.25) };
};
const blankStats = () => ({ gp: 0, g: 0, a: 0, s: 0, h: 0, w: 0, l: 0, ga: 0, sa: 0 });
function mkPlayer(base) {
  const p = { ...base };
  p.id = p.id || 'p' + Math.random().toString(36).slice(2, 9);
  p.sal = p.sal || salaryFor(p);
  p.yrs = p.yrs || 1 + Math.floor((p.name.length * 7 + p.num) % 5);
  p.pot = p.pot || Math.min(99, p.ovr + Math.max(0, 27 - p.age) * 1.2);
  p.st = p.st || blankStats();
  return p;
}

// Circle-method round robin: each round, every team plays exactly once.
function roundRobin(ids) {
  const t = [...ids], n = t.length, rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const games = [];
    for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; games.push(r % 2 ? [a, b] : [b, a]); }
    rounds.push(games);
    t.splice(1, 0, t.pop());
  }
  return rounds;
}
function buildSchedule(len) {
  const rr = roundRobin(TEAM_IDS), days = [];
  for (let i = 0; days.length < len; i++) { const r = rr[i % rr.length]; days.push(i >= rr.length ? r.map(([h, a]) => [a, h]) : r); }
  return days.map(d => d.map(([h, a]) => ({ h, a, done: false })));
}

// ---------- lifecycle ----------
export function newFranchise(team, opts = {}) {
  const rosters = {};
  TEAM_IDS.forEach(id => (rosters[id] = TM[id].roster.map(p => mkPlayer({ ...p, team: id }))));
  F = {
    team, year: 2026, len: opts.len || 20, series: opts.series || 3, ticket: 85, cash: 40, phase: 'season', day: 0,
    sched: buildSchedule(opts.len || 20), rosters,
    table: Object.fromEntries(TEAM_IDS.map(id => [id, { gp: 0, w: 0, l: 0, otl: 0, gf: 0, ga: 0, strk: '' }])),
    playoffs: null, champ: null, history: [], news: [`${TM[team].full} hire you as general manager.`], fa: [], draft: null, finances: { rev: 0, exp: 0 }
  };
  saveFranchise();
  return F;
}
export function loadFranchise() { try { F = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { F = null; } return F; }
export function saveFranchise() { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) {} }
export function deleteFranchise() { F = null; try { localStorage.removeItem(KEY); } catch (e) {} }
const news = t => { F.news.unshift(t); F.news = F.news.slice(0, 30); };

// ---------- game simulation ----------
function lineupOf(id) {
  const r = F.rosters[id];
  const sk = r.filter(p => p.pos !== 'G'), g = r.filter(p => p.pos === 'G').sort((a, b) => b.ovr - a.ovr);
  return { sk, g: g[0] };
}
export function simGame(h, a) {
  const H = teamOvr(h), A = teamOvr(a);
  const lam = (o, d, g, home) => Math.max(0.8, 2.95 + (o - 86) * 0.09 - (d - 86) * 0.05 - (g - 86) * 0.08 + (home ? 0.15 : 0));
  let gh = pois(lam(H.off, A.def, A.gol, true)), ga = pois(lam(A.off, H.def, H.gol, false)), ot = false;
  if (gh === ga) { ot = true; (R() < 0.52 + (H.ovr - A.ovr) * 0.02 ? gh++ : ga++); }
  const sh = 24 + Math.floor(R() * 14), sa = 24 + Math.floor(R() * 14);
  return { gh, ga, ot, sh: Math.max(sh, gh + 4), sa: Math.max(sa, ga + 4), goals: [...credit(h, gh), ...credit(a, ga)] };
}
function credit(id, n) {
  const { sk } = lineupOf(id), out = [];
  for (let i = 0; i < n; i++) {
    // Rosters list the top players only; the unlisted depth lines score their share too.
    if (R() < Math.max(0.3, 0.62 - sk.length * 0.03)) { out.push({ team: id, scorer: null, a: [] }); continue; }
    const w = sk.map(p => Math.pow(p.ovr - 60, 2) * (p.pos.includes('D') ? 0.45 : 1));
    const sc = pick(sk, w), others = sk.filter(p => p !== sc);
    const a1 = R() < 0.75 ? pick(others, others.map(p => p.ovr - 60)) : null;
    const a2 = a1 && R() < 0.45 ? pick(others.filter(p => p !== a1), others.filter(p => p !== a1).map(p => p.ovr - 60)) : null;
    out.push({ team: id, scorer: sc.name, a: [a1 && a1.name, a2 && a2.name].filter(Boolean) });
  }
  return out;
}
function applyResult(g, r) {
  const T = F.table, h = T[g.h], a = T[g.a];
  h.gp++; a.gp++; h.gf += r.gh; h.ga += r.ga; a.gf += r.ga; a.ga += r.gh;
  const hw = r.gh > r.ga;
  if (hw) { h.w++; r.ot ? a.otl++ : a.l++; } else { a.w++; r.ot ? h.otl++ : h.l++; }
  h.strk = (hw ? 'W' : r.ot ? 'O' : 'L') + (h.strk[0] === (hw ? 'W' : r.ot ? 'O' : 'L') ? (+h.strk.slice(1) || 1) + 1 : 1);
  a.strk = (!hw ? 'W' : r.ot ? 'O' : 'L') + (a.strk[0] === (!hw ? 'W' : r.ot ? 'O' : 'L') ? (+a.strk.slice(1) || 1) + 1 : 1);
  statsFor(g, r);
  if (g.h === F.team || g.a === F.team) news(`${TM[g.a].a} ${r.ga} @ ${TM[g.h].a} ${r.gh}${r.ot ? ' (OT)' : ''} — ${(g.h === F.team) === (r.gh > r.ga) ? 'win' : 'loss'} for ${TM[F.team].name}.`);
  g.done = true; g.score = [r.gh, r.ga]; g.ot = r.ot;
  // finances: home gate
  if (g.h === F.team) { const gate = +(F.ticket * (16000 + Math.min(3500, T[F.team].w * 120)) / 1e6).toFixed(2); F.finances.rev += gate; F.cash += gate; }
}
function statsFor(g, r) {
  const byName = id => Object.fromEntries(F.rosters[id].map(p => [p.name, p]));
  const N = { ...byName(g.h), ...byName(g.a) };
  [g.h, g.a].forEach(id => F.rosters[id].filter(p => p.pos !== 'G').forEach(p => p.st.gp++));
  r.goals.forEach(e => { if (N[e.scorer]) { N[e.scorer].st.g++; N[e.scorer].st.s++; } e.a.forEach(n => N[n] && N[n].st.a++); });
  [g.h, g.a].forEach(id => F.rosters[id].filter(p => p.pos !== 'G').forEach(p => { p.st.s += Math.floor(R() * 3); }));
  const gh = lineupOf(g.h).g, ga = lineupOf(g.a).g;
  if (gh) { gh.st.gp++; gh.st.sa += r.sa; gh.st.ga += r.ga; r.gh > r.ga ? gh.st.w++ : gh.st.l++; }
  if (ga) { ga.st.gp++; ga.st.sa += r.sh; ga.st.ga += r.gh; r.ga > r.gh ? ga.st.w++ : ga.st.l++; }
}

export const nextGame = () => {
  if (F.phase !== 'season') return null;
  const d = F.sched[F.day];
  return d ? d.find(g => g.h === F.team || g.a === F.team) : null;
};
// Simulate the current day. If userResult is given it is used for the user's game (played for real).
export function simDay(userResult) {
  if (F.phase === 'playoffs') return simPlayoffDay(userResult);
  if (F.phase !== 'season') return;
  const d = F.sched[F.day];
  if (!d) return;
  d.forEach(g => {
    if (g.done) return;
    const mine = g.h === F.team || g.a === F.team;
    if (mine && userResult) {
      const meHome = g.h === F.team;
      const r = { gh: meHome ? userResult.gf : userResult.ga, ga: meHome ? userResult.ga : userResult.gf, ot: userResult.ot, sh: 30, sa: 30, goals: userGoals(userResult, meHome ? g.h : g.a, meHome ? g.a : g.h) };
      r.sh = meHome ? userResult.sog[0] : userResult.sog[1]; r.sa = meHome ? userResult.sog[1] : userResult.sog[0];
      applyResult(g, r);
    } else applyResult(g, simGame(g.h, g.a));
  });
  F.finances.exp += +(payroll(F.team) / Math.max(1, F.len)).toFixed(2); F.cash -= +(payroll(F.team) / Math.max(1, F.len)).toFixed(2);
  F.day++;
  if (F.day >= F.sched.length) startPlayoffs();
  saveFranchise();
}
function userGoals(r, me, opp) {
  const out = [];
  r.goals.forEach(e => out.push({ team: e.side === 0 ? me : opp, scorer: e.scorer, a: [e.assist].filter(Boolean) }));
  return out;
}
export function simDays(n) { for (let i = 0; i < n && F.phase === 'season'; i++) simDay(); }
export function simPlayoffs() { let k = 0; while (F.phase === 'playoffs' && k++ < 200) simDay(); }

// ---------- standings & playoffs ----------
export function standings(conf) {
  return TEAM_IDS.filter(id => !conf || confOf(id) === conf).map(id => ({ id, ...F.table[id], pts: F.table[id].w * 2 + F.table[id].otl }))
    .sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.w - a.w);
}
function startPlayoffs() {
  const seeds = c => standings(c).slice(0, 8).map(x => x.id);
  const mk = s => [[s[0], s[7]], [s[3], s[4]], [s[1], s[6]], [s[2], s[5]]].map(([a, b]) => ({ a, b, wa: 0, wb: 0 }));
  F.playoffs = { round: 0, E: [mk(seeds('East'))], W: [mk(seeds('West'))], final: null };
  F.phase = 'playoffs';
  const inIt = seeds(confOf(F.team)).includes(F.team);
  news(inIt ? `${TM[F.team].full} clinch a playoff spot!` : `${TM[F.team].full} miss the playoffs.`);
}
export function mySeries() {
  const P = F.playoffs; if (!P) return null;
  const all = P.final ? [P.final] : [...P.E[P.round], ...P.W[P.round]];
  return all.find(s => (s.a === F.team || s.b === F.team) && !done(s)) || null;
}
const need = () => Math.ceil(F.series / 2);
const done = s => s.wa >= need() || s.wb >= need();
const winner = s => (s.wa >= need() ? s.a : s.b);
function simPlayoffDay(userResult) {
  const P = F.playoffs;
  const active = P.final ? [P.final] : [...P.E[P.round], ...P.W[P.round]];
  active.forEach(s => {
    if (done(s)) return;
    const gameNo = s.wa + s.wb, home = [0, 1, 4, 6].includes(gameNo) ? s.a : s.b, away = home === s.a ? s.b : s.a;
    let hw;
    if (userResult && (s.a === F.team || s.b === F.team)) hw = (home === F.team) === (userResult.gf > userResult.ga);
    else { const r = simGame(home, away); hw = r.gh > r.ga; }
    const w = hw ? home : away; w === s.a ? s.wa++ : s.wb++;
  });
  if (active.every(done)) {
    if (P.final) {
      F.champ = winner(P.final);
      news(`${TM[F.champ].full} win the Chel Cup!`);
      F.history.unshift({ year: F.year, champ: F.champ, mine: standings().findIndex(x => x.id === F.team) + 1 });
      startOffseason();
    } else if (P.round === 2) P.final = { a: winner(P.E[2][0]), b: winner(P.W[2][0]), wa: 0, wb: 0 };
    else {
      ['E', 'W'].forEach(c => { const r = P[c][P.round], nx = []; for (let i = 0; i < r.length; i += 2) nx.push({ a: winner(r[i]), b: winner(r[i + 1]), wa: 0, wb: 0 }); P[c].push(nx); });
      P.round++;
    }
  }
  saveFranchise();
}
export const seriesDone = done;
export const seriesWinner = winner;

// ---------- trades ----------
export const tradeValue = p => Math.pow(Math.max(1, p.ovr - 65), 2.1) * (p.age < 24 ? 1.25 : p.age > 32 ? 0.7 : 1) * (p.pos === 'G' ? 0.9 : 1) - p.sal * 18;
export function evaluateTrade(give, get, other) {
  const vg = give.reduce((a, p) => a + tradeValue(p), 0), vr = get.reduce((a, p) => a + tradeValue(p), 0);
  const capMe = payroll(F.team) - give.reduce((a, p) => a + p.sal, 0) + get.reduce((a, p) => a + p.sal, 0);
  const capThem = payroll(other) - get.reduce((a, p) => a + p.sal, 0) + give.reduce((a, p) => a + p.sal, 0);
  const posOk = id => { const r = F.rosters[id]; return r.filter(p => p.pos === 'G').length >= 1 && r.filter(p => p.pos !== 'G').length >= 5; };
  if (!give.length || !get.length) return { ok: false, why: 'Pick at least one player on each side.' };
  if (capMe > CAP) return { ok: false, why: `You'd be over the cap ($${capMe.toFixed(1)}M of $${CAP}M).` };
  if (capThem > CAP + 2) return { ok: false, why: `${TM[other].name} can't fit the salary.` };
  if (vg < vr * 1.04) return { ok: false, why: `${TM[other].name} want more value back.`, ratio: vg / vr };
  return { ok: true, why: `${TM[other].name} accept!`, posOk };
}
export function doTrade(give, get, other) {
  const me = F.rosters[F.team], them = F.rosters[other];
  give.forEach(p => { me.splice(me.indexOf(p), 1); them.push(p); p.team = other; });
  get.forEach(p => { them.splice(them.indexOf(p), 1); me.push(p); p.team = F.team; });
  news(`TRADE: ${TM[F.team].a} send ${give.map(p => p.name).join(', ')} to ${TM[other].a} for ${get.map(p => p.name).join(', ')}.`);
  saveFranchise();
}

// ---------- offseason: aging, contracts, draft, free agency ----------
const FIRST = ['Liam', 'Noah', 'Mason', 'Ethan', 'Owen', 'Lucas', 'Jack', 'Cole', 'Ryan', 'Gavin', 'Elias', 'Oskar', 'Matvei', 'Aleksi', 'Viktor', 'Jonah', 'Carter', 'Ty', 'Brady', 'Sam'];
const LAST = ['Halvorsen', 'Kettering', 'Lindqvist', 'Brennan', 'Desrosiers', 'Okafor', 'Sandvik', 'Thibault', 'Vasko', 'Whitcombe', 'Garnier', 'Holmquist', 'Novak', 'Prentice', 'Renner', 'Stavros', 'Maddox', 'Lusk', 'Corrigan', 'Ivers'];
function startOffseason() {
  F.phase = 'offseason';
  // progression & aging
  TEAM_IDS.forEach(id => F.rosters[id].forEach(p => {
    p.age++;
    const d = p.age <= 23 ? 2 + R() * 3 : p.age <= 27 ? R() * 2 : p.age <= 31 ? -R() : -1 - R() * 3;
    p.ovr = Math.max(60, Math.min(99, Math.round(Math.min(p.pot, p.ovr + d))));
    ['spd', 'sht', 'chk', 'pas', 'dek', 'agi', 'aw'].forEach(k => (p[k] = Math.max(55, Math.min(99, Math.round(p[k] + d)))));
    p.yrs--;
    p.st = blankStats();
  }));
  // expiring contracts: AI re-signs most; user's become re-sign decisions
  F.fa = [];
  F.expiring = [];
  TEAM_IDS.forEach(id => {
    F.rosters[id] = F.rosters[id].filter(p => {
      if (p.yrs > 0) return true;
      if (id === F.team) { F.expiring.push({ ...p, ask: salaryFor(p) }); return false; }
      if (R() < 0.7) { p.yrs = 1 + Math.floor(R() * 4); p.sal = salaryFor(p); return true; }
      F.fa.push({ ...p, team: null, ask: salaryFor(p) }); return false;
    });
  });
  // draft class (fictional prospects), order = reverse standings
  const order = standings().map(x => x.id).reverse();
  const cls = Array.from({ length: 70 }, (_, i) => {
    const pos = ['C', 'LW', 'RW', 'LD', 'RD', 'G'][Math.floor(R() * 6)];
    return mkPlayer(expandPlayer([`${FIRST[Math.floor(R() * FIRST.length)]} ${LAST[Math.floor(R() * LAST.length)]}`, 10 + Math.floor(R() * 80), pos, 66 + Math.floor(R() * 9 - i * 0.08)]));
  }).map(p => ({ ...p, age: 18 + Math.floor(R() * 2), pot: 78 + Math.floor(R() * 18), sal: 0.95, yrs: 3 }));
  cls.sort((a, b) => b.pot + b.ovr - (a.pot + a.ovr));
  F.draft = { order, pick: 0, cls, picks: [] };
  news(`Offseason: ${F.expiring.length} of your contracts expire. The draft is next.`);
  saveFranchise();
}
export function resign(id, yes) {
  const i = F.expiring.findIndex(p => p.id === id); if (i < 0) return { ok: false };
  const p = F.expiring[i];
  if (yes) { if (payroll(F.team) + p.ask > CAP) return { ok: false, why: 'Not enough cap space.' }; p.sal = p.ask; p.yrs = 2 + Math.floor(R() * 3); F.rosters[F.team].push(p); news(`${p.name} re-signs: ${p.yrs} yrs, $${p.sal}M.`); }
  else F.fa.push({ ...p, team: null });
  F.expiring.splice(i, 1); saveFranchise(); return { ok: true };
}
// Auto-draft until it's the user's pick; returns true when it's the user's turn.
export function draftAdvance() {
  const D = F.draft; if (!D) return false;
  while (D.pick < D.order.length * 2) {
    const team = D.order[D.pick % D.order.length];
    if (team === F.team) return true;
    const p = D.cls.shift(); if (!p) break;
    p.team = team; F.rosters[team].push(p); D.picks.push({ team, name: p.name, pos: p.pos, n: D.pick + 1 }); D.pick++;
  }
  finishDraft(); return false;
}
export function draftPick(pid) {
  const D = F.draft, i = D.cls.findIndex(p => p.id === pid); if (i < 0) return;
  const p = D.cls.splice(i, 1)[0]; p.team = F.team; F.rosters[F.team].push(p);
  D.picks.push({ team: F.team, name: p.name, pos: p.pos, n: D.pick + 1 }); news(`With pick #${D.pick + 1}, ${TM[F.team].a} select ${p.name} (${p.pos}).`); D.pick++;
  saveFranchise();
}
function finishDraft() { F.fa.push(...F.draft.cls.slice(0, 10).map(p => ({ ...p, team: null, ask: 0.9 }))); F.draft = null; F.phase = 'freeagency'; news('Free agency is open.'); saveFranchise(); }
export function signFA(pid) {
  const i = F.fa.findIndex(p => p.id === pid); if (i < 0) return { ok: false };
  const p = F.fa[i];
  if (payroll(F.team) + p.ask > CAP) return { ok: false, why: 'Not enough cap space.' };
  if (F.rosters[F.team].length >= 23) return { ok: false, why: 'Roster is full (23).' };
  p.sal = p.ask; p.yrs = 1 + Math.floor(R() * 3); p.team = F.team; F.rosters[F.team].push(p); F.fa.splice(i, 1);
  news(`${TM[F.team].a} sign ${p.name}: ${p.yrs} yrs, $${p.sal}M.`); saveFranchise(); return { ok: true };
}
export function releasePlayer(pid) {
  const r = F.rosters[F.team], i = r.findIndex(p => p.id === pid); if (i < 0) return;
  const p = r.splice(i, 1)[0]; F.fa.push({ ...p, team: null, ask: salaryFor(p) }); news(`${p.name} released.`); saveFranchise();
}
export function startNextSeason() {
  // AI teams fill holes from free agency
  TEAM_IDS.filter(id => id !== F.team).forEach(id => {
    const r = F.rosters[id];
    while (r.filter(p => p.pos === 'G').length < 2 && F.fa.some(p => p.pos === 'G')) { const g = F.fa.splice(F.fa.findIndex(p => p.pos === 'G'), 1)[0]; g.team = id; g.sal = g.ask; g.yrs = 2; r.push(g); }
    while (r.filter(p => p.pos !== 'G').length < 6 && F.fa.some(p => p.pos !== 'G')) { const s = F.fa.splice(F.fa.findIndex(p => p.pos !== 'G'), 1)[0]; s.team = id; s.sal = s.ask; s.yrs = 2; r.push(s); }
  });
  F.year++; F.phase = 'season'; F.day = 0; F.sched = buildSchedule(F.len); F.playoffs = null; F.champ = null; F.expiring = [];
  F.table = Object.fromEntries(TEAM_IDS.map(id => [id, { gp: 0, w: 0, l: 0, otl: 0, gf: 0, ga: 0, strk: '' }]));
  F.finances = { rev: 0, exp: 0 };
  news(`The ${F.year}–${String(F.year + 1).slice(2)} season begins.`);
  saveFranchise();
}

// Put franchise rosters on the two teams for a played game (restored by the caller afterwards).
export function applyRosters(ids) {
  const saved = {};
  ids.forEach(id => {
    saved[id] = TM[id].roster;
    // lineup order: user's line order is the roster order; goalies after skaters
    const r = F.rosters[id];
    TM[id].roster = [...r.filter(p => p.pos !== 'G'), ...r.filter(p => p.pos === 'G').sort((a, b) => b.ovr - a.ovr)];
  });
  return () => ids.forEach(id => (TM[id].roster = saved[id]));
}
export function leaders(stat, n = 10) {
  const all = []; TEAM_IDS.forEach(id => F.rosters[id].forEach(p => p.pos !== 'G' && all.push({ ...p, team: id })));
  const val = p => (stat === 'pts' ? p.st.g + p.st.a : p.st[stat]);
  return all.sort((a, b) => val(b) - val(a)).slice(0, n).map(p => ({ ...p, v: val(p) }));
}
export const seed = s => (R = rngFrom(s));

// Roster health check used before games / the new season.
export function rosterIssues(id = F.team) {
  const r = F.rosters[id], out = [];
  if (r.filter(p => p.pos === 'G').length < 1) out.push('You need at least one goalie.');
  if (r.filter(p => p.pos !== 'G').length < 5) out.push('You need at least five skaters.');
  if (payroll(id) > CAP) out.push(`Payroll $${payroll(id)}M is over the $${CAP}M cap.`);
  return out;
}
