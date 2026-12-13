// UI framework: screen router with cinematic transitions, spatial focus navigation
// (keyboard / mouse / gamepad share one focus model), reusable option rows, hint bar, toasts, dialogs.
import { uiSound } from './menuaudio.js';

const $ = (s, r = document) => r.querySelector(s);
export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
  return el;
};

const screens = {};
const stack = [];
let cur = null;
let focusEl = null;
let device = 'kb'; // 'kb' | 'pad' | 'mouse'
let busy = false;
export const ctx = { onTab: null, onAction: null }; // set by the active screen

export function register(name, def) { screens[name] = def; }
export const current = () => cur;

/** Navigate to a screen. opts.replace replaces the top of the stack; opts.root clears it. */
export function go(name, params = {}, opts = {}) {
  const def = screens[name];
  if (!def) { console.warn('No screen', name); return; }
  if (cur && !opts.replace && !opts.root && !opts.fromBack) stack.push({ name: cur.name, params: cur.params, focusKey: focusEl?.dataset.key });
  if (opts.root) stack.length = 0;
  const host = $('#screens');
  const prev = cur;
  if (prev) {
    prev.def.leave && prev.def.leave(prev);
    prev.el.classList.add('out');
    prev.el.style.pointerEvents = 'none';
    setTimeout(() => prev.el.remove(), 380);
  }
  const el = h('section', { class: `scr scr-${name} in`, 'data-screen': name });
  host.append(el);
  ctx.onTab = null; ctx.onAction = null;
  cur = { name, def, el, params };
  document.body.dataset.screen = name;
  def.render(el, params, cur);
  stagger(el);
  setTopbar(def);
  setHints(def.hints || defaultHints());
  setTimeout(() => el.classList.remove('in'), 700);
  // restore focus when coming back
  // Focus: a remembered element (coming back) > whatever render() focused > data-autofocus > first focusable.
  const restoreKey = opts.focusKey;
  const restored = restoreKey && el.querySelector(`.f[data-key="${CSS.escape(restoreKey)}"]`);
  if (restored) setFocus(restored, true);
  else if (!(focusEl && el.contains(focusEl))) {
    const target = el.querySelector('.f[data-autofocus]') || el.querySelector('.f');
    if (target) setFocus(target, true); else focusEl = null;
  }
}

export function back() {
  if (busy) return;
  if (cur?.def.onBack && cur.def.onBack() === false) return;
  const prev = stack.pop();
  if (!prev) return;
  uiSound('back');
  go(prev.name, prev.params, { fromBack: true, focusKey: prev.focusKey });
}
export const canBack = () => stack.length > 0;
export function rerender(keepFocus = true) {
  if (!cur) return;
  const key = focusEl?.dataset.key;
  cur.el.innerHTML = '';
  cur.def.render(cur.el, cur.params, cur);
  const t = (keepFocus && key && cur.el.querySelector(`.f[data-key="${CSS.escape(key)}"]`)) || cur.el.querySelector('.f[data-autofocus]') || cur.el.querySelector('.f');
  if (t) setFocus(t, true);
}

function stagger(root) {
  root.querySelectorAll('[data-a]').forEach((n, i) => n.style.setProperty('--d', `${Math.min(i, 14) * 45}ms`));
}

// ---------- top bar & hints ----------
export function setTopbar(def) {
  const crumb = $('#crumb');
  if (def.title) { crumb.innerHTML = `<small>${def.kicker || ''}</small><b>${def.title}</b>`; crumb.classList.add('on'); }
  else crumb.classList.remove('on');
  $('#tabs').classList.toggle('on', !!def.tabs);
  document.body.classList.toggle('has-back', stack.length > 0);
}

const KEYCAP = {
  kb: { A: 'Enter', B: 'Esc', X: 'X', Y: 'Y', LB: 'Q', RB: 'E', LR: '← →', NAV: '↑ ↓ ← →' },
  pad: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LR: 'D-Pad ← →', NAV: 'D-Pad' }
};
export function defaultHints() { return [['NAV', 'Navigate'], ['A', 'Select'], ...(stack.length ? [['B', 'Back']] : [])]; }
let lastHints = [];
export function setHints(list) {
  lastHints = list;
  const map = KEYCAP[device === 'pad' ? 'pad' : 'kb'];
  $('#hints').innerHTML = list.map(([k, t, act]) => `<button class="hint" data-hint="${k}" ${act ? `data-act="${act}"` : ''}><kbd class="k-${k}">${map[k] || k}</kbd><span>${t}</span></button>`).join('');
}
export function setDevice(d) { if (d === device) return; device = d; document.body.dataset.input = d; setHints(lastHints); }
export const getDevice = () => device;

// ---------- focus & spatial navigation ----------
function focusables() {
  const layer = $('#dialog.on') || (cur && cur.el);
  if (!layer) return [];
  return [...layer.querySelectorAll('.f')].filter(e => !e.disabled && e.offsetParent !== null && !e.closest('.hidden'));
}

export function setFocus(el, silent = false) {
  if (!el || el === focusEl) return;
  if (focusEl) focusEl.classList.remove('focus');
  focusEl = el;
  el.classList.add('focus');
  const sc = el.closest('.scroll');
  if (sc) {
    const r = el.getBoundingClientRect(), s = sc.getBoundingClientRect();
    if (r.top < s.top + 8) sc.scrollBy({ top: r.top - s.top - 24, behavior: 'smooth' });
    else if (r.bottom > s.bottom - 8) sc.scrollBy({ top: r.bottom - s.bottom + 24, behavior: 'smooth' });
    if (r.left < s.left + 8) sc.scrollBy({ left: r.left - s.left - 24, behavior: 'smooth' });
    else if (r.right > s.right - 8) sc.scrollBy({ left: r.right - s.right + 24, behavior: 'smooth' });
  }
  if (!silent) uiSound('move');
  el.dispatchEvent(new CustomEvent('focusin:ui', { bubbles: true }));
}
export const focused = () => focusEl;

export function move(dir) {
  const list = focusables();
  if (!list.length) return;
  if (!focusEl || !list.includes(focusEl)) { setFocus(list[0]); return; }
  // Explicit overrides: data-up / data-down / data-left / data-right = key of the target
  const ov = focusEl.dataset[dir];
  if (ov) { const t = list.find(e => e.dataset.key === ov); if (t) { setFocus(t); return; } }
  const r0 = focusEl.getBoundingClientRect();
  const c0 = { x: r0.left + r0.width / 2, y: r0.top + r0.height / 2 };
  let best = null, bestScore = Infinity;
  for (const e of list) {
    if (e === focusEl) continue;
    const r = e.getBoundingClientRect();
    const c = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    let main, cross;
    if (dir === 'up') { if (r.bottom > r0.top + 4) continue; main = r0.top - r.bottom; cross = Math.max(0, Math.max(r.left, r0.left) > Math.min(r.right, r0.right) ? Math.abs(c.x - c0.x) : 0); }
    else if (dir === 'down') { if (r.top < r0.bottom - 4) continue; main = r.top - r0.bottom; cross = Math.max(r.left, r0.left) > Math.min(r.right, r0.right) ? Math.abs(c.x - c0.x) : 0; }
    else if (dir === 'left') { if (r.right > r0.left + 4) continue; main = r0.left - r.right; cross = Math.max(r.top, r0.top) > Math.min(r.bottom, r0.bottom) ? Math.abs(c.y - c0.y) : 0; }
    else { if (r.left < r0.right - 4) continue; main = r.left - r0.right; cross = Math.max(r.top, r0.top) > Math.min(r.bottom, r0.bottom) ? Math.abs(c.y - c0.y) : 0; }
    const score = Math.max(0, main) + cross * 2.2 + (dir === 'up' || dir === 'down' ? Math.abs(c.x - c0.x) * 0.15 : Math.abs(c.y - c0.y) * 0.15);
    if (score < bestScore) { bestScore = score; best = e; }
  }
  if (best) setFocus(best);
  else if (focusEl.dataset.wrap) { /* no-op */ }
}

export function activate() {
  if (!focusEl) return;
  if (focusEl._step) { focusEl._step(1); return; }
  if (focusEl.tagName === 'INPUT') { focusEl.focus(); return; }
  uiSound('select');
  focusEl.click();
}
export function stepFocused(d) {
  if (focusEl && focusEl._step) { focusEl._step(d); return true; }
  return false;
}

// Mouse: hovering a focusable focuses it.
document.addEventListener('mouseover', e => {
  const f = e.target.closest && e.target.closest('.f');
  if (f && f !== focusEl && focusables().includes(f)) { setDevice('mouse'); setFocus(f); }
});
document.addEventListener('click', e => {
  const hb = e.target.closest && e.target.closest('.hint');
  if (hb) handleAction(hb.dataset.hint);
});

export function handleAction(k) {
  if (k === 'A') activate();
  else if (k === 'B') back();
  else if (k === 'LB' && ctx.onTab) ctx.onTab(-1);
  else if (k === 'RB' && ctx.onTab) ctx.onTab(1);
  else if (ctx.onAction) ctx.onAction(k);
}

// ---------- reusable controls ----------
/** Option row: ‹ value › with left/right stepping. opts: {label, options:[[value,text]], get, set, desc, key, lock} */
export function optRow(o) {
  const vals = o.options;
  const idxOf = () => Math.max(0, vals.findIndex(v => String(v[0]) === String(o.get())));
  const valEl = h('b', { class: 'opt-v' });
  const dots = h('i', { class: 'opt-dots' });
  const row = h('div', { class: 'f opt' + (o.lock ? ' locked' : ''), 'data-key': o.key || o.label, 'data-a': '' },
    h('span', { class: 'opt-l' }, o.label, o.lock ? h('em', { class: 'tag' }, o.lock) : null),
    h('span', { class: 'opt-c' },
      h('button', { class: 'opt-arr', tabindex: -1, 'aria-label': 'Previous', onclick: e => { e.stopPropagation(); row._step(-1); } }, '‹'),
      valEl,
      h('button', { class: 'opt-arr', tabindex: -1, 'aria-label': 'Next', onclick: e => { e.stopPropagation(); row._step(1); } }, '›')),
    dots);
  const paint = () => {
    const i = idxOf();
    valEl.textContent = vals[i][1];
    dots.innerHTML = vals.length <= 8 ? vals.map((_, j) => `<s class="${j === i ? 'on' : ''}"></s>`).join('') : '';
    valEl.classList.remove('pop'); void valEl.offsetWidth; valEl.classList.add('pop');
  };
  row._step = d => {
    if (o.lock) { uiSound('error'); return; }
    const i = (idxOf() + d + vals.length) % vals.length;
    o.set(vals[i][0]); uiSound('value'); paint();
    o.onChange && o.onChange(vals[i][0]);
    row.dispatchEvent(new CustomEvent('change:ui', { bubbles: true }));
  };
  row.addEventListener('focusin:ui', () => o.onFocus && o.onFocus(o));
  if (o.desc) row.dataset.desc = o.desc;
  paint();
  return row;
}

/** Slider row 0..1 (or min..max). */
export function sliderRow(o) {
  const min = o.min ?? 0, max = o.max ?? 1, step = o.step ?? 0.1;
  const fill = h('i', { class: 'sl-fill' });
  const val = h('b', { class: 'opt-v' });
  const bar = h('span', { class: 'sl-bar' }, fill);
  const row = h('div', { class: 'f opt slider', 'data-key': o.key || o.label, 'data-a': '' },
    h('span', { class: 'opt-l' }, o.label),
    h('span', { class: 'opt-c' }, bar, val));
  const paint = () => {
    const v = o.get(); const k = (v - min) / (max - min);
    fill.style.width = `${k * 100}%`; val.textContent = o.fmt ? o.fmt(v) : Math.round(k * 100);
  };
  row._step = d => {
    const v = Math.round(Math.min(max, Math.max(min, o.get() + d * step)) / step) * step;
    o.set(+v.toFixed(3)); uiSound('value'); paint(); o.onChange && o.onChange(v);
    row.dispatchEvent(new CustomEvent('change:ui', { bubbles: true }));
  };
  bar.addEventListener('pointerdown', e => {
    const set = ev => { const r = bar.getBoundingClientRect(); const k = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)); o.set(+(min + Math.round((k * (max - min)) / step) * step).toFixed(3)); paint(); o.onChange && o.onChange(o.get()); };
    set(e); const mv = ev => set(ev); const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
  if (o.desc) row.dataset.desc = o.desc;
  paint();
  return row;
}

export function btn(label, onClick, cls = '', attrs = {}) {
  return h('button', { class: `f btn ${cls}`, 'data-key': attrs.key || label, 'data-a': '', onclick: onClick, ...attrs }, label);
}

// ---------- toast & dialog ----------
export function toast(msg, kind = '') {
  const t = h('div', { class: `toast ${kind}` }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}

let dialogPrevFocus = null;
export function dialog(title, body, buttons) {
  const d = $('#dialog');
  dialogPrevFocus = focusEl;
  d.innerHTML = '';
  const box = h('div', { class: 'dlg' }, h('h3', {}, title), h('p', {}, body), h('div', { class: 'dlg-btns' },
    buttons.map(([t, fn], i) => btn(t, () => { closeDialog(); fn && fn(); }, i === 0 ? 'primary' : ''))));
  d.append(box); d.classList.add('on');
  setFocus(d.querySelector('.f'), true);
}
export function closeDialog() {
  const d = $('#dialog'); d.classList.remove('on'); d.innerHTML = '';
  if (dialogPrevFocus && document.contains(dialogPrevFocus)) setFocus(dialogPrevFocus, true);
}
export const dialogOpen = () => $('#dialog').classList.contains('on');

// full-screen diagonal wipe used for big transitions
export function wipe(color = 'var(--acc)') {
  const w = $('#wipe'); w.style.setProperty('--wc', color);
  w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
  clearTimeout(wipe._t); wipe._t = setTimeout(() => w.classList.remove('go'), 1300);
  uiSound('tab');
}
export function setBusy(b) { busy = b; }
