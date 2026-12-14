// Chel 27 online server: rooms (private codes + public matchmaking), a message relay between the
// two players in a room, and a persistent leaderboard. The host's browser runs the authoritative
// simulation; this server only routes messages, so it stays tiny and cheap to host.
import http from 'node:http';
import fs from 'node:fs';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 8787;
const LB_FILE = process.env.LEADERBOARD_FILE || './leaderboard.json';
const MAX_MSG = 16 * 1024;
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // optional allow-list

let board = {};
try { board = JSON.parse(fs.readFileSync(LB_FILE, 'utf8')); } catch (e) { board = {}; }
let saveT = 0;
const saveBoard = () => { clearTimeout(saveT); saveT = setTimeout(() => fs.writeFile(LB_FILE, JSON.stringify(board), () => {}), 500); };
const top = () => Object.entries(board).map(([name, r]) => ({ name, ...r, pts: r.w * 2 + r.otl })).sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga)).slice(0, 25);

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.url === '/leaderboard') { res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(top())); }
  res.setHeader('Content-Type', 'text/plain');
  res.end(`Chel 27 server OK · ${wss.clients.size} connected · ${rooms.size} rooms`);
});
const wss = new WebSocketServer({ server, maxPayload: MAX_MSG });

const rooms = new Map();   // code -> { host, guest, public }
const queue = [];          // sockets waiting for a public match
const code6 = () => { let c; do c = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join(''); while (rooms.has(c)); return c; };
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const clean = s => String(s || '').replace(/[^\w .\-]/g, '').slice(0, 20) || 'PLAYER';
const peerOf = ws => { const r = rooms.get(ws.room); return r ? (r.host === ws ? r.guest : r.host) : null; };

function leave(ws) {
  const i = queue.indexOf(ws); if (i >= 0) queue.splice(i, 1);
  const r = rooms.get(ws.room);
  if (r) { send(peerOf(ws), { t: 'peer-left' }); rooms.delete(ws.room); if (r.host) r.host.room = null; if (r.guest) r.guest.room = null; }
  ws.room = null;
}
function start(r) {
  send(r.host, { t: 'matched', role: 'host', code: r.code, peer: { name: r.guest.name, team: r.guest.team } });
  send(r.guest, { t: 'matched', role: 'guest', code: r.code, peer: { name: r.host.name, team: r.host.team } });
}

wss.on('connection', (ws, req) => {
  if (ORIGINS.length && !ORIGINS.includes(req.headers.origin)) { ws.close(1008, 'origin not allowed'); return; }
  ws.name = 'PLAYER'; ws.team = 'TOR'; ws.room = null; ws.alive = true;
  ws.on('pong', () => (ws.alive = true));
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    switch (m.t) {
      case 'hello': ws.name = clean(m.name); ws.team = clean(m.team).toUpperCase().slice(0, 3); send(ws, { t: 'welcome', online: wss.clients.size }); break;
      case 'create': { leave(ws); const code = code6(); rooms.set(code, { code, host: ws, guest: null }); ws.room = code; send(ws, { t: 'created', code }); break; }
      case 'join': {
        const r = rooms.get(String(m.code || '').toUpperCase());
        if (!r || r.guest) return send(ws, { t: 'error', msg: r ? 'Room is full.' : 'No room with that code.' });
        leave(ws); r.guest = ws; ws.room = r.code; start(r); break;
      }
      case 'queue': {
        leave(ws);
        const other = queue.shift();
        if (other && other.readyState === 1) { const code = code6(), r = { code, host: other, guest: ws, public: true }; rooms.set(code, r); other.room = ws.room = code; start(r); }
        else { queue.push(ws); send(ws, { t: 'queued' }); }
        break;
      }
      case 'relay': send(peerOf(ws), { t: 'relay', d: m.d }); break;
      case 'result': {
        const r = rooms.get(ws.room); if (!r || r.host !== ws || r.reported) break;
        r.reported = true;
        const [a, b] = [r.host.name, r.guest ? r.guest.name : null]; if (!b) break;
        const gh = +m.gf || 0, ga = +m.ga || 0, ot = !!m.ot;
        for (const [n, gf, gA] of [[a, gh, ga], [b, ga, gh]]) {
          const x = (board[n] = board[n] || { w: 0, l: 0, otl: 0, gf: 0, ga: 0 });
          x.gf += gf; x.ga += gA; if (gf > gA) x.w++; else if (ot) x.otl++; else x.l++;
        }
        saveBoard(); break;
      }
      case 'leaderboard': send(ws, { t: 'leaderboard', rows: top() }); break;
      case 'leave': leave(ws); break;
    }
  });
  ws.on('close', () => leave(ws));
});
setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 30000);
server.listen(PORT, () => console.log(`Chel 27 server listening on :${PORT}`));
