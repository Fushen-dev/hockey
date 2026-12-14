import { register, h, go, wipe, setFocus } from '../ui.js';
import { MODES, MODE_ORDER, artStyle } from '../app.js';
import * as stage from '../stage.js';

const MOOD = {
  quick: ['#58c8ff', '#ff3a5c'], franchise: ['#e3b448', '#6e1630'], career: ['#ffc82e', '#ff3a5c'], tournament: ['#ffc82e', '#58c8ff'],
  shootout: ['#ff3a5c', '#58c8ff'], practice: ['#3ee08f', '#58c8ff'], online: ['#9b6bff', '#00e5ff']
};

export function openMode(id) {
  const m = MODES[id];
  if (['franchise', 'career', 'online', 'development'].includes(id)) return go(id);
  if (m.status !== 'live') return go('modeinfo', { mode: id });
  if (id === 'tournament') return go('tournament');
  wipe();
  go('teams', { mode: id });
}

register('modes', {
  title: 'Game Modes', kicker: 'Play',
  render(el) {
    stage.setShot('plain');
    const rail = h('div', { class: 'mode-rail' }, MODE_ORDER.map((id, i) => {
      const m = MODES[id];
      const card = h('button', { class: 'f mcard', 'data-key': id, 'data-a': '', onclick: () => openMode(id) },
        h('div', { class: 'tile-art', style: artStyle(id) }),
        h('span', { class: 'm-n' }, String(i + 1).padStart(2, '0')),
        h('span', { class: 'm-t' }, m.title),
        h('div', { class: 'm-body' },
          h('span', { class: 'kicker' }, m.kicker),
          m.status === 'live' ? h('em', { class: 'tag live' }, 'Playable now') : h('em', { class: 'tag road' }, `Roadmap · Phase ${m.phase}`),
          h('h3', {}, m.title),
          h('p', {}, m.blurb),
          h('div', { class: 'm-facts' }, m.facts.map(([k, v]) => h('div', {}, h('small', {}, k), h('b', {}, v))))));
      card.addEventListener('focusin:ui', () => { const [a, b] = MOOD[id]; stage.setMood({ a, b }); });
      return card;
    }));
    el.append(h('div', { class: 'modes' }, rail));
    setFocus(el.querySelector('.mcard'), true);
  }
});
