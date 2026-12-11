// «Клубы»: живая карта Махачкалы в цветах бренда, три клуба на ней и лист клуба над картой.
// Карта целиком лежит в приложении (плитки, шрифты, стиль), работает без сети. Библиотеки подгружаются при первом показе вкладки.
// Маркер клуба — капсула с названием и загруженностью; «вы здесь» — жёлтая точка. «Когда пойду» перематывает день: маркеры,
// фраза сверху и лист пересчитываются на выбранный час.
// Объявляет: screen('clubs') — корень вкладки; route('club', id) — открыть вкладку, выбрать клуб и поднять лист.
import { screen, nav } from '../core/nav.js';
import { route, go } from './routes.js';
import { $, $$, esc, el as make, iso, addDays, toDate, typo, rub, plural, cap } from '../core/dom.js';
import { icon, photo } from '../core/ui.js';
import { dayArea, interp } from '../core/charts.js';
import { openSheet, actionSheet, toast, overlays } from '../core/sheet.js';
import { env, haptic, share, openExternal, routeLinks } from '../core/platform.js';
import { pan } from '../core/gesture.js';
import { motion, clamp, map as remap, project } from '../core/spring.js';
import * as backend from '../data/backend.mock.js';
import {
  store, side, clubs, club, membership, myClub, hallStatus, statusLine, weekPlan, loadCurve, loadAt, loadWord, loadLevel,
  travel, DEMO_GEO, priceFrom, singleFor, includedNames, paidExtras, clubPhotos, clubHero, trainersFor, classesOn,
  now, today, hhmm, sideWord, wdOf, hallOf, monthsWord,
} from '../data/model.js';

/* ───────── слова ───────── */
const LOC = { beybulatova: 'на Бейбулатова', etazhi: 'в Этажах', mirkato: 'в Миркато' };
const loc = id => LOC[id] || `в клубе ${club(id).short}`;
const ROUTE_IN = { yandex: 'в Яндекс Картах', '2gis': 'в 2ГИС', google: 'в Google Картах', apple: 'в Картах Apple' };
const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const WD_ON = ['', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'];
const other = sd => (sd === 'men' ? 'women' : 'men');
const sameDay = (a, b) => iso(a) === iso(b);
const isTomorrow = d => iso(d) === iso(addDays(now(), 1));
const ic = n => `<span class="row-ic">${icon(n)}</span>`;

/* ───────── состояние вида (переживает перезагрузку, данные не хранит) ───────── */
const VK = 'atletica2.clubs.view';
const view = (() => { try { return { sel: null, det: 0, chip: 'now', d3: false, pos: null, geo: 'idle', ...JSON.parse(sessionStorage.getItem(VK) || '{}') }; } catch { return { sel: null, det: 0, chip: 'now', d3: false, pos: null, geo: 'idle' }; } })();
const saveView = () => { try { sessionStorage.setItem(VK, JSON.stringify(view)); } catch { } };
if (env.q.get('geo') === 'demo') { view.pos = DEMO_GEO; view.geo = 'on'; }

/* ───────── карта: ленивая загрузка библиотек, плиток и шрифтов ───────── */
class BufferSource {                         // pmtiles читает файл из памяти, без HTTP Range
  constructor(buf, key) { this.buf = buf; this.key = key; }
  getKey() { return this.key; }
  async getBytes(offset, length) { return { data: this.buf.slice(offset, offset + length) }; }
}
const GLYPH_STACKS = ['Onest Regular', 'Onest SemiBold'];
const GLYPH_RANGES = ['0-255', '256-511', '768-1023', '1024-1279', '8192-8447', '8448-8703', '8704-8959'];
const glyphs = new Map();                    // шрифты подписей держим в памяти: карта рисует подписи и без сети
const glyphUrl = (stack, range) => `map/glyphs/${encodeURIComponent(stack)}/${range}.pbf`;
const fetchGlyph = (stack, range) => {
  const k = `${stack}/${range}`;
  if (!glyphs.has(k)) glyphs.set(k, fetch(glyphUrl(stack, range)).then(r => { if (!r.ok) throw new Error('glyph ' + k); return r.arrayBuffer(); }).catch(e => { glyphs.delete(k); throw e; }));
  return glyphs.get(k);
};
const script = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = () => rej(new Error(src)); document.head.appendChild(s); });
let libs = null;
function loadLibs() {
  if (libs) return libs;
  if (!document.querySelector('link[data-maplibre]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'vendor/maplibre-gl.css'; l.dataset.maplibre = '1'; document.head.appendChild(l); }
  const tiles = fetch('map/makhachkala.pmtiles').then(r => { if (!r.ok) throw new Error('tiles'); return r.arrayBuffer(); });
  const glyphsReady = Promise.all(GLYPH_STACKS.flatMap(s => GLYPH_RANGES.map(r => fetchGlyph(s, r).catch(() => null))));
  libs = Promise.all([window.maplibregl ? 0 : script('vendor/maplibre-gl.js'), window.pmtiles ? 0 : script('vendor/pmtiles.js'), import('../../map/style.js'), tiles, glyphsReady])
    .then(([, , st, buf]) => {
      const ml = window.maplibregl, pm = window.pmtiles;
      const protocol = new pm.Protocol();
      ml.addProtocol('pmtiles', protocol.tile);
      protocol.add(new pm.PMTiles(new BufferSource(buf, 'city')));
      ml.addProtocol('atlglyph', async params => {
        const m = /^atlglyph:\/\/g\/(.+)\/(\d+-\d+)\.pbf/.exec(params.url); if (!m) throw new Error('glyph url');
        const stack = decodeURIComponent(m[1]).split(',')[0];
        return { data: await fetchGlyph(stack, m[2]) };
      });
      return st.mapStyle;
    });
  libs.catch(() => { libs = null; });
  return libs;
}
const hasGL = () => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch { return false; } };
/** Геопозиция с причиной отказа: {pos} | {denied:true} | {fail:true} */
const whereAmI = () => new Promise(res => {
  if (!navigator.geolocation) return res({ fail: true });
  navigator.geolocation.getCurrentPosition(p => res({ pos: [p.coords.latitude, p.coords.longitude] }), e => res(e && e.code === 1 ? { denied: true } : { fail: true }), { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 });
});
let satPx = null;
const sat = () => { if (satPx == null) { const p = make('<i style="position:fixed;top:0;height:var(--sat);width:0;visibility:hidden"></i>'); document.body.appendChild(p); satPx = p.offsetHeight; p.remove(); } return satPx; };
const weakDevice = () => (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
const BOUNDS = [[47.335, 42.845], [47.705, 43.085]];
const ll = g => [g[1], g[0]];                // [lat, lon] модели → [lon, lat] карты

/* ───────── момент «Когда пойду» ───────── */
function chipDate(k) {
  const n = now();
  if (k === 'eve') { const d = new Date(n); d.setHours(19, 0, 0, 0); if (n >= d) { if (n.getHours() >= 23) return n; d.setHours(n.getHours() + 1, 0, 0, 0); } return d; }
  if (k === 'mor') { const d = addDays(n, 1); d.setHours(8, 0, 0, 0); return d; }
  return n;
}
const whenWord = (d, live) => (live ? 'Сейчас' : sameDay(d, now()) ? `В ${hhmm(d)}` : isTomorrow(d) ? `Завтра в ${hhmm(d)}` : `${cap(WD_ON[wdOf(d)])} в ${hhmm(d)}`);
const dayWord = d => (sameDay(d, now()) ? 'сегодня' : isTomorrow(d) ? 'завтра' : WD_ON[wdOf(d)]);
function openWhen(st, d) {
  if (!st.openAt) return 'закрыт';
  const days = Math.round((toDate(iso(st.openAt)) - toDate(iso(d))) / 864e5);
  return days === 0 ? `откроется в ${hhmm(st.openAt)}` : days === 1 ? `откроется ${sameDay(d, now()) ? 'завтра' : 'на следующий день'} в ${hhmm(st.openAt)}` : `откроется ${WD_ON[wdOf(st.openAt)]} в ${hhmm(st.openAt)}`;
}
/** Состояние клуба в момент d для стороны человека */
function stateAt(id, d) {
  const sd = side(), st = hallStatus(id, sd, d), v = st.open ? loadAt(id, sd, d) : null;
  const theirs = st.shared && !st.mineToday;                       // общий зал, а день сегодня не ваш
  return { id, c: club(id), st, v, open: st.open && v != null, theirs, level: v == null ? null : loadLevel(v) };
}
/** Фраза сверху: куда лучше ехать в выбранный момент */
function phrase(d, live) {
  const sd = side(), when = whenWord(d, live), xs = clubs().map(c => stateAt(c.id, d));
  const open = xs.filter(x => x.open).sort((a, b) => a.v - b.v), theirs = xs.filter(x => x.theirs);
  const sub = theirs.length ? `${cap(theirs.map(x => loc(x.id)).join(' и '))} ${dayWord(d)} ${sideWord(other(sd))} день` : '';
  if (!open.length) {
    const first = xs.map(x => x.st.openAt).filter(Boolean).sort((a, b) => a - b)[0];
    return { title: `${when} все залы закрыты`, sub: first ? `Первый откроется ${sameDay(first, d) ? '' : dayWord(first) + ' '}в ${hhmm(first)}` : '' };
  }
  if (open.length === 1) return { title: `${when} открыт только зал ${loc(open[0].id)}, там ${loadWord(open[0].v)}`, sub };
  const a = open[0], z = open[open.length - 1];
  if (a.level === z.level) return { title: `${when} ${open.length === xs.length ? 'во всех клубах' : 'в открытых залах'} ${loadWord(a.v)}`, sub };
  return { title: `${when} ${loc(a.id)} ${loadWord(a.v)}, ${loc(z.id)} ${loadWord(z.v)}`, sub };
}

/* ───────── детали разметки ───────── */
const bars = lvl => `<i class="cl-bars l${lvl ?? 'x'}" aria-hidden="true"><b></b><b></b><b></b></i>`;
function markerHTML(s, sel) {
  const sd = side(), shut = !s.open;
  const em = s.theirs ? `${sideWord(other(sd))} день` : !s.st.open ? (s.st.openAt ? `с ${hhmm(s.st.openAt)}` : 'закрыт') : s.st.shared ? `${sideWord(sd)} день` : '';
  return `<span class="cl-mk-c">${shut ? `<span class="cl-mk-lock">${icon(s.theirs ? 'lock' : 'moon')}</span>` : bars(s.level)}<b>${esc(s.c.short)}</b>${em && sel ? `<em>${esc(em)}</em>` : ''}</span><i class="cl-mk-stem"></i><i class="cl-mk-pt"></i>`;
}
function travelOf(c) { return view.pos ? travel(view.pos, c.geo) : null; }
function cardHTML(c, d, live) {
  const s = stateAt(c.id, d), t = travelOf(c), when = live ? 'сейчас' : whenWord(d, false).replace(/^В /, 'в ').replace(/^Завтра/, 'завтра');
  const load = s.open ? `${when} ${loadWord(s.v)}` : s.theirs ? (live ? '' : `${dayWord(d)} ${sideWord(other(side()))} день`) : live ? '' : `${when} зал закрыт`;
  return `<button class="cl-card tap" data-act="pick" data-id="${c.id}">
    <span class="cl-card-ph">${photo(clubHero(c.id), c.short, '', false)}</span>
    <span class="cl-card-t"><b>${esc(c.short)}</b><span class="cl-card-st">${esc(typo(statusLine(c.id)))}</span>
      <span class="cl-card-ld ${s.open ? '' : 'is-off'}" data-ld="${c.id}">${s.open ? bars(s.level) : ''}${esc(typo(load))}</span>
      ${t ? `<span class="cl-card-km">${esc(`${t.dist}, ${t.text}`)}</span>` : ''}</span>
  </button>`;
}
/** Порядок карточек: сначала клубы, куда сегодня можно прийти (свой впереди), внутри группы ближние раньше */
function order() {
  const m = membership(), sd = side(), n = now();
  const rank = c => { const st = hallStatus(c.id, sd, n); return (st.shared && !st.mineToday ? 2 : 0) + (m && m.clubId === c.id ? 0 : 1); };
  const km = c => (view.pos ? travel(view.pos, c.geo).km : 0);
  return [...clubs()].sort((a, b) => rank(a) - rank(b) || km(a) - km(b));
}

/* ───────── экран ───────── */
let inst = null;
screen('clubs', ctx => {
  ctx.el.classList.add('cl');
  ctx.el.innerHTML = `
    <div class="cl-map" aria-label="Карта клубов"></div>
    <div class="cl-dim"></div>
    <header class="cl-top"><h1 class="t-title2 cl-say"></h1></header>
    <div class="cl-layer">
      <div class="cl-ctrls">
        <span class="cl-osm">© OpenStreetMap</span>
        <div class="cl-cbs">
          <button class="cl-cb cl-compass" data-act="north" aria-label="Повернуть на север">${icon('compass')}</button>
          <button class="cl-cb cl-tilt" data-act="tilt" aria-label="Объёмные здания">${icon('cube')}</button>
          <button class="cl-cb cl-geo" data-act="geo" aria-label="Где я">${icon('gps')}</button>
        </div>
      </div>
      <div class="cl-host"></div>
    </div>`;
  const mapEl = $('.cl-map', ctx.el), host = $('.cl-host', ctx.el), ctrls = $('.cl-ctrls', ctx.el), say = $('.cl-say', ctx.el), dim = $('.cl-dim', ctx.el), top = $('.cl-top', ctx.el);
  let shown = false, map = null, mk = {}, me = null, mapState = 'none', mkTap = 0, theme = null, sheet = null, sopts = null, stops = [0, 0, 0];
  let scrubAt = null, chart = null, dirty = false, lastSide = side();

  const momentLive = () => !scrubAt && view.chip === 'now';
  const moment = () => scrubAt || chipDate(view.chip);

  /* ── фраза и маркеры ── */
  function paintSay() {
    const p = phrase(moment(), momentLive());
    say.innerHTML = `${esc(typo(p.title))}${p.sub ? `<span> ${esc(typo(p.sub))}</span>` : ''}`;
  }
  function paintMarkers() {
    if (!map) return;
    const d = moment();
    for (const c of clubs()) {
      const s = stateAt(c.id, d), m = mk[c.id]; if (!m) continue;
      const e = m.getElement();
      e.innerHTML = markerHTML(s, view.sel === c.id);
      e.classList.toggle('is-sel', view.sel === c.id); e.classList.toggle('is-dim', !!view.sel && view.sel !== c.id);
      e.classList.toggle('is-shut', !s.open); e.setAttribute('aria-label', `${c.short}: ${s.open ? loadWord(s.v) : s.theirs ? `${sideWord(other(side()))} день` : 'закрыт'}`);
      m.getElement().style.zIndex = view.sel === c.id ? 3 : s.open ? 2 : 1;
    }
  }
  function paintMoment() { paintSay(); paintMarkers(); paintSheetMoment(); }

  /* ── карта ── */
  async function buildMap() {
    if (mapState !== 'none') return;
    if (!hasGL()) return fallback();
    mapState = 'loading';
    let mapStyle;
    try { mapStyle = await loadLibs(); } catch { mapState = 'none'; return fallback(); }
    if (!ctx.el.isConnected) return;
    const ml = window.maplibregl;
    theme = side() === 'women' ? 'light' : 'dark';
    try {
      map = new ml.Map({
        container: mapEl, style: mapStyle(theme, { tilesUrl: 'pmtiles://city', glyphsUrl: 'atlglyph://g', buildings3d: !weakDevice() }),
        bounds: fitBounds(), fitBoundsOptions: { padding: fitPad(), maxZoom: 13.4 },
        attributionControl: false, maxBounds: BOUNDS, minZoom: 10.6, maxZoom: 18, maxPitch: 60,
        pixelRatio: Math.min(window.devicePixelRatio || 1, 2), fadeDuration: 120, refreshExpiredTiles: false, renderWorldCopies: false,
        localIdeographFontFamily: false, dragRotate: true, touchPitch: true, pitchWithRotate: true,
      });
    } catch { map = null; mapState = 'none'; return fallback(); }
    window.__atlClubs = { maps: (window.__atlClubs?.maps || 0) + 1, map };
    mapState = 'ready';
    ctx.el.classList.add('has-map');
    for (const c of clubs()) {
      const e = make(`<button class="cl-mk" type="button" data-club="${c.id}"></button>`);
      e.addEventListener('click', ev => { ev.stopPropagation(); mkTap = performance.now(); haptic('select'); view.sel === c.id ? setDet(Math.max(1, view.det)) : select(c.id, { det: 0 }); });
      mk[c.id] = new ml.Marker({ element: e, anchor: 'bottom' }).setLngLat(ll(c.geo)).addTo(map);
    }
    placeMe();
    paintMarkers();
    map.on('click', () => { if (performance.now() - mkTap < 450) return; if (!view.sel) return; view.det > 0 ? setDet(0) : deselect(); });
    map.on('rotate', compass); map.on('pitch', compass);
    map.on('webglcontextlost', () => ctx.el.classList.add('is-lost'));
    map.on('webglcontextrestored', () => { ctx.el.classList.remove('is-lost'); map.triggerRepaint(); });
    map.on('error', e => { if (/webgl/i.test(String(e?.error?.message || ''))) fallback(); });
    map.once('load', () => {
      ctx.el.classList.add('is-ready');
      if (view.sel) focusClub(club(view.sel), view.det, 0);
      else if (view.d3) map.easeTo({ pitch: 55, duration: 0 });
    });
    compass();
  }
  function fallback() {
    if (mapState === 'fallback') return;
    mapState = 'fallback'; map = null;
    ctx.el.classList.add('no-map');
    mapEl.innerHTML = `<div class="cl-fb"><div class="cl-fb-l rise">${order().map(c => cardHTML(c, moment(), momentLive())).join('')}</div><p class="t-foot c-3 cl-fb-n">${esc(typo('Нажмите на клуб, чтобы посмотреть часы, загрузку и маршрут'))}</p></div>`;
    if (!view.sel) dropSheet(); else ensureSheet();
  }
  function placeMe() {
    if (!map) return;
    if (!view.pos) { me?.remove(); me = null; return; }
    if (!me) { me = new window.maplibregl.Marker({ element: make('<i class="cl-me" aria-label="Вы здесь"></i>'), anchor: 'center' }).setLngLat(ll(view.pos)).addTo(map); me.getElement().style.zIndex = 5; }
    else me.setLngLat(ll(view.pos));
  }
  function compass() {
    if (!map) return;
    const b = map.getBearing(), cmp = $('.cl-compass', ctrls);
    cmp.classList.toggle('is-on', Math.abs(b) > 2);
    cmp.firstElementChild.style.transform = `rotate(${(-b - 45).toFixed(1)}deg)`;
    $('.cl-tilt', ctrls).classList.toggle('is-on', map.getPitch() > 8);
  }
  const fitBounds = () => { const xs = clubs().map(c => ll(c.geo)).concat(view.pos ? [ll(view.pos)] : []); return [[Math.min(...xs.map(x => x[0])), Math.min(...xs.map(x => x[1]))], [Math.max(...xs.map(x => x[0])), Math.max(...xs.map(x => x[1]))]]; };
  function bottomPad(visible) {
    const sr = ctx.el.getBoundingClientRect(), hr = host.getBoundingClientRect();
    return Math.max(0, Math.round(sr.bottom - hr.bottom + visible + 18));
  }
  const topPad = () => Math.round(top.getBoundingClientRect().bottom - ctx.el.getBoundingClientRect().top - 6);
  const fitPad = () => ({ top: topPad() + 30, bottom: bottomPad(stops[0] || 170) + 20, left: 110, right: 110 });
  function padFor(det) {
    const st = stops[Math.min(det, stops.length - 1, 1)] || 170, roomy = host.clientHeight - st > top.offsetHeight + 110;
    return { top: roomy ? topPad() : sat() + 16, bottom: bottomPad(st), left: 24, right: 64 };
  }
  function fitAll(duration = 600) { if (map) map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }), map.fitBounds(fitBounds(), { padding: fitPad(), maxZoom: 13.4, duration, bearing: map.getBearing(), pitch: map.getPitch() }); }
  function focusClub(c, det = view.det, duration = 650) {
    if (!map) return;
    const z = Math.max(map.getZoom(), map.getPitch() > 8 ? 15.4 : 14.4);
    map.easeTo({ center: ll(c.geo), zoom: Math.min(z, 16.5), padding: padFor(det), duration, essential: true });
  }

  /* ── лист ── */
  function measureClub() {
    const sh = sheet?.sheet, H = host.clientHeight; if (!sh) return [180, 0.58, 0.95];
    const slot = $('.cl-slot', sh), when = $('.cl-when', sh);
    const small = slot ? slot.offsetTop + 56 + 28 : 210;
    const mid = when ? Math.min(Math.round(H * 0.78), when.offsetTop + when.offsetHeight + 18) : Math.round(H * 0.6);
    const full = Math.round(H - sat() - 40);
    return [small, Math.max(mid, small + 120), Math.max(full, mid + 60)];
  }
  function measureList() { const sh = sheet?.sheet, rail = sh && $('.cl-rail', sh); return [rail ? rail.offsetTop + rail.offsetHeight + 26 : 180]; }
  function sheetHTML() {
    if (!view.sel) {
      return `<div class="sheet-body cl-lbody"><div class="cl-rail" data-scroll>${order().map(c => cardHTML(c, moment(), momentLive())).join('')}</div></div>`;
    }
    return clubSheet(club(view.sel));
  }
  function setStops() {
    stops = view.sel ? measureClub() : measureList();
    sopts.detents = stops.slice();
  }
  function ensureSheet() {
    if (sheet || !shown) return;
    if (mapState === 'fallback' && !view.sel) return;
    const det = view.sel ? clamp(view.det, 0, 2) : 0;
    sopts = {
      host, modal: false, dismissible: false, className: 'cl-sheet', initial: det, detents: [170],
      render(c) { sheet = c; c.el.innerHTML = sheetHTML(); afterPaint(); setStops(); },
      onDetent(i) { if (!view.sel) return; view.det = i; saveView(); if (map && i < 2) focusClub(club(view.sel), i, 420); },
      onMove(v) { moved(v); },
      onBack() { return back(); },
    };
    const s = openSheet(sopts);
    sheet = s;
    const up = () => { if (view.sel && s.visible < stops[0] * 0.62 && s === sheet) { haptic('light'); deselect(); } };
    s.sheet.addEventListener('pointerup', up); s.sheet.addEventListener('touchend', up);
  }
  function dropSheet() {
    if (!sheet) return;
    const s = sheet; sheet = null; chart = null;
    s.close('hide'); s.wrap.remove();
  }
  function moved(v) {
    const [s0, s1, s2] = stops;
    ctrls.style.transform = `translate3d(0,${(-Math.min(v, s1 || v)).toFixed(1)}px,0)`;
    ctrls.style.opacity = view.sel && s1 ? clamp(1 - (v - s1) / 80, 0, 1).toFixed(3) : 1;
    ctrls.style.pointerEvents = view.sel && s1 && v > s1 + 40 ? 'none' : '';
    if (view.sel && s1) {
      const t = clamp((v - s0) / Math.max(1, s1 - s0), 0, 1), go_ = sheet && $('.cl-go', sheet.sheet), row = sheet && $('.cl-acts', sheet.sheet);
      if (go_) { go_.style.opacity = clamp(1 - t * 1.8, 0, 1).toFixed(3); go_.style.transform = `scale(${(1 - t * 0.06).toFixed(3)})`; go_.style.pointerEvents = t > 0.5 ? 'none' : ''; }
      if (row) { row.style.opacity = clamp((t - 0.35) / 0.65, 0, 1).toFixed(3); row.style.pointerEvents = t > 0.5 ? 'auto' : 'none'; }
      const f = s2 ? clamp((v - s1) / Math.max(1, s2 - s1), 0, 1) : 0;
      dim.style.opacity = (f * 0.45).toFixed(3); dim.classList.toggle('is-on', f > 0.15);
    } else { dim.style.opacity = 0; dim.classList.remove('is-on'); }
    top.style.opacity = clamp((host.clientHeight - v - top.offsetHeight - 110) / 70, 0, 1).toFixed(3);
  }
  function repaintSheet({ det } = {}) {
    if (!sheet) return ensureSheet();
    const was = sheet.detent;
    if (!view.sel) sheet.setDetent(0, { silent: true });
    sheet.el.innerHTML = sheetHTML();
    afterPaint();
    setStops();
    const want = det != null ? det : view.sel ? Math.min(was, stops.length - 1) : 0;
    if (sheet.detent > stops.length - 1) sheet.setDetent(0, { silent: true });
    sheet.refresh();
    sheet.setDetent(want, { silent: true });
    const b = sheet.body; if (b) b.scrollTop = 0;
    moved(sheet.visible);
  }
  function afterPaint() {
    chart = null;
    const sh = sheet?.el || sheet?.sheet; if (!sh) return;
    const area = $('[data-area]', sh);
    if (area) drawChart(area);
    const st = $('.cl-sheet .cl-chips', ctx.el); if (st) st.scrollLeft = 0;
  }

  /* ── «Когда пойду» ── */
  function drawChart(area) {
    const c = club(view.sel), d = chipDate(view.chip), curve = loadCurve(c.id, side(), d);
    const n = now(), live = sameDay(d, n) && hallStatus(c.id, side(), n).open ? n.getHours() + n.getMinutes() / 60 : null;
    area.parentElement.classList.toggle('is-empty', !curve.length);
    if (!curve.length) { area.innerHTML = ''; chart = null; return; }
    chart = { curve, day: d };
    dayArea(area, {
      curve, nowH: live, height: 112,
      onScrub(h) {
        if (h == null) { scrubAt = null; }
        else { const x = new Date(d); x.setHours(Math.floor(h), Math.round((h % 1) * 60), 0, 0); scrubAt = x; }
        paintMoment();
      },
    });
    area.insertAdjacentHTML('beforeend', '<i class="cl-pick" aria-hidden="true"></i>');
    placePick();
  }
  function placePick() {
    const p = sheet && $('.cl-pick', sheet.sheet); if (!p || !chart) return;
    const d = moment(), { curve } = chart, W = 350, H = 112, P = 6, open = curve[0].h, close = curve[curve.length - 1].h + 1;
    const h = d.getHours() + d.getMinutes() / 60, inDay = sameDay(d, chart.day) && h >= open && h <= close;
    const showIt = inDay && !(momentLive());
    p.style.opacity = showIt ? 1 : 0;
    if (!inDay) return;
    const x = P + (h - open) / (close - open) * (W - 2 * P), v = interp(curve, Math.min(h, close - 0.001)) ?? 0, y = H - 22 - v * (H - 34);
    p.style.left = `${(x / W * 100).toFixed(2)}%`; p.style.top = `${(y / H * 100).toFixed(2)}%`;
  }
  function verdict(id, d, live) {
    const s = stateAt(id, d), sd = side(), when = whenWord(d, live);
    if (s.theirs) {
      const nx = s.st.openAt;
      return `${cap(dayWord(d))} в зале ${sideWord(other(sd))} день. ${nx ? `Ваш ближайший день ${WD_ON[wdOf(nx)]}, зал откроется в ${hhmm(nx)}` : ''}`;
    }
    if (!s.open) return `${when} зал закрыт, ${openWhen(s.st, d)}`;
    let t = `${when} ${live ? '' : 'будет '}${loadWord(s.v)}`.replace('  ', ' ');
    if (s.level === 2) {
      const alt = clubs().map(c => stateAt(c.id, d)).filter(x => x.open && x.id !== id && x.level < 2).sort((a, b) => a.v - b.v)[0];
      if (alt) t += `. ${cap(loc(alt.id))} в это время ${loadWord(alt.v)}`;
    }
    return t;
  }
  function paintSheetMoment() {
    if (!sheet) return;
    const sh = sheet.sheet, d = moment(), live = momentLive();
    if (!view.sel) {
      for (const c of clubs()) {
        const n = $(`[data-ld="${c.id}"]`, sh); if (!n) continue;
        const tmp = make(cardHTML(c, d, live)); n.replaceWith($(`[data-ld="${c.id}"]`, tmp));
      }
      return;
    }
    const v = $('.cl-verdict', sh); if (v) v.textContent = typo(verdict(view.sel, d, live));
    placePick();
  }

  /* ── выбор клуба ── */
  function select(id, { det = 0, fly = true } = {}) {
    const first = !view.sel;
    view.sel = id; view.det = det; scrubAt = null; saveView();
    if (!sheet) ensureSheet(); else repaintSheet({ det });
    paintMarkers();
    if (fly && map) focusClub(club(id), det, first ? 700 : 560);
    else if (!map && mapState === 'fallback' && sheet) sheet.setDetent(det);
  }
  function deselect() {
    if (!view.sel) return;
    view.sel = null; view.det = 0; scrubAt = null; saveView();
    if (mapState === 'fallback') { dropSheet(); } else repaintSheet({ det: 0 });
    paintMarkers();
    fitAll(650);
  }
  function setDet(i) { if (sheet) { sheet.setDetent(i); } }
  function back() {
    if (cameFrom && view.sel) { const t = cameFrom; cameFrom = null; deselect(); nav.tab(t); return true; }
    if (view.sel) { const d = sheet ? sheet.detent : 0; if (d > 0) setDet(d - 1); else deselect(); return true; }
    nav.tab('today'); return true;
  }

  /* ── «Где я» ── */
  async function locate() {
    const b = $('.cl-geo', ctrls);
    if (view.pos && view.geo === 'on') { if (map) map.easeTo({ center: ll(view.pos), zoom: Math.max(map.getZoom(), 13.6), padding: padFor(view.sel ? view.det : 0), duration: 600 }); return; }
    if (env.q.get('geo') === 'demo') return gotPos(DEMO_GEO);
    let perm = null;
    try { perm = (await navigator.permissions?.query({ name: 'geolocation' }))?.state; } catch { }
    if (perm === 'denied') return denied();
    b.classList.add('is-busy');
    const r = await whereAmI();
    b.classList.remove('is-busy');
    if (r.pos) return gotPos(r.pos);
    if (r.denied) return denied();
    toast('Не получилось определить, где вы. Попробуйте ещё раз на улице', { icon: icon('gps') });
  }
  function gotPos(p) {
    view.pos = p; view.geo = 'on'; saveView(); haptic('success');
    paintGeo(); placeMe();
    if (map) map.easeTo({ center: ll(p), zoom: Math.max(map.getZoom(), 13.2), padding: padFor(view.sel ? view.det : 0), duration: 650 });
    repaintSheet();
  }
  function denied() {
    view.geo = 'denied'; view.pos = null; saveView(); paintGeo(); placeMe(); haptic('warning');
    if (sheet) repaintSheet();
    const ios = env.os !== 'android';
    openSheet({
      detents: ['auto'], className: 'cl-geo-sheet',
      render(c) {
        c.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Геопозиция выключена</h2><p class="t-call c-2" style="margin-top:6px">${esc(typo('Без неё карта и клубы работают, только без расстояний и времени в пути. Чтобы включить:'))}</p></div>
          <div class="sheet-body"><ol class="cl-steps">
            <li><b>1</b><span>${esc(typo(ios ? 'Откройте Настройки телефона, затем Конфиденциальность и Службы геолокации.' : 'Откройте Настройки телефона, затем Приложения и Atletica.'))}</span></li>
            <li><b>2</b><span>${esc(typo(ios ? 'Найдите Atletica (или Safari, если приложение открыто в браузере) и выберите «При использовании приложения».' : 'Нажмите Разрешения, затем Местоположение, и выберите «Разрешить только во время использования».'))}</span></li>
          </ol></div>
          <div class="sheet-foot"><button class="btn btn-ink" data-x>Понятно</button></div>`;
        c.el.querySelector('[data-x]').addEventListener('click', () => c.close());
      },
    });
  }
  function paintGeo() { const b = $('.cl-geo', ctrls); b.classList.toggle('is-on', view.geo === 'on'); b.classList.toggle('is-off', view.geo === 'denied'); b.innerHTML = icon(view.geo === 'on' ? 'nav-fill' : 'gps'); }

  /* ── действия ── */
  async function routeTo(c) {
    const links = routeLinks(c.geo, c.name), pref = links.find(l => l.id === store.get().routeApp);
    const all = () => actionSheet({ title: 'Маршрут до клуба', note: esc(c.address), items: [...links.map(l => ({ id: l.id, title: l.title, icon: ic(l.id === 'apple' ? 'map' : 'nav') })), { id: 'copy', title: 'Скопировать адрес', icon: ic('copy') }] });
    let id = pref ? await actionSheet({ title: 'Маршрут до клуба', note: esc(c.address), items: [{ id: pref.id, title: `Открыть ${ROUTE_IN[pref.id] || pref.title}`, icon: ic('nav') }, { id: 'other', title: 'Другой навигатор', icon: ic('map') }, { id: 'copy', title: 'Скопировать адрес', icon: ic('copy') }] }) : await all();
    if (id === 'other') id = await all();
    if (!id) return;
    if (id === 'copy') return copyAddr(c);
    const l = links.find(x => x.id === id); if (!l) return;
    backend.setRouteApp(id);
    openExternal(l.url);
  }
  async function copyAddr(c) {
    const ok = await copyText(c.addressFull || c.address);
    haptic(ok ? 'success' : 'error');
    toast(ok ? 'Адрес скопирован' : esc(c.addressFull || c.address), { icon: ok ? icon('check') : icon('pin') });
  }
  async function shareClub(c) {
    const r = await share({ title: c.name, text: `${c.name}, ${c.addressFull || c.address}`, url: `https://yandex.ru/maps/?pt=${c.geo[1]},${c.geo[0]}&z=17` });
    if (r === 'copied') toast('Адрес скопирован', { icon: icon('check') });
  }

  ctx.acts({
    pick: b => { haptic('select'); select(b.dataset.id, { det: mapState === 'fallback' ? 1 : 0 }); },
    unpick: () => { haptic('light'); deselect(); },
    route: () => { haptic('medium'); routeTo(club(view.sel)); },
    call: () => { haptic('light'); openExternal('tel:' + club(view.sel).phoneE164); },
    wa: () => { haptic('light'); openExternal(club(view.sel).whatsapp); },
    share: () => shareClub(club(view.sel)),
    copy: () => copyAddr(club(view.sel)),
    chip: b => {
      if (view.chip === b.dataset.k) return;
      haptic('select'); view.chip = b.dataset.k; scrubAt = null; saveView();
      $$('.cl-chips .chip', ctx.el).forEach(x => x.classList.toggle('is-on', x.dataset.k === view.chip));
      const area = sheet && $('[data-area]', sheet.sheet); if (area) { area.innerHTML = ''; drawChart(area); }
      paintMoment();
    },
    photo: b => openViewer(clubPhotos(view.sel), +b.dataset.i),
    trainer: b => go('trainer:' + b.dataset.id),
    book: () => go('book'),
    buy: () => go('buy:' + view.sel),
    single: () => go('single:' + view.sel),
    renew: () => go('renew'),
    more: b => { b.closest('.cl-inc').classList.add('is-all'); b.remove(); },
    geo: () => { haptic('light'); locate(); },
    north: () => { haptic('light'); map?.easeTo({ bearing: 0, duration: 450 }); },
    tilt: () => {
      if (!map) return; haptic('select');
      const on = map.getPitch() < 8; view.d3 = on; saveView();
      map.easeTo({ pitch: on ? 55 : 0, zoom: on ? Math.max(map.getZoom(), 15.2) : map.getZoom(), duration: 700, padding: padFor(view.sel ? view.det : 0), ...(view.sel ? { center: ll(club(view.sel).geo) } : {}) });
    },
  });
  dim.addEventListener('click', () => { if (sheet && view.sel) setDet(1); });

  // смена стороны, абонемента, выбранного навигатора — перерисовать
  const sig = () => { const m = membership(); return `${side()}|${m ? `${m.clubId}|${m.state}|${m.left}` : '-'}`; };
  let lastSig = sig();
  const off = store.sub(() => {
    if (sig() === lastSig) return;
    if (!shown) { dirty = true; return; }
    lastSig = sig();
    if (side() !== lastSide) { lastSide = side(); restyle(); }
    if (!$('.is-scrub', ctx.el)) { paintMoment(); repaintSheet(); }
  });
  function restyle() {
    if (!map || !libs) return;
    const t = side() === 'women' ? 'light' : 'dark'; if (t === theme) return;
    theme = t;
    libs.then(mapStyle => map && map.setStyle(mapStyle(t, { tilesUrl: 'pmtiles://city', glyphsUrl: 'atlglyph://g', buildings3d: !weakDevice() })));
  }
  const tick = setInterval(() => { if (shown && document.visibilityState === 'visible' && !$('.is-scrub', ctx.el)) { paintSay(); paintMarkers(); } }, 60000);

  const api = { select: (id, o) => select(id, o) };
  inst = api;
  paintSay(); paintGeo();

  return {
    show() {
      shown = true;
      if (dirty) { dirty = false; lastSig = sig(); if (side() !== lastSide) { lastSide = side(); restyle(); } paintMoment(); }
      ensureSheet();
      if (mapState === 'none') buildMap();
      else if (map) { map.resize(); paintMarkers(); }
    },
    hide() { shown = false; cameFrom = null; if (map) map.stop(); dropSheet(); },
    again() { if (view.sel) deselect(); else fitAll(); },
    back,
    destroy() {
      off(); clearInterval(tick); dropSheet();
      try { map?.remove(); } catch { }
      map = null; mk = {}; me = null; if (inst === api) inst = null;
    },
  };

  /* ── содержимое листа клуба ── */
  function clubSheet(c) {
    const sd = side(), n = now(), st = hallStatus(c.id, sd, n), s = stateAt(c.id, n), t = travelOf(c), m = membership();
    const mine = m && m.clubId === c.id, pf = priceFrom(c.id);
    const dayTag = st.shared ? (st.mineToday ? `Сегодня ${sideWord(sd)} день` : `Сегодня ${sideWord(other(sd))} день`) : `${hallOf(c.id, sd).name}, ${hallOf(c.id, sd).floor} этаж`;
    const tags = [
      `<span class="cl-tag ${st.shared && !st.mineToday ? 'is-off' : 'is-mine'}">${st.shared && !st.mineToday ? icon('lock') : ''}${esc(dayTag)}</span>`,
      t ? `<span class="cl-tag">${esc(`${t.dist}, ${t.text}`)}</span>` : '',
      !m && pf ? `<button class="cl-tag is-buy" data-act="buy">${esc(`Абонемент от ${rub(pf.perMonth)} в месяц`)}${icon('right')}</button>` : '',
    ].join('');
    const ps = clubPhotos(c.id);
    const chips = [['now', 'Сейчас'], ['eve', 'Сегодня вечером'], ['mor', 'Завтра утром']];
    return `<div class="sheet-head cl-head">
        <button class="sheet-x" data-act="unpick" aria-label="Закрыть">${icon('x')}</button>
        <h2 class="t-title2">${esc(c.short)}</h2>
        <p class="t-call c-2 cl-st">${esc(typo(`${statusLine(c.id)}${mine ? ', ваш клуб' : ''}`))}</p>
      </div>
      <div class="sheet-body cl-body">
        ${ps.length ? `<div class="cl-photos is-top" data-scroll>${ps.map((p, i) => `<button class="cl-ph tap" data-act="photo" data-i="${i}" aria-label="${esc(p.alt || 'Фото клуба')}">${photo(p.src, p.alt || '')}</button>`).join('')}</div>` : ''}
        <div class="cl-tags">${tags}</div>
        <div class="cl-slot">
          <button class="btn btn-y cl-go" data-act="route">${icon('nav')}Маршрут</button>
          <div class="acts cl-acts">
            <button class="act" data-act="route"><i>${icon('nav')}</i><span>Маршрут</span></button>
            <button class="act" data-act="call"><i>${icon('phone')}</i><span>Позвонить</span></button>
            <button class="act" data-act="wa"><i>${icon('whatsapp')}</i><span>WhatsApp</span></button>
            <button class="act" data-act="share"><i>${icon('share')}</i><span>Поделиться</span></button>
          </div>
        </div>
        <section class="cl-when">
          <h3 class="t-head">Когда пойду</h3>
          <div class="chips cl-chips" data-scroll>${chips.map(([k, l]) => `<button class="chip ${view.chip === k ? 'is-on' : ''}" data-act="chip" data-k="${k}">${l}</button>`).join('')}</div>
          <p class="t-call cl-verdict">${esc(typo(verdict(c.id, moment(), momentLive())))}</p>
          <div class="cl-chart" data-nodrag><div data-area></div></div>
        </section>
        ${weekHTML(c)}
        ${sd === 'women' ? classesHTML(c) : ''}
        ${includedHTML(c)}
        ${wayHTML(c)}
        ${trainersHTML(c)}
        ${buyHTML(c, m)}
        <p class="t-cap c-3 cl-attr">Карта: © участники OpenStreetMap, Protomaps</p>
      </div>`;
  }
  function weekHTML(c) {
    const sd = side(), wk = weekPlan(c.id, sd, now()), t = today();
    const gd = h => (h.genderDays?.weekdays || []).map(w => WD[w - 1]).join(', ');
    const note = c.sharedHall
      ? `Зал общий: мужские дни ${gd(c.halls.find(h => h.kind === 'men'))}, женские ${gd(c.halls.find(h => h.kind === 'women'))}.`
      : `Залы раздельные: ${c.halls.map(h => `${h.name.toLowerCase()} на ${h.floor} этаже`).join(', ')}.${c.halls.every(h => Object.keys(h.hours || {}).length === 7) ? ' Оба работают каждый день.' : ''}`;
    return `<section class="cl-sec"><h3 class="t-head">Неделя зала</h3>
      <div class="cl-week">${wk.map(d => `<div class="cl-day ${d.mine ? '' : 'is-off'} ${d.date === t ? 'is-today' : ''}">
        <span class="cl-day-w">${WD[d.wd - 1]}</span><b>${toDate(d.date).getDate()}</b>
        ${d.mine ? `<span class="cl-day-h">${esc(d.hours.open)}<br>${esc(d.hours.close === '00:00' ? '24:00' : d.hours.close)}</span>` : `<span class="cl-day-h">${icon('lock')}</span>`}
      </div>`).join('')}</div>
      <p class="t-foot c-2 cl-note">${esc(typo(note))}</p></section>`;
  }
  function photosHTML(c) {
    const ps = clubPhotos(c.id); if (!ps.length) return '';
    return `<section class="cl-sec"><h3 class="t-head">Как внутри</h3>
      <div class="cl-photos" data-scroll>${ps.map((p, i) => `<button class="cl-ph tap" data-act="photo" data-i="${i}" aria-label="${esc(p.alt || 'Фото клуба')}">${photo(p.src, p.alt || '')}</button>`).join('')}</div></section>`;
  }
  function classesHTML(c) {
    const xs = classesOn(today(), { clubId: c.id }).filter(x => !x.past);
    if (!xs.length) return `<section class="cl-sec"><h3 class="t-head">Занятия сегодня</h3><button class="cl-more tap" data-act="book">${esc(typo('Сегодня групповых больше нет. Посмотреть расписание на неделю'))}${icon('right', 'row-ch')}</button></section>`;
    return `<section class="cl-sec"><div class="sec-h"><h3 class="t-head">Занятия сегодня</h3><button class="more" data-act="book">Расписание</button></div>
      <div class="group">${xs.slice(0, 4).map(x => `<button class="row cl-cls" data-act="book"><span class="cl-cls-t">${esc(x.time)}</span><span class="row-main"><span class="row-t">${esc(x.title)}</span><span class="row-s">${esc(`${x.trainer}, ${x.left ? `свободно ${x.left} ${plural(x.left, 'место', 'места', 'мест')}` : 'мест нет, есть лист ожидания'}`)}</span></span>${icon('right', 'row-ch')}</button>`).join('')}</div></section>`;
  }
  function includedHTML(c) {
    const inc = includedNames(c.id), paid = paidExtras(c.id);
    const lim = 6;
    return `<section class="cl-sec"><h3 class="t-head">Входит в абонемент</h3>
      <ul class="cl-inc ${inc.length <= lim + 1 ? 'is-all' : ''}">${inc.map(x => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('')}</ul>
      ${inc.length > lim + 1 ? `<button class="cl-all" data-act="more">Показать всё, ещё ${inc.length - lim}</button>` : ''}
      ${paid.length ? `<h3 class="t-head cl-sub">За отдельную плату</h3><div class="group">${paid.map(p => `<div class="row"><span class="row-main"><span class="row-t">${esc(p.name.split(/: | — /)[0])}</span><span class="row-s">${esc(cap(p.priceNote || ''))}</span></span></div>`).join('')}</div>` : ''}
    </section>`;
  }
  function wayHTML(c) {
    const lines = (c.howToGet || []).slice(1), say = lines.find(l => /^В городе говорят/i.test(l)), rest = lines.filter(l => l !== say);
    return `<section class="cl-sec"><h3 class="t-head">Как добраться</h3>
      <div class="group">
        <button class="row has-ic" data-act="copy"><span class="row-ic">${icon('pin')}</span><span class="row-main"><span class="row-t cl-wrap">${esc(c.address)}</span><span class="row-s">${esc(say ? say : 'Махачкала')}</span></span><span class="row-ic cl-copy">${icon('copy')}</span></button>
        ${c.parking ? `<div class="row has-ic"><span class="row-ic">${icon('parking')}</span><span class="row-main"><span class="row-t">Парковка</span><span class="row-s">${esc(cap(c.parking))}</span></span></div>` : ''}
      </div>
      ${rest.map(l => `<p class="t-call cl-p">${esc(typo(l))}</p>`).join('')}</section>`;
  }
  function trainersHTML(c) {
    const ts = trainersFor(c.id).filter(t => t.photo); if (!ts.length) return '';
    return `<section class="cl-sec"><h3 class="t-head">Тренеры клуба</h3>
      <div class="faces" data-scroll>${ts.map(t => `<button class="face tap" data-act="trainer" data-id="${t.id}"><span class="face-ph">${photo(t.photo, t.name)}</span><b>${esc(t.name)}</b><span>${esc((t.experience || '').replace(/^Стаж\s*/i, 'стаж '))}</span></button>`).join('')}</div></section>`;
  }
  function buyHTML(c, m) {
    const pf = priceFrom(c.id), sg = singleFor(c.id), mine = m && m.clubId === c.id;
    const price = pf ? `<div class="cl-price"><span class="t-foot c-2">Абонемент</span><b class="t-num-s">от ${rub(pf.perMonth)}<small> в месяц</small></b><span class="t-foot c-2">${esc(pf.tariff.months === 12 ? `при покупке на год, ${rub(pf.tariff.price)}` : `на ${monthsWord(pf.tariff.months)}, ${rub(pf.tariff.price)}`)}</span></div>` : '';
    let btns = '';
    if (!m) btns = `<button class="btn btn-y" data-act="buy">Выбрать абонемент</button>${sg ? `<button class="btn btn-quiet" data-act="single">Разовое посещение, ${rub(sg.price)}</button>` : ''}`;
    else if (mine && m.left < 30) btns = `<button class="btn btn-y" data-act="renew">Продлить</button>`;
    else if (mine) btns = `<p class="t-foot c-2 cl-own">${esc(typo(`Это ваш клуб. Абонемент действует ещё ${m.left} ${plural(m.left, 'день', 'дня', 'дней')}.`))}</p>`;
    else btns = sg ? `<button class="btn btn-line" data-act="single">Разовое посещение, ${rub(sg.price)}</button>` : '';
    return `<section class="cl-sec cl-buy">${price}${btns}</section>`;
  }
});

/* ───────── фото на весь экран: листаются пальцем, закрываются броском вниз ───────── */
function openViewer(list, start = 0) {
  if (!list.length) return;
  const root = document.getElementById('overlays');
  const v = make(`<div class="cl-view" role="dialog" aria-label="Фото клуба">
    <div class="cl-view-bg"></div>
    <div class="cl-view-track">${list.map(p => `<figure>${photo(p.src, p.alt || '', '', false)}</figure>`).join('')}</div>
    <div class="cl-view-top"><span class="cl-view-n"></span><button class="cl-view-x" aria-label="Закрыть">${icon('x')}</button></div>
    <p class="cl-view-cap"></p>
  </div>`);
  root.appendChild(v);
  const track = $('.cl-view-track', v), bg = $('.cl-view-bg', v), num = $('.cl-view-n', v), capn = $('.cl-view-cap', v);
  const idx = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  const label = () => { const i = clamp(idx(), 0, list.length - 1); num.textContent = `${i + 1} из ${list.length}`; capn.textContent = list[i].alt || ''; };
  track.addEventListener('scroll', label, { passive: true });
  requestAnimationFrame(() => { track.scrollLeft = start * track.clientWidth; label(); v.classList.add('is-on'); });
  let closing = false;
  const y = motion(0, val => { track.style.transform = `translate3d(0,${val.toFixed(1)}px,0) scale(${(1 - Math.min(0.12, Math.abs(val) / 2400)).toFixed(4)})`; bg.style.opacity = clamp(1 - Math.abs(val) / 420, 0, 1).toFixed(3); });
  const unlayer = overlays.push({ close: () => close() });
  function close(vel = 0) {
    if (closing) return; closing = true; unlayer();
    v.classList.remove('is-on');
    y.to(vel > 0 || y.value > 0 ? window.innerHeight : y.value < 0 ? -window.innerHeight : 60, 'smooth', { velocity: vel }).then(() => v.remove());
    setTimeout(() => v.remove(), 700);
  }
  $('.cl-view-x', v).addEventListener('click', () => { haptic('light'); close(); });
  pan(v, {
    axis: 'y', lock: (dx, dy) => Math.abs(dy) > Math.abs(dx) * 1.2,
    move(i) { y.set(i.dy); },
    end(i) { const to = project(y.value, i.vy); if (Math.abs(to) > 160 || Math.abs(i.vy) > 900) { haptic('light'); close(i.vy); } else y.to(0, 'follow', { velocity: i.vy }); },
  });
  haptic('light');
}

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch { }
  try { const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch { return false; }
}

/* ───────── переход по имени: go('club:mirkato') с главного, из покупки, из помощника ───────── */
let cameFrom = null;   // клуб открыли с другой вкладки: «назад» возвращает туда одним шагом
route('club', id => {
  const target = clubs().some(c => c.id === id) ? id : myClub().id;
  nav.popToRoot({ instant: true });
  const from = nav.current();
  if (from !== 'clubs') nav.tab('clubs');
  cameFrom = from && from !== 'clubs' ? from : null;
  requestAnimationFrame(() => inst?.select(target, { det: 1 }));
});
