import { loadBooth, updateBooth } from './commentary.js';
import './screens/music.js';
import { loadSkater } from './skater.js';
import { TM, state } from './data.js';
import { load, save, level, persist } from './store.js';
import { initStage, setStageQuality, setLineup, setShot, setMood } from './stage.js';
import { initMenuAudio, startMusic, setMenuVolumes, uiSound } from './menuaudio.js';
import { go, setFocus } from './ui.js';
import { buildArt, crest, tickerLines, heroLineup } from './app.js';
import { initInput, keyName } from './input.js';
import { wireGameplay } from './flow.js';
import { game, setJoyVec, togglePause, startFight, triggerShoot, triggerPassOrPoke, triggerDeke, switchSkater, faceoffPress } from './gameplay.js';
import { advanceBracket } from './screens/tournament.js';
import './screens/home.js';
import './screens/modes.js';
import './screens/teams.js';
import './screens/setup.js';
import './screens/settings.js';
import './screens/custom.js';
import './screens/teamedit.js';
import './screens/tournament.js';
import './screens/extras.js';
import './screens/shop.js';
import './screens/highlights.js';
import './screens/arenaedit.js';
import './screens/franchise.js';
import './screens/career.js';
import './screens/online.js';
import { loadCareer } from './career.js';
import { loadFranchise } from './franchise.js';

const $ = id => document.getElementById(id);

load();
loadCareer();
loadFranchise();
initInput();
wireGameplay(advanceBracket);

// ---------- persistent chrome ----------
export function refreshChrome() {
  const lv = level(), s = save.stats;
  $('pcTag').textContent = save.profile.tag;
  $('pcLv').textContent = `LV ${lv.lv}`;
  $('pcRec').textContent = `${s.w}-${s.l}-${s.otl}`;
  $('pcXp').style.width = `${Math.round((lv.into / lv.need) * 100)}%`;
  $('pcAv').innerHTML = crest(save.profile.fav && TM[save.profile.fav] ? save.profile.fav : state.home, { wordmark: false });
  const lines = tickerLines(s.log);
  $('tickerRun').innerHTML = lines.join('') + lines.join('');
}
window.addEventListener('chel:refresh', refreshChrome);
$('musicBtn').onclick = () => { if (!document.body.classList.contains('in-game') && document.body.dataset.screen !== 'music') go('music'); };
$('shopBtn').onclick = () => { if (document.body.classList.contains('in-game')) return; uiSound('select'); go('shop'); };
$('profileChip').onclick = () => { uiSound('select'); go('settings', { cat: 5 }); };
const clock = () => { $('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
clock(); setInterval(clock, 15000);

export function applySettings() {
  updateBooth();
  setMenuVolumes({ music: state.musicVol, ui: state.uiVol, crowd: state.crowdVol });
  setStageQuality(state.quality);
  document.body.classList.toggle('reduce-motion', !!state.reduceFlash);
  document.documentElement.style.setProperty('--ui', state.uiScale);
}
window.addEventListener('chel:settings', applySettings);

// film grain (cheap: a small noise tile redrawn a few times per second)
(() => {
  const c = $('grain'), x = c.getContext('2d');
  c.width = 220; c.height = 124;
  const img = x.createImageData(c.width, c.height);
  setInterval(() => {
    if (document.body.classList.contains('in-game') || state.quality === 'low') return;
    for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    x.putImageData(img, 0, 0);
  }, 90);
})();

// ---------- in-game buttons & touch controls ----------
const CAMS = [['broadcast', 'Broadcast'], ['endzone', 'End zone'], ['chase', 'Chase'], ['overhead', 'Overhead'], ['action', 'Action']];
const camLabel = () => { $('btnCamCycle').textContent = 'Cam: ' + (CAMS.find(c => c[0] === state.cam) || CAMS[0])[1]; };
camLabel();
new MutationObserver(camLabel).observe(document.body, {attributes:true,attributeFilter:['class']});
$('btnCamCycle').onclick = () => { const i = (CAMS.findIndex(c => c[0] === state.cam) + 1) % CAMS.length; state.cam = CAMS[i][0]; camLabel(); persist(); };
$('btnPause').onclick = () => togglePause();
$('btnKeys').onclick = () => {
  const card = $('keysCard'), b = save.bindings;
  if (card.classList.toggle('hidden')) return;
  const rows = [['Skate', `${keyName(b.up)} ${keyName(b.left)} ${keyName(b.down)} ${keyName(b.right)} / Arrows`], ['Aim', 'Mouse'], ['Shoot (hold = charge)', keyName(b.shoot)], ['Lift shot', keyName(b.lift)], ['Backhand (hold)', keyName(b.backhand)], ['Pass / poke', keyName(b.pass)], ['Saucer pass / stick lift / grab (fight)', keyName(b.saucer)], ['Deke', `${keyName(b.deke)} / ${keyName(b.deke2)}`], ['Hustle / block shots', keyName(b.hustle)], ['Skate backwards (hold)', keyName(b.back)], ['Drop gloves', keyName(b.fight)], ['Switch skater', keyName(b.switch)], ['Pause', `${keyName(b.pause)} / Esc`]];
  card.innerHTML = `<h4>Controls</h4><table>${rows.map(([a, k]) => `<tr><td>${a}</td><td><kbd>${k}</kbd></td></tr>`).join('')}</table><p style="margin:.6rem 0 0;color:#9cb0cc">Gamepad: left stick skate · A shoot · X pass · B saucer · Y fight · LB/RB deke · LT hustle · RT backhand</p>`;
};
(() => {
  const zone = $('joyZone'), knob = $('joyKnob');
  let id = null;
  const upd = (cx, cy) => {
    const r = zone.getBoundingClientRect(), dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const max = r.width / 2 - 18, dist = Math.min(max, Math.hypot(dx, dy)), ang = Math.atan2(dy, dx);
    knob.style.transform = `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist}px)`;
    setJoyVec((Math.cos(ang) * dist) / max, (Math.sin(ang) * dist) / max);
  };
  zone.addEventListener('pointerdown', e => { id = e.pointerId; zone.setPointerCapture(id); upd(e.clientX, e.clientY); });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) upd(e.clientX, e.clientY); });
  const end = e => { if (e.pointerId === id) { id = null; setJoyVec(0, 0); knob.style.transform = ''; } };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  $('btnShoot').addEventListener('pointerdown', () => { if (game && game.faceoff > 0) faceoffPress(); else triggerShoot(0.75); });
  $('btnPass').addEventListener('pointerdown', () => triggerPassOrPoke());
  $('btnDeke').addEventListener('pointerdown', () => triggerDeke());
  $('btnFight').addEventListener('pointerdown', () => startFight());
  $('btnSwitch').addEventListener('pointerdown', () => switchSkater());
  if (state.touchForce) $('touchUI').style.display = 'block';
})();

// ---------- boot ----------
async function boot() {
  const fill = $('bootFill'), status = $('bootStatus'), press = $('bootPress');
  const S = initStage($('stage'));
  if (!S) { status.textContent = 'WebGL is unavailable in this browser — menus will run without the 3D stage.'; }
  applySettings();
  refreshChrome();
  if (S) {
    status.textContent = 'Fitting player equipment…';
    await loadSkater();
    setLineup(heroLineup()); setMood({ a: '#58c8ff', b: '#ff3a5c' }); setShot('boot', true);
    await new Promise(r => setTimeout(r, 120));
    status.textContent = 'Rendering artwork…';
    await buildArt((k, id) => { fill.style.width = `${10 + k * 85}%`; });
    setLineup(heroLineup()); setShot('boot', true);
  }
  try { await document.fonts.ready; } catch (e) {}
  fill.style.width = '100%';
  status.textContent = 'Ready';
  press.disabled = false;
  const start = () => {
    removeEventListener('keydown', onKey, true); removeEventListener('pointerdown', onPtr, true);
    initMenuAudio(); applySettings();
    if (state.commOn && !state.muted) loadBooth();
    startMusic(); uiSound('impact');
    document.body.classList.add('ready');
    go('home', { tab: 0 }, { root: true });
  };
  const onKey = e => { e.preventDefault(); e.stopPropagation(); start(); };
  const onPtr = () => start();
  addEventListener('keydown', onKey, true);
  addEventListener('pointerdown', onPtr, true);
  press.onclick = start;
}
boot();

// Debug/test hook (harmless in production): lets automated checks drive the app.
window.__bl = { go, state, save, TM };
