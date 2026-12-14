import { register, h, btn, setFocus, toast, rerender, current } from '../ui.js';
import { TM, state } from '../data.js';
import { save } from '../store.js';
import { crest, stageFor } from '../app.js';
import * as ON from '../online.js';

let off = null, joinCode = '';
register('online', {
  title: 'Online Play', kicker: 'Play',
  render(el) {
    stageFor('online', 'teams');
    const S = ON.status;
    const url = h('input', { type: 'text', value: ON.serverUrl(), placeholder: 'wss://your-server.onrender.com', spellcheck: 'false', 'aria-label': 'Server address', style: { textTransform: 'none', fontStyle: 'normal', fontFamily: 'var(--body)', fontSize: '.9rem' } });
    const code = h('input', { type: 'text', value: joinCode, placeholder: 'ABC123', maxlength: 6, spellcheck: 'false', 'aria-label': 'Room code' });
    code.addEventListener('input', () => (joinCode = code.value.toUpperCase()));
    const connected = ['lobby', 'hosting', 'queued'].includes(S.state);
    const left = [
      h('h1', { class: 'h-xl', 'data-a': '' }, 'Online'),
      h('p', { class: 'lede', 'data-a': '' }, `Play ${TM[state.home].full} against a real opponent. You play as ${save.profile.tag} — change your gamertag and team in Settings → Profile and Team Select.`),
      h('div', { class: 'ts-opts', 'data-a': '' },
        h('div', { class: 'f text-row', 'data-key': 'url', onclick: () => url.focus() }, h('span', { class: 'opt-l' }, 'Server address'), url)),
      h('div', { class: 'fr-btns', 'data-a': '' },
        S.state === 'offline' || S.state === 'connecting' ? btn(S.state === 'connecting' ? 'Connecting…' : 'Connect', () => ON.connect(url.value.trim()), 'primary', { key: 'connect', 'data-autofocus': '' }) : btn('Disconnect', () => ON.disconnect(), '', { key: 'disc' })),
      h('div', { class: 'desc-box', 'data-a': '' }, S.msg || (ON.serverUrl() ? 'Press Connect.' : 'No server set yet. Deploy the free server in the server/ folder (see server/README.md), then paste its wss:// address here.'))
    ];
    if (connected) left.push(
      h('div', { class: 'ts-opts', 'data-a': '' }, h('div', { class: 'f text-row', 'data-key': 'code', onclick: () => code.focus() }, h('span', { class: 'opt-l' }, 'Room code'), code)),
      h('div', { class: 'fr-btns', 'data-a': '' },
        btn('Quick match', () => ON.quickMatch(), 'primary', { key: 'quick', 'data-autofocus': '' }),
        btn('Create private room', () => ON.createRoom(), '', { key: 'create' }),
        btn('Join room', () => (joinCode.length === 6 ? ON.joinRoom(joinCode) : toast('Enter the 6-character room code', 'warn')), '', { key: 'join' }),
        S.state === 'queued' || S.state === 'hosting' ? btn('Cancel', () => ON.cancel(), '', { key: 'cancel' }) : null));
    if (S.state === 'hosting') left.push(h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Your room code'), h('div', { class: 'h-xl', style: { letterSpacing: '.12em' } }, S.code)));
    const board = h('div', { class: 'panel scroll', 'data-a': '', style: { minHeight: 0 } }, h('div', { class: 'ros-h' }, 'Leaderboard'),
      S.board.length ? h('table', { class: 'tbl' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Player'), h('th', { class: 'n' }, 'W'), h('th', { class: 'n' }, 'L'), h('th', { class: 'n' }, 'OTL'), h('th', { class: 'n' }, 'PTS')),
        ...S.board.map((r, i) => h('tr', { class: 'f' + (r.name === save.profile.tag ? ' me' : ''), 'data-key': 'lb' + i }, h('td', {}, i + 1), h('td', {}, r.name), h('td', { class: 'n' }, r.w), h('td', { class: 'n' }, r.l), h('td', { class: 'n' }, r.otl), h('td', { class: 'n' }, h('b', {}, r.pts)))))
        : h('div', { class: 'empty' }, connected ? 'No results yet — be the first.' : 'Connect to see the leaderboard.'));
    el.append(h('div', { class: 'info' }, h('div', { class: 'info-l', style: { justifyContent: 'flex-start', gap: '.8rem', paddingTop: '.5rem', overflowY: 'auto' } }, ...left),
      h('div', { class: 'info-r' }, h('div', { class: 'panel sum-card', 'data-a': '', html: `<div class="kicker">Your team</div><div style="display:flex;gap:1rem;align-items:center;margin-top:.6rem"><span style="width:4rem">${crest(state.home, { wordmark: false })}</span><b class="h-m">${TM[state.home].full}</b></div>` }), board)));
    if (off) off();
    let lastState = S.state, lastMsg = S.msg, lastLen = S.board.length;
    off = ON.onStatus(s => { if (current() && current().name === 'online' && (s.state !== lastState || s.msg !== lastMsg || s.board.length !== lastLen) && s.state !== 'playing') { lastState = s.state; lastMsg = s.msg; lastLen = s.board.length; rerender(); } });
  },
  leave() { if (off) { off(); off = null; } }
});
