// Профиль: человек, абонемент, деньги, уведомления, вибрация, навигатор, поддержка, документы, сторона зала, выход.
// Способы оплаты: СБП и карты, основная выбирается касанием, карта добавляется и удаляется сразу, без звонков и ресепшена.
import { screen, nav } from '../core/nav.js';
import { route, go } from './routes.js';
import { page, icon, row, group } from '../core/ui.js';
import { $, $$, esc, fmt, typo, acts, count, rub, iso } from '../core/dom.js';
import { openSheet, actionSheet, toast } from '../core/sheet.js';
import { hold } from '../core/gesture.js';
import { haptic, routeLinks, setHaptics } from '../core/platform.js';
import { store, me, side, membership, myClub, hallLabel, payments, sideWord } from '../data/model.js';
import * as backend from '../data/backend.mock.js';
import { needNet, busy } from './membership.js';

const VERSION = '2.0.0';
const S = () => store.get();
const sw = (on, act, label) => `<button type="button" class="sw" role="switch" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}" data-act="${act}"></button>`;
const cardName = c => `${c.brand} •• ${c.last4}`;
const methodName = id => (id === 'sbp' ? 'СБП' : (S().cards.find(c => c.id === id) ? cardName(S().cards.find(c => c.id === id)) : 'СБП'));
/** Вошёл «посмотреть без входа»: имя «Гость», номера нет */
const isAnon = u => !!u && u.name === 'Гость' && !u.phone;
const routeTitle = id => routeLinks([0, 0], '').find(x => x.id === id)?.title || '';

function memValue(m) {
  if (!m) return 'нет';
  if (m.state === 'expired') return 'закончился';
  if (m.state === 'frozen') return 'на паузе';
  if (m.state === 'planned') return `с ${fmt.short(m.start)}`;
  return `до ${fmt.short(m.end)}`;
}

/** Меняем тему на глазах: цвета перетекают, а не щёлкают */
function sideFade() {
  const h = document.documentElement;
  h.classList.add('side-fade'); clearTimeout(sideFade.t);
  sideFade.t = setTimeout(() => h.classList.remove('side-fade'), 700);
}

/* ───────── профиль ───────── */
screen('profile', ctx => {
  let offHold = null;
  const paint = () => {
    const u = me() || { name: '', phone: '' }, anon = isAnon(u), m = membership(), c = myClub(), sd = side(), st = S().settings;
    const sc = ctx.el.querySelector('.scroll'), keep = sc ? sc.scrollTop : 0;
    ctx.el.innerHTML = page({
      title: 'Профиль', large: false,
      body: `<div class="pf">
        <div class="pf-me">
          <span class="pf-ava">${esc((u.name || 'A').trim()[0] || 'A')}</span>
          <div class="pf-who"><h1 class="t-title2">${esc(anon ? 'Вы смотрите без входа' : u.name)}</h1>${anon ? '' : `<p class="t-call c-2">${esc(u.phone || '')}</p>`}<p class="t-foot c-3">${esc(`${c.short}, ${hallLabel(c.id).toLowerCase()}`)}</p></div>
        </div>
        ${anon ? `<div class="sec pf-in"><p class="t-call c-2">${esc(typo('Войдите по номеру телефона: абонемент, записи и гости будут храниться за вами.'))}</p><button class="btn btn-y" data-act="signin">Войти по номеру</button></div>` : ''}
        <section class="sec">${group([
          row({ ic: 'idcard', title: 'Абонемент', sub: m && m.state !== 'expired' ? [m.freezeLeft ? `${count(m.freezeLeft, 'день', 'дня', 'дней')} паузы` : '', m.guestLeft ? count(m.guestLeft, 'гостевой визит', 'гостевых визита', 'гостевых визитов') : ''].filter(Boolean).join(', ') : '', value: memValue(m), act: 'mem', chev: true }),
          row({ ic: 'card', title: 'Способы оплаты', value: methodName(S().payMethod), act: 'cards', chev: true }),
          row({ ic: 'receipt', title: 'Платежи', sub: payments().length ? `Последний ${fmt.day(iso(payments()[0].t))}, ${rub(payments()[0].amount)}` : '', value: payments().length ? String(payments().length) : '', act: 'payments', chev: true }),
        ])}</section>
        <section class="sec">${group([
          row({ ic: 'bell', title: 'Уведомления', value: st.push ? 'включены' : 'выключены', act: 'settings', chev: true }),
          row({ ic: 'tap', title: 'Вибрация', sub: 'Отклик на нажатия и оплату', right: sw(st.haptics, 'haptics', 'Вибрация') }),
          row({ ic: 'nav', title: 'Маршруты', value: routeTitle(S().routeApp) || 'спрашивать', act: 'routes', chev: true }),
        ])}</section>
        <section class="sec">${group([
          row({ ic: 'headset', title: 'Поддержка', sub: 'Вопрос администратору клуба', act: 'support', chev: true }),
          row({ ic: 'doc', title: 'Документы', act: 'docs', chev: true }),
        ])}</section>
        <section class="sec">${group([
          anon ? '' : row({ ic: 'pencil', title: 'Изменить имя', value: u.name, act: 'name', chev: true }),
          row({ ic: 'swap', title: 'Зал', value: sd === 'women' ? 'женский' : 'мужской', act: 'side', chev: true }),
        ].filter(Boolean))}</section>
        ${anon ? '' : `<section class="sec">${group([row({ ic: 'signout', title: 'Выйти', act: 'out', danger: true })])}</section>
        <button class="pf-del" type="button" data-act="del">Удалить аккаунт</button>`}
        <p class="pf-ver" data-ver>Atletica ${VERSION}</p>
      </div>`,
    });
    ctx.el.querySelector('.scroll').scrollTop = keep;
    offHold?.();
    const v = $('[data-ver]', ctx.el);
    offHold = hold(v, { ms: 700, start: () => v.classList.add('is-hold'), cancel: () => v.classList.remove('is-hold'), done: () => { v.classList.remove('is-hold'); haptic('medium'); openShow(); } });
  };
  paint();
  const off = store.sub(() => paint());
  ctx.acts({
    mem: () => nav.push('membership'), cards: () => nav.push('cards'), payments: () => go('payments'), settings: () => nav.push('settings'),
    support: () => go('support'), docs: () => go('docs'),
    haptics: b => { const on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(on)); setHaptics(on); if (on) haptic('select'); backend.setSetting('haptics', on); },
    routes: async () => {
      const list = routeLinks([0, 0], ''), cur = S().routeApp;
      const id = await actionSheet({ title: 'Каким навигатором строить маршрут', note: 'Маршрут до клуба откроется сразу в нём.', items: [...list.map(x => ({ id: x.id, title: x.title, icon: cur === x.id ? icon('check', 'as-ck') : '<i class="as-sp"></i>' })), { id: 'ask', title: 'Спрашивать каждый раз', icon: !cur ? icon('check', 'as-ck') : '<i class="as-sp"></i>' }] });
      if (!id) return;
      await backend.setRouteApp(id === 'ask' ? null : id); toast(id === 'ask' ? 'Будем спрашивать каждый раз' : `Маршруты откроются в приложении «${routeTitle(id)}»`);
    },
    name: () => openName(),
    side: () => openSide(),
    del: () => openDelete(),
    signin: async () => { haptic('light'); await backend.signOut(); setTimeout(() => nav.reload(), 0); },
    out: async () => {
      const id = await actionSheet({ title: 'Выйти из приложения?', note: 'Абонемент и платежи никуда не денутся. Чтобы войти снова, понадобится код из СМС.', items: [{ id: 'out', title: 'Выйти', danger: true }] });
      if (id !== 'out') return;
      await backend.signOut();
      setTimeout(() => nav.reload(), 0);
    },
  });
  return { destroy() { off(); offHold?.(); } };
});

/* ───────── уведомления ───────── */
screen('settings', ctx => {
  const KINDS = [
    { k: 'remind', ic: 'calendar-check', title: 'Записи и напоминания', sub: 'Подтверждение записи и напоминание перед занятием' },
    { k: 'crowd', ic: 'users', title: 'Загруженность зала', sub: 'Когда в вашем зале становится свободнее' },
    { k: 'news', ic: 'bell', title: 'Новости клуба', sub: 'Что нового в клубах Atletica' },
  ];
  const paint = () => {
    const st = S().settings;
    ctx.el.innerHTML = page({
      title: 'Уведомления',
      body: `<div class="st">
        <section class="sec st-first">${group([row({ ic: 'bell', title: 'Присылать уведомления', sub: st.push ? 'Выберите ниже, о чём именно' : 'Сейчас приложение молчит', right: sw(st.push, 'push', 'Присылать уведомления') })])}</section>
        <section class="sec ${st.push ? '' : 'is-off'}"><div class="sec-h"><h2 class="t-head">О чём</h2></div>
          ${group(KINDS.map(x => row({ ic: x.ic, title: x.title, sub: x.sub, right: sw(st.push && st[x.k], 'k', x.title).replace('data-act="k"', `data-act="k" data-k="${x.k}" ${st.push ? '' : 'aria-disabled="true"'}`) })))}
          <p class="hint st-hint">${esc(typo(st.push ? 'Всё, что пришло, остаётся в разделе «Уведомления» на главной: колокольчик справа вверху.' : 'Включите уведомления, чтобы выбрать, какие присылать.'))}</p>
        </section>
      </div>`,
    });
  };
  paint();
  const off = store.sub(() => paint());
  const flip = async (b, key) => {
    if (!needNet()) return;
    const on = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(on)); haptic('select');
    await backend.setSetting(key, on);
  };
  ctx.acts({ push: b => flip(b, 'push'), k: b => flip(b, b.dataset.k) });
  // выключенные строки объясняют, почему не нажимаются
  ctx.el.addEventListener('click', e => { if (e.target.closest('.is-off .sw')) toast('Сначала включите уведомления'); });
  return { destroy() { off(); } };
});

/* ───────── способы оплаты ───────── */
screen('cards', ctx => {
  let armed = null, armT = 0;
  const paint = () => {
    const s = S(), sel = s.payMethod;
    const radio = on => `<span class="rd ${on ? 'is-on' : ''}" aria-hidden="true">${on ? icon('check') : ''}</span>`;
    ctx.el.innerHTML = page({
      title: 'Способы оплаты',
      sub: 'Основной способ подставится при оплате. Поменять его можно и перед покупкой.',
      body: `<div class="cd">
        <section class="sec cd-first">${group([
          `<div class="row has-ic cd-r ${sel === 'sbp' ? 'is-sel' : ''}"><button class="cd-pick" data-act="pick" data-id="sbp" aria-label="Сделать основным: СБП"></button><span class="row-ic cd-ic is-sbp">${icon('bolt')}</span><span class="row-main"><span class="row-t">СБП</span><span class="row-s">Оплата в приложении банка</span></span>${radio(sel === 'sbp')}</div>`,
          ...s.cards.map(c => `<div class="row has-ic cd-r ${sel === c.id ? 'is-sel' : ''}"><button class="cd-pick" data-act="pick" data-id="${c.id}" aria-label="Сделать основной: ${esc(cardName(c))}"></button><span class="row-ic cd-ic">${icon('card')}</span><span class="row-main"><span class="row-t">${esc(cardName(c))}</span><span class="row-s">${sel === c.id ? 'Основная' : 'Банковская карта'}</span></span>
            <button class="cd-del ${armed === c.id ? 'is-armed' : ''}" data-act="del" data-id="${c.id}" aria-label="Удалить карту">${armed === c.id ? '<span>Удалить</span>' : icon('trash')}</button>${radio(sel === c.id)}</div>`),
          `<button class="row has-ic cd-add" type="button" data-act="add"><span class="row-ic">${icon('plus')}</span><span class="row-main"><span class="row-t">Добавить карту</span></span></button>`,
        ])}</section>
        <p class="hint cd-hint">${esc(typo(s.cards.length ? 'Чтобы удалить карту, нажмите на корзину и подтвердите вторым касанием.' : 'Карты пока нет: оплатить можно через СБП.'))}</p>
      </div>`,
    });
  };
  paint();
  const off = store.sub(() => paint());
  ctx.acts({
    pick: async b => { if (b.dataset.id === S().payMethod) return; if (!needNet()) return; haptic('select'); await backend.setPayMethod(b.dataset.id); toast(`Основной способ: ${methodName(b.dataset.id)}`); },
    del: async b => {
      const id = b.dataset.id;
      if (armed !== id) { armed = id; haptic('warning'); paint(); clearTimeout(armT); armT = setTimeout(() => { armed = null; paint(); }, 3500); return; }
      if (!needNet()) return;
      clearTimeout(armT); armed = null; const c = S().cards.find(x => x.id === id);
      await backend.removeCard(id); haptic('success'); toast(`Карту ${c ? cardName(c) : ''} удалили`, { icon: icon('check') });
    },
    add: () => openAddCard(),
  });
  return { destroy() { off(); clearTimeout(armT); } };
});

/* карта: номер с маской, срок; проверка контрольной цифры, чтобы опечатка не ушла в банк */
const luhn = d => { let s = 0; for (let i = 0; i < d.length; i++) { let x = +d[d.length - 1 - i]; if (i % 2) { x *= 2; if (x > 9) x -= 9; } s += x; } return s % 10 === 0; };
const brandOf = d => (/^2/.test(d) ? 'Мир' : /^4/.test(d) ? 'Visa' : /^5/.test(d) ? 'Mastercard' : '');
function openAddCard() {
  return openSheet({
    detents: ['auto'], className: 'sh-card',
    render(ctx) {
      ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Новая карта</h2></div>
        <div class="sheet-body">
          <label class="field cc-num"><input data-num type="text" inputmode="numeric" autocomplete="cc-number" placeholder="Номер карты" maxlength="23"><span class="cc-brand" data-brand></span></label>
          <label class="field cc-exp"><input data-exp type="text" inputmode="numeric" autocomplete="cc-exp" placeholder="Срок, ММ/ГГ" maxlength="5"></label>
          <p class="hint" data-hint>Карта станет основным способом оплаты.</p>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go">Добавить карту</button></div>`;
      const num = $('[data-num]', ctx.el), exp = $('[data-exp]', ctx.el), hint = $('[data-hint]', ctx.el), br = $('[data-brand]', ctx.el);
      const bad = (f, t) => { haptic('warning'); f.closest('.field').classList.add('is-bad'); hint.textContent = t; hint.classList.add('is-bad'); f.focus(); };
      const clear = () => { $$('.field', ctx.el).forEach(f => f.classList.remove('is-bad')); hint.classList.remove('is-bad'); hint.textContent = 'Карта станет основным способом оплаты.'; };
      num.addEventListener('input', () => {
        const d = num.value.replace(/\D/g, '').slice(0, 19), at = num.selectionStart, before = num.value.slice(0, at).replace(/\D/g, '').length;
        num.value = d.replace(/(\d{4})(?=\d)/g, '$1 ');
        let p = 0, k = 0; while (p < num.value.length && k < before) { if (/\d/.test(num.value[p])) k++; p++; }
        try { num.setSelectionRange(p, p); } catch { }
        br.textContent = brandOf(d); clear();
        if (d.length === 16 && luhn(d)) exp.focus();
      });
      exp.addEventListener('input', () => { let d = exp.value.replace(/\D/g, '').slice(0, 4); exp.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; clear(); });
      requestAnimationFrame(() => setTimeout(() => num.focus(), 320));
      acts(ctx.el, {
        go: b => {
          const d = num.value.replace(/\D/g, ''), e = exp.value.replace(/\D/g, '');
          if (d.length < 16 || !luhn(d)) return bad(num, d.length < 16 ? 'В номере карты 16 цифр или больше' : 'Проверьте номер: в нём опечатка');
          const mm = +e.slice(0, 2), yy = +e.slice(2), n = new Date(), cy = n.getFullYear() % 100;
          if (e.length !== 4 || mm < 1 || mm > 12 || yy < cy || (yy === cy && mm < n.getMonth() + 1)) return bad(exp, 'Проверьте срок: месяц и год с лицевой стороны карты');
          if (!needNet()) return;
          busy(b, async () => {
            document.activeElement?.blur?.();
            const c = await backend.addCard({ number: d });
            haptic('success'); ctx.close('ok'); toast(`Добавили ${cardName(c)}, теперь она основная`, { icon: icon('check') });
          });
        },
      });
    },
  });
}

/* ───────── удаление аккаунта: честно, что сотрётся, и второе касание ───────── */
function openDelete() {
  let armed = false, t = 0;
  return openSheet({
    detents: ['auto'], className: 'sh-del',
    render(ctx) {
      ctx.el.innerHTML = `<div class="sheet-head"><span class="sh-ic is-alert">${icon('trash')}</span><h2 class="t-title2">Удалить аккаунт</h2></div>
        <div class="sheet-body">
          <p class="t-body">${esc(typo('С этого телефона сотрутся имя и номер, записи на занятия, история тренировок и платежей, приглашения гостей, карты и настройки. Вернуть их не получится.'))}</p>
          <p class="t-body c-2 dl-p">${esc(typo('Абонемент это не отменит: он числится в клубе. Если хотите расторгнуть его, обратитесь в клуб.'))}</p>
        </div>
        <div class="sheet-foot"><button class="btn dl-btn" data-act="go">Удалить аккаунт</button><button class="btn btn-quiet" data-act="x">Оставить</button></div>`;
      const b = $('[data-act="go"]', ctx.el);
      acts(ctx.el, {
        x: () => ctx.close(),
        go: () => {
          if (!armed) { armed = true; haptic('warning'); b.classList.add('is-armed'); b.textContent = 'Нажмите ещё раз, чтобы удалить'; clearTimeout(t); t = setTimeout(() => { armed = false; b.classList.remove('is-armed'); b.textContent = 'Удалить аккаунт'; }, 4000); return; }
          if (!needNet()) return;
          clearTimeout(t);
          busy(b, async () => { await backend.deleteAccount(); haptic('success'); ctx.close('ok'); setTimeout(() => nav.reload(), 0); });
        },
      });
      return () => clearTimeout(t);
    },
  });
}

/* ───────── имя ───────── */
function openName() {
  return openSheet({
    detents: ['auto'], className: 'sh-name',
    render(ctx) {
      const u = me() || { name: '' };
      ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Как вас зовут</h2><p class="t-call c-2 sh-sub">${esc(typo('Имя видно на клубной карте и в приглашениях гостям.'))}</p></div>
        <div class="sheet-body"><label class="field"><input data-name type="text" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" maxlength="30" value="${esc(u.name)}"></label><p class="hint" data-hint></p></div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="go">Сохранить</button></div>`;
      const inp = $('[data-name]', ctx.el);
      requestAnimationFrame(() => setTimeout(() => { inp.focus(); inp.select(); }, 320));
      inp.addEventListener('input', () => { inp.closest('.field').classList.remove('is-bad'); $('[data-hint]', ctx.el).textContent = ''; });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') $('[data-act="go"]', ctx.el).click(); });
      acts(ctx.el, {
        go: b => {
          const v = inp.value.trim().replace(/\s+/g, ' ');
          if (v.length < 2) { haptic('warning'); inp.closest('.field').classList.add('is-bad'); $('[data-hint]', ctx.el).textContent = 'Напишите имя, хотя бы две буквы'; return; }
          if (v === u.name) return ctx.close();
          if (!needNet()) return;
          busy(b, async () => { document.activeElement?.blur?.(); await backend.updateUser({ name: v }); haptic('success'); ctx.close('ok'); toast('Сохранили', { icon: icon('check') }); });
        },
      });
    },
  });
}

/* ───────── сторона зала ───────── */
function openSide() {
  const cur = side();
  let pick = cur === 'men' ? 'women' : 'men';
  return openSheet({
    detents: ['auto'], className: 'sh-side',
    render(ctx) {
      const paint = () => {
        ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Ваш зал</h2></div>
          <div class="sheet-body">
            ${group(['men', 'women'].map(k => `<button class="row sd-r" type="button" data-act="pick" data-k="${k}"><span class="row-main"><span class="row-t">${sideWord(k, 'hall')}</span>${k === cur ? '<span class="row-s">Сейчас</span>' : ''}</span><span class="rd ${pick === k ? 'is-on' : ''}" aria-hidden="true">${pick === k ? icon('check') : ''}</span></button>`))}
            <p class="hint sd-hint">${esc(typo(pick === cur ? 'Это ваш зал сейчас.' : `Фотографии, тренеры и расписание в приложении станут для ${pick === 'women' ? 'женского' : 'мужского'} зала, оформление тоже поменяется.`))}</p>
          </div>
          <div class="sheet-foot"><button class="btn btn-y" data-act="go" ${pick === cur ? 'disabled' : ''}>${pick === 'women' ? 'Перейти на женский' : 'Перейти на мужской'}</button></div>`;
      };
      paint();
      acts(ctx.el, {
        pick: b => { if (pick === b.dataset.k) return; pick = b.dataset.k; haptic('select'); paint(); },
        go: b => {
          if (pick === cur || !needNet()) return;
          busy(b, async () => {
            await backend.updateUser({ side: pick });
            sideFade(); haptic('success'); ctx.close('ok');
            toast(pick === 'women' ? 'Теперь всё для женского зала' : 'Теперь всё для мужского зала', { icon: icon('check') });
          });
        },
      });
    },
  });
}

/* ───────── перемотка состояний (долгое нажатие на версию) ───────── */
function openShow() {
  const PRESETS = [
    { id: 'guest', title: 'Гость', sub: 'Вошёл в приложение, абонемента нет' },
    { id: 'fresh', title: 'Новый абонемент', sub: 'Купил сегодня' },
    { id: 'regular', title: 'Постоянный клиент', sub: 'Ходит восемь месяцев' },
    { id: 'ending', title: 'Абонемент заканчивается', sub: 'Осталось несколько дней' },
    { id: 'frozen', title: 'На паузе', sub: 'Четвёртый день паузы' },
    { id: 'new', title: 'До входа', sub: 'Знакомство и вход' },
  ];
  let sd = side();
  return openSheet({
    detents: ['auto'], className: 'sh-show',
    render(ctx) {
      const paint = () => {
        ctx.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Показ</h2></div>
          <div class="sheet-body">
            <div class="seg sh-seg"><button type="button" data-sd="men" class="${sd === 'men' ? 'is-on' : ''}">Мужская сторона</button><button type="button" data-sd="women" class="${sd === 'women' ? 'is-on' : ''}">Женская сторона</button></div>
            ${group(PRESETS.map(p => row({ title: p.title, sub: p.sub, act: 'p', chev: true, data: `data-id="${p.id}"` })))}
          </div>`;
      };
      paint();
      ctx.el.addEventListener('click', e => { const b = e.target.closest('[data-sd]'); if (b && b.dataset.sd !== sd) { sd = b.dataset.sd; haptic('select'); paint(); } });
      acts(ctx.el, {
        p: b => {
          haptic('medium');
          const was = side();
          ctx.close('ok');
          backend.demo(b.dataset.id, sd);
          if (side() !== was) sideFade();
          setTimeout(() => { nav.popToRoot({ instant: true }); nav.reload(); if (me()) nav.tab('today'); }, 30);
        },
      });
    },
  });
}

route('profile', () => nav.push('profile'));
route('settings', () => nav.push('settings'));
route('cards', () => nav.push('cards'));
