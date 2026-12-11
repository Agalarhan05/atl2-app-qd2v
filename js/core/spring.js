// Пружины приложения. Одна физика на всё движение: значение помнит положение и скорость,
// поэтому любую анимацию можно перехватить пальцем на полпути и отпустить с новой скоростью.
// Параметры как у Apple: response (сек, «длительность») и damping (1 = без отскока).

export const SPRING = {
  // имя:      [response, damping]
  snap:   [0.26, 1],     // отклик на касание, ползунки, переключатели
  smooth: [0.38, 1],     // экраны, листы, превращения без жеста
  follow: [0.42, 0.92],  // доводка после того, как палец отпустил
  flick:  [0.44, 0.8],   // после броска с заметной скоростью
  object: [0.5, 0.74],   // предметы: карта, билет, печать «Оплачено»
  slow:   [0.7, 1],      // крупные превращения: оплата, выпуск карты
};

const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Аналитическое решение пружины. x0 — расстояние до цели, v0 — скорость (ед/сек). Возвращает f(t) → {x, v}.
export function solve(response, damping, x0, v0) {
  const w = 2 * Math.PI / response, z = damping;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z), a = z * w, B = (v0 + a * x0) / wd;
    return t => {
      const e = Math.exp(-a * t), c = Math.cos(wd * t), s = Math.sin(wd * t);
      return { x: e * (x0 * c + B * s), v: e * (-a * (x0 * c + B * s) + wd * (B * c - x0 * s)) };
    };
  }
  if (z === 1) {
    const B = v0 + w * x0;
    return t => { const e = Math.exp(-w * t); return { x: e * (x0 + B * t), v: e * (B - w * (x0 + B * t)) }; };
  }
  const s = w * Math.sqrt(z * z - 1), r1 = -w * z + s, r2 = -w * z - s;
  const c2 = (v0 - r1 * x0) / (r2 - r1), c1 = x0 - c2;
  return t => ({ x: c1 * Math.exp(r1 * t) + c2 * Math.exp(r2 * t), v: c1 * r1 * Math.exp(r1 * t) + c2 * r2 * Math.exp(r2 * t) });
}

// Один общий такт на все значения: один requestAnimationFrame на кадр, сколько бы пружин ни шло.
const active = new Set();
let raf = 0;
function tick(now) {
  raf = 0;
  for (const m of active) m._step(now);
  if (active.size) raf = requestAnimationFrame(tick);
}
const wake = () => { if (!raf) raf = requestAnimationFrame(tick); };

export class Motion {
  constructor(value = 0, onChange) {
    this.value = value; this.velocity = 0; this.target = value;
    this._subs = onChange ? [onChange] : [];
    this._f = null; this._t0 = 0; this._resolve = null; this._lastSet = 0; this._samples = [];
  }
  on(fn) { this._subs.push(fn); fn(this.value, this); return this; }
  _emit() { for (const f of this._subs) f(this.value, this); }
  get moving() { return !!this._f; }

  // Мгновенно (палец ведёт): скорость считается сама по последним 80 мс.
  set(v, now = performance.now()) {
    this._stop(false);
    const s = this._samples; s.push([now, v]); while (s.length > 2 && now - s[0][0] > 80) s.shift();
    if (s.length > 1) { const [t0, v0] = s[0]; const dt = (now - t0) / 1000; this.velocity = dt > 0.004 ? (v - v0) / dt : this.velocity; }
    this.value = v; this.target = v; this._emit();
    return this;
  }
  jump(v) { this._stop(false); this._samples.length = 0; this.value = v; this.target = v; this.velocity = 0; this._emit(); return this; }

  // Пружиной к цели, с текущей (или заданной) скоростью. Возвращает Promise<boolean>: true — дошла, false — перехватили.
  to(target, preset = 'smooth', opts = {}) {
    const [response, damping] = typeof preset === 'string' ? SPRING[preset] : preset;
    if (opts.velocity != null) this.velocity = opts.velocity;
    this._stop(false);
    this._samples.length = 0;
    this.target = target;
    if (reduced() || opts.instant) { this.value = target; this.velocity = 0; this._emit(); return Promise.resolve(true); }
    const x0 = this.value - target;
    if (Math.abs(x0) < (opts.eps ?? 0.01) && Math.abs(this.velocity) < 0.5) { this.value = target; this.velocity = 0; this._emit(); return Promise.resolve(true); }
    this._f = solve(response, damping, x0, this.velocity);
    this._t0 = performance.now();
    this._eps = opts.eps ?? Math.max(0.001, Math.abs(x0) * 0.0006);
    this._veps = opts.veps ?? Math.max(0.01, Math.abs(x0) * 0.004);
    active.add(this); wake();
    return new Promise(res => { this._resolve = res; });
  }
  _step(now) {
    const t = Math.min(4, (now - this._t0) / 1000), s = this._f(t);
    this.value = this.target + s.x; this.velocity = s.v;
    if ((Math.abs(s.x) < this._eps && Math.abs(s.v) < this._veps) || t >= 4) {
      this.value = this.target; this.velocity = 0; this._emit(); this._stop(true); return;
    }
    this._emit();
  }
  _stop(done) {
    if (!this._f) return;
    this._f = null; active.delete(this);
    const r = this._resolve; this._resolve = null; if (r) r(done);
  }
  stop() { this._stop(false); return this; }
}

export const motion = (v, fn) => new Motion(v, fn);

// Куда «долетело бы» значение, если отпустить с такой скоростью (затухание как у системной прокрутки).
export const project = (value, velocity, decel = 0.998) => value + (velocity / 1000) * decel / (1 - decel);

// Резинка за границей: чем дальше тянешь, тем меньше идёт.
export const rubber = (d, dim, k = 0.55) => (1 - 1 / (d * k / dim + 1)) * dim;

// Ближайшая точка остановки.
export const nearest = (points, v) => points.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const map = (v, a, b, c, d, clampIt = true) => { let t = (v - a) / (b - a); if (clampIt) t = clamp(t, 0, 1); return c + (d - c) * t; };

// Разовая пружина без объекта: animate(0, 1, v => ..., 'object').
export function animate(from, to, apply, preset = 'smooth', opts = {}) {
  const m = new Motion(from, apply);
  const p = m.to(to, preset, opts);
  p.stop = () => m.stop();
  p.motion = m;
  return p;
}

// Плавный счёт по времени (для цифр и рисования графиков): ease-out-expo, не пружина — у цифр нет массы.
export function tween(ms, apply, ease = t => 1 - Math.pow(2, -10 * t)) {
  if (reduced()) { apply(1); return Promise.resolve(); }
  return new Promise(res => {
    const t0 = performance.now();
    const step = now => { const p = Math.min(1, (now - t0) / ms); apply(p === 1 ? 1 : ease(p)); p < 1 ? requestAnimationFrame(step) : res(); };
    requestAnimationFrame(step);
  });
}
export const wait = ms => new Promise(r => setTimeout(r, ms));
