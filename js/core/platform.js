// Платформа: где запущены, тактильная отдача, клавиатура, экран, «поделиться», маршруты.
// Вся разница между iPhone, Android и браузером ноутбука собрана здесь, экраны о ней не знают.

const ua = navigator.userAgent || '';
const Cap = window.Capacitor;
const q = new URLSearchParams(location.search);

export const env = {
  native: !!Cap?.isNativePlatform?.(),
  ios: /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  android: /Android/.test(ua),
  standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  touch: matchMedia('(pointer: coarse)').matches,
  frame: window.self !== window.top,           // внутри витрины на ноутбуке
  q,
};
// Привычки платформы: 'ios' или 'android'. В браузере ноутбука можно задать ?os=android (витрина так и делает).
env.os = q.get('os') || (env.android ? 'android' : 'ios');
document.documentElement.dataset.os = env.os;
if (env.native) document.documentElement.dataset.native = '1';
if (env.standalone || env.native) document.documentElement.dataset.app = '1';

const P = () => Cap?.Plugins || {};

// ---------- тактильная отдача ----------
// Схема одна на всё приложение: select — смена выбора и «тик», light/medium — действие, success/warning — результат.
let hapticsOn = true;
export const setHaptics = v => { hapticsOn = !!v; };
const VIB = { select: 6, light: 9, medium: 16, heavy: 28, success: [12, 70, 22], warning: [22, 60, 22], error: [30, 50, 30, 50, 30] };
let iosSwitch = null;
function iosTick() {
  // Системный щелчок переключателя в Safari на iPhone (работает не на всех версиях; не сработает — просто тишина).
  if (!iosSwitch) {
    const l = document.createElement('label'); l.setAttribute('aria-hidden', 'true');
    l.style.cssText = 'position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
    l.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(l); iosSwitch = l;
  }
  iosSwitch.click();
}
export function haptic(kind = 'light') {
  if (!hapticsOn) return;
  try {
    const H = P().Haptics;
    if (H) {
      if (kind === 'select') return void H.selectionChanged?.().catch?.(() => {});
      if (kind === 'success' || kind === 'warning' || kind === 'error') return void H.notification({ type: kind.toUpperCase() }).catch?.(() => {});
      return void H.impact({ style: kind.toUpperCase() }).catch?.(() => {});
    }
    if (navigator.vibrate) return void navigator.vibrate(VIB[kind] || 8);
    if (env.ios) { iosTick(); if (kind === 'success') setTimeout(iosTick, 110); }
  } catch {}
}

// ---------- клавиатура ----------
// --kb: сколько экрана снизу занято клавиатурой (в PWA на iPhone окно не сжимается, меняется только visualViewport).
const vv = window.visualViewport;
let kbMax = window.innerHeight;
function kb() {
  if (!vv) return;
  kbMax = Math.max(kbMax, window.innerHeight);
  const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  const v = hidden > 60 ? hidden : 0;
  document.documentElement.style.setProperty('--kb', v + 'px');
  document.documentElement.classList.toggle('kb-open', v > 0);
}
if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
document.addEventListener('focusout', () => {
  // iPhone иногда оставляет страницу сдвинутой после клавиатуры: возвращаем на место
  setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) { window.scrollTo(0, 0); kb(); } }, 60);
});
// Касание мимо поля убирает клавиатуру, как в системных приложениях
document.addEventListener('pointerdown', e => {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && !e.target.closest('input, textarea, [data-keep-kb]')) a.blur();
}, { passive: true });

// ---------- экран ----------
let lock = null;
export async function keepAwake(on) {
  try {
    if (on) { if (!lock && navigator.wakeLock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener?.('release', () => { lock = null; }); } }
    else if (lock) { await lock.release(); lock = null; }
  } catch {}
}
// Цвет системных полос под тему (в оболочке Capacitor) и theme-color (в PWA).
export function setChrome(theme /* 'dark' | 'light' */, color) {
  const m = document.querySelector('meta[name="theme-color"]'); if (m && color) m.setAttribute('content', color);
  try {
    const style = theme === 'dark' ? 'DARK' : 'LIGHT';
    P().StatusBar?.setStyle?.({ style }).catch?.(() => {});
    P().SystemBars?.setStyle?.({ style }).catch?.(() => {});
    if (env.android && color) P().StatusBar?.setBackgroundColor?.({ color }).catch?.(() => {});
  } catch {}
}
export const hideSplash = () => { try { P().SplashScreen?.hide?.({ fadeOutDuration: 180 }); } catch {} };

// ---------- поделиться, открыть снаружи ----------
export async function share({ title, text, url, files }) {
  try {
    if (P().Share) { await P().Share.share({ title, text, url }); return true; }
    if (navigator.share) { await navigator.share({ title, text, url, ...(files && navigator.canShare?.({ files }) ? { files } : {}) }); return true; }
  } catch (e) { if (e?.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText([text, url].filter(Boolean).join(' ')); return 'copied'; } catch {}
  return 'none';
}
export function openExternal(url) {
  if (/^(tel:|mailto:|sms:)/.test(url) || env.native) { window.location.href = url; return; }
  const w = window.open(url, '_blank', 'noopener'); if (!w) window.location.href = url;
}
// Навигаторы: человек выбирает привычный. Ссылки https открывают приложение, если оно стоит, иначе сайт.
export function routeLinks([lat, lon], name) {
  const n = encodeURIComponent(name);
  const list = [
    { id: 'yandex', title: 'Яндекс Карты', url: `https://yandex.ru/maps/?rtext=~${lat},${lon}&rtt=auto` },
    { id: '2gis', title: '2ГИС', url: `https://2gis.ru/routeSearch/rsType/car/to/${lon},${lat}` },
    { id: 'google', title: 'Google Карты', url: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}` },
  ];
  if (env.ios) list.splice(2, 0, { id: 'apple', title: 'Карты Apple', url: `https://maps.apple.com/?daddr=${lat},${lon}&q=${n}` });
  return list;
}

// ---------- системное «назад» ----------
// Android: кнопка и жест приходят из оболочки; в браузере — из истории. Обработчик один: back() → true, если было что закрыть.
export function onSystemBack(back) {
  const App = P().App;
  if (App?.addListener) { App.addListener('backButton', () => { if (!back()) App.minimizeApp?.(); }); return; }
  if (env.ios && (env.standalone || env.native)) return;       // на iPhone системного «назад» нет: жест от края рисуем сами
  // Браузер: держим одну запись в истории про запас, чтобы «назад» попадал к нам, а не закрывал страницу.
  const arm = () => { try { history.pushState({ atl: 1 }, ''); } catch {} };
  arm();
  window.addEventListener('popstate', () => { if (back()) arm(); else history.back(); });
}

export const geo = () => new Promise(res => {
  if (!navigator.geolocation) return res(null);
  navigator.geolocation.getCurrentPosition(p => res([p.coords.latitude, p.coords.longitude]), () => res(null), { enableHighAccuracy: false, timeout: 6000, maximumAge: 120000 });
});
export const online = () => navigator.onLine !== false;
