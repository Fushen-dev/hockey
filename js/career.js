// Player Career + Player Development (Phase 5). Your created player (customPro) goes through the draft,
// plays or simulates a season, earns XP from objectives and performance, and spends skill points.
import { TM, TEAM_IDS, customPro } from './data.js';
import { persist } from './store.js';

const KEY = 'chel27.career.v1';
let C = null;
export const car = () => C;
export function loadCareer() { try { C = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { C = null; } return C; }
export function saveCareer() { try { localStorage.setItem(KEY, JSON.stringify(C)); } catch (e) {} }
export function deleteCareer() { C = null; try { localStorage.removeItem(KEY); } catch (e) {} }

const OBJ = [
  ['goal', 'Score a goal', r => r.g >= 1], ['point', 'Record a point', r => r.g + r.a >= 1], ['shots', 'Take 3+ shots', r => r.s >= 3],
  ['hits', 'Land 2+ hits', r => r.h >= 2], ['win', 'Win the game', r => r.win], ['multi', 'Two-point night', r => r.g + r.a >= 2]
];
export const SEASON_LEN = 20;
const blank = () => ({ gp: 0, g: 0, a: 0, s: 0, h: 0, w: 0 });
const pickObjectives = () => { const pool = [...OBJ]; const out = []; while (out.length < 2) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0][0]); return out; };
export const objectiveText = id => (OBJ.find(o => o[0] === id) || [, id])[1];

export function startCareer(mode, team) {
  let pick = null;
  if (mode === 'draft') {
    const ovr = Math.round((customPro.spd + customPro.sht + customPro.chk + customPro.hnd) / 4);
    pick = Math.max(1, Math.min(64, Math.round(40 - (ovr - 75) * 2.2 + (Math.random() * 10 - 5))));
    const weakest = [...TEAM_IDS].sort((a, b) => TM[a].ovr - TM[b].ovr);
    team = weakest[(pick - 1) % 32];
  }
  C = { team, pick, year: 2026, season: 1, xp: 0, sp: 3, spSpent: 0, game: 0, role: pick && pick <= 10 ? 'Second line' : 'Third line',
    st: blank(), seasons: [], log: [], obj: pickObjectives(), milestones: [], awards: [], schedule: makeSchedule(team) };
  // fresh pro: lock ratings to a rookie baseline, progression comes from skill points
  C.base = { spd: customPro.spd, sht: customPro.sht, chk: customPro.chk, hnd: customPro.hnd };
  saveCareer();
  return C;
}
function makeSchedule(team) {
  const opp = TEAM_IDS.filter(t => t !== team).sort(() => Math.random() - 0.5);
  return Array.from({ length: SEASON_LEN }, (_, i) => ({ opp: opp[i % opp.length], home: i % 2 === 0, done: false }));
}
export const nextCareerGame = () => (C && C.game < C.schedule.length ? C.schedule[C.game] : null);

// Simulated stat line from ratings (role nudges ice time).
export function simLine() {
  const ice = C.role === 'First line' ? 1.25 : C.role === 'Second line' ? 1.05 : 0.85;
  const pois = l => { let L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; };
  const g = pois(Math.max(0.05, (0.12 + (customPro.sht - 70) * 0.012 + (customPro.hnd - 70) * 0.004) * ice));
  const a = pois(Math.max(0.05, (0.15 + (customPro.hnd - 70) * 0.012) * ice));
  const s = g + pois(2.2 * ice + (customPro.sht - 80) * 0.05), h = pois(0.8 + (customPro.chk - 70) * 0.05);
  const win = Math.random() < 0.5 + (TM[C.team].ovr - 87) * 0.02 + g * 0.08;
  return { g, a, s, h, win, sim: true };
}
// Record a game (played or simmed). Returns a summary for the UI.
export function recordCareerGame(line) {
  const sch = C.schedule[C.game]; if (!sch) return null;
  sch.done = true; sch.line = line;
  const st = C.st; st.gp++; st.g += line.g; st.a += line.a; st.s += line.s; st.h += line.h; if (line.win) st.w++;
  const done = C.obj.filter(id => OBJ.find(o => o[0] === id)[2](line));
  const xp = 50 + line.g * 60 + line.a * 40 + line.h * 8 + (line.win ? 40 : 0) + done.length * 100;
  const before = Math.floor(C.xp / 300); C.xp += xp; const gained = Math.floor(C.xp / 300) - before; C.sp += gained;
  const tot = careerTotals();
  const ms = [];
  const hit = (id, txt, cond) => { if (cond && !C.milestones.includes(id)) { C.milestones.push(id); ms.push(txt); C.xp += 150; } };
  hit('g1', 'First pro goal', tot.g >= 1); hit('p1', 'First pro point', tot.g + tot.a >= 1); hit('hat', 'Hat trick!', line.g >= 3);
  hit('g10', '10 career goals', tot.g >= 10); hit('p25', '25 career points', tot.g + tot.a >= 25); hit('p50', '50 career points', tot.g + tot.a >= 50); hit('g50', '50 career goals', tot.g >= 50); hit('p100', '100 career points', tot.g + tot.a >= 100);
  // ice time: strong play moves you up the lineup
  const ppg = (st.g + st.a) / st.gp;
  if (st.gp >= 4) C.role = ppg >= 0.9 ? 'First line' : ppg >= 0.45 ? 'Second line' : 'Third line';
  C.log.unshift({ n: C.game + 1, opp: sch.opp, ...line, xp, obj: done });
  C.game++;
  C.obj = pickObjectives();
  let seasonEnd = null;
  if (C.game >= C.schedule.length) seasonEnd = endSeason();
  saveCareer();
  return { xp, gained, objectives: done, milestones: ms, seasonEnd };
}
export function careerTotals() {
  const t = { gp: 0, g: 0, a: 0, s: 0, h: 0, w: 0 };
  [...C.seasons.map(s => s.st), C.st].forEach(s => Object.keys(t).forEach(k => (t[k] += s[k] || 0)));
  return t;
}
function endSeason() {
  const st = C.st, ppg = (st.g + st.a) / Math.max(1, st.gp), gpg = st.g / Math.max(1, st.gp), aw = [];
  if (C.season === 1 && ppg >= 0.6) aw.push('Rookie of the Year');
  if (gpg >= 0.6) aw.push('Goal-Scoring Title');
  if (ppg >= 1.2) aw.push('League MVP');
  if (st.h >= 50) aw.push('Most Physical Player');
  if (!aw.length && ppg >= 0.8) aw.push('All-Star selection');
  aw.forEach(a => C.awards.push(`${C.year}: ${a}`));
  C.seasons.push({ year: C.year, team: C.team, st: { ...st }, role: C.role, awards: aw });
  C.sp += 2 + aw.length;
  return { awards: aw, st: { ...st } };
}
export function nextSeason(newTeam) {
  if (newTeam) C.team = newTeam;
  C.year++; C.season++; C.game = 0; C.st = blank(); C.schedule = makeSchedule(C.team); C.obj = pickObjectives();
  saveCareer();
}
// ---- Player Development: spend skill points ----
export const ATTRS = [['spd', 'Skating'], ['sht', 'Shooting'], ['chk', 'Checking'], ['hnd', 'Puck handling']];
export const costOf = k => (customPro[k] >= 90 ? 2 : 1);
export function upgrade(k) {
  if (!C) return { ok: false, why: 'Start a Player Career first.' };
  if (customPro[k] >= 99) return { ok: false, why: 'Already maxed.' };
  const c = costOf(k);
  if (C.sp < c) return { ok: false, why: `Needs ${c} skill point${c > 1 ? 's' : ''}.` };
  C.sp -= c; C.spSpent += c; customPro[k]++; persist(); saveCareer();
  return { ok: true };
}
