// «Абонемент» как счёт: остаток (дни) на линии времени, запас (пауза, гости, коктейли), история.
// Любая операция сначала показывает, что изменится, датами: лист паузы, возврат с паузы, гость, коктейль.
// Листы открываются отовсюду по имени: go('freeze'), go('unfreeze'), go('guest'), go('cocktail').
import { screen, nav } from '../core/nav.js';
import { route, go } from './routes.js';
import { page, icon, row, group, clubCard, countUp, photo } from '../core/ui.js';
import { $, $$, esc, num, rub, count, plural, typo, fmt, iso, addDays, daysBetween, toDate, cap, acts } from '../core/dom.js';
import { openSheet, actionSheet, toast } from '../core/sheet.js';
import { scrub } from '../core/gesture.js';
import { haptic, share, online } from '../core/platform.js';
import { store, me, side, membership, myClub, club, hallLabel, hallOf, includedNames, payments, now, today, DATA, wdOf, singleFor, clubHero, tariff, monthsWord } from '../data/model.js';
import * as backend from '../data/backend.mock.js';

const days = n => plural(n, 'день', 'дня', 'дней');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const BON = DATA.INCLUDED?.bonuses || {};
/** «Гостевые посещения: разовые визиты…» → «Гостевые посещения. Разовые визиты…» (текст клуба как есть) */
const bonusText = k => { const s = BON[k]; if (!s) return ''; const i = s.indexOf(': '); return i < 0 ? s : `${s.slice(0, i)}. ${cap(s.slice(i + 2))}`; };
/** 12 по 25 декабря / 28 декабря по 3 января */
const span = (a, b) => { const x = toDate(a), y = toDate(b); return x.getMonth() === y.getMonth() && x.getFullYear() === y.getFullYear() ? `${x.getDate()} по ${fmt.day(y)}` : `${fmt.day(x)} по ${fmt.day(y)}`; };
/** дата конца абонемента: год пишем, только если он не текущий и это важно для сравнения */
const endDay = (d, other) => (other && toDate(d).getFullYear() !== toDate(other).getFullYear() ? fmt.dayY(d) : fmt.day(d));

/** Изменения идут через сервер: без сети смотреть можно, менять — нет */
export function needNet() {
  if (online()) return true;
  haptic('warning');
  toast('Нет сети. Изменить получится, когда связь вернётся', { icon: icon('offline'), ms: 3200 });
  return false;
}
/** Кнопка показывает ход, пока ждём ответа; второе нажатие в это время ничего не делает */
export async function busy(btn, fn) {
  if (btn?.classList.contains('is-busy')) return;
  btn?.classList.add('is-busy'); btn?.setAttribute('aria-busy', 'true');
  try { return await fn(); } finally { btn?.classList.remove('is-busy'); btn?.removeAttribute('aria-busy'); }
}

/* ───────── паузы на линии времени ───────── */
/** Отрезки пауз [{from, to, live}]: прошлые — из истории абонемента, текущая или будущая — точными датами */
function freezeSpans(m) {
  const log = m.log || [], out = [], re = /^Заморозка на (\d+)/;
  let last = -1; log.forEach((l, i) => { if (re.test(l.what)) last = i; });
  log.forEach((l, i) => {
    const k = re.exec(l.what); if (!k) return;
    if (i === last && m.frozen) { out.push({ from: m.frozen.from, to: m.frozen.to, live: true }); return; }
    let from = l.t, to = iso(addDays(l.t, +k[1]));
    const un = log.slice(i + 1).find(x => x.what === 'Разморозка');
    if (un && un.t < to) to = un.t;
    if (to > from) out.push({ from, to });
  });
  return out;
}

/** Срок как линия времени: начало, сегодня (жёлтая точка), конец; пауза — отрезок другого вида. Палец показывает дату. */
function timelineHtml(m) {
  const s = m.start, e = m.end, total = Math.max(1, daysBetween(s, e)), t = today();
  const pos = d => clamp(daysBetween(s, d) / total, 0, 1) * 100;
  const fz = freezeSpans(m);
  const passed = clamp(daysBetween(s, t), 0, total), left = m.left;
  const legL = m.state === 'planned' ? `начнётся через ${count(daysBetween(t, s), 'день', 'дня', 'дней')}` : `прошло ${count(passed, 'день', 'дня', 'дней')}`;
  const legR = m.state === 'expired' ? 'срок вышел' : '';
  return `<div class="tl" data-tl>
    <div class="tl-tip" data-tip><b>${m.state === 'planned' ? 'Сегодня' : 'Сегодня'}</b><span>${esc(fmt.day(t))}</span></div>
    <div class="tl-track">
      <i class="tl-past" style="width:${pos(t).toFixed(2)}%"></i>
      ${fz.map(f => `<i class="tl-frz ${f.live ? 'is-live' : ''}" style="left:${pos(f.from).toFixed(2)}%;width:${Math.max(.8, pos(f.to) - pos(f.from)).toFixed(2)}%"></i>`).join('')}
      <i class="tl-now" data-now style="left:${pos(t).toFixed(2)}%"></i>
      <i class="tl-cur" data-cur></i>
    </div>
    <div class="tl-x"><span>с ${esc(fmt.short(s))} ${toDate(s).getFullYear()}</span><span>до ${esc(fmt.short(e))} ${toDate(e).getFullYear()}</span></div>
    <div class="tl-leg"><span>${esc(legL)}</span>${fz.length ? `<span class="tl-leg-f"><i></i>пауза</span>` : ''}${legR ? `<span>${esc(legR)}</span>` : ''}</div>
  </div>`;
}
function wireTimeline(root, m, ctx) {
  const tl = $('[data-tl]', root); if (!tl) return () => {};
  const tip = $('[data-tip]', tl), track = $('.tl-track', tl), cur = $('[data-cur]', tl);
  const s = m.start, total = Math.max(1, daysBetween(s, m.end)), t = today(), fz = freezeSpans(m);
  const place = frac => {
    const W = track.clientWidth, w = tip.offsetWidth, x = frac * W;
    tip.style.transform = `translate3d(${clamp(x - w / 2, 0, Math.max(0, W - w)).toFixed(1)}px,0,0)`;
  };
  const say = d => {
    const k = daysBetween(s, d), f = fz.find(x => d >= x.from && d < x.to);
    if (d === t) return ['Сегодня', f ? 'на паузе' : fmt.day(d)];
    if (f) return [fmt.day(d), 'пауза'];
    if (d < s) return [fmt.day(d), 'ещё не начался'];
    if (d >= m.end) return [fmt.day(d), 'срок вышел'];
    if (d < t) return [fmt.day(d), `${k + 1}-й день`];
    const n = daysBetween(d, m.end); return [fmt.day(d), `осталось ${count(n, 'день', 'дня', 'дней')}`];
  };
  const show = (d, frac) => { const [a, b] = say(d); tip.innerHTML = `<b>${esc(a)}</b><span>${esc(b)}</span>`; place(frac); };
  const nowFrac = clamp(daysBetween(s, t) / total, 0, 1);
  requestAnimationFrame(() => show(t, nowFrac));
  let lastD = null;
  const off = scrub(tl, {
    start() { tl.classList.add('is-scrub'); },
    move(frac) {
      const d = iso(addDays(s, Math.round(frac * total)));
      cur.style.left = (clamp(daysBetween(s, d) / total, 0, 1) * 100).toFixed(2) + '%';
      if (d !== lastD) { if (lastD && toDate(d).getDate() === 1) haptic('select'); if (d === t) haptic('select'); lastD = d; show(d, frac); }
    },
    end() { tl.classList.remove('is-scrub'); lastD = null; show(t, nowFrac); },
  });
  const onR = () => place(nowFrac); addEventListener('resize', onR);
  return () => { off(); removeEventListener('resize', onR); };
}

/* ───────── запас: пауза, гости, коктейли ───────── */
function pocket({ ic, title, n, total, unit, btn, act, note, off }) {
  const pct = total ? clamp(n / total, 0, 1) : 0;
  return `<div class="pk ${off ? 'is-off' : ''}">
    <span class="pk-ic">${icon(ic)}</span>
    <div class="pk-main">
      <div class="pk-top"><b class="pk-t">${esc(title)}</b><span class="pk-n"><b>${num(n)}</b> ${esc(total ? `из ${num(total)}${unit ? ' ' + unit(total) : ''}` : unit ? unit(n) : '')}</span></div>
      ${total ? `<i class="pk-bar"><i style="transform:scaleX(${pct.toFixed(3)})"></i></i>` : ''}
      ${note ? `<p class="pk-note">${esc(typo(note))}</p>` : ''}
    </div>
    ${btn ? `<button class="btn btn-s pk-btn" data-act="${act}">${esc(btn)}</button>` : ''}
  </div>`;
}
function pocketsHtml(m) {
  const fr = m.frozenNow ? pocket({ ic: 'snow', title: 'Пауза', n: m.freezeLeft, total: m.freezeTotal, unit: days, text: 'Срок сдвигается на дни паузы', note: `Сейчас абонемент на паузе по ${fmt.day(addDays(m.frozen.to, -1))}.`, btn: 'Вернуться', act: 'unfreeze' })
    : m.freezePlanned ? pocket({ ic: 'snow', title: 'Пауза', n: m.freezeLeft, total: m.freezeTotal, unit: days, text: 'Срок сдвигается на дни паузы', note: `Пауза запланирована с ${span(m.frozen.from, addDays(m.frozen.to, -1))}.`, btn: 'Изменить', act: 'unfreeze' })
    : pocket({ ic: 'snow', title: 'Пауза', n: m.freezeLeft, total: m.freezeTotal, unit: days, text: 'Срок сдвигается на дни паузы', btn: m.freezeLeft ? 'Поставить' : '', act: 'freeze', note: m.freezeTotal && !m.freezeLeft ? 'Дни паузы закончились. Новые добавятся, когда продлите абонемент.' : !m.freezeTotal ? 'В этом абонементе паузы нет.' : '', off: !m.freezeLeft });
  const gs = store.get().guests.filter(g => g.status === 'sent').length;
  const gu = pocket({ ic: 'user-plus', title: 'Гостевые визиты', n: m.guestLeft, total: m.guestTotal, unit: null, text: bonusText('guestVisits'), btn: m.guestLeft ? 'Позвать' : store.get().guests.length ? 'Гости' : '', act: 'guest', note: gs ? `Ждём ${count(gs, 'гостя', 'гостей', 'гостей')}.` : !m.guestTotal ? 'В этом абонементе гостевых визитов нет.' : !m.guestLeft ? 'Гостевые визиты закончились.' : '', off: !m.guestLeft });
  const ck = pocket({ ic: 'glass', title: 'Коктейли', n: m.cocktailsLeft, total: m.cocktailsTotal, unit: null, text: bonusText('cocktails'), btn: m.cocktailsLeft ? 'Показать' : '', act: 'cocktail', note: !m.cocktailsTotal ? 'В этом абонементе коктейлей нет.' : !m.cocktailsLeft ? 'Коктейли закончились.' : '', off: !m.cocktailsLeft });
  return `<div class="pks">${fr}${gu}${ck}</div>`;
}

/* ───────── история: события абонемента и платежи одной лентой ───────── */
function historyRows(m) {
  const ps = payments().filter(p => p.kind === 'buy' || p.kind === 'renew');
  const used = new Set();
  const rows = (m.log || []).map(l => {
    const k = /^Заморозка на (\d+)/.exec(l.what);
    if (l.what === 'Куплен' || l.what === 'Продлён') {
      const kind = l.what === 'Куплен' ? 'buy' : 'renew', p = ps.find(x => !used.has(x.id) && x.kind === kind && iso(x.t) === l.t) || ps.find(x => !used.has(x.id) && x.kind === kind);
      if (p) used.add(p.id);
      return { t: l.t, ic: kind === 'buy' ? 'receipt' : 'refresh', title: kind === 'buy' ? 'Абонемент куплен' : 'Абонемент продлён', sub: [fmt.dayY(l.t), p?.title?.replace(/^Абонемент /, '').replace(/^Продление /, '')].filter(Boolean).join(', '), value: p ? rub(p.amount) : '' };
    }
    if (k) return { t: l.t, ic: 'snow', title: `Пауза на ${count(+k[1], 'день', 'дня', 'дней')}`, sub: fmt.dayY(l.t), value: '' };
    if (l.what === 'Разморозка') return { t: l.t, ic: 'play', title: 'Вернулись с паузы', sub: fmt.dayY(l.t), value: '' };
    return { t: l.t, ic: 'info', title: l.what, sub: fmt.dayY(l.t), value: '' };
  });
  return rows.map((r, i) => ({ ...r, i })).sort((a, b) => b.t.localeCompare(a.t) || b.i - a.i);
}

/* ───────── фраза о состоянии ───────── */
function sayOf(m) {
  if (m.state === 'expired') return [`Абонемент закончился ${fmt.day(m.end)}`, 'Продлите, и пропуск заработает сразу'];
  if (m.state === 'frozen') { const last = addDays(m.frozen.to, -1); return [`Абонемент на паузе по ${fmt.day(last)}`, `Срок сдвинулся на ${count(m.frozen.days, 'день', 'дня', 'дней')}. Вернуться можно раньше, неиспользованные дни вернутся в запас`]; }
  if (m.state === 'planned') return [`Абонемент начнётся ${fmt.day(m.start)}`, 'До этого дня пропуск не откроет дверь'];
  if (m.freezePlanned) return [`Пауза начнётся ${fmt.day(m.frozen.from)}`, `С ${span(m.frozen.from, addDays(m.frozen.to, -1))} пропуск не будет работать, абонемент закончится ${fmt.day(m.end)}`];
  if (m.state === 'soon') return [m.left === 1 ? 'Абонемент заканчивается завтра' : `Абонемент заканчивается через ${count(m.left, 'день', 'дня', 'дней')}`, `Продлите сейчас: новый срок начнётся ${fmt.day(m.end)}, сразу после текущего`];
  if (m.left <= 30) return [`Осталось ${count(m.left, 'день', 'дня', 'дней')}`, `Продлите заранее: новый срок начнётся ${fmt.day(m.end)}, дни не пропадут`];
  return ['', ''];
}

function cardOf(m) {
  const u = me() || {}, line = `${m.club.short}, ${hallLabel(m.clubId).toLowerCase()}`;
  const note = m.state === 'frozen' ? `на паузе по ${fmt.day(addDays(m.frozen.to, -1))}` : m.state === 'expired' ? `закончился ${fmt.day(m.end)}` : m.state === 'planned' ? `с ${fmt.day(m.start)}` : `до ${fmt.dayY(m.end)}`;
  return clubCard({ kind: 'black', name: u.name || '', line, big: m.state === 'expired' ? '' : String(m.left), unit: m.state === 'expired' ? '' : days(m.left), note, act: 'pass', state: m.state });
}

function includedHtml(clubId, open) {
  const xs = includedNames(clubId); if (!xs.length) return '';
  const shown = open ? xs : xs.slice(0, 5), rest = xs.length - shown.length;
  return `<section class="sec"><div class="sec-h"><h2 class="t-head">Что входит</h2></div>
    <div class="group inc">${shown.map(n => `<div class="inc-r">${icon('check', 'inc-ic')}<span>${esc(n)}</span></div>`).join('')}
    ${rest > 0 ? `<button class="inc-more" data-act="incMore">Ещё ${count(rest, 'пункт', 'пункта', 'пунктов')}${icon('down', 'inc-ch')}</button>` : ''}</div></section>`;
}

function render(ctx, st) {
  const m = membership(), sc = ctx.el.querySelector('.scroll'), keep = sc ? sc.scrollTop : 0;
  st.offTl?.(); st.offTl = null;
  if (!m) {
    const c = myClub(), sg = singleFor(c.id);
    ctx.el.innerHTML = page({
      title: 'Абонемент', large: false,
      body: `<div class="mb ${st.first ? 'rise' : ''}">
        <div class="sec mb-card">${clubCard({ kind: 'ghost', name: 'Абонемента пока нет', line: 'Карта появится здесь сразу после оплаты', act: 'buy' })}</div>
        <div class="sec mb-say"><h1 class="t-title2">${esc(typo('Абонемент оформляется здесь'))}<span> ${esc(typo('Выберите клуб и срок, оплатите, и пропуск заработает сразу'))}</span></h1></div>
        ${includedHtml(c.id, st.incOpen)}
      </div>`,
      foot: `<button class="btn btn-y" data-act="buy">Выбрать абонемент</button>${sg ? `<button class="btn btn-quiet" data-act="single">Разовое посещение, ${rub(sg.price)}</button>` : ''}`,
    });
    ctx.el.classList.add('has-foot');
    return;
  }
  const [t1, t2] = sayOf(m), urgent = m.state === 'expired' || m.left <= 30;
  const hist = historyRows(m);
  const actions = [
    !urgent && m.state !== 'expired' ? row({ ic: 'refresh', title: 'Продлить заранее', sub: tariff(m.tariffId) ? `Ещё ${monthsWord(m.months)} за ${rub(tariff(m.tariffId).price)}` : `Новый срок начнётся ${fmt.dayY(m.end)}`, act: 'renew', chev: true }) : '',
    row({ ic: 'swap', title: 'Передать другому человеку', sub: 'Через администратора клуба', act: 'transfer', chev: true }),
  ].filter(Boolean);
  ctx.el.innerHTML = page({
    title: 'Абонемент', large: false,
    body: `<div class="mb ${st.first ? 'rise' : ''}">
      <button class="sec mb-acc ${m.state === 'frozen' ? 'is-frozen' : ''}" data-act="pass" aria-label="Открыть пропуск">
        ${m.state === 'expired' ? `<b class="mb-acc-n is-word">Закончился</b>` : `<b class="mb-acc-n"><span data-days>${num(m.left)}</span><i>${days(m.left)} осталось</i></b>`}
        <span class="mb-acc-l">${esc(`${m.club.short}, ${hallLabel(m.clubId).toLowerCase()}`)}</span>
        <span class="mb-acc-l c-2">${esc(m.state === 'frozen' ? `действует до ${fmt.dayY(m.end)}` : m.state === 'expired' ? `срок вышел ${fmt.dayY(m.end)}` : m.state === 'planned' ? `начнётся ${fmt.dayY(m.start)}` : `действует до ${fmt.dayY(m.end)}`)}</span>
        <i class="mb-acc-qr">${icon('qr')}</i>
      </button>
      ${t1 ? `<div class="sec mb-say"><h1 class="t-title2">${esc(typo(t1))}<span> ${esc(typo(t2))}</span></h1></div>` : ''}
      <section class="sec">${timelineHtml(m)}</section>
      ${m.state !== 'expired' ? `<section class="sec"><div class="sec-h"><h2 class="t-head">В запасе</h2></div>${pocketsHtml(m)}</section>` : ''}
      <section class="sec">${group(actions)}</section>
      ${includedHtml(m.clubId, st.incOpen)}
      <section class="sec"><div class="sec-h"><h2 class="t-head">История</h2><button class="more" data-act="payments">Все платежи</button></div>
        ${group(hist.map(h => row({ ic: h.ic, title: h.title, sub: h.sub, value: h.value })))}</section>
    </div>`,
    foot: urgent ? `<button class="btn btn-y" data-act="renew">Продлить</button>` : '',
  });
  ctx.el.classList.toggle('has-foot', urgent);
  ctx.el.querySelector('.scroll').scrollTop = keep;
  st.offTl = wireTimeline(ctx.el, m, ctx);
}

screen('membership', ctx => {
  const st = { first: true, incOpen: false, offTl: null, shown: true, dirty: false };
  const paint = () => {
    render(ctx, st);
    if (st.first) { st.first = false; const n = $('[data-days]', ctx.el); if (n) countUp(n, membership()?.left || 0, { ms: 700 }); }
  };
  paint();
  const off = store.sub(() => { if (!st.shown) { st.dirty = true; return; } if ($('.is-scrub', ctx.el)) { st.dirty = true; return; } paint(); });
  ctx.acts({
    pass: () => go('pass'), buy: () => go('buy'), single: () => go('single'), renew: () => go('renew'), payments: () => go('payments'),
    freeze: () => openFreeze(), unfreeze: () => openUnfreeze(), guest: () => openGuest(), cocktail: () => openCocktail(), transfer: () => openTransfer(),
    incMore: () => { st.incOpen = true; haptic('select'); paint(); },
  });
  return { show() { st.shown = true; if (st.dirty) { st.dirty = false; paint(); } }, hide() { st.shown = false; }, destroy() { off(); st.offTl?.(); } };
});

/* ───────── общие детали листов ───────── */
const head = (title, sub = '') => `<div class="sheet-head"><h2 class="t-title2">${esc(title)}</h2>${sub ? `<p class="t-call c-2 sh-sub">${esc(typo(sub))}</p>` : ''}</div>`;
/** Лист-объяснение: что случилось и что можно сделать вместо */
function infoSheet({ ic = 'info', title, text, btn, then, quiet = 'Понятно' }) {
  return openSheet({
    detents: ['auto'], className: 'sh-info',
    render(ctx) {
      ctx.el.innerHTML = `<div class="sheet-head"><span class="sh-ic">${icon(ic)}</span><h2 class="t-title2">${esc(title)}</h2><p class="t-body c-2 sh-sub">${esc(typo(text))}</p></div>
        <div class="sheet-foot">${btn ? `<button class="btn btn-y" data-act="go">${esc(btn)}</button>` : ''}<button class="btn btn-quiet" data-act="x">${esc(quiet)}</button></div>`;
      acts(ctx.el, { go: () => { ctx.close('go'); then?.(); }, x: () => ctx.close() });
    },
  });
}
/** Лента дней: n дней с from; dis(d) → причина, почему день нельзя выбрать (или пусто) */
function stripHtml(from, n, sel, dis = () => '') {
  const t = today();
  return `<div class="ds" data-scroll>${Array.from({ length: n }, (_, i) => {
    const d = iso(addDays(from, i)), x = toDate(d), off = dis(d), mon = i === 0 || x.getDate() === 1;
    return `<button type="button" class="ds-d ${d === sel ? 'is-on' : ''} ${off ? 'is-off' : ''}" data-d="${d}" ${off ? `aria-disabled="true" title="${esc(off)}"` : ''}>
      <span>${d === t ? 'сегодня' : fmt.wdS(d)}</span><b>${x.getDate()}</b><em>${mon ? fmt.short(d).split(/\s| /)[1] : ''}</em></button>`;
  }).join('')}</div>`;
}
function wireStrip(root, onPick) {
  const host = $('.ds', root); if (!host) return;
  host.addEventListener('click', e => {
    const b = e.target.closest('.ds-d'); if (!b) return;
    if (b.classList.contains('is-off')) { haptic('warning'); toast(b.title || 'Этот день выбрать нельзя'); return; }
    $$('.ds-d', host).forEach(x => x.classList.toggle('is-on', x === b)); haptic('select'); onPick(b.dataset.d);
  });
  const on = $('.ds-d.is-on', host); if (on) requestAnimationFrame(() => { host.scrollLeft = Math.max(0, on.offsetLeft - host.firstElementChild.offsetLeft); });
}

/* ───────── пауза ───────── */
export function openFreeze() {
  const m = membership();
  if (!m) return infoSheet({ ic: 'snow', title: 'Абонемента пока нет', text: 'Пауза появится вместе с абонементом: дни на неё входят в срок.', btn: 'Выбрать абонемент', then: () => go('buy') });
  if (m.state === 'expired') return infoSheet({ ic: 'snow', title: 'Абонемент закончился', text: `Срок вышел ${fmt.day(m.end)}, ставить на паузу уже нечего. Продлите, и пропуск заработает сразу.`, btn: 'Продлить', then: () => go('renew') });
  if (m.frozenNow || m.freezePlanned) return openUnfreeze();
  if (!m.freezeTotal) return infoSheet({ ic: 'snow', title: 'В этом абонементе паузы нет', text: bonusText('freeze'), btn: 'Продлить', then: () => go('renew'), quiet: 'Закрыть' });
  if (!m.freezeLeft) return infoSheet({ ic: 'snow', title: 'Дни паузы закончились', text: `Все ${count(m.freezeTotal, 'день', 'дня', 'дней')} паузы уже использованы. Новые добавятся, когда продлите абонемент.`, btn: 'Продлить', then: () => go('renew'), quiet: 'Закрыть' });

  const L = m.freezeLeft, first = m.state === 'planned' ? m.start : today();
  let n = Math.min(7, L), from = first;
  const quick = [[7, 'неделя'], [14, 'две недели'], [L, `все ${L}`]].filter(([d], i, a) => d <= L && a.findIndex(x => x[0] === d) === i);
  return openSheet({
    detents: ['auto'], className: 'sh-freeze',
    render(ctx) {
      ctx.el.innerHTML = `${head('Пауза', `Пока абонемент на паузе, срок стоит на месте. В запасе ${count(L, 'день', 'дня', 'дней')}`)}
        <div class="sheet-body">
          <h3 class="fz-h t-foot c-2">С какого дня</h3>
          ${stripHtml(first, 14, from, d => (d >= m.end ? 'Абонемент к этому дню уже закончится' : ''))}
          <h3 class="fz-h t-foot c-2">На сколько</h3>
          <div class="fz-n" data-nodrag>
            <button class="fz-pm" data-act="minus" aria-label="Меньше">${icon('minus')}</button>
            <div class="fz-big"><b class="t-display" data-n>${n}</b><span data-u>${days(n)}</span></div>
            <button class="fz-pm" data-act="plus" aria-label="Больше">${icon('plus')}</button>
          </div>
          <div class="fz-q">${quick.map(([d, l]) => `<button class="chip ${d === n ? 'is-on' : ''}" data-q="${d}">${esc(l)}</button>`).join('')}</div>
          <div class="fz-res" aria-live="polite"><span>Абонемент закончится</span><b data-end></b><em data-was></em></div>
          <p class="fz-sum" data-sum></p>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go"></button></div>`;
      const big = $('[data-n]', ctx.el), unit = $('[data-u]', ctx.el), sum = $('[data-sum]', ctx.el), endEl = $('[data-end]', ctx.el), wasEl = $('[data-was]', ctx.el), goBtn = $('[data-act="go"]', ctx.el);
      const upd = () => {
        big.textContent = n; unit.textContent = days(n);
        $$('.fz-q .chip', ctx.el).forEach(c => c.classList.toggle('is-on', +c.dataset.q === n));
        $('[data-act="minus"]', ctx.el).disabled = n <= 1; $('[data-act="plus"]', ctx.el).disabled = n >= L;
        const last = addDays(from, n - 1), back = addDays(from, n), end2 = addDays(m.end, n);
        endEl.textContent = endDay(end2, m.end); wasEl.textContent = typo(`вместо ${endDay(m.end, end2)}`);
        sum.textContent = typo(`${n === 1 ? `${cap(fmt.day(from))} пропуск работать не будет` : `С ${span(from, last)} пропуск работать не будет`}, снова заработает ${fmt.day(back)}. Вернётесь раньше — лишние дни вернутся в запас`);
        if (!goBtn.disabled) goBtn.textContent = `Поставить на паузу на ${count(n, 'день', 'дня', 'дней')}`;
      };
      const set = (v, tick = true) => { v = clamp(Math.round(v), 1, L); if (v === n) return; n = v; if (tick) haptic('select'); upd(); };
      acts(ctx.el, {
        minus: () => set(n - 1), plus: () => set(n + 1),
        go: b => { if (!needNet()) return; busy(b, async () => {
          const r = await backend.freeze({ from, days: n });
          if (!r.ok) { haptic('error'); toast('Не получилось поставить паузу. Напишите в поддержку, разберёмся', { ms: 3200 }); return; }
          haptic('success'); ctx.close('ok'); toast(`Поставили на паузу по ${fmt.day(addDays(from, n - 1))}`, { icon: icon('snow') });
        }); },
      });
      ctx.el.addEventListener('click', e => { const q = e.target.closest('[data-q]'); if (q) set(+q.dataset.q); });
      wireStrip(ctx.el, d => { from = d; upd(); });
      upd();
    },
  });
}

/* ───────── вернуться раньше ───────── */
export function openUnfreeze() {
  const m = membership();
  if (!m || !(m.frozenNow || m.freezePlanned)) {
    if (m && m.state !== 'expired' && m.freezeLeft) return infoSheet({ ic: 'play', title: 'Абонемент не на паузе', text: `Пропуск работает. Если уедете, поставьте абонемент на паузу: в запасе ${count(m.freezeLeft, 'день', 'дня', 'дней')}.`, btn: 'Поставить на паузу', then: () => openFreeze(), quiet: 'Закрыть' });
    return infoSheet({ ic: 'play', title: 'Абонемент не на паузе', text: m ? 'Ставить на паузу и возвращаться с неё не нужно.' : 'Пауза появится вместе с абонементом.', btn: m ? '' : 'Выбрать абонемент', then: () => go('buy'), quiet: 'Закрыть' });
  }
  const f = m.frozen, t = today(), last = addDays(f.to, -1);
  const planned = m.freezePlanned, dayNo = planned ? 0 : daysBetween(f.from, t) + 1;
  const back = planned ? f.days : f.days - (dayNo - 1), end2 = addDays(m.end, -back);
  const bars = Array.from({ length: f.days }, (_, i) => `<i class="${!planned && i < dayNo - 1 ? 'is-used' : ''} ${!planned && i === dayNo - 1 ? 'is-today' : ''}"></i>`).join('');
  return openSheet({
    detents: ['auto'], className: 'sh-unfreeze',
    render(ctx) {
      ctx.el.innerHTML = `${head(planned ? 'Пауза запланирована' : 'Вернуться раньше')}
        <div class="sheet-body">
          <p class="uf-big t-title2">${esc(typo(planned ? `Пауза с ${span(f.from, last)}` : `Сегодня ${dayNo}-й день паузы из ${f.days}`))}</p>
          <div class="uf-days ${f.days > 30 ? 'is-dense' : ''}" aria-hidden="true">${bars}</div>
          <div class="uf-x"><span>${esc(fmt.short(f.from))}</span><span>${esc(fmt.short(last))}</span></div>
          <p class="uf-sum">${esc(typo(planned
            ? `Если отменить, все ${count(back, 'день', 'дня', 'дней')} вернутся в запас, а абонемент закончится ${endDay(end2, m.end)}, как было до паузы.`
            : `Если вернуться сейчас, пропуск заработает сразу. Неиспользованные ${count(back, 'день', 'дня', 'дней')} вернутся в запас, в нём станет ${count(m.freezeLeft + back, 'день', 'дня', 'дней')}. Абонемент закончится ${endDay(end2, m.end)} вместо ${endDay(m.end, end2)}.`))}</p>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go">${planned ? 'Отменить паузу' : 'Вернуться сегодня'}</button><button class="btn btn-quiet" data-act="x">${esc(planned ? 'Оставить как есть' : `Оставить паузу по ${fmt.day(last)}`)}</button></div>`;
      acts(ctx.el, {
        x: () => ctx.close(),
        go: b => { if (!needNet()) return; busy(b, async () => {
          const r = await backend.unfreeze();
          if (!r.ok) { haptic('error'); toast('Не получилось. Попробуйте ещё раз'); return; }
          haptic('success'); ctx.close('ok'); toast(planned ? 'Отменили паузу, дни вернулись в запас' : 'С возвращением. Пропуск снова работает', { icon: icon('check') });
        }); },
      });
    },
  });
}

/* ───────── гость ───────── */
const guestStatus = { sent: 'ждём', used: 'был', cancelled: 'отменено' };
function guestText(g) {
  const c = club(g.clubId), u = me() || {};
  return `${u.name || 'Ваш друг'} приглашает вас в Atletica.\nКогда: ${fmt.wd(g.date)}, ${fmt.day(g.date)}.\nКуда: ${c.short}, ${c.address}, ${hallLabel(g.clubId).toLowerCase()}.\nКод гостя: ${g.code}.`;
}
async function sendGuest(g) {
  const r = await share({ title: 'Приглашение в Atletica', text: guestText(g) });
  if (r === 'copied') toast('Скопировали приглашение, вставьте его в сообщение', { icon: icon('copy') });
  else if (r === 'none') toast(`Код гостя ${g.code}. Продиктуйте его другу`, { ms: 4200 });
}
export function openGuest() {
  const m = membership();
  if (!m) return infoSheet({ ic: 'user-plus', title: 'Абонемента пока нет', text: bonusText('guestVisits') + '.', btn: 'Выбрать абонемент', then: () => go('buy') });
  const c = m.club, sd = side(), hall = hallOf(m.clubId, sd);
  const dis = d => (d >= m.end ? 'Абонемент к этому дню уже закончится' : !hall.hours[wdOf(d)] ? `В этот день ${c.short} не работает для ${sd === 'women' ? 'женщин' : 'мужчин'}` : '');
  let date = null; for (let i = 0; i < 14 && !date; i++) { const d = iso(addDays(now(), i)); if (!dis(d)) date = d; }
  let name = '', mode = 'form', made = null;
  return openSheet({
    detents: ['auto'], className: 'sh-guest',
    render(ctx) {
      const paint = () => {
        const mm = membership() || m, gs = store.get().guests;
        const list = gs.length ? `<h3 class="gu-h t-head">Ваши гости</h3>${group(gs.map(g => row({ ic: 'user', title: g.name, sub: `${fmt.day(g.date)}, ${club(g.clubId).short}${g.status === 'sent' ? ', ждём' : ''}`, right: g.status === 'sent' ? `<button class="btn btn-s btn-line gu-x" data-act="cancel" data-id="${g.id}">Отменить</button>` : `<span class="gu-st is-${g.status}">${guestStatus[g.status] || ''}</span>` })))}` : '';
        if (mode === 'card' && made) {
          ctx.el.innerHTML = `${head('Гость приглашён', 'Отправьте приглашение: в нём дата, адрес клуба и код гостя.')}
            <div class="sheet-body">
              <div class="gu-card">${clubCard({ kind: 'yellow', name: made.name, line: `${fmt.wd(made.date)}, ${fmt.day(made.date)}, ${c.short}`, note: 'гость', big: made.code, unit: '' })}</div>
              <p class="gu-left t-foot c-2">${esc(mm.guestLeft ? `Осталось ${count(mm.guestLeft, 'гостевой визит', 'гостевых визита', 'гостевых визитов')}.` : 'Гостевые визиты на этот абонемент закончились.')}</p>
              ${list}
            </div>
            <div class="sheet-foot"><button class="btn btn-y" data-act="send">${icon('share')}Отправить</button><button class="btn btn-quiet" data-act="x">Готово</button></div>`;
          requestAnimationFrame(() => $('.gu-card .ccard', ctx.el)?.classList.add('is-in'));
          return;
        }
        const can = mm.guestLeft > 0 && mm.state !== 'expired';
        ctx.el.innerHTML = `${head('Пригласить гостя', bonusText('guestVisits') + '.')}
          <div class="sheet-body">
            ${can ? `<label class="field gu-f"><input type="text" data-name placeholder="Имя гостя" autocomplete="off" autocapitalize="words" enterkeyhint="done" maxlength="40" value="${esc(name)}"></label>
            <p class="hint" data-hint></p>
            <h3 class="fz-h t-foot c-2">Когда придёт</h3>
            ${stripHtml(now(), 14, date, dis)}
            <div class="gu-club">${photo(clubHero(m.clubId, sd), '', 'gu-ph', false)}<span><b>${esc(c.short)}</b><span>${esc(`${c.address}, ${hallLabel(m.clubId).toLowerCase()}`)}</span></span></div>
            <p class="gu-sum">${esc(typo(`Спишется один гостевой визит, ${mm.guestLeft - 1 ? `останется ${num(mm.guestLeft - 1)} из ${num(mm.guestTotal)}` : 'это последний'}. Если гость не сможет прийти, отмените приглашение, и визит вернётся.`))}</p>`
            : `<p class="gu-none">${esc(typo(mm.state === 'expired' ? 'Абонемент закончился, приглашать гостей по нему уже нельзя.' : mm.guestTotal ? 'Гостевые визиты на этот абонемент закончились.' : 'В этом абонементе гостевых визитов нет.'))}</p>`}
            ${list}
          </div>
          ${can ? `<div class="sheet-foot"><button class="btn btn-y" data-act="invite">Пригласить</button></div>` : `<div class="sheet-foot"><button class="btn btn-quiet" data-act="x">Закрыть</button></div>`}`;
        const inp = $('[data-name]', ctx.el);
        if (inp) inp.addEventListener('input', () => { name = inp.value; inp.closest('.field').classList.remove('is-bad'); $('[data-hint]', ctx.el).textContent = ''; });
        wireStrip(ctx.el, d => { date = d; });
      };
      paint();
      acts(ctx.el, {
        x: () => ctx.close(),
        send: () => made && sendGuest(made),
        invite: b => {
          const nm = (name || '').trim().replace(/\s+/g, ' ');
          if (nm.length < 2) { haptic('warning'); const f = $('.gu-f', ctx.el); f?.classList.add('is-bad'); $('[data-hint]', ctx.el).textContent = 'Напишите, как зовут гостя: имя будет в приглашении'; f?.querySelector('input').focus(); return; }
          if (!date) { toast('Выберите день визита'); return; }
          if (!needNet()) return;
          busy(b, async () => {
            document.activeElement?.blur?.();
            const r = await backend.inviteGuest({ name: cap(nm), date, clubId: m.clubId });
            if (!r.ok) { haptic('error'); toast('Не получилось пригласить. Попробуйте ещё раз'); return; }
            haptic('success'); made = r.guest; mode = 'card'; name = ''; paint(); ctx.refresh();
          });
        },
        cancel: async b => {
          const g = store.get().guests.find(x => x.id === b.dataset.id); if (!g) return;
          const id = await actionSheet({ title: 'Отменить приглашение?', note: esc(`${g.name} не сможет прийти по нему, а гостевой визит вернётся в запас.`), items: [{ id: 'yes', title: 'Отменить приглашение', danger: true }], cancel: 'Оставить' });
          if (id !== 'yes' || !needNet()) return;
          await backend.cancelGuest(g.id); haptic('success'); toast('Приглашение отменили, визит вернулся');
          if (made?.id === g.id) { made = null; mode = 'form'; }
          paint(); ctx.refresh();
        },
      });
    },
  });
}

/* ───────── коктейль: экран для бармена ───────── */
export function openCocktail() {
  const m = membership();
  if (!m) return infoSheet({ ic: 'glass', title: 'Абонемента пока нет', text: bonusText('cocktails') + '.', btn: 'Выбрать абонемент', then: () => go('buy') });
  if (!m.cocktailsLeft || m.state === 'expired') return infoSheet({ ic: 'glass', title: m.cocktailsTotal ? 'Коктейли закончились' : 'В этом абонементе коктейлей нет', text: bonusText('cocktails') + '.', quiet: 'Закрыть' });
  let timer = 0;
  return openSheet({
    detents: ['auto'], className: 'sh-cocktail',
    render(ctx) {
      const u = me() || {};
      ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Покажите этот экран бармену</h2></div>
        <div class="sheet-body">
          <div class="ck">
            <div class="ck-n"><b class="t-display tnum">${m.cocktailsLeft}</b><span>${esc(plural(m.cocktailsLeft, 'коктейль', 'коктейля', 'коктейлей'))} осталось<br>из ${num(m.cocktailsTotal)} по абонементу</span></div>
            <div class="ck-who"><b>${esc(u.name || '')}</b><span>${esc(`${m.club.short}, ${hallLabel(m.clubId).toLowerCase()}`)}</span></div>
            <div class="ck-live"><i class="dot is-on is-live"></i><span data-clock></span></div>
          </div>
          <p class="t-foot c-2 ck-s">${esc(typo(bonusText('cocktails') + '. Коктейль отмечает бармен.'))}</p>
        </div>
        <div class="sheet-foot"><button class="btn btn-quiet" data-act="x">Закрыть</button></div>`;
      const clk = $('[data-clock]', ctx.el), tick = () => { const d = now(); clk.textContent = `${fmt.day(d)}, ${fmt.time(d)}:${String(d.getSeconds()).padStart(2, '0')}`; };
      tick(); timer = setInterval(tick, 1000);
      acts(ctx.el, { x: () => ctx.close() });
      return () => clearInterval(timer);
    },
  });
}

/* ───────── переоформление: условия из прайса клуба, оформляет администратор ───────── */
export function openTransfer() {
  const svc = (DATA.SERVICES || []).find(s => s.id === 'svc-5');
  return openSheet({
    detents: ['auto'], className: 'sh-transfer',
    render(ctx) {
      ctx.el.innerHTML = `${head('Переоформить на другого человека', 'Переоформляет администратор клуба. Оставьте заявку, и он ответит в рабочее время клуба.')}
        <div class="sheet-body">
          ${svc ? group([row({ ic: 'wallet', title: 'Стоимость', sub: cap(svc.price) }), svc.note ? row({ ic: 'info', title: 'Условия', sub: cap(svc.note) }) : ''].filter(Boolean)) : ''}
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go">Оставить заявку</button></div>`;
      acts(ctx.el, {
        go: b => { if (!needNet()) return; busy(b, async () => {
          await backend.lead({ kind: 'transfer', text: 'Заявка на переоформление абонемента на другого человека' });
          haptic('success'); ctx.close('ok'); toast('Отправили заявку администратору', { icon: icon('check') });
        }); },
      });
    },
  });
}

route('freeze', () => openFreeze());
route('unfreeze', () => openUnfreeze());
route('guest', () => openGuest());
route('cocktail', () => openCocktail());
route('transfer', () => openTransfer());
