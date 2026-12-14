// Local, user-supplied recordings. No commercial recordings are bundled.
let active = null, timer = null;
const tracks = {};
export function chooseTrack(cue, file) {
  if (tracks[cue]) URL.revokeObjectURL(tracks[cue]);
  tracks[cue] = file ? URL.createObjectURL(file) : null;
}
export function stopDJ() {
  clearTimeout(timer); timer = null;
  if (active) { active.pause(); active.removeAttribute('src'); active.load(); active = null; }
}
export function playDJ(cue, seconds, volume) {
  if (!tracks[cue] || volume <= 0) return false;
  stopDJ();
  const a = active = new Audio(tracks[cue]);
  a.volume = Math.max(0, Math.min(1, volume));
  a.play().catch(() => { if (active === a) stopDJ(); });
  timer = setTimeout(stopDJ, seconds * 1000);
  return true;
}
export function trackPicker(cue, label) {
  const wrap = document.createElement('label'); wrap.className = 'dj-picker';
  wrap.textContent = label + ' · ' + (tracks[cue] ? 'Loaded' : 'Original soundtrack');
  const input = document.createElement('input'); input.type = 'file'; input.accept = 'audio/*';
  input.addEventListener('change', () => { if (input.files[0]) { chooseTrack(cue, input.files[0]); wrap.firstChild.textContent = label + ' · ' + input.files[0].name; } });
  wrap.append(input); return wrap;
}
