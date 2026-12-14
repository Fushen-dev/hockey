import { houseLights, updateBowl } from './arena-show.js';
// Highlight library (Phase 4): goals, glove saves and big hits are captured automatically during games,
// stored in IndexedDB on this device, and replayed in the 3D engine with switchable cameras and speed.
import { TM, state, customPro, ARENAS } from './data.js';
import { skate, replayPose, releasePlayer } from './skater.js';
import { initEngine, engine, createSkater, addMesh, mat, paintIce, recolorCrowd, applyArena, resizeEngine } from './engine3d.js';
import * as stage from './stage.js';
import { stopMusic, startMusic } from './menuaudio.js';

const DB = 'chel27', STORE = 'highlights', MAX = 40;
function db() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no indexeddb'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
const tx = (mode, fn) => db().then(d => new Promise((res, rej) => { const t = d.transaction(STORE, mode); const out = fn(t.objectStore(STORE)); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out); t.onerror = () => rej(t.error); }));

export async function saveHighlight(h) {
  try {
    await tx('readwrite', s => s.add(h));
    const all = await listHighlights();
    if (all.length > MAX) await Promise.all(all.slice(MAX).map(x => deleteHighlight(x.id)));
  } catch (e) { /* storage unavailable — highlights simply aren't kept */ }
}
export async function listHighlights() {
  try { const all = await tx('readonly', s => s.getAll()); return (all || []).sort((a, b) => b.date - a.date); } catch (e) { return []; }
}
export function deleteHighlight(id) { return tx('readwrite', s => s.delete(id)).catch(() => {}); }
export function clearHighlights() { return tx('readwrite', s => s.clear()).catch(() => {}); }

// ---------------- viewer ----------------
const CAMS = [['broadcast', 'Broadcast'], ['goalline', 'Goal-line'], ['follow', 'Player follow'], ['overhead', 'Overhead'], ['free', 'Free (drag)']];
let V = null;

export function playHighlight(h, onExit) {
  const eng = initEngine();
  if (!eng) return false;
  for (const o of [...engine.scene.children]) if (o.userData.gameObject) { releasePlayer(o); engine.scene.remove(o); }
  const H = TM[h.home] || TM[state.home], A = TM[h.away] || TM[state.away];
  houseLights(engine, null, state, H, A);
  engine.drawRibbon(H);
  recolorCrowd(H.c, A.c); paintIce(H, A); applyArena(ARENAS[H.arena] || ARENAS.citadel, H);
  const actors = h.players.map(p => {
    const team = p.side === 0 ? H : A;
    const m = createSkater(team, { name: p.name, num: p.num }, p.goalie, p.custom ? customPro : null, p.side === 1);
    m.userData.gameObject = true;
    return m;
  });
  const puck = addMesh(engine.scene, new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20), mat('#111317', 0.35), 0, 0.05, 0);
  puck.userData.gameObject = true;
  stopMusic(0.4);
  stage.pauseStage(true);
  document.body.classList.add('in-game', 'in-highlight');
  resizeEngine();
  const hud = document.getElementById('hlHud') || Object.assign(document.createElement('div'), { id: 'hlHud' });
  document.getElementById('gameWrap').append(hud);
  V = { h, actors, puck, idx: 0, speed: 0.5, cam: h.kind === 'goal' ? 1 : 0, paused: false, yaw: 0.6, onExit, hud, last: performance.now(), raf: 0 };
  paintHud();
  addEventListener('keydown', onKey, true);
  hud.addEventListener('click', onHudClick);
  const el = engine.renderer.domElement;
  V.drag = e => { if (V && CAMS[V.cam][0] === 'free' && e.buttons) V.yaw += e.movementX * 0.01; };
  el.addEventListener('pointermove', V.drag);
  V.raf = requestAnimationFrame(tick);
  return true;
}

function paintHud() {
  const h = V.h;
  V.hud.innerHTML = `<div class="hl-top"><b>${h.label}</b><small>${TM[h.away]?.a || ''} @ ${TM[h.home]?.a || ''} · ${h.score[0]}-${h.score[1]} · ${new Date(h.date).toLocaleDateString()}</small></div>
  <div class="hl-bar"><button data-a="cam">Camera: ${CAMS[V.cam][1]} <kbd>C</kbd></button><button data-a="speed">Speed: ${V.speed}x <kbd>S</kbd></button><button data-a="pause">${V.paused ? 'Play' : 'Pause'} <kbd>Space</kbd></button><button data-a="restart">Restart <kbd>R</kbd></button><button data-a="exit">Exit <kbd>Esc</kbd></button></div>
  <div class="hl-prog"><i style="width:${(V.idx / Math.max(1, V.h.frames.length - 1)) * 100}%"></i></div>`;
}
function act(a) {
  if (!V) return;
  if (a === 'cam') V.cam = (V.cam + 1) % CAMS.length;
  if (a === 'speed') V.speed = V.speed === 0.25 ? 0.5 : V.speed === 0.5 ? 1 : 0.25;
  if (a === 'pause') V.paused = !V.paused;
  if (a === 'restart') { V.idx = 0; V.paused = false; }
  if (a === 'exit') return closeViewer();
  paintHud();
}
function onHudClick(e) { const b = e.target.closest('button[data-a]'); if (b) act(b.dataset.a); }
function onKey(e) {
  if (!V) return;
  const k = e.key.toLowerCase();
  const map = { c: 'cam', s: 'speed', ' ': 'pause', r: 'restart', escape: 'exit', backspace: 'exit' };
  e.stopImmediatePropagation();
  if (map[k]) { e.preventDefault(); act(map[k]); }
}

function tick(now) {
  if (!V) return;
  V.raf = requestAnimationFrame(tick);
  const dt = Math.max(0, Math.min(0.1, (now - V.last) / 1000)); V.last = Math.max(V.last, now);
  const F = V.h.frames, n = F.length;
  if (!n) return;
  V.idx = Math.max(0, V.idx);
  if (!V.paused) { V.idx += dt * 30 * V.speed; if (V.idx >= n - 1) { V.idx = n - 1; V.paused = true; paintHud(); } }
  const i0 = Math.floor(V.idx), i1 = Math.min(n - 1, i0 + 1), k = V.idx - i0, a = F[i0], b = F[i1];
  const L = (x, y) => x + (y - x) * k;
  V.puck.position.set(L(a[0], b[0]), L(a[1], b[1]), L(a[2], b[2]));
  V.actors.forEach((m, j) => {
    const o = 3 + j * 3, px = m.position.x, pz = m.position.z;
    m.position.set(L(a[o], b[o]), 0, L(a[o + 1], b[o + 1]));
    m.rotation.y = a[o + 2];
    const sp = Math.hypot(m.position.x - px, m.position.z - pz) / Math.max(dt, 1e-3);
    const t = now / 1000;
    if(m.userData.rigged){
      const pose=V.h.poses?.[i0]?.[j];
      if(pose) replayPose(m,...pose);
      else if(!V.paused) skate(m,dt*V.speed,sp/V.speed);
      return;
    }
    if (!m.userData.goalie) m.userData.legs.forEach((l, q) => (l.rotation.x = Math.sin(t * 11 * V.speed + q * Math.PI) * Math.min(0.6, sp * 0.08)));
  });
  // camera
  const P = V.puck.position, side = V.h.side || 0, gx = side === 0 ? 17.45 : -17.45, cam = engine.camera;
  const foc = V.actors[V.h.focus] || null, c = CAMS[V.cam][0];
  let pos, look = new THREE.Vector3(P.x, 0.5, P.z);
  if (c === 'goalline') { pos = new THREE.Vector3(gx + (side === 0 ? 2.4 : -2.4), 0.55, 2.8); look = new THREE.Vector3(gx - (side === 0 ? 3 : -3), 0.5, P.z * 0.5); }
  else if (c === 'overhead') pos = new THREE.Vector3(P.x, 15, P.z + 0.01);
  else if (c === 'follow' && foc) { pos = new THREE.Vector3(foc.position.x - (side === 0 ? 3.8 : -3.8), 2.0, foc.position.z + 2.6); look = new THREE.Vector3(foc.position.x, 1, foc.position.z); }
  else if (c === 'free') pos = new THREE.Vector3(P.x + Math.sin(V.yaw) * 7, 3.2, P.z + Math.cos(V.yaw) * 7);
  else pos = new THREE.Vector3(P.x * 0.48, 14, 19 + P.z * 0.2);
  cam.position.lerp(pos, Math.min(1, dt * 5));
  cam.lookAt(look);
  if (Math.floor(V.idx) % 6 === 0) { const bar = V.hud.querySelector('.hl-prog i'); if (bar) bar.style.width = `${(V.idx / Math.max(1, n - 1)) * 100}%`; }
  updateBowl(engine, { players: V.actors, refs: [] }, TM[V.h.home] || TM[state.home]);
  engine.renderer.render(engine.scene, cam);
}

export function closeViewer() {
  if (!V) return;
  cancelAnimationFrame(V.raf);
  removeEventListener('keydown', onKey, true);
  engine.renderer.domElement.removeEventListener('pointermove', V.drag);
  V.actors.forEach(m => {releasePlayer(m); engine.scene.remove(m);}); engine.scene.remove(V.puck);
  V.hud.remove();
  const cb = V.onExit; V = null;
  document.body.classList.remove('in-game', 'in-highlight');
  stage.pauseStage(false);
  startMusic();
  cb && cb();
}
export const viewerOpen = () => !!V;
