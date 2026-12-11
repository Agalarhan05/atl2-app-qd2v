// Знакомство и вход: три страницы с настоящими предметами (карта, пропуск, зал по часам), затем номер, код, имя и зал.
// Шаги живут внутри одного корневого экрана и едут пружиной; «назад» — кнопкой, жестом от края и системной кнопкой.
// Здесь же документы клуба (список, чтение, лист): они нужны и при входе, и в профиле.
import { screen } from '../core/nav.js';
import { page, icon, logo, clubCard, photo, group, row } from '../core/ui.js';
import { $, $$, esc, typo, fmt, acts as bindActs } from '../core/dom.js';
import { dayArea, hourText } from '../core/charts.js';
import { Motion, project, clamp, rubber } from '../core/spring.js';
import { pan } from '../core/gesture.js';
import { haptic, setChrome, openExternal, env } from '../core/platform.js';
import { openSheet, toast, actionSheet } from '../core/sheet.js';
import { club, hallStatus, loadToday, loadWord, untilWord, statusLine, clubHero, tariffsFor, isDayTariff, passCode, passPayload, passLeft, now, addMonths, DEMO_USER, DEMO_USER_W } from '../data/model.js';
import * as backend from '../data/backend.mock.js';

const HOME = 'beybulatova';
const curSide = () => (document.documentElement.dataset.side === 'women' ? 'women' : 'men');

/* ───────── тема стороны: меняется на глазах ───────── */
let sideT = 0;
// Кнопка над клавиатурой не забирает фокус у поля: клавиатура не прячется и экран не прыгает.
document.addEventListener('mousedown', e => {
  if (e.target.closest?.('[data-keep-kb]') && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) e.preventDefault();
});

function setSideLive(sd) {
  const h = document.documentElement;
  if (h.dataset.side === sd) return;
  h.classList.add('side-anim');
  h.dataset.side = sd;
  setChrome(sd === 'women' ? 'light' : 'dark', sd === 'women' ? '#F4F0EA' : '#0F0E0C');
  clearTimeout(sideT); sideT = setTimeout(() => h.classList.remove('side-anim'), 650);
}

/* ───────── QR: модули в SVG, белая подложка ───────── */
function qrSvg(text) {
  try {
    const q = window.qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
    return `<svg class="wl-qr-svg" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-hidden="true"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}" fill="#141310"/></svg>`;
  } catch { return ''; }
}
const code3 = c => `${c.slice(0, 3)} ${c.slice(3)}`;

/* ───────── страницы знакомства ───────── */
const PAGES = [
  { say: 'Клубная карта теперь в телефоне', sub: 'На ней видно, сколько дней осталось, а пауза и гостевые визиты всегда под рукой.' },
  { say: 'Пропуск открывается одним касанием', sub: 'Код создаётся на самом телефоне, поэтому дверь откроется и без сети.' },
  { say: 'Видно, когда в зале свободно', sub: 'Проведите пальцем по кривой: она показывает, сколько людей бывает в каждый час.' },
];
function objCard(sd) {
  const t = tariffsFor(HOME, sd).find(x => x.months === 12 && !isDayTariff(x));
  const end = addMonths(now(), 12);
  return clubCard({ kind: 'black', name: (sd === 'women' ? DEMO_USER_W : DEMO_USER).name, line: `${club(HOME).short}, ${sd === 'women' ? 'женский' : 'мужской'} зал`, big: String(Math.round((end - now()) / 864e5)), unit: 'дней', note: `до ${fmt.dayY(end)}` })
    + (t ? `<div class="wl-pk"><span>${icon('snow')}${t.freezeDays} дней паузы</span><span>${icon('user-plus')}${t.guestVisits} гостевых</span></div>` : '');
}
function objPass(sd) {
  const c = passCode();
  return `<div class="wl-pass">
    <div class="wl-pass-qr">${qrSvg(passPayload())}</div>
    <div class="wl-pass-r">
      <div class="wl-pass-top">${logo('word', 'wl-pass-logo')}</div>
      <div class="wl-pass-who"><b>${esc((sd === 'women' ? DEMO_USER_W : DEMO_USER).name)}</b><span>${esc(club(HOME).short)}</span></div>
      <div class="wl-pass-code"><b class="tnum" data-pcode>${code3(c)}</b><i class="wl-pass-bar"><i data-pbar style="transform:scaleX(${(passLeft() / 30).toFixed(3)})"></i></i></div>
    </div>
  </div>
  <p class="wl-obj-cap">${icon('offline')}<span>работает без сети</span></p>`;
}
function objHall(sd) {
  const st = hallStatus(HOME, sd), ld = loadToday(HOME, sd), c = club(HOME);
  return `<div class="wl-hall" data-nodrag>
    <div class="wl-hall-h"><span class="wl-hall-ph">${photo(clubHero(HOME, sd), '', '', false)}</span>
      <span class="wl-hall-t"><b>${esc(c.short)}</b><span>${esc(st.open ? `открыт ${untilWord(st.closeAt)}` : statusLine(HOME, sd).toLowerCase())}</span></span>
      <span class="wl-hall-now" data-tip>${st.open && ld.now != null ? esc(`сейчас ${loadWord(ld.now)}`) : ''}</span></div>
    <div class="wl-hall-chart" data-area></div>
  </div>`;
}

/* ───────── шаги входа ───────── */
const digits = s => String(s || '').replace(/\D/g, '');
function phoneDigits(v) { let d = digits(v); if (d.length === 11 && /^[78]/.test(d)) d = d.slice(1); return d.slice(0, 10); }
function phoneFmt(d) { let s = d.slice(0, 3); if (d.length > 3) s += ' ' + d.slice(3, 6); if (d.length > 6) s += '-' + d.slice(6, 8); if (d.length > 8) s += '-' + d.slice(8, 10); return s; }

screen('welcome', ctx => {
  const S = { phone: '', code: '', name: '', side: null, guest: false, resendAt: 0 };
  ctx.el.classList.add('wl-screen');
  ctx.el.innerHTML = `<div class="wl" data-host></div>`;
  const host = $('[data-host]', ctx.el);
  const stack = [];                     // шаги: {name, el, p}
  let timers = [];
  const alive = () => document.contains(ctx.el);

  /* ── знакомство ── */
  function introEl() {
    const sd = curSide();
    const el = document.createElement('div');
    el.className = 'wl-step wl-intro';
    el.innerHTML = `<header class="wl-top">${logo('full', 'wl-logo')}</header>
      <div class="wl-pager" data-pager><div class="wl-track" data-track>
        ${PAGES.map((p, i) => `<section class="wl-page" aria-roledescription="страница" aria-label="${i + 1} из 3">
          <div class="wl-obj" data-obj="${i}">${[objCard, objPass, objHall][i](sd)}</div>
          <div class="wl-txt"><h1 class="wl-say">${esc(typo(p.say))}</h1><p class="wl-sub">${esc(typo(p.sub))}</p></div></section>`).join('')}
      </div></div>
      <div class="wl-dots" role="tablist">${PAGES.map((_, i) => `<button class="wl-dot" data-act="dot" data-i="${i}" aria-label="Страница ${i + 1}"><i></i></button>`).join('')}</div>
      <footer class="wl-foot"><button class="btn btn-y" data-act="phone">Войти по номеру</button><button class="btn btn-quiet" data-act="peek">Посмотреть без входа</button></footer>`;
    return el;
  }
  let pg = 0, W = 1, x, track, objs, dots, pager;
  function wireIntro(el) {
    pager = $('[data-pager]', el); track = $('[data-track]', el); objs = $$('[data-obj]', el); dots = $$('.wl-dot', el);
    W = pager.clientWidth || window.innerWidth;
    x = new Motion(-pg * W, v => {
      track.style.transform = `translate3d(${v.toFixed(2)}px,0,0)`;
      const f = -v / W;                                       // 0..2: где сейчас лист
      objs.forEach((o, i) => { const d = i - f; o.style.transform = `translate3d(${(d * W * 0.18).toFixed(1)}px,0,0) scale(${(1 - Math.min(1, Math.abs(d)) * 0.06).toFixed(4)})`; });
      dots.forEach((b, i) => { const k = clamp(1 - Math.abs(i - f), 0, 1); b.style.setProperty('--k', k.toFixed(3)); });
    });
    x.jump(-pg * W);
    pan(pager, {
      axis: 'x',
      can: e => !e.target.closest('.darea'),
      start() { x.stop(); W = pager.clientWidth || W; },
      move(i) { let v = -pg * W + i.dx; const min = -(PAGES.length - 1) * W; if (v > 0) v = rubber(v, W); else if (v < min) v = min - rubber(min - v, W); x.set(v); },
      end(i) {
        const to = project(-pg * W + i.dx, i.vx, 0.994);
        const n = clamp(Math.round(-to / W), Math.max(0, pg - 1), Math.min(PAGES.length - 1, pg + 1));
        if (n !== pg) haptic('select');
        goPage(n, i.vx);
      },
    });
    const ar = $('[data-area]', el);
    if (ar) {
      const sd = curSide(), st = hallStatus(HOME, sd), ld = loadToday(HOME, sd), d = now(), tip = $('[data-tip]', el), base = tip.textContent;
      dayArea(ar, { curve: ld.curve, nowH: st.open ? d.getHours() + d.getMinutes() / 60 : null, onScrub(h, v) { tip.textContent = h == null ? base : `в ${hourText(h)} ${loadWord(v)}`; tip.classList.toggle('is-live', h != null); } });
    }
  }
  function goPage(n, vx = 0) {
    pg = n;
    x.to(-pg * W, Math.abs(vx) > 600 ? 'flick' : 'follow', { velocity: vx });
    const card = $('.ccard', objs[0]); if (n === 0 && card) { card.classList.remove('is-lit'); void card.offsetWidth; card.classList.add('is-lit'); }
  }
  function refreshIntro() {
    // сторона поменялась: предметы и кривая — под новую сторону
    const el = stack[0]?.el; if (!el) return;
    const sd = curSide();
    objs.forEach((o, i) => { o.innerHTML = [objCard, objPass, objHall][i](sd); });
    const ar = $('[data-area]', el);
    if (ar) { const st = hallStatus(HOME, sd), ld = loadToday(HOME, sd), d = now(), tip = $('[data-tip]', el), base = tip.textContent; dayArea(ar, { curve: ld.curve, nowH: st.open ? d.getHours() + d.getMinutes() / 60 : null, onScrub(h, v) { tip.textContent = h == null ? base : `в ${hourText(h)} ${loadWord(v)}`; tip.classList.toggle('is-live', h != null); } }); }
  }
  // код пропуска на второй странице живой: сменяется каждые 30 секунд
  timers.push(setInterval(() => {
    if (!alive()) { timers.forEach(clearInterval); return; }
    const c = $('[data-pcode]', ctx.el), b = $('[data-pbar]', ctx.el);
    if (c) c.textContent = code3(passCode());
    if (b) b.style.transform = `scaleX(${(passLeft() / 30).toFixed(3)})`;
  }, 1000));

  /* ── шаги ── */
  const bar = (title = '') => `<header class="bar wl-bar"><button class="ibtn" data-act="back" aria-label="Назад">${icon('left')}</button><div class="bar-title is-fixed">${esc(title)}</div><span class="bar-sp"></span></header>`;
  function stepEl(name) {
    const el = document.createElement('div');
    el.className = 'wl-step wl-form';
    el.dataset.step = name;
    if (name === 'phone') el.innerHTML = `${bar()}
      <div class="scroll"><div class="large"><h1 class="t-title">Ваш номер телефона</h1><p class="t-call c-2 wl-lead">${esc(typo('Пришлём SMS с кодом для входа.'))}</p></div>
        <div class="sec wl-sec"><label class="field wl-phone" data-field><span class="wl-cc">+7</span>
          <input data-in type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="go" placeholder="900 000-00-00" aria-label="Номер телефона" maxlength="16"></label>
          <p class="hint" data-hint hidden></p></div></div>
      <footer class="foot wl-ffoot"><button class="btn btn-y" data-act="send" data-keep-kb>Получить код</button></footer>`;
    if (name === 'code') el.innerHTML = `${bar()}
      <div class="scroll"><div class="large"><h1 class="t-title">Код из SMS</h1><p class="t-call c-2 wl-lead">Отправили на <span class="nowrap">+7 ${esc(phoneFmt(S.phone))}</span>. <button class="wl-link" data-act="back">Изменить номер</button></p></div>
        <div class="sec wl-sec"><div class="wl-code" data-code>
            <input data-in class="wl-code-in" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" enterkeyhint="go" maxlength="4" aria-label="Код из SMS">
            <span class="wl-cell"></span><span class="wl-cell"></span><span class="wl-cell"></span><span class="wl-cell"></span></div>
          <p class="hint" data-hint hidden></p>
          <p class="wl-note">${esc(typo('В показе подойдёт любой код из четырёх цифр.'))}</p>
          <button class="wl-resend" data-act="resend" data-resend disabled></button>
          <button class="wl-resend wl-nocode" data-act="nocode">Не приходит код</button></div></div>
      <footer class="foot wl-ffoot"><button class="btn btn-y" data-act="code" data-keep-kb>Продолжить</button></footer>`;
    if (name === 'name' || name === 'side') {
      const guest = name === 'side';
      el.innerHTML = `${bar()}
      <div class="scroll"><div class="large"><h1 class="t-title">${guest ? 'В какой зал вы ходите' : 'Как вас зовут'}</h1><p class="t-call c-2 wl-lead">${esc(typo(guest ? 'Покажем часы, дни и цены вашего зала. Войти по номеру можно позже, в профиле.' : 'Имя будет на клубной карте.'))}</p></div>
        ${guest ? '' : `<div class="sec wl-sec"><label class="field" data-field><input data-in type="text" autocomplete="given-name" autocapitalize="words" enterkeyhint="done" maxlength="40" placeholder="Имя" aria-label="Имя"></label><p class="hint" data-hint hidden></p></div>
        <div class="sec wl-sec2"><h2 class="t-head">В какой зал вы ходите</h2></div>`}
        <div class="sec wl-sides ${guest ? 'is-first' : ''}" role="radiogroup" data-sides>
          ${['men', 'women'].map(sd => `<button class="wl-side tap ${S.side === sd ? 'is-on' : ''}" role="radio" aria-checked="${S.side === sd}" data-act="side" data-side="${sd}">
            <i class="wl-sw wl-sw-${sd}"><i></i></i><span class="wl-side-t"><b>${sd === 'men' ? 'Мужской зал' : 'Женский зал'}</b></span><i class="wl-tick">${icon('check')}</i></button>`).join('')}
        </div>
        <p class="hint wl-side-hint" data-shint hidden>Выберите зал: от него зависят часы и цены.</p>
        ${guest ? '' : `<p class="wl-consent">${esc(typo('Нажимая «Войти», вы принимаете'))} <button class="wl-link" data-act="doc" data-id="policy">${esc(typo('политику обработки персональных данных'))}</button> ${esc(typo('и даёте'))} <button class="wl-link" data-act="doc" data-id="consent">${esc(typo('согласие на их обработку'))}</button>.</p>`}
      </div>
      <footer class="foot wl-ffoot"><button class="btn btn-y ${S.side ? '' : 'is-wait'}" data-enter data-act="${guest ? 'enter-guest' : 'enter'}" data-keep-kb>${guest ? 'Смотреть приложение' : 'Войти'}</button></footer>`;
    }
    return el;
  }

  function push(name, el) {
    const below = stack[stack.length - 1];
    host.appendChild(el);
    const rec = { name, el };
    rec.p = new Motion(0, v => {
      el.style.transform = `translate3d(${((1 - v) * 100).toFixed(3)}%,0,0)`;
      if (below) { below.el.style.transform = `translate3d(${(-30 * v).toFixed(3)}%,0,0)`; below.el.style.opacity = (1 - v * 0.35).toFixed(3); }
    });
    rec.p.jump(stack.length ? 0 : 1);
    stack.push(rec);
    if (stack.length > 1) rec.p.to(1, 'smooth');
    wireStep(rec);
    return rec;
  }
  function pop({ velocity } = {}) {
    if (stack.length < 2) return false;
    const rec = stack.pop();
    document.activeElement?.blur?.();
    rec.p.to(0, velocity != null && Math.abs(velocity) > 1.2 ? 'follow' : 'smooth', { velocity }).then(done => { if (done || !stack.includes(rec)) rec.el.remove(); });
    if (rec.name === 'code') clearInterval(rec.tick);
    return true;
  }

  // жест «назад» от левого края по шагам входа
  if (env.os !== 'android') {
    let rec = null;
    pan(host, {
      axis: 'x', slop: 6,
      can: e => stack.length > 1 && e.clientX < 24,
      lock: (dx, dy) => dx > 0 && Math.abs(dx) > Math.abs(dy),
      start() { rec = stack[stack.length - 1]; rec.p.stop(); },
      move(i) { rec.p.set(clamp(1 - i.dx / host.clientWidth, 0, 1)); },
      end(i) { const w = host.clientWidth; if (project(i.dx, i.vx) > w * 0.5) { haptic('light'); pop({ velocity: -i.vx / w }); } else rec.p.to(1, 'follow', { velocity: -i.vx / w }); rec = null; },
    });
  }

  function hint(el, text) { const h = $('[data-hint]', el); if (!h) return; h.hidden = !text; h.textContent = text || ''; h.classList.toggle('is-bad', !!text); $('[data-field]', el)?.classList.toggle('is-bad', !!text); }
  function shake(node) { if (!node) return; node.classList.remove('is-shake'); void node.offsetWidth; node.classList.add('is-shake'); }
  function busy(btn, on) { btn.classList.toggle('is-busy', on); btn.setAttribute('aria-disabled', on ? 'true' : 'false'); }

  function wireStep(rec) {
    const el = rec.el, inp = $('[data-in]', el);
    if (rec.name === 'phone') {
      if (S.phone) inp.value = phoneFmt(S.phone);
      inp.addEventListener('input', () => { const d = phoneDigits(inp.value); inp.value = phoneFmt(d); S.phone = d; hint(el, ''); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A.send($('[data-act="send"]', el)); } });
    }
    if (rec.name === 'code') {
      const cells = $$('.wl-cell', el), box = $('[data-code]', el);
      const paint = () => { const v = inp.value, f = document.activeElement === inp; cells.forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('is-cur', f && i === Math.min(v.length, 3)); c.classList.toggle('is-full', !!v[i]); }); };
      inp.addEventListener('input', () => {
        inp.value = digits(inp.value).slice(0, 4); S.code = inp.value; hint(el, ''); box.classList.remove('is-bad'); paint();
        if (inp.value.length === 4) { haptic('select'); setTimeout(() => { if (stack[stack.length - 1] === rec && S.code.length === 4) A.code($('[data-act="code"]', el)); }, 220); }
      });
      inp.addEventListener('focus', paint); inp.addEventListener('blur', paint);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); A.code($('[data-act="code"]', el)); } });
      box.addEventListener('pointerdown', () => setTimeout(() => inp.focus({ preventScroll: true }), 0));
      const rs = $('[data-resend]', el);
      const tick = () => { const s = Math.max(0, Math.ceil((S.resendAt - Date.now()) / 1000)); rs.disabled = s > 0; rs.textContent = s > 0 ? `Отправить код ещё раз через 0:${String(s).padStart(2, '0')}` : 'Отправить код ещё раз'; };
      tick(); rec.tick = setInterval(() => { if (!alive()) return clearInterval(rec.tick); tick(); }, 500);
      paint();
    }
    if (rec.name === 'name') {
      if (S.name) inp.value = S.name;
      inp.addEventListener('input', () => { S.name = inp.value; hint(el, ''); });
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    }
  }

  const top = () => stack[stack.length - 1];
  function pickSide(sd) {
    S.side = sd;
    $$('.wl-side', top().el).forEach(b => { const on = b.dataset.side === sd; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
    $('[data-shint]', top().el).hidden = true;
    $('[data-enter]', top().el)?.classList.remove('is-wait');
    haptic('select');
    setSideLive(sd);
    refreshIntro();
  }

  const A = {
    dot: b => { haptic('select'); goPage(+b.dataset.i); },
    phone: () => { S.guest = false; const r = push('phone', stepEl('phone')); $('[data-in]', r.el).focus({ preventScroll: true }); },
    peek: () => { S.guest = true; push('side', stepEl('side')); },
    back: () => { haptic('light'); pop(); },
    send(btn) {
      const el = top().el;
      if (S.phone.length !== 10) { hint(el, S.phone.length ? 'В номере десять цифр после +7' : 'Введите номер телефона'); shake($('[data-field]', el)); haptic('error'); return; }
      busy(btn, true);
      S.resendAt = Date.now() + 59000; S.code = '';
      const r = push('code', stepEl('code'));
      $('[data-in]', r.el).focus({ preventScroll: true });
      backend.requestCode('+7' + S.phone).finally(() => busy(btn, false));
    },
    resend(btn) {
      if (Date.now() < S.resendAt) return;
      S.resendAt = Date.now() + 59000; btn.disabled = true;
      backend.requestCode('+7' + S.phone).then(() => { toast('Отправили новый код'); });
    },
    // запасной путь: человек стоит у двери, а SMS нет — звонок или WhatsApp клуба
    async nocode() {
      document.activeElement?.blur?.();
      const c = club('beybulatova');
      const r = await actionSheet({ title: 'Не приходит код', note: typo('Администратор клуба поможет войти и пропустит в зал.'), items: [
        { id: 'call', title: 'Позвонить в клуб', note: c.phone, icon: 'phone' },
        { id: 'wa', title: 'Написать в WhatsApp клуба', note: c.short, icon: 'whatsapp' },
      ] });
      if (r === 'call') openExternal(`tel:${c.phoneE164}`);
      if (r === 'wa') openExternal(c.whatsapp);
    },
    code() {
      const el = top().el;
      if (top().name !== 'code') return;
      if (!/^\d{4}$/.test(S.code)) { hint(el, 'Нужен код из четырёх цифр'); const b = $('[data-code]', el); b.classList.add('is-bad'); shake(b); haptic('error'); return; }
      const r = push('name', stepEl('name'));
      if (!S.name) $('[data-in]', r.el).focus({ preventScroll: true }); else document.activeElement?.blur?.();
    },
    side: b => pickSide(b.dataset.side),
    doc: b => openDocSheet(b.dataset.id),
    async enter(btn) {
      const el = top().el, name = S.name.trim();
      if (!name) { hint(el, 'Напишите имя: оно будет на клубной карте'); shake($('[data-field]', el)); haptic('error'); return; }
      if (!S.side) { $('[data-shint]', el).hidden = false; shake($('[data-sides]', el)); haptic('error'); return; }
      document.activeElement?.blur?.();
      busy(btn, true);
      const r = await backend.confirmCode({ phone: '+7 ' + phoneFmt(S.phone), code: S.code, name: name.slice(0, 40), side: S.side });
      busy(btn, false);
      if (!r.ok) { haptic('error'); while (top().name !== 'code' && pop()); const c = top().el; hint(c, r.error || 'Код не подошёл'); $('[data-code]', c)?.classList.add('is-bad'); return; }
      haptic('success');
    },
    async 'enter-guest'(btn) {
      const el = top().el;
      if (!S.side) { $('[data-shint]', el).hidden = false; shake($('[data-sides]', el)); haptic('error'); return; }
      busy(btn, true);
      await backend.confirmCode({ phone: '', code: '0000', name: 'Гость', side: S.side });
      haptic('success');
    },
  };
  ctx.acts(Object.fromEntries(Object.entries(A).map(([k, f]) => [k, (b, e) => { if (b.classList.contains('is-busy')) return; f(b, e); }])));

  const intro = push('intro', introEl());
  requestAnimationFrame(() => { wireIntro(intro.el); const card = $('.ccard', intro.el); card?.classList.add('is-lit'); });
  const onResize = () => { if (!pager) return; W = pager.clientWidth || W; x.jump(-pg * W); };
  addEventListener('resize', onResize);

  return {
    back() { return pop(); },
    destroy() { removeEventListener('resize', onResize); timers.forEach(clearInterval); stack.forEach(r => clearInterval(r.tick)); },
  };
});

/* ───────── документы клуба ───────── */
const DOCS = [
  { id: 'policy', title: 'Политика обработки персональных данных', sub: 'Какие данные клуб хранит, зачем и как их защищает' },
  { id: 'consent', title: 'Согласие на обработку персональных данных', sub: 'Его вы даёте, когда входите по номеру' },
  { id: 'ads-consent', title: 'Согласие на сообщения клуба', sub: 'Новости и предложения, от них можно отказаться' },
];
const CK = 'atl2-legal';
const memo = new Map();
const ALLOW = new Set(['H2', 'H3', 'H4', 'P', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'BR']);
function clean(node) {
  let out = '';
  for (const n of node.childNodes) {
    if (n.nodeType === 3) { out += esc(typo(n.textContent.replace(/\s+/g, ' '))); continue; }
    if (n.nodeType !== 1) continue;
    const t = n.tagName;
    if (t === 'SCRIPT' || t === 'STYLE' || t === 'NOSCRIPT' || t === 'H1') continue;
    if (t === 'A') { const href = n.getAttribute('href') || ''; out += /^(https?:|mailto:|tel:)/.test(href) ? `<button class="doc-a" data-act="ext" data-href="${esc(href)}">${clean(n)}</button>` : clean(n); continue; }
    if (t === 'TABLE') { out += `<div class="doc-tw" data-scroll><table>${clean(n)}</table></div>`; continue; }
    if (ALLOW.has(t)) { const tag = t.toLowerCase(); out += t === 'BR' ? '<br>' : `<${tag}>${clean(n)}</${tag}>`; continue; }
    out += clean(n);
  }
  return out;
}
function parseDoc(id, text) {
  const d = new DOMParser().parseFromString(text, 'text/html');
  const h1 = d.querySelector('h1');
  const title = (h1?.textContent || d.title || DOCS.find(x => x.id === id)?.title || '').replace(/\s+—\s+Atletica\s*$/, '').trim();
  return { id, title, html: clean(d.body) };
}
/** Документ: из сети, а без неё — из кэша на телефоне. null — нет ни того, ни другого. */
export async function loadDoc(id) {
  if (memo.has(id)) return memo.get(id);
  const url = `data/legal/${id}.html`;
  let text = null;
  try { const r = await fetch(url, { cache: 'no-cache' }); if (r.ok) { text = await r.text(); try { const c = await caches.open(CK); await c.put(url, new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } })); } catch { } } } catch { }
  if (text == null) { try { const c = await caches.open(CK); const r = await c.match(url); if (r) text = await r.text(); } catch { } }
  if (text == null) return null;
  const doc = parseDoc(id, text); memo.set(id, doc); return doc;
}
// документы небольшие: кладём на телефон заранее, чтобы они открывались и без сети
setTimeout(() => DOCS.forEach(d => loadDoc(d.id)), 2500);

const docOffline = id => `<div class="doc-empty">${icon('offline')}<p class="t-head">Документ откроется, когда появится сеть</p><p class="t-call c-2">${esc(typo('Он ещё не сохранён на этом телефоне. Подключитесь к интернету и попробуйте снова.'))}</p><button class="btn btn-s btn-line" data-act="retry" data-id="${esc(id)}">Попробовать снова</button></div>`;
const docBody = doc => `<article class="doc">${doc.html}</article>`;
function wireDoc(root, id, paint) {
  return bindActs(root, {
    ext: b => openExternal(b.dataset.href),
    retry: async b => { b.classList.add('is-busy'); memo.delete(id); const d = await loadDoc(id); b.classList.remove('is-busy'); if (d) paint(d); else { haptic('warning'); toast('Сети пока нет'); } },
  });
}

/** Документ листом поверх входа */
export function openDocSheet(id) {
  const meta = DOCS.find(x => x.id === id) || DOCS[0];
  openSheet({
    detents: [1], className: 'doc-sheet',
    render(s) {
      s.el.innerHTML = `<div class="sheet-head doc-sh"><h2 class="t-title2" data-t>${esc(meta.title)}</h2><button class="sheet-x" data-act="x" aria-label="Закрыть">${icon('x')}</button></div><div class="sheet-body" data-b><p class="t-call c-3">Открываем…</p></div>`;
      const b = $('[data-b]', s.el);
      const paint = d => { $('[data-t]', s.el).textContent = d.title; b.innerHTML = docBody(d); };
      const off1 = wireDoc(s.el, id, paint), off2 = bindActs(s.el, { x: () => s.close() });
      loadDoc(id).then(d => { d ? paint(d) : (b.innerHTML = docOffline(id)); });
      return () => { off1(); off2(); };
    },
  });
}

screen('docs', ctx => {
  ctx.el.innerHTML = page({ title: 'Документы', sub: 'Как клуб обращается с вашими данными', body: `<div class="sec" style="margin-top:8px">${group(DOCS.map(d => row({ ic: 'doc', title: d.title, sub: d.sub, act: 'open', chev: true, data: `data-id="${d.id}"` })))}</div>` });
  ctx.acts({ open: b => ctx.nav.push('doc', { id: b.dataset.id }, { from: b }) });
  return {};
});

screen('doc', ctx => {
  const id = DOCS.some(d => d.id === ctx.params.id) ? ctx.params.id : 'policy', meta = DOCS.find(d => d.id === id);
  ctx.el.innerHTML = page({ title: meta.title, body: `<div class="sec doc-wrap" data-b></div>` });
  const b = $('[data-b]', ctx.el);
  const paint = d => { ctx.title(d.title); const h = $('.large h1', ctx.el); if (h) h.textContent = d.title; b.innerHTML = docBody(d); };
  const off = wireDoc(ctx.el, id, paint);
  if (memo.has(id)) paint(memo.get(id)); else loadDoc(id).then(d => { d ? paint(d) : (b.innerHTML = docOffline(id)); });
  return { destroy: off };
});
