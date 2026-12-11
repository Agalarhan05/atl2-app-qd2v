// Навигация: вкладки (живут всегда, помнят прокрутку) и стопка экранов поверх них.
// Экран можно вести назад пальцем от левого края и отпустить на полпути; системное «назад» Android закрывает верхний слой.
import { Motion, project, clamp } from './spring.js';
import { pan } from './gesture.js';
import { env, haptic, onSystemBack } from './platform.js';
import { overlays } from './sheet.js';
import { el as make, acts } from './dom.js';

const registry = new Map();      // имя → фабрика экрана
const tabs = new Map();          // id → { el, hooks, name }
const stack = [];                // экраны поверх вкладок: { name, el, hooks, p: Motion, mode, origin }
let rootEl, tabsEl, stackEl, current = null, onChange = () => {};

export const nav = { init, tab, push, back, pop, popToRoot, replace, current: () => current, depth: () => stack.length, top: () => stack[stack.length - 1], reload, onTab: fn => { onChange = fn; } };

/*
 Экран: screen('club', ctx => { ctx.el.innerHTML = …; return { show(), hide(), destroy(), back() → true если обработал } })
 ctx: { el, params, nav, acts(table), root: boolean, scroller() }
 Разметку экрана удобно собирать функцией page() из ui.js.
*/
export const screen = (name, factory) => registry.set(name, factory);

function build(name, params, root) {
  const factory = registry.get(name);
  if (!factory) throw new Error('Нет экрана: ' + name);
  const el = make(`<section class="screen${root ? ' is-root' : ''}" data-screen="${name}"></section>`);
  const offs = [];
  const ctx = {
    el, params: params || {}, nav, root,
    acts: table => offs.push(acts(el, table)),
    scroller: () => el.querySelector('.scroll'),
    title: t => { const b = el.querySelector('.bar-title'); if (b) b.textContent = t; },
  };
  const hooks = factory(ctx) || {};
  hooks._off = () => offs.forEach(f => f());
  wireChrome(el);
  return { name, el, hooks, params: ctx.params };
}

// Большой заголовок уходит вверх вместе с прокруткой, малый проявляется в полосе.
function wireChrome(el) {
  const sc = el.querySelector('.scroll'); if (!sc) return;
  const large = el.querySelector('.large');
  const upd = () => { el.classList.toggle('is-scrolled', sc.scrollTop > (large ? large.offsetTop + large.offsetHeight - 12 : 6)); };
  sc.addEventListener('scroll', upd, { passive: true });
  requestAnimationFrame(upd);     // экран ещё не в документе: размеры появятся к следующему кадру
}

function init({ root, tabsHost, stackHost, first }) {
  rootEl = root; tabsEl = tabsHost; stackEl = stackHost;
  // край для жеста «назад» (iPhone и ноутбук; на Android жест от края принадлежит системе)
  if (env.os !== 'android') {
    const edge = make('<div class="edge-back" aria-hidden="true"></div>');
    stackEl.appendChild(edge);
    let rec = null;
    pan(edge, {
      axis: 'x', slop: 6,
      can: () => stack.length > 0 && !overlays.count(),
      lock: (dx, dy) => dx > 0 && Math.abs(dx) > Math.abs(dy),
      start() { rec = stack[stack.length - 1]; rec.p.stop(); rec.mode = 'slide'; rec.el.classList.add('is-drag'); },
      move(i) { rec.p.set(clamp(1 - i.dx / window.innerWidth, 0, 1)); },
      end(i) {
        rec.el.classList.remove('is-drag');
        const w = window.innerWidth, to = project(i.dx, i.vx);
        if (to > w * 0.5) { haptic('light'); pop({ velocity: -i.vx / w }); }
        else rec.p.to(1, 'follow', { velocity: -i.vx / w });
        rec = null;
      },
    });
  }
  onSystemBack(back);
  tab(first);
}

function tab(id, { name = id } = {}) {
  if (stack.length) popToRoot({ instant: true });
  if (current === id) {              // повторное нажатие: наверх
    const sc = tabs.get(id)?.el.querySelector('.scroll');
    if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
    tabs.get(id)?.hooks.again?.();
    return;
  }
  const prev = tabs.get(current);
  let t = tabs.get(id);
  if (!t) { t = build(name, {}, true); t.el.dataset.tab = id; tabs.set(id, t); tabsEl.appendChild(t.el); }
  if (prev) { prev.el.classList.remove('is-on'); prev.hooks.hide?.(); }
  t.el.classList.add('is-on');
  current = id;
  t.hooks.show?.();
  onChange(id);
}

// Пересобрать корень вкладки (после смены состояния показа, стороны, входа)
function reload(id) {
  const ids = id ? [id] : [...tabs.keys()];
  for (const k of ids) { const t = tabs.get(k); if (!t) continue; t.hooks.hide?.(); t.hooks.destroy?.(); t.hooks._off(); t.el.remove(); tabs.delete(k); }
  const c = current; current = null; if (c) tab(c);
}

// под первым экраном стопки лежат вкладки; сама стопка и док не двигаются (стопка выше дока и закрывает его)
const under = i => (i > 0 ? stack[i - 1].el : tabsEl);

function paint(rec, i) {
  // один раз на кадр: положение верхнего экрана и слоя под ним зависят только от p
  const u = under(i);
  return v => {
    const p = clamp(v, -0.05, 1.05);
    if (rec.mode === 'zoom') {
      const o = rec.origin, s = 0.9 + 0.1 * p;
      rec.el.style.transformOrigin = `${o[0]}px ${o[1]}px`;
      rec.el.style.transform = `scale(${s.toFixed(4)})`;
      rec.el.style.opacity = clamp(p * 1.6, 0, 1).toFixed(3);
      u.style.transform = ''; u.style.opacity = '';
      rec.dim.style.opacity = (p * 0.5).toFixed(3);
    } else if (env.os === 'android') {
      rec.el.style.transform = `translate3d(${((1 - p) * 56).toFixed(2)}px,0,0)`;
      rec.el.style.opacity = clamp(p * 2 - 0.3, 0, 1).toFixed(3);
      u.style.transform = `translate3d(${(-28 * p).toFixed(2)}px,0,0)`;
      rec.dim.style.opacity = (p * 0.35).toFixed(3);
    } else {
      rec.el.style.transform = `translate3d(${((1 - p) * 100).toFixed(3)}%,0,0)`;
      rec.el.style.opacity = '';
      u.style.transform = `translate3d(${(-28 * p).toFixed(3)}%,0,0)`;
      rec.dim.style.opacity = (p * 0.42).toFixed(3);
    }
    if (v <= 0.0005) { u.style.transform = ''; }
  };
}

/*
 push(name, params, { from })   from — элемент, из которого экран вырастает (иначе выезжает сбоку).
*/
function push(name, params, opts = {}) {
  const rec = build(name, params, false);
  const i = stack.length;
  rec.mode = opts.from ? 'zoom' : 'slide';
  if (opts.from) { const r = opts.from.getBoundingClientRect(); rec.origin = [r.left + r.width / 2, r.top + r.height / 2]; }
  rec.dim = make('<div class="screen-dim"></div>');
  stackEl.appendChild(rec.dim); stackEl.appendChild(rec.el);
  stack.push(rec);
  stackEl.classList.add('has');
  const prev = i > 0 ? stack[i - 1] : tabs.get(current);
  rec.p = new Motion(0, paint(rec, i));
  rec.hooks.show?.();
  rec.p.to(1, rec.mode === 'zoom' ? 'smooth' : 'smooth').then(done => { if (done && stack[stack.length - 1] === rec) { prev?.hooks.hide?.(); under(i).classList.add('is-under'); } });
  return rec;
}

function pop({ velocity, instant } = {}) {
  const rec = stack.pop(); if (!rec) return false;
  const i = stack.length, u = under(i);
  u.classList.remove('is-under');
  const prev = i > 0 ? stack[i - 1] : tabs.get(current);
  prev?.hooks.show?.();
  const finish = () => {
    rec.hooks.hide?.(); rec.hooks.destroy?.(); rec.hooks._off();
    rec.el.remove(); rec.dim.remove(); u.style.transform = ''; u.style.opacity = '';
    if (!stack.length) stackEl.classList.remove('has');
  };
  rec.el.classList.add('is-leaving');
  if (instant) { rec.p.stop(); finish(); return true; }
  rec.p.to(0, velocity != null && Math.abs(velocity) > 1.2 ? 'follow' : 'smooth', { velocity }).then(finish);
  return true;
}
function popToRoot(o) { while (stack.length > 1) pop({ instant: true }); if (stack.length) pop(o); }
function replace(name, params) { const old = stack[stack.length - 1]; push(name, params); if (old) setTimeout(() => { const k = stack.indexOf(old); if (k >= 0) { stack.splice(k, 1); old.hooks.destroy?.(); old.hooks._off(); old.el.remove(); old.dim.remove(); } }, 500); }

// «Назад» из любого источника: кнопка в полосе, жест, системная кнопка. true — что-то закрыли.
function back() {
  if (overlays.back()) return true;
  const top = stack[stack.length - 1];
  if (top) { if (top.hooks.back?.() === true) return true; return pop(); }
  const t = tabs.get(current);
  if (t?.hooks.back?.() === true) return true;
  const first = tabs.keys().next().value;
  if (current && first && current !== first && tabsEl.querySelector(`[data-tab="${first}"]`)) { tab(first); return true; }
  return false;
}

// Кнопка «назад» в полосе экрана
document.addEventListener('click', e => { if (e.target.closest('[data-nav="back"]')) { haptic('light'); back(); } });
