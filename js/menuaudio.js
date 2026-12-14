import {openPlayer,closePlayer,selectMusic} from './menu-playlist.js';
import {menuTrack} from './arena-dj.js';
let theme, generation=0;
async function playTheme(){
  const id=++generation;
  theme?.pause();theme=null;
  clearInterval(timer);
  closePlayer();
  if(!vol.music || openPlayer())return;
  const url=await menuTrack();
  if(!playing || id!==generation) return;
  theme=new Audio(url);
  theme.loop=true;
  theme.volume=vol.music*.58;
  try{await theme.play();}catch{
    if(playing && id===generation){
      nextTime=ctx.currentTime+.1;
      timer=setInterval(schedule,30);
    }
  }
}
window.addEventListener('menu-source',()=>{if(playing) playTheme();});
window.addEventListener('menu-track',()=>selectMusic(''));
let ctx = null, master = null, musicBus = null, uiBus = null, crowdBus = null, comp = null;
let playing = false, timer = 0, step = 0, nextTime = 0, crowdSrc = null;
const vol = { music: 0.6, ui: 0.7, crowd: 0.7 };

export function audioReady() { return !!ctx; }

export function initMenuAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 3;
  master = ctx.createGain(); master.gain.value = 0.9;
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = vol.music * 0.55; musicBus.connect(master);
  uiBus = ctx.createGain(); uiBus.gain.value = vol.ui; uiBus.connect(master);
  crowdBus = ctx.createGain(); crowdBus.gain.value = vol.crowd * 0.25; crowdBus.connect(master);
}

export function setMenuVolumes({ music, ui, crowd }) {
  const audible=vol.music>0;
  if (music !== undefined) vol.music = music;
  if(playing && audible!==(vol.music>0)) playTheme();
  if(theme) theme.volume=vol.music*.58;
  if (ui !== undefined) vol.ui = ui;
  if (crowd !== undefined) vol.crowd = crowd;
  if (!ctx) return;
  const t = ctx.currentTime;
  musicBus.gain.setTargetAtTime(vol.music * 0.55, t, 0.1);
  uiBus.gain.setTargetAtTime(vol.ui, t, 0.05);
  crowdBus.gain.setTargetAtTime(vol.crowd * 0.25, t, 0.1);
}

// ---------- helpers ----------
let _noise = null;
function noise() {
  if (_noise) return _noise;
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (_noise = b);
}
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

function env(g, t, a, peak, dec, sus = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t + a + dec);
}

// ---------- the track ----------
// 96 BPM, 16-step bars, 8-bar form. Progression (in A minor): i – VI – III – VII, then a lift to iv – VI – VII – V.
const BPM = 96, SPB = 60 / BPM / 4; // seconds per 16th
const PROG = [
  [57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62],
  [50, 53, 57], [53, 57, 60], [55, 59, 62], [52, 56, 59]
];
const ARP = [0, 1, 2, 1, 2, 0, 2, 1, 0, 2, 1, 2, 0, 1, 2, 2];

function kick(t) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
  env(g, t, 0.003, 0.9, 0.32); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.4);
}
function snare(t, amt = 0.45) {
  const s = ctx.createBufferSource(); s.buffer = noise();
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
  const g = ctx.createGain(); env(g, t, 0.002, amt, 0.2);
  s.connect(f); f.connect(g); g.connect(musicBus); s.start(t, Math.random()); s.stop(t + 0.25);
  const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  env(og, t, 0.002, amt * 0.5, 0.1); o.connect(og); og.connect(musicBus); o.start(t); o.stop(t + 0.15);
}
function hat(t, open = false) {
  const s = ctx.createBufferSource(); s.buffer = noise();
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7500;
  const g = ctx.createGain(); env(g, t, 0.001, open ? 0.12 : 0.07, open ? 0.22 : 0.04);
  s.connect(f); f.connect(g); g.connect(musicBus); s.start(t, Math.random()); s.stop(t + 0.3);
}
function bass(t, m, len) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = hz(m - 12); o2.frequency.value = hz(m - 24);
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + len); f.Q.value = 4;
  env(g, t, 0.006, 0.28, len, 0.05);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus);
  o.start(t); o2.start(t); o.stop(t + len + 0.05); o2.stop(t + len + 0.05);
}
function pad(t, chord, len) {
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(1500, t + len * 0.5); f.frequency.linearRampToValueAtTime(600, t + len);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.35); g.gain.setValueAtTime(0.07, t + len - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + len);
  f.connect(g); g.connect(musicBus);
  chord.forEach(m => [-7, 7].forEach(det => {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + len + 0.05);
  }));
}
function pluck(t, m, amt = 0.08) {
  const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'square'; o.frequency.value = hz(m + 12);
  f.type = 'lowpass'; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(500, t + 0.15);
  env(g, t, 0.003, amt, 0.16);
  o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.2);
}
function lead(t, m, len) { // anthem hook on the lift bars
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = hz(m + 12); o2.frequency.value = hz(m + 12); o2.detune.value = 12;
  f.type = 'lowpass'; f.frequency.value = 2400;
  env(g, t, 0.02, 0.06, len, 0.03);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o2.start(t); o.stop(t + len + 0.1); o2.stop(t + len + 0.1);
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.15) {
    const bar = Math.floor(step / 16) % 8, s = step % 16, t = nextTime;
    const chord = PROG[bar], lift = bar >= 4;
    if (s === 0) pad(t, chord, SPB * 16);
    if (s === 0 || s === 8 || (lift && s === 10)) kick(t);
    if (s === 4 || s === 12) snare(t, lift ? 0.5 : 0.38);
    if (s % 2 === 0) hat(t, s === 14);
    if ([0, 3, 6, 8, 11, 14].includes(s)) bass(t, chord[0], SPB * (s === 14 ? 2 : 2.6));
    if (lift || step >= 64) pluck(t, chord[ARP[s]], lift ? 0.075 : 0.05);
    if (lift && (s === 0 || s === 6 || s === 10)) lead(t, chord[s === 0 ? 2 : s === 6 ? 1 : 0] + 12, SPB * (s === 10 ? 6 : 5));
    nextTime += SPB; step++;
  }
}

export function startMusic() {
  if (!ctx || playing) return;
  playing = true; step = 0; nextTime = ctx.currentTime + 0.1;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setValueAtTime(0.0001, ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(vol.music * 0.55, ctx.currentTime + 2.5);
  playTheme();
  startCrowd();
}
export function stopMusic(fade = 0.6) {
  if (!ctx || !playing) return;
  playing = false; closePlayer(); generation++; theme?.pause(); theme=null;
  const t = ctx.currentTime;
  musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t); musicBus.gain.linearRampToValueAtTime(0.0001, t + fade);
  clearInterval(timer); timer = null;
  stopCrowd();
}
export const musicPlaying = () => playing;

function startCrowd() {
  if (crowdSrc) return;
  const s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.5;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 220; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
  s.connect(f); f.connect(crowdBus); s.start();
  crowdSrc = { s, lfo };
}
function stopCrowd() { if (crowdSrc) { try { crowdSrc.s.stop(); crowdSrc.lfo.stop(); } catch (e) {} crowdSrc = null; } }

// ---------- UI sounds ----------
export function uiSound(kind) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (kind === 'move') {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(1200, t + 0.03);
    env(g, t, 0.001, 0.08, 0.04); o.connect(g); g.connect(uiBus); o.start(t); o.stop(t + 0.06);
  } else if (kind === 'select') {
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.18);
    const g = ctx.createGain(); env(g, t, 0.01, 0.22, 0.2); s.connect(f); f.connect(g); g.connect(uiBus); s.start(t, Math.random()); s.stop(t + 0.25);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.18);
    env(og, t, 0.002, 0.4, 0.2); o.connect(og); og.connect(uiBus); o.start(t); o.stop(t + 0.25);
  } else if (kind === 'back') {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle';
    o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(380, t + 0.09);
    env(g, t, 0.002, 0.1, 0.1); o.connect(g); g.connect(uiBus); o.start(t); o.stop(t + 0.12);
  } else if (kind === 'tab') {
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(900, t + 0.14);
    const g = ctx.createGain(); env(g, t, 0.02, 0.14, 0.13); s.connect(f); f.connect(g); g.connect(uiBus); s.start(t, Math.random()); s.stop(t + 0.2);
  } else if (kind === 'value') {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square';
    o.frequency.setValueAtTime(1400, t);
    env(g, t, 0.001, 0.035, 0.03); o.connect(g); g.connect(uiBus); o.start(t); o.stop(t + 0.04);
  } else if (kind === 'error') {
    [0, 0.09].forEach(d => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 180; env(g, t + d, 0.002, 0.06, 0.06); o.connect(g); g.connect(uiBus); o.start(t + d); o.stop(t + d + 0.08); });
  } else if (kind === 'impact') { // big transition hit (into a game / matchup reveal)
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(5000, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.9);
    const g = ctx.createGain(); env(g, t, 0.005, 0.35, 0.9); s.connect(f); f.connect(g); g.connect(uiBus); s.start(t); s.stop(t + 1);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.8);
    env(og, t, 0.004, 0.8, 0.8); o.connect(og); og.connect(uiBus); o.start(t); o.stop(t + 0.9);
  } else if (kind === 'rise') { // riser before a reveal
    const s = ctx.createBufferSource(); s.buffer = noise();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(6000, t + 1.1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    s.connect(f); f.connect(g); g.connect(uiBus); s.start(t); s.stop(t + 1.2);
  }
}
