// «Сегодня»: одна фраза о главном, клубная карта, запас по абонементу, зал по часам, ближайшее дело, неделя, жизнь клуба.
// Фразу вверху говорит клуб: касание по ней открывает разговор с онлайн-помощником.
import { screen, nav } from '../core/nav.js';
import { $, $$, esc, count, plural, fmt, iso, typo, rub } from '../core/dom.js';
import { icon, clubCard, countUp, photo, drawIn } from '../core/ui.js';
import { dayArea, hourText } from '../core/charts.js';
import { haptic } from '../core/platform.js';
import { toast } from '../core/sheet.js';
import { store, me, side, myClub, membership, hallStatus, statusLine, loadToday, loadWord, rhythm, todayFocus, hallLabel, now, untilWord, nextBooking, unread, clubHero, trainersFor, news, access, singleFor, priceFrom, hasClasses, classesOn, club, hhmm } from '../data/model.js';
import { go } from './routes.js';

const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const days = n => plural(n, 'день', 'дня', 'дней');

function cardOf(m, st) {
  const u = me(), c = myClub(), line = `${c.short}, ${hallLabel(c.id).toLowerCase()}`, single = store.get().single;
  if (!m && single && single.date === iso(now())) return clubCard({ kind: 'yellow', name: u.name, line: `${club(single.clubId).short}, разовое посещение`, note: 'сегодня', act: 'pass' });
  if (!m) return clubCard({ kind: 'ghost', name: 'Карты пока нет', line: 'Она появится здесь сразу после оплаты', act: 'buy' });
  const note = m.state === 'frozen' ? `на паузе по ${fmt.day(m.frozenLast)}` : m.state === 'expired' ? `закончился ${fmt.day(m.end)}` : m.state === 'planned' ? `с ${fmt.day(m.start)}` : `до ${fmt.dayY(m.end)}`;
  return clubCard({ kind: 'black', name: u.name, line, big: m.state === 'expired' ? '' : String(m.left), unit: m.state === 'expired' ? '' : days(m.left), note, act: 'pass', state: m.state });
}

/** Запас по абонементу: четыре круглых действия, под каждым — сколько осталось */
function pockets(m) {
  const p = (act, ic, label, sub, off) => `<button class="act ${off ? 'is-off' : ''}" data-act="${act}"><i>${icon(ic)}</i><span>${label}</span><em>${sub}</em></button>`;
  return `<div class="acts pockets">
    ${m.state === 'frozen' ? p('unfreeze', 'play', 'Вернуться', `ещё ${m.frozenLeft} дн.`) : p('freeze', 'snow', 'Пауза', m.freezeLeft ? `${m.freezeLeft} дн.` : 'нет дней', !m.freezeLeft)}
    ${p('guest', 'user-plus', 'Гость', m.guestLeft ? `${m.guestLeft} ${plural(m.guestLeft, 'визит', 'визита', 'визитов')}` : 'нет визитов', !m.guestLeft)}
    ${p('cocktail', 'glass', 'Коктейль', m.cocktailsLeft ? `осталось ${m.cocktailsLeft}` : 'закончились', !m.cocktailsLeft)}
    ${m.state === 'soon' ? p('payments', 'receipt', 'Платежи', 'история') : p('renew', 'refresh', 'Продлить', `до ${fmt.short(m.end)}`)}
  </div>`;
}

function hallBlock(c, st, ld) {
  const d = now();
  return `<section class="sec"><button class="hall tap" data-act="club">
      <span class="hall-ph">${photo(clubHero(c.id), '', '', false)}</span>
      <span class="hall-t"><b>${esc(c.short)}</b><span>${esc(st.open ? `открыт ${untilWord(st.closeAt)}` : statusLine(c.id).toLowerCase())}</span></span>
      <span class="hall-now" data-tip>${st.open && ld.now != null ? esc(`сейчас ${loadWord(ld.now)}`) : ''}</span>
    </button>
    ${ld.curve.length ? `<div class="hall-chart" data-area></div>` : `<p class="t-call c-2 hall-none">${esc(typo(st.shared && !st.mineToday ? 'Сегодня зал занят: в общих залах мужские и женские дни чередуются.' : 'Сегодня зал закрыт.'))}</p>`}
  </section>`;
}

function nextBlock(m) {
  const nb = nextBooking(), sd = side(), c = myClub();
  if (nb) {
    return `<section class="sec"><div class="sec-h"><h2 class="t-head">Вы записаны</h2><button class="more" data-act="bookings">Все записи</button></div>
      <button class="nextb tap" data-act="bookings"><span class="nextb-d"><b>${esc(nb.time)}</b><span>${esc(fmt.rel(nb.date))}</span></span><span class="nextb-t"><b>${esc(nb.title)}</b><span>${esc([nb.trainer, club(nb.clubId).short].filter(Boolean).join(', '))}${nb.wait ? `, вы ${nb.wait}-й в листе ожидания` : ''}</span></span>${icon('right', 'row-ch')}</button></section>`;
  }
  if (sd === 'women' && hasClasses('women')) {
    let c1 = null; for (let i = 0; i < 3 && !c1; i++) c1 = classesOn(new Date(now().getTime() + i * 864e5), { sd }).find(x => !x.past && x.left > 0);
    if (c1) return `<section class="sec"><div class="sec-h"><h2 class="t-head">Ближайшее занятие</h2><button class="more" data-act="book">Расписание</button></div>
      <button class="nextb tap" data-act="book"><span class="nextb-d"><b>${esc(c1.time)}</b><span>${esc(fmt.rel(c1.date))}</span></span><span class="nextb-t"><b>${esc(c1.title)}</b><span>${esc(`${c1.trainer}, ${club(c1.clubId).short}, свободно ${c1.left} ${plural(c1.left, 'место', 'места', 'мест')}`)}</span></span>${icon('right', 'row-ch')}</button></section>`;
  }
  const ts = trainersFor(m ? m.clubId : c.id, sd).filter(t => t.photo).slice(0, 4);
  if (!ts.length) return '';
  return `<section class="sec"><div class="sec-h"><h2 class="t-head">Тренировка с тренером</h2><button class="more" data-act="trainers">Все тренеры</button></div>
    <div class="faces" data-scroll>${ts.map(t => `<button class="face tap" data-act="trainer" data-id="${t.id}"><span class="face-ph">${photo(t.photo, t.name)}</span><b>${esc(t.name)}</b><span>${esc((t.experience || '').replace(/^Стаж\s*/i, 'стаж '))}</span></button>`).join('')}</div></section>`;
}

function weekBlock(r) {
  const left = Math.max(0, r.goal - r.count);
  const say = r.count >= r.goal ? 'Цель недели взята' : r.count === 0 ? `На этой неделе пока без зала` : `${r.count} из ${r.goal} на этой неделе`;
  return `<section class="sec"><button class="weekb tap" data-act="form"><span class="weekb-t"><b class="t-head">${esc(say)}</b><span class="t-foot c-2">${r.streak > 1 ? esc(`${count(r.streak, 'неделя', 'недели', 'недель')} подряд`) : esc(left ? `до цели ${left} ${plural(left, 'тренировка', 'тренировки', 'тренировок')}` : 'так держать')}</span></span>
    <span class="wk">${r.week.map((d, i) => `<i class="${d.on ? 'is-on' : ''} ${d.today ? 'is-today' : ''}">${WD[i]}</i>`).join('')}</span></button></section>`;
}

function newsBlock() {
  const ns = news().slice(0, 5); if (!ns.length) return '';
  return `<section class="sec"><div class="sec-h"><h2 class="t-head">В клубе</h2></div>
    <div class="newsr" data-scroll>${ns.map(n => `<button class="newsc tap ${n.image ? '' : 'is-text'}" data-act="news" data-id="${esc(n.id)}"><span class="newsc-ph">${n.image ? photo(n.image, '') : `<em>${esc(typo(n.lede || n.title))}</em>`}</span><b>${esc(n.title)}</b><span>${esc(fmt.day(n.date))}</span></button>`).join('')}</div></section>`;
}

function guestBlock(c) {
  const pf = priceFrom(c.id), sg = singleFor(c.id);
  return `<div class="sec" style="margin-top:16px"><button class="btn btn-y" data-act="buy">Выбрать абонемент</button>
    ${sg ? `<button class="btn btn-quiet" data-act="single">Разовое посещение, ${rub(sg.price)}</button>` : ''}</div>`;
}

function render(ctx) {
  const m = membership(), c = myClub(), st = hallStatus(c.id), ld = loadToday(c.id), r = rhythm(), f = todayFocus(), d = now(), nowH = d.getHours() + d.getMinutes() / 60, a = access();
  const cta = m && f.cta && (m.state === 'soon' || m.state === 'expired') ? `<div class="sec" style="margin-top:12px"><button class="btn ${m.state === 'frozen' ? 'btn-ink' : 'btn-y'}" data-act="${f.cta.go}">${esc(f.cta.label)}</button></div>` : '';
  const sc = ctx.el.querySelector('.scroll'), keep = sc ? sc.scrollTop : 0;
  ctx.el.innerHTML = `<div class="scroll home">
    <header class="home-top">
      <button class="ava" data-act="profile" aria-label="Профиль">${esc((me()?.name || 'A')[0])}</button>
      <span class="bar-sp"></span>
      <button class="ibtn" data-act="ask" aria-label="Спросить клуб">${icon('chat')}</button>
      <button class="ibtn bellb ${unread() ? 'has-dot' : ''}" data-bell data-act="notes" aria-label="Уведомления">${icon('bell')}</button>
    </header>
    <button class="say" data-act="ask"><h1 class="t-title">${esc(typo(f.title))}<span> ${esc(typo(f.sub))}</span></h1></button>
    <div class="sec home-card">${cardOf(m, st)}</div>
    ${cta}
    ${m && m.state !== 'expired' ? `<div class="sec" style="margin-top:20px">${pockets(m)}</div>` : ''}
    ${!m && !a.ok ? guestBlock(c) : ''}
    ${!m && a.ok ? `<div class="sec" style="margin-top:16px"><button class="btn btn-line" data-act="buy">Выбрать абонемент</button></div>` : ''}
    ${hallBlock(c, st, ld)}
    ${nextBlock(m)}
    ${m ? weekBlock(r) : ''}
    ${newsBlock()}
  </div>`;
  ctx.el.querySelector('.scroll').scrollTop = keep;
  const tip = $('[data-tip]', ctx.el), base = tip?.textContent || '', host = $('[data-area]', ctx.el);
  if (host) dayArea(host, { curve: ld.curve, nowH: st.open ? nowH : null, onScrub(h, v) { tip.textContent = h == null ? base : `в ${hourText(h)} ${loadWord(v)}`; tip.classList.toggle('is-live', h != null); } });
}

screen('today', ctx => {
  let dirty = false, shown = true, first = true;
  const paint = () => { render(ctx); if (first) { first = false; drawIn(ctx.el); const n = $('.ccard-num b', ctx.el); if (n) countUp(n, +n.textContent, { ms: 700 }); } };
  paint();
  const off = store.sub(() => { if (shown) paint(); else dirty = true; });
  const tick = setInterval(() => { if (shown && document.visibilityState === 'visible' && !$('.is-scrub', ctx.el)) paint(); }, 60000);
  ctx.acts({
    profile: () => go('profile'), notes: () => go('notes'), payments: () => go('payments'), ask: () => go('ask'), pass: () => go('pass'), buy: () => go('buy'), single: () => go('single'),
    renew: () => go('renew'), freeze: b => (b.classList.contains('is-off') ? toast('Дни паузы закончились') : go('freeze')), unfreeze: () => go('unfreeze'),
    guest: b => (b.classList.contains('is-off') ? toast('Гостевые визиты закончились') : go('guest')), cocktail: b => (b.classList.contains('is-off') ? toast('Коктейли по абонементу закончились') : go('cocktail')),
    club: () => go('club:' + myClub().id), bookings: () => go('bookings'), book: () => go('book'), trainers: () => go('trainers'), trainer: b => go('trainer:' + b.dataset.id),
    form: () => go('form'), news: b => go('news:' + b.dataset.id),
  });
  return { show() { shown = true; if (dirty) { dirty = false; paint(); } }, hide() { shown = false; }, destroy() { off(); clearInterval(tick); } };
});
