// Local persistence (localStorage). Profile, settings, career stats, custom player, team edits, key bindings.
import { state, customPro, TM, TEAM_IDS, applyTeamEdit, ARENAS } from './data.js';

const KEY = 'chel27.save.v1';

export const DEFAULT_BINDINGS = {
  up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD',
  shoot: 'Space', pass: 'KeyF', saucer: 'KeyR', deke: 'KeyQ', deke2: 'KeyE',
  hustle: 'ShiftLeft', back: 'KeyC', backhand: 'KeyB', lift: 'AltLeft', fight: 'KeyG', switch: 'Tab', pause: 'KeyP'
};

export const save = {
  profile: { tag: 'ROOKIE_27', fav: 'TOR', created: Date.now() },
  stats: { gp: 0, w: 0, l: 0, otl: 0, gf: 0, ga: 0, sog: 0, sa: 0, hits: 0, pim: 0, shootoutW: 0, shootoutL: 0, cups: 0, byTeam: {}, log: [] },
  records: { bigWin: null, mostGoals: null, mostShots: null, mostHits: null, streak: 0, bestStreak: 0 },
  settings: {},
  custom: null,
  arena: null,
  teamEdits: {},
  bindings: { ...DEFAULT_BINDINGS }
};

const SETTING_KEYS = ['diff', 'periodLen', 'cam', 'rules', 'penalties', 'icing', 'offside', 'fighting', 'injuries', 'puck', 'ind', 'reduceFlash', 'gameSpeed', 'uiScale', 'camShake', 'quality', 'musicVol', 'sfxVol', 'uiVol', 'crowdVol', 'commOn', 'commVol', 'analysisOn', 'muted', 'home', 'away', 'arena', 'touchForce'];

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) {
      Object.assign(save.profile, d.profile || {});
      Object.assign(save.stats, d.stats || {});
      Object.assign(save.records, d.records || {});
      save.settings = d.settings || {};
      save.custom = d.custom || null;
      save.arena = d.arena || null;
      save.teamEdits = d.teamEdits || {};
      save.bindings = { ...DEFAULT_BINDINGS, ...(d.bindings || {}) };
    }
  } catch (e) { /* corrupted or blocked storage — start fresh */ }
  SETTING_KEYS.forEach(k => { if (save.settings[k] !== undefined) state[k] = save.settings[k]; });
  if (!TM[state.home]) state.home = 'TOR';
  if (!TM[state.away] || state.away === state.home) state.away = TEAM_IDS.find(t => t !== state.home);
  if (save.custom) Object.assign(customPro, save.custom);
  if (save.arena) ARENAS.custom = { ...save.arena, id: 'custom' };
  TEAM_IDS.forEach(id => applyTeamEdit(id, save.teamEdits[id] || null));
}

export function persist() {
  SETTING_KEYS.forEach(k => (save.settings[k] = state[k]));
  save.custom = { ...customPro };
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* storage full / private mode */ }
}

export function resetSave() {
  try { localStorage.removeItem(KEY); indexedDB.deleteDatabase('chel27-arena-dj'); } catch (e) {}
  location.reload();
}

// ---------- progression (derived from real games played) ----------
export function xpTotal() {
  const s = save.stats;
  return s.gp * 120 + s.w * 180 + s.gf * 25 + s.hits * 4 + s.shootoutW * 90 + s.cups * 1500;
}
export function level() {
  const xp = xpTotal();
  let lv = 1, need = 400, acc = 0;
  while (xp >= acc + need) { acc += need; lv++; need = Math.round(need * 1.18); }
  return { lv, into: xp - acc, need, xp };
}

/** Record a finished game. r = { mode, home, away, gf, ga, sog, sa, hits, pim, ot } — "gf" is the user's (home) side. */
export function recordGame(r) {
  const s = save.stats, rec = save.records;
  const won = r.gf > r.ga;
  if (r.mode === 'shootout') { won ? s.shootoutW++ : s.shootoutL++; }
  else {
    s.gp++;
    if (won) s.w++; else if (r.ot) s.otl++; else s.l++;
    s.gf += r.gf; s.ga += r.ga; s.sog += r.sog; s.sa += r.sa; s.hits += r.hits; s.pim += r.pim;
    const bt = (s.byTeam[r.home] = s.byTeam[r.home] || { gp: 0, w: 0, gf: 0, ga: 0 });
    bt.gp++; if (won) bt.w++; bt.gf += r.gf; bt.ga += r.ga;
    const stamp = { ...r, date: Date.now() };
    const better = (cur, val) => !cur || val > cur.val;
    if (won && better(rec.bigWin, r.gf - r.ga)) rec.bigWin = { val: r.gf - r.ga, ...stamp };
    if (better(rec.mostGoals, r.gf)) rec.mostGoals = { val: r.gf, ...stamp };
    if (better(rec.mostShots, r.sog)) rec.mostShots = { val: r.sog, ...stamp };
    if (better(rec.mostHits, r.hits)) rec.mostHits = { val: r.hits, ...stamp };
    rec.streak = won ? rec.streak + 1 : 0;
    rec.bestStreak = Math.max(rec.bestStreak, rec.streak);
  }
  s.log.unshift({ ...r, won, date: Date.now() });
  s.log = s.log.slice(0, 40);
  persist();
}
