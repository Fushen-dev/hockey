// Online play client (Phase 6). Talks to server/server.js over WebSocket.
// Host runs the simulation and streams snapshots; guest streams inputs and renders snapshots.
import { state, TM } from './data.js';
import { save } from './store.js';
import { ONLINE_SERVER } from './online-config.js';
import { startOnlineGame, setRemoteInput, remoteAction, netSnapshot, applySnapshot, keys, game } from './gameplay.js';
import { setMatchContext, enterOnline } from './flow.js';

const SKEY = 'chel27.server';
let ws = null, role = null, peer = null, loop = 0, listeners = new Set();
export const status = { state: 'offline', msg: '', code: '', online: 0, board: [] };
export const serverUrl = () => { try { return localStorage.getItem(SKEY) || ONLINE_SERVER || ''; } catch (e) { return ONLINE_SERVER || ''; } };
export const setServerUrl = u => { try { localStorage.setItem(SKEY, u); } catch (e) {} };
export const onStatus = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(fn => { try { fn(status); } catch (e) {} });
const send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const set = (st, msg = '') => { status.state = st; status.msg = msg; emit(); };

export function connect(url = serverUrl()) {
  if (!/^wss?:\/\//i.test(url)) { set('offline', 'Enter a server address starting with ws:// or wss://'); return; }
  disconnect();
  set('connecting', 'Connecting… The server may take a minute to wake up.');
  try { ws = new WebSocket(url); } catch (e) { set('offline', 'Could not open a connection to that address.'); return; }
  const socket = ws;
  const t = setTimeout(() => {
    if (ws !== socket || socket.readyState === 1) return;
    disconnect();
    set('offline', 'Server did not answer. Try Connect again.');
  }, 80000);
  socket.onopen = () => {
    clearTimeout(t);
    if (ws !== socket) return;
    setServerUrl(url);
    send({ t: 'hello', name: save.profile.tag, team: state.home });
  };
  socket.onclose = () => {
    clearTimeout(t);
    if (ws !== socket) return;
    const was = status.state;
    ws = null; stopLoop();
    if (was === 'playing') set('offline', 'Connection lost — the match ended.');
    else if (was !== 'offline') set('offline', 'Disconnected.');
  };
  socket.onerror = () => {};
  socket.onmessage = e => { if(ws!==socket) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } handle(m); };
}
export function disconnect() { stopLoop(); if (ws) { try { ws.close(); } catch (e) {} } ws = null; role = null; set('offline', ''); }
export const createRoom = () => { send({ t: 'hello', name: save.profile.tag, team: state.home }); send({ t: 'create' }); };
export const joinRoom = code => { send({ t: 'hello', name: save.profile.tag, team: state.home }); send({ t: 'join', code: String(code).trim().toUpperCase() }); };
export const quickMatch = () => { send({ t: 'hello', name: save.profile.tag, team: state.home }); send({ t: 'queue' }); set('queued', 'Searching for an opponent…'); };
export const cancel = () => { send({ t: 'leave' }); set('lobby', ''); };
export const getLeaderboard = () => send({ t: 'leaderboard' });

function handle(m) {
  if (m.t === 'welcome') { status.online = m.online; set('lobby', `Connected · ${m.online} player${m.online === 1 ? '' : 's'} online`); getLeaderboard(); }
  else if (m.t === 'created') { status.code = m.code; set('hosting', `Room ${m.code} — share this code with your opponent`); }
  else if (m.t === 'queued') set('queued', 'Searching for an opponent…');
  else if (m.t === 'error') set(status.state === 'offline' ? 'offline' : 'lobby', m.msg);
  else if (m.t === 'leaderboard') { status.board = m.rows || []; emit(); }
  else if (m.t === 'matched') begin(m);
  else if (m.t === 'peer-left') { if (status.state === 'playing') { set('lobby', `${peer ? peer.name : 'Opponent'} left the match.`); endMatchFromNetwork(); } else set('lobby', 'Opponent left.'); }
  else if (m.t === 'relay') onRelay(m.d);
}

function begin(m) {
  role = m.role; peer = m.peer;
  const theirs = TM[peer.team] ? peer.team : 'MTL';
  const mine = TM[state.home] ? state.home : 'TOR';
  // Host is always the engine's home side; guest controls the away side.
  if (role === 'host') { state.away = theirs === mine ? Object.keys(TM).find(t => t !== mine) : theirs; }
  else { const myTeam = mine; state.home = theirs; state.away = myTeam === theirs ? Object.keys(TM).find(t => t !== theirs) : myTeam; }
  state.mode = '5v5'; state.homeUni = 'home'; state.awayUni = 'away'; state.arena = TM[state.home].arena;
  set('playing', `Playing ${peer.name}`);
  setMatchContext({ returnTo: 'online', params: {}, cleanup: () => { leaveMatch(); }, onResult: () => {} });
  enterOnline(() => {
    startOnlineGame({ role, onFinal: r => send({ t: 'result', gf: r.gf, ga: r.ga, ot: r.ot }) });
    startLoop();
  });
}
function onRelay(d) {
  if (!d) return;
  if (role === 'host') { if (d.k === 'in') setRemoteInput(d); else if (d.k === 'act') remoteAction(d.a, d.p); }
  else if (d.k === 'snap') applySnapshot(d.s);
}
function startLoop() {
  stopLoop();
  loop = setInterval(() => {
    if (!game) return;
    if (role === 'host') send({ t: 'relay', d: { k: 'snap', s: netSnapshot() } });
    else {
      const x = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0), z = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
      const upIce = state.cam === 'endzone' || state.cam === 'chase';
      const dx = x + (padVec.x || 0), dz = z + (padVec.z || 0);
      send({ t: 'relay', d: { k: 'in', x: upIce ? -dz : dx, z: upIce ? dx : dz, sh: !!keys.shift, c: !!keys.c, b: !!keys.b, l: !!keys.alt } });
    }
  }, 33);
}
function stopLoop() { clearInterval(loop); loop = 0; }
const padVec = { x: 0, z: 0 };
export const setGuestStick = (x, z) => { padVec.x = x; padVec.z = z; };
// Guest button presses go straight to the host.
let chargeStart = 0;
export function guestAction(act, down) {
  if (act === 'shoot') {
    if (down) { chargeStart = performance.now(); if (game && game.faceoff > 0) send({ t: 'relay', d: { k: 'act', a: 'shoot', p: 0.3 } }); return; }
    if (game && game.faceoff > 0) return;
    send({ t: 'relay', d: { k: 'act', a: 'shoot', p: Math.min(1, (performance.now() - chargeStart) / 690) } });
    return;
  }
  if (down && ['pass', 'saucer', 'deke', 'deke2', 'switch'].includes(act)) send({ t: 'relay', d: { k: 'act', a: act === 'deke2' ? 'deke' : act } });
}
export const isGuest = () => role === 'guest' && status.state === 'playing';
export function leaveMatch() { send({ t: 'leave' }); stopLoop(); role = null; if (ws) set('lobby', 'Left the match.'); }
function endMatchFromNetwork() { stopLoop(); import('./gameplay.js').then(m => m.game && m.showModal && m.game && (m.game.over = true, m.showModal('MATCH ENDED', 'Your opponent disconnected.', [['Back to Online', () => document.dispatchEvent(new CustomEvent('chel:leave-online'))]]))); }
