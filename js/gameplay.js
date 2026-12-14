import { TM, customPro, state, getLineup, BOOKS, ARENAS } from './data.js';
import { playSfx, speakComm, playRoar, playGoalSong, startAmbience, stopAmbience, setCrowdLevel, playOrgan, playEntrance, playHit, stopArenaMusic } from './audio.js';
import { skate as animateSkater, posePlayer, replayPose, releasePlayer } from './skater.js';
import { engine, initEngine, addMesh, mat, createSkater, createRef, paintIce, recolorCrowd, scratchIce, flushIce } from './engine3d.js';

const $ = id => document.getElementById(id);
const STEP = 1 / 60;                 // fixed simulation step (Phase 2)
const RINK = { X: 19.3, Z: 9.4, R: 2.8 }; // half-length, half-width, corner radius (metres)
const angWrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PEN_TYPES = ['TRIPPING', 'HOOKING', 'SLASHING', 'INTERFERENCE', 'HOLDING', 'BOARDING', 'CHARGING', 'HIGH-STICKING', 'ROUGHING'];

export let game = null;
export const keys = {};
export let joyVec = { x: 0, z: 0 };

let raf = 0;
let last = 0;
let acc = 0;
let onBracketComplete = null;
let onHighlight = null;
export function setHighlightCb(fn) { onHighlight = fn; }
let onExitToMenu = null;

export function setGameplayCallbacks({ bracketCb, menuCb }) {
  onBracketComplete = bracketCb;
  onExitToMenu = menuCb;
}

export function setJoyVec(x, z) {
  joyVec.x = x;
  joyVec.z = z;
}

function spawnParticles(pos, color = '#ffffff', count = 6) {
  if (!game || !engine) return;
  for (let i = 0; i < count; i++) {
    const p = addMesh(
      engine.scene,
      new THREE.BoxGeometry(0.07, 0.07, 0.07),
      new THREE.MeshBasicMaterial({ color }),
      pos.x,
      0.08,
      pos.z,
      false
    );
    p.userData = {
      gameObject: true,
      particle: true,
      life: 0.35,
      vel: new THREE.Vector3((Math.random() - 0.5) * 3, 1.5 + Math.random() * 1.5, (Math.random() - 0.5) * 3)
    };
    game.particles.push(p);
  }
}

export function showBanner(title, sub, dur = 1.8) {
  $('banTitle').textContent = title;
  $('banSub').textContent = sub;
  $('banner').classList.add('on');
  clearTimeout(showBanner._t);
  showBanner._t = setTimeout(() => $('banner').classList.remove('on'), dur * 1000);
}

export function showModal(title, sub, buttons) {
  $('modTitle').textContent = title;
  $('modSub').textContent = sub;
  $('modStats').innerHTML = `
    <tr><td>${game.score[0]}</td><td>Goals</td><td>${game.score[1]}</td></tr>
    <tr><td>${game.sog[0]}</td><td>Shots on Goal</td><td>${game.sog[1]}</td></tr>
    <tr><td>${game.hits[0]}</td><td>Body Checks</td><td>${game.hits[1]}</td></tr>
    <tr><td>${game.pim[0]}</td><td>Penalty Minutes</td><td>${game.pim[1]}</td></tr>`;
  $('modBtns').innerHTML = '';
  buttons.forEach(([txt, fn]) => {
    const b = document.createElement('button');
    b.className = 'enter';
    b.textContent = txt;
    b.onclick = fn;
    $('modBtns').append(b);
  });
  $('modal').classList.add('on');
}

export function togglePause() {
  if (game && game.online && !game.over) {
    if ($('modal').classList.contains('on')) { $('modal').classList.remove('on'); return; }
    showModal('ONLINE MATCH', 'Online games keep running — they can’t be paused.', [['Keep playing', () => $('modal').classList.remove('on')], ['Leave match', () => onExitToMenu && onExitToMenu('menu')]]);
    return;
  }
  if (!game || game.over || game.lock) return;
  game.paused = !game.paused;
  if (game.paused) {
    showModal('GAME PAUSED', 'Adjust camera or resume play.', [
      ['Resume', () => togglePause()],
      ['Restart', () => startGame()],
      ['Exit to Menu', () => onExitToMenu && onExitToMenu('menu')]
    ]);
  } else {
    $('modal').classList.remove('on');
  }
}

export function stopGame() {
  if (game && game.removeAimPointer) game.removeAimPointer();
  cancelAnimationFrame(raf);
  stopAmbience();
  raf = 0;
  game = null;
}

export function startGame() {
  stopGame();
  const eng = initEngine();
  if (!eng) {
    $('gameStatus').textContent = 'Error: 3D engine failed to initialize.';
    return;
  }

  for (const o of [...engine.scene.children]) {
    if (o.userData.gameObject) { releasePlayer(o); engine.scene.remove(o); }
  }
  engine.goalLights.forEach(gl => gl.material.color.set('#330000'));

  const isShootout = state.mode === 'shootout';
  const isPractice = state.mode === 'practice';
  const homeT = TM[state.home];
  const awayT = TM[state.away];
  recolorCrowd(homeT.c, awayT.c);
  paintIce(homeT, awayT);

  game = {
    players: [],
    refs: [],
    particles: [],
    replayBuf: [],
    replayIdx: 0,
    replayMode: false,
    score: [0, 0],
    sog: [0, 0],
    hits: [0, 0],
    pim: [0, 0],
    pp: [0, 0],
    period: 1,
    maxPeriods: isShootout ? 1 : 3,
    time: isShootout ? 15 : state.periodLen,
    over: false,
    paused: false,
    faceoff: isPractice || isShootout ? 0 : 1,
    fo: null, fow: [0, 0], pstats: {}, shotLive: null, blocks: [0, 0], injuries: [], stopSfxCd: 0, goalEvents: [],
    carrier: null,
    lastTouch: null,
    passTarget: null,
    oneTimerWindow: 0,
    puckVel: new THREE.Vector3(),
    shotCharge: 0,
    charging: false,
    shotOriginX: 0,
    icingEligible: false,
    goalTimer: 0,
    stoppageTimer: 0,
    shootoutRound: 1,
    shootoutMax: 5,
    fight: null,
    fightCooldown: 0,
    mode: state.mode,
    diff: state.diff,
    crowdExcite: 0,
    aimPoint: new THREE.Vector3(17.0, 0.08, 0),
    aimHasPointer: false,
    introTimer: 5.5
  };

  // Player & Pass Target Ring Indicators
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.54, 28),
    new THREE.MeshBasicMaterial({ color: '#ffc82e', side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  ring.userData.gameObject = true;
  engine.scene.add(ring);
  game.ring = ring;

  const passRing = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 24),
    new THREE.MeshBasicMaterial({ color: '#58c8ff', side: THREE.DoubleSide })
  );
  passRing.rotation.x = -Math.PI / 2;
  passRing.position.y = 0.02;
  passRing.visible = false;
  passRing.userData.gameObject = true;
  engine.scene.add(passRing);
  game.passRing = passRing;

  // Puck
  const puck = addMesh(engine.scene, new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), mat('#111317', 0.35), 0, 0.05, 0);
  puck.userData.gameObject = true;
  game.puck = puck;
  const pk = { normal: 1, large: 1.8, glow: 2.0 }[state.puck] || 1; // accessibility: puck size / highlight
  puck.scale.set(pk, 1, pk);
  if (state.puck === 'glow') {
    const hl = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 20), new THREE.MeshBasicMaterial({ color: '#39ff14', side: THREE.DoubleSide }));
    hl.rotation.x = -Math.PI / 2; hl.position.y = 0.04; puck.add(hl);
  }
  game.ring.scale.setScalar(state.ind); game.passRing.scale.setScalar(state.ind);
  startAmbience();
  // Shot-aim guide: line to the exact point you'll shoot at + target ring on the net
  const al = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: '#39ff14' }));
  al.frustumCulled = false; al.userData.gameObject = true; engine.scene.add(al); game.aimLine = al;
  const am = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.36, 24), new THREE.MeshBasicMaterial({ color: '#39ff14', side: THREE.DoubleSide }));
  am.rotation.x = -Math.PI / 2; am.userData.gameObject = true; engine.scene.add(am); game.aimMark = am;
  // Mouse aiming: project the pointer onto the ice plane, then use that point as the shot target.
  const aimCanvas = engine.renderer.domElement;
  const aimRay = new THREE.Raycaster();
  const aimNdc = new THREE.Vector2();
  const icePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const aimHit = new THREE.Vector3();
  const onAimPointer = ev => {
    if (!game || !game.human || game.carrier !== game.human || game.fight) return;
    const rect = aimCanvas.getBoundingClientRect();
    aimNdc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    aimRay.setFromCamera(aimNdc, engine.camera);
    if (aimRay.ray.intersectPlane(icePlane, aimHit)) {
      game.aimPoint.set(THREE.MathUtils.clamp(aimHit.x, -18.8, 18.8), 0.08, THREE.MathUtils.clamp(aimHit.z, -9.1, 9.1));
      game.aimHasPointer = true;
    }
  };
  aimCanvas.addEventListener('pointermove', onAimPointer);
  game.removeAimPointer = () => aimCanvas.removeEventListener('pointermove', onAimPointer);

  if (isShootout) {
    const info = {
      name: customPro.name,
      num: customPro.num,
      pos: 'C',
      ovr: 96,
      spd: customPro.spd,
      sht: customPro.sht,
      chk: customPro.chk
    };
    const atk = createSkater(homeT, info, false, customPro);
    atk.userData.side = 0;
    atk.userData.role = 'center';
    atk.position.set(0, 0, 0);
    atk.rotation.y = Math.PI / 2;

    const goalieInfo = awayT.roster.find(p => p.pos === 'G') || awayT.roster[5];
    const g = createSkater(awayT, goalieInfo, true, null, true);
    g.userData.side = 1;
    g.position.set(16.85, 0, 0);
    g.rotation.y = -Math.PI / 2;

    game.players.push(atk, g);
    game.human = atk;
    game.carrier = atk;
  } else {
    const skCount = isPractice ? 1 : 5;
    const form = [
      [-1.2, 0],
      [-3.2, -3.4],
      [-3.2, 3.4],
      [-7.8, -2.8],
      [-7.8, 2.8]
    ];
    const roles = ['center', 'wing', 'wing', 'defense', 'defense'];

    for (let s = 0; s < (isPractice ? 1 : 2); s++) {
      const team = s === 0 ? homeT : awayT;
      const lu = getLineup(team);
      for (let i = 0; i < skCount; i++) {
        const isCustom = s === 0 && i === 0;
        const info = isCustom
          ? {
              name: customPro.name,
              num: customPro.num,
              pos: 'C',
              ovr: Math.round((customPro.spd + customPro.sht + customPro.chk + customPro.hnd) / 4),
              spd: customPro.spd,
              sht: customPro.sht,
              chk: customPro.chk
            }
          : lu[i];
        const p = createSkater(team, info, false, isCustom ? customPro : null, s === 1);
        if (isCustom) p.userData.custom = customPro;
        p.userData.side = s;
        p.userData.role = roles[i];
        p.userData.homePos = new THREE.Vector3(s === 0 ? form[i][0] : -form[i][0], 0, form[i][1]);
        p.position.copy(p.userData.homePos);
        p.rotation.y = s === 0 ? Math.PI / 2 : -Math.PI / 2;
        game.players.push(p);
      }
      const goalieInfo = team.roster.find(p => p.pos === 'G') || team.roster[5];
      const g = createSkater(team, goalieInfo, true, null, s === 1);
      g.userData.side = s;
      g.position.set(s === 0 ? -16.85 : 16.85, 0, 0);
      g.rotation.y = s === 0 ? Math.PI / 2 : -Math.PI / 2;
      game.players.push(g);
    }

    if (isPractice) {
      const goalieInfo = awayT.roster.find(p => p.pos === 'G') || awayT.roster[5];
      const g = createSkater(awayT, goalieInfo, true, null, true);
      g.userData.side = 1;
      g.position.set(16.85, 0, 0);
      g.rotation.y = -Math.PI / 2;
      game.players.push(g);
      game.carrier = game.players[0];
    }
    game.human = game.players[0];
  }

  if (!isShootout) {
    for (let r = 0; r < 2; r++) {
      const ref = createRef(r);
      ref.position.set(r === 0 ? -4.5 : 4.5, 0, r === 0 ? -8.2 : 8.2);
      game.refs.push(ref);
    }
  }

  $('replayBadge').classList.remove('on');
  $('modal').classList.remove('on');
  speakComm(`Welcome to tonight's matchup: ${awayT.full} at ${homeT.full}!`, true);
  updateBug();
  updatePlayerHud();
  $('gameStatus').textContent = isShootout
    ? 'Shootout! Skate in and bury it past the goalie.'
    : isPractice
    ? 'Free Skate! Practice slap shots, dekes, and one-timers.'
    : 'Faceoff at center ice — press Space or F on the drop!';
  if (!isPractice && !isShootout) { showBanner('FACEOFF', 'WAIT FOR THE DROP — THEN SPACE OR F', 1.05); showLower(); }

  if (game.faceoff > 0) armFaceoff();
  pregameLightsOff();
  if (!isShootout && !isPractice && state.pregame !== false) { game.pregame = { t: 0, dur: 13, stage: -1 }; game.introTimer = 15; $('banner').classList.remove('on'); $('lower').classList.remove('on'); }
  last = performance.now();
  acc = 0;
  raf = requestAnimationFrame(loop);
}

function resetFaceoff(fx = 0, fz = 0, label = 'CENTER ICE') {
  const form = [
    [-1.1, 0],
    [-2.8, -3.0],
    [-2.8, 3.0],
    [-6.8, -2.6],
    [-6.8, 2.6]
  ];
  let idx0 = 0;
  let idx1 = 0;

  game.players.forEach(p => {
    p.userData.vel.set(0, 0, 0);
    p.userData.downTimer = 0;
    p.userData.stick.visible = true;
    if(p.userData.rigged) { p.rotation.x=p.rotation.z=0; posePlayer(p,0,'Ready'); }
    if (p.userData.goalie) {
      p.position.set(p.userData.side === 0 ? -16.85 : 16.85, 0, 0);
      return;
    }
    const i = p.userData.side === 0 ? idx0++ : idx1++;
    if (p.userData.penTimer > 0) {
      p.position.set(0, 0, p.userData.side === 0 ? -10.6 : 10.6);
      return;
    }
    const px = THREE.MathUtils.clamp(fx + (p.userData.side === 0 ? form[i][0] : -form[i][0]), -16.2, 16.2);
    const pz = THREE.MathUtils.clamp(fz + form[i][1], -8.6, 8.6);
    p.position.set(px, 0, pz);
    p.rotation.y = p.userData.side === 0 ? Math.PI / 2 : -Math.PI / 2;
  });

  game.puck.position.set(fx, 0.05, fz);
  game.puckVel.set(0, 0, 0);
  game.carrier = null;
  game.passTarget = null;
  game.faceoff = 1;
  armFaceoff();
  game.shotLive = null;
  game.icingEligible = false;
  game.fight = null;
  game.human =
    game.players.find(p => p.userData.side === 0 && !p.userData.goalie && p.userData.penTimer <= 0) || game.players[0];
  showBanner('FACEOFF', label, 0.9);
  showLower();
  playSfx('whistle');
  if (Math.random() < 0.55) setTimeout(() => game && !game.over && playOrgan(), 450);
}

function showLower() { // broadcast lower-thirds: forwards on the ice
  const row = (T, c) => { const l = getLineup(T); return `<div class="lt ${c}"><b>${T.a}</b>${[['LW', 1], ['C', 0], ['RW', 2]].map(([p, i]) => `<span>${p} ${l[i].name.split(' ').pop().toUpperCase()}</span>`).join('')}</div>`; };
  $('lower').innerHTML = row(TM[state.home], 'h') + row(TM[state.away], 'a');
  $('lower').classList.add('on');
  clearTimeout(showLower._t);
  showLower._t = setTimeout(() => $('lower').classList.remove('on'), 2800);
}

function diffMult() {
  return game.diff === 'rookie' ? 0.75 : game.diff === 'pro' ? 1 : game.diff === 'allstar' ? 1.18 : 1.34;
}

/* ---------- FIGHT SYSTEM ---------- */
export function startFight() {
  if (!game || game.over || game.paused || game.fight || game.fightCooldown > 0 || game.mode === 'shootout' || state.fighting === false || game.online) return;
  const p = game.human;
  if (!p || p.userData.goalie || p.userData.downTimer > 0 || p.userData.penTimer > 0) return;

  const opps = game.players.filter(
    o => o.userData.side !== 0 && !o.userData.goalie && o.userData.downTimer <= 0 && o.userData.penTimer <= 0
  );
  if (!opps.length) return;
  opps.sort((a, b) => a.position.distanceTo(p.position) - b.position.distanceTo(p.position));

  const opp = opps[0];
  if (p.position.distanceTo(opp.position) > 3.6) {
    showBanner('DROP GLOVES', 'SKATE CLOSER TO AN OPPONENT TO FIGHT', 1.0);
    return;
  }

  if (game.carrier === p || game.carrier === opp) {
    game.carrier = null;
    game.puckVel.set(0, 0, 0);
  }

  const mid = p.position.clone().add(opp.position).multiplyScalar(0.5);
  mid.x = THREE.MathUtils.clamp(mid.x, -15.5, 15.5);
  mid.z = THREE.MathUtils.clamp(mid.z, -8.0, 8.0);
  p.position.set(mid.x - 0.55, 0, mid.z);
  opp.position.set(mid.x + 0.55, 0, mid.z);
  p.userData.vel.set(0, 0, 0);
  opp.userData.vel.set(0, 0, 0);
  p.rotation.y = Math.atan2(opp.position.x - p.position.x, opp.position.z - p.position.z);
  opp.rotation.y = Math.atan2(p.position.x - opp.position.x, p.position.z - opp.position.z);
  p.userData.stick.visible = false;
  opp.userData.stick.visible = false;

  game.fight = {
    p1: p,
    p2: opp,
    hp1: 100,
    hp2: 100,
    stamina1: 100,
    stamina2: 100,
    punch1: 0,
    punch2: 0,
    hitFlash1: 0,
    hitFlash2: 0,
    bal1: 100,
    bal2: 100,
    aiTimer: 0.55,
    aiBlock: 0,
    ended: false
  };
  game.crowdExcite = 1.6;
  playSfx('whistle');
  showBanner(
    'GLOVES ARE OFF!',
    `#${p.userData.info.num} ${p.userData.info.name} VS #${opp.userData.info.num} ${opp.userData.info.name}`,
    1.5
  );
  speakComm(`Gloves are dropped! ${p.userData.info.name} and ${opp.userData.info.name} square off!`, true);
}

function throwPunch(attacker, defender, heavy = false) {
  if (!game || !game.fight || game.fight.ended) return;
  const f = game.fight;
  const isP1 = attacker === f.p1;
  const distance = attacker.position.distanceTo(defender.position);
  if (distance > 2.25) return; // punches must connect at close range
  if (isP1) {
    if (f.punch1 > 0.05) return;
    const cost = heavy ? 24 : 9;
    if (f.stamina1 < cost) return;
    f.stamina1 -= cost;
    f.punch1 = heavy ? 0.52 : 0.25;
  } else {
    if (f.punch2 > 0.05) return;
    f.stamina2 = Math.max(0, f.stamina2 - (heavy ? 20 : 8));
    f.punch2 = heavy ? 0.52 : 0.25;
  }

  attacker.rotation.y = Math.atan2(defender.position.x - attacker.position.x, defender.position.z - attacker.position.z);
  const blocked = isP1 ? f.aiBlock > 0 : !!keys.shift;
  const grabbing = isP1 && !!keys.r && f.stamina1 > 10; // hold R to grab the jersey: harder punches, no dodging
  if (grabbing) f.stamina1 -= 4;
  let dmg = (isP1 ? 9 + attacker.userData.info.chk * 0.08 : 7 * diffMult()) * (heavy ? 1.7 : 1) * (grabbing ? 1.25 : 1);
  const defenderMoving = defender.userData.vel.length() > 1.4;
  const dodged = defenderMoving && !blocked && !grabbing;
  const balHit = (heavy ? 24 : 9) * (blocked ? 0.35 : dodged ? 0.5 : 1);
  if (isP1) f.bal2 -= balHit; else f.bal1 -= balHit * (keys.r ? 0.6 : 1);
  if (blocked) dmg *= 0.16;
  else if (dodged) dmg *= 0.48;
  if (isP1) {
    f.hp2 = Math.max(0, f.hp2 - dmg);
    f.hitFlash2 = 0.2;
  } else {
    f.hp1 = Math.max(0, f.hp1 - dmg);
    f.hitFlash1 = 0.2;
  }

  const knock = defender.position.clone().sub(attacker.position).setY(0).normalize().multiplyScalar(blocked ? 0.35 : dodged ? 0.8 : heavy ? 3.8 : 1.8);
  defender.userData.vel.copy(knock);
  playSfx(blocked ? 'post' : 'hit');
  spawnParticles(defender.position, blocked ? '#9edcf4' : dodged ? '#58c8ff' : '#ff4d4d', blocked || dodged ? 4 : 8);
  game.crowdExcite = Math.min(1.8, game.crowdExcite + 0.35);

  if (f.hp1 <= 0 || f.hp2 <= 0 || f.bal1 <= 0 || f.bal2 <= 0) {
    f.ended = true;
    const p1lost = f.hp1 <= 0 || f.bal1 <= 0;
    const winner = p1lost ? f.p2 : f.p1;
    const loser = p1lost ? f.p1 : f.p2;
    loser.userData.downTimer = 2.2;
    f.p1.userData.stick.visible = true;
    f.p2.userData.stick.visible = true;
    if (state.penalties && game.mode === '5v5') {
      f.p1.userData.penTimer = 14;
      f.p2.userData.penTimer = 14;
      game.pim[0] += 5; game.pim[1] += 5;
      benchHuman();
    }
    game.fightCooldown = 4.0;
    showBanner('TAKEDOWN!', `${winner.userData.info.name.toUpperCase()} WINS THE FIGHT · 5:00 FIGHTING MAJOR`, 1.7);
    speakComm(
      `Big right hand! ${winner.userData.info.name} takes down ${loser.userData.info.name} and the crowd erupts!`,
      true
    );
    setTimeout(() => {
      if (game && game.fight === f) game.fight = null;
    }, 1300);
  }
}

function benchHuman() { // penalized human hands control to nearest skater still on the ice
  if (!game.human || game.human.userData.penTimer <= 0) return;
  const m = game.players.filter(q => q.userData.side === 0 && !q.userData.goalie && q.userData.penTimer <= 0)
    .sort((a, b) => a.position.distanceTo(game.puck.position) - b.position.distanceTo(game.puck.position))[0];
  if (m) game.human = m;
}

/* ---------- ACTIONS: SHOOT, CHECK, PASS, POKE, DEKE ---------- */
function applyBodyCheck(checker, opp) {
  const rel = checker.userData.vel.clone().sub(opp.userData.vel).length();
  const impact = rel * ((checker.userData.info.chk || 85) / 85) * (checker.userData.custom && checker.userData.custom.weight ? checker.userData.custom.weight / 200 : 1);
  const push = opp.position.clone().sub(checker.position).setY(0).normalize();
  if (impact < 3.2) { // rub-out: shoves, no knockdown
    opp.userData.vel.addScaledVector(push, 2.5);
    if (game.carrier === opp && Math.random() < 0.4) { game.carrier = null; game.puckVel.copy(push.clone().multiplyScalar(2)); opp.userData.pickupCd = 0.5; }
    playSfx('hit');
    return;
  }
  opp.userData.downTimer = Math.min(2.2, 0.8 + impact * 0.09);
  pstat(checker, 'h');
  if (impact > 8.5) emitHighlight('hit', `BIG HIT · ${checker.userData.info.name}`);
  opp.userData.pickupCd = 0.9;
  opp.userData.vel.copy(push.multiplyScalar(Math.min(9, 3 + impact * 0.55)));
  if (state.injuries && impact > 7 && Math.random() < 0.012) injure(opp);
  if (state.penalties && game.mode === '5v5' && impact > 6 && (Math.abs(opp.position.z) > 8.2 || Math.abs(opp.position.x) > 17.8) && Math.random() < 0.3) callPenalty(checker, 'BOARDING');
  game.hits[checker.userData.side]++;
  game.crowdExcite = 1.0;

  if (game.carrier === opp) {
    game.carrier = null;
    const fwd = new THREE.Vector3(Math.sin(checker.rotation.y), 0, Math.cos(checker.rotation.y));
    game.puckVel.copy(fwd.multiplyScalar(3.5));
    speakComm(`Huge open-ice hit by ${checker.userData.info.name}! Puck is loose!`);
  } else {
    speakComm(`Heavy body check delivered by ${checker.userData.info.name}!`);
    if (
      state.penalties &&
      game.mode === '5v5' &&
      opp.position.distanceTo(game.puck.position) > 2.6 &&
      Math.random() < 0.42
    ) {
      callPenalty(checker, ['INTERFERENCE', 'BOARDING', 'CHARGING', 'ROUGHING'][Math.floor(Math.random() * 4)]);
    }
  }
  playSfx('hit');
  spawnParticles(opp.position, '#ffc82e', 10);
  playRoar(0.8);
}

export function triggerShoot(power = 1, who = null) {
  if (!game || game.over || game.paused) return;
  if (game.fight && !who) {
    throwPunch(game.fight.p1, game.fight.p2, true);
    return;
  }

  const p = who || game.human;
  const side = p.userData.side, sdir = side === 0 ? 1 : -1, rin = who ? game.remote || {} : null;
  if (game.carrier === p) {
    game.carrier = null;
    p.userData.pickupCd = 0.35;
    p.userData.shotAnim = 0.35;
    const isOneTimer = game.oneTimerWindow > 0;
    const back = rin ? !!rin.b : !!keys.b;
    const kind = isOneTimer ? 'ONE-TIMER' : back ? 'BACKHAND' : power < 0.28 ? 'SNAPSHOT' : power < 0.62 ? 'WRIST SHOT' : 'SLAP SHOT';
    const spd = (15.5 + power * 11.5) * (isOneTimer ? 1.25 : 1) * (back ? 0.85 : 1);
    const keyboardAim = rin ? clamp(rin.z || 0, -1, 1) : (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const target = !rin && game.aimHasPointer
      ? game.aimPoint.clone()
      : new THREE.Vector3(sdir * 17.45, 0.08, p.position.z + keyboardAim * 5.5);
    // Aim toward the selected point, with a slight lead and controllable elevation.
    // Accuracy: better shooters and snap/wrist shots scatter less than full slappers.
    const acc0 = (1 - (p.userData.info.sht || 85) / 110) * (0.35 + power * 0.9) * (isOneTimer ? 1.3 : 1);
    target.z += (Math.random() - 0.5) * acc0 * 2.2;
    const vec = new THREE.Vector3(target.x - p.position.x, 0, target.z - p.position.z).normalize();
    game.puck.position.set(p.position.x + vec.x * 0.62, 0.08, p.position.z + vec.z * 0.62);
    game.puckVel.copy(vec.multiplyScalar(spd));
    const lift = (rin ? rin.l : keys.alt) ? 3.8 : (1.0 + power * 1.9);
    game.puckVel.y = isOneTimer ? 2.4 : lift;
    game.shotLive = { side, shooter: p, oneTimer: isOneTimer, kind, t: 0 };
    pstat(p, 's');
    game.lastTouch = p;
    game.shotOriginX = p.position.x;
    game.icingEligible = sdir * p.position.x < 0 && game.pp[1 - side] <= 0;
    playSfx('shot');
    $('gameStatus').textContent = 'SHOT: ' + kind;
    spawnParticles(game.puck.position, '#58c8ff', isOneTimer ? 10 : 5);
  } else if (p.userData.downTimer <= 0 && p.userData.checkTimer <= 0) {
    const dir = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y));
    p.userData.vel.addScaledVector(dir, 7.2);
    p.userData.checkTimer = 0.3;
    for (const opp of game.players) {
      if (
        opp.userData.side !== side &&
        !opp.userData.goalie &&
        opp.userData.downTimer <= 0 &&
        opp.position.distanceTo(p.position) < 1.65
      ) {
        applyBodyCheck(p, opp);
        p.userData.checkTimer = 0;
        break;
      }
    }
  }
  if (!who) { game.shotCharge = 0; game.charging = false; }
}

export function triggerPassOrPoke(saucer = false, who = null) {
  if (!game || game.over || game.paused) return;
  if (game.fight && !who) {
    throwPunch(game.fight.p1, game.fight.p2);
    return;
  }

  const p = who || game.human;
  const side = p.userData.side;
  if (game.faceoff > 0) { faceoffPress(side); return; }

  if (game.carrier === p) {
    const mates = game.players.filter(q => q.userData.side === side && !q.userData.goalie && q.userData.penTimer <= 0 && q !== p);
    if (!mates.length) return;
    const facing = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y));
    mates.sort((a, b) => {
      const da = a.position.clone().sub(p.position).normalize().dot(facing);
      const db = b.position.clone().sub(p.position).normalize().dot(facing);
      return db - da;
    });
    const tgt = mates[0];
    const dir = tgt.position.clone().sub(p.position).normalize();
    game.carrier = null;
    p.userData.pickupCd = 0.3;
    p.userData.shotAnim = 0.22;
    game.puckVel.copy(dir.multiplyScalar(saucer ? 13.0 : 15.0));
    if (saucer) game.puckVel.y = 4.2; // saucer pass lifts over sticks
    game.passTarget = tgt;
    if (side === 0) game.human = tgt; else game.human2 = tgt;
    game.oneTimerWindow = 0.55;
    playSfx('pass');
  } else if (p.userData.downTimer <= 0) {
    if (p.userData.pokeTimer > 0) return;
    p.userData.pokeTimer = 0.3;
    const car = game.carrier;
    const dCar = car ? car.position.distanceTo(p.position) : 99;
    if (car && car.userData.side !== side && dCar < 2.2) {
      // Angle matters: front-on pokes work, reaching from behind mostly doesn't.
      const toMe = p.position.clone().sub(car.position).setY(0).normalize();
      const facing = new THREE.Vector3(Math.sin(car.rotation.y), 0, Math.cos(car.rotation.y));
      const front = toMe.dot(facing);
      const chance = (saucer ? 0.5 : front > 0.3 ? 0.68 : front > -0.3 ? 0.48 : 0.22) * (0.85 + (p.userData.info.chk || 85) / 600);
      if (Math.random() < chance) {
        car.userData.pickupCd = 0.75;
        if (saucer) { game.carrier = null; game.puckVel.set((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3); $('gameStatus').textContent = 'STICK LIFT'; }
        else { game.carrier = p; game.lastTouch = p; game.puckVel.set(0, 0, 0); $('gameStatus').textContent = 'POKE CHECK'; }
        playSfx('pass');
        spawnParticles(game.puck.position, '#58c8ff', 5);
      } else if (!saucer && dCar < 1.1 && state.penalties && game.mode === '5v5' && Math.random() < 0.2) {
        car.userData.downTimer = 0.9;
        callPenalty(p, 'TRIPPING');
      } else $('gameStatus').textContent = saucer ? 'STICK LIFT MISSED' : 'POKE MISSED';
    } else if (!car && game.puck.position.distanceTo(p.position) < 2.1) {
      game.carrier = p;
      game.lastTouch = p;
      game.puckVel.set(0, 0, 0);
      playSfx('pass');
    }
  }
}

export function triggerDeke(who = null) {
  const p = who || (game && game.human);
  if (!game || game.over || game.paused || game.carrier !== p) return;
  p.userData.dekeTimer = 0.35;
  const sideVec = new THREE.Vector3(Math.cos(p.rotation.y), 0, -Math.sin(p.rotation.y));
  p.userData.vel.addScaledVector(sideVec, (Math.random() > 0.5 ? 1 : -1) * 5.8);
  spawnParticles(p.position, '#ffffff', 4);
}

export function switchSkater(side = 0) {
  const cur = side === 0 ? game && game.human : game && game.human2;
  if (!game || game.over || !cur || game.carrier === cur) return;
  const mates = game.players.filter(p => p.userData.side === side && !p.userData.goalie && p !== cur);
  if (!mates.length) return;
  mates.sort((a, b) => a.position.distanceTo(game.puck.position) - b.position.distanceTo(game.puck.position));
  if (side === 0) game.human = mates[0]; else game.human2 = mates[0];
  updatePlayerHud();
}


/* ---------- PHASE 2/3 SYSTEMS: skating, boards, goalies, contacts, faceoffs ---------- */

// Momentum skating: acceleration with diminishing returns, speed-dependent turn radius,
// hockey stops when reversing hard, and backwards skating (slower, facing up-ice).
function skate(p, dx, dz, dt, o = {}) {
  const u = p.userData, v = u.vel;
  const spd = Math.hypot(v.x, v.z);
  const agi = (u.info.agi || u.info.spd || 85) / 86, pace = (u.info.spd || 85) / 86;
  u.stopping = false;
  if (dx || dz) {
    const max = (o.max || 6.2) * (o.back ? 0.72 : 1);
    const cos = spd > 0.4 ? (v.x * dx + v.z * dz) / spd : 1;
    if (cos < -0.4 && spd > 3.4 && !o.back) { // hockey stop: dig both edges in
      u.stopping = true;
      u.stopSide = Math.sign(v.x * dz - v.z * dx) || 1;
      const ns = Math.max(0, spd - 15 * dt);
      v.multiplyScalar(spd ? ns / spd : 0);
      if (game.stopSfxCd <= 0 && u.downTimer <= 0) {
        game.stopSfxCd = 0.35;
        spawnParticles(p.position, '#e9f6ff', 9);
        if (p === game.human) playSfx('pass');
      }
      return;
    }
    let cur = spd > 0.4 ? Math.atan2(v.x, v.z) : Math.atan2(dx, dz);
    const want = Math.atan2(dx, dz);
    const rate = (o.ai ? 4.8 : 5.6) * agi * (1.35 - Math.min(1, spd / 8.5) * 0.75); // rad/s, tighter when slow
    const turn = clamp(angWrap(want - cur), -rate * dt, rate * dt);
    cur += turn;
    u.lean = (u.lean || 0) + (clamp(-(turn / dt) * spd * 0.035, -0.4, 0.4) - (u.lean || 0)) * Math.min(1, dt * 7);
    const a = (o.accel || 7.5) * pace;
    let ns = spd < max ? spd + a * (1 - (spd / max) * 0.55) * dt : spd - 4 * dt;
    if (Math.abs(turn) > rate * dt * 0.9) ns -= spd * 0.25 * dt; // bleed speed in a hard turn
    ns = Math.max(0, ns);
    v.set(Math.sin(cur) * ns, 0, Math.cos(cur) * ns);
  } else {
    v.multiplyScalar(Math.pow(0.978, dt * 60)); // glide
    u.lean = (u.lean || 0) * Math.pow(0.85, dt * 60);
  }
}

// Rounded-rectangle boards. Returns true on contact. rest = restitution of the normal component.
function boardCollide(pos, vel, m, rest = 0.15) {
  const R = RINK.R, cx = RINK.X - R, cz = RINK.Z - R;
  let hit = false;
  if (Math.abs(pos.x) > cx && Math.abs(pos.z) > cz) {
    const ox = Math.sign(pos.x) * cx, oz = Math.sign(pos.z) * cz;
    const nx = pos.x - ox, nz = pos.z - oz, d = Math.hypot(nx, nz);
    if (d > R - m) {
      const ux = nx / d, uz = nz / d;
      pos.x = ox + ux * (R - m); pos.z = oz + uz * (R - m);
      const vn = vel.x * ux + vel.z * uz;
      if (vn > 0) { vel.x -= (1 + rest) * vn * ux; vel.z -= (1 + rest) * vn * uz; hit = vn > 1.5; }
    }
  } else {
    if (Math.abs(pos.x) > RINK.X - m) { pos.x = Math.sign(pos.x) * (RINK.X - m); if (vel.x * Math.sign(pos.x) > 0) { hit = Math.abs(vel.x) > 1.5; vel.x *= -rest; } }
    if (Math.abs(pos.z) > RINK.Z - m) { pos.z = Math.sign(pos.z) * (RINK.Z - m); if (vel.z * Math.sign(pos.z) > 0) { hit = Math.abs(vel.z) > 1.5; vel.z *= -rest; } }
  }
  return hit;
}

// Bodies don't pass through each other; goalies hold their ground in the crease.
function separateSkaters() {
  const P = game.players;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], b = P[j];
    if (a.userData.penTimer > 0 || b.userData.penTimer > 0) continue;
    const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z, d = Math.hypot(dx, dz);
    const min = a.userData.goalie || b.userData.goalie ? 0.75 : 0.62;
    if (d > 0 && d < min) {
      const push = (min - d) / d;
      const wa = a.userData.goalie ? 0 : b.userData.goalie ? 1 : 0.5, wb = 1 - wa;
      a.position.x -= dx * push * wa; a.position.z -= dz * push * wa;
      b.position.x += dx * push * wb; b.position.z += dz * push * wb;
    }
  }
}

// Goalie brain: cut the angle on the puck, hug the post when it's below the goal line,
// limited post-to-post speed, drop into the butterfly on shots and in-tight plays.
function goalieAI(p, dt) {
  const u = p.userData, s = u.side, dir = s === 0 ? 1 : -1, gx = s === 0 ? -17.45 : 17.45;
  const P = game.puck.position;
  const rating = u.info.ovr || 85;
  let tx, tz;
  if (dir * (P.x - gx) < 0.25) { tx = gx + dir * 0.3; tz = Math.sign(P.z || 1) * 0.8; }
  else {
    const dx = P.x - gx, dz = P.z, dist = Math.hypot(dx, dz) || 1;
    const depth = clamp(dist * 0.085, 0.3, 1.0);
    tx = gx + (dx / dist) * depth; tz = (dz / dist) * depth;
  }
  const lat = (2.4 + (rating - 75) * 0.09) * (s === 1 ? 0.85 + 0.15 * diffMult() : 1);
  const b = u.butterfly || 0;
  p.position.x += clamp(tx - p.position.x, -lat * dt, lat * dt);
  p.position.z += clamp(tz - p.position.z, -lat * (1 - b * 0.35) * dt, lat * (1 - b * 0.35) * dt);
  const shot = game.shotLive && game.shotLive.side !== s;
  const car = game.carrier;
  const tight = car && car.userData.side !== s && Math.hypot(car.position.x - gx, car.position.z) < 3.2;
  u.butterfly = b + ((shot || tight ? 1 : 0) - b) * Math.min(1, dt * (shot ? 16 : 5));
  const face = Math.atan2(P.x - p.position.x, P.z - p.position.z);
  p.rotation.y += clamp(angWrap(face - p.rotation.y), -8 * dt, 8 * dt);
}

function animateGoalie(p, dt, t) {
  const u = p.userData, b = u.butterfly || 0;
  p.position.y = -0.18 * b;
  p.rotation.x = 0.08 * b; p.rotation.z = 0;
  u.legs[0].rotation.set(-0.15 * b, 0, -1.0 * b);
  u.legs[1].rotation.set(-0.15 * b, 0, 1.0 * b);
  let a0 = -0.75, a1 = -0.6;
  if (u.saveTimer > 0) {
    if (u.saveKind === 'glove') a0 = -2.3;
    else if (u.saveKind === 'blocker') a1 = -1.7;
    else { u.legs[0].rotation.z = -1.35; u.legs[1].rotation.z = 1.35; }
  }
  u.arms[0].rotation.x += (a0 - u.arms[0].rotation.x) * Math.min(1, dt * 18);
  u.arms[1].rotation.x += (a1 - u.arms[1].rotation.x) * Math.min(1, dt * 18);
  u.stick.rotation.x = 0.35 + b * 0.25;
}

function freezePuck(g, label) {
  const s = g.userData.side, P = game.puck.position;
  game.carrier = null; game.passTarget = null; game.puckVel.set(0, 0, 0); game.shotLive = null;
  P.set(g.position.x + (s === 0 ? 0.4 : -0.4), 0.05, g.position.z);
  if (game.mode !== '5v5') { // practice / shootout: no whistles, puck goes back to you
    game.lockPuck = 0.9;
    if (game.mode === 'shootout') game.time = Math.min(game.time, 0.6);
    return;
  }
  playSfx('whistle');
  game.refs.forEach(r => (r.userData.callTimer = 1.0));
  game.stoppageTimer = 1.3;
  game.pendingStoppage = { x: s === 0 ? -13.5 : 13.5, z: P.z > 0 ? 5.2 : -5.2, lbl: label + ' · ZONE DRAW' };
  $('gameStatus').textContent = label;
}

// Returns true if the goalie handled the puck this step.
function goalieSave(g) {
  const u = g.userData, s = u.side, sl = game.shotLive, P = game.puck.position;
  const dir = s === 0 ? 1 : -1;
  if (!sl) { // loose puck at the goalie's feet: cover it
    if (!game.carrier && game.puckVel.length() < 2.5 && P.distanceTo(g.position) < 0.6 && !(game.lockPuck > 0)) { u.saveTimer = 0.4; u.saveKind = 'pad'; freezePuck(g, 'GOALIE COVERS'); return true; }
    return false;
  }
  if (sl.side === s || u.faced === sl) return false;
  const ahead = dir * (P.x - g.position.x);
  if (ahead > 0.5 || ahead < -0.7) return false;
  u.faced = sl;
  const gx = s === 0 ? -17.45 : 17.45;
  const tHit = (gx - P.x) / (game.puckVel.x || 1e-3);
  const zAtLine = P.z + game.puckVel.z * Math.max(0, tHit), yAtLine = P.y + game.puckVel.y * Math.max(0, tHit) - 4.9 * Math.max(0, tHit) ** 2;
  const onNet = tHit > 0 && Math.abs(zAtLine) < 0.92 && yAtLine < 1.08;
  const dz = Math.abs(P.z - g.position.z), hgt = P.y, b = u.butterfly || 0;
  const reach = 0.42 + (hgt < 0.45 ? b * 0.45 : hgt > 0.75 ? 0.38 : 0.24);
  if (!onNet && dz > reach) return false;
  if (dz > reach + 0.38) return false; // beaten clean
  const rating = u.info.ovr || 85, spdN = Math.min(1, game.puckVel.length() / 32);
  let pSave = 0.8 + (rating - 85) * 0.022 - spdN * 0.22 - (sl.oneTimer ? 0.2 : 0) - (sl.deflected ? 0.24 : 0) - (sl.screened ? 0.12 : 0) + (1 - dz / (reach + 0.38)) * 0.42;
  if (s === 1) pSave *= 0.84 + 0.16 * diffMult();
  if (Math.random() > pSave) return false;
  game.saves = game.saves || [0, 0];
  if (onNet) { game.sog[sl.side]++; game.saves[s]++; }
  u.saveTimer = 0.5;
  const gloveSide = (P.z - g.position.z) * dir < 0;
  u.saveKind = hgt < 0.45 ? 'pad' : gloveSide ? 'glove' : 'blocker';
  game.shotLive = null;
  game.crowdExcite = Math.max(game.crowdExcite, 0.7);
  spawnParticles(P, '#ffffff', 6);
  if (u.saveKind === 'glove' && hgt > 0.55 && Math.random() < 0.65) { playSfx('pass'); emitHighlight('save', `GLOVE SAVE · ${u.info.name}`); freezePuck(g, 'GLOVE SAVE'); if (Math.random() < 0.5) speakComm(`Glove save by ${u.info.name}!`); return true; }
  const ctrl = clamp((rating - 75) / 22, 0, 1);
  const out = game.puckVel.length() * (0.18 + (1 - ctrl) * 0.22);
  const side = Math.sign(P.z - g.position.z) || (Math.random() < 0.5 ? -1 : 1);
  game.puckVel.set(dir * out * (0.6 + Math.random() * 0.4), u.saveKind === 'pad' ? 0.3 : 1.0, side * out * (0.5 + Math.random()));
  P.x = g.position.x + dir * 0.55;
  game.lastTouch = g;
  playSfx('hit');
  $('gameStatus').textContent = `${u.saveKind.toUpperCase()} SAVE · ${u.info.name}`;
  if (Math.random() < 0.35) speakComm(`${u.saveKind === 'pad' ? 'Pad' : 'Blocker'} save by ${u.info.name}, rebound is loose!`);
  return true;
}

// Shots in flight: blocked by defenders in the lane, tipped by teammates' sticks, screened by traffic.
function shotContacts() {
  const sl = game.shotLive, P = game.puck.position;
  if (P.y > 1.4) return;
  const netX = sl.side === 0 ? 17.45 : -17.45;
  for (const q of game.players) {
    const u = q.userData;
    if (u.goalie || q === sl.shooter || u.downTimer > 0 || u.penTimer > 0 || (sl.touched && sl.touched.has(q))) continue;
    const dBody = Math.hypot(P.x - q.position.x, P.z - q.position.z);
    const bx = q.position.x + Math.sin(q.rotation.y) * 0.55, bz = q.position.z + Math.cos(q.rotation.y) * 0.55;
    const dBlade = Math.hypot(P.x - bx, P.z - bz);
    if (dBody > 0.9 && dBlade > 0.6) continue;
    sl.touched = sl.touched || new Set(); sl.touched.add(q);
    if (u.side !== sl.side) {
      const blocking = q === game.human ? !!keys.shift : Math.random() < (u.role === 'defense' ? 0.5 : 0.25);
      if (dBody < 0.5 && blocking) {
        game.puckVel.set(-game.puckVel.x * 0.18, 0.3, (Math.random() - 0.5) * 5);
        game.blocks[u.side]++;
        game.shotLive = null;
        game.lastTouch = q;
        u.vel.multiplyScalar(0.3);
        playSfx('hit'); spawnParticles(P, '#ffc82e', 6);
        game.crowdExcite = Math.max(game.crowdExcite, 0.8);
        $('gameStatus').textContent = `BLOCKED · ${u.info.name}`;
        if (Math.random() < 0.4) speakComm(`${u.info.name} gets in the lane and blocks it!`);
        return;
      }
      if (Math.abs(P.x - netX) < 6) sl.screened = true;
    } else if (dBlade < 0.5 && Math.abs(P.x - netX) < 7.5 && Math.random() < 0.45) {
      const sp = game.puckVel.length() * 0.88;
      const tz = (Math.random() - 0.5) * 1.8;
      const d = new THREE.Vector3(netX - P.x, 0, tz - P.z).normalize();
      game.puckVel.set(d.x * sp, 0.2 + Math.random() * 1.2, d.z * sp);
      sl.deflected = true;
      game.prevTouch = sl.shooter; game.lastTouch = q;
      playSfx('post');
      $('gameStatus').textContent = `TIPPED · ${u.info.name}`;
      return;
    }
  }
}

// Faceoffs: wait for the drop, then win the draw with Space/F before the CPU centre reacts.
function armFaceoff() {
  game.fo = { wait: 0.6 + Math.random() * 1.1, dropped: false, t: 0, ai: Math.max(0.14, (0.3 + Math.random() * 0.2) / diffMult()) };
  game.puck.position.y = 1.2;
  return game.fo;
}
export function faceoffPress(side = 0) {
  if (!game || game.faceoff <= 0 || game.paused) return false;
  const fo = game.fo || armFaceoff();
  if (!fo.dropped) resolveFaceoff(side !== 0, 'TOO EARLY — WAIT FOR THE DROP');
  else resolveFaceoff(side === 0, `WON IN ${fo.t.toFixed(2)}s`);
  return true;
}
function resolveFaceoff(win, why) {
  game.faceoff = 0;
  game.puck.position.y = 0.05;
  const aiC = game.players.find(p => p.userData.side === 1 && !p.userData.goalie && p.userData.penTimer <= 0);
  game.carrier = win ? game.human : game.human2 || aiC || game.human;
  game.lastTouch = game.carrier;
  game.fow[win ? 0 : 1]++;
  playSfx('shot');
  $('gameStatus').textContent = `FACEOFF ${win ? 'WON' : 'LOST'} · ${why}`;
}

function callPenalty(p, type, mins = 2) {
  const u = p.userData;
  u.penTimer = mins === 5 ? 14 : 18;
  game.pim[u.side] += mins;
  benchHuman();
  game.pp[1 - u.side] = u.penTimer;
  game.refs.forEach(r => (r.userData.callTimer = 1.4));
  playSfx('whistle');
  showBanner('PENALTY', `${u.info.name.toUpperCase()} · ${mins}:00 ${type}`, 1.4);
  speakComm(`${u.info.name} goes to the box for ${type.toLowerCase()}.`, true);
}

// Injuries (Match Setup → Injuries): hurt player leaves, the team's extra skater takes the spot.
function injure(p) {
  const u = p.userData;
  if (u.goalie || u.injured || u.custom) return;
  u.injured = true;
  game.injuries.push(u.info.name);
  const team = u.side === 0 ? TM[state.home] : TM[state.away];
  const onIce = new Set(game.players.map(q => q.userData.info.name));
  const sub = team.roster.find(r => r.pos !== 'G' && !onIce.has(r.name) && !game.injuries.includes(r.name));
  showBanner('INJURY', `${u.info.name.toUpperCase()} IS HURT ON THE PLAY`, 1.6);
  speakComm(`${u.info.name} is slow to get up and heads down the tunnel.`, true);
  if (!sub) { u.downTimer = 3.5; return; }
  const n = createSkater(team, sub, false, null, u.side === 1);
  Object.assign(n.userData, { side: u.side, role: u.role, homePos: u.homePos });
  n.position.set(0, 0, u.side === 0 ? -9 : 9);
  n.rotation.y = p.rotation.y;
  const i = game.players.indexOf(p);
  game.players[i] = n;
  releasePlayer(p); engine.scene.remove(p);
  if (game.human === p) game.human = n;
  if (game.carrier === p) game.carrier = null;
  if (game.passTarget === p) game.passTarget = null;
  if (game.lastTouch === p) game.lastTouch = n;
}

function laneClear(from, to, side) {
  const ax = from.position.x, az = from.position.z, bx = to.position.x - ax, bz = to.position.z - az, L2 = bx * bx + bz * bz || 1;
  return !game.players.some(o => {
    if (o.userData.side === side || o.userData.goalie || o.userData.downTimer > 0) return false;
    const t = clamp(((o.position.x - ax) * bx + (o.position.z - az) * bz) / L2, 0, 1);
    return Math.hypot(ax + bx * t - o.position.x, az + bz * t - o.position.z) < 0.85;
  });
}


/* ---------- PHASE 4: pregame show, highlights, three stars ---------- */
function pgCard(kicker, title, rows) {
  let el = document.getElementById('pgCard');
  if (!el) { el = document.createElement('div'); el.id = 'pgCard'; $('gameWrap').append(el); }
  el.innerHTML = `<div class="pg-brand">CHEL <strong>27</strong> <span>LIVE / ARENA NETWORK</span></div><small>${kicker}</small><b>${title}</b>${rows ? `<div class="pg-rows">${rows}</div>` : ''}<em>Press Space / Enter to skip</em>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
}
const pgRows = T => getLineup(T).map((p, i) => `<span><i>${['C', 'LW', 'RW', 'LD', 'RD'][i]}</i>#${p.num} ${p.name}</span>`).join('');

// Pregame light show: arena goes dark, team-coloured beams sweep the ice and crowd, strobes on every cut, lights blaze up for puck drop.
function pregameLights(pg) {
  if (!engine || !engine.entranceLights) return;
  const t = pg.t, H = TM[state.home], A = TM[state.away];
  const up = t < 10 ? 0 : Math.min(1, (t - 10) / 3);            // 0 = dark show, 1 = full house lights
  const dark = 0.12 + 0.88 * up;
  if (engine.hemi) engine.hemi.intensity = 0.95 * dark;
  if (engine.mainLight) engine.mainLight.intensity = 1.1 * dark;
  if (engine.rimLight) engine.rimLight.intensity = 0.65 * dark;
  const flash = state.reduceFlash ? 0 : Math.max(0, 1 - ((t % 3) / 0.65));               // strobe on each stage cut
  const cols = [H.c, A.c, H.d || H.c, A.d || A.c, 0xffffff, 0xffffff];
  engine.entranceLights.forEach((light, i) => {
    const sweep = t * 0.9 + i * 1.1;
    light.target.position.set(Math.sin(sweep) * 16, 0, Math.cos(sweep * 0.8) * 7);
    light.color.set(i < 4 ? cols[i] : 0xffffff);
    light.intensity = (1 - up) * (7 + flash * 10) + (i >= 4 ? 0 : 0);
    const bm = engine.beams[i];
    if (bm) {
      bm.cone.visible = up < 1;
      bm.cone.position.copy(light.position);
      bm.cone.lookAt(light.target.position);
      bm.cone.rotateX(Math.PI / 2);                              // cone axis (-Y) -> along look direction
      bm.cone.material.color.copy(light.color);
      bm.cone.material.opacity = (1 - up) * (0.16 + flash * 0.2);
    }
  });
  if (engine.iceWash) { engine.iceWash.color.set(Math.floor(t * 2) % 2 ? H.c : A.c); engine.iceWash.intensity = (1 - up) * (1.2 + flash * 3); }
}
function pregameLightsOff() {
  if (!engine) return;
  if (engine.hemi) engine.hemi.intensity = 0.95;
  if (engine.mainLight) engine.mainLight.intensity = 1.1;
  if (engine.rimLight) engine.rimLight.intensity = 0.65;
  if (engine.entranceLights) engine.entranceLights.forEach(l => { l.intensity = 0; });
  if (engine.beams) engine.beams.forEach(b => { b.cone.visible = false; });
  if (engine.iceWash) { engine.iceWash.intensity = 0; engine.iceWash.color.set(0x58c8ff); }
}
function updatePregame(dt) {
  const pg = game.pregame;
  pg.t += dt;
  pregameLights(pg);
  const H = TM[state.home], A = TM[state.away], ar = ARENAS[state.arena] || {};
  const st = pg.t < 3 ? 0 : pg.t < 6 ? 1 : pg.t < 9 ? 2 : pg.t < 11 ? 3 : 4;
  if (st !== pg.stage) {
    pg.stage = st; pg.cut = st > 0 && st < 4;
    if (st > 0) playHit();
    if (st === 0) { pgCard(`Live from ${ar.name || 'the arena'}`, `${A.full} at ${H.full}`); playRoar(2.5); playEntrance(13); speakComm(`Good evening and welcome to ${ar.name || 'the arena'}! ${A.full} visit ${H.full} tonight.`, true); }
    if (st === 1) pgCard(`${A.city} · Starting lineup`, A.name, pgRows(A));
    if (st === 2) { pgCard(`${H.city} · Starting lineup`, H.name, pgRows(H)); playRoar(3); }
    if (st === 3) {
      const hg = H.roster.find(p => p.pos === 'G'), ag = A.roster.find(p => p.pos === 'G');
      pgCard('Starting goaltenders', 'Between the pipes', `<span><i>${H.a}</i>#${hg.num} ${hg.name} · ${hg.ovr}</span><span><i>${A.a}</i>#${ag.num} ${ag.name} · ${ag.ovr}</span>`);
    }
    if (st === 4) { const el = document.getElementById('pgCard'); if (el) el.classList.remove('on'); }
  }
  if (pg.t >= pg.dur) endPregame();
}
function endPregame() {
  if (!game || !game.pregame) return;
  game.pregame = null;
  stopArenaMusic();
  pregameLightsOff();
  game.introTimer = Math.min(game.introTimer, 1.2);
  const el = document.getElementById('pgCard'); if (el) el.classList.remove('on');
  armFaceoff();
  showBanner('FACEOFF', 'WAIT FOR THE DROP — THEN SPACE OR F', 1.05);
  showLower();
}
export function skipPregame() { if (game && game.pregame) { endPregame(); return true; } return false; }

function pstat(p, k) { const n = p.userData.info.name; const r = (game.pstats[n] = game.pstats[n] || { s: 0, h: 0, side: p.userData.side }); r[k]++; }

function emitHighlight(kind, label) {
  if (!onHighlight || !game || game.replayMode || game.replayBuf.length < 30) return;
  const buf = game.replayBuf, r2 = v => Math.round(v * 100) / 100;
  const frames = [], poses = [];
  for (let i = 0; i < buf.length; i += 2) {
    const f = buf[i], row = [r2(f.puck.x), r2(f.puck.y), r2(f.puck.z)];
    f.players.forEach(pl => row.push(r2(pl.pos.x), r2(pl.pos.z), r2(pl.ry)));
    frames.push(row);
    poses.push(f.players.map(p=>p.motion?[p.motion,r2(p.phase),p.overlay,r2(p.actionPhase||0)]:null));
  }
  const players = game.players.map(p => ({ side: p.userData.side, goalie: !!p.userData.goalie, name: p.userData.info.name, num: p.userData.info.num, custom: !!p.userData.custom }));
  try { onHighlight({ kind, label, date: Date.now(), home: state.home, away: state.away, score: [...game.score], period: game.period, players, frames, poses, focus: game.lastTouch ? game.players.indexOf(game.lastTouch) : -1, side: game.lastTouch ? game.lastTouch.userData.side : 0 }); } catch (e) {}
}

function threeStars() {
  const pts = new Map(), add = (n, v) => n && pts.set(n, (pts.get(n) || 0) + v);
  game.goalEvents.forEach(e => { add(e.scorer, 3); add(e.assist, 2); });
  game.players.filter(p => p.userData.goalie).forEach(g => add(g.userData.info.name, ((game.saves || [0, 0])[g.userData.side] || 0) * 0.22 - game.score[1 - g.userData.side] * 0.6));
  const top = [...pts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n], i) => `${'★'.repeat(i + 1)} ${n}`);
  return top.length ? `Three stars: ${top.join('   ')}` : 'Final Box Score';
}


/* ---------- PHASE 6: online play (host-authoritative) ---------- */
// options: { role: 'host' | 'guest', onFinal(result) }
export function startOnlineGame(opts) {
  startGame();
  if (!game) return;
  game.online = opts.role;
  game.pregame = null;
  if (opts.role === 'host') {
    game.human2 = game.players.find(p => p.userData.side === 1 && !p.userData.goalie);
    game.remote = { x: 0, z: 0 };
    game.onFinal = opts.onFinal;
  } else {
    game.remoteView = true;
    game.human = game.players.find(p => p.userData.side === 1 && !p.userData.goalie) || game.human;
  }
  armFaceoff();
}
export function setRemoteInput(r) { if (game && game.online === 'host') game.remote = r; }
export function remoteAction(a, power) {
  if (!game || game.online !== 'host' || !game.human2) return;
  const p = game.human2;
  if (game.faceoff > 0 && (a === 'shoot' || a === 'pass')) { faceoffPress(1); return; }
  if (a === 'shoot') triggerShoot(clamp(+power || 0.5, 0, 1), p);
  else if (a === 'pass') triggerPassOrPoke(false, p);
  else if (a === 'saucer') triggerPassOrPoke(true, p);
  else if (a === 'deke') triggerDeke(p);
  else if (a === 'switch') switchSkater(1);
}
const r2 = v => Math.round(v * 100) / 100;
export function netSnapshot() {
  if (!game) return null;
  const g = game, P = g.puck.position;
  const fl = p => { const u = p.userData; return (u.downTimer > 0 ? 1 : 0) | ((u.butterfly || 0) > 0.5 ? 2 : 0) | (u.stopping ? 4 : 0) | (u.back ? 8 : 0) | (u.saveTimer > 0 ? 16 : 0) | (u.shotAnim > 0 ? 32 : 0); };
  return {
    p: [r2(P.x), r2(P.y), r2(P.z)], pl: g.players.map(p => [r2(p.position.x), r2(p.position.z), r2(p.rotation.y), fl(p)]),
    sc: g.score, sog: g.sog, t: r2(g.time), per: g.period, ov: g.over, fo: g.faceoff > 0, h2: g.players.indexOf(g.human2), car: g.players.indexOf(g.carrier),
    gt: g.goalTimer > 0, rp: g.replayMode, pp: [Math.ceil(g.pp[0]), Math.ceil(g.pp[1])], st: $('gameStatus').textContent
  };
}
export function applySnapshot(s) {
  if (!game || !game.remoteView || !s) return;
  const g = game;
  if (s.sc[0] + s.sc[1] > g.score[0] + g.score[1]) {
    const side = s.sc[0] > g.score[0] ? 0 : 1;
    playSfx('horn'); playRoar(3); playGoalSong(TM[side === 0 ? state.home : state.away].a);
    showBanner('GOAL!', TM[side === 0 ? state.home : state.away].full, 1.8);
  }
  g.score = [...s.sc]; g.sog = [...s.sog]; g.time = s.t; g.period = s.per; g.pp = s.pp; g.faceoff = s.fo ? 1 : 0; g.goalTimer = s.gt ? 1 : 0;
  g.puck.position.set(s.p[0], s.p[1], s.p[2]);
  s.pl.forEach((d, i) => { const p = g.players[i]; if (!p) return; p.userData.net = d; });
  if (s.h2 >= 0 && g.players[s.h2]) g.human = g.players[s.h2];
  if (s.st) $('gameStatus').textContent = s.st;
  if (s.ov && !g.over) {
    g.over = true;
    const won = s.sc[1] > s.sc[0];
    showModal(won ? 'YOU WIN!' : `${TM[state.home].full} WIN`, `Final · ${TM[state.away].a} ${s.sc[1]} – ${s.sc[0]} ${TM[state.home].a}`, [['Back to Online', () => onExitToMenu && onExitToMenu('menu')]]);
  }
}
function netAnimate(dt) {
  const t = performance.now() / 1000;
  game.players.forEach(p => {
    const d = p.userData.net; if (!d) return;
    const u = p.userData, px = p.position.x, pz = p.position.z;
    p.position.x += (d[0] - px) * Math.min(1, dt * 18); p.position.z += (d[1] - pz) * Math.min(1, dt * 18);
    p.rotation.y += angWrap(d[2] - p.rotation.y) * Math.min(1, dt * 18);
    const spd = Math.hypot(p.position.x - px, p.position.z - pz) / Math.max(dt, 1e-3);
    if (u.goalie) { u.butterfly = d[3] & 2 ? 1 : 0; u.saveTimer = d[3] & 16 ? 0.2 : 0; animateGoalie(p, dt, t); return; }
    p.rotation.z = d[3] & 1 ? Math.PI / 2.3 : 0; p.position.y = d[3] & 1 ? -0.22 : 0;
    if(u.rigged){
      animateSkater(p,dt,spd,{stop:d[3]&4,back:d[3]&8,shot:d[3]&32});
      return;
    }
    animateStride(u, dt, spd);
    u.stick.rotation.x = d[3] & 32 ? -0.95 : 0.15;
  });
  game.ring.position.set(game.human.position.x, 0.02, game.human.position.z);
  game.passRing.visible = false;
  if (game.aimLine) game.aimLine.visible = game.aimMark.visible = false;
}

/* ---------- IRL HOCKEY STRATEGY AI ---------- */
function updateAI(dt) {
  const mult = diffMult();
  // Opening-player-intro lighting sequence. The arena strobes fade into normal broadcast lighting.
  if (game.introTimer > 0) {
    game.introTimer = Math.max(0, game.introTimer - dt);
    const elapsed = 5.5 - game.introTimer;
    if (engine.entranceLights) engine.entranceLights.forEach((light, i) => {
      const pulse = Math.max(0, Math.sin(elapsed * 8.5 + i * 1.55));
      light.intensity = game.introTimer > 1.1 ? pulse * 3.2 : game.introTimer * 0.6;
      light.color.setHSL((elapsed * 0.11 + i * 0.23) % 1, 0.9, 0.58);
      light.target.position.x = Math.sin(elapsed * 0.8 + i) * 8;
      light.target.position.z = Math.cos(elapsed * 0.7 + i) * 4;
    });
    if (engine.iceWash) engine.iceWash.intensity = Math.max(0, Math.sin(elapsed * 5)) * 0.65;
  } else if (engine.entranceLights) {
    engine.entranceLights.forEach(light => { light.intensity = 0; });
    if (engine.iceWash) engine.iceWash.intensity = 0;
  }
  const puckPos = game.puck.position;
  const car = game.carrier;

  const chaser = { 0: null, 1: null };
  for (const s of [0, 1]) {
    let bestD = 1e9;
    for (const q of game.players) {
      if (q.userData.side === s && !q.userData.goalie && q.userData.downTimer <= 0 && q.userData.penTimer <= 0 && (game.autopilot || q !== game.human)) {
        const d = q.position.distanceTo(puckPos);
        if (d < bestD) {
          bestD = d;
          chaser[s] = q;
        }
      }
    }
  }

  for (const p of game.players) {
    if (!game.autopilot && p === game.human && game.mode !== 'practice') continue;
    if (game.human2 && p === game.human2) continue;
    if (!game.autopilot && p === game.human && p.userData.side === 0) continue;
    const u = p.userData;
    const s = u.side;
    const dir = s === 0 ? 1 : -1;
    const bk = BOOKS[(s === 0 ? TM[state.home] : TM[state.away]).book];
    if (u.downTimer > 0) continue;
    if (u.aiCd > 0) u.aiCd -= dt;

    if (u.goalie) { goalieAI(p, dt); continue; }

    const mates = game.players.filter(q => q.userData.side === s && !q.userData.goalie && q.userData.penTimer <= 0 && q !== p);
    const opps = game.players.filter(q => q.userData.side !== s && !q.userData.goalie && q.userData.downTimer <= 0);
    let tgt = new THREE.Vector3();

    if (car === p) {
      const netX = dir * 17.45;
      const distToNet = Math.hypot(netX - p.position.x, p.position.z);
      const nearestOpp = opps.reduce((b, o) => Math.min(b, o.position.distanceTo(p.position)), 99);
      const inOZone = dir * p.position.x > 6.8;
      const inDZone = dir * p.position.x < -6.8;

      // Breakout outlet pass
      if ((inDZone || nearestOpp < 2.5) && u.aiCd <= 0 && mates.length) {
        const openMate = mates
          .filter(m => dir * m.position.x > dir * p.position.x + 1.4 && laneClear(p, m, s))
          .sort((a, b) => dir * b.position.x - dir * a.position.x)[0];
        if (openMate) {
          const passDir = openMate.position.clone().sub(p.position).normalize();
          game.carrier = null;
          u.pickupCd = 0.35;
          u.shotAnim = 0.25;
          u.aiCd = 0.7;
          game.puckVel.copy(passDir.multiplyScalar(14.0));
          game.passTarget = openMate;
          if (s === 0) game.human = openMate;
          else if (game.human2) game.human2 = openMate;
          playSfx('pass');
          continue;
        }
      }

      // Offensive zone cycle, backdoor one-timer, or slot shot
      if (inOZone && u.aiCd <= 0) {
        const slotMate = mates.find(
          m => Math.abs(m.position.z) < 3.6 && dir * m.position.x > 9.5 && Math.abs(m.position.z - p.position.z) > 2.8 && laneClear(p, m, s)
        );
        if (slotMate && Math.random() < dt * 2.4 * mult) {
          const passDir = slotMate.position.clone().sub(p.position).normalize();
          game.carrier = null;
          u.pickupCd = 0.35;
          u.shotAnim = 0.25;
          u.aiCd = 0.8;
          game.puckVel.copy(passDir.multiplyScalar(14.5));
          game.passTarget = slotMate;
          playSfx('pass');
          continue;
        }
        if (distToNet < 9.5 && Math.random() < dt * 2.6 * mult * bk.shot) {
          game.carrier = null;
          u.pickupCd = 0.4;
          u.shotAnim = 0.35;
          u.aiCd = 0.8;
          const og = game.players.find(q => q.userData.goalie && q.userData.side !== s);
          const az2 = (og && og.position.z > 0 ? -1 : 1) * (0.25 + Math.random() * 0.55) * (Math.random() < 0.8 ? 1 : -1);
          const aim = new THREE.Vector3(netX - p.position.x, 0, az2 - p.position.z).normalize();
          game.puckVel.copy(aim.multiplyScalar(16.5 + Math.random() * 5));
          game.puckVel.y = 0.6 + Math.random() * 1.6;
          game.shotLive = { side: s, shooter: p, oneTimer: false, kind: 'WRIST SHOT', t: 0 };
          pstat(p, 's');
          game.lastTouch = p;
          playSfx('shot');
          spawnParticles(game.puck.position, '#58c8ff', 5);
          continue;
        }
      }

      const attackZ = Math.abs(p.position.z) < 2.5 ? p.position.z : Math.sign(p.position.z) * 2.4;
      tgt.set(dir * 13.2, 0, attackZ);
    } else if (car && car.userData.side === s) {
      // 2-1-2 Offensive Cycle & Blue Line Hold
      const carInOZone = dir * car.position.x > 6.0;
      if (u.role === 'defense') {
        const sideZ = p.userData.homePos.z > 0 ? 4.4 : -4.4;
        tgt.set(carInOZone ? dir * 6.6 : dir * -6.0, 0, sideZ);
      } else if (u.role === 'center') {
        tgt.set(carInOZone ? dir * 13.5 : dir * 2.5, 0, 0);
      } else {
        const weakZ = car.position.z > 0 ? -4.8 : 4.8;
        tgt.set(carInOZone ? dir * 14.0 : dir * 5.5, 0, u.info.num % 2 ? weakZ : -weakZ * 0.7);
      }
    } else {
      // Box+1 Defensive Coverage
      const puckInDZone = dir * puckPos.x < -6.0;
      if (p === chaser[s]) {
        tgt.copy(puckPos);
        if (car && car.userData.side !== s && p.position.distanceTo(car.position) < 1.4 && u.aiCd <= 0) {
          u.aiCd = 1.1;
          if (u.vel.length() > 3.0 && car.userData.downTimer <= 0 && Math.random() < 0.16 * mult * ((u.info.chk || 85) / 85)) applyBodyCheck(p, car);
          else if (Math.random() < 0.45 * mult) {
            u.pokeTimer = 0.28;
            car.userData.pickupCd = 0.5;
            game.carrier = null;
            game.puckVel.set((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6);
            playSfx('pass');
          }
        }
      } else if (u.role === 'defense') {
        const slotX = dir * -13.8;
        const slotZ = THREE.MathUtils.clamp(puckPos.z * 0.35, -2.6, 2.6) + (u.homePos.z > 0 ? 1.3 : -1.3);
        tgt.set(puckInDZone ? slotX : dir * -7.2, 0, slotZ);
      } else {
        const laneZ = u.homePos.z > 0 ? 3.4 : -3.4;
        tgt.set(puckInDZone ? dir * -9.4 : puckPos.x * 0.4, 0, laneZ);
      }
    }

    const d = tgt.sub(p.position);
    d.y = 0;
    const dist = d.length();
    const oppCar = car && car.userData.side !== s;
    u.back = u.role === 'defense' && oppCar && dir * (puckPos.x - p.position.x) > 0.5 && dir * u.vel.x < -0.5 && dist > 1.2;
    if (dist > 0.22) {
      const spd = (s === 1 ? 6.1 * mult : 6.0) * (u.info.spd / 86) * (p === chaser[s] ? bk.press : 1) * Math.min(1, dist / 1.5 + 0.35);
      skate(p, d.x / dist, d.z / dist, dt, { max: spd, back: u.back, ai: true });
    } else skate(p, 0, 0, dt, { ai: true });

  }
}

/* ---------- MAIN SIMULATION LOOP ---------- */
function updateGame(dt) {
  if (game && game.remoteView) { netAnimate(dt); return; }
  if (!game || game.over || game.paused) return;
  const mult = diffMult();
  // Opening-player-intro lighting sequence. The arena strobes fade into normal broadcast lighting.
  if (game.introTimer > 0) {
    game.introTimer = Math.max(0, game.introTimer - dt);
    const elapsed = 5.5 - game.introTimer;
    if (engine.entranceLights) engine.entranceLights.forEach((light, i) => {
      const pulse = Math.max(0, Math.sin(elapsed * 8.5 + i * 1.55));
      light.intensity = game.introTimer > 1.1 ? pulse * 3.2 : game.introTimer * 0.6;
      light.color.setHSL((elapsed * 0.11 + i * 0.23) % 1, 0.9, 0.58);
      light.target.position.x = Math.sin(elapsed * 0.8 + i) * 8;
      light.target.position.z = Math.cos(elapsed * 0.7 + i) * 4;
    });
    if (engine.iceWash) engine.iceWash.intensity = Math.max(0, Math.sin(elapsed * 5)) * 0.65;
  } else if (engine.entranceLights) {
    engine.entranceLights.forEach(light => { light.intensity = 0; });
    if (engine.iceWash) engine.iceWash.intensity = 0;
  }

  if (game.pregame) { updatePregame(dt); return; }

  // Goal Celebration & Slow-Motion Replay
  if (game.goalTimer > 0) {
    game.goalTimer -= dt;
    const ct = performance.now() / 1000;
    if (game.goalTimer < 3.9 && game.replayBuf.length > 10) {
      if (!game.replayMode) {
        game.replayMode = true;
        game.replayIdx = Math.max(0, game.replayBuf.length - Math.ceil(3.9 * 30));
        const CAMS = [['goalline', 'GOAL-LINE CAM'], ['follow', 'PLAYER CAM'], ['overhead', 'OVERHEAD'], ['broadcast', 'BROADCAST']];
        const c = CAMS[(game.score[0] + game.score[1]) % CAMS.length];
        game.replayCam = c[0];
        $('replayBadge').textContent = `INSTANT REPLAY · ${c[1]} · 0.5x`;
        $('replayBadge').classList.add('on');
      }
      const f = game.replayBuf[Math.min(game.replayBuf.length - 1, Math.floor(game.replayIdx))];
      if (f) {
        game.puck.position.copy(f.puck);
        f.players.forEach((fp, i) => {
          if (game.players[i]) {
            game.players[i].position.copy(fp.pos);
            game.players[i].rotation.y = fp.ry;
            replayPose(game.players[i],fp.motion,fp.phase,fp.overlay,fp.actionPhase);
          }
        });
      }
      game.replayIdx += dt * 30;
    } else {
      const winSide = game.lastTouch ? game.lastTouch.userData.side : 0;
      for (const p of game.players) {
        if (!p.userData.goalie && p.userData.side === winSide) {
          if(p.userData.rigged) posePlayer(p,dt,'Salute');
          else p.userData.arms.forEach(a => (a.rotation.x = -2.5 + Math.sin(ct * 14) * 0.25));
          p.position.y = Math.abs(Math.sin(ct * 8 + p.userData.info.num)) * 0.22;
        }
      }
    }

    if (game.goalTimer <= 0) {
      game.replayMode = false;
      game.replayBuf = [];
      $('replayBadge').classList.remove('on');
      engine.goalLights.forEach(gl => gl.material.color.set('#330000'));
      if (game.mode === 'shootout') {
        if (game.shootoutRound >= game.shootoutMax) {
          game.over = true;
          showModal(
            'SHOOTOUT COMPLETE',
            game.score[0] > game.score[1] ? 'YOU WIN THE SHOOTOUT!' : 'GOALIE TAKES THE WIN',
            [
              ['Rematch', () => startGame()],
              ['Menu', () => onExitToMenu && onExitToMenu('menu')]
            ]
          );
        } else {
          game.shootoutRound++;
          game.human.position.set(0, 0, 0);
          game.carrier = game.human;
          game.time = 15;
          showBanner(`ROUND ${game.shootoutRound}`, 'SKATE IN AND SCORE', 1.0);
        }
      } else {
        resetFaceoff();
      }
    }
    return;
  }

  // Stoppage (Offside / Icing)
  if (game.stoppageTimer > 0) {
    game.stoppageTimer -= dt;
    if (game.stoppageTimer <= 0) {
      const st = game.pendingStoppage || { x: 0, z: 0, lbl: 'NEUTRAL ZONE' };
      game.pendingStoppage = null;
      resetFaceoff(st.x, st.z, st.lbl);
    }
    return;
  }

  // Timed faceoff: wait for the drop, then react faster than the CPU centre.
  if (game.faceoff > 0) {
    const fo = game.fo || armFaceoff();
    if (!fo.dropped) {
      fo.wait -= dt;
      if (fo.wait <= 0) { fo.dropped = true; fo.t = 0; game.puck.position.y = 0.05; playSfx('pass'); }
      else game.puck.position.y = 0.05 + Math.min(1.1, fo.wait * 1.6);
    } else {
      fo.t += dt;
      if (game.autopilot && fo.t >= (fo.auto = fo.auto || 0.22 + Math.random() * 0.3)) faceoffPress();
      else if (fo.t >= (game.human2 ? 3 : fo.ai)) resolveFaceoff(false, 'LOST');
    }
    return;
  }

  if (game.oneTimerWindow > 0) game.oneTimerWindow -= dt;
  if (game.stopSfxCd > 0) game.stopSfxCd -= dt;
  if (game.lockPuck > 0) { game.lockPuck -= dt; if (game.lockPuck <= 0) { game.carrier = game.human; game.human.position.set(game.mode === 'shootout' ? 0 : game.human.position.x, 0, game.human.position.z); } }
  if (game.fightCooldown > 0) game.fightCooldown = Math.max(0, game.fightCooldown - dt);

  // Active Fight Mode Update
  if (game.fight) {
    const f = game.fight;
    const t = performance.now() / 1000;
    if (f.punch1 > 0) f.punch1 = Math.max(0, f.punch1 - dt);
    if (f.punch2 > 0) f.punch2 = Math.max(0, f.punch2 - dt);
    if (f.hitFlash1 > 0) f.hitFlash1 = Math.max(0, f.hitFlash1 - dt);
    if (f.hitFlash2 > 0) f.hitFlash2 = Math.max(0, f.hitFlash2 - dt);

    if (!f.ended) {
      f.stamina1 = Math.min(100, f.stamina1 + (keys.shift ? 3 : 13) * dt);
      f.stamina2 = Math.min(100, f.stamina2 + 10 * dt);
      f.bal1 = Math.min(100, f.bal1 + 9 * dt); f.bal2 = Math.min(100, f.bal2 + 9 * dt);
      const rawX = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joyVec.x;
      const rawZ = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joyVec.z;
      const ix = state.cam === 'chase' ? -rawZ : rawX;
      const iz = state.cam === 'chase' ? rawX : rawZ;
      f.p1.userData.vel.set(ix * 3.8, 0, iz * 3.8);
      f.p1.position.addScaledVector(f.p1.userData.vel, dt);
      f.p1.position.x = THREE.MathUtils.clamp(f.p1.position.x, -18.5, 18.5);
      f.p1.position.z = THREE.MathUtils.clamp(f.p1.position.z, -9.0, 9.0);
      f.p1.rotation.y = Math.atan2(f.p2.position.x - f.p1.position.x, f.p2.position.z - f.p1.position.z);

      f.aiTimer -= dt;
      f.aiBlock = Math.max(0, f.aiBlock - dt);
      if (f.aiBlock <= 0 && Math.random() < dt * 0.7) f.aiBlock = 0.7;
      const toP1 = f.p1.position.clone().sub(f.p2.position).setY(0);
      if (toP1.length() > 1.35) {
        toP1.normalize();
        f.p2.position.addScaledVector(toP1, 3.3 * mult * dt);
      } else if (f.aiTimer <= 0) {
        f.aiTimer = Math.max(0.38, 0.82 / mult);
        throwPunch(f.p2, f.p1, Math.random() < 0.3);
      }
      f.p2.rotation.y = Math.atan2(f.p1.position.x - f.p2.position.x, f.p1.position.z - f.p2.position.z);
      $('gameStatus').textContent = `FIGHT! HP ${Math.ceil(f.hp1)} vs ${Math.ceil(f.hp2)} · Balance ${Math.ceil(f.bal1)} vs ${Math.ceil(f.bal2)} — Space haymaker · F jab · Hold R grab · Hold Shift block · Move to dodge`;
    }

    [
      [f.p1, f.punch1, f.hitFlash1],
      [f.p2, f.punch2, f.hitFlash2]
    ].forEach(([pl, pn, hf]) => {
      if(pl.userData.rigged){
        posePlayer(pl,dt,'Guard');
        pl.rotation.x=hf>0?-.16:pn>0?.16:0;
        pl.rotation.z=hf>0?Math.sin(t*60)*.1:0;
        return;
      }
      pl.userData.arms[0].rotation.x = pn > 0 ? -1.65 : -0.65 + Math.sin(t * 12) * 0.15;
      pl.userData.arms[1].rotation.x = pn > 0 ? -1.45 : -0.55 - Math.sin(t * 12) * 0.15;
      if ((pl === f.p1 && keys.shift) || (pl === f.p2 && f.aiBlock > 0)) { pl.userData.arms[0].rotation.x = -2.3; pl.userData.arms[1].rotation.x = -2.3; }
      pl.rotation.x = pn > 0 ? 0.25 : 0;
      pl.rotation.z = hf > 0 ? Math.sin(t * 60) * 0.12 : 0;
      pl.rotation.x = hf > 0 ? -0.22 : 0;
      pl.userData.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 10 + i * Math.PI) * 0.25));
    });
    game.ring.position.set(f.p1.position.x, 0.02, f.p1.position.z);
    game.passRing.visible = false;
    return;
  }

  // Penalty Box & Power Play Timers
  for (const sIdx of [0, 1]) {
    if (game.pp[sIdx] > 0) game.pp[sIdx] = Math.max(0, game.pp[sIdx] - dt);
  }
  for (const p of game.players) {
    if (p.userData.penTimer > 0) {
      p.userData.penTimer -= dt;
      p.position.set(0, 0, p.userData.side === 0 ? -10.6 : 10.6);
      if (p.userData.penTimer <= 0) {
        p.position.set(0, 0, p.userData.side === 0 ? -7.5 : 7.5);
      }
    }
  }

  // Period Clock
  if (game.mode !== 'practice') {
    game.time -= dt;
    if (game.time <= 0) {
      game.time = 0;
      if (game.mode === 'shootout') {
        if (game.shootoutRound >= game.shootoutMax) {
          game.over = true;
          showModal('SHOOTOUT COMPLETE', game.score[0] > game.score[1] ? 'VICTORY!' : 'FINAL', [
            ['Rematch', () => startGame()],
            ['Menu', () => onExitToMenu && onExitToMenu('menu')]
          ]);
          return;
        }
        game.shootoutRound++;
        game.human.position.set(0, 0, 0);
        game.carrier = game.human;
        game.time = 15;
        showBanner(`ROUND ${game.shootoutRound}`, 'NEXT ATTEMPT', 1.0);
        return;
      }
      if (game.period < game.maxPeriods) {
        game.paused = true;
        game.lock = true;
        playSfx('whistle');
        showModal(`END OF PERIOD ${game.period}`, 'Intermission Stats', [
          [
            'Start Next Period',
            () => {
              game.period++;
              game.time = state.periodLen;
              game.paused = false;
              game.lock = false;
              $('modal').classList.remove('on');
              resetFaceoff();
            }
          ]
        ]);
        return;
      } else if (game.score[0] === game.score[1]) {
        game.paused = true;
        game.lock = true;
        playSfx('whistle');
        showModal('OVERTIME!', 'Sudden Death — Next Goal Wins', [
          [
            'Start OT',
            () => {
              game.period = 'OT';
              game.time = 60;
              game.paused = false;
              game.lock = false;
              $('modal').classList.remove('on');
              resetFaceoff();
            }
          ]
        ]);
        return;
      } else {
        game.over = true;
        playSfx('whistle');
        const won = game.score[0] > game.score[1];
        if (game.onFinal) try { game.onFinal({ gf: game.score[0], ga: game.score[1], ot: game.period === 'OT' }); } catch (e) {}
        if (state.bracketActive && onBracketComplete) {
          onBracketComplete(won, `${game.score[0]}-${game.score[1]}`);
        }
        showModal(
          won ? `${TM[state.home].full} WIN!` : `${TM[state.away].full} WIN!`,
          threeStars(),
          state.contextActive
            ? [['Continue', () => onExitToMenu && onExitToMenu('context')]]
            : state.bracketActive
            ? [
                ['Back to Bracket', () => onExitToMenu && onExitToMenu('season')]
              ]
            : [
                ['Rematch', () => startGame()],
                ['Menu', () => onExitToMenu && onExitToMenu('menu')]
              ]
        );
        return;
      }
    }
  }

  // Human Skating (Chase Cam Aligned)
  const h = game.human;
  const hu = h.userData;
  if (hu.downTimer <= 0 && !game.autopilot) {
    const rawX = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + joyVec.x;
    const rawZ = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + joyVec.z;
    const ix = state.cam === 'chase' ? -rawZ : rawX;
    const iz = state.cam === 'chase' ? rawX : rawZ;
    const hustle = keys.shift && hu.stamina > 5;
    const len = Math.min(1, Math.hypot(ix, iz));
    hu.back = !!keys.c;
    const fatigue = 0.82 + hu.stamina / 100 * 0.18;
    if (len > 0.2) {
      const maxSpd = (hustle ? 8.6 : 6.4) * (hu.info.spd / 86) * fatigue * (game.carrier === h ? 0.95 : 1);
      skate(h, ix / Math.hypot(ix, iz), iz / Math.hypot(ix, iz), dt, { max: maxSpd * len, back: hu.back, accel: hustle ? 9.5 : 7.5 });
      if (hustle) {
        hu.stamina = Math.max(0, hu.stamina - 26 * dt);
        if (Math.random() < dt * 12) spawnParticles(h.position, '#ffffff', 1);
      } else hu.stamina = Math.min(100, hu.stamina + 10 * dt);
    } else {
      skate(h, 0, 0, dt, { back: hu.back });
      hu.stamina = Math.min(100, hu.stamina + 18 * dt);
    }
  }

  if (game.human2 && game.human2.userData.downTimer <= 0) {
    const r = game.remote || {}, h2 = game.human2, u2 = h2.userData, len2 = Math.min(1, Math.hypot(r.x || 0, r.z || 0));
    const hus = !!r.sh && u2.stamina > 5;
    u2.back = !!r.c;
    if (len2 > 0.2) { skate(h2, r.x / Math.hypot(r.x, r.z), r.z / Math.hypot(r.x, r.z), dt, { max: (hus ? 8.6 : 6.4) * (u2.info.spd / 86) * len2, back: u2.back, accel: hus ? 9.5 : 7.5 }); u2.stamina = hus ? Math.max(0, u2.stamina - 26 * dt) : Math.min(100, u2.stamina + 10 * dt); }
    else { skate(h2, 0, 0, dt, { back: u2.back }); u2.stamina = Math.min(100, u2.stamina + 18 * dt); }
  }
  if (game.charging) game.shotCharge = Math.min(1, game.shotCharge + dt * 1.45);

  updateAI(dt);

  separateSkaters();

  // Active Body Check Window
  if (hu.checkTimer > 0) {
    for (const opp of game.players) {
      if (
        opp.userData.side !== 0 &&
        !opp.userData.goalie &&
        opp.userData.downTimer <= 0 &&
        opp.position.distanceTo(h.position) < 1.65
      ) {
        applyBodyCheck(h, opp);
        hu.checkTimer = 0;
        break;
      }
    }
  }

  // Move Skaters & Procedural Animations
  const t = performance.now() / 1000;
  for (const p of game.players) {
    const u = p.userData;
    if (u.pickupCd > 0) u.pickupCd -= dt;
    if (u.pokeTimer > 0) u.pokeTimer -= dt;
    if (u.dekeTimer > 0) u.dekeTimer -= dt;
    if (u.checkTimer > 0) u.checkTimer -= dt;
    if (u.shotAnim > 0) u.shotAnim -= dt;
    if (u.saveTimer > 0) u.saveTimer -= dt;

    if (u.downTimer > 0) {
      u.downTimer -= dt;
      p.rotation.z = Math.PI / 2.3;
      p.position.y = -0.22;
    } else {
      p.rotation.z = 0;
      p.position.y = 0;
    }

    if (!u.goalie) p.position.addScaledVector(u.vel, dt);
    if (!u.goalie && u.vel.lengthSq() > 9) scratchIce(p.position.x - u.vel.x * dt, p.position.z - u.vel.z * dt, p.position.x, p.position.z);
    if (!u.goalie) boardCollide(p.position, u.vel, 0.45);
    // Facing turns smoothly toward travel (or away from it when skating backwards / sideways in a stop).
    if (!u.goalie && u.vel.lengthSq() > 0.25 && u.downTimer <= 0) {
      const travel = Math.atan2(u.vel.x, u.vel.z);
      const want = u.stopping ? travel + (u.stopSide || 1) * Math.PI / 2 : u.back ? travel + Math.PI : travel;
      p.rotation.y += THREE.MathUtils.clamp(angWrap(want - p.rotation.y), -11 * dt, 11 * dt);
    }

    const spd = u.vel.length();
    const stride = Math.min(1.4, spd / 5);

    if (u.goalie) { animateGoalie(p, dt, t); continue; }

    if(u.rigged){
      p.rotation.x=0;
      animateSkater(p,dt,spd,{stop:u.stopping,back:u.back,lean:u.lean,charge:p===h && game.charging,
        shot:u.shotAnim>0,poke:u.pokeTimer>0,deke:u.dekeTimer,backhand:p===h && keys.b,check:u.checkTimer>0});
      continue;
    }

    // Body language: forward lean with speed, lean into turns, sit back in a hockey stop.
    const lean = u.lean || 0;
    p.rotation.x = u.checkTimer > 0 ? 0.32 : u.stopping ? -0.12 : u.back ? 0.06 : Math.min(0.2, spd * 0.024);
    if (u.downTimer <= 0) p.rotation.z = u.stopping ? (u.stopSide || 1) * 0.22 : THREE.MathUtils.clamp(lean, -0.32, 0.32);
    if (u.stopping) { u.legs[0].rotation.set(-0.25, 0, 0.35); u.legs[1].rotation.set(0.2, 0, -0.1); }
    else if (u.back) u.legs.forEach((l, i) => { l.rotation.x = 0.15; l.rotation.z = Math.sin(t * 9 + i * Math.PI) * 0.28 * stride; }); // C-cuts
    else if (Math.abs(lean) > 0.12 && spd > 3) u.legs.forEach((l, i) => { // crossovers
      const ph = Math.sin(t * 10 + i * Math.PI); l.rotation.x = ph * 0.45 * stride; l.rotation.z = (ph > 0 ? 1 : -0.3) * Math.sign(lean) * 0.32;
    });
    else animateStride(u, dt, spd);

    const isCharging = p === h && game.charging;
    if (isCharging) {
      u.stick.rotation.x = 0.75 + game.shotCharge * 1.05;
      u.arms[0].rotation.x = -0.4 - game.shotCharge * 1.1;
      u.arms[1].rotation.x = 0.6 + game.shotCharge * 0.4;
    } else if (u.shotAnim > 0) {
      u.stick.rotation.x = -0.95;
      u.arms[0].rotation.x = -0.9;
      u.arms[1].rotation.x = -0.9;
    } else if (u.pokeTimer > 0) {
      u.stick.rotation.x = -0.85;
      u.stick.position.z = 0.42;
      u.arms[1].rotation.x = -1.15;
    } else {
      u.stick.rotation.x = 0.15 + Math.sin(t * 6) * 0.06;
      u.stick.position.z = u.dekeTimer > 0 ? Math.sin(t * 28) * 0.32 : 0.14;
      u.arms.forEach((a, i) => (a.rotation.x = -0.25 + Math.sin(t * 11 + i * Math.PI) * 0.24 * stride));
    }
  }

  // Ice Selection Rings
  game.ring.position.set(h.position.x, 0.02, h.position.z);
  const mates = game.players.filter(q => q.userData.side === 0 && !q.userData.goalie && q.userData.penTimer <= 0 && q !== h);
  if (game.carrier === h && mates.length) {
    const f = new THREE.Vector3(Math.sin(h.rotation.y), 0, Math.cos(h.rotation.y));
    mates.sort(
      (a, b) =>
        b.position.clone().sub(h.position).normalize().dot(f) - a.position.clone().sub(h.position).normalize().dot(f)
    );
    game.passRing.visible = true;
    game.passRing.position.set(mates[0].position.x, 0.02, mates[0].position.z);
  } else {
    game.passRing.visible = false;
  }

  // Puck Physics
  if (game.carrier) {
    const c = game.carrier, cu = c.userData;
    // Puck rides the blade: it lags slightly, swings with dekes, and sits on the backhand when held.
    const carry = keys.b && c === game.human ? -0.22 : 0.12;
    const side = cu.rigged
      ? Math.sign(c.scale.x) * (cu.dekeTimer>0 ? .12+.335*Math.sin((1-cu.dekeTimer/.35)*2*Math.PI) : carry)
      : (cu.dekeTimer > 0 ? Math.sin(t * 26) * 0.38 : 0) + carry;
    const fx = Math.sin(c.rotation.y), fz = Math.cos(c.rotation.y);
    const tx = c.position.x + fx * 0.55 + fz * side, tz = c.position.z + fz * 0.55 - fx * side;
    const k = Math.min(1, dt * 22);
    game.puck.position.x += (tx - game.puck.position.x) * k;
    game.puck.position.z += (tz - game.puck.position.z) * k;
    game.puck.position.y = 0.05;
    game.shotLive = null;
  } else {
    game.puck.position.addScaledVector(game.puckVel, dt);
    game.puckVel.x *= Math.pow(0.986, dt * 60);
    game.puckVel.z *= Math.pow(0.986, dt * 60);
    if (game.puck.position.y > 0.05) game.puckVel.y -= 9.8 * dt;
    if (game.puck.position.y <= 0.05) {
      game.puck.position.y = 0.05;
      game.puckVel.y = 0;
    }

    // Boards with rounded corners; puck loses a little speed off the glass.
    if (boardCollide(game.puck.position, game.puckVel, 0.08, 0.72)) { playSfx('pass'); if (game.shotLive && Math.abs(game.puck.position.x) > 17.4) game.shotLive = null; }
    if (game.shotLive) { game.shotLive.t += dt; if (game.puckVel.length() < 6 || game.shotLive.t > 2.5) game.shotLive = null; }
    if (game.shotLive && game.puckVel.length() > 9) shotContacts();

    // Goal Line / Net / Post / Icing (Expanded Rink ±17.45)
    if (Math.abs(game.puck.position.x) > 17.45) {
      const az = Math.abs(game.puck.position.z);
      if (az < 0.85 && game.puck.position.y < 1.05) {
        const scoringSide = game.puck.position.x > 0 ? 0 : 1;
        game.score[scoringSide]++;
        game.sog[scoringSide]++;
        game.goalEvents.push({ side: scoringSide, scorer: game.lastTouch && game.lastTouch.userData.side === scoringSide ? game.lastTouch.userData.info.name : null, assist: game.prevTouch && game.prevTouch !== game.lastTouch && game.prevTouch.userData.side === scoringSide ? game.prevTouch.userData.info.name : null, period: game.period, time: game.time, via: game.shotLive ? (game.shotLive.deflected ? 'tip' : game.shotLive.kind) : 'loose', x: +game.puck.position.x.toFixed(1) });
        game.shotLive = null;
        engine.goalLights[scoringSide === 0 ? 1 : 0].material.color.set('#ff1a1a');
        playSfx('horn');
        playRoar(3);
        playGoalSong(TM[scoringSide === 0 ? state.home : state.away].a);
        const scorer =
          game.lastTouch && game.lastTouch.userData.side === scoringSide
            ? game.lastTouch.userData.info
            : { num: 97, name: 'Team Goal' };
        showBanner('GOAL!', `${TM[scoringSide === 0 ? state.home : state.away].full} · #${scorer.num} ${scorer.name}`, 1.8);
        speakComm(
          `HE SCORES! ${scorer.name} buries it for ${TM[scoringSide === 0 ? state.home : state.away].full}!`,
          true
        );
        game.crowdExcite = 1.5;
        game.goalTimer = 5.5;
        game.replayBuf.push({ puck: game.puck.position.clone(), players: game.players.map(p => ({ pos:p.position.clone(), ry:p.rotation.y, motion:p.userData.motion, phase:p.userData.phase, overlay:p.userData.overlay, actionPhase:p.userData.actionPhase })) });
        game.replaySide = scoringSide;
        game.replayScorer = game.lastTouch;
        emitHighlight('goal', `${TM[scoringSide === 0 ? state.home : state.away].a} GOAL · ${scorer.name}`);
        game.puckVel.set(0, 0, 0);
        if (game.period === 'OT') game.time = 0;
        return;
      } else if (az >= 0.85 && az <= 1.02 && Math.abs(game.puck.position.x) < 17.7) {
        game.puckVel.x *= -0.8;
        game.puckVel.z += (Math.random() - 0.5) * 4;
        playSfx('post');
      } else if (
        state.icing &&
        game.mode === '5v5' &&
        game.icingEligible &&
        Math.abs(game.puck.position.x) > 17.5 &&
        Math.sign(game.puck.position.x) !== Math.sign(game.shotOriginX)
      ) {
        const side = game.shotOriginX < 0 ? 0 : 1;
        game.stoppageTimer = 1.2;
        game.pendingStoppage = {
          x: side === 0 ? -13.5 : 13.5,
          z: game.puck.position.z > 0 ? 5.2 : -5.2,
          lbl: 'ICING · D-ZONE DRAW'
        };
        game.refs.forEach(r => (r.userData.callTimer = 1.2));
        playSfx('whistle');
        showBanner('ICING', 'DEFENSIVE ZONE FACEOFF', 1.1);
        speakComm('Icing is called. Faceoff comes all the way back.');
        return;
      } else if (Math.abs(game.puck.position.x) > 19.3) {
        game.puck.position.x = Math.sign(game.puck.position.x) * 19.3;
        game.puckVel.x *= -0.72;
      }
    }

    // Goalie saves (rating, shot speed, one-timers, screens and position decide it) and loose-puck covers.
    for (const p of game.players) {
      if (!p.userData.goalie) continue;
      if (goalieSave(p)) break;
    }

    // Puck Pickup
    if (
      game.passTarget &&
      game.passTarget.userData.pickupCd <= 0 &&
      game.puck.position.distanceTo(game.passTarget.position) < 1.1
    ) {
      game.carrier = game.passTarget;
      game.prevTouch = game.lastTouch;
      game.lastTouch = game.passTarget;
      game.passTarget = null;
      game.puckVel.set(0, 0, 0);
    } else {
      for (const p of game.players) {
        if (p.userData.goalie || p.userData.downTimer > 0 || p.userData.pickupCd > 0) continue;
        if (p.position.distanceTo(game.puck.position) < 0.95 && game.puckVel.length() < 11.5) {
          game.carrier = p;
          if (game.lastTouch !== p) game.prevTouch = game.lastTouch;
          game.lastTouch = p;
          game.passTarget = null;
          game.icingEligible = false;
          game.puckVel.set(0, 0, 0);
          if (p.userData.side === 0) game.human = p;
          else if (game.human2) game.human2 = p;
          break;
        }
      }
    }
  }

  // USA Hockey Offside Check (Blue Lines at ±6.8)
  if (state.offside && game.mode === '5v5' && !game.carrier && Math.abs(game.puck.position.x) > 6.85) {
    const atkSide = game.puck.position.x > 0 ? 0 : 1;
    const dir = atkSide === 0 ? 1 : -1;
    const offsideSkater = game.players.find(
      p =>
        p.userData.side === atkSide &&
        !p.userData.goalie &&
        p.userData.penTimer <= 0 &&
        dir * p.position.x > 7.7 &&
        game.lastTouch &&
        game.lastTouch.userData.side === atkSide &&
        dir * game.lastTouch.position.x < 6.8
    );
    if (offsideSkater) {
      game.stoppageTimer = 1.1;
      game.pendingStoppage = { x: dir * 5.5, z: game.puck.position.z > 0 ? 4.5 : -4.5, lbl: 'OFFSIDE · NEUTRAL ZONE' };
      game.refs.forEach(r => (r.userData.callTimer = 1.1));
      playSfx('whistle');
      showBanner('OFFSIDE', 'NEUTRAL ZONE FACEOFF', 1.0);
      speakComm('Whistle for offside at the blue line.');
      return;
    }
  }

  // 2 Referees Tracking Play
  for (const ref of game.refs) {
    const ru = ref.userData;
    if (ru.callTimer > 0) ru.callTimer -= dt;
    const tx = THREE.MathUtils.clamp(game.puck.position.x + (ru.idx === 0 ? -4.2 : 4.2), -16.8, 16.8);
    const tz = ru.idx === 0 ? -8.4 : 8.4;
    const d = new THREE.Vector3(tx - ref.position.x, 0, tz - ref.position.z);
    if (d.length() > 0.3) {
      d.normalize();
      ref.position.addScaledVector(d, 4.4 * dt);
      ref.rotation.y = Math.atan2(d.x, d.z);
    }
    ru.legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.35));
    ru.arms[0].rotation.x = ru.callTimer > 0 ? -2.6 : -0.2;
  }

  // Record Instant Replay Buffer
  game.replayBuf.push({
    puck: game.puck.position.clone(),
    players: game.players.map(p => ({ pos:p.position.clone(), ry:p.rotation.y, motion:p.userData.motion, phase:p.userData.phase, overlay:p.userData.overlay, actionPhase:p.userData.actionPhase }))
  });
  if (game.replayBuf.length > 240) game.replayBuf.shift();

  // Particles
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.userData.life -= dt;
    pt.position.addScaledVector(pt.userData.vel, dt);
    if (pt.userData.life <= 0) {
      engine.scene.remove(pt);
      game.particles.splice(i, 1);
    }
  }
}

function updateCamera(dt) {
  if (!game || !engine) return;
  const px = game.puck.position.x;
  const pz = game.puck.position.z;

  if (game.pregame) {
    const t = game.pregame.t, V = THREE.Vector3;
    let pos, look;
    if (t < 3) { const a = 0.6 + t * 0.32; pos = new V(Math.sin(a) * 27, 16 - t * 2, Math.cos(a) * 27); look = new V(0, 0, 0); }
    else if (t < 6) { pos = new V(6.5 - (t - 3) * 0.6, 1.25, 5.2); look = new V(2.8, 1.1, 0); }
    else if (t < 9) { pos = new V(-6.5 + (t - 6) * 0.6, 1.25, 5.2); look = new V(-2.8, 1.1, 0); }
    else if (t < 11) { pos = new V(-12.6 + (t - 9) * 0.3, 1.5, 3.2); look = new V(-16.8, 0.9, 0); }
    else { const k = Math.min(1, (t - 11) / 2); pos = new V(0, 0.45 + k * k * 17, 6 + k * 18); look = new V(0, 0.5 * (1 - k), 0); }
    engine.camera.position.lerp(pos, game.pregame.cut ? 1 : Math.min(1, dt * 2.5));
    game.pregame.cut = false;
    engine.camera.lookAt(look);
    return;
  }
  if (game.replayMode) {
    const V = THREE.Vector3, side = game.replaySide || 0, gx = side === 0 ? 17.45 : -17.45;
    let rPos, look = new V(px, 0.5, pz);
    if (game.replayCam === 'goalline') { rPos = new V(gx + (side === 0 ? 2.4 : -2.4), 0.55, 2.8); look = new V(gx - (side === 0 ? 3 : -3), 0.5, pz * 0.5); }
    else if (game.replayCam === 'overhead') rPos = new V(px, 15, pz + 0.01);
    else if (game.replayCam === 'follow' && game.replayScorer) { const sp = game.replayScorer.position; rPos = new V(sp.x - (side === 0 ? 3.8 : -3.8), 2.0, sp.z + 2.6); look = new V(sp.x, 1, sp.z); }
    else rPos = new V(px > 0 ? 14.5 : -14.5, 4.2, pz > 0 ? -7.5 : 7.5);
    engine.camera.position.lerp(rPos, Math.min(1, dt * 6));
    engine.camera.lookAt(look);
    return;
  }

  if (game.fight) { // context cut: close-up on the fight
    const m = game.fight.p1.position.clone().add(game.fight.p2.position).multiplyScalar(0.5);
    engine.camera.position.lerp(new THREE.Vector3(m.x, 3.2, m.z + 6.5), Math.min(1, dt * 4));
    engine.camera.lookAt(m.x, 1.2, m.z);
    return;
  }
  let tgt = new THREE.Vector3(px * 0.45, 0, pz * 0.35);
  let desired;
  if (state.cam === 'chase' && game.human) {
    const h = game.human;
    desired = new THREE.Vector3(h.position.x - 10.2, 7.2, h.position.z * 0.75);
    tgt = new THREE.Vector3(Math.min(17.5, h.position.x + 6.5), 0.4, pz * 0.45);
  } else if (state.cam === 'overhead') {
    desired = new THREE.Vector3(px * 0.3, 29, 13.5);
  } else if (state.cam === 'action') {
    desired = new THREE.Vector3(px * 0.55, 11.0, 18.0 + pz * 0.25);
  } else {
    desired = new THREE.Vector3(px * 0.48, 18.0, 24.0 + pz * 0.2);
  }

  engine.camera.position.lerp(desired, Math.min(1, dt * 5.5));
  engine.camera.lookAt(tgt);
}

function updateBug() {
  if (!game) return;
  const t = Math.max(0, game.time);
  const clk = t < 60 ? t.toFixed(1) : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const per =
    game.mode === 'shootout'
      ? `SO ${game.shootoutRound}/${game.shootoutMax}`
      : game.mode === 'practice'
      ? 'FREE SKATE'
      : game.period === 'OT'
      ? 'OT'
      : ['1ST', '2ND', '3RD'][game.period - 1];

  const bugHtml = `
    <div class="bug-team"><span class="bug-swatch" style="background:${TM[state.home].c}"></span>${TM[state.home].a}</div>
    <div class="bug-score">${game.score[0]}</div>
    <div class="bug-score">${game.score[1]}</div>
    <div class="bug-team">${TM[state.away].a}<span class="bug-swatch" style="background:${TM[state.away].c}"></span></div>
    <div class="bug-clock"><span>${per}</span><span>${clk}</span></div>
    <div class="bug-sog">SOG ${game.sog[0]}-${game.sog[1]}</div>
    <div class="bug-pp ${game.pp[0] > 0 || game.pp[1] > 0 ? 'on' : ''}">${
    game.pp[0] > 0 ? 'PP ' + Math.ceil(game.pp[0]) + 's' : 'SH ' + Math.ceil(game.pp[1]) + 's'
  }</div>`;
  if (game._bug !== bugHtml) { game._bug = bugHtml; $('bug').innerHTML = bugHtml; }

  const jm = game.pregame ? 'PRE' : game.replayMode ? 'REPLAY' : game.goalTimer > 0 ? 'GOAL' + (state.reduceFlash ? 0 : Math.floor(performance.now() / 700) % 2) : '';
  if (engine && engine.jumboCtx && jm && game._jk !== (game._jk = jm + game.score)) {
    const c = engine.jumboCtx, H = TM[state.home], A = TM[state.away];
    c.fillStyle = jm === 'GOAL1' ? '#d6001c' : '#08152e'; c.fillRect(0, 0, 512, 256);
    c.textAlign = 'center'; c.fillStyle = '#fff';
    c.font = 'italic 900 110px Saira Condensed,Barlow Condensed,sans-serif';
    c.fillText(jm === 'PRE' ? `${A.a} @ ${H.a}` : jm === 'REPLAY' ? 'REPLAY' : 'GOAL!', 256, 150);
    c.font = '700 30px Saira Condensed,sans-serif'; c.fillStyle = '#ffc82e';
    c.fillText(jm === 'PRE' ? 'TONIGHT' : `${H.a} ${game.score[0]} - ${game.score[1]} ${A.a}`, 256, 215);
    engine.jumboTex.needsUpdate = true;
  } else if (engine && engine.jumboCtx && !jm && game._jk !== (game._jk = `${game.score}|${per}|${clk}`)) {
    const c = engine.jumboCtx;
    c.fillStyle = '#08152e';
    c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#58c8ff';
    c.fillRect(0, 0, 512, 12);
    c.fillStyle = '#ffffff';
    c.font = 'italic 800 54px Saira Condensed,Barlow Condensed,sans-serif';
    c.textAlign = 'center';
    c.fillText(`${TM[state.home].a}  ${game.score[0]}  -  ${game.score[1]}  ${TM[state.away].a}`, 256, 115);
    c.fillStyle = '#ffc82e';
    c.font = '700 36px Saira Condensed,Barlow Condensed,sans-serif';
    c.fillText(`${per}  ·  ${clk}`, 256, 185);
    engine.jumboTex.needsUpdate = true;
  }
}

function updateAim() {
  const al = game.aimLine, am = game.aimMark, p = game.human;
  if (!al) return;
  const show = p && game.carrier === p && !game.fight && !game.over && !game.paused && p.userData.side === 0;
  al.visible = am.visible = !!show;
  if (!show) return;
  const target = game.aimHasPointer ? game.aimPoint : new THREE.Vector3(17.0, 0.08, p.position.z + ((keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0)) * 5.5);
  const pos = al.geometry.attributes.position;
  pos.setXYZ(0, p.position.x, 0.3, p.position.z); pos.setXYZ(1, target.x, 0.18, target.z); pos.needsUpdate = true;
  const c = game.charging ? new THREE.Color().setHSL(0.33 - 0.33 * game.shotCharge, 1, 0.5) : new THREE.Color('#39ff14');
  al.material.color.copy(c); am.material.color.copy(c);
  am.position.set(target.x, 0.12, target.z); am.scale.setScalar(state.ind);
}

export function updatePlayerHud() {
  if (!game || !game.human) return;
  const u = game.human.userData;
  const parts = u.info.name.trim().split(/\s+/);
  const lastName = (parts.length > 1 ? parts[parts.length - 1] : parts[0]).toUpperCase();
  $('phName').innerHTML = `#${u.info.num} ${lastName} <span>${u.info.pos}</span>`;
  $('staminaFill').style.width = u.stamina + '%';
  $('shotFill').style.width = game.shotCharge * 100 + '%';
  $('fightHud').classList.toggle('on', !!game.fight);
  if (game.fight) { $('fh1').style.width = game.fight.hp1 + '%'; $('fh2').style.width = game.fight.hp2 + '%'; }
}

function loop(now) {
  if (!engine) return;
  raf = requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000 || 0.016) * (state.gameSpeed || 1);
  last = now;

  if (game) {
    // Fixed 60 Hz simulation, decoupled from render rate.
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 6) { updateGame(STEP); acc -= STEP; n++; if (!game) return; }
    if (n === 6) acc = 0;
    updateCamera(dt);
    updateBug();
    updatePlayerHud();
    updateAim();
    if (state.reduceFlash && engine.entranceLights) {
      engine.entranceLights.forEach(l => { l.intensity = Math.min(l.intensity, 0.7); });
      if (engine.iceWash) engine.iceWash.intensity = 0;
    }
    game._f = (game._f || 0) + 1;
    if (game._f % 8 === 0) flushIce();
    setCrowdLevel(0.03 + game.crowdExcite * 0.12);

    if (engine.crowdPoints && engine.crowdBaseY) {
      if (game.crowdExcite > 0) game.crowdExcite = Math.max(0, game.crowdExcite - dt * 0.6);
      const pos = engine.crowdPoints.geometry.attributes.position;
      const amp = 0.05 + game.crowdExcite * 0.35;
      const spd = 4 + game.crowdExcite * 10;
      const nowS = performance.now() / 1000;
      for (let i = 0; i < engine.crowdBaseY.length; i++) {
        pos.setY(i, engine.crowdBaseY[i] + Math.abs(Math.sin(nowS * spd + i)) * amp);
      }
      pos.needsUpdate = true;
    }
  }
  engine.renderer.render(engine.scene, engine.camera);
}

// Test hook: advance the simulation n fixed steps without rendering (used by automated balance checks).
export function simulate(n) { for (let i = 0; i < n && game; i++) updateGame(STEP); }

// Alternating outside push and glide. Keep the phase continuous as speed changes.
function animateStride(u, dt, speed) {
  const effort = Math.min(1, speed / 6);
  u.stridePhase = ((u.stridePhase ?? Number(u.info.num || 0)) + dt * (5 + 6 * effort)) % (Math.PI * 2);
  const blend = 1 - Math.exp(-22 * dt);
  u.legs.forEach((leg, i) => {
    const cycle = Math.sin(u.stridePhase + i * Math.PI);
    const push = Math.max(0, cycle) * effort;
    const side = i ? 1 : -1;
    leg.rotation.x += (effort * cycle * (cycle > 0 ? .36 : .09) - leg.rotation.x) * blend;
    leg.rotation.z += (side * (.045 + .29 * push) - leg.rotation.z) * blend;
  });
}

