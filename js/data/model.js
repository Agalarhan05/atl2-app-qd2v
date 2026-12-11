// Модель: чтение. Всё, что экраны знают о клубе и человеке, они спрашивают здесь; сами в данные и хранилище не ходят.
// Данные клуба — data/club.js (настоящие: залы, часы, дни, тренеры, расписание, прайс). Человек — вымышленный.
// Изменения делает только backend (backend.mock.js): экран зовёт его, он меняет хранилище, экран перерисовывается по подписке.
import * as D from '../../data/club.js';
import { createStore } from './store.js';
import { toDate, iso, addDays, daysBetween, fmt, setClock } from '../core/dom.js';

export const DATA = D;
export const DEMO_USER = { name: 'Тимур', phone: '+7 928 555-01-42', side: 'men' };
export const DEMO_USER_W = { name: 'Амина', phone: '+7 928 555-01-87', side: 'women' };
const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

export const DEFAULTS = {
  v: 2,
  user: null,            // {name, phone, side:'men'|'women'} после входа
  clubId: 'beybulatova', // «мой клуб»
  membership: null,      // см. backend.buy()
  single: null,          // разовое посещение на сегодня {clubId, date, code}
  visits: [],            // [{t: ISO входа, clubId, min}]
  bookings: [],          // [{id, kind:'class'|'pt', date, time, title, trainer, trainerId?, clubId, hallId?, classId?, wait?:n, durationMin?}]
  guests: [],            // [{id, name, date, clubId, code, status:'sent'|'used'|'cancelled'}]
  payments: [],          // [{id, t, kind, title, sub, amount, method, receipt}]
  payMethod: 'sbp',      // 'sbp' | id карты
  cards: [],             // [{id, brand, last4}]
  notes: [],             // уведомления [{id, t, kind, title, text, go?, read}]
  ledger: [],            // что получил клуб через приложение [{t, kind, title, amount}] — для показа владельцу
  goal: 3,               // тренировок в неделю, человек ставит сам
  routeApp: null,        // чем человек строит маршрут
  chat: [],              // разговор с онлайн-помощником [{who:'me'|'a', text, chips?, t}]
  settings: { push: true, haptics: true, remind: true, crowd: true, news: true, autoPass: true },
  secret: Math.random().toString(36).slice(2, 10),
  flags: {},             // мелочи интерфейса: что уже показывали
};
const NS = Q.get('ns') || '';
export const store = createStore('atletica2.app' + (/^[a-z0-9]{1,8}$/.test(NS) ? '.' + NS : ''), DEFAULTS);
const S = () => store.get();

/* ───────── время. ?now=2026-12-11T18:40 фиксирует «сейчас» для снимков и показа ───────── */
const NOW_FIX = Q.get('now') ? new Date(Q.get('now')) : null;
const T0 = Date.now();
export const now = () => (NOW_FIX && !isNaN(NOW_FIX) ? new Date(NOW_FIX.getTime() + (Date.now() - T0)) : new Date());
setClock(now);
export const today = () => iso(now());
/** день недели 1..7 (1 — понедельник) */
export const wdOf = d => ((toDate(d).getDay() + 6) % 7) + 1;
const at = (d, hhmm) => { const x = new Date(toDate(d)); const [h, m] = hhmm.split(':').map(Number); x.setHours(h, m, 0, 0); return x; };
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); };
export const rnd = s => (hash(s) % 10000) / 10000;
export const addMonths = (d, n) => { const x = new Date(toDate(d)); const day = x.getDate(); x.setMonth(x.getMonth() + n); if (x.getDate() < day) x.setDate(0); return x; };
export const hhmm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
/** «00:00» как конец дня читается «до полуночи» */
export const untilWord = d => (d.getHours() === 0 && d.getMinutes() === 0 ? 'до полуночи' : `до ${hhmm(d)}`);

/* ───────── человек и клубы ───────── */
export const me = () => S().user;
export const side = () => S().user?.side || (Q.get('side') === 'women' ? 'women' : 'men');
export const clubs = () => D.CLUBS;
export const club = id => D.CLUBS.find(c => c.id === id) || D.CLUBS[0];
export const myClub = () => club(S().membership?.clubId || S().clubId);
export const halls = () => D.CLUBS.flatMap(c => c.halls);
export const hallById = id => halls().find(h => h.id === id);
/** зал клуба для стороны (мужской/женский) */
export const hallOf = (clubId, sd = side()) => { const c = club(clubId); return c.halls.find(h => h.kind === sd) || c.halls[0]; };
/** чей день в зале: 'men' | 'women' | 'both' (на Бейбулатова залы раздельные — 'both') */
export const dayOwner = (clubId, d = now()) => { const c = club(clubId); if (!c.sharedHall) return 'both'; const wd = wdOf(d); const h = c.halls.find(x => x.genderDays?.weekdays?.includes(wd)); return h ? h.kind : 'both'; };
export const sideWord = (sd, form = 'adj') => ({ adj: { men: 'мужской', women: 'женский' }, day: { men: 'Мужской день', women: 'Женский день' }, days: { men: 'Мужские дни', women: 'Женские дни' }, hall: { men: 'Мужской зал', women: 'Женский зал' } }[form][sd]);
/** подпись зала: «Мужской зал» для отдельного зала, «Мужские дни» для общего */
export const hallLabel = (clubId, sd = side()) => sideWord(sd, club(clubId).sharedHall ? 'days' : 'hall');
/** Что входит в абонемент: короткие имена, один перечень для всех экранов */
export const includedNames = (clubId, sd = side()) => (D.INCLUDED.byClub[clubId]?.inMembership || [])
  .filter(x => (x.side === 'both' || x.side === sd) && !(sd === 'men' && /только для женщин/i.test(x.name)))
  .map(x => x.name.split(/: | — | \(/)[0]);
export const paidExtras = (clubId, sd = side()) => (D.INCLUDED.byClub[clubId]?.paidExtra || []).filter(x => x.side === 'both' || x.side === sd);
/** фото клуба только своей стороны (мужские и женские кадры не смешиваются) */
export const clubPhotos = (clubId, sd = side()) => club(clubId).photos.filter(p => p.side === sd || p.side === 'neutral');
export const clubHero = (clubId, sd = side()) => club(clubId).hero?.[sd] || clubPhotos(clubId, sd)[0]?.src;

/** Состояние зала на момент d: открыт ли, до скольки, когда откроется, чей день. */
export function hallStatus(clubId, sd = side(), d = now()) {
  const c = club(clubId), hall = hallOf(clubId, sd);
  const win = day => { const hrs = hall.hours[wdOf(day)]; if (!hrs) return null; const o = at(day, hrs.open); let cl = at(day, hrs.close); if (cl <= o) cl = addDays(cl, 1); return { o, cl, hrs }; };
  const w = win(d), yw = win(addDays(d, -1));
  let open = false, closeAt = null, openAt = null;
  if (yw && d < yw.cl && d >= yw.o) { open = true; closeAt = yw.cl; }
  else if (w && d >= w.o && d < w.cl) { open = true; closeAt = w.cl; }
  if (!open) { for (let i = 0; i < 8; i++) { const day = addDays(d, i), x = win(day); if (x && x.o > d) { openAt = x.o; break; } } }
  return { club: c, hall, open, closeAt, openAt, hours: w?.hrs || null, mineToday: !!w, owner: dayOwner(clubId, d), shared: c.sharedHall };
}
/** Одна строка о зале: «Открыт до полуночи», «Откроется в 07:00», «Сегодня женский день, ваш — завтра» */
export function statusLine(clubId, sd = side(), d = now()) {
  const s = hallStatus(clubId, sd, d);
  if (s.open) return `Открыт ${untilWord(s.closeAt)}`;
  if (!s.openAt) return 'Закрыт';
  const days = daysBetween(iso(d), iso(s.openAt));
  const when = days === 0 ? `в ${hhmm(s.openAt)}` : days === 1 ? `завтра в ${hhmm(s.openAt)}` : `${['', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'][wdOf(s.openAt)]} в ${hhmm(s.openAt)}`;
  if (s.shared && !s.mineToday) return `Сегодня ${sideWord(sd === 'men' ? 'women' : 'men')} день, откроется ${when}`;
  return `Откроется ${when}`;
}
/** Неделя вперёд: [{date, wd, owner, mine, hours}] */
export function weekPlan(clubId, sd = side(), from = now(), n = 7) {
  const hall = hallOf(clubId, sd);
  return Array.from({ length: n }, (_, i) => { const date = addDays(from, i), wd = wdOf(date); return { date: iso(date), wd, owner: dayOwner(clubId, date), mine: !!hall.hours[wd], hours: hall.hours[wd] || null }; });
}

/* ───────── загруженность по часам (обычная; в прототипе модель, на сервере — отметки входа за 4–6 недель) ───────── */
const WDAY = { 7: .22, 8: .34, 9: .4, 10: .36, 11: .3, 12: .33, 13: .3, 14: .24, 15: .29, 16: .43, 17: .64, 18: .86, 19: 1, 20: .93, 21: .72, 22: .46, 23: .24 };
const WEND = { 8: .2, 9: .34, 10: .5, 11: .66, 12: .72, 13: .62, 14: .5, 15: .44, 16: .5, 17: .56, 18: .6, 19: .5, 20: .4, 21: .3, 22: .2 };
const CLUB_K = { beybulatova: 1, etazhi: .86, mirkato: .72 };
/** [{h, v:0..1}] по часам работы зала в этот день; пусто, если зал в этот день не работает для этой стороны */
export function loadCurve(clubId, sd = side(), d = now()) {
  const hall = hallOf(clubId, sd), wd = wdOf(d), hrs = hall.hours[wd];
  if (!hrs) return [];
  const o = +hrs.open.slice(0, 2), c = hrs.close === '00:00' ? 24 : +hrs.close.slice(0, 2);
  const base = wd >= 6 ? WEND : WDAY, k = CLUB_K[clubId] || .8, out = [];
  for (let h = o; h < c; h++) { const j = (rnd(`${clubId}${sd}${wd}${h}`) - .5) * .12; out.push({ h, v: Math.max(.06, Math.min(1, (base[h] ?? .2) * k + j)) }); }
  return out;
}
export const loadLevel = v => (v < .38 ? 0 : v < .7 ? 1 : 2);
export const loadWord = v => ['свободно', 'умеренно', 'людно'][loadLevel(v)];
/** Загруженность в момент d (между часами — плавно): число 0..1 или null, если зал закрыт */
export function loadAt(clubId, sd = side(), d = now()) {
  if (!hallStatus(clubId, sd, d).open) return null;
  const curve = loadCurve(clubId, sd, d), h = d.getHours(), a = curve.find(p => p.h === h), b = curve.find(p => p.h === h + 1);
  if (!a) return null;
  const f = d.getMinutes() / 60; return b ? a.v + (b.v - a.v) * f : a.v;
}
/** Сегодня: {now, level, curve, best:{from,to,v}|null} — best: самые свободные два часа до закрытия, не раньше чем через час */
export function loadToday(clubId, sd = side(), d = now()) {
  const curve = loadCurve(clubId, sd, d), h = d.getHours(), v = loadAt(clubId, sd, d);
  let best = null; const rest = curve.filter(p => p.h >= h);
  for (let i = 0; i + 1 < rest.length; i++) { const x = (rest[i].v + rest[i + 1].v) / 2; if (!best || x < best.v - .02) best = { from: rest[i].h, to: rest[i].h + 2, v: x }; }
  return { now: v, level: v == null ? null : loadLevel(v), curve, best };
}

/* ───────── расстояния ───────── */
export const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLat = r(b[0] - a[0]), dLon = r(b[1] - a[1]); const s = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)); };
/** Оценка пути без сервера маршрутов: по прямой ×1,35; пешком 5 км/ч, на машине 24 км/ч по городу. Всегда «≈». */
export function travel(from, to) {
  if (!from) return null; const d = km(from, to) * 1.35, foot = d < 1.3;
  const min = Math.max(2, Math.round(d / (foot ? 5 : 24) * 60 + (foot ? 0 : 3)));
  return { km: d, min, foot, text: `около ${min} мин ${foot ? 'пешком' : 'на машине'}`, dist: d < 1 ? `${Math.round(d * 100) * 10} м` : `${d.toFixed(1).replace('.', ',')} км` };
}
/** Точка «вы здесь» для показа на ноутбуке (?geo=demo): жилой квартал между клубами */
export const DEMO_GEO = [42.9722, 47.5106];

/* ───────── тарифы (только базовый прайс клуба) ───────── */
export const tariffsFor = (clubId, sd = side()) => D.TARIFFS.filter(t => t.hallId === hallOf(clubId, sd).id && t.kind === 'membership').sort((a, b) => b.months - a.months || b.price - a.price);
export const singlesFor = (clubId, sd = side()) => D.TARIFFS.filter(t => t.hallId === hallOf(clubId, sd).id && t.kind === 'single');
/** Разовое на дату: если у клуба цена зависит от дня недели, берём подходящую */
export const singleFor = (clubId, sd = side(), d = now()) => { const xs = singlesFor(clubId, sd), we = wdOf(d) >= 6; return xs.find(t => /выходн/i.test(t.priceNote || '') === we && t.priceNote) || xs.find(t => !t.priceNote) || xs[0] || null; };
export const tariff = id => D.TARIFFS.find(t => t.id === id);
export const isDayTariff = t => /дневн|16:00/i.test(`${t.title} ${t.priceNote || ''}`);
export const perMonth = t => Math.round(t.price / t.months);
export const perDay = t => Math.round(t.price / (t.months * 30.4));
export const priceFrom = (clubId, sd = side()) => { const ts = tariffsFor(clubId, sd).filter(t => !isDayTariff(t)); const y = ts.find(t => t.months === 12) || ts[0]; return y ? { perMonth: perMonth(y), tariff: y } : null; };
export const monthsWord = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'месяц' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'месяца' : 'месяцев'}`;

/* ───────── абонемент ───────── */
/** Абонемент с вычисленным состоянием или null.
 *  state: 'active' | 'soon' (≤ 14 дней) | 'frozen' | 'planned' (ещё не начался) | 'expired' */
export function membership() {
  const m = S().membership; if (!m) return null;
  const t = today(), total = daysBetween(m.start, m.end), left = Math.max(0, daysBetween(t, m.end));
  const fr = m.frozen && t < m.frozen.to ? m.frozen : null, frozenNow = !!fr && t >= fr.from;   // пауза, которая уже прошла, не считается
  const state = left <= 0 ? 'expired' : frozenNow ? 'frozen' : t < m.start ? 'planned' : left <= 14 ? 'soon' : 'active';
  return { ...m, frozen: fr, frozenLast: fr ? iso(addDays(fr.to, -1)) : null, total, left, used: total - left, pct: total ? Math.min(1, Math.max(0, (total - left) / total)) : 0, state, frozenNow, freezePlanned: !!fr && t < fr.from, frozenLeft: frozenNow ? daysBetween(t, fr.to) : 0, club: club(m.clubId), hall: hallById(m.hallId) };
}
/** Можно ли пройти сейчас: {ok, why, kind:'membership'|'single'|null} */
export function access(d = now()) {
  const m = membership(), s = S().single;
  if (s && s.date === iso(d)) return { ok: true, kind: 'single', clubId: s.clubId };
  if (!m) return { ok: false, why: 'none' };
  if (m.state === 'expired') return { ok: false, why: 'expired' };
  if (m.state === 'frozen') return { ok: false, why: 'frozen' };
  if (m.state === 'planned') return { ok: false, why: 'planned' };
  return { ok: true, kind: 'membership', clubId: m.clubId };
}

/* ───────── посещения, ритм, своя статистика ───────── */
export const visits = () => S().visits;
export const mondayOf = d => { const x = new Date(toDate(iso(d))); x.setDate(x.getDate() - (wdOf(x) - 1)); return x; };
/** Ритм: неделя по дням, цель, недель подряд, рекорд, 26 недель истории */
export function rhythm() {
  const goal = S().goal || 3, vs = S().visits, days = new Set(vs.map(v => iso(v.t))), mon = mondayOf(now()), t = today();
  const week = Array.from({ length: 7 }, (_, i) => { const d = iso(addDays(mon, i)); return { date: d, wd: i + 1, on: days.has(d), today: d === t, future: d > t }; });
  const count = week.filter(x => x.on).length;
  const perWeek = k => { const m = addDays(mon, -7 * k); let n = 0; for (let i = 0; i < 7; i++) if (days.has(iso(addDays(m, i)))) n++; return n; };
  let streak = count >= 1 ? 1 : 0; for (let k = 1; k < 260; k++) { if (perWeek(k) >= 1) streak++; else break; }
  const weeks = Array.from({ length: 26 }, (_, k) => { const m = addDays(mon, -7 * (25 - k)); return { from: iso(m), n: perWeek(25 - k), current: k === 25 }; });
  let best = 0, run = 0; for (let k = 259; k >= 0; k--) { if (perWeek(k) >= 1) { run++; best = Math.max(best, run); } else run = 0; }
  const usual = Math.round(weeks.slice(-9, -1).reduce((a, w) => a + w.n, 0) / 8 * 10) / 10;
  return { week, count, goal, streak, best: Math.max(best, streak), total: days.size, weeks, usual, last: vs[0] || null };
}
/** Свои часы: матрица день недели × час (7 × 24), самое частое время, «обычная» длительность */
export function habits() {
  const vs = S().visits, grid = Array.from({ length: 7 }, () => new Array(24).fill(0)); let top = null;
  for (const v of vs) { const d = new Date(v.t), w = wdOf(d) - 1, h = d.getHours(); grid[w][h]++; if (!top || grid[w][h] > top.n) top = { wd: w + 1, h, n: grid[w][h] }; }
  const mins = vs.map(v => v.min).filter(Boolean).sort((a, b) => a - b), median = mins.length ? mins[Math.floor(mins.length / 2)] : 0;
  const byWd = grid.map(r => r.reduce((a, b) => a + b, 0)), byHour = Array.from({ length: 24 }, (_, h) => grid.reduce((a, r) => a + r[h], 0));
  const longest = vs.reduce((a, v) => (!a || v.min > a.min ? v : a), null);
  const evening = byHour.slice(17).reduce((a, b) => a + b, 0), morning = byHour.slice(0, 12).reduce((a, b) => a + b, 0), n = vs.length || 1;
  const persona = evening / n > .55 ? 'Вечерний человек' : morning / n > .5 ? 'Утренний человек' : 'Ходите в разное время';
  return { grid, top, median, byWd, byHour, longest, persona, hours: Math.round(vs.reduce((a, v) => a + (v.min || 0), 0) / 60) };
}
/** Месяц против прошлого: накопительно по дням [{d, cur, prev}] и итоги */
export function monthVs(d = now()) {
  const vs = S().visits, y = d.getFullYear(), m = d.getMonth(), dim = new Date(y, m + 1, 0).getDate(), pm = new Date(y, m - 1, 1), pdim = new Date(y, m, 0).getDate();
  const cnt = (yy, mm) => { const a = new Array(32).fill(0); for (const v of vs) { const x = new Date(v.t); if (x.getFullYear() === yy && x.getMonth() === mm) a[x.getDate()]++; } return a; };
  const c = cnt(y, m), p = cnt(pm.getFullYear(), pm.getMonth()); let ac = 0, ap = 0; const rows = [];
  for (let i = 1; i <= Math.max(dim, pdim); i++) { ac += c[i] || 0; ap += p[i] || 0; rows.push({ d: i, cur: i <= d.getDate() ? ac : null, prev: i <= pdim ? ap : null }); }
  const prevSame = rows[Math.min(d.getDate(), pdim) - 1]?.prev || 0;
  return { rows, cur: ac, prevTotal: ap, prevSame, diff: ac - prevSame, day: d.getDate(), dim };
}
/** Год по дням: Map iso → минут */
export function yearDays() { const m = new Map(); for (const v of S().visits) { const k = iso(v.t); m.set(k, (m.get(k) || 0) + (v.min || 60)); } return m; }
/** Рубежи: что уже взято и что следующее. Без очков и уровней — только свои факты. */
export function milestones() {
  const r = rhythm(), h = habits(), n = r.total;
  const vs = [...S().visits].sort((a, b) => a.t.localeCompare(b.t)), dateOfNth = k => { const seen = new Set(); for (const v of vs) { seen.add(iso(v.t)); if (seen.size === k) return iso(v.t); } return null; };
  const list = [
    ...[10, 25, 50, 100, 150, 200].map(k => ({ id: 'v' + k, kind: 'visits', n: k, title: `${k}-я тренировка`, done: n >= k, date: n >= k ? dateOfNth(k) : null, left: Math.max(0, k - n) })),
    ...[4, 12, 26, 52].map(k => ({ id: 'w' + k, kind: 'weeks', n: k, title: `${k} ${k === 4 ? 'недели' : k === 52 ? 'недели' : 'недель'} подряд`, done: r.best >= k, left: Math.max(0, k - r.streak) })),
    ...[50, 100, 250].map(k => ({ id: 'h' + k, kind: 'hours', n: k, title: `${k} часов в зале`, done: h.hours >= k, left: Math.max(0, k - h.hours) })),
  ];
  return { list, done: list.filter(x => x.done), next: list.filter(x => !x.done).sort((a, b) => a.left / a.n - b.left / b.n)[0] || null };
}
/** Цена одной тренировки по абонементу: падает с каждым визитом */
export function costPerVisit() { const m = membership(); if (!m?.price) return null; const n = S().visits.filter(v => iso(v.t) >= m.start).length; return n ? { n, each: Math.round(m.price / n) } : null; }

/* ───────── групповые ───────── */
/** Занятия на дату: [{...занятие, date, key, cap, left, booked, wait}] — расписание настоящее, места в прототипе модельные */
export function classesOn(date, { clubId = null, sd = side() } = {}) {
  const wd = wdOf(date), d = iso(date), mine = new Map(S().bookings.map(b => [b.id, b]));
  return D.SCHEDULE.filter(c => c.weekday === wd && (!clubId || c.clubId === clubId) && hallById(c.hallId)?.kind === sd)
    .map(c => { const key = `${c.id}@${d}`, cap = 12 + (hash(c.id) % 9), taken = Math.min(cap, Math.floor(rnd(key) * (cap + 4))), b = mine.get(key); return { ...c, date: d, key, cap, left: Math.max(0, cap - taken), booked: !!b && !b.wait, wait: b?.wait || 0, past: d < today() || (d === today() && c.time <= hhmm(now())) }; })
    .sort((a, b) => a.time.localeCompare(b.time));
}
export const hasClasses = (sd = side()) => D.SCHEDULE.some(c => hallById(c.hallId)?.kind === sd);
export const classesFree = () => { const m = membership(); return !!m && (m.months || 0) >= 3; };   // групповые бесплатны в абонементах от трёх месяцев
/** Будущие записи (сегодняшние — пока не прошли) */
export const upcoming = () => { const t = today(), h = hhmm(now()); return S().bookings.filter(b => b.date > t || (b.date === t && b.time >= h)); };
export const nextBooking = () => upcoming()[0] || null;

/* ───────── тренеры ───────── */
export const trainersFor = (clubId = null, sd = side()) => D.TRAINERS.filter(t => t.side === sd && (!clubId || t.clubId === clubId));
export const trainer = id => D.TRAINERS.find(t => t.id === id);
/** Свободные часы тренера на дату (в прототипе модельные): [{time, free}] */
export function ptSlots(trainerId, date) {
  const t = trainer(trainerId), hrs = hallById(t.hallId)?.hours[wdOf(date)];
  if (!hrs) return [];
  const o = Math.max(8, +hrs.open.slice(0, 2)), c = Math.min(22, hrs.close === '00:00' ? 24 : +hrs.close.slice(0, 2)), d = iso(date), nowH = d === today() ? now().getHours() + 1 : 0, out = [];
  for (let h = o; h < c; h++) { if (h < nowH) continue; const hh = String(h).padStart(2, '0'); out.push({ time: `${hh}:00`, free: rnd(`${trainerId}${d}${h}`) > .45 && !S().bookings.some(b => b.kind === 'pt' && b.date === d && b.time.startsWith(hh)) }); }
  return out;
}

/* ───────── пропуск: код считается на телефоне, сеть не нужна ───────── */
export const passCode = (t = Date.now()) => String(100000 + (hash(S().secret + Math.floor(t / 30000)) % 900000));
export const passPayload = (t = Date.now()) => `ATLETICA-PASS:2:${S().membership?.clubId || S().clubId || ''}:${S().secret}:${passCode(t)}:${Math.floor(t / 30000)}`;
export const passLeft = (t = Date.now()) => 30 - Math.floor((t % 30000) / 1000);

/* ───────── уведомления, платежи, новости ───────── */
export const notes = () => S().notes;
export const unread = () => S().notes.filter(n => !n.read).length;
export const payments = () => S().payments;
export const news = (sd = side()) => D.NEWS.filter(n => !n.side || n.side === sd).sort((a, b) => b.date.localeCompare(a.date));
export const ledger = () => S().ledger;

/** Одна главная мысль на сегодня: что человеку важно прямо сейчас. Экран «Сегодня» строится от неё.
 *  → {kind, title, sub, cta?:{label, go}} */
export function todayFocus(d = now()) {
  const m = membership(), u = me(), sd = side(), cid = myClub().id, st = hallStatus(cid, sd, d), ld = loadToday(cid, sd, d), nb = nextBooking();
  if (!m && S().single?.date === iso(d)) return { kind: 'single', title: st.open ? `Разовое посещение на сегодня` : statusLine(cid, sd, d), sub: st.open ? `Пропуск работает, зал открыт ${untilWord(st.closeAt)}` : 'Разовое посещение действует сегодня', cta: { label: 'Выбрать абонемент', go: 'buy' } };
  if (!m) return { kind: 'guest', title: st.open ? `${club(cid).short} открыт ${untilWord(st.closeAt)}` : statusLine(cid, sd, d), sub: 'Абонемент оформляется здесь', cta: { label: 'Выбрать абонемент', go: 'buy' } };
  if (m.state === 'expired') return { kind: 'expired', title: 'Абонемент закончился', sub: 'Продлите здесь, и пропуск заработает снова', cta: { label: 'Продлить', go: 'renew' } };
  if (m.state === 'frozen') return { kind: 'frozen', title: `Абонемент на паузе ещё ${m.frozenLeft} ${['день', 'дня', 'дней'][(m.frozenLeft % 10 === 1 && m.frozenLeft % 100 !== 11) ? 0 : (m.frozenLeft % 10 >= 2 && m.frozenLeft % 10 <= 4 && (m.frozenLeft % 100 < 12 || m.frozenLeft % 100 > 14)) ? 1 : 2]}`, sub: 'Срок сдвинулся, дни не сгорают', cta: { label: 'Вернуться раньше', go: 'unfreeze' } };
  const inNow = S().visits.find(v => iso(v.t) === iso(d) && !v.min && d - new Date(v.t) < 3 * 3600e3 && d - new Date(v.t) >= 0);
  if (inNow) return { kind: 'inclub', title: `Вы в зале с ${fmt.time(inNow.t)}`, sub: st.open ? `Хорошей тренировки. Зал открыт ${untilWord(st.closeAt)}` : 'Хорошей тренировки' };
  if (nb && nb.date === iso(d)) return { kind: 'booking', title: `В ${nb.time} ${nb.kind === 'pt' ? 'тренировка с тренером' : nb.title.toLowerCase()}`, sub: `${nb.trainer ? nb.trainer + ', ' : ''}${club(nb.clubId).short}`, booking: nb };
  if (m.freezePlanned && m.frozen.from === iso(addDays(d, 1))) return { kind: 'freeze-soon', title: 'Завтра абонемент встанет на паузу', sub: `По ${fmt.day(m.frozenLast)}. Сегодня пропуск работает` };
  if (!st.open) return { kind: 'closed', title: statusLine(cid, sd, d), sub: st.shared && !st.mineToday ? 'Залы на Бейбулатова открыты каждый день' : 'Можно спланировать завтрашнюю тренировку' };
  const lvl = ld.level, word = ['Сейчас в зале свободно', 'Сейчас в зале умеренно', 'Сейчас в зале людно'][lvl ?? 0];
  let sub = `Открыт ${untilWord(st.closeAt)}`;
  if (lvl >= 1 && ld.best && ld.best.from > d.getHours()) sub = `Свободнее будет после ${String(ld.best.from).padStart(2, '0')}:00`;
  else if (lvl === 0) { const busy = ld.curve.find(p => p.h > d.getHours() && loadLevel(p.v) === 2); if (busy) sub = `Людно станет к ${String(busy.h).padStart(2, '0')}:00`; }
  if (m.state === 'soon') return { kind: 'soon', title: `Абонемент заканчивается ${m.left === 1 ? 'завтра' : `через ${m.left} ${m.left % 10 >= 2 && m.left % 10 <= 4 && (m.left < 12 || m.left > 14) ? 'дня' : m.left % 10 === 1 && m.left !== 11 ? 'день' : 'дней'}`}`, sub: 'Новый срок начнётся после текущего', cta: { label: 'Продлить', go: 'renew' } };
  return { kind: 'open', title: word, sub, level: lvl, name: u?.name };
}
