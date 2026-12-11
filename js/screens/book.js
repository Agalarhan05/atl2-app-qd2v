// «Запись»: расписание групповых (женская сторона), запись и лист ожидания в одно касание, тренеры, запись к тренеру, мои записи.
// Расписание и тренеры лежат на телефоне: экран открывается сразу и без сети. Сеть нужна только чтобы записаться.
// Экраны: book (вкладка), trainers {clubId?}, trainer {id}, bookings. Переход: go('trainers:etazhi').
import { screen, nav } from '../core/nav.js';
import { page, icon, row, group, photo, segmented } from '../core/ui.js';
import { $, $$, esc, count, plural, typo, fmt, iso, addDays, daysBetween, cap, acts, el as make } from '../core/dom.js';
import { openSheet, actionSheet } from '../core/sheet.js';
import { motion } from '../core/spring.js';
import { pan } from '../core/gesture.js';
import { haptic, online, share, env } from '../core/platform.js';
import { store, side, me, myClub, club, clubs, now, today, hhmm, classesOn, hasClasses, classesFree, upcoming, trainersFor, trainer, ptSlots, hallById, DATA } from '../data/model.js';
import * as backend from '../data/backend.mock.js';
import { route, go } from './routes.js';

/* ───────── состояние вида (не данные): выбранный день, клуб, сегмент. Переживает перезагрузку страницы. ───────── */
const UI = (() => { try { return JSON.parse(sessionStorage.getItem('atl2.book') || '{}'); } catch { return {}; } })();
const saveUI = () => { try { sessionStorage.setItem('atl2.book', JSON.stringify(UI)); } catch { } };

const pend = new Map();      // key → 'book' | 'wait' | 'cancel': ответ «сервера» ещё не пришёл, а экран уже показывает итог
const queued = new Map();    // key → занятие: нажали без сети, запишем, когда сеть появится
const ptDraft = {};          // trainerId → {date, time}: выбор времени не теряется, если закрыть лист или пропала сеть

/* ───────── мелочи ───────── */
const WDS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WD_IN = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
const whenDay = d => { const n = daysBetween(today(), d); return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : WD_IN[new Date(d + 'T12:00:00').getDay()]; };
const dayWord = d => { const n = daysBetween(today(), d); return n === 0 ? 'Сегодня' : n === 1 ? 'Завтра' : cap(fmt.wd(d)); };
const dayTitle = d => `${dayWord(d)}, ${fmt.day(d)}`;
const minsTo = (date, time) => { const [h, m] = time.split(':').map(Number), x = new Date(date + 'T12:00:00'); x.setHours(h, m, 0, 0); return Math.round((x - now()) / 60000); };
function untilText(date, time) {
  const n = daysBetween(today(), date);
  if (n === 0) { const m = minsTo(date, time); if (m <= 0) return 'уже идёт'; if (m < 60) return `через ${count(m, 'минуту', 'минуты', 'минут')}`; const h = Math.round(m / 60); return h === 1 ? 'через час' : `через ${count(h, 'час', 'часа', 'часов')}`; }
  if (n === 1) return 'завтра';
  if (n === 2) return 'послезавтра';
  return `${WDS[new Date(date + 'T12:00:00').getDay()]}, ${fmt.short(date)}`;
}
const seatsText = c => (c.left <= 0 ? 'мест нет' : c.left <= 3 ? `осталось ${count(c.left, 'место', 'места', 'мест')}` : `свободно ${c.left} из ${c.cap}`);
const roleShort = t => (t.role || '').split(/;| — /)[0].trim();
const expShort = t => (t.experience || '').replace(/^Стаж\s*/i, 'стаж ');
const hallName = (clubId, hallId) => (hallById(hallId)?.name || '').toLowerCase();
const freeLine = () => (String(DATA.SCHEDULE_NOTE || '').match(/Бесплатно[^.]*\./) || [''])[0];
const waitWord = n => `Вы ${n}-й в\u00A0очереди`;
const waitLong = n => `вы ${n}-й в листе ожидания`;
const classesSide = () => side() === 'women' && hasClasses();
const clubsWithClasses = () => clubs().filter(c => DATA.SCHEDULE.some(x => x.clubId === c.id && hallById(x.hallId)?.kind === side()));
const trainerClubs = () => { const mine = myClub().id; return clubs().filter(c => trainersFor(c.id).length).sort((a, b) => (b.id === mine) - (a.id === mine)); };
/** Занятие по ключу «id@дата» — чтобы вернуть отменённую запись */
const classOf = b => ({ key: b.id, id: b.classId, date: b.date, time: b.time, title: b.title, trainer: b.trainer, clubId: b.clubId, hallId: b.hallId, durationMin: b.durationMin || 60, left: b.wait ? 0 : 1 });

/** Состояние строки занятия с учётом того, что человек уже нажал */
function stateOf(c) {
  const p = pend.get(c.key);
  if (p === 'cancel') return { s: c.left > 0 ? 'free' : 'full' };
  if (queued.has(c.key)) return { s: 'queued' };
  if (p === 'book') return { s: 'booked' };
  if (p === 'wait') return { s: 'waiting', n: 0 };
  if (c.booked) return { s: 'booked' };
  if (c.wait) return { s: 'waiting', n: c.wait };
  return { s: c.left > 0 ? 'free' : 'full' };
}
function ctaOf(c) {
  if (c.past) return `<span class="bk-past">прошло</span>`;
  const st = stateOf(c);
  const b = (cls, label, ic = '') => `<button class="bk-cta ${cls}" data-act="cl" data-key="${esc(c.key)}">${ic ? icon(ic) : ''}<span>${label}</span></button>`;
  if (st.s === 'booked') return b('is-booked', 'Вы записаны', 'check');
  if (st.s === 'waiting') return b('is-waiting', st.n ? waitWord(st.n) : 'Встаём в\u00A0лист');
  if (st.s === 'queued') return b('is-queued', 'Ждёт сети', 'offline');
  if (st.s === 'full') return b('is-full', 'В лист ожидания');
  return b('', 'Записаться');
}
function classRow(c, { showClub = true } = {}) {
  const st = stateOf(c);
  return `<div class="bk-cl ${c.past ? 'is-past' : ''} ${st.s === 'booked' || st.s === 'waiting' ? 'is-mine' : ''}" data-row="${esc(c.key)}">
    <span class="bk-cl-time"><b>${esc(c.time)}</b><span>${c.durationMin || 60} мин</span></span>
    <span class="bk-cl-main"><b>${esc(c.title)}</b><span>${esc([c.trainer, showClub ? club(c.clubId).short : ''].filter(Boolean).join(', '))}</span><em class="${!c.past && c.left <= 3 ? 'is-low' : ''}">${esc(c.past ? '' : seatsText(c))}</em></span>
    ${ctaOf(c)}
  </div>`;
}

/* ───────── календарь: .ics файлом, в оболочке приложения — текстом через «поделиться» ───────── */
const pad = n => String(n).padStart(2, '0');
const icsDate = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
const icsEsc = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
async function addToCalendar(b) {
  // время в расписании — махачкалинское (UTC+3), в календарь уходит в UTC: телефон в другом поясе покажет верно
  const c = club(b.clubId), [h, m] = b.time.split(':').map(Number), [Y, M, D] = b.date.split('-').map(Number), start = new Date(Date.UTC(Y, M - 1, D, h - 3, m));
  const end = new Date(start.getTime() + (b.durationMin || 60) * 60000);
  const what = b.kind === 'pt' ? `Тренировка с тренером ${b.trainer}` : `${b.title}, тренер ${b.trainer}`;
  const text = `${what}. ${cap(fmt.wd(b.date))}, ${fmt.day(b.date)}, ${b.time}. Atletica ${c.short}, ${c.addressFull || c.address}.`;
  if (env.native) { const r = await share({ title: what, text }); if (r === 'copied') say('Скопировали, вставьте в календарь', { icon: icon('copy') }); return; }
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atletica//App//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${b.id.replace(/[^\w.-]/g, '-')}@atletica`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsEsc((b.kind === 'pt' ? 'Тренировка с тренером' : b.title) + ', Atletica')}`, `LOCATION:${icsEsc(`Atletica ${c.short}, ${c.addressFull || c.address}`)}`, `DESCRIPTION:${icsEsc(what)}`,
    'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(what)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const name = `atletica-${b.date}-${b.time.replace(':', '')}.ics`, blob = new Blob([ics], { type: 'text/calendar' });
  try {
    const file = new File([blob], name, { type: 'text/calendar' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: what }); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  say('Файл для календаря скачан. Откройте его, и запись встанет в календарь', { icon: icon('calendar-check'), ms: 3400 });
}

/* ───────── сообщения внизу: обычное и с «Вернуть» (4 секунды) ───────── */
let sayEl = null, sayT = 0;
function say(text, { icon: ic = '', ms = 2800 } = {}) {
  if (sayEl) sayEl.remove(); if (undoEl) { undoEl.remove(); undoEl = null; }
  clearTimeout(sayT);
  const t = make(`<div class="toast bk-toast" role="status">${ic}<span>${esc(text)}</span></div>`);
  sayEl = t; document.getElementById('overlays').appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-on'));
  sayT = setTimeout(() => { t.classList.remove('is-on'); setTimeout(() => t.remove(), 300); if (sayEl === t) sayEl = null; }, ms);
}
let undoEl = null, undoT = 0;
function undoToast(text, onUndo) {
  if (undoEl) undoEl.remove(); if (sayEl) { sayEl.remove(); sayEl = null; }
  clearTimeout(undoT);
  const t = make(`<div class="toast bk-toast bk-undo" role="status">${icon('check')}<span>${esc(text)}</span><button type="button">Вернуть</button></div>`);
  undoEl = t; document.getElementById('overlays').appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-on'));
  const kill = () => { t.classList.remove('is-on'); setTimeout(() => t.remove(), 300); if (undoEl === t) undoEl = null; };
  t.querySelector('button').addEventListener('click', () => { clearTimeout(undoT); haptic('light'); kill(); onUndo(); });
  undoT = setTimeout(kill, 4000);
}

/* ───────── действия с записью (общие для расписания и «Моих записей») ───────── */
async function cancelBooking(b) {
  if (!online()) { haptic('warning'); say('Без сети отменить запись не получится. Попробуйте, когда сеть появится', { icon: icon('offline'), ms: 3200 }); return; }
  pend.set(b.id, 'cancel'); store.set(() => { });             // экран сразу показывает отмену
  haptic('medium');
  await backend.cancelBooking(b.id); pend.delete(b.id); store.set(() => { });
  const what = b.kind === 'pt' ? 'Заявка тренеру отменена' : b.wait ? 'Вы вышли из листа ожидания' : 'Запись отменена';
  undoToast(what, async () => {
    if (b.kind === 'pt') { const t = trainer(b.trainerId); if (t) await backend.bookPT({ trainer: t, date: b.date, time: b.time }); }
    else await backend.bookClass(classOf(b));
    say(b.kind === 'pt' ? 'Заявку вернули' : 'Запись вернули', { icon: icon('check') });
  });
}
function bookingMenu(b, { route: withRoute = true } = {}) {
  const ri = n => `<span class="row-ic">${icon(n)}</span>`;
  const items = [
    { id: 'cancel', title: b.kind === 'pt' ? 'Отменить заявку' : b.wait ? 'Выйти из листа ожидания' : 'Отменить запись', icon: ri('x-circle'), danger: true },
    { id: 'cal', title: 'Добавить в календарь', icon: ri('calendar-plus') },
    ...(withRoute ? [{ id: 'route', title: 'Как добраться', note: `${club(b.clubId).short}, ${club(b.clubId).address}`, icon: ri('nav') }] : []),
  ];
  const head = `${b.kind === 'pt' ? 'Тренировка с тренером' : b.title}, ${b.time}`;
  const note = `${dayTitle(b.date)}. ${b.trainer ? b.trainer + ', ' : ''}${club(b.clubId).short}${b.wait ? `. ${cap(waitLong(b.wait))}` : b.kind === 'pt' ? '. Ждёт подтверждения тренера' : ''}`;
  return actionSheet({ title: esc(head), note: esc(note), items }).then(id => {
    if (id === 'cancel') cancelBooking(b);
    else if (id === 'cal') addToCalendar(b);
    else if (id === 'route') go('club:' + b.clubId);
  });
}

/** Касание по кнопке в строке занятия: записаться, встать в лист, или меню своей записи */
async function tapClass(c) {
  if (!c || c.past) return;
  const st = stateOf(c), mine = store.get().bookings.find(b => b.id === c.key);
  if (st.s === 'queued') {
    const id = await actionSheet({ title: 'Запишем, когда появится сеть', note: esc(`${c.title}, ${dayTitle(c.date).toLowerCase()}, ${c.time}`), items: [{ id: 'drop', title: 'Не записывать', icon: `<span class="row-ic">${icon('x-circle')}</span>`, danger: true }] });
    if (id === 'drop') { queued.delete(c.key); store.set(() => { }); }
    return;
  }
  if ((st.s === 'booked' || st.s === 'waiting') && mine) return bookingMenu(mine);
  if (st.s === 'booked' || st.s === 'waiting') return;      // ответ ещё в пути
  if (!online()) {
    queued.set(c.key, c); store.set(() => { }); haptic('warning');
    say('Для записи нужна сеть. Занятие запомнили и запишем вас, когда она появится', { icon: icon('offline'), ms: 3600 });
    return;
  }
  await doBook(c);
}
async function doBook(c) {
  const full = c.left <= 0;
  pend.set(c.key, full ? 'wait' : 'book'); store.set(() => { });
  haptic(full ? 'medium' : 'success');
  const r = await backend.bookClass(c);
  pend.delete(c.key); store.set(() => { });
  if (r?.wait) haptic('success');
  return r;
}
addEventListener('online', async () => {
  if (!queued.size) return;
  const list = [...queued.values()]; queued.clear();
  let last = null; for (const c of list) { last = c; await doBook(c); }
  if (last) say(list.length > 1 ? `Сеть появилась. Записали вас на ${count(list.length, 'занятие', 'занятия', 'занятий')}` : `Сеть появилась. Записали: ${last.title.toLowerCase()}, ${last.time}`, { icon: icon('check'), ms: 3200 });
});

/* ───────── лента дней: тянется пальцем, выбранный день едет в центр ───────── */
function dayCells(days, sel, { has = () => true, dot = () => false } = {}) {
  const t = today();
  return days.map(d => { const x = new Date(d + 'T12:00:00'); return `<button class="bk-day ${d === sel ? 'is-on' : ''} ${d === t ? 'is-today' : ''} ${has(d) ? '' : 'is-none'}" data-act="day" data-d="${d}" aria-label="${esc(dayTitle(d))}">
    <span>${d === t ? 'сегодня' : WDS[x.getDay()]}</span><b>${x.getDate()}</b><i class="${dot(d) ? 'is-on' : ''}"></i></button>`; }).join('');
}
function centerDay(strip, instant, mref) {
  const b = $('.bk-day.is-on', strip); if (!b) return;
  const to = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth, b.offsetLeft + b.offsetWidth / 2 - strip.clientWidth / 2));
  if (instant || !mref) { strip.scrollLeft = to; return; }
  if (!mref.m) { mref.m = motion(strip.scrollLeft, v => { strip.scrollLeft = v; }); strip.addEventListener('pointerdown', () => mref.m.stop(), { passive: true }); strip.addEventListener('touchstart', () => mref.m.stop(), { passive: true }); }
  mref.m.jump(strip.scrollLeft); mref.m.to(to, 'smooth');
}

/* ───────── тренеры: портрет в скруглённом окне, имя, роль, стаж, звание ───────── */
/** Чем тренер отличается от соседей: два первых направления, иначе его дисциплина */
const specShort = t => { const xs = t.specializations || []; if (!xs.length) return ''; const two = xs[1] ? `${xs[0]}, ${xs[1].charAt(0).toLowerCase() + xs[1].slice(1)}` : xs[0]; return two.length <= 44 ? two : xs[0]; };
const craft = t => { const r = roleShort(t); if (!/^Персональный тренер( по фитнесу)?$/.test(r)) return r; const ti = String(t.titles || '').split(/[;.]/)[0].trim(); return ti && ti.length <= 26 ? ti : 'Персональный тренер'; };
function trainerGrid(list) {
  return `<div class="bk-tg">${list.map(t => `<div class="bk-tc">
    <button class="bk-tc-m" data-act="trainer" data-id="${esc(t.id)}">
      <span class="bk-tc-ph">${photo(t.photo, t.name, '', false)}${t.experience ? `<i class="bk-tc-x">${esc(cap(expShort(t)))}</i>` : ''}</span>
      <b>${esc(t.name)}</b><span class="bk-tc-r">${esc(craft(t))}</span>
      <span class="bk-tc-ti">${esc(typo(specShort(t)))}</span>
    </button>
    <button class="btn btn-s bk-tc-b" data-act="ptof" data-id="${esc(t.id)}">Записаться</button>
  </div>`).join('')}</div>`;
}
function trainerChips(sel) {
  const cs = trainerClubs(); if (cs.length < 2) return '';
  return `<div class="chips bk-chips" data-scroll>${cs.map(c => `<button class="chip ${c.id === sel ? 'is-on' : ''}" data-act="tclub" data-id="${c.id}">${esc(c.short)}</button>`).join('')}</div>`;
}
const openTrainer = b => { const ph = $('.bk-tc-ph', b) || b; haptic('light'); nav.push('trainer', { id: b.dataset.id }, { from: ph }); };
/** «Мои записи» вырастают из того, что нажали */
const openBookings = from => (from ? nav.push('bookings', {}, { from }) : go('bookings'));
/** Полоса экрана из стопки узнаёт, прокручен ли экран, только после вставки в документ */
const chrome = ctx => requestAnimationFrame(() => ctx.scroller()?.dispatchEvent(new Event('scroll')));

/* ───────── вкладка «Запись» ───────── */
screen('book', ctx => {
  let shown = true, dirty = false, segCtl = null, lastSide = side(), byKey = new Map();
  const mref = {};
  const women = () => side() === 'women';
  const view = {
    get seg() { return women() && hasClasses() ? (UI.seg || 'classes') : 'trainers'; },
    get day() { const t = today(), d = UI.day; return d && d >= t && daysBetween(t, d) < 14 ? d : t; },
    get club() { return UI.club && clubsWithClasses().some(c => c.id === UI.club) ? UI.club : 'all'; },
    get tclub() { const cs = trainerClubs(); return cs.some(c => c.id === UI.tclub) ? UI.tclub : (cs[0]?.id || myClub().id); },
  };
  const days = () => Array.from({ length: 14 }, (_, i) => iso(addDays(today(), i)));
  const clsOn = d => classesOn(d, { clubId: view.club === 'all' ? null : view.club });
  const nextWithClasses = from => { for (let i = 0; i < 21; i++) { const d = iso(addDays(from, i)); const xs = clsOn(d).filter(c => !c.past); if (xs.length) return { d, c: xs[0] }; } return null; };

  function hero() {
    const up = upcoming().filter(b => pend.get(b.id) !== 'cancel'), b = up[0];
    if (b) {
      const more = up.length - 1;
      return `<button class="bk-next tap" data-act="bookings">
        <span class="bk-next-when"><b>${esc(b.time)}</b><span>${esc(untilText(b.date, b.time))}</span></span>
        <span class="bk-next-t"><b>${esc(b.kind === 'pt' ? 'Тренировка с тренером' : b.title)}</b>
          <span>${esc([b.trainer, club(b.clubId).short].filter(Boolean).join(', '))}${b.wait ? esc(`, ${waitLong(b.wait)}`) : b.kind === 'pt' ? ', ждёт подтверждения' : ''}</span>
          ${more ? `<em>${esc(`и ещё ${count(more, 'запись', 'записи', 'записей')}`)}</em>` : ''}</span>
        ${icon('right', 'row-ch')}</button>`;
    }
    if (view.seg === 'classes') {
      const t = today(), left = classesOn(t).filter(c => !c.past);
      if (left.length) return `<button class="bk-say" data-act="jump" data-d="${t}" data-key="${esc(left[0].key)}"><h2 class="t-title">${esc(typo(`Сегодня ${left.length === 1 ? 'ещё одно занятие' : `ещё ${count(left.length, 'занятие', 'занятия', 'занятий')}`}`))}<span> ${esc(typo(`Ближайшее в ${left[0].time}, ${left[0].title.toLowerCase()}`))}</span></h2></button>`;
      const nx = nextWithClasses(addDays(t, 1));
      return `<button class="bk-say" data-act="jump" data-d="${nx?.d || t}" data-key="${esc(nx?.c.key || '')}"><h2 class="t-title">Сегодня занятий больше нет${nx ? `<span> ${esc(typo(`${cap(whenDay(nx.d))} первое в ${nx.c.time}, ${nx.c.title.toLowerCase()}`))}</span>` : ''}</h2></button>`;
    }
    return `<div class="bk-say"><h2 class="t-title">Тренировка с тренером<span> ${esc(typo('Выберите своего, время согласуем'))}</span></h2></div>`;
  }

  function paintHero() { const h = $('[data-hero]', ctx.el); if (h) h.innerHTML = hero(); const n = upcoming().filter(b => pend.get(b.id) !== 'cancel').length, i = $('.bk-mine i', ctx.el); if (i) { i.textContent = n || ''; i.hidden = !n; } }

  function classesPanel() {
    const cs = clubsWithClasses(), mine = new Set(store.get().bookings.filter(b => pend.get(b.id) !== 'cancel').map(b => b.date));
    return `<div class="bk-stick" data-stick>
        <div class="bk-days" data-scroll data-days>${dayCells(days(), view.day, { has: d => clsOn(d).length > 0, dot: d => mine.has(d) })}</div>
        ${cs.length > 1 ? `<div class="chips bk-chips" data-scroll>${[{ id: 'all', short: 'Все' }, ...cs].map(c => `<button class="chip ${c.id === view.club ? 'is-on' : ''}" data-act="club" data-id="${c.id}">${esc(c.short)}</button>`).join('')}</div>` : ''}
      </div>
      <div data-list></div>`;
  }
  function listHTML() {
    const d = view.day, xs = clsOn(d); byKey = new Map(xs.map(c => [c.key, c]));
    const fl = freeLine(), guestLine = !classesFree() && fl ? `<p class="bk-free">${esc(typo(fl))} <button class="bk-link" data-act="buy">Выбрать абонемент</button></p>` : '';
    const head = `<div class="bk-dh"><h2 class="t-head">${esc(dayTitle(d))}</h2>${xs.length ? `<span>${esc(count(xs.length, 'занятие', 'занятия', 'занятий'))}</span>` : ''}</div>`;
    if (!xs.length) {
      const nx = nextWithClasses(addDays(d, 1));
      return `<div class="sec bk-listw">${head}<div class="bk-empty"><p class="t-call c-2">${esc(typo(view.club === 'all' ? 'В этот день групповых занятий в расписании нет.' : `В этот день в расписании клуба ${club(view.club).short} занятий нет.`))}</p>
        ${nx ? `<button class="btn btn-line" data-act="jump" data-d="${nx.d}">${esc(`Показать ${dayWord(nx.d) === 'Завтра' ? 'завтра' : fmt.wd(nx.d)}, ${fmt.day(nx.d)}`)}</button>` : ''}</div></div>`;
    }
    const allPast = xs.every(c => c.past), nx = allPast ? nextWithClasses(addDays(d, 1)) : null;
    const over = allPast ? `<div class="bk-empty bk-over"><p class="t-call c-2">${esc(typo(d === today() ? 'Занятия на сегодня закончились.' : 'Занятия этого дня прошли.'))}</p>${nx ? `<button class="btn btn-line" data-act="jump" data-d="${nx.d}">${esc(`Показать ${dayWord(nx.d) === 'Завтра' ? 'завтра' : fmt.wd(nx.d)}, ${fmt.day(nx.d)}`)}</button>` : ''}</div>` : '';
    return `<div class="sec bk-listw">${head}${guestLine}${over}
      ${(() => { const past = allPast ? [] : xs.filter(c => c.past), rest = allPast ? xs : xs.filter(c => !c.past);
        return `${past.length && !view.pastOpen ? `<button class="bk-past tap" data-act="past">${esc(`Уже прошло: ${count(past.length, 'занятие', 'занятия', 'занятий')}`)}${icon('down', 'row-ch')}</button>` : ''}<div class="bk-cls">${(view.pastOpen ? xs : rest).map(c => classRow(c, { showClub: view.club === 'all' })).join('')}</div>`; })()}
      <p class="bk-note">${esc(typo(DATA.SCHEDULE_NOTE || ''))}</p></div>`;
  }
  function paintList(anim) { const l = $('[data-list]', ctx.el); if (!l) return; l.innerHTML = listHTML(); if (anim) { l.classList.remove('rise'); void l.offsetWidth; l.firstElementChild?.classList.add('bk-in'); } }
  function paintDots() {
    const mine = new Set(store.get().bookings.filter(b => pend.get(b.id) !== 'cancel').map(b => b.date));
    $$('.bk-day', ctx.el).forEach(b => { $('i', b).classList.toggle('is-on', mine.has(b.dataset.d)); b.classList.toggle('is-none', !clsOn(b.dataset.d).length); });
  }
  function trainersPanel() {
    const tc = view.tclub;
    return `<div class="sec bk-th">${trainerChips(tc)}</div>
      <div class="sec" data-tgrid>${trainerGrid(trainersFor(tc))}</div>`;
  }
  function paintPanel(anim) {
    const p = $('[data-panel]', ctx.el); if (!p) return;
    painted = { seg: view.seg, day: view.day };
    p.innerHTML = view.seg === 'classes' ? classesPanel() : trainersPanel();
    if (view.seg === 'classes') { paintList(); requestAnimationFrame(() => centerDay($('[data-days]', ctx.el), true)); }
    if (anim) { p.classList.remove('bk-fade'); void p.offsetWidth; p.classList.add('bk-fade'); }
  }
  function paint() {
    lastSide = side();
    const n = upcoming().length;
    ctx.el.innerHTML = `<div class="scroll bk" style="padding-top:var(--sat)">
      <header class="bk-top"><h1 class="t-title2">Запись</h1><span class="bar-sp"></span>
        <button class="bk-mine" data-act="bookings">${icon('calendar-check')}<span>Мои записи</span><i ${n ? '' : 'hidden'}>${n || ''}</i></button></header>
      <div class="bk-hero" data-hero>${hero()}</div>
      ${women() && hasClasses() ? `<div class="sec bk-segw"><div data-seg></div></div>` : ''}
      <div data-panel></div>
    </div>`;
    const sh = $('[data-seg]', ctx.el);
    if (sh) segCtl = segmented(sh, [{ id: 'classes', label: 'Занятия' }, { id: 'trainers', label: 'Тренеры' }], view.seg, v => { UI.seg = v; saveUI(); paintPanel(true); paintHero(); });
    paintPanel();
    const sc = $('.scroll', ctx.el);
    sc.addEventListener('scroll', () => { const s = $('[data-stick]', ctx.el); if (s) s.classList.toggle('is-stuck', s.getBoundingClientRect().top <= sc.getBoundingClientRect().top + 1 && sc.scrollTop > 40); }, { passive: true });
  }
  function selectDay(d, { scrollTo } = {}) {
    UI.day = d; view.pastOpen = false; saveUI(); haptic('select'); painted.day = d;
    $$('.bk-day', ctx.el).forEach(b => b.classList.toggle('is-on', b.dataset.d === d));
    centerDay($('[data-days]', ctx.el), false, mref);
    paintList(true);
    const sc = $('.scroll', ctx.el), stick = $('[data-stick]', ctx.el);
    if (stick && sc.scrollTop > stick.offsetTop) sc.scrollTo({ top: stick.offsetTop, behavior: 'smooth' });
    if (scrollTo) requestAnimationFrame(() => { const r = $(`[data-row="${CSS.escape(scrollTo)}"]`, ctx.el); if (r) { const y = r.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - 200; sc.scrollTo({ top: Math.max(0, y), behavior: 'smooth' }); r.classList.add('is-flash'); setTimeout(() => r.classList.remove('is-flash'), 1400); } });
  }

  /** вид поменяли снаружи (из «Моих записей»): сегмент и день */
  let painted = { seg: null, day: null };
  function sync() {
    if (side() !== lastSide) { paint(); return true; }
    if (painted.seg !== view.seg || (view.seg === 'classes' && painted.day !== view.day)) { segCtl?.set(view.seg); paintPanel(); paintHero(); return true; }
    return false;
  }
  paint();
  const update = () => {
    if (side() !== lastSide) return paint();
    paintHero();
    if (view.seg === 'classes') { paintDots(); const sc = $('.scroll', ctx.el), y = sc?.scrollTop; paintList(); if (sc) sc.scrollTop = y; }
  };
  const off = store.sub(() => { if (shown) update(); else dirty = true; });
  const tick = setInterval(() => { if (shown && document.visibilityState === 'visible') paintHero(); }, 60000);
  ctx.acts({
    bookings: b => openBookings(b),
    buy: () => go('buy'),
    day: b => { if (b.classList.contains('is-on')) return; selectDay(b.dataset.d); },
    jump: b => { if (UI.seg !== 'classes' && segCtl) { UI.seg = 'classes'; segCtl.set('classes'); paintPanel(); } $$('.bk-day', ctx.el).length && selectDay(b.dataset.d, { scrollTo: b.dataset.key }); },
    club: b => { if (b.classList.contains('is-on')) return; UI.club = b.dataset.id; saveUI(); haptic('select'); $$('[data-act="club"]', ctx.el).forEach(x => x.classList.toggle('is-on', x === b)); paintDots(); paintList(true); },
    tclub: b => { if (b.classList.contains('is-on')) return; UI.tclub = b.dataset.id; saveUI(); haptic('select'); $$('[data-act="tclub"]', ctx.el).forEach(x => x.classList.toggle('is-on', x === b)); const g = $('[data-tgrid]', ctx.el); g.innerHTML = trainerGrid(trainersFor(b.dataset.id)); g.classList.remove('bk-fade'); void g.offsetWidth; g.classList.add('bk-fade'); },
    cl: b => tapClass(byKey.get(b.dataset.key)),
    trainer: openTrainer,
    ptof: b => { const t = trainer(b.dataset.id); if (t) openPT(t); },
    past: () => { view.pastOpen = true; haptic('select'); paintList(); },
  });
  return {
    show() { shown = true; segCtl?.relayout(); if (!sync() && dirty) update(); dirty = false; },
    hide() { shown = false; },
    again() { if (!sync() && view.seg === 'classes' && view.day !== today()) selectDay(today()); },
    destroy() { off(); clearInterval(tick); },
  };
});

/* ───────── все тренеры клуба (из клуба, с главного экрана) ───────── */
screen('trainers', ctx => {
  const cs = trainerClubs();
  let sel = cs.some(c => c.id === ctx.params.clubId) ? ctx.params.clubId : (cs.some(c => c.id === myClub().id) ? myClub().id : cs[0]?.id);
  ctx.el.innerHTML = page({ title: 'Тренеры', body: `<div class="sec bk-th" style="margin-top:0">${trainerChips(sel)}</div><div class="sec" data-tgrid>${trainerGrid(trainersFor(sel))}</div>` });
  chrome(ctx);
  ctx.acts({
    tclub: b => { if (b.classList.contains('is-on')) return; sel = b.dataset.id; haptic('select'); $$('[data-act="tclub"]', ctx.el).forEach(x => x.classList.toggle('is-on', x === b)); const g = $('[data-tgrid]', ctx.el); g.innerHTML = trainerGrid(trainersFor(sel)); g.classList.remove('bk-fade'); void g.offsetWidth; g.classList.add('bk-fade'); },
    trainer: openTrainer,
    ptof: b => { const t = trainer(b.dataset.id); if (t) openPT(t); },
  });
  return {};
});
route('trainers', arg => nav.push('trainers', { clubId: arg }));

/* ───────── тренер ───────── */
function firstFree(tid, from = 0, n = 7) { for (let i = from; i < n; i++) { const d = iso(addDays(today(), i)), xs = ptSlots(tid, d).filter(s => s.free); if (xs.length) return { d, xs }; } return null; }
/** Групповые занятия, которые ведёт тренер (по имени в расписании своего клуба, только если имя в клубе одно) */
function classesBy(t) {
  if (t.side !== 'women' || side() !== 'women') return [];
  const same = trainersFor(t.clubId).filter(x => x.name === t.name).length; if (same !== 1) return [];
  const out = []; for (let i = 0; i < 7 && out.length < 3; i++) out.push(...classesOn(addDays(today(), i), { clubId: t.clubId }).filter(c => !c.past && c.trainer === t.name));
  return out.slice(0, 3);
}
screen('trainer', ctx => {
  const t = trainer(ctx.params.id);
  if (!t) { ctx.el.innerHTML = page({ title: 'Тренер', body: `<div class="sec"><p class="t-call c-2">Этого тренера больше нет в списке клуба.</p><button class="btn btn-line" data-act="all" style="margin-top:16px">Все тренеры</button></div>` }); ctx.acts({ all: () => go('trainers') }); return {}; }
  const c = club(t.clubId);
  let byKey = new Map();
  const mineBlock = () => {
    const bs = upcoming().filter(b => b.kind === 'pt' && b.trainerId === t.id && pend.get(b.id) !== 'cancel');
    if (!bs.length) return '';
    return `<div class="sec"><div class="sec-h"><h2 class="t-head">Ваши заявки</h2></div>${group(bs.map(b => row({ ic: 'clock', title: `${dayTitle(b.date)}, ${b.time}`, sub: 'Ждёт подтверждения тренера', act: 'bk', chev: true, data: `data-id="${esc(b.id)}"` })))}</div>`;
  };
  const slotsBlock = () => {
    const f = firstFree(t.id); if (!f) return '';
    return `<div class="sec"><div class="sec-h"><h2 class="t-head">Свободное время</h2><span class="t-foot c-2">${esc(dayTitle(f.d).toLowerCase())}</span></div>
      <div class="bk-quick" data-scroll>${f.xs.slice(0, 8).map(s => `<button class="bk-slot" data-act="slot" data-d="${f.d}" data-t="${s.time}">${s.time}</button>`).join('')}<button class="bk-slot is-more" data-act="pt">Другой день</button></div></div>`;
  };
  const groupBlock = () => {
    const xs = classesBy(t); xs.forEach(x => byKey.set(x.key, x));
    if (!xs.length) return '';
    return `<div class="sec"><div class="sec-h"><h2 class="t-head">Групповые занятия</h2></div><div class="bk-cls">${xs.map(x => classRow({ ...x, trainer: dayTitle(x.date) }, { showClub: false })).join('')}</div></div>`;
  };
  const specs = (t.specializations || []).filter(Boolean);
  const body = `
    <div class="tr-top"><span class="tr-ph">${photo(t.photo, t.name, '', false)}</span></div>
    <div class="large tr-name"><h1 class="t-title">${esc(t.name)}</h1><p class="t-call c-2">${esc(typo(t.role || ''))}</p></div>
    <div class="sec" style="margin-top:6px">${group([
      row({ ic: 'pin', title: c.short, sub: hallName(t.clubId, t.hallId) ? cap(hallName(t.clubId, t.hallId)) + ', ' + c.address : c.address, act: 'club', chev: true }),
      t.experience ? row({ ic: 'hourglass', title: cap(expShort(t)) }) : '',
      t.titles ? row({ ic: 'medal', title: typo(t.titles) }) : '',
    ].filter(Boolean))}</div>
    <div data-mine>${mineBlock()}</div>
    <div data-slots>${slotsBlock()}</div>
    ${specs.length ? `<div class="sec"><div class="sec-h"><h2 class="t-head">С чем работает</h2></div><div class="tr-tags">${specs.map(s => `<span>${esc(typo(s))}</span>`).join('')}</div></div>` : ''}
    <div data-group>${groupBlock()}</div>
    ${t.education ? `<div class="sec"><div class="sec-h"><h2 class="t-head">Образование</h2></div><p class="t-body c-2 tr-text">${esc(typo(t.education))}</p></div>` : ''}
    ${t.about ? `<div class="sec"><div class="sec-h"><h2 class="t-head">О себе</h2></div><p class="t-body c-2 tr-text">${esc(typo(t.about))}</p></div>` : ''}`;
  ctx.el.innerHTML = page({ title: '', body, foot: `<button class="btn btn-y" data-act="pt">${icon('calendar-plus')}Записаться на тренировку</button>` });
  ctx.el.classList.add('has-foot');
  ctx.title(t.name); chrome(ctx);
  const off = store.sub(() => { $('[data-mine]', ctx.el).innerHTML = mineBlock(); $('[data-slots]', ctx.el).innerHTML = slotsBlock(); byKey = new Map(); $('[data-group]', ctx.el).innerHTML = groupBlock(); });
  ctx.acts({
    pt: () => openPT(t),
    slot: b => openPT(t, { date: b.dataset.d, time: b.dataset.t }),
    club: () => go('club:' + t.clubId),
    bk: b => { const x = store.get().bookings.find(y => y.id === b.dataset.id); if (x) bookingMenu(x); },
    cl: b => tapClass(byKey.get(b.dataset.key)),
  });
  return { destroy() { off(); } };
});

/* ───────── лист «Записаться на тренировку»: день, час, заявка, подтверждение ───────── */
export function openPT(t, preset) {
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(today(), i)));
  const ff = firstFree(t.id);
  const d0 = preset?.date || ptDraft[t.id]?.date;
  const st = { date: d0 && days.includes(d0) ? d0 : (ff?.d || days[0]), time: preset?.time || ptDraft[t.id]?.time || null, busy: false, done: false };
  let offNet = null;
  const s = openSheet({
    detents: ['auto'], className: 'bk-pt',
    render(ctx) {
      const paint = () => {
        if (st.done) return;
        const slots = ptSlots(t.id, st.date), free = slots.filter(x => x.free);
        if (st.time && !free.some(x => x.time === st.time)) st.time = null;
        const parts = [['Утро', x => +x.time.slice(0, 2) < 12], ['День', x => { const h = +x.time.slice(0, 2); return h >= 12 && h < 17; }], ['Вечер', x => +x.time.slice(0, 2) >= 17]];
        const grid = slots.length ? parts.map(([name, f]) => { const xs = slots.filter(f); return xs.length ? `<div class="bk-part"><h3>${name}</h3><div class="bk-slots">${xs.map(x => `<button class="bk-slot ${x.free ? '' : 'is-busy'} ${x.time === st.time ? 'is-on' : ''}" data-act="time" data-t="${x.time}" ${x.free ? '' : 'aria-disabled="true"'}>${x.time}</button>`).join('')}</div></div>` : ''; }).join('')
          : `<p class="t-call c-2 bk-noslot">${esc(typo('В этот день свободного времени нет. Выберите другой день.'))}</p>`;
        const off = !online();
        ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Когда вам удобно</h2><p class="t-foot c-2" style="margin-top:4px">${esc(`${t.name}, ${club(t.clubId).short}, ${hallName(t.clubId, t.hallId)}`)}</p></div>
          <div class="sheet-body">
            <div class="bk-days bk-days-s" data-scroll data-days>${dayCells(days, st.date, { has: d => ptSlots(t.id, d).some(x => x.free) })}</div>
            ${grid}
          </div>
          <div class="sheet-foot">
            <div class="bk-pick"><b>${st.time ? esc(`${dayTitle(st.date)}, ${st.time}`) : 'Выберите время'}</b><span>${esc(typo(off ? 'Нет сети. Выбор сохранили: отправьте заявку, когда сеть появится' : 'Стоимость назовёт тренер, когда подтвердит время'))}</span></div>
            <button class="btn btn-y" data-act="send" ${st.time && !st.busy && !off ? '' : 'disabled'}>${st.busy ? 'Отправляем' : 'Отправить заявку'}</button>
          </div>`;
        requestAnimationFrame(() => centerDay($('[data-days]', ctx.el), true));
      };
      const done = () => {
        ctx.el.innerHTML = `<div class="sheet-body bk-done">
            <span class="bk-done-ic">${icon('check')}</span>
            <h2 class="t-title2">Заявка у тренера</h2>
            <p class="bk-done-when">${esc(`${dayTitle(st.date)}, ${st.time}`)}</p>
            <p class="t-call c-2">${esc(typo(`${t.name} посмотрит заявку, подтвердит время и назовёт стоимость. Ответ придёт в уведомления. Запись уже видна в «Моих записях» и на главном экране.`))}</p>
          </div>
          <div class="sheet-foot"><button class="btn btn-y" data-act="ok">Готово</button><button class="btn btn-quiet" data-act="mine">Мои записи</button></div>`;
      };
      paint();
      acts(ctx.el, {
        day: b => { if (b.classList.contains('is-on')) return; haptic('select'); st.date = b.dataset.d; st.time = null; ptDraft[t.id] = { date: st.date, time: null }; const sl = $('[data-days]', ctx.el)?.scrollLeft; paint(); const ds = $('[data-days]', ctx.el); if (ds) { ds.scrollLeft = sl; requestAnimationFrame(() => centerDay(ds, false, {})); } ctx.refresh(); },
        time: b => { if (b.getAttribute('aria-disabled') === 'true') { haptic('warning'); return; } haptic('select'); st.time = b.dataset.t; ptDraft[t.id] = { date: st.date, time: st.time }; const sl = $('[data-days]', ctx.el)?.scrollLeft, bs = $('.sheet-body', ctx.el)?.scrollTop; paint(); const ds = $('[data-days]', ctx.el); if (ds) requestAnimationFrame(() => { ds.scrollLeft = sl; }); const bb = $('.sheet-body', ctx.el); if (bb) bb.scrollTop = bs; },
        send: async () => {
          if (!st.time || st.busy) return;
          if (!online()) { haptic('warning'); paint(); return; }
          st.busy = true; paint();
          await backend.bookPT({ trainer: t, date: st.date, time: st.time });
          delete ptDraft[t.id];
          st.busy = false; st.done = true; haptic('success'); done(); ctx.refresh();
        },
        ok: () => ctx.close('done'),
        mine: () => { ctx.close('mine'); setTimeout(() => openBookings($('.foot .btn-y', nav.top()?.el || document)), 160); },
      });
      const net = () => { if (!st.done) { const bs = $('.sheet-body', ctx.el)?.scrollTop; paint(); const bb = $('.sheet-body', ctx.el); if (bb) bb.scrollTop = bs; } };
      addEventListener('online', net); addEventListener('offline', net);
      offNet = () => { removeEventListener('online', net); removeEventListener('offline', net); };
      return () => offNet?.();
    },
  });
  return s;
}

/* ───────── мои записи ───────── */
screen('bookings', ctx => {
  const body = () => {
    const bs = upcoming().filter(b => pend.get(b.id) !== 'cancel');
    if (!bs.length) {
      const cls = classesSide();
      return `<div class="sec bk-none"><span class="bk-none-ic">${icon('calendar')}</span>
        <h2 class="t-title2">Записей пока нет</h2>
        <p class="t-call c-2">${esc(typo(cls ? 'Здесь появятся групповые занятия и тренировки с тренером, на которые вы записались. Отсюда их можно отменить, добавить в календарь и построить маршрут до клуба.' : 'Здесь появятся тренировки с тренером, на которые вы оставили заявку. Отсюда их можно отменить, добавить в календарь и построить маршрут до клуба.'))}</p>
        <div class="bk-none-b">${cls ? `<button class="btn btn-y" data-act="sched">Открыть расписание</button><button class="btn btn-quiet" data-act="trainers">Выбрать тренера</button>` : `<button class="btn btn-y" data-act="trainers">Выбрать тренера</button>`}</div></div>`;
    }
    const byDay = new Map(); bs.forEach(b => { if (!byDay.has(b.date)) byDay.set(b.date, []); byDay.get(b.date).push(b); });
    return [...byDay].map(([d, xs]) => `<div class="sec bk-bd"><div class="sec-h"><h2 class="t-head">${esc(dayTitle(d))}</h2>${d === today() ? `<span class="t-foot c-acc">${esc(`ближайшая ${untilText(d, xs[0].time)}`)}</span>` : ''}</div>
      <div class="bk-bl">${xs.map(b => {
        const stTxt = b.kind === 'pt' ? 'ждёт подтверждения' : b.wait ? waitLong(b.wait) : 'вы записаны';
        return `<div class="bk-sw" data-id="${esc(b.id)}"><button class="bk-sw-x" data-act="cancel" data-id="${esc(b.id)}" tabindex="-1">${icon('x-circle')}<span>Отменить</span></button>
          <div class="bk-b" data-act="menu" data-id="${esc(b.id)}">
            <span class="bk-cl-time"><b>${esc(b.time)}</b><span>${b.durationMin || 60} мин</span></span>
            <span class="bk-cl-main"><b>${esc(b.kind === 'pt' ? 'Тренировка с тренером' : b.title)}</b><span>${esc([b.trainer, club(b.clubId).short].filter(Boolean).join(', '))}</span><em class="${b.wait ? 'is-wait' : b.kind === 'pt' ? 'is-pend' : 'is-ok'}">${b.wait || b.kind === 'pt' ? '' : icon('check')}${esc(stTxt)}</em></span>
            <button class="bk-b-go" data-act="route" data-id="${esc(b.clubId)}" aria-label="Как добраться">${icon('nav')}</button>
          </div></div>`;
      }).join('')}</div></div>`).join('') + `<p class="sec bk-hint">${esc(typo('Чтобы отменить, потяните запись влево или коснитесь её.'))}</p>`;
  };
  ctx.el.innerHTML = page({ title: 'Мои записи', body: `<div data-body>${body()}</div>` });
  chrome(ctx);
  let opened = null;
  const closeOpen = () => { if (opened) { opened.m.to(0, 'snap'); opened.el.classList.remove('is-open'); opened = null; } };
  function wire() {
    $$('.bk-sw', ctx.el).forEach(w => {
      const card = $('.bk-b', w), m = motion(0, v => { card.style.transform = `translate3d(${v}px,0,0)`; w.style.setProperty('--sw', Math.min(1, -v / 96).toFixed(3)); });
      const rec = { el: w, m }; let x0 = 0;
      pan(card, {
        axis: 'x',
        lock: (dx, dy) => Math.abs(dx) > Math.abs(dy) * 1.2,
        start() { if (opened && opened !== rec) closeOpen(); x0 = m.value; m.stop(); w.classList.add('is-drag'); },
        move(i) { let v = x0 + i.dx; if (v > 0) v = v * .2; if (v < -96) v = -96 + (v + 96) * .35; m.set(v); },
        end(i) {
          w.classList.remove('is-drag');
          const to = m.value + i.vx * .12;
          if (to < -150) { haptic('medium'); m.to(-w.offsetWidth, 'flick', { velocity: i.vx }); const b = store.get().bookings.find(x => x.id === w.dataset.id); if (b) cancelBooking(b); opened = null; return; }
          if (to < -48) { m.to(-96, 'follow', { velocity: i.vx }); w.classList.add('is-open'); opened = rec; haptic('select'); } else { m.to(0, 'follow', { velocity: i.vx }); w.classList.remove('is-open'); if (opened === rec) opened = null; }
        },
      });
    });
  }
  const repaint = () => { opened = null; const sc = ctx.scroller(), y = sc.scrollTop; $('[data-body]', ctx.el).innerHTML = body(); sc.scrollTop = y; wire(); };
  wire();
  const off = store.sub(repaint);
  ctx.acts({
    menu: b => { if (opened) return closeOpen(); const x = store.get().bookings.find(y => y.id === b.dataset.id); if (x) bookingMenu(x); },
    cancel: b => { const x = store.get().bookings.find(y => y.id === b.dataset.id); opened = null; if (x) cancelBooking(x); },
    route: b => go('club:' + b.dataset.id),
    sched: () => { UI.seg = 'classes'; UI.day = today(); saveUI(); go('book'); },
    trainers: () => { if (side() === 'women' && hasClasses()) { UI.seg = 'trainers'; saveUI(); go('book'); } else go('trainers'); },
  });
  return { destroy() { off(); } };
});
