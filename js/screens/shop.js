// Merch store. Products, photos, prices and payment links all come from merch/merch.json,
// so the shop can be edited straight from GitHub without touching code (see merch/README.md).
// Payment happens on the seller's real checkout page (e.g. a Stripe Payment Link) — this
// site never asks for or handles card details.
import { register, h, btn, go, setFocus, toast, ctx } from '../ui.js';
import * as stage from '../stage.js';
import { uiSound } from '../menuaudio.js';

const FALLBACK = { storeName: 'Chel 27 Shop', currency: 'USD', currencySymbol: '$', shippingFlat: 4.99, freeShippingOver: 35, shippingNote: '', products: [] };
let store = null, loading = null;

export function loadStore() {
  if (store) return Promise.resolve(store);
  if (!loading) loading = fetch('merch/merch.json?v=booth1', { cache: 'no-cache' })
    .then(r => (r.ok ? r.json() : FALLBACK))
    .catch(() => FALLBACK)
    .then(d => (store = { ...FALLBACK, ...d, products: (d.products || []).filter(p => p && p.id && p.name) }));
  return loading;
}

const money = (n, st = store) => `${st.currencySymbol || '$'}${Number(n || 0).toFixed(2)}`;
const firstOpts = p => Object.fromEntries(Object.entries(p.options || {}).map(([k, v]) => [k, v[0]]));
export function unitPrice(p, sel) {
  let price = Number(p.price) || 0;
  for (const [k, v] of Object.entries(sel || {})) { const o = p.optionPrices && p.optionPrices[k]; if (o && o[v] !== undefined) price = Number(o[v]); }
  return price;
}
// checkoutUrl may be one link, or { "<option value>": link } for one link per option.
export function linkFor(p, sel) {
  const c = p.checkoutUrl;
  if (!c) return '';
  if (typeof c === 'string') return c.trim();
  for (const v of Object.values(sel || {})) if (c[v]) return String(c[v]).trim();
  return String(c.default || '').trim();
}
const imgEl = (src, alt, cls = '') => h('img', { src, alt, class: cls, loading: 'lazy', draggable: 'false', onerror: e => { e.target.replaceWith(h('div', { class: 'shop-noimg' }, 'Photo coming soon')); } });

function stageShop() {
  stage.setLineup([]);
  stage.setMood({ a: '#58c8ff', b: '#ffc82e', led: 'CHEL 27 SHOP  ·  OFFICIAL MERCH' });
  stage.setShot('wide');
}

// ---------------- SHOP GRID ----------------
register('shop', {
  title: 'Merch Store', kicker: 'Chel 27',
  render(el) {
    stageShop();
    const grid = h('div', { class: 'shop-grid' }, h('div', { class: 'empty' }, 'Loading products…'));
    el.append(h('div', { class: 'shop scroll' },
      h('div', { class: 'shop-head', 'data-a': '' }, h('h1', { class: 'h-xl' }, 'Merch'), h('p', { class: 'lede' }, 'Game day collection  ·  USD')),
      grid));
    loadStore().then(st => {
      grid.innerHTML = '';
      if (!grid.isConnected || el.classList.contains('out')) return;
      if (!st.products.length) { grid.append(h('div', { class: 'empty' }, 'No products yet. Add them in merch/merch.json.')); return; }
      st.products.forEach(p => {
        const live = !!linkFor(p, firstOpts(p)) || (p.checkoutUrl && typeof p.checkoutUrl === 'object');
        grid.append(h('button', { class: 'f shop-card', 'data-key': 'p-' + p.id, 'data-a': '', onclick: () => go('product', { id: p.id }) },
          h('div', { class: 'shop-img' }, imgEl((p.images || [])[0] || '', p.name)),
          h('div', { class: 'shop-info' },
            h('small', {}, p.tagline || ''),
            h('b', {}, p.name),
            h('div', { class: 'shop-row' }, h('span', { class: 'shop-price' }, `${Object.keys(p.optionPrices || {}).length ? 'From ' : ''}${money(p.price, st)}`),
              h('em', { class: 'tag ' + (live ? 'live' : 'road') }, live ? 'In stock' : 'Opening soon')))));
      });
      if (st.showcase) {
        const { image, alt, caption } = st.showcase;
        grid.parentElement.append(h('figure', { class: 'shop-feature' },
          h('div', { class: 'feature-img' }, imgEl(image, alt)),
          h('figcaption', {}, h('b', {}, 'On game day'), h('span', {}, caption))));
      }
      const f = grid.querySelector('.f'); if (f) setFocus(f, true);
    });
  }
});

// ---------------- PRODUCT ----------------
register('product', {
  title: 'Product', kicker: 'Merch Store',
  hints: [['NAV', 'Navigate'], ['LR', 'Change option'], ['A', 'Select'], ['Y', 'Review'], ['B', 'Back']],
  render(el, p0) {
    stageShop();
    loadStore().then(st => {
      if (!el.isConnected || el.classList.contains('out')) return;
      const p = st.products.find(x => x.id === p0.id);
      if (!p) { el.append(h('div', { class: 'empty' }, 'Product not found.')); return; }
      document.querySelector('#crumb b').textContent = p.name;
      const sel = p0.sel || firstOpts(p);
      let qty = p0.qty || 1, imgIdx = 0;
      const imgs = (p.images || []).length ? p.images : [''];
      const main = h('div', { class: 'pd-main' });
      const thumbs = h('div', { class: 'pd-thumbs' });
      const paintImg = () => {
        const demo = imgs[imgIdx] === st.showcase?.image;
        main.replaceChildren(imgEl(imgs[imgIdx], demo ? st.showcase.alt : p.name));
        if (demo) main.append(h('span', { class: 'demo-caption' }, st.showcase.caption));
        thumbs.innerHTML = '';
        if (imgs.length > 1) imgs.forEach((src, i) => thumbs.append(h('button', { class: 'f pd-thumb' + (i === imgIdx ? ' on' : ''), 'data-key': 'img' + i, onclick: () => { imgIdx = i; paintImg(); setFocus(thumbs.children[i], true); } }, imgEl(src, `${p.name} photo ${i + 1}`))));
      };
      const priceEl = h('div', { class: 'pd-price' });
      const paintPrice = () => { priceEl.textContent = money(unitPrice(p, sel) * qty, st); };
      const optRows = Object.entries(p.options || {}).map(([name, vals]) => {
        const row = h('div', { class: 'f opt pd-opt', 'data-key': 'opt-' + name, 'data-opt': name },
          h('span', { class: 'opt-l' }, name),
          h('span', { class: 'chips' }, vals.map(v => h('button', { class: 'chip' + (v === sel[name] ? ' on' : ''), tabindex: -1, onclick: e => { e.stopPropagation(); sel[name] = v; paintOpts(); } }, v))));
        row._step = d => { const i = (vals.indexOf(sel[name]) + d + vals.length) % vals.length; sel[name] = vals[i]; uiSound('value'); paintOpts(); };
        return row;
      });
      const paintOpts = () => { optRows.forEach(r => r.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', sel[r.dataset.opt] === c.textContent))); paintPrice(); };
      const qtyVal = h('b', { class: 'opt-v' }, String(qty));
      const qtyRow = h('div', { class: 'f opt pd-opt', 'data-key': 'qty' }, h('span', { class: 'opt-l' }, 'Quantity'),
        h('span', { class: 'opt-c' }, h('button', { class: 'opt-arr', tabindex: -1, onclick: e => { e.stopPropagation(); qtyRow._step(-1); } }, '−'), qtyVal, h('button', { class: 'opt-arr', tabindex: -1, onclick: e => { e.stopPropagation(); qtyRow._step(1); } }, '+')));
      qtyRow._step = d => { qty = Math.max(1, Math.min(20, qty + d)); qtyVal.textContent = qty; uiSound('value'); paintPrice(); };
      const buy = () => go('checkout', { id: p.id, sel: { ...sel }, qty });
      el.append(h('div', { class: 'pd' },
        h('div', { class: 'pd-gallery', 'data-a': '' }, main, thumbs),
        h('div', { class: 'pd-side' },
          h('div', { 'data-a': '' }, h('div', { class: 'kicker' }, p.tagline || st.storeName), h('h1', { class: 'h-l', style: { margin: '.5rem 0 .4rem' } }, p.name), priceEl),
          h('p', { class: 'lede', 'data-a': '' }, p.description || ''),
          (p.details || []).length ? h('ul', { class: 'pd-details', 'data-a': '' }, p.details.map(d => h('li', {}, d))) : null,
          h('div', { class: 'pd-opts', 'data-a': '' }, ...optRows, qtyRow),
          h('div', { class: 'pd-actions', 'data-a': '' }, btn(linkFor(p, sel) ? 'Buy now' : 'Review price', buy, 'primary', { key: 'buy', 'data-autofocus': '' })),
          st.shippingNote ? h('small', { class: 'pd-note', 'data-a': '' }, st.shippingNote) : null)));
      paintImg(); paintOpts();
      ctx.onAction = k => { if (k === 'Y') buy(); };
      setFocus(el.querySelector('[data-key="buy"]'), true);
    });
  }
});

// ---------------- CHECKOUT (order review → real payment page) ----------------
register('checkout', {
  title: 'Checkout', kicker: 'Merch Store',
  render(el, p0) {
    stageShop();
    loadStore().then(st => {
      const p = st.products.find(x => x.id === p0.id);
      if (!p) { el.append(h('div', { class: 'empty' }, 'Product not found.')); return; }
      const sel = p0.sel || firstOpts(p), qty = p0.qty || 1;
      const unit = unitPrice(p, sel), sub = unit * qty;
      const ship = st.freeShippingOver && sub >= st.freeShippingOver ? 0 : Number(st.shippingFlat) || 0;
      const url = linkFor(p, sel);
      const okUrl = /^https:\/\//i.test(url);
      const steps = h('ol', { class: 'co-steps', 'data-a': '' }, ...['Cart', 'Review', 'Secure payment', 'Confirmation'].map((s, i) => h('li', { class: i < 1 ? 'done' : i === 1 ? 'cur' : '' }, s)));
      const line = h('div', { class: 'co-line' },
        h('div', { class: 'co-thumb' }, imgEl((p.images || [])[0] || '', p.name)),
        h('div', {}, h('b', {}, p.name), h('small', {}, Object.entries(sel).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'), h('small', {}, `Qty ${qty} × ${money(unit, st)}`)),
        h('b', { class: 'co-amt' }, money(sub, st)));
      const totals = h('div', { class: 'kv co-tot' },
        h('span', {}, 'Subtotal'), h('b', {}, money(sub, st)),
        h('span', {}, 'Shipping'), h('b', {}, ship ? money(ship, st) : 'Free'),
        h('span', {}, 'Tax'), h('b', {}, 'Calculated at payment'),
        h('span', { class: 'co-grand' }, 'Estimated total'), h('b', { class: 'co-grand' }, `${money(sub + ship, st)} ${st.currency || ''}`));
      const pay = okUrl
        ? h('a', { class: 'f btn primary co-pay', href: url, target: '_blank', rel: 'noopener noreferrer', 'data-key': 'pay', 'data-autofocus': '', onclick: () => { uiSound('select'); toast('Opening secure checkout in a new tab'); } }, '🔒  Continue to secure payment')
        : h('button', { class: 'f btn co-pay', 'data-key': 'pay', 'data-autofocus': '', onclick: () => { uiSound('error'); toast('Orders for this item open soon', 'warn'); } }, 'Orders opening soon');
      el.append(h('div', { class: 'two' },
        h('div', { class: 'list-panel', style: { gap: '1rem' } },
          steps,
          h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Your order'), line),
          h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker' }, 'Shipping & payment'),
            h('p', { class: 'lede', style: { maxWidth: 'none', marginTop: '.6rem' } }, okUrl
              ? 'Your shipping address, email and card are entered on the secure payment page that opens next. This game never sees or stores your card details.'
              : 'This item isn’t taking orders yet. When it is, the button here will take you to a secure payment page to enter your address and pay.'),
            st.shippingNote ? h('small', { class: 'pd-note' }, st.shippingNote) : null)),
        h('div', { class: 'sum' },
          h('div', { class: 'panel sum-card', 'data-a': '' }, h('div', { class: 'kicker', style: { marginBottom: '.8rem' } }, 'Summary'), totals),
          pay,
          btn('Keep shopping', () => go('shop'), '', { key: 'more' }),
          h('small', { class: 'pd-note', 'data-a': '' }, 'Payments are processed by the seller’s checkout provider.'))));
      setFocus(el.querySelector('[data-key="pay"]'), true);
    });
  }
});
