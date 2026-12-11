// «Сервер» прототипа. Единственное место, где меняется состояние.
// Настоящий сервер подключается заменой этого файла на backend.http.js с теми же функциями:
// каждая возвращает Promise, экран ждёт его и рисует результат; хранилище остаётся кэшем на телефоне.
// Платежей здесь нет: pay() изображает ответ банка, деньги не списываются.
import { store, DEFAULTS, DEMO_USER, DEMO_USER_W, tariff, club, tariffsFor, hallById, today, now, addMonths, rnd, wdOf, monthsWord, isDayTariff, membership, classesOn } from './model.js';
import { iso, addDays, daysBetween, uid, toDate } from '../core/dom.js';

const S = () => store.get();
const lag = (a = 280, b = 520) => new Promise(r => setTimeout(r, FAST ? 0 : a + Math.random() * (b - a)));
const FAST = typeof location !== 'undefined' && /[?&]fast=1/.test(location.search);
const code6 = () => String(100000 + Math.floor(Math.random() * 899999));

/** Что получил клуб: запись в ленту для показа владельцу + сообщение странице сравнения (если приложение стоит в её рамке) */
function gain(s, kind, title, amount = 0) {
  const e = { t: now().toISOString(), kind, title, amount };
  s.ledger.unshift(e);
  try { if (window.parent !== window) window.parent.postMessage({ atl2: 'gain', ...e }, '*'); } catch { }
}
function note(s, kind, title, text, go) { s.notes.unshift({ id: uid('n'), t: now().toISOString(), kind, title, text, go: go || null, read: false }); }
function payment(s, { kind, title, sub, amount, method }) {
  const p = { id: uid('p'), t: now().toISOString(), kind, title, sub, amount, method, receipt: code6() };
  s.payments.unshift(p); return p;
}
const methodName = m => (m === 'sbp' ? 'СБП' : (() => { const c = S().cards.find(x => x.id === m); return c ? `${c.brand} ·· ${c.last4}` : 'Карта'; })());

/* ───────── вход ───────── */
export async function requestCode(phone) { await lag(); return { ok: true, phone }; }
/** В прототипе подходит любой код из четырёх цифр */
export async function confirmCode({ phone, code, name, side }) {
  await lag(400, 700);
  if (!/^\d{4}$/.test(code)) return { ok: false, error: 'Код из четырёх цифр' };
  store.set(s => { s.user = { name: name || (side === 'women' ? DEMO_USER_W.name : DEMO_USER.name), phone, side: side || 'men' }; });
  return { ok: true };
}
export async function updateUser(patch) { store.set(s => { Object.assign(s.user, patch); }); return { ok: true }; }
export async function signOut() { store.reset(); return { ok: true }; }
/** Удалить аккаунт: всё, что приложение хранит о человеке на этом телефоне, стирается */
export async function deleteAccount() { await lag(); store.reset(); return { ok: true }; }

/* ───────── деньги ───────── */
export async function addCard({ number }) { await lag(); const c = { id: uid('c'), brand: /^2/.test(number) ? 'Мир' : /^4/.test(number) ? 'Visa' : 'Карта', last4: number.replace(/\D/g, '').slice(-4) }; store.set(s => { s.cards.push(c); s.payMethod = c.id; }); return c; }
export async function removeCard(id) { store.set(s => { s.cards = s.cards.filter(c => c.id !== id); if (s.payMethod === id) s.payMethod = 'sbp'; }); return { ok: true }; }
export async function setPayMethod(m) { store.set(s => { s.payMethod = m; }); return { ok: true }; }

function newMembership(t, start, prev) {
  return { id: uid('m'), tariffId: t.id, clubId: t.clubId, hallId: t.hallId, title: t.title, months: t.months, price: t.price, day: isDayTariff(t), start, end: iso(addMonths(start, t.months)), freezeLeft: t.freezeDays || 0, freezeTotal: t.freezeDays || 0, guestLeft: t.guestVisits || 0, guestTotal: t.guestVisits || 0, cocktailsLeft: t.cocktails || 0, cocktailsTotal: t.cocktails || 0, frozen: null, log: [...(prev?.log || []), { t: today(), what: 'Куплен' }] };
}
/** Купить абонемент → {ok, payment} */
export async function buy({ tariffId, start = today(), method = S().payMethod }) {
  await lag(700, 1100);
  const t = tariff(tariffId); let p;
  store.set(s => {
    s.membership = newMembership(t, start);
    s.clubId = t.clubId; s.payMethod = method; s.single = null;
    p = payment(s, { kind: 'buy', title: `Абонемент на ${monthsWord(t.months)}`, sub: `${club(t.clubId).short}, ${hallById(t.hallId).name.toLowerCase()}`, amount: t.price, method: methodName(method) });
    gain(s, 'sale', `Продан абонемент на ${monthsWord(t.months)}`, t.price);
    note(s, 'money', 'Абонемент оформлен', `${club(t.clubId).short}, ${monthsWord(t.months)}. Пропуск уже работает.`, 'pass');
  });
  return { ok: true, payment: p };
}
/** Продлить: новый срок прибавляется к концу текущего, остатки переносятся → {ok, payment} */
export async function renew({ tariffId, method = S().payMethod }) {
  await lag(700, 1100);
  const t = tariff(tariffId); let p;
  store.set(s => {
    const m = s.membership, live = !!m && daysBetween(today(), m.end) > 0, base = live ? m.end : today();
    const months = (live ? m.months || 0 : 0) + t.months, carry = live ? { freeze: m.freezeLeft || 0, guest: m.guestLeft || 0, cocktails: m.cocktailsLeft || 0 } : { freeze: 0, guest: 0, cocktails: 0 };
    s.membership = { ...(m || {}), id: m?.id || uid('m'), tariffId: t.id, clubId: t.clubId, hallId: t.hallId, title: live ? monthsWord(months) : t.title, months, price: t.price, day: isDayTariff(t), start: live ? m.start : today(), end: iso(addMonths(base, t.months)),
      freezeLeft: carry.freeze + (t.freezeDays || 0), freezeTotal: carry.freeze + (t.freezeDays || 0), guestLeft: carry.guest + (t.guestVisits || 0), guestTotal: carry.guest + (t.guestVisits || 0), cocktailsLeft: carry.cocktails + (t.cocktails || 0), cocktailsTotal: carry.cocktails + (t.cocktails || 0),
      carry, frozen: live ? m.frozen || null : null, log: [...(m?.log || []), { t: today(), what: 'Продлён' }] };
    s.payMethod = method;
    p = payment(s, { kind: 'renew', title: `Продление на ${monthsWord(t.months)}`, sub: `${club(t.clubId).short}, ${hallById(t.hallId).name.toLowerCase()}`, amount: t.price, method: methodName(method) });
    gain(s, 'renewal', `Продление на ${monthsWord(t.months)}`, t.price);
    note(s, 'money', 'Абонемент продлён', `Новый срок добавлен к текущему.`, 'membership');
  });
  return { ok: true, payment: p };
}
/** Разовое посещение на сегодня → {ok, payment} */
export async function buySingle({ tariffId, method = S().payMethod }) {
  await lag(700, 1100);
  const t = tariff(tariffId); let p;
  store.set(s => {
    s.payMethod = method; s.single = { clubId: t.clubId, hallId: t.hallId, date: today(), code: code6() }; if (!s.membership) s.clubId = t.clubId;
    p = payment(s, { kind: 'single', title: 'Разовое посещение', sub: `${club(t.clubId).short}, ${hallById(t.hallId).name.toLowerCase()}`, amount: t.price, method: methodName(method) });
    gain(s, 'single', 'Разовое посещение', t.price);
  });
  return { ok: true, payment: p };
}

/* ───────── заморозка ───────── */
/** Заморозить на days дней с даты from: конец абонемента сдвигается на эти дни */
export async function freeze({ from = today(), days }) {
  await lag();
  let ok = false;
  store.set(s => { const m = s.membership; if (m?.frozen && today() >= m.frozen.to) m.frozen = null; if (!m || m.frozen || days < 1 || days > m.freezeLeft) return; m.frozen = { from, days, to: iso(addDays(from, days)) }; m.end = iso(addDays(m.end, days)); m.freezeLeft -= days; m.log.push({ t: today(), what: `Заморозка на ${days} дн.` }); gain(s, 'keep', `Пауза вместо пропавших дней: ${days} дн.`); ok = true; });
  return { ok };
}
/** Разморозить сейчас: неиспользованные дни возвращаются в запас, конец абонемента — назад → {ok, back} */
export async function unfreeze() {
  await lag();
  let back = 0, ok = false;
  store.set(s => { const m = s.membership; if (!m?.frozen) return; const used = Math.max(0, Math.min(m.frozen.days, daysBetween(m.frozen.from, today()))); back = m.frozen.days - used; m.end = iso(addDays(m.end, -back)); m.freezeLeft += back; m.frozen = null; m.log.push({ t: today(), what: 'Разморозка' }); gain(s, 'back', 'Человек вернулся с паузы раньше срока'); ok = true; });
  return { ok, back };
}

/* ───────── вход в клуб ───────── */
/** Отметка входа. На настоящем сервере её ставит турникет; в прототипе — касание кода на экране пропуска. */
export async function checkIn(clubId = S().membership?.clubId || S().single?.clubId || S().clubId) {
  let first = false;
  store.set(s => { const t = today(); first = !s.visits.some(v => iso(v.t) === t); if (first) { s.visits.unshift({ t: now().toISOString(), clubId, min: 0 }); gain(s, 'visit', 'Вход по пропуску из приложения'); } });
  return { ok: true, first };
}

/* ───────── записи ───────── */
/** Записаться на занятие (c — строка из model.classesOn). Мест нет — встаёт в лист ожидания с номером. */
export async function bookClass(c) {
  await lag(180, 320);
  let res;
  store.set(s => {
    if (s.bookings.some(b => b.id === c.key)) { res = { ok: true, already: true }; return; }
    const wait = c.left > 0 ? 0 : 1 + Math.floor(rnd('w' + c.key) * 3);
    s.bookings.push({ id: c.key, kind: 'class', date: c.date, time: c.time, title: c.title, trainer: c.trainer, clubId: c.clubId, hallId: c.hallId, classId: c.id, durationMin: c.durationMin || 60, wait });
    s.bookings.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    gain(s, 'booking', wait ? `Лист ожидания: ${c.title}` : `Запись на занятие: ${c.title}`);
    res = { ok: true, wait };
  });
  return res;
}
/** Записаться к тренеру на час. Стоимость персональной тренировки называет тренер: в базовом прайсе её нет. */
export async function bookPT({ trainer, date, time }) {
  await lag(180, 320);
  const id = `pt-${trainer.id}@${date}T${time}`;
  store.set(s => {
    if (s.bookings.some(b => b.id === id)) return;
    s.bookings.push({ id, kind: 'pt', date, time, title: 'Тренировка с тренером', trainer: trainer.name, trainerId: trainer.id, clubId: trainer.clubId, hallId: trainer.hallId, durationMin: 60, wait: 0 });
    s.bookings.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    gain(s, 'pt', `Заявка на персональную тренировку: ${trainer.name}`);
    note(s, 'booking', 'Тренер получил вашу заявку', `${trainer.name} подтвердит время и напишет вам.`, 'bookings');
  });
  return { ok: true, id };
}
export async function cancelBooking(id) { await lag(120, 220); store.set(s => { s.bookings = s.bookings.filter(b => b.id !== id); }); return { ok: true }; }

/* ───────── гости ───────── */
export async function inviteGuest({ name, date, clubId }) {
  await lag();
  let g = null;
  store.set(s => { const m = s.membership; if (!m || m.guestLeft <= 0) return; m.guestLeft--; g = { id: uid('g'), name, date, clubId, code: code6(), status: 'sent' }; s.guests.unshift(g); gain(s, 'guest', `Гостевой визит: в клуб придёт новый человек`); });
  return { ok: !!g, guest: g };
}
export async function cancelGuest(id) { store.set(s => { const g = s.guests.find(x => x.id === id); if (!g || g.status !== 'sent') return; g.status = 'cancelled'; if (s.membership) s.membership.guestLeft++; }); return { ok: true }; }

/* ───────── настройки, уведомления, мелочи ───────── */
export async function setSetting(k, v) { store.set(s => { s.settings[k] = v; }); return { ok: true }; }
export async function setGoal(n) { store.set(s => { s.goal = Math.max(1, Math.min(6, n)); }); return { ok: true }; }
export async function setClub(id) { store.set(s => { s.clubId = id; }); return { ok: true }; }
export async function setRouteApp(id) { store.set(s => { s.routeApp = id; }); return { ok: true }; }
export async function readNotes() { store.set(s => { s.notes.forEach(n => { n.read = true; }); }); return { ok: true }; }
export function flag(k, v = true) { store.set(s => { s.flags[k] = v; }); }
/** Заявка в отдел продаж или вопрос администратору (то, что в приложении не оформляется) */
export async function lead({ kind, text }) { await lag(); store.set(s => { gain(s, 'lead', text || 'Заявка в отдел продаж'); note(s, 'support', 'Заявка у администратора', 'Ответим в рабочее время клуба.', null); }); return { ok: true }; }
/** Сообщить о проблеме в зале: kind — 'broken' | 'clean' | 'other', photos — сколько фото приложено (сами фото в показе никуда не уходят) */
export async function report({ kind, text, clubId, photos = 0 }) { await lag(); store.set(s => { gain(s, 'report', `Сообщение о проблеме в зале${photos ? `, фото: ${photos}` : ''}`); note(s, 'support', 'Сообщение у администратора клуба', 'Напишем сюда, когда разберёмся.', null); }); return { ok: true }; }
export async function rateVisit({ stars, text }) { await lag(150, 260); store.set(s => { s.flags.rated = today(); gain(s, 'review', `Оценка визита: ${stars} из 5${text ? ', с комментарием' : ''}`); }); return { ok: true }; }
export function chatPush(msg) { store.set(s => { s.chat.push({ ...msg, t: now().toISOString() }); if (s.chat.length > 60) s.chat.splice(0, s.chat.length - 60); }); }
export function chatClear() { store.set(s => { s.chat = []; }); }

/* ───────── перемотка для показа ───────── */
function demoVisits(daysBack, clubId, perWeek = 3) {
  const out = [], t = now();
  for (let i = 1; i <= daysBack; i++) {
    const d = addDays(t, -i), wd = wdOf(d), r = rnd('v' + iso(d));
    const season = 1 - .35 * Math.max(0, Math.sin((i - 150) / 28)) * (i > 130 && i < 200 ? 1 : 0);   // летом ходил реже — в графиках это видно
    const p = [0, .62, .3, .58, .22, .5, .34, .12][wd] * (perWeek / 3) * season;
    if (r < p) { const x = new Date(d); x.setHours(wd >= 6 ? 11 + Math.floor(r * 30) % 3 : 18 + Math.floor(r * 40) % 3, Math.floor(r * 977) % 60, 0, 0); out.push({ t: x.toISOString(), clubId, min: 55 + Math.floor(r * 613) % 50 }); }
  }
  return out;
}
/** Перемотка состояния: 'guest' | 'fresh' | 'regular' | 'ending' | 'frozen' | 'new' (до входа) */
export function demo(preset, sd) {
  const side0 = sd || S().user?.side || 'men';
  if (preset === 'new') return store.reset({ flags: {} });
  const user = S().user && S().user.side === side0 ? S().user : (side0 === 'women' ? DEMO_USER_W : DEMO_USER), clubId = 'beybulatova';
  const t12 = tariffsFor(clubId, side0).find(t => t.months === 12 && !isDayTariff(t)) || tariffsFor(clubId, side0)[0];
  const base = { ...structuredClone(DEFAULTS), user, secret: S().secret, settings: S().settings, goal: 3, cards: preset === 'guest' ? [] : [{ id: 'c1', brand: 'Мир', last4: '4421' }], flags: { onboarded: true } };
  const mk = (start, extra = {}) => ({ ...newMembership(t12, iso(start)), log: [{ t: iso(start), what: 'Куплен' }], ...extra });
  const payOf = start => [{ id: uid('p'), t: new Date(toDate(iso(start))).toISOString(), kind: 'buy', title: `Абонемент на ${monthsWord(12)}`, sub: `${club(clubId).short}, ${hallById(t12.hallId).name.toLowerCase()}`, amount: t12.price, method: 'СБП', receipt: '482115' }];
  const t = now(), ago = (d, h = 10) => { const x = addDays(t, -d); x.setHours(h, 12, 0, 0); return x.toISOString(); };
  const notesBase = [
    { id: uid('n'), t: ago(0, Math.max(8, t.getHours() - 2)), kind: 'club', title: 'В субботу зал открыт с 08:00', text: 'По выходным клуб работает с 08:00 до 23:00.', go: 'clubs', read: false },
    { id: uid('n'), t: ago(2, 19), kind: 'news', title: '«Миркато» открыт', text: 'Третий клуб Atletica принимает гостей. Посмотрите, как туда добраться.', go: 'news:mirkato-otkryt', read: true },
  ];
  if (preset === 'guest') return store.reset({ ...base, notes: notesBase.slice(1) });
  if (preset === 'fresh') return store.reset({ ...base, membership: mk(t), payments: payOf(t), notes: [{ id: uid('n'), t: ago(0, t.getHours()), kind: 'money', title: 'Абонемент оформлен', text: 'Пропуск уже работает.', go: 'pass', read: false }, ...notesBase] });
  if (preset === 'regular' || preset === 'frozen') {
    const start = addDays(t, -243), m = mk(start, { guestLeft: Math.max(0, (t12.guestVisits || 0) - 1), cocktailsLeft: Math.max(0, (t12.cocktails || 0) - 8), freezeLeft: Math.max(0, (t12.freezeDays || 0) - 14), log: [{ t: iso(start), what: 'Куплен' }, { t: iso(addDays(t, -120)), what: 'Заморозка на 14 дн.' }] });
    m.end = iso(addDays(m.end, 14));
    if (preset === 'frozen') { m.frozen = { from: iso(addDays(t, -3)), days: 10, to: iso(addDays(t, 7)) }; m.end = iso(addDays(m.end, 10)); m.freezeLeft -= 10; }
    const visits = demoVisits(243, clubId).filter(v => preset !== 'frozen' || daysBetween(v.t, t) > 3);
    if (preset === 'regular') { const a = addDays(t, -1); a.setHours(19, 12, 0, 0); if (!visits.some(v => iso(v.t) === iso(a))) visits.unshift({ t: a.toISOString(), clubId, min: 74 }); }
    const bookings = [];
    if (preset === 'regular' && side0 === 'women') { for (let i = 0; i < 4 && !bookings.length; i++) { const c = classesOn(addDays(t, i), { clubId, sd: 'women' }).find(x => !x.past && x.left > 0); if (c) bookings.push({ id: c.key, kind: 'class', date: c.date, time: c.time, title: c.title, trainer: c.trainer, clubId: c.clubId, hallId: c.hallId, classId: c.id, durationMin: 60, wait: 0 }); } }
    return store.reset({ ...base, membership: m, visits, bookings, payments: payOf(start), guests: [{ id: uid('g'), name: side0 === 'women' ? 'Мадина' : 'Руслан', date: iso(addDays(t, -40)), clubId, code: '553201', status: 'used' }], notes: notesBase });
  }
  if (preset === 'ending') { const start = addDays(addMonths(t, -12), 9); return store.reset({ ...base, membership: mk(start, { guestLeft: Math.min(2, t12.guestVisits || 0), cocktailsLeft: 1, freezeLeft: 0 }), visits: demoVisits(350, clubId), payments: payOf(start), notes: [{ id: uid('n'), t: ago(0, 9), kind: 'money', title: 'Абонемент заканчивается через 9 дней', text: 'Продлите заранее: новый срок начнётся после текущего.', go: 'renew', read: false }, ...notesBase] }); }
}
export const membershipNow = membership;
