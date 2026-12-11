// Касса: покупка абонемента, продление, разовое посещение (один экран-конфигуратор с итогом внизу),
// лист оплаты с удержанием и выдачей карты, лента платежей, подтверждение оплаты.
// Цены и условия — только из тарифов клуба (model.tariffsFor / singlesFor). Ничего сверх данных.
import { screen, nav } from '../core/nav.js';
import { route, go } from './routes.js';
import { page, icon, clubCard, countUp, photo } from '../core/ui.js';
import { $, $$, esc, num, rub, count, plural, typo, fmt, iso, addDays, acts, cap } from '../core/dom.js';
import { openSheet, toast } from '../core/sheet.js';
import { hold } from '../core/gesture.js';
import { motion, tween, wait } from '../core/spring.js';
import { haptic, online, share } from '../core/platform.js';
import {
  store, me, side, clubs, club, myClub, hallOf, hallLabel, hallStatus, statusLine, weekPlan, tariffsFor, singlesFor, singleFor, tariff,
  isDayTariff, perMonth, priceFrom, membership, includedNames, paidExtras, clubHero, now, today, addMonths, untilWord, hhmm, wdOf, payments, DATA,
} from '../data/model.js';
import * as backend from '../data/backend.mock.js';

const Q = new URLSearchParams(location.search);
const PAYFAIL = Q.get('payfail') === '1';
const WDS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const WD_IN = ['', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу', 'в воскресенье'];
const days = n => plural(n, 'день', 'дня', 'дней');
const T = s => esc(typo(s));

/* ───────── слова о клубе и зале ───────── */
const WHERE = { beybulatova: 'на Бейбулатова', etazhi: 'в «Этажах»', mirkato: 'в «Миркато»' };
const where = id => WHERE[id] || `в клубе ${club(id).short}`;
/** «Мужской зал, каждый день» или «Женские дни: вт, чт, сб» */
function hallDays(clubId) {
  const c = club(clubId), h = hallOf(clubId);
  if (!c.sharedHall) return `${hallLabel(clubId)}, каждый день`;
  const wds = h.genderDays?.weekdays || Object.keys(h.hours).map(Number);
  return `${hallLabel(clubId)}: ${wds.map(d => WDS[d - 1]).join(', ')}`;
}
const hallName = clubId => `${club(clubId).short}, ${hallOf(clubId).name.toLowerCase()}`;
const hasClassesIn = clubId => DATA.SCHEDULE.some(c => c.hallId === hallOf(clubId).id);
/** Условия тарифа без служебных пометок для менеджеров */
const conditionsOf = t => String(t.conditions || '').split(/(?<=\.)\s+/).map(s => s.trim()).filter(s => s && !/не называют/i.test(s));
const termName = t => t.title;
const methodName = id => (id === 'sbp' ? 'СБП' : (() => { const c = store.get().cards.find(x => x.id === id); return c ? `${c.brand} ·· ${c.last4}` : 'СБП'; })());
const methodId = () => { const m = store.get().payMethod; return m === 'sbp' || store.get().cards.some(c => c.id === m) ? m : 'sbp'; };
const radio = on => `<span class="radio ${on ? 'is-on' : ''}" aria-hidden="true"></span>`;

/** Что даёт тариф: строки для раскрытой строки срока */
function perks(t, clubId) {
  const out = [];
  if (t.priceNote && isDayTariff(t)) out.push({ ic: 'clock', t: cap(t.priceNote) });
  if (t.freezeDays) out.push({ ic: 'snow', t: `${count(t.freezeDays, 'день', 'дня', 'дней')} паузы`, s: 'Уезжаете или болеете — срок сдвигается' });
  if (t.guestVisits) out.push({ ic: 'user-plus', t: count(t.guestVisits, 'гостевой визит', 'гостевых визита', 'гостевых визитов'), s: 'Можно приводить друзей' });
  if (t.cocktails) out.push({ ic: 'glass', t: `${count(t.cocktails, 'коктейль', 'коктейля', 'коктейлей')} в баре` });
  if (hasClassesIn(clubId)) out.push(t.months >= 3 ? { ic: 'group', t: 'Групповые занятия без доплаты' } : { ic: 'group', t: 'Групповые занятия бесплатны в абонементах от трёх месяцев', muted: true });
  if (t.bonusNote) out.push({ ic: 'gift', t: t.bonusNote });
  for (const c of conditionsOf(t)) out.push({ ic: 'info', t: c, muted: true });
  return out;
}

/* ───────── переходы ───────── */
route('buy', (arg, o) => nav.push('buy', { mode: 'buy', clubId: arg }, o));
route('renew', (arg, o) => nav.push('buy', { mode: 'renew' }, o));
route('single', (arg, o) => nav.push('buy', { mode: 'single', clubId: arg }, o));

/* ═════════════ экран-конфигуратор ═════════════ */
screen('buy', ctx => {
  const P = ctx.params || {};
  const m0 = membership();
  let mode = ['buy', 'renew', 'single'].includes(P.mode) ? P.mode : 'buy';
  if (mode === 'renew' && !m0) mode = 'buy';
  const fromBuy = mode === 'buy' && m0 && m0.state !== 'expired';      // абонемент уже есть: покупка становится продлением
  if (fromBuy) mode = 'renew';
  const validClub = id => id && clubs().some(c => c.id === id);
  const S = {
    clubId: mode === 'renew' ? m0.clubId : validClub(P.clubId) ? P.clubId : myClub().id,
    tariffId: null, start: today(), incOpen: false, extOpen: false, paid: false,
  };
  const defaultTariff = id => { const ts = tariffsFor(id); return (ts.find(t => t.months === 12 && !isDayTariff(t)) || ts[0])?.id || null; };
  S.tariffId = defaultTariff(S.clubId);

  const cur = () => (mode === 'single' ? singleFor(S.clubId) : tariff(S.tariffId));
  const sellsToday = id => { const s = hallStatus(id); return s.mineToday && (s.open || (s.openAt && iso(s.openAt) === today())); };
  const altClub = () => clubs().find(x => x.id !== S.clubId && sellsToday(x.id)) || null;
  const singleState = () => {
    const st = hallStatus(S.clubId), already = store.get().single?.date === today();
    const can = st.mineToday && (st.open || (st.openAt && iso(st.openAt) === today()));
    return { st, can, already };
  };
  /** Период нового срока: {start, end} */
  const period = () => {
    const t = tariff(S.tariffId); if (!t) return null;
    if (mode === 'renew') { const m = membership(), live = m && m.left > 0, start = live ? m.end : today(); return { start, end: iso(addMonths(start, t.months)), live }; }
    return { start: S.start, end: iso(addMonths(S.start, t.months)) };
  };

  /* ── части экрана ── */
  const clubLine = () => `${hallDays(S.clubId)}. ${club(S.clubId).address || ''}`.replace(/\. $/, '');
  const clubStrip = () => `<div class="bclubs n${clubs().length}">${clubs().map(c => {
      const pf = priceFrom(c.id), on = c.id === S.clubId;
      return `<button class="bclub ${on ? 'is-on' : ''}" data-act="club" data-id="${c.id}" aria-pressed="${on}">
        <span class="bclub-ph">${photo(clubHero(c.id), c.name, '', false)}<i class="bclub-ok">${icon('check')}</i></span>
        <b>${esc(c.short)}</b>
        ${mode === 'single' ? `<span class="bclub-p">${(() => { const s = singleFor(c.id), st = hallStatus(c.id); if (!s) return ''; if (sellsToday(c.id)) return `${rub(s.price)} сегодня`; return st.shared && !st.mineToday ? `${side() === 'men' ? 'женский' : 'мужской'} день` : 'уже закрыт'; })()}</span>` : pf ? `<span class="bclub-p">от ${rub(pf.perMonth)} в месяц</span>` : ''}
      </button>`;
    }).join('')}</div>
    <p class="t-foot c-2 bclub-line" data-cline>${T(clubLine())}</p>`;

  const netRow = () => {
    const n = DATA.SERVICES.find(s => s.id === 'svc-4'); if (!n) return '';
    const title = n.name.split(' (')[0], sent = !!store.get().flags.netLead;
    return `<div class="sec-h"><h2 class="t-head">${esc(title)}</h2></div>
    <div class="bnet">
      <span class="bnet-t"><b>${T('Один абонемент на Бейбулатова и «Этажи»')}</b><span class="tnum">${T(n.price)}</span></span>
      <div class="bnet-f"><em>${sent ? 'Заявка у администратора, он свяжется с вами' : 'Оформляет администратор: оставьте заявку, он перезвонит'}</em>${sent ? `<span class="bnet-done">${icon('check')}</span>` : `<button class="btn btn-s btn-line bnet-b" data-act="net">Оставить заявку</button>`}</div>
    </div>`;
  };

  const clubFixed = () => {
    const m = membership(), c = club(m.clubId);
    return `<div class="bfixed">
      <span class="bfixed-ph">${photo(clubHero(c.id), c.name, '', false)}</span>
      <span class="bfixed-t"><b>${esc(hallName(c.id))}</b><span>${T(fromBuy && validClub(P.clubId) && P.clubId !== m.clubId ? `Ваш абонемент оформлен ${where(m.clubId)}, продление идёт в том же клубе` : 'Клуб и зал остаются прежними')}</span></span>
    </div>`;
  };

  const termInfo = () => {
    const t = tariff(S.tariffId); if (!t) return '';
    const pk = perks(t, S.clubId), m1 = tariffsFor(S.clubId).find(x => x.months === 1 && isDayTariff(x) === isDayTariff(t));
    const lines = [];
    if (t.months > 1) lines.push(`<p class="bprice-m">${T(`Выходит ${rub(perMonth(t))} в месяц`)}</p>`);
    if (t.months > 1 && m1 && m1.price * t.months > t.price) lines.push(`<p class="t-foot c-2">${T(`Помесячно за это время — ${rub(m1.price * t.months)}`)}</p>`);
    return `${lines.join('')}<ul class="perks">${pk.map(p => `<li class="${p.muted ? 'is-muted' : ''}">${icon(p.ic)}<span><b>${T(p.t)}</b>${p.s ? `<em>${T(p.s)}</em>` : ''}</span></li>`).join('')}</ul>`;
  };
  const termsBlock = () => {
    const ts = tariffsFor(S.clubId), WM = { 1: 'месяц', 3: 'месяца', 6: 'месяцев', 12: 'месяцев' };
    return `<div class="tiles n${ts.length}" role="radiogroup" aria-label="Срок">${ts.map(t => {
        const on = t.id === S.tariffId;
        return `<button class="tile ${on ? 'is-on' : ''}" data-act="term" data-id="${t.id}" role="radio" aria-checked="${on}">
          <b>${t.months}</b><span>${WM[t.months] || 'мес.'}${isDayTariff(t) ? ', до 16:00' : ''}</span>
          <em>${t.months > 1 ? `по ${rub(perMonth(t))}` : rub(t.price)}</em>
        </button>`;
      }).join('')}</div>
      <div class="bprice"><b class="bprice-sum" data-sum></b></div>
      <div class="bterm" data-tinfo>${termInfo()}</div>`;
  };

  const startText = () => {
    const p = period(); if (!p) return '';
    const lines = [`<p class="t-call bphrase">${T(`С ${fmt.dayY(p.start)} по ${fmt.dayY(p.end)}`)}</p>`];
    if (p.start !== today()) lines.push(`<p class="t-foot c-2">${T(`Пропуск заработает ${fmt.day(p.start)}`)}</p>`);
    if (club(S.clubId).sharedHall) {
      const wp = weekPlan(S.clubId, side(), p.start, 7), first = wp.find(d => d.mine);
      if (first && first.date !== p.start) lines.push(`<p class="t-foot c-2">${T(`${cap(fmt.day(p.start))} ${where(S.clubId)} ${side() === 'men' ? 'женский' : 'мужской'} день. Первая тренировка у вас ${WD_IN[first.wd]}, ${fmt.day(first.date)}`)}</p>`);
    }
    return lines.join('');
  };
  const startBlock = () => {
    const d0 = now(), list = Array.from({ length: 14 }, (_, i) => iso(addDays(d0, i))), shared = club(S.clubId).sharedHall;
    const mine = new Set(shared ? weekPlan(S.clubId, side(), d0, 14).filter(d => d.mine).map(d => d.date) : list);
    return `<div class="sec-h"><h2 class="t-head">Начало</h2></div>
      <div class="bdays" data-scroll>${list.map((d, i) => `<button class="bday ${d === S.start ? 'is-on' : ''} ${mine.has(d) ? '' : 'is-other'}" data-act="day" data-d="${d}" aria-pressed="${d === S.start}"><span>${i === 0 ? 'сегодня' : fmt.wdS(d)}</span><b class="tnum">${+d.slice(8)}</b></button>`).join('')}</div>
      <div data-start>${startText()}</div>`;
  };

  const renewText = () => {
    const p = period(), m = membership(); if (!p || !m) return '';
    const carry = [];
    if (p.live) {
      if (m.freezeLeft) carry.push(`${count(m.freezeLeft, 'день', 'дня', 'дней')} паузы`);
      if (m.guestLeft) carry.push(count(m.guestLeft, 'гостевой визит', 'гостевых визита', 'гостевых визитов'));
      if (m.cocktailsLeft) carry.push(count(m.cocktailsLeft, 'коктейль', 'коктейля', 'коктейлей'));
    }
    return `<p class="t-call bphrase">${T(p.live ? `Новый срок начнётся после текущего: с ${fmt.dayY(p.start)} по ${fmt.dayY(p.end)}` : `Абонемент закончился ${fmt.day(m.end)}. Новый срок начнётся сегодня: с ${fmt.dayY(p.start)} по ${fmt.dayY(p.end)}`)}</p>
      ${p.live ? `<p class="t-foot c-2">${T(carry.length ? `Остатки переносятся: ${carry.join(', ')}` : 'Остатков по текущему абонементу нет: пауза, гостевые визиты и коктейли использованы')}</p>` : ''}`;
  };
  const renewBlock = () => `<div class="sec-h"><h2 class="t-head">Новый срок</h2></div><div class="bnote" data-renew>${renewText()}</div>`;

  const singleBlock = () => {
    const xs = singlesFor(S.clubId), sg = singleFor(S.clubId), { st, can, already } = singleState(), c = club(S.clubId), m = membership();
    let say;
    if (already) say = 'Разовое посещение на сегодня уже оплачено, пропуск работает';
    else if (!st.mineToday && st.shared) say = `Сегодня ${where(S.clubId)} ${side() === 'men' ? 'женский' : 'мужской'} день, разовое посещение здесь на сегодня не купить. ${hallDays(S.clubId)}`;
    else if (!can) say = `Сегодня зал уже закрыт. ${statusLine(S.clubId)}, разовое посещение продаётся на день визита`;
    else if (st.open) say = `Действует сегодня до закрытия зала: он открыт ${untilWord(st.closeAt)}`;
    else say = `Действует сегодня: зал откроется в ${hhmm(st.openAt)}`;
    const alt = !can && !already ? altClub() : null;
    return `<div class="sec-h"><h2 class="t-head">На сегодня, ${esc(fmt.day(now()))}</h2></div>
      ${xs.length > 1 ? `<div class="group">${xs.map(t => `<div class="row"><span class="row-main"><span class="row-t">${rub(t.price)}</span><span class="row-s">${esc(t.priceNote || '')}</span></span>${t.id === sg?.id ? '<span class="tag">сегодня</span>' : ''}</div>`).join('')}</div>` : ''}
      <div class="bnote ${can || already ? '' : 'is-warn'}"><p class="t-call">${T(say)}</p>
        ${m && m.clubId === S.clubId && m.state !== 'expired' && m.state !== 'frozen' && m.state !== 'planned' ? `<p class="t-foot c-2">${T('У вас есть абонемент в этот клуб: по нему пропуск работает и так')}</p>` : ''}
        ${alt ? `<p class="t-foot c-2">${T(club(alt.id).sharedHall ? `${cap(where(alt.id))} сегодня ${side() === 'men' ? 'мужской' : 'женский'} день` : `${cap(where(alt.id))} ${hallOf(alt.id).name.toLowerCase()} сегодня открыт`)}</p>` : ''}
      </div>
      ${can && !already ? `<p class="t-foot c-2 bafter">${T('После оплаты в приложении появится жёлтая гостевая карта. Её код открывает турникет')}</p>` : ''}`;
  };

  const includedBlock = () => {
    const names = includedNames(S.clubId), shown = S.incOpen ? names : names.slice(0, 5), ext = paidExtras(S.clubId);
    const short = s => s.split(/: | — | \(/)[0];
    return `<div class="sec-h"><h2 class="t-head">Что входит</h2></div>
      <div class="group inc">${shown.map(n => `<div class="row"><span class="row-main"><span class="row-t">${esc(n)}</span></span></div>`).join('')}
        ${names.length > 5 ? `<button class="row inc-more" data-act="inc"><span class="row-main"><span class="row-t">${S.incOpen ? 'Свернуть' : `Ещё ${names.length - 5}`}</span></span>${icon(S.incOpen ? 'up' : 'down', 'row-ch')}</button>` : ''}</div>
      ${ext.length ? `<div class="group inc-ext">
        <button class="row" data-act="ext"><span class="row-main"><span class="row-t">За отдельную плату</span><span class="row-s">${esc(S.extOpen ? 'Это справка: в абонемент не входит' : `${ext.slice(0, 3).map(x => short(x.name).toLowerCase()).join(', ')}${ext.length > 3 ? ` и ещё ${ext.length - 3}` : ''}`)}</span></span>${icon(S.extOpen ? 'up' : 'down', 'row-ch')}</button>
        ${S.extOpen ? ext.map(x => `<div class="row"><span class="row-main"><span class="row-t">${esc(short(x.name))}</span><span class="row-s">${T(x.priceNote || '')}</span></span></div>`).join('') : ''}
      </div>` : ''}`;
  };

  const methodsBlock = () => {
    const sel = methodId(), cards = store.get().cards;
    return `<div class="sec-h"><h2 class="t-head">Способ оплаты</h2></div>
      <div class="group" role="radiogroup">
        <button class="row has-ic" data-act="method" data-id="sbp" role="radio" aria-checked="${sel === 'sbp'}"><span class="row-ic">${icon('bank')}</span><span class="row-main"><span class="row-t">СБП</span><span class="row-s">Через приложение вашего банка</span></span>${radio(sel === 'sbp')}</button>
        ${cards.map(c => `<button class="row has-ic" data-act="method" data-id="${c.id}" role="radio" aria-checked="${sel === c.id}"><span class="row-ic">${icon('card')}</span><span class="row-main"><span class="row-t">${esc(`${c.brand} ·· ${c.last4}`)}</span><span class="row-s">Сохранённая карта</span></span>${radio(sel === c.id)}</button>`).join('')}
        <button class="row has-ic" data-act="addcard"><span class="row-ic">${icon('plus')}</span><span class="row-main"><span class="row-t">Добавить карту</span></span>${icon('right', 'row-ch')}</button>
      </div>`;
  };

  /* ── итог внизу ── */
  let shownSum = null;
  const footHtml = () => `${mode === 'single' ? '<div class="btotal"><b class="btotal-sum tnum" data-sum></b><span class="btotal-l" data-line></span></div>' : ''}
    <p class="boff" data-off hidden>${icon('offline')}<span>${T('Для оплаты нужна сеть. Всё, что вы выбрали, останется на месте')}</span></p>
    <button class="btn btn-y" data-act="pay" data-paybtn><span>Оплатить <span class="tnum" data-sum2></span></span></button>`;
  function paintFoot(animate = true) {
    const t = cur(), sumEl = $('[data-sum]', ctx.el), sum2 = $('[data-sum2]', ctx.el), line = $('[data-line]', ctx.el), btn = $('[data-paybtn]', ctx.el), off = $('[data-off]', ctx.el);
    if (!sumEl) return;
    const price = t?.price || 0, c = club(S.clubId);
    if (line) line.textContent = mode === 'single' ? `Разовое посещение, ${c.short}` : t ? `${termName(t)}, ${c.short}` : '';
    if (animate && shownSum != null && shownSum !== price) { countUp(sumEl, price, { from: shownSum, ms: 520, fmt: rub }); countUp(sum2, price, { from: shownSum, ms: 520, fmt: rub }); }
    else { sumEl.textContent = rub(price); sum2.textContent = rub(price); }
    shownSum = price;
    const net = online();
    off.hidden = net;
    let label = null, act = 'pay', disabled = !net || !t, hideSum = false;
    btn.removeAttribute('data-id');
    if (mode === 'single') {
      const { can, already } = singleState();
      if (already) { label = 'Открыть пропуск'; act = 'pass'; disabled = false; hideSum = true; }
      else if (!can) { const alt = altClub(); hideSum = true; disabled = false; if (alt) { label = `Выбрать ${alt.short}`; act = 'club'; btn.dataset.id = alt.id; } else { label = 'Выбрать абонемент'; act = 'tobuy'; } }
    }
    const tot = $('.btotal', ctx.el); if (tot) tot.hidden = hideSum; if (hideSum) off.hidden = true;
    btn.dataset.act = act;
    if (label) btn.textContent = label; else if (!$('[data-sum2]', btn)) { btn.innerHTML = `<span>Оплатить <span class="tnum" data-sum2>${rub(price)}</span></span>`; }
    btn.disabled = disabled;
    ctx.el.classList.toggle('is-offline', !net);
  }

  /* ── сборка ── */
  const title = mode === 'renew' ? 'Продление' : mode === 'single' ? 'Разовое посещение' : 'Абонемент';
  const sub = mode === 'renew' ? (m0.left > 0 ? `Сейчас абонемент действует до ${fmt.dayY(m0.end)}` : `Абонемент закончился ${fmt.day(m0.end)}`)
    : mode === 'single' ? 'На сегодня. Пропуск появится сразу после оплаты' : 'Пропуск заработает сразу после оплаты';
  const parts = mode === 'single' ? ['clubs', 'single', 'methods'] : mode === 'renew' ? ['fixed', 'terms', 'renew', 'inc', 'methods'] : ['clubs', 'terms', 'start', 'inc', 'methods', 'net'];
  const R = { clubs: clubStrip, net: netRow, fixed: clubFixed, terms: termsBlock, start: startBlock, renew: renewBlock, single: singleBlock, inc: includedBlock, methods: methodsBlock };
  ctx.el.innerHTML = page({ title, sub, body: `<div class="buy rise">${parts.map(p => `<section class="sec bsec-${p}" data-part="${p}">${R[p]()}</section>`).join('')}</div>`, foot: footHtml() });
  ctx.el.classList.add('has-foot', 'buy-scr');
  const part = name => { const host = $(`[data-part="${name}"]`, ctx.el); if (host) host.innerHTML = R[name](); };
  paintFoot(false);
  // полоса узнаёт, что большой заголовок на месте (набор считает это до вставки экрана в документ)
  requestAnimationFrame(() => ctx.scroller()?.dispatchEvent(new Event('scroll')));
  // выбранный клуб — в поле зрения ленты


  /* ── действия ── */
  ctx.acts({
    club: b => {
      const id = b.dataset.id; if (id === S.clubId || mode === 'renew') return;
      haptic('select'); S.clubId = id; S.tariffId = defaultTariff(id); S.incOpen = false; S.extOpen = false;
      $$('.bclub', ctx.el).forEach(x => { const on = x.dataset.id === id; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
      const cl = $('[data-cline]', ctx.el); if (cl) cl.textContent = typo(clubLine());
      ['terms', 'start', 'inc', 'single'].forEach(p => part(p));
      paintFoot();
    },
    term: b => {
      const id = b.dataset.id; if (id === S.tariffId) return;
      haptic('select'); S.tariffId = id;
      $$('.tile', ctx.el).forEach(x => { const on = x.dataset.id === id; x.classList.toggle('is-on', on); x.setAttribute('aria-checked', on); });
      const ti = $('[data-tinfo]', ctx.el); if (ti) ti.innerHTML = termInfo();
      const st = $('[data-start]', ctx.el); if (st) st.innerHTML = startText();
      const rn = $('[data-renew]', ctx.el); if (rn) rn.innerHTML = renewText();
      paintFoot();
    },
    day: b => {
      const d = b.dataset.d; if (d === S.start) return;
      haptic('select'); S.start = d;
      $$('.bday', ctx.el).forEach(x => { const on = x.dataset.d === d; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
      $('[data-start]', ctx.el).innerHTML = startText();
    },
    inc: () => { S.incOpen = !S.incOpen; part('inc'); },
    ext: () => { S.extOpen = !S.extOpen; part('inc'); },
    method: b => { const id = b.dataset.id; if (id === methodId()) return; haptic('select'); backend.setPayMethod(id); },
    addcard: () => openAddCard(),
    net: async b => {
      b.disabled = true; b.textContent = 'Отправляем';
      await backend.lead({ kind: 'network', text: 'Заявка на сетевой абонемент' });
      backend.flag('netLead', today()); haptic('success');
      part('net');
    },
    pay: b => {
      if (!online()) { haptic('warning'); toast('Нет сети. Для оплаты нужна сеть'); return; }
      const t = cur(); if (!t) return;
      haptic('medium');
      const next = () => openPay({ mode, t, clubId: S.clubId, period: mode === 'single' ? null : period(), from: b, onPaid: () => { S.paid = true; } });
      // зашли без входа: абонемент и разовое оформляются на человека, поэтому перед оплатой спрашиваем имя и номер
      if (!me()?.phone) openWho(mode).then(ok => { if (ok) setTimeout(next, 260); }); else next();
    },
    pass: () => { nav.popToRoot(); nav.tab('today'); setTimeout(() => go('pass'), 120); },
    tobuy: () => nav.replace('buy', { mode: 'buy', clubId: S.clubId }),
  });

  const off = store.sub(() => { if (S.paid) return; part('methods'); if (mode === 'buy') part('net'); });
  const net = () => paintFoot(false);
  addEventListener('online', net); addEventListener('offline', net);
  return { destroy() { off(); removeEventListener('online', net); removeEventListener('offline', net); } };
});

/* ═════════════ на кого оформить (гость без входа) ═════════════ */
function openWho(mode) {
  const s = openSheet({
    detents: ['auto'], className: 'card-sheet',
    render(c) {
      c.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">${mode === 'single' ? 'Кто придёт' : 'На кого оформить'}</h2><p class="t-foot c-2" style="margin-top:4px">${T(mode === 'single' ? 'Имя будет на гостевой карте, по номеру клуб найдёт оплату' : 'Имя будет на клубной карте, по номеру клуб найдёт абонемент')}</p></div>
        <div class="sheet-body">
          <label class="field addc-f"><span class="addc-ic">${icon('user')}</span><input data-name type="text" autocomplete="given-name" autocapitalize="words" enterkeyhint="next" maxlength="40" placeholder="Имя" aria-label="Имя"></label>
          <label class="field addc-f" style="margin-top:10px"><span class="addc-ic">${icon('phone')}</span><input data-phone type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="done" placeholder="+7 900 000-00-00" maxlength="18" aria-label="Номер телефона"></label>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go" data-keep-kb disabled>Продолжить</button></div>`;
      const nm = $('[data-name]', c.el), ph = $('[data-phone]', c.el), btn = $('[data-act="go"]', c.el);
      const digits = () => { let d = ph.value.replace(/\D/g, ''); if (d[0] === '8' || d[0] === '7') d = d.slice(1); return d.slice(0, 10); };
      const mask = d => (d.length ? '+7 ' + d.slice(0, 3) + (d.length > 3 ? ' ' + d.slice(3, 6) : '') + (d.length > 6 ? '-' + d.slice(6, 8) : '') + (d.length > 8 ? '-' + d.slice(8, 10) : '') : '');
      const upd = () => { btn.disabled = !(nm.value.trim().length >= 2 && digits().length === 10); };
      nm.addEventListener('input', upd);
      ph.addEventListener('input', () => { ph.value = mask(digits()); upd(); });
      nm.addEventListener('keydown', e => { if (e.key === 'Enter') ph.focus(); });
      ph.addEventListener('keydown', e => { if (e.key === 'Enter' && !btn.disabled) btn.click(); });
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        await backend.updateUser({ name: nm.value.trim().slice(0, 40), phone: ph.value });
        haptic('select'); c.close(true);
      });
      setTimeout(() => nm.focus({ preventScroll: true }), 320);
    },
  });
  return s.result;
}

/* ═════════════ добавить карту ═════════════ */
function openAddCard() {
  const s = openSheet({
    detents: ['auto'], className: 'card-sheet',
    render(c) {
      c.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Новая карта</h2><p class="t-foot c-2" style="margin-top:4px">${T('Карта сохранится в приложении, ею можно будет платить в одно касание')}</p></div>
        <div class="sheet-body">
          <label class="field addc-f"><span class="addc-ic">${icon('card')}</span><input data-num type="text" inputmode="numeric" autocomplete="cc-number" placeholder="0000 0000 0000 0000" maxlength="19" aria-label="Номер карты"><span class="addc-brand" data-brand></span></label>
          <p class="hint" data-hint>Номер с лицевой стороны карты, 16 цифр</p>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="save" data-keep-kb disabled>Сохранить карту</button></div>`;
      const inp = $('[data-num]', c.el), btn = $('[data-act="save"]', c.el), brand = $('[data-brand]', c.el), hint = $('[data-hint]', c.el), f = $('.field', c.el);
      const digits = () => inp.value.replace(/\D/g, '').slice(0, 16);
      inp.addEventListener('input', () => {
        const d = digits(); inp.value = d.replace(/(\d{4})(?=\d)/g, '$1 ');
        brand.textContent = /^2/.test(d) ? 'Мир' : /^4/.test(d) ? 'Visa' : '';
        btn.disabled = d.length !== 16; f.classList.remove('is-bad'); hint.classList.remove('is-bad'); hint.textContent = 'Номер с лицевой стороны карты, 16 цифр';
      });
      inp.addEventListener('blur', () => { const d = digits(); if (d.length && d.length < 16) { f.classList.add('is-bad'); hint.classList.add('is-bad'); hint.textContent = `Не хватает ${count(16 - d.length, 'цифры', 'цифр', 'цифр')}`; } });
      const save = async () => {
        const d = digits(); if (d.length !== 16) return;
        btn.disabled = true; btn.textContent = 'Сохраняем';
        const card = await backend.addCard({ number: d });
        haptic('success'); c.close(card);
      };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      const offA = acts(c.el, { save });
      setTimeout(() => inp.focus({ preventScroll: true }), 380);
      return offA;
    },
  });
  return s.result.then(card => { if (card) toast(`Карту ${card.brand === 'Карта' ? '' : card.brand + ' '}·· ${card.last4} добавили`, { icon: icon('check') }); return card; });
}

/* ═════════════ лист оплаты ═════════════ */
function openPay({ mode, t, clubId, period, from, onPaid }) {
  let phase = 'form', busy = false, methodsOpen = false, offHold = null, payment = null, skip = null;
  const single = mode === 'single';
  const what = single ? 'Разовое посещение' : mode === 'renew' ? `Продление на ${t.months} ${plural(t.months, 'месяц', 'месяца', 'месяцев')}` : `Абонемент на ${t.months} ${plural(t.months, 'месяц', 'месяца', 'месяцев')}`;
  const whatFull = !single && isDayTariff(t) ? `${what}, дневной` : what;
  const term = single ? (() => { const st = hallStatus(clubId); return `Сегодня, ${fmt.day(now())}, ${st.open ? untilWord(st.closeAt) : `с ${hhmm(st.openAt)}`}`; })() : `${fmt.dayY(period.start)} – ${fmt.dayY(period.end)}`;

  const s = openSheet({
    detents: ['auto'], className: 'pay-sheet',
    onBack: c => (busy ? null : c.close()),
    onClose: res => { offHold && offHold(); if (payment) finish(res, payment); },
    render(c) { paintForm(c); return acts(c.el, table(c)); },
  });

  function kv(label, value, act = '') {
    return act ? `<button class="kv" data-act="${act}"><span>${esc(label)}</span><b>${esc(value)}</b>${icon(methodsOpen ? 'up' : 'down', 'row-ch')}</button>`
      : `<div class="kv"><span>${esc(label)}</span><b>${T(value)}</b></div>`;
  }
  function methodList() {
    const sel = methodId();
    return `<div class="pay-methods">${[{ id: 'sbp', t: 'СБП', ic: 'bank' }, ...store.get().cards.map(x => ({ id: x.id, t: `${x.brand} ·· ${x.last4}`, ic: 'card' }))].map(x => `<button class="row has-ic" data-act="pm" data-id="${x.id}"><span class="row-ic">${icon(x.ic)}</span><span class="row-main"><span class="row-t">${esc(x.t)}</span></span>${radio(sel === x.id)}</button>`).join('')}
      <button class="row has-ic" data-act="pmadd"><span class="row-ic">${icon('plus')}</span><span class="row-main"><span class="row-t">Добавить карту</span></span>${icon('right', 'row-ch')}</button></div>`;
  }
  function paintForm(c) {
    phase = 'form';
    c.el.innerHTML = `<div class="sheet-head pay-head"><p class="t-call c-2">${esc(whatFull)}</p><b class="pay-amt tnum">${rub(t.price)}</b></div>
      <div class="sheet-body">
        <div class="group pay-kv">
          ${kv('Клуб', hallName(clubId))}
          ${kv(single ? 'Когда' : 'Срок', term)}
          ${kv('Оплата', methodName(methodId()), 'pmtoggle')}
          ${methodsOpen ? methodList() : ''}
        </div>
        <p class="pay-show">${icon('info')}<span>${T('Это показ приложения: деньги не списываются')}</span></p>
      </div>
      <div class="sheet-foot"><button class="hold" type="button" data-nodrag aria-label="Удерживайте, чтобы оплатить ${rub(t.price)}"><i class="hold-fill"></i><i class="hold-run"></i><span class="hold-t">Удерживайте, чтобы оплатить</span></button></div>`;
    bindHold(c);
  }
  function bindHold(c) {
    offHold && offHold();
    const btn = $('.hold', c.el), fill = $('.hold-fill', btn);
    const mf = motion(0, v => { fill.style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(4)})`; });
    const fire = () => { if (busy || phase !== 'form') return; haptic('light'); pay(c, btn); };
    const offP = hold(btn, {
      ms: 900,
      start() { if (busy) return; haptic('light'); btn.classList.add('is-holding'); },
      progress(p) { if (!busy) mf.set(p); },
      cancel() { btn.classList.remove('is-holding'); mf.to(0, 'snap'); },
      done() { mf.jump(1); fire(); },
    });
    // клавиатура: удержание Enter или пробела
    let kraf = 0, kt0 = 0;
    const kd = e => { if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat || busy) return; e.preventDefault(); kt0 = performance.now(); btn.classList.add('is-holding'); const loop = n => { const p = Math.min(1, (n - kt0) / 900); mf.set(p); if (p >= 1) { kraf = 0; fire(); return; } kraf = requestAnimationFrame(loop); }; kraf = requestAnimationFrame(loop); };
    const ku = e => { if (!kraf) return; cancelAnimationFrame(kraf); kraf = 0; btn.classList.remove('is-holding'); mf.to(0, 'snap'); };
    btn.addEventListener('keydown', kd); btn.addEventListener('keyup', ku); btn.addEventListener('blur', ku);
    btn.addEventListener('click', e => e.preventDefault());
    offHold = () => { offP(); btn.removeEventListener('keydown', kd); btn.removeEventListener('keyup', ku); btn.removeEventListener('blur', ku); };
  }
  function setBusy(v) { busy = v; s.wrap.classList.toggle('is-busy', v); if (v) s.el.setAttribute('data-nodrag', ''); else s.el.removeAttribute('data-nodrag'); }

  async function pay(c, btn) {
    setBusy(true); phase = 'bank';
    btn.classList.remove('is-holding'); btn.classList.add('is-bank');
    $('.hold-t', btn).textContent = 'Ждём ответ банка';
    const fromRect = btn.getBoundingClientRect();
    const method = methodId();
    let call;
    if (PAYFAIL) call = wait(650).then(() => ({ ok: false }));
    else if (!online()) call = Promise.resolve({ ok: false, net: true });
    else if (mode === 'single') call = backend.buySingle({ tariffId: t.id, method });
    else if (mode === 'renew') call = backend.renew({ tariffId: t.id, method });
    else call = backend.buy({ tariffId: t.id, start: period.start, method });
    let res;
    try { res = (await Promise.all([call, wait(480)]))[0]; } catch { res = { ok: false }; }
    setBusy(false);
    if (!res?.ok) return paintFail(c, res?.net);
    payment = res.payment; onPaid && onPaid();
    backend.flag('pay.' + payment.id, single ? { date: today() } : { start: period.start, end: period.end, months: t.months });
    paintDone(c, fromRect);
  }

  function paintFail(c, net) {
    phase = 'fail'; haptic('error');
    c.el.innerHTML = `<div class="sheet-body pay-fail">
        <span class="pay-fail-ic">${icon('warn')}</span>
        <h2 class="t-title2">${net ? 'Нет сети, оплата не прошла' : 'Банк не подтвердил оплату'}</h2>
        <p class="t-call c-2">${T(net ? 'Деньги не списаны. Проверьте интернет и попробуйте ещё раз' : 'Деньги не списаны. Попробуйте ещё раз или выберите другой способ оплаты')}</p>
      </div>
      <div class="sheet-foot"><button class="btn btn-y" data-act="retry">Попробовать ещё раз</button><button class="btn btn-quiet" data-act="close">Закрыть</button></div>`;
    c.refresh();
  }

  function paintDone(c, fromRect) {
    phase = 'done';
    const m = membership(), u = me(), p = payment, planned = mode === 'buy' && period.start !== today();
    const card = single
      ? clubCard({ kind: 'yellow', name: u?.name || '', line: `${club(clubId).short}, разовое посещение`, note: 'сегодня' })
      : clubCard({ kind: 'black', name: u?.name || '', line: `${club(clubId).short}, ${hallLabel(clubId).toLowerCase()}`, big: String(m?.left || 0), unit: days(m?.left || 0), note: planned ? `с ${fmt.day(period.start)}` : `до ${fmt.dayY(m?.end || period.end)}`, pct: 0 });
    const head = single ? 'Разовое посещение оплачено' : mode === 'renew' ? `Продлили до ${fmt.dayY(m?.end || period.end)}` : 'Абонемент оформлен';
    const lead = planned ? `Пропуск заработает ${fmt.day(period.start)}` : 'Пропуск уже работает';
    const when = fmt.time(p.t);
    c.el.innerHTML = `<div class="sheet-body pay-done">
        <div class="issue"><div class="issue-card">${card}</div></div>
        <div class="pay-done-t rise">
          <h2 class="t-title2"><i class="pay-ok">${icon('check')}</i>${esc(head)}</h2>
          <p class="t-call c-2">${esc(lead)}</p>
        </div>
        <div class="group pay-got rise">
          <button class="row has-ic" data-act="receipt"><span class="row-ic">${icon('receipt')}</span><span class="row-main"><span class="row-t">${esc(`Оплачено ${rub(p.amount)}`)}</span><span class="row-s">${esc(`${p.method}, ${when}, № ${p.receipt}`)}</span></span>${icon('right', 'row-ch')}</button>
          ${!single && m?.guestLeft ? `<button class="row has-ic" data-act="guest"><span class="row-ic">${icon('user-plus')}</span><span class="row-main"><span class="row-t">Позвать друга на тренировку</span><span class="row-s">${esc(`В абонементе ${count(m.guestLeft, 'гостевой визит', 'гостевых визита', 'гостевых визитов')}`)}</span></span>${icon('right', 'row-ch')}</button>` : ''}
        </div>
      </div>
      <div class="sheet-foot pay-done-f rise"><button class="btn btn-y" data-act="pass">Открыть пропуск</button><button class="btn btn-line" data-act="done">Готово</button></div>`;
    c.refresh();
    // карта вырастает из кнопки и встаёт на место: только перенос и пропорциональный масштаб
    const host = $('.issue-card', c.el), cc = $('.ccard', host), r = host.getBoundingClientRect();
    const k0 = Math.max(.16, Math.min(.6, fromRect.height / r.height));
    const dx = fromRect.left + fromRect.width / 2 - (r.left + r.width / 2), dy = fromRect.top + fromRect.height / 2 - (r.top + r.height / 2);
    const mc = motion(0, v => { const k = k0 + (1 - k0) * v; host.style.transform = `translate3d(${(dx * (1 - v)).toFixed(2)}px,${(dy * (1 - v)).toFixed(2)}px,0) scale(${k.toFixed(4)})`; host.style.opacity = Math.min(1, .25 + v * 2.2).toFixed(3); });
    let stopped = false;
    const numEl = $('.ccard-num b', host), barEl = $('.ccard-bar i', host), to = m?.left || 0;
    const landed = () => {
      if (stopped) return; stopped = true;
      host.style.transform = ''; host.style.opacity = '';
      if (cc) { cc.classList.remove('is-lit'); void cc.offsetWidth; cc.classList.add('is-lit'); }
      if (numEl) tween(800, k => { if (!skip?.done) numEl.textContent = num(to * k); }).then(() => { numEl.textContent = num(to); });
    };
    haptic('success');
    if (numEl) numEl.textContent = '0';
    mc.to(1, 'object').then(ok => { if (ok) landed(); });
    // касание пролистывает выдачу до конца
    skip = { done: false };
    const sk = () => { if (stopped) { if (numEl) { skip.done = true; numEl.textContent = num(to); } return; } mc.stop(); landed(); skip.done = true; if (numEl) numEl.textContent = num(to); $$('.rise', c.el).forEach(x => x.classList.add('is-skip')); };
    c.el.addEventListener('pointerdown', sk, { once: true });
    if (barEl) barEl.parentElement.remove();
  }

  function finish(res, p) {
    if (typeof res === 'string' && res.startsWith('receipt')) { nav.replace('receipt', { id: p.id }); return; }
    nav.popToRoot(); nav.tab('today');
    if (res === 'pass') setTimeout(() => go('pass'), 160);
    if (res === 'guest') setTimeout(() => go('guest'), 160);
  }

  function table(c) {
    return {
      pmtoggle: () => { methodsOpen = !methodsOpen; haptic('select'); paintForm(c); c.refresh(); },
      pm: b => { haptic('select'); backend.setPayMethod(b.dataset.id); methodsOpen = false; paintForm(c); c.refresh(); },
      pmadd: async () => { const card = await openAddCard(); if (card) { methodsOpen = false; if (phase === 'form') { paintForm(c); c.refresh(); } } },
      retry: () => { paintForm(c); c.refresh(); },
      close: () => c.close(),
      pass: () => c.close('pass'),
      done: () => c.close('done'),
      receipt: () => c.close('receipt'),
      guest: () => c.close('guest'),
    };
  }
  return s;
}

/* ═════════════ платежи ═════════════ */
const KIND_IC = { buy: 'idcard', renew: 'refresh', single: 'ticket' };
const monthKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const monthLabel = t => { const d = new Date(t); return `${cap(fmt.month(d))}${d.getFullYear() !== now().getFullYear() ? ' ' + d.getFullYear() : ''}`; };

screen('payments', ctx => {
  const paint = () => {
    const ps = payments(), y = now().getFullYear(), inYear = ps.filter(p => new Date(p.t).getFullYear() === y), sum = inYear.reduce((a, p) => a + (p.amount || 0), 0);
    const sc = $('.scroll', ctx.el), keep = sc ? sc.scrollTop : 0;
    if (!ps.length) {
      ctx.el.innerHTML = page({ title: 'Платежи', body: `<div class="sec pays-empty"><span class="pays-empty-ic">${icon('receipt')}</span><h2 class="t-title2">Платежей пока нет</h2><p class="t-call c-2">${T('Здесь появятся оплаты абонементов, продлений и разовых посещений, с подтверждением к каждой')}</p></div>`, foot: `<button class="btn btn-y" data-act="buy">Выбрать абонемент</button>` });
      requestAnimationFrame(() => ctx.scroller()?.dispatchEvent(new Event('scroll')));
      return;
    }
    const groups = []; for (const p of ps) { const k = monthKey(p.t); let g = groups.find(x => x.k === k); if (!g) groups.push(g = { k, t: p.t, list: [] }); g.list.push(p); }
    ctx.el.innerHTML = page({
      title: 'Платежи', sub: inYear.length ? `В ${y} году ${count(inYear.length, 'платёж', 'платежа', 'платежей')} на ${rub(sum)}` : '',
      body: `<div class="pays rise">${groups.map(g => `<section class="sec"><div class="sec-h"><h2 class="t-head">${esc(monthLabel(g.t))}</h2><span class="t-foot c-2 tnum">${rub(g.list.reduce((a, p) => a + p.amount, 0))}</span></div>
        <div class="group">${g.list.map(p => `<button class="row has-ic pay-row" data-act="open" data-id="${p.id}"><span class="pay-row-ic">${icon(KIND_IC[p.kind] || 'card')}</span>
          <span class="row-main"><span class="row-t">${esc(p.title)}</span><span class="row-s">${esc(p.sub)}</span><span class="row-s">${esc(`${fmt.day(p.t)}, ${p.method}`)}</span></span>
          <span class="pay-row-v"><b class="tnum">${rub(p.amount)}</b></span></button>`).join('')}</div></section>`).join('')}</div>`,
    });
    const s2 = $('.scroll', ctx.el); if (s2) { s2.scrollTop = keep; requestAnimationFrame(() => s2.dispatchEvent(new Event('scroll'))); }
  };
  paint();
  ctx.acts({ open: b => nav.push('receipt', { id: b.dataset.id }, { from: b }), buy: () => go('buy') });
  const off = store.sub(() => paint());
  return { destroy() { off(); } };
});

/* ═════════════ подтверждение оплаты ═════════════ */
screen('receipt', ctx => {
  const p = payments().find(x => x.id === ctx.params.id);
  if (!p) {
    ctx.el.innerHTML = page({ title: 'Подтверждение оплаты', body: `<div class="sec pays-empty"><span class="pays-empty-ic">${icon('receipt')}</span><h2 class="t-title2">Платёж не найден</h2><p class="t-call c-2">${T('Все оплаты из приложения лежат в ленте платежей')}</p></div>`, foot: `<button class="btn" data-act="list">Открыть платежи</button>` });
    ctx.acts({ list: () => nav.replace('payments') });
    return {};
  }
  const flags = store.get().flags, info = flags['pay.' + p.id] || null, m = membership();
  let term = '';
  if (info?.date) term = `Сегодня, ${fmt.dayY(info.date)}`.replace('Сегодня, ', iso(p.t) === today() ? 'Сегодня, ' : '');
  else if (info?.start) term = `${fmt.dayY(info.start)} – ${fmt.dayY(info.end)}`;
  else if (p.kind === 'buy' && m && m.start === iso(p.t)) term = `${fmt.dayY(m.start)} – ${fmt.dayY(addMonths(m.start, m.months || 12))}`;
  if (p.kind === 'single' && !term) term = fmt.dayY(p.t);
  const when = `${fmt.dayY(p.t)}, ${fmt.time(p.t)}`;
  const rows = [['Клуб', p.sub], term && [p.kind === 'single' ? 'Дата посещения' : 'Срок', term], ['Способ', p.method], ['Дата и время', when], ['Номер', p.receipt]].filter(Boolean);
  ctx.el.innerHTML = page({
    title: 'Подтверждение оплаты', large: false,
    body: `<div class="sec rcpt rise">
      <div class="rcpt-doc">
        <div class="rcpt-top"><span class="rcpt-ok">${icon('check')}</span><span class="t-call c-2">Оплачено</span></div>
        <b class="rcpt-sum tnum">${rub(p.amount)}</b>
        <p class="t-call c-2 rcpt-what">${esc(p.title)}</p>
        <div class="rcpt-rows">${rows.map(([k, v]) => `<div class="kv"><span>${esc(k)}</span><b class="${k === 'Номер' ? 'tnum sel' : ''}">${T(String(v))}</b></div>`).join('')}</div>
      </div></div>`,
    foot: `<button class="btn btn-ink" data-act="share">${icon('share')}Поделиться</button>`,
  });
  ctx.el.classList.add('has-foot');
  ctx.acts({
    share: async () => {
      const text = ['Atletica, подтверждение оплаты', p.title, p.sub, term && (p.kind === 'single' ? `Дата посещения: ${term}` : `Срок: ${term}`), `Сумма: ${rub(p.amount)}`, `Способ: ${p.method}`, `Дата и время: ${when}`, `Номер: ${p.receipt}`].filter(Boolean).join('\n');
      const r = await share({ title: 'Подтверждение оплаты', text });
      if (r === 'copied') toast('Текст подтверждения скопирован', { icon: icon('copy') });
      else if (r === false) toast('Поделиться не получилось. Номер подтверждения можно выделить и скопировать');
    },
  });
  return {};
});
