import { playDJ, stopDJ, duckDJ } from './arena-dj.js';
import { state } from './data.js';

let actx = null;
let masterGain = null;
let crowdGain = null;
// All in-game sound routes through a master bus so the Settings volume sliders work.
function bus() {
  if (!masterGain) { masterGain = actx.createGain(); masterGain.gain.value = state.sfxVol ?? 0.8; masterGain.connect(actx.destination); }
  return masterGain;
}
function crowdBus() {
  if (!crowdGain) { crowdGain = actx.createGain(); crowdGain.gain.value = state.crowdVol ?? 0.7; crowdGain.connect(bus()); }
  return crowdGain;
}
export function setGameVolumes() {
  if (masterGain) masterGain.gain.value = state.sfxVol;
  if (crowdGain) crowdGain.gain.value = state.crowdVol;
}
let speaking = false;
export function voiceContext() { ensureAudio(); return actx; }
export function duckArena(on) {
  speaking = on; duckDJ(on);
  if (!actx) return;
  const t = actx.currentTime;
  if (masterGain) masterGain.gain.setTargetAtTime(state.sfxVol * (on ? .53 : 1), t, on ? .028 : .17);
  if (entranceBus) entranceBus.gain.setTargetAtTime(entranceLevel * (on ? .37 : 1), t, on ? .03 : .18);
}

function ensureAudio() {
  if (!actx && (window.AudioContext || window.webkitAudioContext)) {
    actx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (actx && actx.state === 'suspended') {
    actx.resume().catch(() => {});
  }
}

export function playSfx(type) {
  if (state.muted) return;
  ensureAudio();
  if (!actx) return;

  const now = actx.currentTime;
  if (type === 'shot' || type === 'pass') {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(type === 'shot' ? 185 : 285, now);
    o.frequency.exponentialRampToValueAtTime(55, now + (type === 'shot' ? 0.12 : 0.07));
    g.gain.setValueAtTime(type === 'shot' ? 0.35 : 0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (type === 'shot' ? 0.13 : 0.08));
    o.connect(g);
    g.connect(bus());
    o.start(now);
    o.stop(now + 0.14);
  } else if (type === 'post') {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(1180, now);
    o.frequency.exponentialRampToValueAtTime(840, now + 0.35);
    g.gain.setValueAtTime(0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    o.connect(g);
    g.connect(bus());
    o.start(now);
    o.stop(now + 0.4);
  } else if (type === 'hit') {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, now);
    o.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    g.gain.setValueAtTime(0.35, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    o.connect(g);
    g.connect(bus());
    o.start(now);
    o.stop(now + 0.21);
  } else if (type === 'whistle') {
    // Three air chambers with staggered onset and a wavering pressure envelope.
    const length=.48, rate=actx.sampleRate;
    const b=actx.createBuffer(1,Math.floor(rate*length),rate), data=b.getChannelData(0);
    let phase=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate;
      const pressure=Math.min(1,t/.026)*Math.min(1,(length-t)/.095);
      phase+=2*Math.PI*(.92+.08*pressure+.004*Math.sin(195*t))/rate;
      data[i]=pressure*(.78+.22*Math.sin(298*t))*(.088*Math.sin(3140*phase)+
        .069*Math.sin(3274*phase)+.048*Math.sin(3632*phase)+.034*(Math.random()-.5));
    }
    const whistle=actx.createBufferSource();
    whistle.buffer=b; whistle.connect(bus()); whistle.start(now);
  } else if (type === 'horn') {
    // Original arena-style multi-tone goal horn (not a sampled NHL team recording).
    const chord = [110, 138.59, 164.81, 220];
    chord.forEach((freq, i) => {
      const o = actx.createOscillator(), g = actx.createGain(), lp = actx.createBiquadFilter();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(freq, now);
      o.frequency.setValueAtTime(freq * 1.012, now + 0.18);
      lp.type = 'lowpass'; lp.frequency.value = 900;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.09, now + 0.12);
      g.gain.setValueAtTime(i === 0 ? 0.16 : 0.09, now + 2.45);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.15);
      o.connect(lp); lp.connect(g); g.connect(bus());
      o.start(now); o.stop(now + 3.2);
    });
  }
}

/* ---------- Arena atmosphere: crowd bed, roars, team goal songs ---------- */
let amb = null;
function noiseBuf(sec) {
  const b = actx.createBuffer(1, Math.floor(actx.sampleRate * sec), actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
export function startAmbience() {
  ensureAudio();
  if (!actx || amb) return;
  const s = actx.createBufferSource(); s.buffer = noiseBuf(2); s.loop = true;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.4;
  const g = actx.createGain(); g.gain.value = 0.03;
  s.connect(f); f.connect(g); g.connect(crowdBus()); s.start();
  amb = { s, g };
}
export function stopAmbience() { stopArenaMusic(); if (amb) { try { amb.s.stop(); } catch (e) {} amb = null; } }
export function setCrowdLevel(v) { if (amb && actx) amb.g.gain.setTargetAtTime(state.muted ? 0 : v, actx.currentTime, 0.2); }
export function playRoar(sec = 2) {
  if (state.muted) return;
  ensureAudio();
  if (!actx) return;
  const s = actx.createBufferSource(); s.buffer = noiseBuf(sec);
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900;
  const g = actx.createGain(), n = actx.currentTime;
  g.gain.setValueAtTime(0.001, n); g.gain.exponentialRampToValueAtTime(0.25, n + 0.25); g.gain.exponentialRampToValueAtTime(0.001, n + sec);
  s.connect(f); f.connect(g); g.connect(crowdBus()); s.start(n);
}
// New organ arrangements of traditional rink music. Notes use MIDI pitch
// and beats. Each voicing has a short slapback and a rotating speaker.
function organPhrase(notes, beat, key, at) {
  const mix=entranceBus, delay=actx.createDelay(), echo=actx.createGain();
  const swell=actx.createGain(), spin=actx.createOscillator(), depth=actx.createGain();
  spin.frequency.value=5.8; depth.gain.value=.085;
  spin.connect(depth); depth.connect(swell.gain);
  swell.connect(mix); swell.connect(delay); delay.delayTime.value=.139;
  echo.gain.value=.19; delay.connect(echo); echo.connect(mix);
  const wave=actx.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.48,.31,.21,.06,.11,0,.06]));
  let t=actx.currentTime+at;
  spin.start(t);
  for(const [pitch,beats,bass] of notes){
    const length=beat*beats;
    for(const [note,level] of [[pitch,.165],[pitch-12,.064],[bass,.097],[bass+7,.048]]){
      const o=actx.createOscillator(),g=actx.createGain();
      o.setPeriodicWave(wave);
      o.frequency.value=440*Math.pow(2,(note+key-69)/12);
      g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(level,t+.012);
      g.gain.setValueAtTime(level*.84,t+length*.76); g.gain.linearRampToValueAtTime(0,t+length);
      o.connect(g); g.connect(swell); o.start(t); o.stop(t+length+.01);
    }
    t+=length;
  }
  spin.stop(t+.2);
}
const saints=[[60,1,36],[64,1,40],[65,1,41],[67,3,43],[60,1,36],[64,1,40],[65,1,41],[67,3,43],[60,1,36],[64,1,40],[65,1,41],[67,2,43],[64,2,36],[60,2,36],[64,2,40],[62,3,43]];
const canada=[[64,1.5,36],[67,.5,40],[67,3,36],[60,1,36],[62,1,43],[64,1,40],[65,1,41],[67,1,40],[69,1,41],[62,1,38],[62,3,43]];
function beginCue(cue,seconds) {
  stopArenaMusic();
  if(state.muted || !state.musicVol) return false;
  ensureAudio();
  if(!actx || playDJ(cue,seconds,state.musicVol)) return false;
  entranceBus=actx.createGain();
  entranceLevel=state.musicVol;
  entranceBus.gain.value=entranceLevel*(speaking ? .37 : 1);
  entranceBus.connect(actx.destination);
  return true;
}
export function intermissionMusic(){beginCue('break',Infinity);}
export function playGoalSong(abbr) {
  if(!beginCue('goal',5.25)) return;
  const key=abbr==='STL'?3:(abbr.charCodeAt(0)%5);
  organPhrase(saints,.168,key,.53);
}


// ---------- Phase 4: arena organ stingers + pregame entrance music (original, synthesised) ----------
const ORGAN_RIFFS = [
  [[0, 0.18], [4, 0.18], [7, 0.18], [12, 0.36], [7, 0.18], [12, 0.54]],
  [[7, 0.15], [7, 0.15], [9, 0.15], [11, 0.15], [12, 0.3], [16, 0.45]],
  [[0, 0.2], [3, 0.2], [5, 0.2], [7, 0.4], [5, 0.2], [7, 0.2], [10, 0.5]],
  [[12, 0.16], [11, 0.16], [9, 0.16], [7, 0.16], [9, 0.32], [12, 0.5]]
];
export function playOrgan(i = Math.floor(Math.random() * ORGAN_RIFFS.length)) {
  if (!beginCue('stoppage', 3.1)) return;
  let t = actx.currentTime + 0.05;
  for (const [semi, len] of ORGAN_RIFFS[i % ORGAN_RIFFS.length]) {
    const f = 293.66 * Math.pow(2, semi / 12);
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.02); g.gain.setValueAtTime(0.06, t + len * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(entranceBus);
    for (const [mul, type, amp] of [[1, 'square', 1], [2, 'sine', 0.6], [0.5, 'sine', 0.5], [3, 'sine', 0.25]]) {
      const o = actx.createOscillator(), og = actx.createGain();
      o.type = type; o.frequency.value = f * mul; og.gain.value = amp * (type === 'square' ? 0.35 : 1);
      o.connect(og); og.connect(g); o.start(t); o.stop(t + len + 0.02);
    }
    t += len;
  }
}
let entNoise = null;
function noise() {
  if (!entNoise) { entNoise = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate); const d = entNoise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = actx.createBufferSource(); n.buffer = entNoise; return n;
}
function noiseHit(t, dur, freq, type, amp, dest = bus()) {
  const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain();
  f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(amp, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  n.connect(f); f.connect(g); g.connect(dest); n.start(t, Math.random()); n.stop(t + dur + 0.05);
}
// Big low boom + crash, used on each pregame cut.
export function playHit() {
  if (state.muted) return;
  ensureAudio();
  if (!actx) return;
  const t = actx.currentTime + 0.02;
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.6);
  g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  o.connect(g); g.connect(bus()); o.start(t); o.stop(t + 0.95);
  noiseHit(t, 1.1, 5000, 'highpass', 0.35);
}
// 13-second arena-rock entrance: drums, driving bass, power-chord stabs, an arpeggio lead, a snare-roll riser and a final crash.
let entranceBus = null, entranceLevel = 0;
export function stopArenaMusic() { stopDJ(); if (entranceBus) { entranceBus.disconnect(); entranceBus = null; } }
export function playEntrance(sec = 13) {
  if (!beginCue('entrance',sec)) return;
  if (['TOR','MTL','OTT','WPG','EDM','CGY','VAN'].includes(state.home)) {
    organPhrase(canada,.76,3,.15);
    return;
  }
  entranceLevel *= .72;
  entranceBus.gain.value *= .72;
  const bpm = 126, beat = 60 / bpm, t0 = actx.currentTime + 0.05;
  const roots = [45, 41, 43, 40];                       // A  F  G  E  (MIDI) — one chord per bar
  const midi = m => 440 * Math.pow(2, (m - 69) / 12);
  const total = Math.floor(sec / beat);
  const tone = (t, m, len, type, amp, cutoff) => {
    const o = actx.createOscillator(), g = actx.createGain(), lp = actx.createBiquadFilter();
    o.type = type; o.frequency.value = midi(m); lp.type = 'lowpass'; lp.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(amp, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp); lp.connect(g); g.connect(entranceBus); o.start(t); o.stop(t + len + 0.03);
  };
  noiseHit(t0, 1.6, 4000, 'highpass', 0.5, entranceBus);               // opening crash
  for (let b = 0; b < total; b++) {
    const t = t0 + b * beat, bar = Math.floor(b / 4), root = roots[bar % 4], inBar = b % 4;
    const drive = b >= 4;                                  // first bar: build-in, then full groove
    // kick on every beat (four on the floor)
    const k = actx.createOscillator(), kg = actx.createGain();
    k.frequency.setValueAtTime(150, t); k.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    kg.gain.setValueAtTime(0.85, t); kg.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    k.connect(kg); kg.connect(entranceBus); k.start(t); k.stop(t + 0.3);
    if (drive) {
      if (inBar === 1 || inBar === 3) { noiseHit(t, 0.22, 1800, 'bandpass', 0.5, entranceBus); }        // snare / clap
      noiseHit(t + beat / 2, 0.05, 8000, 'highpass', 0.18, entranceBus);                                  // off-beat hat
      noiseHit(t, 0.03, 8000, 'highpass', 0.1, entranceBus);
      for (let e = 0; e < 2; e++) tone(t + e * beat / 2, root - 12, beat / 2 * 0.9, 'sawtooth', 0.22, 500);   // driving 8th bass
    }
    if (inBar === 0) {                                      // power-chord stab + pad swell each bar
      for (const iv of [0, 7, 12]) tone(t, root + 12 + iv, beat * 1.6, 'sawtooth', 0.07, 1800);
      for (const iv of [0, 7, 12, 16]) tone(t, root + 24 + iv - 12, beat * 4, 'triangle', 0.05, 1200);
    }
    if (drive) {                                            // arpeggio lead, 16ths on the upbeat
      const arp = [0, 7, 12, 16, 12, 7, 19, 16];
      for (let e = 0; e < 2; e++) tone(t + e * beat / 2, root + 36 + arp[(b * 2 + e) % arp.length] - 12, beat * 0.45, 'square', 0.05, 3200);
    }
  }
  // final bar: snare-roll riser into a hit right as the lights come up for puck drop
  const rise = t0 + Math.max(0, sec - beat * 4);
  for (let i = 0; i < 16; i++) { const t = rise + i * beat / 4; noiseHit(t, 0.12, 2200, 'bandpass', 0.12 + i * 0.03, entranceBus); }
  const sw = noise(), sf = actx.createBiquadFilter(), sg = actx.createGain();
  sf.type = 'bandpass'; sf.frequency.setValueAtTime(400, rise); sf.frequency.exponentialRampToValueAtTime(7000, t0 + sec);
  sg.gain.setValueAtTime(0.02, rise); sg.gain.linearRampToValueAtTime(0.4, t0 + sec);
  sw.connect(sf); sf.connect(sg); sg.connect(entranceBus); sw.start(rise); sw.stop(t0 + sec + 0.1);
  noiseHit(t0 + sec, 1.4, 3500, 'highpass', 0.55, entranceBus);
  tone(t0 + sec, 33, 1.2, 'sine', 0.8, 400);
}
