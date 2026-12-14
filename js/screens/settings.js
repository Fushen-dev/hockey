import { call, stopBooth } from '../commentary.js';
import { trackPicker } from '../arena-dj.js';
import { register, h, optRow, sliderRow, btn, setFocus, ctx, focused, dialog, toast, rerender } from '../ui.js';
import { TM, TEAM_IDS, state } from '../data.js';
import { save, persist, resetSave, DEFAULT_BINDINGS } from '../store.js';
import { keyName, captureNextKey, RESERVED } from '../input.js';
import { gameplayRows, presentationRows, ruleRows } from './setup.js';
import { uiSound } from '../menuaudio.js';
import * as stage from '../stage.js';
import { stageFor } from '../app.js';

const CATS = ['Gameplay', 'Video', 'Audio', 'Controls', 'Accessibility', 'Profile'];
const ACTIONS = [['up', 'Skate up'], ['down', 'Skate down'], ['left', 'Skate left'], ['right', 'Skate right'], ['shoot', 'Shoot · hold to charge'], ['pass', 'Pass / poke check'], ['saucer', 'Saucer pass / stick lift'], ['deke', 'Deke'], ['deke2', 'Deke (alt)'], ['hustle', 'Hustle / block shots'], ['back', 'Skate backwards (hold)'], ['backhand', 'Backhand (hold)'], ['lift', 'Lift shot (hold)'], ['fight', 'Drop the gloves'], ['switch', 'Switch skater'], ['pause', 'Pause']];
let cat = 0;
const fire = () => { persist(); window.dispatchEvent(new Event('chel:settings')); };

function bindRow(act, label) {
  const v = h('b', { class: 'opt-v' }, keyName(save.bindings[act]));
  const row = h('div', { class: 'f opt bind-row', 'data-key': 'bind-' + act, 'data-a': '', 'data-desc': 'Press Enter (or click) then the new key. Esc cancels. Arrow keys always skate as well.' },
    h('span', { class: 'opt-l' }, label), h('span', { class: 'opt-c' }, v));
  row.onclick = () => {
    row.classList.add('listening'); v.textContent = 'Press a key…';
    captureNextKey(code => {
      row.classList.remove('listening');
      if (code && RESERVED.includes(code)) { uiSound('error'); toast('That key is reserved for menus', 'warn'); }
      else if (code) {
        const clash = Object.keys(save.bindings).find(a => a !== act && save.bindings[a] === code);
        if (clash) save.bindings[clash] = save.bindings[act]; // swap so nothing is left unbound
        save.bindings[act] = code; persist(); uiSound('value');
        if (clash) { toast(`Swapped with ${ACTIONS.find(a => a[0] === clash)[1]}`); rerender(); return; }
      }
      v.textContent = keyName(save.bindings[act]);
    });
  };
  return row;
}

function textRow(key, label, get, set, max = 16) {
  const input = h('input', { type: 'text', value: get(), maxlength: max, spellcheck: 'false', 'aria-label': label });
  input.addEventListener('input', () => { set(input.value.toUpperCase().replace(/[^A-Z0-9_ .\-]/g, '').slice(0, max)); });
  input.addEventListener('change', () => { input.value = get(); persist(); window.dispatchEvent(new Event('chel:refresh')); });
  const row = h('div', { class: 'f text-row', 'data-key': key, 'data-a': '', 'data-desc': 'Press Enter to type, Enter again to confirm.', onclick: () => input.focus() }, h('span', { class: 'opt-l' }, label), input);
  return row;
}

register('settings', {
  title: 'Settings', kicker: 'Extras',
  hints: [['NAV', 'Navigate'], ['LR', 'Change value'], ['LB', 'Prev tab'], ['RB', 'Next tab'], ['B', 'Back']],
  render(el, p) {
    if (p.cat !== undefined) { cat = p.cat; p.cat = undefined; }
    const list = h('div', { class: 'scroll' });
    const desc = h('div', { class: 'desc-box', 'data-a': '' });
    const bar = h('div', { class: 'cats', 'data-a': '' });
    const side = h('div', { class: 'sum' });
    const build = () => {
      stopBooth();
      bar.innerHTML = '';
      bar.append(h('span', { class: 'tab-k k-LB' }, 'Q'));
      CATS.forEach((c, i) => bar.append(h('button', { class: 'cat' + (i === cat ? ' on' : ''), onclick: () => { cat = i; build(); } }, c)));
      bar.append(h('span', { class: 'tab-k k-RB' }, 'E'));
      list.innerHTML = ''; side.innerHTML = '';
      const name = CATS[cat];
      let rows = [];
      if (name === 'Gameplay') rows = [h('div', { class: 'opt-group' }, 'Default match rules'), ...ruleRows(), h('div', { class: 'opt-group' }, 'Feel'), ...gameplayRows(), h('div', { class: 'opt-group' }, 'Broadcast'), ...presentationRows()];
      if (name === 'Video') rows = [
        optRow({ key: 'quality', label: 'Graphics quality', options: [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], get: () => state.quality, set: v => (state.quality = v), onChange: fire, desc: 'Low turns off shadows, light beams, haze and film grain and lowers render resolution — use it on older laptops. Applies to menus and gameplay.' }),
        optRow({ key: 'uiscale', label: 'In-game HUD size', options: [[0.9, 'Small'], [1, 'Normal'], [1.25, 'Large']], get: () => state.uiScale, set: v => (state.uiScale = v), onChange: fire, desc: 'Scale of the score bug and player HUD during games.' }),
        optRow({ key: 'touch', label: 'On-screen touch controls', options: [[false, 'Auto'], [true, 'Always on']], get: () => !!state.touchForce, set: v => { state.touchForce = v; document.getElementById('touchUI').style.display = v ? 'block' : ''; }, onChange: fire, desc: 'Touch controls appear automatically on touch screens. Force them on for hybrid devices.' }),
        h('div', { style: { padding: '1rem 1.1rem' } }, btn('Toggle full screen', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => toast('Full screen not allowed here', 'warn')); }, '', { key: 'fs' }))
      ];
      if (name === 'Audio') rows = [
        sliderRow({ key: 'music', label: 'Music · menu & arena', get: () => state.musicVol, set: v => (state.musicVol = v), onChange: fire }),
        sliderRow({ key: 'uivol', label: 'Menu sounds', get: () => state.uiVol, set: v => (state.uiVol = v), onChange: fire }),
        sliderRow({ key: 'sfx', label: 'Game sound effects', get: () => state.sfxVol, set: v => (state.sfxVol = v), onChange: fire }),
        sliderRow({ key: 'crowd', label: 'Crowd & ambience', get: () => state.crowdVol, set: v => (state.crowdVol = v), onChange: fire }),
        optRow({ key: 'mute', label: 'Game audio', options: [[false, 'On'], [true, 'Muted']], get: () => state.muted, set: v => (state.muted = v), onChange: fire }),
        optRow({ key: 'comm2', label: 'Commentary', options: [[true, 'On'], [false, 'Off']], get: () => state.commOn, set: v => (state.commOn = v), onChange: fire, desc: 'Play-by-play and analysis use generated voices. You can still read the calls when muted.' }),
        sliderRow({ key: 'commVol', label: 'Commentary volume', get: () => state.commVol, set: v => (state.commVol = v), onChange: fire }),
        optRow({ key: 'analysis', label: 'Replay analyst', options: [[true, 'On'], [false, 'Off']], get: () => state.analysisOn, set: v => (state.analysisOn = v), onChange: fire, desc: 'Adds a second voice for the pregame, replays and intermissions.' }),
        h('div', {class:'booth-preview'},
          btn('Preview commentary', () => {
            if (state.muted || !state.commOn || !state.commVol) return toast('Enable game audio and turn up commentary first.', 'warn');
            stopBooth(); call('roar', '', 'first');
          }, '', {key:'preview-voice'}),
          btn('Stop', stopBooth, '', {key:'stop-voice'}))
      ];
      if (name === 'Audio') rows.push(h('div', { class: 'opt-group' }, 'Arena DJ · files saved in this browser'), trackPicker('entrance', 'Entrance'), trackPicker('goal', 'Goal song'), trackPicker('stoppage', 'Stoppage'), trackPicker('menu','Menu'), trackPicker('break','Intermission'));
      if (name === 'Controls') rows = [
        h('div', { class: 'opt-group' }, 'Keyboard · gameplay'), ...ACTIONS.map(([a, l]) => bindRow(a, l)),
        h('div', { style: { padding: '1rem 1.1rem', display: 'flex', gap: '.6rem' } }, btn('Restore defaults', () => { save.bindings = { ...DEFAULT_BINDINGS }; persist(); toast('Controls reset'); rerender(); }, '', { key: 'rbind' })),
        h('div', { class: 'opt-group' }, 'Menus'),
        ...[['Navigate', 'Arrow keys / D-pad / mouse'], ['Select', 'Enter / A'], ['Back', 'Esc / Backspace / B'], ['Switch tabs', 'Q E / LB RB']].map(([a, k]) => h('div', { class: 'opt' }, h('span', { class: 'opt-l' }, a), h('span', { class: 'opt-c', style: { gridTemplateColumns: '1fr' } }, h('b', { class: 'opt-v' }, k))))
      ];
      if (name === 'Accessibility') rows = [
        optRow({ key: 'flash2', label: 'Reduce flashing & motion', options: [[false, 'Off'], [true, 'On']], get: () => state.reduceFlash, set: v => (state.reduceFlash = v), onChange: fire, desc: 'Removes menu animations and tones down arena strobes in games.' }),
        optRow({ key: 'shake2', label: 'Camera shake', options: [[true, 'On'], [false, 'Off']], get: () => state.camShake, set: v => (state.camShake = v), onChange: fire }),
        optRow({ key: 'puck2', label: 'Puck visibility', options: [['normal', 'Normal'], ['large', 'Large'], ['glow', 'Large + glow']], get: () => state.puck, set: v => (state.puck = v), onChange: fire }),
        optRow({ key: 'ind2', label: 'Player indicator', options: [[1, 'Normal'], [1.6, 'Large']], get: () => state.ind, set: v => (state.ind = v), onChange: fire }),
        optRow({ key: 'speed2', label: 'Game speed', options: [[0.75, 'Slow'], [1, 'Normal'], [1.25, 'Fast']], get: () => state.gameSpeed, set: v => (state.gameSpeed = v), onChange: fire, desc: 'Slow gives more time to react.' })
      ];
      if (name === 'Profile') rows = [
        textRow('tag', 'Gamertag', () => save.profile.tag, v => (save.profile.tag = v || 'ROOKIE_27')),
        optRow({ key: 'fav', label: 'Favourite team', options: TEAM_IDS.map(id => [id, TM[id].full]), get: () => save.profile.fav, set: v => (save.profile.fav = v), onChange: () => { persist(); window.dispatchEvent(new Event('chel:refresh')); }, desc: 'Shown as your profile badge.' }),
        h('div', { style: { padding: '1.2rem 1.1rem', display: 'flex', gap: '.6rem', flexWrap: 'wrap' } },
          btn('Reset all saved data', () => dialog('Reset everything?', 'This permanently deletes your stats, records, created player, team edits, tournament and settings on this browser. It cannot be undone.', [['Delete everything', () => resetSave()], ['Cancel']]), '', { key: 'reset' }))
      ];
      rows.forEach(r => list.append(r));
      if (name === 'Audio') side.append(h('div', {class:'panel sum-card'},
        h('div',{class:'kicker'},'Arena music'),
        h('p',{class:'lede',style:{margin:'.9rem 0'}},'Preview your rink cues or play the NHL 26 soundtrack and arena favorites on Spotify.'),
        btn('Open music',()=>go('music'),'primary',{key:'music-room'})));
      else side.append(h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Saved automatically'), h('p', { class: 'lede', style: { marginTop: '.6rem' } }, 'Every option is stored in this browser and used the next time you play. Nothing leaves your device.')));
      const f = list.querySelector('.f'); if (f) setFocus(f, true);
      showDesc();
    };
    const showDesc = () => { const f = focused(); desc.textContent = (f && f.dataset.desc) || '←/→ changes the highlighted option.'; };
    el.addEventListener('focusin:ui', showDesc);
    el.addEventListener('change:ui', () => persist());
    el.append(h('div', { class: 'two' }, h('div', { class: 'list-panel' }, bar, list, desc), side));
    build();
    ctx.onTab = d => { cat = (cat + d + CATS.length) % CATS.length; uiSound('tab'); build(); };
    stageFor('settings', 'plain');
  },
  leave() { stopBooth(); persist(); window.dispatchEvent(new Event('chel:settings')); }
});
