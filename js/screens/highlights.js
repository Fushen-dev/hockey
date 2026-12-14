import { register, h, btn, go, setFocus, toast, dialog, rerender } from '../ui.js';
import { TM } from '../data.js';
import { listHighlights, playHighlight, deleteHighlight, clearHighlights } from '../highlights.js';
import { stageFor, crest } from '../app.js';

const KIND = { goal: 'Goal', save: 'Glove save', hit: 'Big hit' };
register('highlights', {
  title: 'Highlights', kicker: 'Extras',
  hints: [['NAV', 'Navigate'], ['A', 'Watch'], ['X', 'Delete'], ['B', 'Back']],
  render(el) {
    stageFor('highlights', 'plain');
    const list = h('div', { class: 'hl-grid scroll' }, h('div', { class: 'empty' }, 'Loading…'));
    el.append(h('div', { class: 'info', style: { gridTemplateColumns: 'minmax(0,.7fr) minmax(0,1.3fr)' } },
      h('div', { class: 'info-l', style: { justifyContent: 'flex-start', paddingTop: '1rem' } },
        h('h1', { class: 'h-xl', 'data-a': '' }, 'Highlights'),
        h('p', { class: 'lede', 'data-a': '' }, 'Goals, glove saves and big hits are captured automatically in every game and kept on this device (latest 40). Watch them back in 3D from any camera, in slow motion.'),
        h('div', { 'data-a': '', style: { display: 'flex', gap: '.6rem', flexWrap: 'wrap' } },
          btn('Play a game', () => go('teams', { mode: 'quick' }), 'primary', { key: 'play' }),
          btn('Clear all', () => dialog('Delete all highlights?', 'Every saved highlight on this device will be removed.', [['Delete all', () => clearHighlights().then(() => rerender())], ['Cancel']]), '', { key: 'clear' }))),
      list));
    listHighlights().then(all => {
      list.innerHTML = '';
      if (!all.length) { list.append(h('div', { class: 'empty' }, 'No highlights yet — score a goal, make a glove save or land a big hit in any game.')); return; }
      all.forEach(x => {
        const card = h('button', { class: 'f hl-card', 'data-key': 'h' + x.id, onclick: () => { if (!playHighlight(x, () => go('highlights', {}, { replace: true }))) toast('3D engine unavailable', 'warn'); } },
          h('span', { class: 'mini-crest', html: crest(x.side === 0 ? x.home : x.away, { wordmark: false }) }),
          h('span', {}, h('small', {}, `${KIND[x.kind] || x.kind} · ${TM[x.away]?.a || ''} @ ${TM[x.home]?.a || ''} · ${x.score[0]}-${x.score[1]}`), h('b', {}, x.label)),
          h('em', {}, new Date(x.date).toLocaleDateString([], { month: 'short', day: 'numeric' })));
        card._del = () => deleteHighlight(x.id).then(() => { toast('Highlight deleted'); rerender(); });
        list.append(card);
      });
      setFocus(list.querySelector('.f'), true);
    });
    import('../ui.js').then(({ ctx, focused }) => { ctx.onAction = k => { if (k === 'X') { const f = focused(); if (f && f._del) f._del(); } }; });
  }
});
