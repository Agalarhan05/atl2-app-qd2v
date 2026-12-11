// Инфографика. Каждая отвечает на палец и читается без подписи: длиннее штрих — больше людей, жёлтая точка — «сейчас».
import { el, $, $$ } from './dom.js';
import { polar, smooth, arc } from './ui.js';
import { motion, clamp } from './spring.js';
import { haptic } from './platform.js';

const NS = 'http://www.w3.org/2000/svg';
const lvl = v => (v < .38 ? 0 : v < .7 ? 1 : 2);
const interp = (curve, h) => { const a = curve.find(p => p.h === Math.floor(h)), b = curve.find(p => p.h === Math.floor(h) + 1); if (!a) return null; const f = h - Math.floor(h); return b ? a.v + (b.v - a.v) * f : a.v; };
const hh = h => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

/** Циферблат дня: загруженность зала от открытия до закрытия по дуге 270°.
 *  dial(host, {curve:[{h,v}], nowH: 18.6 | null, onScrub(h | null, v)}) → {set(curve, nowH), destroy()}
 *  Палец ведёт стрелку по дуге; отпустил — стрелка возвращается на «сейчас». */
export function dial(host, { curve, nowH = null, onScrub = () => {}, size = 320, step = 4 }) {
  const C = size / 2, R0 = size * .335, LMAX = size * .135, A0 = -135, SW = 270;
  host.classList.add('dial');
  host.innerHTML = `<svg viewBox="0 0 ${size} ${size}" class="dial-svg"><g class="dial-bars"></g><g class="dial-lab"></g><g class="dial-hand" style="opacity:0"><line class="dial-needle"/><circle class="dial-knob" r="7"/></g></svg>`;
  const svg = $('svg', host), gB = $('.dial-bars', host), gL = $('.dial-lab', host), hand = $('.dial-hand', host), needle = $('.dial-needle', host), knob = $('.dial-knob', host);
  let open = 7, close = 24, bars = [], cur = curve, nowHour = nowH;
  const ang = h => A0 + (h - open) / (close - open) * SW;
  function build() {
    gB.innerHTML = ''; gL.innerHTML = ''; bars = [];
    if (!cur.length) return;
    open = cur[0].h; close = cur[cur.length - 1].h + 1;
    for (let i = 0; i <= (close - open) * step; i++) {
      const h = open + i / step, v = interp(cur, Math.min(h, close - .001)) ?? 0, a = ang(h), len = 5 + v * LMAX;
      const [x0, y0] = polar(C, C, R0, a), [x1, y1] = polar(C, C, R0 + len, a);
      const ln = document.createElementNS(NS, 'line');
      ln.setAttribute('x1', x0.toFixed(2)); ln.setAttribute('y1', y0.toFixed(2)); ln.setAttribute('x2', x1.toFixed(2)); ln.setAttribute('y2', y1.toFixed(2));
      ln.setAttribute('class', `dial-bar l${lvl(v)} ${nowHour != null && h < nowHour - .01 ? 'is-past' : ''}`);
      ln.style.setProperty('--i', i);
      gB.appendChild(ln); bars.push({ h, v, ln });
    }
    const marks = [open, ...[10, 12, 14, 16, 18, 20, 22].filter(h => h > open + 1 && h < close - 1), close];
    for (const h of marks) { const [x, y] = polar(C, C, R0 - 17, ang(h)); const t = document.createElementNS(NS, 'text'); t.setAttribute('x', x.toFixed(1)); t.setAttribute('y', (y + 4).toFixed(1)); t.setAttribute('class', 'dial-t'); t.textContent = String(h % 24).padStart(2, '0'); gL.appendChild(t); }
    place(nowHour, true);
  }
  function place(h, isNow) {
    if (h == null || !cur.length || h < open || h > close) { hand.style.opacity = 0; return; }
    const v = interp(cur, Math.min(h, close - .001)) ?? 0, a = ang(h), [x0, y0] = polar(C, C, R0 - 4, a), [x1, y1] = polar(C, C, R0 + 5 + v * LMAX + 9, a);
    needle.setAttribute('x1', x0); needle.setAttribute('y1', y0); needle.setAttribute('x2', x1); needle.setAttribute('y2', y1);
    knob.setAttribute('cx', x1); knob.setAttribute('cy', y1);
    hand.style.opacity = 1; hand.classList.toggle('is-now', !!isNow);
  }
  // палец: угол от центра → час
  let active = false, lastQ = -1;
  const hourAt = e => { const r = svg.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2); let a = Math.atan2(x, -y) * 180 / Math.PI; if (a < A0 && a > -180) a = a < -157 ? A0 + SW : A0; a = clamp(a, A0, A0 + SW); return open + (a - A0) / SW * (close - open); };
  const far = e => { const r = svg.getBoundingClientRect(), x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2); return Math.hypot(x, y) / (r.width / 2); };
  const down = e => { if (!cur.length || far(e) < .42) return; active = true; host.classList.add('is-scrub'); try { svg.setPointerCapture(e.pointerId); } catch { } move(e); };
  const move = e => { if (!active) return; const h = Math.round(hourAt(e) * 4) / 4, q = Math.round(h * 4); if (q !== lastQ) { lastQ = q; if (q % 4 === 0) haptic('select'); place(h, false); onScrub(Math.min(h, close - .25), interp(cur, Math.min(h, close - .001))); } };
  const up = () => { if (!active) return; active = false; lastQ = -1; host.classList.remove('is-scrub'); place(nowHour, true); onScrub(null, null); };
  svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  build();
  return { set(c, n) { cur = c; nowHour = n; build(); }, hh, destroy() { host.innerHTML = ''; } };
}

/** Лента дня: загруженность кривой по часам, слева направо. Палец ведёт вертикаль.
 *  dayArea(host, {curve, nowH, onScrub(h|null, v)}) */
export function dayArea(host, { curve, nowH = null, onScrub = () => {}, height = 112 }) {
  host.classList.add('darea');
  if (!curve.length) { host.innerHTML = ''; return { destroy() { } }; }
  const W = 350, H = height, P = 6, open = curve[0].h, close = curve[curve.length - 1].h + 1;
  const X = h => P + (h - open) / (close - open) * (W - 2 * P), Y = v => H - 22 - v * (H - 34);
  const pts = []; for (let h = open; h <= close; h += .5) pts.push([X(h), Y(interp(curve, Math.min(h, close - .001)) ?? 0)]);
  const line = smooth(pts), area = `${line}L${X(close).toFixed(1)},${H - 22}L${X(open).toFixed(1)},${H - 22}Z`;
  const marks = [open, ...[10, 13, 16, 19, 22].filter(h => h > open + 1 && h < close - 1), close];
  const nx = nowH != null && nowH >= open && nowH <= close ? X(nowH) : null, nv = nx != null ? interp(curve, Math.min(nowH, close - .001)) : null;
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="darea-svg">
    <defs><clipPath id="dpast${nowH}"><rect x="0" y="0" width="${nx ?? 0}" height="${H}"/></clipPath></defs>
    <path d="${area}" class="darea-fill"/><path d="${area}" class="darea-fill is-past" clip-path="url(#dpast${nowH})"/>
    <path d="${line}" class="darea-line draw" vector-effect="non-scaling-stroke"/>
    ${nx != null ? `<line x1="${nx}" x2="${nx}" y1="${Y(nv) }" y2="${H - 22}" class="darea-now" vector-effect="non-scaling-stroke"/>` : ''}
    <line class="darea-cur" x1="0" x2="0" y1="4" y2="${H - 22}" vector-effect="non-scaling-stroke" style="opacity:0"/>
  </svg>
  ${nx != null ? `<i class="darea-dot" style="left:${(nx / W * 100).toFixed(2)}%;top:${(Y(nv) / H * 100).toFixed(2)}%"></i>` : ''}
  <div class="darea-x">${marks.map(h => `<span style="left:${(X(h) / W * 100).toFixed(2)}%">${String(h % 24).padStart(2, '0')}</span>`).join('')}</div>`;
  const svg = $('svg', host), curL = $('.darea-cur', host);
  let active = false, last = -1;
  const at = e => { const r = svg.getBoundingClientRect(); return clamp(open + (e.clientX - r.left - P / W * r.width) / (r.width * (1 - 2 * P / W)) * (close - open), open, close - .25); };
  const mv = e => { if (!active) return; const h = Math.round(at(e) * 4) / 4; if (h !== last) { last = h; if ((h * 4) % 4 === 0) haptic('select'); curL.setAttribute('x1', X(h)); curL.setAttribute('x2', X(h)); curL.style.opacity = 1; onScrub(h, interp(curve, h)); } };
  host.addEventListener('pointerdown', e => { active = true; host.classList.add('is-scrub'); mv(e); });
  host.addEventListener('pointermove', mv);
  const up = () => { if (!active) return; active = false; last = -1; curL.style.opacity = 0; host.classList.remove('is-scrub'); onScrub(null, null); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('pointerleave', up);
  return { destroy() { host.innerHTML = ''; } };
}

/** Кольцо доли: ring({pct, size, stroke}) → строка SVG; класс .draw у дуги — для прорисовки */
export function ring({ pct = 0, size = 64, stroke = 6, cls = '' }) {
  const r = (size - stroke) / 2, c = size / 2, p = clamp(pct, 0, 1);
  return `<svg class="ring ${cls}" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${c}" cy="${c}" r="${r}" class="ring-bg" stroke-width="${stroke}" fill="none"/>${p > 0 ? `<path d="${p >= .999 ? arc(c, c, r, 0, 359.9) : arc(c, c, r, 0, p * 360)}" class="ring-fg draw" stroke-width="${stroke}" fill="none" stroke-linecap="round"/>` : ''}</svg>`;
}
export { hh as hourText, interp };
