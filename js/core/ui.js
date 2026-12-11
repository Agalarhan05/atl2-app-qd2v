// Общие детали экранов: каркас страницы, клубная карта, счётчик цифр, сегменты, строки, фото.
import { html, raw, esc, el, $, $$, num } from './dom.js';
import { icon } from './icons.js';
import { logo } from './brand.js';
import { motion, tween } from './spring.js';
import { haptic } from './platform.js';
export { icon, logo };

/** Каркас экрана из стопки: полоса со стрелкой «назад», большой заголовок, тело, прижатый низ.
 *  page({title, large:true, right:'<button…>', body, foot, sub}) → строка разметки для ctx.el.innerHTML */
export function page({ title = '', large = true, right = '', body = '', foot = '', sub = '', back = true, cls = '' }) {
  return `
    <header class="bar">
      ${back ? `<button class="ibtn" data-nav="back" aria-label="Назад">${icon('left')}</button>` : ''}
      <div class="bar-title ${large ? '' : 'is-fixed'}">${esc(title)}</div>
      <span class="bar-sp"></span>${right}
    </header>
    <div class="scroll ${cls}">
      ${large && title ? `<div class="large"><h1 class="t-title">${esc(title)}</h1>${sub ? `<p class="t-call c-2" style="margin-top:6px">${esc(sub)}</p>` : ''}</div>` : ''}
      ${body}
    </div>
    ${foot ? `<footer class="foot">${foot}</footer>` : ''}`;
}

/** Клубная карта — главный предмет приложения (брендбук, стр. 22: 86×54 мм).
 *  kind: 'black' (абонемент) | 'yellow' (гость, разовое) | 'ghost' (абонемента нет)
 *  Логотип на карте не поворачивается и не наклоняется: карта только едет и масштабируется. */
export function clubCard({ kind = 'black', name = '', line = '', big = '', unit = '', note = '', pct = null, act = '', state = '' } = {}) {
  return `<div class="ccard ccard-${kind} ${state ? 'is-' + state : ''}" ${act ? `data-act="${act}"` : ''}>
    <div class="ccard-top">${logo('full')}${note ? `<span class="ccard-note">${esc(note)}</span>` : ''}</div>
    <div class="ccard-bot">
      <div class="ccard-who"><b>${esc(name)}</b><span>${esc(line)}</span></div>
      ${big !== '' ? `<div class="ccard-num"><b>${esc(big)}</b><span>${esc(unit)}</span></div>` : ''}
    </div>
    ${pct != null ? `<i class="ccard-bar"><i style="transform:scaleX(${Math.max(.02, Math.min(1, pct)).toFixed(3)})"></i></i>` : ''}
  </div>`;
}

/** Цифра «набегает» до значения: countUp(el, 121). Число всегда табличное, ширина не прыгает. */
export function countUp(node, to, { from = null, ms = 900, fmt = num } = {}) {
  if (!node) return;
  const a = from == null ? Math.max(0, to - Math.max(12, Math.round(to * .35))) : from;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = fmt(to); return; }
  tween(ms, t => { node.textContent = fmt(a + (to - a) * t); }).then(() => { node.textContent = fmt(to); });
}

/** Сегменты с ползунком на пружине. host — пустой элемент; items: [{id, label}] */
export function segmented(host, items, value, onChange) {
  host.classList.add('seg');
  host.innerHTML = `<i class="seg-thumb"></i>` + items.map(x => `<button type="button" data-id="${esc(x.id)}" class="${x.id === value ? 'is-on' : ''}">${esc(x.label)}</button>`).join('');
  const thumb = $('.seg-thumb', host), btns = $$('button', host);
  const mx = motion(0, v => { thumb.style.transform = `translate3d(${v}px,0,0)`; });
  const place = (instant) => { const b = btns.find(x => x.classList.contains('is-on')) || btns[0]; thumb.style.width = b.offsetWidth + 'px'; instant ? mx.jump(b.offsetLeft) : mx.to(b.offsetLeft, 'snap'); };
  requestAnimationFrame(() => place(true));
  host.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.classList.contains('is-on')) return; btns.forEach(x => x.classList.toggle('is-on', x === b)); place(); haptic('select'); value = b.dataset.id; onChange?.(value); });
  return { get value() { return value; }, set(v) { btns.forEach(x => x.classList.toggle('is-on', x.dataset.id === v)); value = v; place(); }, relayout: () => place(true) };
}

/** Строка списка. row({ic, title, sub, value, act, chev, danger, data}) */
export function row({ ic = '', title = '', sub = '', value = '', act = '', chev = false, danger = false, data = '', right = '' }) {
  const tag = act ? 'button' : 'div';
  return `<${tag} class="row ${ic ? 'has-ic' : ''} ${danger ? 'is-danger' : ''}" ${act ? `type="button" data-act="${act}"` : ''} ${data}>
    ${ic ? `<span class="row-ic">${icon(ic)}</span>` : ''}
    <span class="row-main"><span class="row-t">${esc(title)}</span>${sub ? `<span class="row-s">${esc(sub)}</span>` : ''}</span>
    ${value ? `<span class="row-v">${esc(value)}</span>` : ''}${right}
    ${chev ? icon('right', 'row-ch') : ''}
  </${tag}>`;
}
export const group = rows => `<div class="group">${rows.join('')}</div>`;

/** Фото: сразу с размерами, без скачка вёрстки; появляется, когда декодировано */
export const photo = (src, alt = '', cls = '', lazy = true) => `<img class="ph ${cls}" src="${esc(src)}" alt="${esc(alt)}" ${lazy ? 'loading="lazy"' : ''} decoding="async" draggable="false">`;

/** Нарисовать линии: всем path/circle с классом .draw внутри root проиграть прорисовку (stroke-dashoffset) */
export function drawIn(root, { ms = 900, stagger = 60 } = {}) {
  $$('.draw', root).forEach((p, i) => {
    const len = p.getTotalLength ? p.getTotalLength() : 0; if (!len) return;
    p.style.strokeDasharray = `${len}`; p.style.strokeDashoffset = `${len}`; p.getBoundingClientRect();
    p.style.transition = `stroke-dashoffset ${ms}ms cubic-bezier(.2,.8,.2,1) ${i * stagger}ms`; p.style.strokeDashoffset = '0';
    setTimeout(() => { p.style.transition = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }, ms + i * stagger + 80);
  });
}

/** Плавная кривая через точки [[x,y]…] (Catmull-Rom → Безье) */
export function smooth(pts, k = .18) {
  if (pts.length < 2) return '';
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${(p1[0] + (p2[0] - p0[0]) * k).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) * k).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * k).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) * k).toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
export const polar = (cx, cy, r, deg) => { const a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
export function arc(cx, cy, r, a0, a1) { const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1); return `M${x0.toFixed(2)},${y0.toFixed(2)}A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)},${y1.toFixed(2)}`; }

/** QR-код строкой SVG (тёмные модули цветом текста). Ставить на светлую плашку с полями. */
export function qr(text, cls = '') {
  const q = window.qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qr ${cls}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
}
