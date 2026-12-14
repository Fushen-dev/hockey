// Shared app layer: mode catalogue, generated artwork, team helpers, and the match-start flow.
import { TM, TEAM_IDS, state, customPro, ARENAS, LEAGUE } from './data.js';
import { crestSVG } from './logos.js';
import * as stage from './stage.js';

export const crest = (id, opts) => crestSVG(typeof id === 'string' ? TM[id] : id, opts);
export const team = id => TM[id];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- modes ----------
// status: 'live' = fully playable today; 'road' = interface + roadmap, implementation scheduled in phase N.
export const MODES = {
  quick:      { id: 'quick',      title: 'Quick Play',       kicker: 'Play',   status: 'live', blurb: 'Pick any two clubs, set the rules, and drop the puck in full 5-on-5 broadcast hockey.', facts: [['Players', '1 vs CPU'], ['Length', '3 × 1–3 min'], ['Rules', 'Configurable']] },
  tournament: { id: 'tournament', title: 'Tournament',       kicker: 'Play',   status: 'live', blurb: 'A 16-team knockout for the Chel Cup. Win four rounds — everything else is simulated around you.', facts: [['Teams', '16'], ['Rounds', '4'], ['Format', 'Single game']] },
  shootout:   { id: 'shootout',   title: 'Shootout',         kicker: 'Play',   status: 'live', blurb: 'Five rounds, one shooter, one goalie. Skate in, read the butterfly, and pick your spot.', facts: [['Rounds', '5'], ['Clock', '15 s / attempt'], ['Players', '1 vs G']] },
  practice:   { id: 'practice',   title: 'Practice',         kicker: 'Play',   status: 'live', blurb: 'Free skate with no clock and no whistles. Learn the controls, work on one-timers and dekes.', facts: [['Clock', 'Off'], ['Whistles', 'Off'], ['Players', 'Full rink']] },
  online:     { id: 'online',     title: 'Online Play',      kicker: 'Play',   status: 'live', blurb: 'Quick match, private rooms with a code, and a leaderboard. Runs through the small server in server/ that you host for free.', facts: [['Players', '1 vs 1'], ['Rooms', 'Code / queue'], ['Server', 'server/README']] },
  franchise:  { id: 'franchise',  title: 'Franchise',        kicker: 'Career', status: 'live', blurb: 'Run a club for as long as you like: schedule, standings, playoffs, trades under the cap, contracts, the draft, free agency and finances.', facts: [['Teams', '32'], ['Seasons', 'Unlimited'], ['Season', '20 / 41 / 82']] },
  career:     { id: 'career',     title: 'Player Career',    kicker: 'Career', status: 'live', blurb: 'Take your created player from draft day to the rafters — per-game objectives, XP, awards, milestones and a climb up the depth chart.', facts: [['Start', 'Draft'], ['Uses', 'Your player'], ['Season', '20 games']] },
  development:{ id: 'development',title: 'Player Development', kicker: 'Career', status: 'live', blurb: 'Spend the skill points your career earns on skating, shooting, checking and puck handling.', facts: [['Uses', 'Your player'], ['Currency', 'Skill points']] }
};
export const MODE_ORDER = ['quick', 'franchise', 'career', 'tournament', 'shootout', 'practice', 'online'];

// Main-menu tabs → tiles. 'to' is the screen; 'p' its params.
export const TABS = [
  { id: 'play', label: 'Play', tiles: [
    { id: 'quick', t: 'Quick Play', k: 'Play now', d: MODES.quick.blurb, to: 'teams', p: { mode: 'quick' }, big: true, art: 'quick' },
    { id: 'tournament', t: 'Tournament', k: 'Chel Cup', d: MODES.tournament.blurb, to: 'tournament', art: 'tournament' },
    { id: 'shootout', t: 'Shootout', k: 'Breakaways', d: MODES.shootout.blurb, to: 'teams', p: { mode: 'shootout' }, art: 'shootout' },
    { id: 'practice', t: 'Practice', k: 'Free skate', d: MODES.practice.blurb, to: 'teams', p: { mode: 'practice' }, art: 'practice' },
    { id: 'online', t: 'Online Play', k: 'Head to head', d: MODES.online.blurb, to: 'online', art: 'online' }
  ] },
  { id: 'career', label: 'Career', tiles: [
    { id: 'career', t: 'Player Career', k: 'Be the star', d: MODES.career.blurb, to: 'career', big: true, art: 'career' },
    { id: 'franchise', t: 'Franchise', k: 'Run the club', d: MODES.franchise.blurb, to: 'franchise', art: 'franchise' },
    { id: 'development', t: 'Player Development', k: 'Progression', d: MODES.development.blurb, to: 'development', art: 'development' }
  ] },
  { id: 'customize', label: 'Customize', tiles: [
    { id: 'cap', t: 'Create Player', k: 'Your skater', d: 'Build your player: body, look, gear and ratings, previewed live in 3D. Your player centres the home team’s top line in every mode.', to: 'custom', big: true, art: 'cap' },
    { id: 'teamedit', t: 'Team Customization', k: 'Identity', d: 'Rename any club, re-colour it and redesign its crest. Changes carry into every game.', to: 'teamedit', p: { tab: 0 }, art: 'teamedit' },
    { id: 'jersey', t: 'Jersey Creator', k: 'Home · Away · Alt', d: 'Set home, away and alternate colours and preview every uniform on the ice.', to: 'teamedit', p: { tab: 1 }, art: 'jersey' },
    { id: 'equipment', t: 'Equipment', k: 'Sticks & gear', d: 'Helmet, visor, gloves, skates, stick and tape for your player.', to: 'custom', p: { cat: 3 }, art: 'equipment' },
    { id: 'arena', t: 'Arena Creator', k: 'Your barn', d: 'Build your own arena: architecture style, seats, boards trim, lighting and name. Pick it in Team Select.', to: 'arenaedit', art: 'arena' }
  ] },
  { id: 'extras', label: 'Extras', tiles: [
    { id: 'merch', t: 'Merch Store', k: 'Stickers · 3D prints · Coasters', d: 'Official Chel 27 merch, made to order: die-cut stickers, 3D-printed crests and laser-engraved wooden coasters.', to: 'shop', big: true, art: 'merch' },
    { id: 'stats', t: 'Statistics', k: 'Your numbers', d: 'Every game you finish is recorded: record, goals, shots, hits and a game log.', to: 'stats', art: 'stats' },
    { id: 'records', t: 'Records', k: 'Best performances', d: 'Biggest win, most goals, most shots, longest streak.', to: 'records', art: 'records' },
    { id: 'highlights', t: 'Highlights', k: 'Replays', d: 'Goals, glove saves and big hits are saved automatically. Rewatch them from any camera in slow motion.', to: 'highlights', art: 'highlights' },
    { id: 'settings', t: 'Settings', k: 'Options', d: 'Gameplay, video, audio, controls and accessibility.', to: 'settings', art: 'settings' }
  ] }
];

// ---------- artwork ----------
export const ART = {};
const P = (team, extra = {}) => ({ team: TM[team], info: { name: TM[team].roster[0].name, num: TM[team].roster[0].num }, ...extra });
export function artJobs() {
  const h = state.home, a = state.away;
  const me = { team: TM[h], info: { name: customPro.name, num: customPro.num }, custom: customPro };
  return [
    ['quick', 'teams', [P(h, { x: -0.75, ry: 0.5, pose: 'ready' }), P(a, { x: 0.75, ry: -0.5, pose: 'ready', away: true })], [], { a: TM[h].c, b: TM[a].c }],
    ['tournament', 'trophy', [P('VGK', { x: -1.4, z: -1.2, ry: 0.4, pose: 'celebrate' })], [{ kind: 'trophy', x: 0.6, scale: 1 }], { a: '#ffc82e', b: '#58c8ff' }],
    ['shootout', 'modes', [P(h, { x: 1.2, z: 1.4, ry: -2.6, pose: 'shoot' }), P(a, { x: 0, z: -2.4, ry: 0, goalie: true, away: true })], [{ kind: 'net', x: 0, z: -3.1 }], { a: '#ff3a5c', b: '#58c8ff' }],
    ['practice', 'custom', [{ ...me, x: -0.9, ry: -0.5, pose: 'ready' }], [{ kind: 'pucks', x: -0.3, z: 0.8 }], { a: '#58c8ff', b: '#3ee08f' }],
    ['online', 'teams', [P('EDM', { x: -0.75, ry: 0.6, pose: 'ready' }), P('CAR', { x: 0.75, ry: -0.6, pose: 'ready', away: true })], [], { a: '#9b6bff', b: '#00e5ff' }],
    ['franchise', 'plain', [P(h, { x: -1.6, z: -1, ry: 0.3, pose: 'stand' }), P(h, { x: 0, z: -0.4, ry: 0, pose: 'stand' }), P(h, { x: 1.6, z: -1, ry: -0.3, pose: 'stand', goalie: true })], [], { a: TM[h].c, b: TM[h].d }],
    ['career', 'custom', [{ ...me, x: -1, ry: -0.2, pose: 'celebrate' }], [], { a: '#ffc82e', b: '#ff3a5c' }],
    ['development', 'customGear', [{ ...me, x: -1.0, ry: -0.9, pose: 'shoot' }], [{ kind: 'pucks', x: -0.6, z: 0.7 }], { a: '#3ee08f', b: '#58c8ff' }],
    ['cap', 'custom', [{ ...me, x: -1, ry: -0.35, pose: 'ready' }], [], { a: '#58c8ff', b: '#ff3a5c' }],
    ['teamedit', 'teams', [P('PHI', { x: -0.75, ry: 0.4, pose: 'stand' }), P('SJS', { x: 0.75, ry: -0.4, pose: 'stand' })], [], { a: '#ff6a1a', b: '#00a3ad' }],
    ['jersey', 'teams', [P('NSH', { x: -0.8, ry: 0.5, pose: 'stand' }), P('NSH', { x: 0.8, ry: -0.5, pose: 'stand', away: true })], [], { a: '#4b2a8a', b: '#f2c324' }],
    ['equipment', 'customHead', [{ ...me, x: -1.0, ry: -0.5, pose: 'stand' }], [], { a: '#58c8ff', b: '#ffffff' }],
    ['arena', 'wide', [], [], { a: '#9b6bff', b: '#ff3a5c' }],
    ['stats', 'modes', [P(h, { x: 0.9, ry: -0.4, pose: 'celebrate' })], [], { a: '#58c8ff', b: '#ffc82e' }],
    ['records', 'trophy', [], [{ kind: 'trophy', x: 0.8 }], { a: '#ffc82e', b: '#ffffff' }],
    ['highlights', 'modes', [P(a, { x: 1.6, z: -0.6, ry: -0.8, pose: 'celebrate', away: true }), P(h, { x: -0.2, z: -2.5, ry: 0, goalie: true })], [{ kind: 'net', x: -0.2, z: -3.2 }], { a: '#ff3a5c', b: '#ffc82e' }],
    ['settings', 'customGear', [P('DET', { x: -1.0, ry: -1.1, pose: 'ready' })], [{ kind: 'pucks', x: -0.5, z: 0.7 }], { a: '#d6262f', b: '#58c8ff' }],
    ['merch', 'wide', [], [], { a: '#ffc82e', b: '#58c8ff' }],
    ['credits', 'plain', [P('SEA', { x: -0.8, ry: 0.3, pose: 'stand' }), P('VAN', { x: 0.8, ry: -0.3, pose: 'stand' })], [], { a: '#58c8ff', b: '#7fd3ff' }]
  ];
}
export function buildArt(onProgress) {
  const jobs = artJobs();
  return new Promise(res => {
    let i = 0;
    const step = () => {
      if (i >= jobs.length) { res(); return; }
      const [id, shot, lineup, props, mood] = jobs[i];
      try { ART[id] = stage.captureArt(960, 600, shot, lineup, props, mood); } catch (e) { ART[id] = null; }
      i++; onProgress && onProgress(i / jobs.length, id);
      setTimeout(step, 16);
    };
    step();
  });
}
// Stage the same composition used for a mode's artwork behind its screen.
export function stageFor(id, shotOverride) {
  const job = artJobs().find(j => j[0] === id);
  if (!job) return;
  const [, shot, lineup, props, mood] = job;
  stage.setLineup(lineup, props);
  stage.setMood(mood);
  stage.setShot(shotOverride || shot);
}
export const artStyle = id => (ART[id] ? `background-image:url(${ART[id]})` : `background-image:linear-gradient(135deg,#0c1a30,#03060c)`);

// ---------- stage helpers ----------
export function heroLineup() {
  const t = TM[state.home];
  return [{ team: t, info: { name: customPro.name, num: customPro.num }, custom: customPro, x: 0, ry: customPro.hand==='L'?-.75:.09, pose: 'ready' }];
}
export function stageHome() {
  const t = TM[state.home];
  stage.setLineup(heroLineup());
  stage.setMood({ a: t.c === '#17181c' ? t.d : t.c, b: t.d, led: `${t.full.toUpperCase()}  ·  CHEL 27`, board: { label: 'SEASON 27' } });
  stage.setShot('home');
}
export function stageMatchup(shot = 'teams') {
  const h = TM[state.home], a = TM[state.away];
  dress();
  const hl = goaliesOf(h), al = goaliesOf(a);
  stage.setLineup([
    { team: h, info: { name: h.roster[0].name, num: h.roster[0].num }, x: -0.62, ry: 0.38, pose: 'ready' },
    { team: a, info: { name: a.roster[0].name, num: a.roster[0].num }, x: 0.62, ry: -0.38, pose: 'ready', away: true }
  ]);
  undress();
  stage.setMood({ a: h.c, b: a.c, led: `${a.full.toUpperCase()}  AT  ${h.full.toUpperCase()}`, board: { home: h, away: a, label: ARENAS[state.arena]?.name.toUpperCase() } });
  stage.setShot(shot);
  return [hl, al];
}
const goaliesOf = t => t.roster.filter(p => p.pos === 'G');

// ---------- uniforms (applied just before a game, removed after) ----------
// state.homeUni / awayUni ∈ 'home' | 'away' | 'alt'. The engine dresses the away side via team.awayJersey.
let dressed = null;
export function dress() {
  if (dressed) undress();
  dressed = {};
  for (const [id, uni, side] of [[state.home, state.homeUni, 'home'], [state.away, state.awayUni, 'away']]) {
    const t = TM[id];
    dressed[id] = { c: t.c, d: t.d, awayJersey: t.awayJersey };
    if (side === 'home') {
      if (uni === 'alt') { t.c = t.alt.c; t.d = t.alt.d; }
      else if (uni === 'away') { t.c = '#f2f5f8'; } // home side in whites
    } else {
      if (uni === 'home') t.awayJersey = t.c;
      else if (uni === 'alt') { t.awayJersey = t.alt.c; t.c = t.alt.d; }
      else t.awayJersey = '#f2f5f8';
    }
  }
}
export function undress() {
  if (!dressed) return;
  for (const [id, v] of Object.entries(dressed)) { const t = TM[id]; t.c = v.c; t.d = v.d; t.awayJersey = v.awayJersey; }
  dressed = null;
}

// Starting goalie choice: move the chosen goalie to the front of the goalie list (gameplay picks the first 'G').
export function setStarter(id, idx) {
  const t = TM[id];
  const gs = t.roster.filter(p => p.pos === 'G');
  const pick = gs[idx] || gs[0];
  if (!pick) return;
  t.roster = [...t.roster.filter(p => p !== pick && p.pos !== 'G'), pick, ...gs.filter(g => g !== pick)];
}
export const starter = id => TM[id].roster.find(p => p.pos === 'G');

export const otherTeam = id => TEAM_IDS.find(t => t !== id);
export const teamIndex = id => TEAM_IDS.indexOf(id);
export const cycleTeam = (id, d, avoid) => {
  let i = TEAM_IDS.indexOf(id);
  do { i = (i + d + TEAM_IDS.length) % TEAM_IDS.length; } while (TEAM_IDS[i] === avoid);
  return TEAM_IDS[i];
};
export const fmtLen = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const DIFF = [['rookie', 'Rookie'], ['pro', 'Pro'], ['allstar', 'All-Star'], ['superstar', 'Superstar']];

// League ticker: deterministic "around the league" lines (fictional), plus your real recent results.
export function tickerLines(log) {
  const ids = [...TEAM_IDS];
  let s = new Date().getDate() * 7919;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [];
  for (let i = 0; i < 7; i++) {
    const a = ids.splice(Math.floor(r() * ids.length), 1)[0], b = ids.splice(Math.floor(r() * ids.length), 1)[0];
    const ga = Math.floor(r() * 6), gb = Math.floor(r() * 6);
    out.push(`<span><b>${TM[a].a}</b> ${ga}<em>·</em><b>${TM[b].a}</b> ${gb === ga ? gb + 1 : gb} <em>FINAL${r() < 0.2 ? '/OT' : ''}</em></span>`);
  }
  (log || []).slice(0, 3).forEach(g => out.unshift(`<span><em>YOUR GAME</em> <b>${TM[g.home]?.a}</b> ${g.gf}<em>·</em><b>${TM[g.away]?.a}</b> ${g.ga} <em>${g.mode === 'shootout' ? 'SO' : 'FINAL'}</em></span>`));
  out.push(`<span><em>${LEAGUE.abbr}</em> ${LEAGUE.name} · ${LEAGUE.season} season</span>`);
  return out;
}
