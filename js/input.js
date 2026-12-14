// Input: menus (keyboard/gamepad → focus navigation) and gameplay (rebindable keys → engine key map).
import { save } from './store.js';
import { game, keys, setJoyVec, togglePause, startFight, triggerShoot, triggerPassOrPoke, triggerDeke, switchSkater, faceoffPress, skipPregame } from './gameplay.js';
import { playSfx } from './audio.js';
import { move, activate, back, handleAction, stepFocused, setDevice, dialogOpen, closeDialog, focused } from './ui.js';
import { isInGame } from './flow.js';
import { isGuest, guestAction, setGuestStick } from './online.js';

// Gameplay reads these engine key names directly (keys.w, keys.shift …).
const HELD = { up: 'w', down: 's', left: 'a', right: 'd', hustle: 'shift', backhand: 'b', lift: 'alt', back: 'c' };

const NAMES = { Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', AltLeft: 'L-Alt', AltRight: 'R-Alt', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', Tab: 'Tab', Enter: 'Enter', Backspace: 'Bksp', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
export function keyName(code) {
  if (!code) return '—';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  return code;
}
export const RESERVED = ['Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'];

let capture = null;
/** Capture the next key press (for rebinding). cb(code | null) — Escape cancels. */
export function captureNextKey(cb) { capture = cb; }

const actionOf = code => Object.keys(save.bindings).find(a => save.bindings[a] === code);

// ---------- gameplay ----------
function gameDown(e) {
  const code = e.code, k = e.key.toLowerCase();
  const modal = document.getElementById('modal').classList.contains('on');
  if (modal) { modalNav(e); return; }
  if (game && game.pregame && !e.repeat) { if (e.preventDefault) e.preventDefault(); skipPregame(); return; }
  if (e.key === 'Escape') { e.preventDefault(); togglePause(); return; }
  if (k.startsWith('arrow')) { keys[k] = true; e.preventDefault(); }
  const act = actionOf(code);
  if (!act) return;
  e.preventDefault();
  if (HELD[act]) { keys[HELD[act]] = true; return; }
  if (!game) return;
  if (isGuest()) { if (!e.repeat) guestAction(act, true); return; }
  if (act === 'shoot') {
    if (game.faceoff > 0) { faceoffPress(); return; }
    if (game.carrier === game.human) game.charging = true;
    else if (!e.repeat) triggerShoot(0);
    return;
  }
  if (e.repeat) return;
  if (act === 'pass') triggerPassOrPoke();
  if (act === 'saucer') { keys.r = true; triggerPassOrPoke(true); }
  if (act === 'fight') startFight();
  if (act === 'deke' || act === 'deke2') triggerDeke();
  if (act === 'switch') switchSkater();
  if (act === 'pause') togglePause();
}
function gameUp(e) {
  const k = e.key.toLowerCase();
  if (k.startsWith('arrow')) keys[k] = false;
  const act = actionOf(e.code);
  if (!act) return;
  if (HELD[act]) keys[HELD[act]] = false;
  if (isGuest()) { guestAction(act, false); return; }
  if (act === 'saucer') keys.r = false;
  if (act === 'shoot' && game && game.charging) triggerShoot(game.shotCharge);
}
// Keyboard control of the in-game pause / intermission / final modals.
let modalIdx = 0;
function modalNav(e) {
  const btns = [...document.querySelectorAll('#modBtns button')];
  if (!btns.length) return;
  if (['ArrowLeft', 'ArrowUp'].includes(e.key)) modalIdx = (modalIdx - 1 + btns.length) % btns.length;
  else if (['ArrowRight', 'ArrowDown', 'Tab'].includes(e.key)) modalIdx = (modalIdx + 1) % btns.length;
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const b = btns[modalIdx] || btns[0]; modalIdx = 0; b.click(); return; }
  else if (e.key === 'Escape' || e.code === save.bindings.pause) { e.preventDefault(); if (game && game.paused && !game.over) togglePause(); return; }
  else return;
  e.preventDefault();
  btns.forEach((b, i) => b.classList.toggle('kfocus', i === modalIdx));
}

// ---------- menus ----------
function menuDown(e) {
  const t = e.target;
  if (t && (t.tagName === 'SELECT' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) {
    if (e.key === 'Enter' || e.key === 'Escape') { t.blur(); e.preventDefault(); }
    return;
  }
  if (document.getElementById('intro').classList.contains('on')) return;
  if (dialogOpen() && e.key === 'Escape') { closeDialog(); return; }
  const map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
  if (map[e.key]) {
    e.preventDefault(); setDevice('kb');
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && stepFocused(e.key === 'ArrowLeft' ? -1 : 1)) return;
    move(map[e.key]); return;
  }
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDevice('kb'); activate(); return; }
  if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); back(); return; }
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'q') handleAction('LB');
  else if (k === 'e') handleAction('RB');
  else if (k === 'x') handleAction('X');
  else if (k === 'y') handleAction('Y');
}

export function initInput() {
  addEventListener('keydown', e => {
    if (capture) { e.preventDefault(); e.stopPropagation(); const cb = capture; capture = null; cb(e.code === 'Escape' ? null : e.code); return; }
    if (!document.body.classList.contains('ready')) return;
    if (isInGame()) gameDown(e); else menuDown(e);
  });
  addEventListener('keyup', e => { if (isInGame()) gameUp(e); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  pollPad();
}

// ---------- gamepad ----------
// Game: left stick skate · A shoot · X pass · B saucer · Y fight · LB/RB deke · LT hustle · RT backhand · Back switch · Start pause
const PAD_GAME = [[0, 'shoot'], [2, 'pass'], [1, 'saucer'], [3, 'fight'], [4, 'deke'], [5, 'deke2'], [6, 'hustle'], [7, 'backhand'], [8, 'switch'], [9, 'pause']];
const padPrev = {};
let navHeld = null, navT = 0, padStick = false;
function pollPad() {
  requestAnimationFrame(pollPad);
  const gp = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean);
  if (!gp) return;
  const pressed = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const edge = i => { const p = pressed(i), was = !!padPrev[i]; padPrev[i] = p; return p && !was; };
  const rel = i => { const p = pressed(i), was = !!padPrev['r' + i]; padPrev['r' + i] = p; return !p && was; };
  const ax = Math.abs(gp.axes[0]) > 0.35 ? gp.axes[0] : 0, ay = Math.abs(gp.axes[1]) > 0.35 ? gp.axes[1] : 0;
  if (isInGame()) {
    const dz = v => (Math.abs(v) > 0.2 ? v : 0);
    const x = dz(gp.axes[0]), z = dz(gp.axes[1]);
    if (x || z) { setJoyVec(x, z); setGuestStick(x, z); padStick = true; } else if (padStick) { setJoyVec(0, 0); setGuestStick(0, 0); padStick = false; }
    const modal = document.getElementById('modal').classList.contains('on');
    PAD_GAME.forEach(([i, act]) => {
      const code = save.bindings[act];
      if (edge(i)) {
        setDevice('pad');
        if (modal) { const ev = { key: i === 0 ? 'Enter' : i === 1 || i === 9 ? 'Escape' : i === 4 ? 'ArrowLeft' : i === 5 ? 'ArrowRight' : '', code: '', preventDefault() {} }; if (ev.key) modalNav(ev); return; }
        gameDown({ code, key: '', repeat: false, preventDefault() {} });
      }
      if (rel(i) && !modal) gameUp({ code, key: '' });
    });
    if (modal) { if (edge(12)) modalNav({ key: 'ArrowUp', preventDefault() {} }); if (edge(13)) modalNav({ key: 'ArrowDown', preventDefault() {} }); }
    return;
  }
  // menus
  if (!document.body.classList.contains('ready')) { if ([0, 9].some(edge)) document.getElementById('bootPress').click(); return; }
  const dir = pressed(12) || ay < 0 ? 'up' : pressed(13) || ay > 0 ? 'down' : pressed(14) || ax < 0 ? 'left' : pressed(15) || ax > 0 ? 'right' : null;
  const now = performance.now();
  if (dir) {
    if (dir !== navHeld || now > navT) {
      setDevice('pad');
      if ((dir === 'left' || dir === 'right') && stepFocused(dir === 'left' ? -1 : 1)) {}
      else move(dir);
      navT = now + (dir === navHeld ? 110 : 380);
      navHeld = dir;
    }
  } else navHeld = null;
  if (edge(0)) { setDevice('pad'); if (document.getElementById('intro').classList.contains('on')) window.__skipIntro && window.__skipIntro(); else activate(); }
  if (edge(1)) { setDevice('pad'); dialogOpen() ? closeDialog() : back(); }
  if (edge(2)) handleAction('X');
  if (edge(3)) handleAction('Y');
  if (edge(4)) handleAction('LB');
  if (edge(5)) handleAction('RB');
}
