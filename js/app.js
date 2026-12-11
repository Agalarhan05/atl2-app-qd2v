// Запуск: состояние, тема стороны, вкладки и док, переходы по ссылкам (?go=pass), сеть.
import { $, $$, el } from './core/dom.js';
import { env, haptic, setHaptics, setChrome, hideSplash, online } from './core/platform.js';
import { nav, screen } from './core/nav.js';
import { motion } from './core/spring.js';
import { pan } from './core/gesture.js';
import { icon } from './core/icons.js';
import { store, me, side, unread } from './data/model.js';
import * as backend from './data/backend.mock.js';
import { ready } from './screens/index.js';
import { openPass } from './screens/pass.js';
import { go } from './screens/routes.js';

const q = env.q;
// перемотка для показа и снимков: ?demo=regular&side=women
if (q.get('demo')) { backend.demo(q.get('demo'), q.get('side') || undefined); }
else if (!store.get().flags.seeded && !store.get().user && q.get('web')) { /* первый запуск: вход */ }

function applySide() {
  const s = side();
  document.documentElement.dataset.side = s;
  setChrome(s === 'women' ? 'light' : 'dark', s === 'women' ? '#F4F0EA' : '#0F0E0C');
}
applySide();
setHaptics(store.get().settings.haptics);
let lastSide = side(), lastUser = !!me();
store.sub(s => {
  setHaptics(s.settings.haptics);
  if (side() !== lastSide) { lastSide = side(); applySide(); }
  bell();
  if (!!me() !== lastUser) { lastUser = !!me(); boot(); }
});

/* ───────── док ───────── */
const TABS = [
  { id: 'today', label: 'Сегодня', ic: 'home' },
  { id: 'clubs', label: 'Клубы', ic: 'pin' },
  { id: 'book', label: 'Запись', ic: 'calendar' },
  { id: 'form', label: 'Форма', ic: 'form' },
];
const dock = $('#dock');
let thumbX, thumbEl;
function renderDock() {
  dock.innerHTML = `<div class="dock-tabs" role="tablist"><i class="dock-thumb"></i>${TABS.map(t => `<button class="dock-tab" role="tab" data-tab="${t.id}" aria-label="${t.label}"><span class="dock-ic" data-ic="${t.ic}">${icon(t.ic)}</span><span>${t.label}</span></button>`).join('')}</div>
    <button class="dock-pass" data-pass aria-label="Пропуск">${icon('qr')}<span>Пропуск</span></button>`;
  thumbEl = $('.dock-thumb', dock);
  thumbX = motion(0, v => { thumbEl.style.transform = `translate3d(${v}px,0,0)`; });
  dock.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]');
    if (t) { haptic('select'); nav.popToRoot?.(); nav.tab(t.dataset.tab); return; }
    if (e.target.closest('[data-pass]')) { haptic('medium'); openPass({ from: $('.dock-pass', dock) }); }
  });
  // пропуск можно вытянуть вверх пальцем прямо с кнопки
  pan($('.dock-pass', dock), { axis: 'y', slop: 8, lock: (dx, dy) => dy < 0 && Math.abs(dy) > Math.abs(dx), start() { }, move() { }, end(i) { if (i.dy < -24) { haptic('medium'); openPass({ from: $('.dock-pass', dock), velocity: i.vy }); } } });
}
function markTab(id, instant) {
  $$('.dock-tab', dock).forEach(b => {
    const on = b.dataset.tab === id; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on);
    const ic = $('.dock-ic', b); ic.innerHTML = icon(ic.dataset.ic + (on ? '-fill' : ''));
    if (on) { thumbEl.style.width = b.offsetWidth + 'px'; instant ? thumbX.jump(b.offsetLeft) : thumbX.to(b.offsetLeft, 'snap'); }
  });
}
nav.onTab(id => markTab(id));
function bell() { $$('[data-bell]').forEach(b => b.classList.toggle('has-dot', unread() > 0)); }

/* ───────── запуск ───────── */
let booted = false;
function boot() {
  if (!me()) {            // до входа: знакомство и вход, дока нет
    dock.classList.add('is-off');
    $('#tabs').innerHTML = ''; $('#stack').querySelectorAll('.screen').forEach(n => n.remove());
    nav.init({ root: $('#root'), tabsHost: $('#tabs'), stackHost: $('#stack'), first: 'welcome' });
    booted = false; hideSplash(); return;
  }
  if (!booted) {
    $('#tabs').innerHTML = ''; $('#stack').querySelectorAll('.screen').forEach(n => n.remove());
    renderDock();
    nav.init({ root: $('#root'), tabsHost: $('#tabs'), stackHost: $('#stack'), first: 'today' });
    booted = true;
    requestAnimationFrame(() => { dock.classList.remove('is-off'); markTab(nav.current() || 'today', true); bell(); });
    const want = q.get('go'); if (want) setTimeout(() => go(want), 60);
  }
  hideSplash();
}
ready.then(boot);
addEventListener('resize', () => { if (booted) markTab(nav.current(), true); });

/* ───────── сеть: тонкая строка сверху, не диалог ───────── */
const off = $('#offline');
function net() { const on = online(); off.innerHTML = on ? '' : `${icon('offline')}<span>Нет сети. Пропуск и абонемент работают</span>`; off.classList.toggle('is-on', !on); document.documentElement.classList.toggle('is-offline', !on); clearTimeout(net.t); if (!on) net.t = setTimeout(() => off.classList.remove('is-on'), 5000); }
// строка говорит своё и уходит, чтобы не лежать поверх заголовков; возвращается при смене сети и при возврате в приложение
addEventListener('online', net); addEventListener('offline', net); document.addEventListener('visibilitychange', () => { if (!document.hidden) net(); }); net();

// ссылки и ярлык на значке (Android): atletica2://pass
try { window.Capacitor?.Plugins?.App?.addListener?.('appUrlOpen', e => { const m = /:\/\/([a-z:.\-\w]+)/.exec(e.url || ''); if (m) go(m[1]); }); } catch { }
// сервис-воркер ставит выкладка (sw.js рядом); локально его нет
if ('serviceWorker' in navigator && !env.native && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });

window.__atl = { nav, store, backend, go };
