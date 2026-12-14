// CHEL 27 — league data.
// Real teams and players live in rosters.js (edit that file to update rosters).
// Crests are original procedural designs in each team's colours — no official logos are used.
// The exported names (TM, state, customPro, getLineup, BOOKS, STICK_MODELS) are the contract
// the gameplay engine (gameplay.js / engine3d.js) depends on — keep their shapes stable.
import { ROSTERS } from './rosters.js';

export const GAME_TITLE = 'CHEL';
export const GAME_YEAR = '27';
export const LEAGUE = { abbr: 'NHL', name: 'National Hockey League', season: '2026–27', cup: 'Chel Cup' };

const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
// Team rows in the legacy shape the rest of the app uses:
// [abbr, city, nickname, primary, secondary, alt-primary, alt-secondary, OVR, OFF, DEF, GOL, logoShape, emblem, homeArena]
export const LEAGUE_TEAMS = ROSTERS.map(([[a, city, name, c, d, shape, emblem, arena], pl]) => {
  const fw = pl.filter(p => ['C', 'LW', 'RW'].includes(p[2])).map(p => p[3]);
  const dm = pl.filter(p => ['LD', 'RD'].includes(p[2])).map(p => p[3]);
  const g = pl.filter(p => p[2] === 'G').map(p => p[3]);
  const off = Math.round(avg(fw)), def = Math.round(avg(dm)), gol = g[0] || 80;
  return [a, city, name, c, d, a==='DAL'?'#080d10':d, a==='DAL'?'#71ff28':c, Math.round(off * 0.45 + def * 0.3 + gol * 0.25), off, def, gol, shape, emblem, arena];
});
export const NHL_TEAMS = LEAGUE_TEAMS;

// Original arenas. In Phase 1 an arena sets board branding, trim and lighting tint in the 3D rink.
export const ARENAS = {
  harbor:  { id: 'harbor',  name: 'Harbourfront Centre',   city: 'Coastal',     cap: 18240, sky: '#081626', kick: '#2fa7d9', light: 0xd8f0ff, tag: 'Steel trusses · water-side glass' },
  citadel: { id: 'citadel', name: 'The Citadel',           city: 'Old Town',    cap: 19110, sky: '#0d0f1c', kick: '#e3b448', light: 0xfff0d6, tag: 'Stone façade · steep upper bowl' },
  foundry: { id: 'foundry', name: 'Foundry Fieldhouse',    city: 'Rust Belt',   cap: 17400, sky: '#140c08', kick: '#ff6a1a', light: 0xffe2c4, tag: 'Brick barn · loudest building in the league' },
  garden:  { id: 'garden',  name: 'Evergreen Garden',      city: 'Heartland',   cap: 17880, sky: '#08140e', kick: '#3fbf6f', light: 0xe8ffe9, tag: 'Timber roof · family-friendly lower bowl' },
  dome:    { id: 'dome',    name: 'Meridian Dome',         city: 'Sun Belt',    cap: 20500, sky: '#0a0a18', kick: '#9b6bff', light: 0xe9e4ff, tag: 'LED halo ring · 360° video board' }
};

export const ARENA_STYLES = ['harbor', 'citadel', 'foundry', 'garden', 'dome'];

// Original equipment brands (fictional).
export const STICK_MODELS = {
  aurora_x1:  { label: 'Aurora X1 Pro',        shaft: '#d92638', blade: '#1e2229' },
  vanta_c9:   { label: 'Vanta C9 Stealth',     shaft: '#1c2026', blade: '#2c333d' },
  strata_v:   { label: 'Strata Volt',          shaft: '#1e2229', blade: '#84cc16' },
  kestrel_7:  { label: 'Kestrel 7 Lite',       shaft: '#e11d48', blade: '#f8fafc' },
  helix_gold: { label: 'Helix Apex Gold',      shaft: '#eab308', blade: '#18181b' },
  tundra_ice: { label: 'Tundra Glacier',       shaft: '#0284c7', blade: '#0f172a' }
};

// ---------- rosters: real names + derived detail ratings ----------
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

export function expandPlayer([name, num, pos, ovr, ageIn], i = 0) {
  const r = rng(hashStr(name));
  const v = d => Math.max(55, Math.min(99, Math.round(ovr + d + (r() * 6 - 3))));
  const isG = pos === 'G', isD = pos.includes('D'), isW = pos.includes('W');
  const h = 70 + Math.floor(r() * 7);
  return {
    name, num, pos, ovr,
    spd: v(isG ? -4 : isW ? 2 : isD ? -2 : 0), sht: v(isG ? -20 : isD ? -3 : 1), chk: v(isD ? 3 : -2), pas: v(pos === 'C' ? 2 : -1),
    dek: v(isW ? 1 : isD ? -4 : 0), agi: v(1), aw: v(isG ? -2 : 0),
    age: ageIn || Math.round(22 + (r() + r() + r()) / 3 * 10 + (ovr > 92 ? 2 : 0)), // optional exact age = 5th roster field ht: `${Math.floor(h / 12)}'${h % 12}"`, wt: 180 + Math.floor(r() * 40), shoots: r() < 0.6 ? 'L' : 'R',
    line: i < 5 ? 1 : 2
  };
}
const RAW = Object.fromEntries(ROSTERS.map(([t, pl]) => [t[0], pl]));
function buildTeamRoster(t) { return RAW[t[0]].map(expandPlayer); }

export const BOOKS = {
  'Run & Gun': { shot: 1.3, press: 1.05 },
  'Defensive Trap': { shot: 0.85, press: 0.95 },
  'Aggressive Forecheck': { shot: 1.05, press: 1.12 },
  'Cycle & Grind': { shot: 1.0, press: 1.0 }
};
function bookFor(off, def) {
  return off - def >= 3 ? 'Run & Gun' : def - off >= 2 ? 'Defensive Trap' : off >= 90 ? 'Aggressive Forecheck' : 'Cycle & Grind';
}

function makeTeam(t) {
  const [a, city, name, c, d, ac, ad, ovr, off, def, gol, shape, emblem, arena] = t;
  return {
    id: a, a, city, name, full: `${city} ${name}`, c, d, ovr, off, def, gol,
    base: { a, city, name, c, d, ac, ad },
    alt: { c: ac, d: ad },
    logo: { shape, emblem },
    arena,
    roster: buildTeamRoster(t),
    book: bookFor(off, def)
  };
}

export const TM = Object.fromEntries(LEAGUE_TEAMS.map(t => [t[0], makeTeam(t)]));
export const TEAM_IDS = LEAGUE_TEAMS.map(t => t[0]);

// Apply user team edits (from Team Customization) on top of the base data. t.id (the TM key) never changes.
export function applyTeamEdit(id, edit) {
  const t = TM[id];
  if (!t) return;
  const b = t.base;
  t.city = edit?.city || b.city;
  t.name = edit?.name || b.name;
  t.full = `${t.city} ${t.name}`;
  t.a = (edit?.short || b.a).toUpperCase().slice(0, 3); // display abbreviation (gameplay HUD uses .a)
  t.c = edit?.c || b.c;
  t.d = edit?.d || b.d;
  t.alt = { c: edit?.ac || b.ac, d: edit?.ad || b.ad };
  t.logo = { shape: edit?.shape || t.logo.shape, emblem: edit?.emblem || t.logo.emblem };
  t.home = { c: t.c, d: t.d };
}
TEAM_IDS.forEach(id => applyTeamEdit(id, null));

export const customPro = {
  name: 'Alex Mercer', num: 19, pos: 'C', hand: 'L', height: 1.02, build: 'athletic', weight: 195,
  skin: '#c99474', hair: 'short', hairColor: '#3b2a1e', beard: 'none',
  stick: 'aurora_x1', tape: '#f8fafc', visor: '#9edcf4', gear: 'team', jersey: '', helm: '', pants: '', skates: '#121822',
  spd: 88, sht: 86, chk: 82, hnd: 87
};

export const state = {
  home: 'TOR', away: 'MTL', mode: '5v5', diff: 'pro', periodLen: 120, cam: 'broadcast', rules: 'sim',
  penalties: true, icing: true, offside: true, fighting: true, injuries: false,
  homeUni: 'home', awayUni: 'away', arena: 'citadel', homeG: 0, awayG: 0,
  muted: false, commOn: true, commVol: .88, analysisOn: true, touchForce: false, bracket: null, bracketActive: false,
  puck: 'normal', ind: 1, reduceFlash: false, gameSpeed: 1, uiScale: 1, camShake: true,
  quality: 'high', musicVol: 0.6, sfxVol: 0.8, uiVol: 0.7, crowdVol: 0.7
};

// Picks C / LW / RW / LD / RD in order; works for generated and edited rosters.
export function getLineup(team) {
  const r = team.roster, used = new Set();
  const pick = codes => { const p = r.find(x => !used.has(x) && codes.includes(x.pos)); if (p) used.add(p); return p; };
  const out = [pick(['C']), pick(['LW', 'L']), pick(['RW', 'R']), pick(['LD', 'D']), pick(['RD', 'D'])];
  return out.map((p, i) => p || r.find(x => !used.has(x) && x.pos !== 'G') || r[i]);
}
export const goalies = team => team.roster.filter(p => p.pos === 'G');
