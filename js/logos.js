// Procedural, original team crests rendered as SVG strings.
// shape × emblem × team colors → a distinct crest for each club (and for user-made teams).

const lum = h => {
  const n = parseInt(h.slice(1), 16);
  return (((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114) / 255;
};
export const ink = bg => (lum(bg) > 0.6 ? '#0b0f17' : '#ffffff');

// Outer silhouettes, drawn in a 200×200 box.
const SHAPES = {
  shield: 'M100 8 L182 34 C182 112 152 160 100 192 C48 160 18 112 18 34 Z',
  roundel: 'M100 10 A90 90 0 1 1 99.9 10 Z',
  hex: 'M100 8 L180 54 L180 146 L100 192 L20 146 L20 54 Z',
  diamond: 'M100 6 L194 100 L100 194 L6 100 Z',
  banner: 'M24 14 L176 14 L176 150 L100 192 L24 150 Z'
};
export const SHAPE_IDS = Object.keys(SHAPES);

// Emblems in a 100×100 box (placed in the crest's upper-middle).
const EMBLEMS = {
  wave: '<path d="M6 62 C22 40 38 40 50 56 C62 72 78 72 94 48 L94 70 C78 92 62 92 50 76 C38 60 22 60 6 82 Z"/><path d="M6 36 C22 14 38 14 50 30 C62 46 78 46 94 22 L94 40 C78 62 62 62 50 46 C38 30 22 30 6 52 Z" opacity=".55"/>',
  tower: '<path d="M26 92 L26 40 L18 40 L18 18 L30 18 L30 28 L42 28 L42 18 L58 18 L58 28 L70 28 L70 18 L82 18 L82 40 L74 40 L74 92 Z M44 92 L44 66 C44 56 56 56 56 66 L56 92 Z" fill-rule="evenodd"/>',
  hammer: '<path d="M14 18 L62 18 L70 26 L70 42 L62 50 L14 50 Z"/><rect x="38" y="48" width="14" height="46" rx="3"/><path d="M70 28 L90 22 L90 46 L70 40 Z" opacity=".6"/>',
  anchor: '<circle cx="50" cy="16" r="9" fill="none" stroke-width="7" stroke="currentColor"/><rect x="45" y="24" width="10" height="58"/><rect x="28" y="34" width="44" height="9" rx="4"/><path d="M12 56 L24 52 C28 72 40 82 50 84 C60 82 72 72 76 52 L88 56 C84 82 68 96 50 96 C32 96 16 82 12 56 Z"/>',
  peak: '<path d="M4 90 L36 30 L50 52 L64 18 L96 90 Z"/><path d="M64 18 L74 40 L66 36 L58 44 L56 34 Z M36 30 L44 46 L38 43 L31 49 Z" fill="#fff" opacity=".9"/>',
  bolt: '<path d="M58 4 L18 56 L44 56 L34 96 L82 38 L54 38 L70 4 Z"/>',
  horns: '<path d="M8 20 C10 46 26 56 40 58 L40 70 C40 86 60 86 60 70 L60 58 C74 56 90 46 92 20 C80 36 66 42 50 42 C34 42 20 36 8 20 Z"/>',
  orbit: '<circle cx="50" cy="50" r="20"/><ellipse cx="50" cy="50" rx="46" ry="16" fill="none" stroke="currentColor" stroke-width="7" transform="rotate(-24 50 50)"/><circle cx="88" cy="32" r="6"/>',
  flake: '<g stroke="currentColor" stroke-width="8" stroke-linecap="round" fill="none"><path d="M50 6 V94 M12 28 L88 72 M12 72 L88 28"/><path d="M40 14 L50 24 L60 14 M40 86 L50 76 L60 86 M14 40 L26 36 L22 24 M86 60 L74 64 L78 76 M14 60 L26 64 L22 76 M86 40 L74 36 L78 24" stroke-width="6"/></g>',
  flame: '<path d="M52 4 C56 26 80 36 80 64 C80 84 66 96 50 96 C32 96 20 84 20 66 C20 50 30 42 34 30 C40 42 44 46 48 48 C46 30 46 18 52 4 Z"/><path d="M50 58 C56 66 62 70 62 80 C62 88 56 92 50 92 C44 92 38 88 38 80 C38 72 46 68 50 58 Z" fill="#fff" opacity=".85"/>',
  star: '<path d="M50 4 L62 36 L96 38 L70 60 L79 94 L50 75 L21 94 L30 60 L4 38 L38 36 Z"/>',
  chevron: '<path d="M8 24 L50 54 L92 24 L92 46 L50 76 L8 46 Z"/><path d="M8 58 L50 88 L92 58 L92 70 L50 98 L8 70 Z" opacity=".6"/>',
  crown: '<path d="M8 80 L14 26 L34 50 L50 14 L66 50 L86 26 L92 80 Z"/><rect x="8" y="84" width="84" height="10" rx="2"/><circle cx="14" cy="22" r="6"/><circle cx="50" cy="10" r="6"/><circle cx="86" cy="22" r="6"/>'
};
export const EMBLEM_IDS = Object.keys(EMBLEMS);

/**
 * crestSVG({ a, c, d, logo:{shape,emblem} }, { size, wordmark })
 * Returns an inline SVG string.
 */
export function crestSVG(team, opts = {}) {
  const { shape = 'shield', emblem = 'star' } = team.logo || {};
  const c = team.c, d = team.d;
  const em = lum(c) > 0.75 ? d : lum(d) < 0.12 && lum(c) < 0.15 ? '#ffffff' : d;
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  const label = (team.a || '').toUpperCase();
  const path = SHAPES[shape] || SHAPES.shield;
  const word = opts.wordmark !== false;
  return `<svg class="crest" viewBox="0 0 200 200" ${opts.size ? `width="${opts.size}" height="${opts.size}"` : ''} xmlns="http://www.w3.org/2000/svg" aria-label="${team.full || label} crest">
  <defs>
    <linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <clipPath id="${id}c"><path d="${path}"/></clipPath>
  </defs>
  <path d="${path}" fill="${d}" transform="translate(100 100) scale(1.0) translate(-100 -100)"/>
  <path d="${path}" fill="${c}" transform="translate(100 100) scale(.88) translate(-100 -100)"/>
  <path d="${path}" fill="none" stroke="${ink(c) === '#ffffff' ? '#ffffff' : '#0b0f17'}" stroke-opacity=".55" stroke-width="3" transform="translate(100 100) scale(.82) translate(-100 -100)"/>
  <g clip-path="url(#${id}c)">
    <path d="M0 ${word ? 128 : 300} L200 ${word ? 112 : 300} L200 ${word ? 150 : 300} L0 ${word ? 166 : 300} Z" fill="${d}"/>
  </g>
  <g transform="translate(${word ? 58 : 50} ${word ? 30 : 50}) scale(${word ? 0.84 : 1})" fill="${em}" color="${em}">${EMBLEMS[emblem] || EMBLEMS.star}</g>
  ${word ? `<text x="100" y="149" text-anchor="middle" font-family="Saira Condensed, Barlow Condensed, Arial Narrow, sans-serif" font-weight="800" font-style="italic" font-size="34" letter-spacing="2" fill="${ink(d)}">${label}</text>` : ''}
  <path d="${path}" fill="url(#${id}s)" transform="translate(100 100) scale(.88) translate(-100 -100)"/>
</svg>`;
}

// Data URL version (for <img> or CSS backgrounds and canvas textures).
export const crestURL = (team, opts) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(crestSVG(team, opts));
