// BLUELINE 27 — original league data.
// Every team, player, arena and equipment brand here is fictional and original to this project.
// The exported names (TM, state, customPro, getLineup, BOOKS, STICK_MODELS) are the contract
// the gameplay engine (gameplay.js / engine3d.js) depends on — keep their shapes stable.

export const GAME_TITLE = 'BLUELINE';
export const GAME_YEAR = '27';
export const LEAGUE = { abbr: 'CIL', name: 'Continental Ice League', season: '2027–28' };

// [abbr, city, nickname, primary, secondary, alt-primary, alt-secondary, OVR, OFF, DEF, GOL, logoShape, emblem, homeArena]
export const LEAGUE_TEAMS = [
  ['HFX', 'Halifax', 'Northwinds', '#0d2a4a', '#7fd3ff', '#7fd3ff', '#0d2a4a', 88, 87, 89, 88, 'shield', 'wave', 'harbor'],
  ['QBS', 'Québec', 'Sentinels', '#1f4fb8', '#c9d3e0', '#c9d3e0', '#1f4fb8', 90, 89, 91, 90, 'shield', 'tower', 'citadel'],
  ['HAM', 'Hamilton', 'Forge', '#ff6a1a', '#1b1f24', '#1b1f24', '#ff6a1a', 87, 90, 84, 86, 'hex', 'hammer', 'foundry'],
  ['HFD', 'Hartford', 'Ironclads', '#0f6b4a', '#b8c2cc', '#b8c2cc', '#0f6b4a', 84, 82, 86, 85, 'roundel', 'anchor', 'garden'],
  ['PDX', 'Portland', 'Timberjacks', '#1f5d2a', '#e0b64a', '#e0b64a', '#1f5d2a', 85, 86, 84, 84, 'shield', 'peak', 'garden'],
  ['MKE', 'Milwaukee', 'Thunder', '#4b2a8a', '#f2c324', '#f2c324', '#4b2a8a', 86, 88, 84, 85, 'diamond', 'bolt', 'foundry'],
  ['KCS', 'Kansas City', 'Stampede', '#c8202f', '#f1e6cf', '#f1e6cf', '#c8202f', 83, 85, 81, 82, 'banner', 'horns', 'garden'],
  ['HOU', 'Houston', 'Orbit', '#101d3a', '#ff8a1f', '#ff8a1f', '#101d3a', 89, 92, 86, 87, 'roundel', 'orbit', 'dome'],
  ['SAS', 'Saskatoon', 'Blizzard', '#e9f4ff', '#1c3f8c', '#1c3f8c', '#8fd0ff', 82, 80, 84, 83, 'hex', 'flake', 'harbor'],
  ['ATL', 'Atlanta', 'Firebirds', '#b3122e', '#14161a', '#14161a', '#ff5a36', 88, 91, 85, 86, 'diamond', 'flame', 'dome'],
  ['BAL', 'Baltimore', 'Mariners', '#0d7c86', '#0b2340', '#0b2340', '#0d7c86', 85, 84, 87, 86, 'roundel', 'anchor', 'harbor'],
  ['ANC', 'Anchorage', 'Glaciers', '#66c7e8', '#0b2d4f', '#0b2d4f', '#66c7e8', 87, 85, 89, 91, 'shield', 'peak', 'citadel'],
  ['AUS', 'Austin', 'Outlaws', '#17181c', '#cc5500', '#cc5500', '#17181c', 84, 87, 81, 83, 'banner', 'star', 'dome'],
  ['CLE', 'Cleveland', 'Steel', '#3a4552', '#d6262f', '#d6262f', '#3a4552', 83, 81, 85, 84, 'hex', 'chevron', 'foundry'],
  ['VIC', 'Victoria', 'Monarchs', '#6e1630', '#e3b448', '#e3b448', '#6e1630', 91, 92, 90, 89, 'shield', 'crown', 'citadel'],
  ['SDR', 'San Diego', 'Riptide', '#00a3ad', '#0a1a2e', '#0a1a2e', '#00a3ad', 86, 89, 83, 85, 'diamond', 'wave', 'dome']
];
export const NHL_TEAMS = LEAGUE_TEAMS; // legacy alias (older modules imported this name)

// Original arenas. In Phase 1 an arena sets board branding, trim and lighting tint in the 3D rink.
export const ARENAS = {
  harbor:  { id: 'harbor',  name: 'Harbourfront Centre',   city: 'Coastal',     cap: 18240, sky: '#081626', kick: '#2fa7d9', light: 0xd8f0ff, tag: 'Steel trusses · water-side glass' },
  citadel: { id: 'citadel', name: 'The Citadel',           city: 'Old Town',    cap: 19110, sky: '#0d0f1c', kick: '#e3b448', light: 0xfff0d6, tag: 'Stone façade · steep upper bowl' },
  foundry: { id: 'foundry', name: 'Foundry Fieldhouse',    city: 'Rust Belt',   cap: 17400, sky: '#140c08', kick: '#ff6a1a', light: 0xffe2c4, tag: 'Brick barn · loudest building in the league' },
  garden:  { id: 'garden',  name: 'Evergreen Garden',      city: 'Heartland',   cap: 17880, sky: '#08140e', kick: '#3fbf6f', light: 0xe8ffe9, tag: 'Timber roof · family-friendly lower bowl' },
  dome:    { id: 'dome',    name: 'Meridian Dome',         city: 'Sun Belt',    cap: 20500, sky: '#0a0a18', kick: '#9b6bff', light: 0xe9e4ff, tag: 'LED halo ring · 360° video board' }
};

// Original equipment brands (fictional).
export const STICK_MODELS = {
  aurora_x1:  { label: 'Aurora X1 Pro',        shaft: '#d92638', blade: '#1e2229' },
  vanta_c9:   { label: 'Vanta C9 Stealth',     shaft: '#1c2026', blade: '#2c333d' },
  strata_v:   { label: 'Strata Volt',          shaft: '#1e2229', blade: '#84cc16' },
  kestrel_7:  { label: 'Kestrel 7 Lite',       shaft: '#e11d48', blade: '#f8fafc' },
  helix_gold: { label: 'Helix Apex Gold',      shaft: '#eab308', blade: '#18181b' },
  tundra_ice: { label: 'Tundra Glacier',       shaft: '#0284c7', blade: '#0f172a' }
};

// ---------- deterministic fictional rosters ----------
const FIRST = ['Mason', 'Lukas', 'Elias', 'Noah', 'Viktor', 'Jonas', 'Cole', 'Henrik', 'Mateo', 'Owen', 'Kasper', 'Leo', 'Rasmus', 'Jace', 'Anton', 'Felix', 'Brody', 'Theo', 'Nils', 'Dmitri', 'Ryder', 'Emil', 'Callum', 'Oskar', 'Tyler', 'Aleksi', 'Samu', 'Jakub', 'Liam', 'Gavin', 'Marek', 'Tobias', 'Ethan', 'Nico', 'Cameron', 'Ilya', 'Hugo', 'Reid', 'Wes', 'Patrik', 'Declan', 'Arvid', 'Logan', 'Mikael', 'Beckett', 'Joel', 'Sami', 'Quinn'];
const LAST = ['Ashby', 'Beaumont', 'Carver', 'Dahlgren', 'Ellery', 'Forsman', 'Garnier', 'Holmquist', 'Ivers', 'Jansky', 'Kettering', 'Lavoie', 'Mercer', 'Nordahl', 'Orlov', 'Pellerin', 'Quade', 'Rhodes', 'Sandvik', 'Thibault', 'Ulrich', 'Vasko', 'Whitcombe', 'Yerkes', 'Zeller', 'Brandt', 'Corrigan', 'Delacroix', 'Engstrom', 'Falk', 'Grady', 'Hollis', 'Kinnear', 'Lindell', 'Marchetti', 'Novak', 'Oberg', 'Prentice', 'Sorensen', 'Voss', 'Wexler', 'Aldane', 'Bishop', 'Crane', 'Dorsey', 'Halloran', 'Lusk', 'Maddox', 'Renner', 'Stavros'];

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const usedNames = new Set();
function buildTeamRoster(t) {
  const [abbr, , , , , , , ovr, off, def, gol] = t;
  const r = rng(hashStr(abbr));
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const nums = new Set();
  const num = pref => { let n = pref; while (nums.has(n) || n < 1 || n > 98) n = 2 + Math.floor(r() * 96); nums.add(n); return n; };
  const name = () => { let n; do n = `${pick(FIRST)} ${pick(LAST)}`; while (usedNames.has(n)); usedNames.add(n); return n; };
  // Slots: line 1 (C LW RW LD RD), line 2, depth, two goalies
  const slots = [
    ['C', off + 4], ['LW', off + 2], ['RW', off + 3], ['LD', def + 3], ['RD', def + 2],
    ['C', off - 3], ['LW', off - 4], ['RW', off - 3], ['LD', def - 3], ['RD', def - 4],
    ['C', off - 8], ['LW', off - 9], ['RW', off - 8], ['LD', def - 8],
    ['G', gol + 2], ['G', gol - 6]
  ];
  return slots.map(([pos, base], i) => {
    const o = Math.max(70, Math.min(98, Math.round(base + (r() * 4 - 2))));
    const v = d => Math.max(60, Math.min(99, Math.round(o + d + (r() * 6 - 3))));
    const isG = pos === 'G', isD = pos.includes('D'), isW = pos.includes('W');
    const h = 70 + Math.floor(r() * 8); // inches
    return {
      name: name(), num: num(isG ? [1, 30, 31, 35, 40][Math.floor(r() * 5)] : 2 + Math.floor(r() * 96)), pos, ovr: o,
      spd: v(isG ? -4 : isW ? 2 : 0), sht: v(isG ? -20 : isD ? -2 : 1), chk: v(isD ? 3 : -2), pas: v(pos === 'C' ? 2 : -1),
      dek: v(isW ? 1 : -2), agi: v(1), aw: v(isG ? -2 : 0),
      age: 20 + Math.floor(r() * 15), ht: `${Math.floor(h / 12)}'${h % 12}"`, wt: 175 + Math.floor(r() * 50), shoots: r() < 0.6 ? 'L' : 'R',
      line: i < 5 ? 1 : i < 10 ? 2 : isG ? (i === 14 ? 1 : 2) : 3
    };
  });
}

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
  home: 'VIC', away: 'HAM', mode: '5v5', diff: 'pro', periodLen: 120, cam: 'broadcast', rules: 'sim',
  penalties: true, icing: true, offside: true, fighting: true,
  homeUni: 'home', awayUni: 'away', arena: 'citadel', homeG: 0, awayG: 0,
  muted: false, commOn: true, touchForce: false, bracket: null, bracketActive: false,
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
