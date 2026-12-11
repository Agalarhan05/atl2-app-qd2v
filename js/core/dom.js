// Мелочи для разметки и событий. Без фреймворка: строки → DOM, события — делегированием по data-act.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

// html`...${value}...` — значения экранируются; массивы склеиваются; raw(строка) вставляется как есть.
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = s => new Raw(String(s ?? ''));
export function html(strings, ...vals) {
  let out = '';
  strings.forEach((s, i) => {
    out += s;
    if (i < vals.length) {
      const v = vals[i];
      out += Array.isArray(v) ? v.map(x => (x instanceof Raw ? x.s : x == null || x === false ? '' : esc(x))).join('')
        : v instanceof Raw ? v.s : v == null || v === false ? '' : esc(v);
    }
  });
  return new Raw(out);
}
export const el = (markup) => { const t = document.createElement('template'); t.innerHTML = String(markup).trim(); return t.content.firstElementChild; };

// Делегирование: on(root, 'act-name', (target, event) => …). Клик по [data-act="act-name"] внутри root.
export function on(root, act, fn) {
  const h = e => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t) || t.dataset.act !== act || t.disabled || t.getAttribute('aria-disabled') === 'true') return;
    fn(t, e);
  };
  root.addEventListener('click', h);
  return () => root.removeEventListener('click', h);
}
export function acts(root, table) { const offs = Object.entries(table).map(([a, f]) => on(root, a, f)); return () => offs.forEach(f => f()); }

// Отклик на касание: класс is-down ставится в момент касания, снимается на отпускании или уходе пальца.
// Сам вид нажатия — в CSS (.tap.is-down). Действие срабатывает на отпускании (обычный click).
let downEl = null, downT = 0, downAt = 0;
// В прокручиваемом списке подсветка включается с задержкой 70 мс (как в системных списках): начало прокрутки её не зажигает.
// Быстрое касание всё равно вспыхивает: подсветка держится не меньше 90 мс.
const lit = () => { if (downEl) { downEl.classList.add('is-down'); downAt = performance.now(); } };
const release = (now) => {
  clearTimeout(downT);
  const node = downEl; downEl = null; if (!node) return;
  if (now === true) { node.classList.remove('is-down'); return; }
  if (!node.classList.contains('is-down')) { node.classList.add('is-down'); setTimeout(() => node.classList.remove('is-down'), 110); return; }
  const rest = 90 - (performance.now() - downAt);
  rest > 0 ? setTimeout(() => node.classList.remove('is-down'), rest) : node.classList.remove('is-down');
};
if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', e => {
    const t = e.target.closest?.('.tap, button, [data-act], a[href]');
    if (!t || t.disabled) return;
    release(true); downEl = t;
    const inScroll = e.pointerType === 'touch' && t.closest('.scroll, .sheet-body, [data-scroll]') && !t.closest('.foot, .sheet-foot, #dock, .bar');
    if (inScroll) downT = setTimeout(lit, 70); else lit();
  }, { passive: true });
  document.addEventListener('pointerup', () => release(), { passive: true });
  for (const ev of ['pointercancel', 'dragstart']) document.addEventListener(ev, () => release(true), { passive: true });
  document.addEventListener('pointermove', e => {
    if (!downEl) return;
    const r = downEl.getBoundingClientRect(), m = 24;
    if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) release(true);
  }, { passive: true });
  // прокрутка под пальцем отменяет нажатие
  document.addEventListener('scroll', () => release(true), { capture: true, passive: true });
}

// Числа и слова
const NBSP = ' ', NNBSP = ' ';
export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
export const rub = n => num(n) + NBSP + '₽';
export const plural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
export const count = (n, one, few, many) => num(n) + NBSP + plural(n, one, few, many);
// Предлоги и союзы не остаются в конце строки (правило дизайнера клуба).
export const typo = s => String(s).replace(/(^|[\s(«])([А-Яа-яЁё]{1,3})\s+/g, (m, a, w) => /^(в|во|на|к|ко|с|со|у|о|об|от|до|из|за|по|и|а|но|не|ни|или|для|под|над|при|про|без|как|что)$/i.test(w) ? a + w + NBSP : m)
  .replace(/(\d)\s+(?=[а-яё₽])/gi, '$1' + NBSP).replace(/\s+—/g, NBSP + '—');

// Даты (без библиотек; месяц в родительном падеже)
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_S = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MON_N = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const WD = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
const WD_S = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
export const toDate = d => (d instanceof Date ? d : new Date(typeof d === 'string' && d.length === 10 ? d + 'T12:00:00' : d));
export const iso = d => { const x = toDate(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const addDays = (d, n) => { const x = new Date(toDate(d)); x.setDate(x.getDate() + n); return x; };
export const daysBetween = (a, b) => Math.round((toDate(iso(b)) - toDate(iso(a))) / 864e5);
// Часы приложения: модель подменяет их, когда время задано адресом (?now=), чтобы «сегодня/завтра» считались от него же.
let clock = () => new Date();
export const setClock = f => { clock = f; };
export const fmt = {
  day: d => { const x = toDate(d); return `${x.getDate()}${NBSP}${MON[x.getMonth()]}`; },                       // 11 декабря
  dayY: d => { const x = toDate(d); return `${x.getDate()}${NBSP}${MON[x.getMonth()]} ${x.getFullYear()}`; },   // 11 декабря 2026
  short: d => { const x = toDate(d); return `${x.getDate()}${NBSP}${MON_S[x.getMonth()]}`; },                   // 11 дек
  wd: d => WD[toDate(d).getDay()], wdS: d => WD_S[toDate(d).getDay()],
  month: d => MON_N[toDate(d).getMonth()],
  time: d => { const x = toDate(d); return `${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`; },
  rel: d => { const n = daysBetween(clock(), d); return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : n === -1 ? 'вчера' : n === 2 ? 'послезавтра' : fmt.day(d); },
  dur: min => (min < 60 ? `${min}${NBSP}мин` : `${Math.floor(min / 60)}${NBSP}ч${min % 60 ? ` ${min % 60}${NBSP}мин` : ''}`),
};
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
export const uid = (p = 'x') => p + Math.random().toString(36).slice(2, 9);
export const nextFrame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
