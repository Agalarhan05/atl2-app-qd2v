// Лист снизу: тянется за пальцем, имеет несколько положений, отдаёт и забирает жест у прокрутки внутри,
// затемняет и отодвигает приложение под собой. Один и тот же лист — для решений, форм, карточки клуба над картой.
import { Motion, project, rubber, nearest, clamp, map } from './spring.js';
import { pan } from './gesture.js';
import { haptic } from './platform.js';
import { el as make } from './dom.js';
import { icon as ic } from './icons.js';

const layers = [];             // открытые листы и другие слои поверх: системное «назад» закрывает верхний
export const overlays = {
  push(x) { layers.push(x); return () => { const i = layers.indexOf(x); if (i >= 0) layers.splice(i, 1); }; },
  top: () => layers[layers.length - 1],
  // «Назад»: верхний модальный слой закрывается; немодальный (лист над картой) отвечает сам и может отказаться
  back() {
    for (let i = layers.length - 1; i >= 0; i--) {
      const t = layers[i];
      if (t.soft) { if (t.back && t.back() === true) return true; continue; }
      t.back ? t.back() : t.close(); return true;
    }
    return false;
  },
  count: () => layers.filter(t => !t.soft).length,      // только то, что закрывает приложение собой
};

const host = () => document.getElementById('overlays');
// --sat задан через env(): число пикселей даёт только измерение
function safeTop() { const d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;height:var(--sat)'; document.body.appendChild(d); const h = d.offsetHeight; d.remove(); return h; }
const stage = () => document.getElementById('stage');
let pushed = [];               // насколько каждый модальный лист «отодвигает» приложение (0..1)
function applyStage() {
  const s = stage(); if (!s) return;
  const p = pushed.reduce((a, b) => Math.max(a, b.v), 0);
  if (p <= 0.001) { s.style.transform = ''; s.style.borderRadius = ''; s.classList.remove('is-pushed'); return; }
  const w = window.innerWidth, k = 1 - (20 / w) * p;
  s.classList.add('is-pushed');
  s.style.transform = `translate3d(0,${(10 * p).toFixed(2)}px,0) scale(${k.toFixed(4)})`;
  s.style.borderRadius = `${(18 * p).toFixed(1)}px`;
}

/*
 openSheet({
   detents: ['auto'] | [0.5, 1] | ['auto', 1] | [120, 0.5, 1]   — доля доступной высоты, пиксели (>1) или 'auto' (по содержимому)
   initial: 0                — с какого положения открыть
   modal: true               — затемнение и «отодвигание» приложения; false — лист живёт рядом с содержимым (карта)
   dismissible: true         — можно ли смахнуть вниз
   className, host           — класс листа; куда вставить (по умолчанию слой поверх приложения)
   render(ctx)               — наполнить ctx.el (внутри уже есть .sheet-grab); вернуть функцию очистки, если нужна
   onDetent(i), onMove(visiblePx, ctx), onClose(result)
 })
 ctx / возвращаемое: { el, body, close(result), setDetent(i, opts), detent, refresh(), result: Promise }
 Разметка содержимого: .sheet-head (тянется всегда), .sheet-body (прокрутка), .sheet-foot (прилипает снизу).
*/
export function openSheet(o) {
  const modal = o.modal !== false, dismissible = o.dismissible !== false;
  const root = o.host || host();
  const wrap = make(`<div class="sheet-wrap${modal ? ' is-modal' : ''}"><div class="sheet-dim"></div><section class="sheet ${o.className || ''}" role="dialog" aria-modal="${modal}"><div class="sheet-grab" aria-hidden="true"><i></i></div><div class="sheet-in"></div></section></div>`);
  const dim = wrap.firstElementChild, sh = wrap.lastElementChild, inner = sh.lastElementChild, grab = sh.firstElementChild;
  root.appendChild(wrap);

  let H = 0, stops = [], maxH = 0, cur = o.initial || 0, closed = false, cleanup = null, resolve;
  const result = new Promise(r => { resolve = r; });
  const pushRec = { v: 0 }; if (modal) pushed.push(pushRec);
  const body = () => inner.querySelector('.sheet-body');

  const y = new Motion(0, v => {
    sh.style.transform = `translate3d(0,${v.toFixed(2)}px,0)`;
    const visible = maxH - v;
    if (modal) {
      const first = stops[0] || maxH;
      dim.style.opacity = clamp(visible / Math.max(1, first), 0, 1).toFixed(3);
      pushRec.v = map(visible, H * 0.62, H * 0.9, 0, 1); applyStage();
    }
    o.onMove && o.onMove(Math.max(0, visible), ctx);
  });

  function measure() {
    const hostH = root.clientHeight || window.innerHeight;
    const top = safeTop();
    H = hostH - top - (modal ? 10 : 0);
    const dets = o.detents || ['auto'];
    stops = dets.map(d => {
      if (d === 'auto') { sh.classList.add('is-measure'); sh.style.height = 'auto'; const h = Math.min(H, Math.ceil(sh.getBoundingClientRect().height)); sh.classList.remove('is-measure'); return h; }
      return d <= 1 ? Math.round(H * d) : Math.min(H, d);
    });
    maxH = Math.max(...stops);
    sh.style.height = maxH + 'px';
    const b = body(); if (b) b.style.maxHeight = '';
  }
  const offsetOf = i => maxH - stops[i];
  function scrollable(i = cur) { const b = body(); if (b) b.classList.toggle('can-scroll', stops[i] >= maxH - 1); }

  function setDetent(i, { spring = 'smooth', velocity, silent } = {}) {
    cur = clamp(i, 0, stops.length - 1); scrollable();
    if (!silent) o.onDetent && o.onDetent(cur, ctx);
    return y.to(offsetOf(cur), spring, { velocity });
  }
  function refresh({ animate = true } = {}) {
    const was = maxH - y.value;                 // сколько листа видно сейчас
    measure();
    y.jump(maxH - was);
    scrollable();
    return animate ? y.to(offsetOf(cur), 'smooth') : (y.jump(offsetOf(cur)), Promise.resolve());
  }
  async function close(res, { velocity } = {}) {
    if (closed) return; closed = true;
    unlayer(); wrap.classList.add('is-closing');
    await y.to(maxH + 24, velocity > 900 ? 'flick' : 'smooth', { velocity });
    if (modal) { pushed = pushed.filter(p => p !== pushRec); applyStage(); }
    cleanup && cleanup(); offGrab(); offBody && offBody(); window.removeEventListener('resize', onResize);
    wrap.remove();
    o.onClose && o.onClose(res); resolve(res);
  }

  const ctx = { el: inner, sheet: sh, wrap, get body() { return body(); }, close, setDetent, refresh, result, get detent() { return cur; }, get visible() { return maxH - y.value; } };

  // --- ведение ---
  let y0 = 0;
  const lowest = () => offsetOf(stops.indexOf(Math.min(...stops)));
  const drag = {
    start() { y0 = y.value; y.stop(); sh.classList.add('is-drag'); },
    move(i) {
      let v = y0 + i.dy;
      if (v < 0) v = -rubber(-v, H);                                  // выше верхнего положения — резинка
      const low = lowest();
      if (!dismissible && v > low) v = low + rubber(v - low, H);      // несмахиваемый лист ниже нижнего — тоже резинка
      y.set(v);
    },
    end(i) {
      sh.classList.remove('is-drag');
      const vy = i.vy, to = project(y.value, vy), low = lowest();
      const lowPx = maxH - low;
      if (dismissible && (to > low + lowPx * 0.5 || (vy > 1100 && y.value > low - 4))) { haptic('light'); return close(undefined, { velocity: vy }); }
      const target = nearest(stops.map((_, k) => offsetOf(k)), to);
      const k = stops.findIndex((_, j) => offsetOf(j) === target);
      if (k !== cur) haptic('select');
      setDetent(k, { spring: Math.abs(vy) > 700 ? 'flick' : 'follow', velocity: vy });
    },
  };
  drag.cancel = drag.end;
  const offGrab = pan(sh, {
    axis: 'y', ...drag,
    can: e => !closed && !!e.target.closest('.sheet-grab, .sheet-head') && !e.target.closest('input, textarea, [data-nodrag]'),
  });
  let offBody = null;
  function bindBody() {
    offBody && offBody();
    offBody = pan(sh, {
      axis: 'y', native: true, ...drag,
      can: e => {
        if (closed || e.target.closest('.sheet-grab, .sheet-head, input, textarea, [data-nodrag]')) return false;
        if (e.pointerType === 'mouse') return !e.target.closest('.sheet-body.can-scroll') || (body()?.scrollTop || 0) <= 0;
        return true;
      },
      lock: (dx, dy, i) => {
        if (Math.abs(dy) <= Math.abs(dx)) return false;
        const b = i.target.closest('.sheet-body');
        if (!b || !b.classList.contains('can-scroll')) return true;                    // лист не в верхнем положении: тянем лист
        const sc = i.target.closest('[data-scroll]') || b;                              // вложенная прокрутка
        return dy > 0 && sc.scrollTop <= 0 && b.scrollTop <= 0;                         // у верха и тянут вниз: жест наш
      },
    });
  }

  const unlayer = overlays.push({ soft: !modal, close: () => close(), back: () => (o.onBack ? o.onBack(ctx) : modal && dismissible ? close() : null) });
  dim.addEventListener('click', () => { if (dismissible) close(); });
  const onResize = () => { if (!closed) refresh({ animate: false }); };
  window.addEventListener('resize', onResize);

  // --- открыть ---
  cleanup = o.render ? o.render(ctx) : null;
  measure(); bindBody();
  y.jump(maxH + 24); scrollable();
  requestAnimationFrame(() => { wrap.classList.add('is-open'); setDetent(cur, { spring: 'smooth' }); });
  return ctx;
}

// Короткий выбор действий (вместо системного action sheet): items = [{id, title (или label), note, danger, icon: имя значка или разметка}] → Promise<id | undefined>
export function actionSheet({ title, note, items, cancel = 'Отмена' }) {
  const s = openSheet({
    detents: ['auto'], className: 'sheet-actions',
    render(ctx) {
      ctx.el.innerHTML = `${title ? `<div class="sheet-head"><h3 class="t-head">${title}</h3>${note ? `<p class="t-foot c-2">${note}</p>` : ''}</div>` : ''}
        <div class="sheet-body"><div class="group">${items.map(i => `<button class="row tap${i.icon ? ' has-ic' : ''}${i.danger ? ' is-danger' : ''}" data-id="${i.id}">${i.icon ? (String(i.icon).includes('<') ? i.icon : `<span class="row-ic">${ic(i.icon)}</span>`) : ''}<span class="row-main"><span class="row-t">${i.title ?? i.label}</span>${i.note ? `<span class="row-s">${i.note}</span>` : ''}</span></button>`).join('')}</div>
        <button class="btn btn-quiet" data-id="">${cancel}</button></div>`;
      ctx.el.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) { haptic('select'); ctx.close(b.dataset.id || undefined); } });
    },
  });
  return s.result;
}

// Короткое сообщение внизу экрана. Одно за раз. action: {label, fn} — кнопка в сообщении («Вернуть»); с ней сообщение держится 4 с.
let toastEl = null, toastT = 0;
export function toast(text, { ms, icon = '', action } = {}) {
  if (toastEl) toastEl.remove();
  toastEl = make(`<div class="toast${action ? ' has-act' : ''}" role="status">${icon}<span>${text}</span>${action ? `<button type="button">${action.label}</button>` : ''}</div>`);
  host().appendChild(toastEl);
  const t = toastEl;
  const hide = () => { t.classList.remove('is-on'); setTimeout(() => t.remove(), 300); if (toastEl === t) toastEl = null; };
  if (action) t.querySelector('button').addEventListener('click', () => { clearTimeout(toastT); hide(); haptic('select'); action.fn && action.fn(); });
  requestAnimationFrame(() => t.classList.add('is-on'));
  clearTimeout(toastT);
  toastT = setTimeout(hide, ms || (action ? 4000 : 2600));
}
