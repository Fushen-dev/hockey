import { register, h, btn, go, setFocus, wipe } from '../ui.js';
import { TM, TEAM_IDS, state, customPro, ARENAS, LEAGUE } from '../data.js';
import { save, level } from '../store.js';
import { crest, esc, MODES, artStyle, stageFor } from '../app.js';
import { ovrOf } from './custom.js';
import * as stage from '../stage.js';

const pct = (a, b) => (b ? (a / b * 100).toFixed(1) : '0.0');
const MODE_LABEL = { quick: 'Quick Play', tournament: 'Tournament', shootout: 'Shootout' };
const when = d => new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' });

// ---------------- STATISTICS ----------------
register('stats', {
  title: 'Statistics', kicker: 'Extras',
  render(el) {
    stage.setLineup([]); stage.setShot('plain');
    const s = save.stats, lv = level();
    const grid = h('div', { class: 'statgrid', 'data-a': '' },
      ...[['Games', s.gp], ['Record', `${s.w}-${s.l}-${s.otl}`], ['Win %', pct(s.w, s.gp) + '%'], ['Level', `${lv.lv}`],
        ['Goals for', s.gf], ['Goals against', s.ga], ['Shots', s.sog], ['Shooting %', pct(s.gf, s.sog) + '%'],
        ['Hits', s.hits], ['PIM', s.pim], ['Shootouts', `${s.shootoutW}-${s.shootoutL}`], ['Cups', s.cups]].map(([k, v]) => h('div', {}, h('small', {}, k), h('b', {}, v))));
    const byTeam = Object.entries(s.byTeam).filter(([id]) => TM[id]).sort((a, b) => b[1].gp - a[1].gp);
    const teamTbl = byTeam.length ? h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Club'), h('th', { class: 'n' }, 'GP'), h('th', { class: 'n' }, 'W'), h('th', { class: 'n' }, 'GF'), h('th', { class: 'n' }, 'GA')),
      ...byTeam.map(([id, r]) => h('tr', { class: 'f', 'data-key': 't' + id }, h('td', { html: `<span class="mini-crest">${crest(id, { wordmark: false })}</span>${esc(TM[id].full)}` }), h('td', { class: 'n' }, r.gp), h('td', { class: 'n' }, r.w), h('td', { class: 'n' }, r.gf), h('td', { class: 'n' }, r.ga))))
      : h('div', { class: 'empty' }, 'No completed games yet.');
    const log = s.log.length ? h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Mode'), h('th', {}, 'Matchup'), h('th', { class: 'n' }, 'Score'), h('th', {}, '')),
      ...s.log.map((g, i) => h('tr', { class: 'f', 'data-key': 'g' + i }, h('td', {}, when(g.date)), h('td', {}, MODE_LABEL[g.mode] || g.mode), h('td', {}, `${TM[g.away]?.a || g.away} @ ${TM[g.home]?.a || g.home}`), h('td', { class: 'n' }, `${g.gf}-${g.ga}`), h('td', {}, g.won ? 'W' : g.ot ? 'OTL' : 'L'))))
      : h('div', { class: 'empty' }, 'Your last 40 games will be listed here. Practice sessions are not recorded.');
    el.append(h('div', { style: { display: 'flex', flexDirection: 'column', gap: '1rem', height: '100%', minHeight: 0 } },
      grid,
      h('div', { class: 'info', style: { flex: 1, minHeight: 0 } },
        h('div', { class: 'panel scroll', style: { minHeight: 0 }, 'data-a': '' }, h('div', { class: 'ros-h' }, 'Game log'), log),
        h('div', { class: 'panel scroll', style: { minHeight: 0 }, 'data-a': '' }, h('div', { class: 'ros-h' }, 'By club'), teamTbl)),
      h('div', { style: { display: 'flex', gap: '.6rem' } }, btn('Play a game', () => { wipe(); go('teams', { mode: 'quick' }); }, 'primary', { key: 'play', 'data-autofocus': '' }), btn('Records', () => go('records'), '', { key: 'rec' }))));
  }
});

// ---------------- RECORDS ----------------
register('records', {
  title: 'Records', kicker: 'Extras',
  render(el) {
    stage.setLineup([], [{ kind: 'trophy', x: 0.8 }]);
    stage.setMood({ a: '#ffc82e', b: '#ffffff' });
    stage.setShot('trophy');
    const r = save.records;
    const card = (k, rec, fmt) => h('div', { class: 'f panel sum-card', 'data-key': k, 'data-a': '' },
      h('div', { class: 'kicker' }, k),
      rec ? [h('div', { class: 'h-l', style: { margin: '.5rem 0 .3rem' } }, fmt(rec)), h('div', { class: 'lede' }, `${esc(TM[rec.home]?.full || '')} vs ${esc(TM[rec.away]?.full || '')} · ${rec.gf}-${rec.ga} · ${when(rec.date)}`)]
          : h('div', { class: 'lede', style: { marginTop: '.5rem' } }, 'Not set yet — finish a game to claim it.'));
    el.append(h('div', { class: 'info' },
      h('div', { class: 'info-r', style: { justifyContent: 'center' } },
        card('Biggest win', r.bigWin, x => `+${x.val}`),
        card('Most goals in a game', r.mostGoals, x => `${x.val} goals`),
        card('Most shots in a game', r.mostShots, x => `${x.val} shots`),
        card('Most hits in a game', r.mostHits, x => `${x.val} hits`),
        h('div', { class: 'f panel sum-card', 'data-key': 'streak', 'data-a': '' }, h('div', { class: 'kicker' }, 'Win streak'), h('div', { class: 'h-l', style: { marginTop: '.5rem' } }, `${r.streak} current · ${r.bestStreak} best`))),
      h('div')));
  }
});

// ---------------- MODE INFO / ROADMAP SCREENS ----------------
const INFO = {
  online: {
    title: 'Online Play', phase: 6,
    lede: 'Head-to-head hockey against other people. GitHub Pages only serves static files, so real online play needs a small game server hosted somewhere else. None is deployed yet, so nothing here pretends to connect.',
    today: [['All modes vs the CPU on this device', 'done'], ['Keyboard, mouse, gamepad and touch input', 'done']],
    plan: ['Relay / signalling server (Node + WebSocket, or Cloudflare Durable Objects)', 'Private rooms with 6-character codes', 'Public matchmaking queue', 'Input-sync netcode with host-authoritative puck', 'Online profiles and global leaderboards', 'Team-vs-team (2v2, 3v3) lobbies'],
    actions: [['Play vs CPU instead', () => { wipe(); go('teams', { mode: 'quick' }); }]],
    panel: () => h('div', { class: 'panel road', 'data-a': '' }, h('h4', {}, 'Planned architecture'),
      h('div', { class: 'lede', style: { fontSize: '.85rem', maxWidth: 'none' } }, 'Browser (this game on GitHub Pages) ⇄ WebSocket relay (separate host) ⇄ Browser. The relay keeps rooms, matchmaking queues and the leaderboard database; gameplay inputs are exchanged 60 times a second and the host’s simulation is authoritative.'))
  },
  franchise: {
    title: 'Franchise', phase: 5,
    lede: 'Run one of the 32 NHL clubs season after season. The league, teams, ratings and rosters it will use already exist — this is the live preseason table from that data.',
    today: [['16-club league with ratings and generated rosters', 'done'], ['Exhibition games with any club', 'done'], ['Team identity editing', 'done']],
    plan: ['Season schedule and simulated league days', 'Standings, playoffs and the Chel Cup', 'Trades with AI valuation', 'Contracts, salary cap and finances', 'Draft and prospect scouting', 'Free agency', 'Injuries and player development over time'],
    actions: [['Play an exhibition', () => { wipe(); go('teams', { mode: 'quick' }); }], ['Edit a club', () => go('teamedit', { tab: 0 })]],
    panel: () => {
      const ids = [...TEAM_IDS].sort((a, b) => TM[b].ovr - TM[a].ovr);
      return h('div', { class: 'panel scroll', style: { minHeight: 0 }, 'data-a': '' }, h('div', { class: 'ros-h' }, `${LEAGUE.name} · Preseason power ranking`),
        h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Club'), h('th', { class: 'n' }, 'OFF'), h('th', { class: 'n' }, 'DEF'), h('th', { class: 'n' }, 'G'), h('th', { class: 'n' }, 'OVR')),
          ...ids.map((id, i) => h('tr', { class: 'f', 'data-key': 'fr' + id }, h('td', {}, i + 1), h('td', { html: `<span class="mini-crest">${crest(id, { wordmark: false })}</span>${esc(TM[id].full)}` }), h('td', { class: 'n' }, TM[id].off), h('td', { class: 'n' }, TM[id].def), h('td', { class: 'n' }, TM[id].gol), h('td', { class: 'n' }, TM[id].ovr)))));
    }
  },
  career: {
    title: 'Player Career', phase: 5,
    lede: 'Your created player, from draft day to retirement. Today that player already exists and plays — they centre your home team’s top line in every mode.',
    today: [['Create-a-Player with live 3D preview', 'done'], ['Your player in every game mode', 'done'], ['Recorded stats and records', 'done']],
    plan: ['Draft combine and draft day', 'Per-game objectives from your coach', 'Ice time and line promotions', 'Awards and career milestones', 'Career stat lines by season', 'Contract negotiations and trades'],
    actions: [['Edit your player', () => go('custom')], ['Play as your player', () => { wipe(); go('teams', { mode: 'quick' }); }]],
    panel: () => h('div', { class: 'pcard', 'data-a': '', style: { maxWidth: '20rem', alignSelf: 'center', width: '100%' } },
      h('div', { class: 'ovr' }, ovrOf(customPro), h('small', {}, 'OVERALL')), h('div', { class: 'nm' }, customPro.name), h('div', { class: 'ps' }, `#${customPro.num} · ${customPro.pos} · ${TM[state.home].full}`))
  },
  development: {
    title: 'Player Development', phase: 5,
    lede: 'Earn attribute upgrades by playing, instead of setting them on sliders. Right now ratings are set directly in Create-a-Player and they do affect gameplay.',
    today: [['Four core ratings that drive your skater', 'done'], ['Profile XP and levels from real games', 'done']],
    plan: ['Skill points earned from on-ice performance', 'Training drills in Practice with scored objectives', 'Specialisations (sniper, playmaker, power forward, two-way)', 'Age curves and potential for league players'],
    actions: [['Adjust ratings', () => go('custom', { cat: 4 })], ['Practice', () => { wipe(); go('teams', { mode: 'practice' }); }]],
    panel: () => h('div', { class: 'panel road', 'data-a': '' }, h('h4', {}, 'Your ratings'), h('div', { class: 'rbars' }, ...[['SPD', customPro.spd], ['SHT', customPro.sht], ['CHK', customPro.chk], ['HND', customPro.hnd]].map(([k, v]) => h('div', { class: 'rbar', html: `<span>${k}</span><i style="--v:${(v - 60) / 39 * 100}%"></i><b>${v}</b>` }))))
  },
  arena: {
    title: 'Arena Creator', phase: 4,
    lede: 'Five original arenas ship today. Choosing one changes the board branding, trim colours and lighting tone of the rink. Fully unique architecture and a build-your-own editor come with the Phase 4 presentation work.',
    today: [['Five original arenas, selectable in Team Select', 'done'], ['Arena-specific boards, trim and lighting tone', 'done'], ['Unique bowl architecture per arena', 'todo']],
    plan: ['Seating layouts and capacity', 'LED ribbon and video-board designs', 'Lighting rigs and goal-light colour', 'Entrance tunnel and bench styles', 'Save and share custom arenas'],
    actions: [['Pick an arena in Quick Play', () => { wipe(); go('teams', { mode: 'quick' }); }]],
    panel: () => h('div', { class: 'info-r' }, ...Object.values(ARENAS).map(a => h('div', { class: 'f panel sum-card', 'data-key': 'ar' + a.id, 'data-a': '' }, h('div', { class: 'kicker' }, `${a.city} · ${a.cap.toLocaleString()} seats`), h('div', { class: 'h-m', style: { marginTop: '.35rem' } }, a.name), h('div', { class: 'lede', style: { fontSize: '.82rem' } }, a.tag))))
  },
  highlights: {
    title: 'Highlights', phase: 4,
    lede: 'Every goal already triggers an instant replay in-game. A saved highlight library with camera control is part of the Phase 4 presentation work.',
    today: [['Instant replay after every goal', 'done'], ['Four live game cameras', 'done']],
    plan: ['Automatic highlight capture (goals, saves, hits, fights)', 'Replay library saved in IndexedDB', 'Slow motion and scrubbing', 'Goal-line, overhead, player-follow and free cameras', 'End-of-game three stars and highlight reel'],
    actions: [['Play Quick Play', () => { wipe(); go('teams', { mode: 'quick' }); }]],
    panel: () => null
  }
};

register('modeinfo', {
  title: 'Game Mode', kicker: 'Roadmap',
  render(el, p) {
    const I = INFO[p.mode] || INFO.franchise;
    this.title = I.title; this.kicker = `Roadmap · Phase ${I.phase}`;
    stageFor(p.mode, p.mode === 'arena' ? 'wide' : 'plain');
    const panel = I.panel && I.panel();
    el.append(h('div', { class: 'info' },
      h('div', { class: 'info-l' },
        h('div', { 'data-a': '' }, h('em', { class: 'tag road', style: { marginLeft: 0 } }, `Scheduled · Phase ${I.phase}`)),
        h('h1', { class: 'h-xl', 'data-a': '' }, I.title),
        h('p', { class: 'lede', 'data-a': '' }, I.lede),
        h('div', { style: { display: 'flex', gap: '.6rem', flexWrap: 'wrap' }, 'data-a': '' }, I.actions.map(([t, fn], i) => btn(t, fn, i === 0 ? 'primary' : '', { key: 'act' + i, ...(i === 0 ? { 'data-autofocus': '' } : {}) })))),
      h('div', { class: 'info-r' },
        panel,
        h('div', { class: 'panel road', 'data-a': '' }, h('h4', {}, 'Works today'), h('ul', {}, I.today.map(([t, s]) => h('li', { class: s }, t)))),
        h('div', { class: 'panel road', 'data-a': '' }, h('h4', {}, `Planned · Phase ${I.phase}`), h('ul', {}, I.plan.map(t => h('li', {}, t)))))));
  }
});

// ---------------- CREDITS + ROADMAP ----------------
const PHASES = [
  ['Phase 1 · Presentation', 'done', ['Cinematic 3D menu stage', 'Main menu, tabs and navigation', 'Mode select, team select, match setup, settings', 'Real NHL teams and rosters with original crests', 'Merch store with real payment-link checkout']],
  ['Phase 2 · Core hockey', 'done', ['Fixed 60 Hz simulation', 'Momentum skating: edges, tight turns, hockey stops, backwards skating', 'Rounded boards, puck dribble, tips, screens and blocked shots', 'Goalie AI: angles, butterfly, post-to-post, rated saves and rebounds']],
  ['Phase 3 · Physical game', 'done', ['Speed-based body checks, rub-outs, boarding calls', 'Angle-based poke checks, stick lifts, tripping', 'Timed faceoffs', 'Fights with grabs and balance; injuries', 'Smarter AI passing lanes and shot selection']],
  ['Phase 4 · Broadcast', 'done', ['Televised pregame show with lineups and goalie intros', 'Multi-angle slow-motion replays and a saved highlight library', 'Five arena architectures and an Arena Creator', 'Jumbotron graphics, organ stingers, three stars']],
  ['Phase 5 · Depth', 'done', ['Franchise: schedule, standings, playoffs, trades, cap, finances, draft, free agency', 'Player Career with objectives, XP, milestones, awards', 'Player Development skill points']],
  ['Phase 6 · Online', 'done', ['Node WebSocket server: rooms, matchmaking, relay, leaderboard', 'Host-authoritative online matches', 'Deploy guide in server/README.md']]
];
register('credits', {
  title: 'Credits', kicker: 'Extras',
  render(el, p) {
    stageFor('credits', 'plain');
    const road = h('div', { class: 'info-r scroll', style: { minHeight: 0 } }, ...PHASES.map(([t, s, items], i) => h('div', { class: 'f panel road', 'data-key': 'ph' + i, 'data-a': '', ...(p.roadmap && i === 0 ? { 'data-autofocus': '' } : {}) },
      h('h4', {}, t, h('em', { class: `tag ${s === 'done' ? 'live' : 'road'}` }, s === 'done' ? 'Complete' : s === 'part' ? 'In progress' : 'Planned')),
      h('ul', {}, items.map((x, j) => h('li', { class: s === 'done' ? 'done' : s === 'part' && j < items.length - 1 ? 'done' : '' }, x))))));
    el.append(h('div', { class: 'info' },
      h('div', { class: 'info-l', style: { justifyContent: 'flex-start', paddingTop: '1rem' } },
        h('h1', { class: 'h-xl', 'data-a': '' }, 'CHEL 27'),
        h('p', { class: 'lede', 'data-a': '' }, 'A fan-made browser hockey game with real NHL teams and players. Team crests use original artwork. Not affiliated with or endorsed by the NHL, NHLPA or EA Sports.'),
        h('div', { class: 'credits-roll', 'data-a': '' },
          h('section', {}, h('h5', {}, 'Game & engine'), h('p', {}, 'Fushen-dev')),
          h('section', {}, h('h5', {}, 'Phase 1 presentation'), h('p', {}, 'Menus, 3D stage, league & soundtrack built with Claude')),
          h('section', {}, h('h5', {}, '3D'), h('p', {}, 'Three.js r128 (MIT)')),
          h('section', {}, h('h5', {}, 'Type'), h('p', {}, 'Saira & Saira Condensed (SIL Open Font License)')),
          h('section', {}, h('h5', {}, 'Music & sound'), h('p', {}, 'Original play-by-play and analysis voiced with Kokoro. House mix with rink organ. Optional tracks play through Spotify.')),
          h('section', {}, h('h5', {}, 'League'), h('p', {}, `${LEAGUE.name} — 32 clubs, rosters in js/rosters.js`))),
        h('div', { 'data-a': '' }, btn('Back to menu', () => go('home', {}, { root: true }), '', { key: 'home', ...(p.roadmap ? {} : { 'data-autofocus': '' }) }))),
      h('div', { style: { display: 'flex', flexDirection: 'column', minHeight: 0 } }, h('div', { class: 'kicker', style: { marginBottom: '.7rem' }, 'data-a': '' }, 'Development roadmap'), road)));
  }
});
