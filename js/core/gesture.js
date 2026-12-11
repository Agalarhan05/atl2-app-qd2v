// Жесты: одно «ведение пальцем» для листов, экранов, карты пропуска и графиков.
// Палец ведёт 1 к 1, скорость считается по последним 80 мс и отдаётся пружине при отпускании.

const SLOP = 8;   // сколько пикселей палец должен пройти, чтобы жест считался ведением, а не нажатием

class Tracker {
  constructor() { this.s = []; }
  add(x, y, t) { const s = this.s; s.push([t, x, y]); while (s.length > 2 && t - s[0][0] > 80) s.shift(); }
  velocity() {
    const s = this.s; if (s.length < 2) return [0, 0];
    const a = s[0], b = s[s.length - 1], dt = (b[0] - a[0]) / 1000;
    return dt > 0.004 ? [(b[1] - a[1]) / dt, (b[2] - a[2]) / dt] : [0, 0];
  }
}

/*
 pan(el, {
   axis: 'x' | 'y' | 'both',
   can(e, info)        → false, если жест начинать нельзя (вызывается на касании)
   lock(dx, dy, info)  → true, если это наш жест (по умолчанию: движение вдоль оси больше, чем поперёк)
   start(info), move(info), end(info), cancel(info)
   native: true        — слушать touch-события и забирать жест у прокрутки (preventDefault на первом движении);
                         нужно там, где внутри есть родная прокрутка (тело листа). Мышь всё равно идёт через pointer.
   slop: 8
 })
 info: { x, y, dx, dy, vx, vy (px/сек), x0, y0, target, event }
 Возвращает функцию снятия.
*/
export function pan(el, o) {
  const axis = o.axis || 'y', slop = o.slop ?? SLOP;
  let st = null;   // состояние жеста

  const begin = (x, y, e, id) => {
    if (st) return false;
    const info = { x, y, dx: 0, dy: 0, vx: 0, vy: 0, x0: x, y0: y, target: e.target, event: e };
    if (o.can && o.can(e, info) === false) return false;
    st = { id, info, on: false, dead: false, tr: new Tracker() };
    st.tr.add(x, y, e.timeStamp || performance.now());
    return true;
  };
  const step = (x, y, e) => {
    const i = st.info; i.x = x; i.y = y; i.dx = x - i.x0; i.dy = y - i.y0; i.event = e;
    st.tr.add(x, y, e.timeStamp || performance.now());
    if (!st.on) {
      const ax = Math.abs(i.dx), ay = Math.abs(i.dy);
      if (ax < slop && ay < slop) return false;
      const ours = o.lock ? o.lock(i.dx, i.dy, i) : (axis === 'both' ? true : axis === 'x' ? ax > ay : ay > ax);
      if (!ours) { st.dead = true; return false; }
      st.on = true;
      // отсчёт от точки, где жест распознан: без скачка на величину порога
      i.x0 = x; i.y0 = y; i.dx = 0; i.dy = 0;
      o.start && o.start(i);
    }
    o.move && o.move(i);
    return true;
  };
  const finish = (e, cancelled) => {
    if (!st) return;
    const s = st; st = null;
    if (!s.on) return;
    const [vx, vy] = s.tr.velocity(); s.info.vx = vx; s.info.vy = vy; s.info.event = e;
    (cancelled && o.cancel ? o.cancel : o.end) && (cancelled && o.cancel ? o.cancel : o.end)(s.info);
    // нажатие, которым закончилось ведение, не должно сработать как клик
    const kill = ev => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', kill, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', kill, { capture: true }), 60);
  };

  // --- pointer (мышь всегда; палец — если не native) ---
  const pd = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (o.native && e.pointerType !== 'mouse') return;
    if (!begin(e.clientX, e.clientY, e, e.pointerId)) return;
    window.addEventListener('pointermove', pm, { passive: true });
    window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pc);
  };
  const pm = e => {
    if (!st || e.pointerId !== st.id || st.dead) return;
    const was = st.on;
    step(e.clientX, e.clientY, e);
    if (st && st.on && !was) { try { el.setPointerCapture(e.pointerId); } catch {} }
  };
  const off = () => { window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pc); };
  const pu = e => { if (!st || e.pointerId !== st.id) return; off(); finish(e, false); };
  const pc = e => { if (!st || e.pointerId !== st.id) return; off(); finish(e, true); };

  // --- touch (native: можем отнять жест у прокрутки) ---
  const ts = e => { if (e.touches.length !== 1) { if (st) { finish(e, true); } return; } const t = e.touches[0]; begin(t.clientX, t.clientY, e, t.identifier); };
  const tm = e => {
    if (!st || st.dead) return;
    const t = [...e.touches].find(x => x.identifier === st.id); if (!t) return;
    step(t.clientX, t.clientY, e);
    if (st && st.on && e.cancelable) e.preventDefault();
  };
  const te = e => { if (!st) return; if ([...e.touches].some(x => x.identifier === st.id)) return; finish(e, e.type === 'touchcancel'); };

  el.addEventListener('pointerdown', pd);
  if (o.native) {
    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', te); el.addEventListener('touchcancel', te);
  }
  return () => {
    el.removeEventListener('pointerdown', pd); off();
    if (o.native) { el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te); }
  };
}

// Ведение по графику: палец или мышь едет по области, fn получает долю 0..1 по ширине. Без порога: отклик с касания.
export function scrub(el, { move, end, start }) {
  let on = false, r = null;
  const at = e => { const x = (e.clientX - r.left) / r.width; move(Math.min(1, Math.max(0, x)), e); };
  const down = e => { if (e.pointerType === 'mouse' && e.button !== 0) return; on = true; r = el.getBoundingClientRect(); try { el.setPointerCapture(e.pointerId); } catch {} start && start(e); at(e); };
  const mv = e => { if (on) at(e); };
  const up = e => { if (!on) return; on = false; end && end(e); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', mv);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
}

// Удержание: fn(progress 0..1) пока держат; resolve(true), если додержали. Отпустил раньше — откат.
export function hold(el, { ms = 900, progress, done, cancel, start }) {
  let raf = 0, t0 = 0, on = false, x0 = 0, y0 = 0;
  const stop = ok => { if (!on) return; on = false; cancelAnimationFrame(raf); ok ? done && done() : cancel && cancel(); };
  const loop = now => { const p = Math.min(1, (now - t0) / ms); progress && progress(p); if (p >= 1) return stop(true); raf = requestAnimationFrame(loop); };
  const down = e => { if (e.pointerType === 'mouse' && e.button !== 0) return; on = true; t0 = performance.now(); x0 = e.clientX; y0 = e.clientY; try { el.setPointerCapture(e.pointerId); } catch {} start && start(e); raf = requestAnimationFrame(loop); };
  const mv = e => { if (on && Math.hypot(e.clientX - x0, e.clientY - y0) > 40) stop(false); };
  const up = () => stop(false);
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', mv);
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
  return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
}
