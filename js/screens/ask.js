// Онлайн-помощник Atletica: лист на весь экран. Ответ собирается здесь же из живых данных модели (часы, дни, прайс,
// абонемент, записи, тренеры) и ведёт к действию. Сети и живых запросов нет: помощник работает и без интернета.
// Здесь же уведомления (лента-история), новость клуба и поддержка.
import { screen } from '../core/nav.js';
import { page, icon, group, row, photo } from '../core/ui.js';
import { $, $$, esc, rub, count, plural, typo, fmt, iso, addDays, daysBetween, cap, acts as bindActs } from '../core/dom.js';
import { dayArea, hourText } from '../core/charts.js';
import { haptic, openExternal, share } from '../core/platform.js';
import { openSheet, actionSheet, toast } from '../core/sheet.js';
import {
  store, me, side, club, clubs, myClub, hallOf, hallStatus, statusLine, weekPlan, dayOwner, sideWord, loadToday, loadWord, loadLevel,
  tariffsFor, singlesFor, singleFor, isDayTariff, perMonth, membership, access, upcoming, trainersFor, classesOn, hasClasses,
  includedNames, notes, todayFocus, now, today, wdOf, passCode, passLeft, untilWord, DATA,
} from '../data/model.js';
import * as backend from '../data/backend.mock.js';
import { route, go } from './routes.js';

/* ───────── слова ───────── */
const IDS = ['beybulatova', 'etazhi', 'mirkato'];
const NAME = { beybulatova: 'Бейбулатова', etazhi: '«Этажи»', mirkato: '«Миркато»' };
const AT = { beybulatova: 'на Бейбулатова', etazhi: 'в «Этажах»', mirkato: 'в «Миркато»' };
const WD_N = ['', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
const WD_A = ['', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'];
const WD_S = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const pad = h => `${String(h % 24).padStart(2, '0')}:00`;
const tm = s => (s === '00:00' ? 'полуночи' : s);
const hoursText = h => (h ? `с ${h.open} до ${tm(h.close)}` : '');
const vo = wd => (wd === 2 ? 'во' : 'в');
const listAnd = a => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} и ${a[a.length - 1]}`);
const relDay = d => { const n = daysBetween(today(), d); return n === 0 ? 'сегодня' : n === 1 ? 'завтра' : `${vo(wdOf(d))} ${WD_A[wdOf(d)]}, ${fmt.day(d)}`; };
const relCap = d => cap(relDay(d));
const sideAt = (id, sd = side()) => (club(id).sharedHall ? AT[id] : `в ${sd === 'men' ? 'мужском' : 'женском'} зале ${AT[id]}`);
const days = n => count(n, 'день', 'дня', 'дней');
// «Мужской зал на Бейбулатова» (залы раздельные) или «Зал в «Этажах»» (общий зал, дни чередуются)
const hallSubj = (id, sd = side()) => (club(id).sharedHall ? `Зал ${AT[id]}` : `${sideWord(sd, 'hall')} ${AT[id]}`);
// «завтра, с 07:00 до полуночи» / «в субботу, 12 декабря, с 08:00 до 23:00»
const whenHours = (x, capd = true) => { const r = relDay(x.date); return capd ? `${cap(r)} работает ${hoursText(x.hours)}` : `${r}, ${hoursText(x.hours)}`; };
const tel = c => `tel:${c.phoneE164}`;
const contactOf = id => DATA.CONTACTS.phones.find(p => p.clubId === id) || {};

/* ───────── понимание вопроса: нормализация, разговорные слова, опечатки ───────── */
const SLANG = {
  скок: 'сколько', скока: 'сколько', скоко: 'сколько', сколька: 'сколько', скоька: 'сколько', ск: 'сколько', почем: 'почем', почём: 'почем',
  че: 'что', чо: 'что', шо: 'что', щас: 'сейчас', щяс: 'сейчас', ща: 'сейчас', седня: 'сегодня', сення: 'сегодня', сегодн: 'сегодня', седьня: 'сегодня',
  завтро: 'завтра', абик: 'абонемент', абон: 'абонемент', абонент: 'абонемент', абонимент: 'абонемент', аба: 'абонемент', трен: 'тренер', трень: 'тренировка',
  тренеры: 'тренеры', вацап: 'ватсап', воцап: 'ватсап', вотсап: 'ватсап', whatsapp: 'ватсап', ватсапп: 'ватсап', инста: 'инстаграм', instagram: 'инстаграм',
  telegram: 'телеграм', тг: 'телеграм', ии: 'нейросеть', ai: 'нейросеть', gpt: 'нейросеть', chatgpt: 'нейросеть', жен: 'женский', муж: 'мужской',
  мирк: 'миркато', бейб: 'бейбулатова', редуха: 'редукторный', пж: '', пжл: '', пжлст: '', плиз: '', пожалуйста: '', подскажите: '', скажите: '', а: 'а',
};
const STOP = new Set(['', 'и', 'в', 'во', 'на', 'у', 'с', 'со', 'к', 'по', 'за', 'из', 'о', 'об', 'для', 'же', 'ли', 'бы', 'то', 'там', 'тут', 'это', 'вот', 'ну', 'ваш', 'ваше', 'вас', 'вы']);
function tokenize(q) {
  return String(q || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim().split(' ')
    .map(t => (t in SLANG ? SLANG[t] : t)).flatMap(t => t.split(' ')).filter(Boolean);
}
// расстояние с перестановкой соседних букв: «стоимсоть», «заморзка», «тренр»
function dist(a, b) {
  const m = a.length, n = b.length; if (Math.abs(m - n) > 1) return 2;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[m][n];
}
function matcher(q) {
  const toks = tokenize(q), line = ' ' + toks.join(' ') + ' ';
  const one = (t, s) => {
    if (s.startsWith('=')) return t === s.slice(1);
    if (t.startsWith(s)) return true;
    if (s.length < 5 || t.length < s.length - 1) return false;
    for (const L of [s.length - 1, s.length, s.length + 1]) if (t.length >= L && dist(t.slice(0, L), s) <= 1) return true;
    return false;
  };
  return {
    toks, line,
    has: (...stems) => stems.some(s => (s.includes(' ') ? line.includes(' ' + s) : toks.some(t => one(t, s)))),
    words: () => toks.filter(t => !STOP.has(t)).length,
  };
}
function clubIn(m) {
  if (m.has('бейбулат', 'редуктор', '=редух', '=редуха')) return 'beybulatova';
  if (m.has('=этажи', '=этажах', '=этажей', '=этажам', '=этажами', '=етажи', 'гамидов', 'кирова', 'калинин')) return 'etazhi';
  if (m.has('миркато', 'мирката', 'миркат', 'троллейб', 'акушин')) return 'mirkato';
  return null;
}

/* ───────── ответы: {text, acts:[{label, go|ext|tel|ask}], ins, intent, clubId, named, lead} ───────── */
const A = {
  go: (label, to) => ({ label, go: to }),
  ask: (label, q) => ({ label, ask: q || label }),
  wa: id => ({ label: 'Написать в WhatsApp клуба', ext: club(id).whatsapp || contactOf(id).whatsapp, ic: 'whatsapp' }),
  call: id => ({ label: 'Позвонить', tel: tel(club(id)), ic: 'phone' }),
};
const others = id => IDS.filter(x => x !== id);

function detect(q, prev) {
  const m = matcher(q), named = clubIn(m), id = named || myClub().id;
  const r = (intent, extra = {}) => ({ intent, clubId: id, named: !!named, m, ...extra });
  const priceWord = m.has('стоит', 'стоимост', '=цена', '=цены', '=цену', '=цен', 'ценник', 'прайс', 'почем', 'сколько за', 'дорого', 'дешев', 'расценк');
  if (m.has('=бот', '=ботом', '=робот', 'нейросет', 'искусствен', 'кто ты', 'ты кто', 'ты человек', 'ты живой', 'вы бот', 'ты бот', 'с кем я')) return r('who');
  if (m.words() <= 3 && m.has('=привет', '=приветик', '=здравствуйте', '=здравствуй', '=здрасте', '=салам', '=ассаламу', '=салям', '=добрый', '=доброе', '=хай', '=hi')) return r('hello');
  if (m.has('скидк', 'акци', 'промокод', 'рассрочк', 'кэшбэк', 'кешбек', 'распродаж', 'черная пятниц', 'подарочн', 'сертификат', 'бонусн балл')) return r('unknown');
  if (m.has('тренер', 'персональн', 'инструктор') && priceWord) return r('unknown', { why: 'pt' });
  if (m.has('бассейн', 'джакузи', '=спа', 'аквааэроб', 'кафе', 'ресторан', 'кроватк')) return r('unknown');
  if (m.has('пропуск', '=qr', 'кьюар', '=куар', 'турникет', 'двер', 'не пускает', 'не открыва', 'штрихкод', 'код для входа', 'войти в зал')) return r('pass');
  if (m.has('администратор', '=админ', '=админа', '=админу', '=админы', 'номер админ', 'менеджер', 'оператор', 'живого человека', 'позвать человека', 'нужен человек', 'связаться', 'позвонить', 'телефон', 'номер клуба', 'ватсап', 'жалоб', 'претензи')) return r('human');
  if (m.has('разморо', 'снять паузу', 'снять заморозк', 'вернуться с паузы', 'выйти из паузы', 'отменить заморозк', 'отменить паузу')) return r('unfreeze');
  if (m.has('замороз', 'заморож', 'пауз', 'приостанов', 'отпуск', 'уезжа', 'заболел', 'болею', 'командировк')) return r('freeze');
  if (m.has('продл', 'продление')) return r('renew');
  if (m.has('мои записи', 'моя запись', 'мою запись', 'я записан', 'куда записан', 'на что записан', 'мои тренировки')) return r('bookings');
  if (m.has('осталось', 'остал', 'остаток', 'сколько дней', 'когда закончится', 'заканчива', 'закончит', 'кончает', 'истека', 'истекает', 'до какого числа', 'срок абонемент', 'мой абонемент', 'действует до')) return r('left');
  if (m.has('=друг', '=друга', '=другу', '=друзей', '=друзья', 'подруг', '=гость', 'гостя', 'гостев', 'гостей', '=привести', '=приведу', '=привел', '=привела', '=привожу', 'с собой')) return r('guest');
  if (m.has('групповы', 'заняти', 'расписани', '=йога', '=йогу', 'танц', 'пилатес', 'стретч', 'зумб', 'сайкл', 'интенсив', 'бачат', 'аэробик')) return r('classes');
  if (m.has('тренер', 'персональн', 'инструктор', 'тренеров')) return r('trainers');
  const item = ITEMS.find(x => m.has(...x.k));
  if (item) return r('item', { item });
  if (m.has('входит', 'включен', 'включает', 'что есть', 'что там есть', 'какие зоны', 'что в абонемент', 'что дает абонемент')) return r('included');
  if (m.has('сетев', 'во все клубы', 'все клубы', 'всех клубах', 'оба клуба')) return r('network');
  if (m.has('переоформ', 'передать абонемент', 'переписать абонемент', 'на другого человека')) return r('transfer');
  if (m.has('потерял карт', 'потеряла карт', 'восстанов', 'дубликат', 'новую карту', 'вторую карту')) return r('card');
  if (m.has('разов', 'один раз', 'однораз', 'пробн', 'одно посещение', 'на один день', 'на день')) return r('single');
  if (priceWord || m.has('тариф', 'купить', 'оплат', 'сколько абонемент', 'абонемент сколько', 'цена абонемент')) return r('price');
  if (m.has('свободн', 'загруж', 'народ', 'людн', 'много людей', '=пик', 'пиковы', 'когда лучше', 'когда прийти', 'когда приходить', '=пусто', '=пустой', '=пустая', 'пустует', 'толп', 'очеред', 'занят ли')) return r('load', { tomorrow: m.has('завтра') });
  if (m.has('женск', 'мужск', 'чей день', 'чей сегодня', '=дни', 'какой день', 'какие дни', 'гендер')) return r('days');
  if (m.has('открыт', 'работает', 'работаете', 'работают', 'до скольки', 'во сколько', '=часы', 'часы работы', 'закрыва', 'режим', 'график', 'круглосуточ', 'с какого времени', 'до какого времени', 'открыва')) return r('hours');
  if (m.has('адрес', '=где', 'добрат', 'доехат', 'дойти', 'найти', 'парков', 'маршрут', 'ориентир', 'как пройти', 'на каком этаже', '=этаже', 'навигатор', 'на карте')) return r('address');
  if (m.has('инстаграм', 'телеграм', '=сайт', 'соцсет')) return r('social');
  if (m.has('=чек', '=чеки', 'платеж', 'списал', 'оплатил', 'квитанц')) return r('payments');
  if (m.words() <= 4 && m.has('спасиб', 'благодар', 'понятно', '=ок', '=хорошо', '=ясно')) return r('thanks');
  if (m.has('абонемент')) return r('price');
  // «а в Миркато?» — тот же вопрос про другой клуб
  if (named && prev && prev.intent && !['who', 'hello', 'thanks', 'unknown', 'human'].includes(prev.intent)) return { ...prev, clubId: named, named: true, m };
  if (named) return r('address');
  return r('unknown');
}

const ITEMS = [
  { k: ['хаммам', 'хамам'], re: /хаммам/, w: 'хаммам' },
  { k: ['саун', '=парная', 'парилк', 'парну', 'баня', 'баню'], re: /саун|парн/, w: 'парная и сауна' },
  { k: ['полотенц'], re: /полотенц/, w: 'полотенца' },
  { k: ['=душ', 'душев', 'душа'], re: /душ/, w: 'душ' },
  { k: ['шкаф', 'локер', 'раздевалк'], re: /шкаф|локер|раздевалк/, w: 'шкафчик' },
  { k: ['бочк', 'ледян'], re: /бочк/, w: 'ледяная бочка' },
  { k: ['сквош'], re: /сквош/, w: 'сквош' },
  { k: ['солярий', 'загар'], re: /солярий/, w: 'солярий' },
  { k: ['массаж'], re: /массаж/, w: 'массаж' },
  { k: ['вайфай', 'wifi', '=wi', 'интернет'], re: /wi-fi/i, w: 'вайфай' },
  { k: ['коктейл', '=бар', 'баре', 'протеин', 'спортпит'], re: /бар|коктейл/, w: 'бар' },
  { k: ['детск', 'ребенк', 'ребенок', 'дет', 'няня', 'нян'], re: /детск/, w: 'детская комната' },
  { k: ['молельн', 'намаз', 'помолиться'], re: /молельн/, w: 'молельная комната' },
  { k: ['теннис', 'пинг-понг', 'пингпонг'], re: /теннис/, w: 'настольный теннис' },
  { k: ['бокс', 'единоборств', 'груш', 'ринг', 'октагон'], re: /бокс|единоборств/, w: 'зона бокса' },
  { k: ['кроссфит'], re: /кроссфит/, w: 'кроссфит-зона' },
  { k: ['кардио', 'беговая', 'дорожк'], re: /кардио/, w: 'кардиозона' },
];

// «в субботу», «завтра», «в выходные» — ближайший такой день, начиная с сегодня
function askedDay(m) {
  if (!m) return null;
  const t = now();
  if (m.has('=послезавтра')) return addDays(t, 2);
  if (m.has('=завтра')) return addDays(t, 1);
  const W = [['понедельн'], ['вторник'], ['=среду', '=среда', '=средам'], ['четверг'], ['пятниц'], ['суббот', 'выходн'], ['воскресен']];
  const i = W.findIndex(w => m.has(...w));
  if (i < 0) return null;
  const n = (i + 1 - wdOf(t) + 7) % 7;
  return addDays(t, n);
}
function answer(q, prev) {
  const d = detect(q, prev), f = ANS[d.intent] || ANS.unknown;
  let a;
  try { a = f(d, q); } catch (e) { console.warn(e); a = ANS.unknown(d, q); }
  a.intent = a.intent || d.intent; a.clubId = a.clubId || d.clubId;
  // клуб не назван — ответ про свой клуб, остальные одним касанием
  if (!d.named && a.alts !== false && ['price', 'single', 'hours', 'days', 'load', 'address', 'included', 'trainers', 'classes', 'item'].includes(a.intent)) a.alts = others(a.clubId).map(o => `А ${AT[o]}?`);
  else a.alts = null;
  return a;
}

const ANS = {
  who: d => ({ text: 'Я онлайн-помощник Atletica: отвечаю про залы, абонемент и запись, могу открыть пропуск или поставить паузу. Если нужен администратор, он на связи в WhatsApp и по телефону.', acts: [A.wa(d.clubId), A.call(d.clubId)] }),
  hello: () => ({ text: `Здравствуйте${me()?.name && me().name !== 'Гость' ? ', ' + me().name : ''}. Спросите про часы и дни зала, цены, ваш абонемент или запись, и я сразу отвечу.`, acts: [] }),
  thanks: () => ({ text: 'Пожалуйста. Если появится ещё вопрос, пишите.', acts: [] }),
  human: d => {
    const c = club(d.clubId);
    return { text: `Администратор ${AT[d.clubId]} отвечает в WhatsApp и по телефону ${c.phone}.`, acts: [A.wa(d.clubId), A.call(d.clubId)], ins: { k: 'lines', rows: [{ ic: 'phone', t: c.phone, s: `${c.short}, ${c.address}` }] } };
  },
  unknown: (d, q) => {
    backend.lead({ kind: 'question', text: String(q).slice(0, 300) });
    const pre = d.why === 'pt' ? 'Стоимость персональной тренировки называет сам тренер, в прайсе клуба её нет. ' : '';
    return { text: d.why === 'pt' ? `${pre}Вопрос передал администратору: он подскажет, с кем из тренеров связаться.` : 'Точного ответа у меня нет, а гадать не буду. Вопрос передал администратору. Если нужно быстрее, напишите или позвоните в клуб.', acts: [A.wa(d.clubId), A.call(d.clubId)], lead: true, intent: 'unknown' };
  },
  freeze: d => {
    const m = membership();
    if (!m) {
      const ts = tariffsFor(myClub().id).filter(t => t.freezeDays && !isDayTariff(t) && t.months >= 3);
      return { text: `Пауза входит в абонемент: ${listAnd(ts.map(t => `${t.months === 12 ? 'на год' : t.months === 6 ? 'на полгода' : `на ${t.months} месяца`} ${days(t.freezeDays)}`))}. Ставится прямо в приложении, конец абонемента сдвигается на эти дни.`, acts: [A.go('Выбрать абонемент', 'buy')] };
    }
    if (m.state === 'expired') return { text: `Абонемент закончился ${fmt.day(m.end)}, ставить на паузу уже нечего. Продлите, и пропуск заработает снова.`, acts: [A.go('Продлить', 'renew')] };
    if (m.state === 'frozen') return ANS.unfreeze(d);
    if (!m.freezeLeft) return { text: 'Дни паузы по вашему абонементу закончились. Что можно сделать, подскажет администратор клуба.', acts: [A.wa(m.clubId), A.call(m.clubId)] };
    return { text: `Пауза ставится здесь же: выберите день начала и сколько дней нужно. Конец абонемента сдвинется на столько же, в запасе ${days(m.freezeLeft)}.`, acts: [A.go('Поставить на паузу', 'freeze')], ins: { k: 'mem' } };
  },
  unfreeze: () => {
    const m = membership();
    if (!m || !m.frozen) return { text: m ? 'Абонемент сейчас не на паузе.' : 'Абонемента пока нет, поэтому и паузы нет.', acts: m ? [A.go('Поставить на паузу', 'freeze')] : [A.go('Выбрать абонемент', 'buy')] };
    return { text: `Абонемент на паузе до ${fmt.day(m.frozen.to)}. Вернуться можно в любой день: неиспользованные дни паузы вернутся в запас.`, acts: [A.go('Вернуться с паузы', 'unfreeze')], ins: { k: 'mem' } };
  },
  renew: () => {
    const m = membership();
    if (!m) { const p = ANS.price({ clubId: myClub().id }); return { ...p, text: `Абонемента пока нет, продлевать нечего. ${p.text}` }; }
    if (m.state === 'expired') return { text: `Абонемент закончился ${fmt.day(m.end)}. Новый срок начнётся сегодня, пропуск заработает сразу после оплаты.`, acts: [A.go('Продлить', 'renew')] };
    return { text: `Абонемент действует до ${fmt.dayY(m.end)}. Новый срок добавится к этой дате, а оставшиеся дни паузы и гостевые визиты сохранятся.`, acts: [A.go('Продлить', 'renew')], ins: { k: 'mem' } };
  },
  left: () => {
    const m = membership();
    if (!m) return { text: 'Абонемента пока нет. Его можно оформить здесь за пару минут, пропуск заработает сразу.', acts: [A.go('Выбрать абонемент', 'buy'), A.ask('Сколько стоит абонемент?')] };
    if (m.state === 'expired') return { text: `Абонемент закончился ${fmt.day(m.end)}.`, acts: [A.go('Продлить', 'renew')] };
    if (m.state === 'planned') return { text: `Абонемент начнётся ${fmt.day(m.start)} и будет действовать до ${fmt.dayY(m.end)}.`, acts: [A.go('Открыть пропуск', 'pass')], ins: { k: 'mem' } };
    const fr = m.state === 'frozen' ? ` Сейчас он на паузе до ${fmt.day(m.frozen.to)}.` : '';
    return { text: `Осталось ${days(m.left)}, абонемент действует до ${fmt.dayY(m.end)}.${fr}`, acts: m.state === 'soon' ? [A.go('Продлить', 'renew')] : m.state === 'frozen' ? [A.go('Вернуться с паузы', 'unfreeze')] : [A.go('Продлить', 'renew'), A.go('Поставить на паузу', 'freeze')], ins: { k: 'mem' } };
  },
  bookings: () => {
    const up = upcoming();
    if (!up.length) return { text: 'Записей пока нет. Записаться можно на групповое занятие или к тренеру.', acts: [A.go('Записаться', 'book')] };
    return { text: up.length === 1 ? `Вы записаны: ${relDay(up[0].date)} в ${up[0].time}, ${up[0].title.toLowerCase()}.` : `У вас ${count(up.length, 'запись', 'записи', 'записей')}. Ближайшая ${relDay(up[0].date)} в ${up[0].time}.`, acts: [A.go('Все записи', 'bookings')], ins: { k: 'bookings' } };
  },
  guest: d => {
    const m = membership(), sg = singleFor(myClub().id);
    const single = sg ? ` Без этого друг может прийти по разовому посещению за ${rub(sg.price)}.` : '';
    if (!m || m.state === 'expired') {
      const ts = tariffsFor(myClub().id).filter(t => t.guestVisits && !isDayTariff(t)).sort((a, b) => b.months - a.months);
      return { text: `Да. Гостевые визиты входят в абонемент: ${listAnd(ts.map(t => `${t.guestVisits} ${t.months === 12 ? 'на год' : t.months === 6 ? 'на полгода' : `на ${t.months} месяца`}`))}.${single}`, acts: [A.go('Выбрать абонемент', 'buy'), ...(sg ? [A.go('Разовое посещение', 'single')] : [])] };
    }
    if (!m.guestLeft) return { text: `Гостевые визиты по абонементу закончились.${single}`, acts: sg ? [A.go('Разовое посещение', 'single')] : [] };
    return { text: `Да, у вас ${count(m.guestLeft, 'гостевой визит', 'гостевых визита', 'гостевых визитов')}. Укажите имя друга и день, и он пройдёт по своему коду.`, acts: [A.go('Пригласить друга', 'guest')] };
  },
  pass: d => {
    const a = access(), m = membership(), c = club(a.clubId || d.clubId);
    if (a.ok) return { text: 'Пропуск открывается жёлтой кнопкой внизу экрана. Код работает без сети, а если турникет его не читает, назовите администратору шесть цифр под кодом.', acts: [A.go('Открыть пропуск', 'pass'), A.call(c.id)] };
    if (a.why === 'frozen') return { text: `Пока абонемент на паузе, пропуск не работает. Вернитесь с паузы, и он заработает сразу.`, acts: [A.go('Вернуться с паузы', 'unfreeze')] };
    if (a.why === 'expired') return { text: `Абонемент закончился ${fmt.day(m.end)}, поэтому пропуск не открывает дверь. После продления он заработает сразу.`, acts: [A.go('Продлить', 'renew')] };
    if (a.why === 'planned') return { text: `Пропуск заработает ${fmt.day(m.start)}, когда начнётся абонемент.`, acts: [A.go('Открыть пропуск', 'pass')] };
    return { text: 'Пропуск появится сразу после покупки абонемента или разового посещения.', acts: [A.go('Выбрать абонемент', 'buy'), A.go('Разовое посещение', 'single')] };
  },
  trainers: (d, q) => {
    const sd = side(), ts = trainersFor(d.clubId, sd);
    if (!ts.length) {
      const alt = IDS.find(x => trainersFor(x, sd).length);
      if (alt) return { text: `Тренеров ${AT[d.clubId]} в приложении пока нет, поэтому не буду гадать. ${cap(sideAt(alt, sd))} ${count(trainersFor(alt, sd).length, 'тренер', 'тренера', 'тренеров')}.`, acts: [A.go('Все тренеры', 'trainers'), A.wa(d.clubId)], ins: { k: 'faces', clubId: alt }, clubId: alt };
      return ANS.unknown(d, q);
    }
    return { text: `${cap(sideAt(d.clubId, sd))} ${count(ts.length, 'тренер', 'тренера', 'тренеров')}. Записаться можно к любому, стоимость персональной тренировки называет тренер.`, acts: [A.go('Все тренеры', 'trainers'), A.go('Записаться', 'book')], ins: { k: 'faces', clubId: d.clubId } };
  },
  classes: d => {
    const sd = side();
    if (sd === 'men' || !hasClasses(sd)) return { text: 'Групповые занятия в расписании есть только у женских залов. В мужском зале можно заниматься с тренером.', acts: [A.go('Тренеры', 'trainers')], alts: false };
    const items = [], t = now();
    for (let i = 0; i < 8 && items.length < 3; i++) classesOn(addDays(t, i), { clubId: d.clubId, sd }).filter(c => !c.past).forEach(c => { if (items.length < 3) items.push(c); });
    if (!items.length) return { text: `${cap(AT[d.clubId])} на ближайшую неделю групповых занятий в расписании нет.`, acts: [A.go('Расписание', 'book')] };
    const free = DATA.SCHEDULE_NOTE && /бесплатно/i.test(DATA.SCHEDULE_NOTE) ? ' Групповые бесплатны в абонементах от трёх месяцев.' : '';
    return { text: `Ближайшее ${AT[d.clubId]}: ${relDay(items[0].date)} в ${items[0].time}, ${items[0].title.toLowerCase()}.${free}`, acts: [A.go('Записаться', 'book')], ins: { k: 'classes', items: items.map(c => ({ date: c.date, time: c.time, title: c.title, trainer: c.trainer, left: c.left })) } };
  },
  item: (d, q) => {
    const sd = side(), inc = DATA.INCLUDED.byClub[d.clubId] || { inMembership: [], paidExtra: [] }, mine = x => x.side === 'both' || x.side === sd;
    const hitIn = inc.inMembership.filter(mine).filter(x => d.item.re.test(x.name.toLowerCase()) && !(sd === 'men' && /только для женщин/i.test(x.name)));
    const hitPaid = inc.paidExtra.filter(mine).filter(x => d.item.re.test(x.name.toLowerCase()));
    if (hitIn.length) return { text: `Да, ${cap(hitIn[0].name.split(/: | — | \(/)[0]).toLowerCase()} ${sideAt(d.clubId, sd)} входит в абонемент.`, acts: [A.ask('Что входит в абонемент?')], ins: { k: 'list', items: hitIn.map(x => x.name) } };
    if (hitPaid.length) return { text: `${cap(hitPaid[0].name.split(/: | — | \(/)[0])} ${sideAt(d.clubId, sd)} есть, это оплачивается отдельно. Цену и подробности подскажет администратор.`, acts: [A.wa(d.clubId), A.call(d.clubId)] };
    return ANS.unknown(d, q);
  },
  included: d => {
    const sd = side(), names = includedNames(d.clubId, sd);
    const b = DATA.INCLUDED.bonuses ? ' К абонементам от трёх месяцев прилагаются ещё пауза, гостевые визиты и коктейли из бара.' : '';
    return { text: `${cap(sideAt(d.clubId, sd))} в абонемент входят ${names.slice(0, 3).map(x => x.toLowerCase()).join(', ')}${names.length > 3 ? `, всего ${count(names.length, 'пункт', 'пункта', 'пунктов')}` : ''}.${b}`, acts: [A.go('Выбрать абонемент', 'buy:' + d.clubId)], ins: { k: 'list', items: names } };
  },
  network: (d, q) => {
    const s = DATA.SERVICES.find(x => /сетев/i.test(x.name));
    if (!s) return ANS.unknown(d, q);
    const where = (s.name.match(/\((.*)\)/) || [])[1];
    const prices = s.price.split(/,\s*/).map(p => p.replace(/^(.*?) — (.*)$/, (_, a, b) => `${a === 'год' ? 'на год' : 'на ' + a} ${b}`)).join(', ');
    return { text: `Сетевой абонемент стоит ${prices}.${where ? ` Где он действует: ${where.replace(/;/g, ',')}.` : ''} Оформить его поможет администратор.`, acts: [A.wa(myClub().id), A.call(myClub().id)] };
  },
  transfer: (d, q) => {
    const s = DATA.SERVICES.find(x => /переоформ/i.test(x.name));
    if (!s) return ANS.unknown(d, q);
    const root = { beybulatova: 'Бейбулатова', etazhi: 'Этаж', mirkato: 'Миркато' }[myClub().id];
    const seg = s.price.replace(/ — .*$/, '').split(/,\s*(?=\d)/).find(x => x.includes(root)), amt = seg && (seg.match(/^[\d\s ]+₽/) || [])[0];
    return { text: `Абонемент можно один раз переоформить на другого человека. Пока по нему не начали ходить, это бесплатно${amt ? `, потом ${amt.trim()} ${AT[myClub().id]}` : ''}. Оформляет администратор.`, acts: [A.wa(myClub().id), A.call(myClub().id)] };
  },
  card: (d, q) => {
    const s = DATA.SERVICES.find(x => /клубн\S* карт/i.test(x.name)), amt = s && (s.price.match(/\d[\d\s ]*₽/) || [])[0];
    if (!s || !amt) return ANS.unknown(d, q);
    return { text: `Первую клубную карту восстановят бесплатно, вторую и следующие за ${amt}. А пропуск в приложении работает и без пластиковой карты.`, acts: [A.go('Открыть пропуск', 'pass')] };
  },
  single: d => {
    const xs = singlesFor(d.clubId);
    if (!xs.length) return ANS.price(d);
    const p = xs.length === 1 ? rub(xs[0].price) : listAnd(xs.map(x => `${rub(x.price)} ${x.priceNote || ''}`.trim()));
    return { text: `Разовое посещение ${sideAt(d.clubId)} стоит ${p}. Оплатить можно здесь, пропуск заработает сразу.`, acts: [A.go('Купить разовое', 'single:' + d.clubId)] };
  },
  price: d => {
    const ts = tariffsFor(d.clubId).filter(t => !isDayTariff(t)), y = ts.find(t => t.months === 12) || ts[0], mo = ts.find(t => t.months === 1);
    if (!y) return ANS.unknown(d, 'цена');
    const monthFirst = mo && d.m?.has('=месяц', '=месяца', '=месячный', '=месячного', '=мес');
    if (monthFirst) return { text: `Абонемент на месяц ${sideAt(d.clubId)} стоит ${rub(mo.price)}. На год выгоднее: ${rub(y.price)}, это ${rub(perMonth(y))} в месяц.`, acts: [A.go('Выбрать абонемент', 'buy:' + d.clubId)], ins: { k: 'tariffs', clubId: d.clubId } };
    return { text: `Абонемент на год ${sideAt(d.clubId)} стоит ${rub(y.price)}, выходит ${rub(perMonth(y))} в месяц.${mo ? ` На месяц ${rub(mo.price)}.` : ''} Все сроки ниже.`, acts: [A.go('Выбрать абонемент', 'buy:' + d.clubId)], ins: { k: 'tariffs', clubId: d.clubId } };
  },
  load: d => {
    const sd = side(), base = now(), date = d.tomorrow ? (() => { const x = addDays(base, 1); x.setHours(6, 0, 0, 0); return x; })() : base;
    const ld = loadToday(d.clubId, sd, date), st = hallStatus(d.clubId, sd, date);
    if (!ld.curve.length) {
      const nx = weekPlan(d.clubId, sd, addDays(date, 1), 7).find(x => x.mine);
      const o = dayOwner(d.clubId, date);
      return { text: `${d.tomorrow ? 'Завтра' : 'Сегодня'} ${AT[d.clubId]} ${o !== 'both' && o !== sd ? sideWord(o, 'adj') + ' день' : 'зал не работает'}.${nx ? ` Ваш ближайший день ${whenHours(nx, false)}.` : ''}`, acts: [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'week', clubId: d.clubId } };
    }
    let text;
    const peak = ld.curve.reduce((a, p) => (!a || p.v > a.v ? p : a), null);
    if (d.tomorrow) text = `Завтра ${AT[d.clubId]} ${ld.best ? `свободнее всего с ${pad(ld.best.from)} до ${pad(ld.best.to)}` : `зал работает ${hoursText(st.hours)}`}.${peak ? ` Больше всего людей обычно к ${pad(peak.h)}.` : ''}`;
    else if (!st.open) text = `${hallSubj(d.clubId, sd)} ${statusLine(d.clubId, sd).replace(/^./, s => s.toLowerCase())}.${ld.best ? ` Свободнее всего с ${pad(ld.best.from)} до ${pad(ld.best.to)}.` : ''}`;
    else {
      const w = ['свободно', 'умеренно', 'людно'][ld.level ?? 0], h = base.getHours();
      text = `Сейчас ${AT[d.clubId]} ${w}.`;
      if (ld.level >= 1 && ld.best && ld.best.from > h) text += ` Свободнее будет после ${pad(ld.best.from)}.`;
      else if (ld.level >= 1) text += ` Зал открыт ${untilWord(st.closeAt)}.`;
      else { const busy = ld.curve.find(p => p.h > h && loadLevel(p.v) === 2); text += busy ? ` Людно станет к ${pad(busy.h)}, лучше прийти раньше.` : ' Так и будет до закрытия.'; }
    }
    const ok = access().ok;
    return { text, acts: ok && !d.tomorrow ? [A.go('Открыть пропуск', 'pass')] : [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'curve', clubId: d.clubId, date: d.tomorrow ? iso(date) : null } };
  },
  days: d => {
    const c = club(d.clubId), sd = side();
    if (!c.sharedHall) {
      const FL = { 1: 'первом', 2: 'втором', 3: 'третьем', 4: 'четвёртом', 5: 'пятом' }, fl = c.halls.map(h => `${sideWord(h.kind, 'adj')} на ${FL[h.floor] || h.floor} этаже`);
      return { text: `${cap(AT[d.clubId])} мужской и женский залы раздельные и работают каждый день: ${fl.join(', ')}.`, acts: [A.ask('Какие сегодня дни в «Этажах»?')], ins: { k: 'week', clubId: d.clubId } };
    }
    const o = dayOwner(d.clubId), wd = wdOf(now());
    const part = h => `${h.kind === 'men' ? 'мужские' : 'женские'} дни: ${h.genderDays.weekdays.map(x => WD_S[x]).join(', ')}`;
    let text = `Сегодня, ${vo(wd)} ${WD_A[wd]}, ${AT[d.clubId]} ${sideWord(o, 'adj')} день. ${cap(c.halls.filter(h => h.genderDays).map(part).join('; '))}.`;
    if (o !== sd) { const nx = weekPlan(d.clubId, sd, addDays(now(), 1), 7).find(x => x.mine); if (nx) text += ` Ваш ближайший день ${whenHours(nx, false)}.`; }
    return { text, acts: [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'week', clubId: d.clubId } };
  },
  hours: d => {
    const day = askedDay(d.m);
    if (day && daysBetween(today(), day) > 0) {
      const sd = side(), x = weekPlan(d.clubId, sd, day, 1)[0], r = relCap(iso(day));
      if (!x) return ANS.unknown(d, '');
      if (x.mine) return { text: `${r}, ${hallSubj(d.clubId, sd).replace(/^./, c => c.toLowerCase())} работает ${hoursText(x.hours)}.`, acts: [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'week', clubId: d.clubId } };
      const nx = weekPlan(d.clubId, sd, addDays(day, 1), 7).find(y => y.mine);
      return { text: `${r}, ${AT[d.clubId]} ${sideWord(x.owner, 'adj')} день.${nx ? ` Ваш ближайший день ${whenHours(nx, false)}.` : ''}`, acts: [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'week', clubId: d.clubId } };
    }
    const sd = side(), st = hallStatus(d.clubId, sd), wk = weekPlan(d.clubId, sd, addDays(now(), 1), 7), nx = wk.find(x => x.mine);
    const line = statusLine(d.clubId, sd).replace(/^./, s => s.toLowerCase());
    let text = st.shared && !st.mineToday ? `${cap(AT[d.clubId])} ${line}.` : `${hallSubj(d.clubId, sd)} ${line}.`;
    if (nx && !(st.shared && !st.mineToday)) text += ` ${whenHours(nx)}.`;
    if (st.shared) text += ' Мужские и женские дни чередуются, неделя ниже.';
    return { text, acts: [A.go('Показать на карте', 'club:' + d.clubId)], ins: { k: 'week', clubId: d.clubId } };
  },
  address: d => {
    const c = club(d.clubId), ht = c.howToGet || [];
    const say = ht.find(x => /^В городе говорят/i.test(x));
    return { text: `${NAME[d.clubId]}: ${c.address}.${say ? ` ${say.replace(/^В городе говорят:\s*/i, 'В городе это место называют ').replace(/\s*$/, '')}.` : ''}`.replace(/\.\./g, '.'), acts: [A.go('Показать на карте', 'club:' + d.clubId), A.call(d.clubId)], ins: { k: 'lines', rows: [...ht.slice(1).filter(x => !/^В городе говорят/i.test(x)).map(x => ({ ic: 'stairs', t: x })), ...(c.parking ? [{ ic: 'car', t: `Парковка ${c.parking}` }] : [])] } };
  },
  social: () => {
    const C = DATA.CONTACTS, w = side() === 'women' && C.instagramWoman;
    return { text: `Instagram клуба: ${C.instagramHandle}${w ? `, женский зал: ${C.instagramWoman}` : ''}. Telegram: @${C.telegram.split('/').pop()}.`, acts: [{ label: 'Instagram', ext: C.instagram, ic: 'instagram' }, { label: 'Telegram', ext: C.telegram, ic: 'telegram' }] };
  },
  payments: () => {
    const p = store.get().payments[0];
    if (!p) return { text: 'Платежей пока нет. Первый появится в профиле сразу после покупки, вместе с чеком.', acts: [A.go('Выбрать абонемент', 'buy')] };
    return { text: `Последний платёж ${fmt.day(p.t)}: ${p.title.toLowerCase()}, ${rub(p.amount)}. Чек лежит в профиле, в платежах.`, acts: [A.go('Открыть профиль', 'profile')] };
  },
};

/* ───────── вставки-предметы ───────── */
function insEl(ins) {
  if (!ins) return '';
  const sd = side();
  if (ins.k === 'curve') {
    const st = hallStatus(ins.clubId, sd), ld = loadToday(ins.clubId, sd, ins.date ? new Date(ins.date + 'T06:00:00') : now());
    if (!ld.curve.length) return '';
    return `<div class="ai-box ai-curve" data-nodrag><div class="ai-h"><b>${esc(NAME[ins.clubId])}</b><span data-tip>${esc(ins.date ? 'завтра' : st.open && ld.now != null ? `сейчас ${loadWord(ld.now)}` : 'сегодня')}</span></div><div data-curve="${ins.clubId}" data-date="${ins.date || ''}"></div></div>`;
  }
  if (ins.k === 'week') {
    const wk = weekPlan(ins.clubId, sd);
    return `<div class="ai-box"><div class="ai-h"><b>${esc(NAME[ins.clubId])}</b><span>${esc(club(ins.clubId).sharedHall ? 'неделя, ваши дни отмечены' : 'неделя')}</span></div><div class="ai-wk">${wk.map((x, i) => `<span class="ai-day ${x.mine ? 'is-mine' : ''} ${i === 0 ? 'is-today' : ''}"><em>${WD_S[x.wd]}</em><b>${+x.date.slice(8)}</b><small>${x.mine ? esc(`${x.hours.open.slice(0, 2)}–${x.hours.close === '00:00' ? '24' : x.hours.close.slice(0, 2)}`) : x.owner !== 'both' ? (x.owner === 'women' ? 'жен.' : 'муж.') : '—'}</small></span>`).join('')}</div></div>`;
  }
  if (ins.k === 'tariffs') {
    const ts = tariffsFor(ins.clubId), main = ts.filter(t => !isDayTariff(t)), day = ts.filter(isDayTariff);
    return `<div class="ai-box ai-rows"><div class="ai-h"><b>${esc(NAME[ins.clubId])}</b><span>${esc(hallOf(ins.clubId, sd).name.toLowerCase())}</span></div>
      ${main.map(t => `<div class="ai-r"><span class="ai-rt"><b>${esc(t.title)}</b>${t.months > 1 ? `<span>${esc(rub(perMonth(t)))} в месяц</span>` : t.priceNote ? `<span>${esc(t.priceNote)}</span>` : ''}</span><b class="ai-rv tnum">${esc(rub(t.price))}</b></div>`).join('')}
      ${day.length ? `<p class="ai-note">${esc(typo(`Есть дневные абонементы с посещением до 16:00: ${listAnd(day.map(t => `${t.months === 12 ? 'на год' : t.months === 1 ? 'на месяц' : `на ${t.months} мес.`} за ${rub(t.price)}`))}.`))}</p>` : ''}</div>`;
  }
  if (ins.k === 'mem') {
    const m = membership(); if (!m) return '';
    const note = m.state === 'frozen' ? `на паузе до ${fmt.day(m.frozen.to)}` : m.state === 'expired' ? `закончился ${fmt.day(m.end)}` : `до ${fmt.dayY(m.end)}`;
    return `<button class="ai-box ai-mem tap" data-act="go" data-go="membership"><span class="ai-mem-n"><b class="tnum">${m.left}</b><span>${esc(plural(m.left, 'день', 'дня', 'дней'))}</span></span><span class="ai-mem-t"><b>${esc(typo(`${m.club.short}, ${m.title.toLowerCase()}`))}</b><span>${esc(typo(note))}</span><span>${esc(typo(`в запасе ${days(m.freezeLeft || 0)} паузы и ${count(m.guestLeft || 0, 'гостевой', 'гостевых', 'гостевых')}`))}</span></span><i class="ai-mem-bar"><i style="transform:scaleX(${Math.max(.02, 1 - m.pct).toFixed(3)})"></i></i></button>`;
  }
  if (ins.k === 'faces') {
    const ts = trainersFor(ins.clubId, sd).filter(t => t.photo).sort((a, b) => (/старш/i.test(b.role || '') ? 1 : 0) - (/старш/i.test(a.role || '') ? 1 : 0)).slice(0, 8);
    return `<div class="ai-faces" data-scroll data-nodrag>${ts.map(t => `<button class="ai-face tap" data-act="go" data-go="trainer:${esc(t.id)}"><span>${photo(t.photo, t.name)}</span><b>${esc(t.name)}</b><small>${esc((t.experience || '').replace(/^Стаж\s*/i, 'стаж '))}</small></button>`).join('')}</div>`;
  }
  if (ins.k === 'classes') return `<div class="ai-box ai-rows">${ins.items.map(c => `<button class="ai-r tap" data-act="go" data-go="book"><span class="ai-time tnum">${esc(c.time)}</span><span class="ai-rt"><b>${esc(c.title)}</b><span>${esc(`${relDay(c.date)}, ${c.trainer}`)}</span></span><span class="ai-rv2">${esc(c.left ? `${c.left} ${plural(c.left, 'место', 'места', 'мест')}` : 'лист ожидания')}</span></button>`).join('')}</div>`;
  if (ins.k === 'bookings') return `<div class="ai-box ai-rows">${upcoming().slice(0, 3).map(b => `<button class="ai-r tap" data-act="go" data-go="bookings"><span class="ai-time tnum">${esc(b.time)}</span><span class="ai-rt"><b>${esc(b.title)}</b><span>${esc([relDay(b.date), b.trainer, club(b.clubId).short].filter(Boolean).join(', '))}</span></span></button>`).join('')}</div>`;
  if (ins.k === 'list') return `<div class="ai-box"><ul class="ai-list">${ins.items.map(x => `<li>${esc(typo(cap(x)))}</li>`).join('')}</ul></div>`;
  if (ins.k === 'lines') return `<div class="ai-box ai-lines">${ins.rows.map(r => `<p>${icon(r.ic || 'info')}<span>${esc(typo(r.t))}${r.s ? `<small>${esc(r.s)}</small>` : ''}</span></p>`).join('')}</div>`;
  return '';
}
function wireIns(root) {
  $$('[data-curve]', root).forEach(h => {
    if (h.dataset.wired) return; h.dataset.wired = '1';
    const id = h.dataset.curve, sd = side(), date = h.dataset.date ? new Date(h.dataset.date + 'T06:00:00') : now();
    const st = hallStatus(id, sd), ld = loadToday(id, sd, date), d = now(), tip = $('[data-tip]', h.parentNode), base = tip.textContent;
    dayArea(h, { curve: ld.curve, height: 96, nowH: !h.dataset.date && st.open ? d.getHours() + d.getMinutes() / 60 : null, onScrub(hh, v) { tip.textContent = hh == null ? base : `в ${hourText(hh)} ${loadWord(v)}`; tip.classList.toggle('is-live', hh != null); } });
  });
}

/* ───────── лист помощника ───────── */
const FAQ = ['Когда в зале свободно?', 'Сколько стоит абонемент?', 'Какие сегодня дни в «Этажах»?', 'Как поставить абонемент на паузу?', 'Сколько у меня осталось дней?', 'Кто тренеры в моём клубе?', 'Что входит в абонемент?', 'Как добраться до «Миркато»?', 'Можно привести друга?'];
const chat = () => store.get().chat || [];
let cur = null;

function actBtn(a, i) {
  const cls = i === 0 ? 'ai-act is-main' : 'ai-act';
  const ic = a.ic ? icon(a.ic) : '';
  if (a.go) return `<button class="${cls} tap" data-act="go" data-go="${esc(a.go)}">${ic}<span>${esc(a.label)}</span></button>`;
  if (a.ext) return `<button class="${cls} tap" data-act="ext" data-href="${esc(a.ext)}">${ic}<span>${esc(a.label)}</span></button>`;
  if (a.tel) return `<button class="${cls} tap" data-act="ext" data-href="${esc(a.tel)}">${ic}<span>${esc(a.label)}</span></button>`;
  if (a.ask) return `<button class="${cls} tap" data-act="ask" data-q="${esc(a.ask)}">${ic}<span>${esc(a.label)}</span></button>`;
  return '';
}
function msgEl(m, last) {
  if (m.who === 'me') return `<div class="ai-msg ai-me"><p>${esc(m.text)}</p></div>`;
  return `<div class="ai-msg ai-a">
    <p class="ai-text">${esc(typo(m.text))}</p>
    ${insEl(m.ins)}
    ${m.acts?.length ? `<div class="ai-acts">${m.acts.map(actBtn).join('')}</div>` : ''}
    ${m.lead ? `<p class="ai-lead">${icon('check-circle')}<span>Вопрос передан администратору</span></p>` : ''}
    ${last && m.alts?.length ? `<div class="ai-alts" data-scroll>${m.alts.map(q => `<button class="chip" data-act="ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
  </div>`;
}
function openerEl() {
  const f = todayFocus(), ok = access().ok;
  const acts = {
    open: ok ? [A.go('Открыть пропуск', 'pass'), A.go('Записаться', 'book')] : [A.go('Выбрать абонемент', 'buy')],
    guest: [A.go('Выбрать абонемент', 'buy'), A.ask('Сколько стоит абонемент?')],
    soon: [A.go('Продлить', 'renew'), A.ask('Сколько у меня осталось дней?')],
    expired: [A.go('Продлить', 'renew')],
    frozen: [A.go('Вернуться с паузы', 'unfreeze'), A.ask('Сколько у меня осталось дней?')],
    booking: [A.go('Мои записи', 'bookings'), ...(ok ? [A.go('Открыть пропуск', 'pass')] : [])],
    closed: [A.ask('До скольки работает зал?', 'Часы работы на неделю')],
  }[f.kind] || [];
  return `<div class="ai-msg ai-a ai-open"><p class="ai-say">${esc(typo(f.title))}<span> ${esc(typo(f.sub))}</span></p>${acts.length ? `<div class="ai-acts">${acts.map(actBtn).join('')}</div>` : ''}</div>`;
}
function faqEl() {
  return `<section class="ai-faq"><h3 class="ai-faq-h">Часто спрашивают</h3><div class="group">${FAQ.map(q => `<button class="row ai-q" data-act="ask" data-q="${esc(q)}"><span class="row-main"><span class="row-t">${esc(q)}</span></span>${icon('right', 'row-ch')}</button>`).join('')}</div></section>`;
}

function openAsk(q) {
  if (cur) { if (q) cur.send(q); return; }
  const c = { chain: Promise.resolve(), busy: 0, asked: !!q };
  cur = c;
  const s = openSheet({
    detents: [1], className: 'ask-sheet',
    onClose() { if (cur === c) cur = null; },
    render(ctx) {
      ctx.el.innerHTML = `<div class="sheet-head ai-head">
          <div class="ai-ht"><h2 class="t-head">Онлайн-помощник Atletica</h2><p class="ai-state" data-state><i class="dot is-on"></i><span>отвечает сразу</span></p></div>
          <button class="ibtn ai-hb" data-act="clear" data-clear aria-label="Очистить разговор">${icon('trash')}</button>
          <button class="ibtn ai-hb" data-act="close" aria-label="Закрыть">${icon('x')}</button></div>
        <div class="sheet-body ai-body" data-body><div class="ai-log" data-log></div></div>
        <div class="sheet-foot ai-foot"><form class="ai-bar" data-form autocomplete="off">
          <input class="ai-in" data-in type="text" enterkeyhint="send" maxlength="300" placeholder="Напишите вопрос" aria-label="Вопрос">
          <button class="ai-send" type="submit" data-keep-kb aria-label="Отправить" disabled>${icon('send')}</button></form></div>`;
      Object.assign(c, { ctx, body: $('[data-body]', ctx.el), log: $('[data-log]', ctx.el), input: $('[data-in]', ctx.el), sendBtn: $('.ai-send', ctx.el), state: $('[data-state] span', ctx.el), clearBtn: $('[data-clear]', ctx.el) });
      const offActs = bindActs(ctx.el, {
        close: () => ctx.close(),
        clear: async () => {
          const r = await actionSheet({ title: 'Очистить разговор?', note: 'Вопросы и ответы удалятся с этого телефона.', items: [{ id: 'clear', title: 'Очистить', label: 'Очистить', danger: true }] });
          if (r !== 'clear' || cur !== c) return;
          backend.chatClear(); c.chain = Promise.resolve(); paintAll(c); c.body.scrollTop = 0; haptic('light');
        },
        ask: b => { haptic('select'); send(c, b.dataset.q); },
        go: b => { const to = b.dataset.go; haptic('light'); ctx.close(); setTimeout(() => go(to), 140); },
        ext: b => openExternal(b.dataset.href),
      });
      c.input.addEventListener('input', () => { c.sendBtn.disabled = !c.input.value.trim(); });
      $('[data-form]', ctx.el).addEventListener('submit', e => { e.preventDefault(); const v = c.input.value; if (!v.trim()) return; c.input.value = ''; c.sendBtn.disabled = true; send(c, v); });
      c.input.addEventListener('focus', () => setTimeout(() => toBottom(c), 320));
      // клавиатура: лист ужимается вместе с видимой областью, последнее сообщение остаётся над полем
      const vv = window.visualViewport, onVV = () => { if (nearBottom(c, 160)) toBottom(c, true); };
      vv?.addEventListener('resize', onVV);
      paintAll(c);
      requestAnimationFrame(() => { if (chat().length) c.body.scrollTop = c.body.scrollHeight; });
      return () => { offActs(); vv?.removeEventListener('resize', onVV); };
    },
  });
  c.send = t => send(c, t);
  if (q) setTimeout(() => send(c, q), 340);
  return s;
}
function paintAll(c) {
  const h = chat();
  // пришли с готовым вопросом или разговор уже идёт: фразу дня не повторяем, сразу ответ
  c.log.innerHTML = (h.length || c.asked ? '' : openerEl()) + (h.length ? h.map((m, i) => msgEl(m, i === h.length - 1)).join('') : c.asked ? '' : faqEl());
  c.clearBtn.hidden = !h.length;
  wireIns(c.log);
}
const nearBottom = (c, px = 80) => c.body.scrollHeight - c.body.scrollTop - c.body.clientHeight < px;
function toBottom(c, instant) { const b = c.body; requestAnimationFrame(() => b.scrollTo({ top: b.scrollHeight, behavior: instant ? 'auto' : 'smooth' })); }
function append(c, html) { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; n.classList.add('is-in'); c.log.appendChild(n); wireIns(n); return n; }

function send(c, text) {
  text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  if (!text || cur !== c) return;
  if (!chat().length) { $('.ai-faq', c.log)?.remove(); }
  $$('.ai-alts', c.log).forEach(e => e.remove());
  backend.chatPush({ who: 'me', text });
  c.clearBtn.hidden = false;
  append(c, msgEl({ who: 'me', text }));
  toBottom(c);
  c.chain = c.chain.then(() => reply(c, text));
}
async function reply(c, text) {
  c.busy++; c.state.textContent = 'печатает'; c.state.parentNode.classList.add('is-typing');
  const ty = append(c, `<div class="ai-typing" aria-label="Печатает"><i></i><i></i><i></i></div>`);
  toBottom(c);
  const prev = [...chat()].reverse().find(m => m.who === 'a' && m.intent) || null;
  let a;
  try { a = answer(text, prev && { intent: prev.intent, clubId: prev.clubId }); } catch (e) { console.warn(e); a = ANS.unknown({ clubId: myClub().id }, text); }
  await new Promise(r => setTimeout(r, 260 + Math.min(300, text.length * 6)));
  ty.remove();
  c.busy--; if (!c.busy) { c.state.textContent = 'отвечает сразу'; c.state.parentNode.classList.remove('is-typing'); }
  if (cur !== c) { backend.chatPush({ who: 'a', text: a.text, acts: a.acts || [], ins: a.ins || null, intent: a.intent, clubId: a.clubId, lead: !!a.lead, alts: a.alts || null }); return; }
  const msg = { who: 'a', text: a.text, acts: a.acts || [], ins: a.ins || null, intent: a.intent, clubId: a.clubId, lead: !!a.lead, alts: a.alts || null };
  backend.chatPush(msg);
  const n = append(c, msgEl(msg, true));
  haptic('light');
  requestAnimationFrame(() => { const b = c.body, top = n.offsetTop - 12, max = b.scrollHeight - b.clientHeight; b.scrollTo({ top: Math.min(max, Math.max(b.scrollTop, top - Math.max(0, b.clientHeight - n.offsetHeight - 24))), behavior: 'smooth' }); });
}

route('ask', q => openAsk(q));

/* ───────── уведомления: лента-история ───────── */
const NOTE_IC = { money: 'wallet', club: 'clock', news: 'doc', booking: 'calendar-check', support: 'headset', guest: 'user-plus', pass: 'qr' };
function noteTime(t) {
  const d = new Date(t), n = daysBetween(iso(d), today());
  if (n === 0) return fmt.time(d);
  if (n === 1) return `вчера, ${fmt.time(d)}`;
  return fmt.day(d);
}
screen('notes', ctx => {
  ctx.el.innerHTML = page({ title: 'Уведомления', right: `<button class="ibtn" data-act="settings" aria-label="Настройки уведомлений">${icon('gear')}</button>`, body: `<div data-list></div>` });
  const host = $('[data-list]', ctx.el);
  const paint = () => {
    const ns = notes(), t = today();
    if (!ns.length) {
      host.innerHTML = `<div class="nt-empty"><span class="nt-empty-ic">${icon('bell')}</span><h2 class="t-title2">Пока тихо</h2><p class="t-call c-2">${esc(typo('Здесь собираются записи, оплаты и новости клуба. Ничего не пропадает: лента хранит всё.'))}</p><button class="btn btn-s btn-line" data-act="settings">Выбрать, о чём сообщать</button></div>`;
      return;
    }
    const today_ = ns.filter(n => iso(n.t) === t), before = ns.filter(n => iso(n.t) !== t);
    const item = n => `<button class="nt ${n.read ? '' : 'is-new'} ${n.go ? 'tap' : 'is-static'}" ${n.go ? `data-act="open" data-go="${esc(n.go)}"` : ''}>
      <span class="nt-ic">${icon(NOTE_IC[n.kind] || 'bell')}</span>
      <span class="nt-m"><span class="nt-top"><b>${esc(typo(n.title))}</b><time>${esc(noteTime(n.t))}</time></span><span class="nt-t">${esc(typo(n.text || ''))}</span></span>
      <i class="nt-dot" aria-hidden="true"></i></button>`;
    host.innerHTML = [today_.length ? `<section class="sec nt-sec"><h2 class="nt-h">Сегодня</h2><div class="nt-list">${today_.map(item).join('')}</div></section>` : '',
      before.length ? `<section class="sec nt-sec"><h2 class="nt-h">Раньше</h2><div class="nt-list">${before.map(item).join('')}</div></section>` : '',
      `<div class="sec nt-set"><button class="nt-setb tap" data-act="settings">${icon('gear')}<span>Настройки уведомлений</span>${icon('right', 'row-ch')}</button></div>`].join('');
  };
  paint();
  const off = store.sub(paint);
  const tRead = setTimeout(() => { if (notes().some(n => !n.read)) backend.readNotes(); }, 1000);
  ctx.acts({ open: b => { haptic('light'); go(b.dataset.go); }, settings: () => go('profile') });
  return { destroy() { off(); clearTimeout(tRead); } };
});

/* ───────── новость ───────── */
function inline(s) {
  let out = '', last = 0;
  const re = /\[([^\]]+)\]\(([^)]+)\)/g; let m;
  while ((m = re.exec(s))) {
    out += esc(typo(s.slice(last, m.index)));
    const id = (m[2].match(/^\/?([a-z-]+)\/?$/) || [])[1];
    out += IDS.includes(id) ? `<button class="nw-link" data-act="go" data-go="club:${id}">${esc(m[1])}</button>` : esc(m[1]);
    last = re.lastIndex;
  }
  return out + esc(typo(s.slice(last)));
}
function md(text) {
  const out = []; let ul = null, para = [];
  const flushP = () => { if (para.length) { out.push(`<p>${para.map(inline).join('<br>')}</p>`); para = []; } };
  const flushU = () => { if (ul) { out.push(`<ul>${ul.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); ul = null; } };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim();
    if (!l) { flushP(); flushU(); continue; }
    if (/^#{2,3}\s/.test(l)) { flushP(); flushU(); out.push(`<h2>${inline(l.replace(/^#+\s*/, ''))}</h2>`); continue; }
    if (/^[-•]\s/.test(l)) { flushP(); (ul ||= []).push(l.replace(/^[-•]\s*/, '')); continue; }
    flushU(); para.push(l);
  }
  flushP(); flushU();
  return out.join('');
}
screen('news', ctx => {
  const n = DATA.NEWS.find(x => x.id === ctx.params.id);
  if (!n) {
    ctx.el.innerHTML = page({ title: 'Новость', body: `<div class="nt-empty"><span class="nt-empty-ic">${icon('doc')}</span><h2 class="t-title2">Новость не нашлась</h2><p class="t-call c-2">Возможно, её уже убрали из ленты клуба.</p><button class="btn btn-s btn-line" data-nav="back">Вернуться</button></div>` });
    return {};
  }
  const yr = new Date(n.date).getFullYear() !== now().getFullYear();
  const c = n.clubId ? club(n.clubId) : null;
  const ph = n.image ? `<figure class="nw-ph" style="aspect-ratio:${n.imageW || 16}/${n.imageH || 9}">${photo(n.image, '', '', false)}</figure>` : '';
  ctx.el.innerHTML = page({
    title: n.title.replace(/(\d)-(?=[а-яё])/gi, '$1\u2011'), large: true,
    right: `<button class="ibtn" data-act="share" aria-label="Поделиться">${icon('share')}</button>`,
    body: `<div class="sec nw">
      <p class="nw-meta">${esc(yr ? fmt.dayY(n.date) : fmt.day(n.date))}${c ? `<span>${esc(NAME[c.id])}</span>` : ''}${n.eventDate ? `<span>${esc(`событие ${fmt.day(n.eventDate)}`)}</span>` : ''}</p>
      ${ph}
      ${n.lede ? `<p class="nw-lede">${esc(typo(n.lede))}</p>` : ''}
      <div class="nw-body">${md(n.text || n.body || '')}</div></div>`,
    foot: c ? `<button class="btn" data-act="go" data-go="club:${c.id}">${icon('pin')}<span>Клуб на карте</span></button>` : '',
  });
  const img = $('.nw-ph img', ctx.el);
  if (img) img.addEventListener('error', () => img.closest('.nw-ph')?.remove());
  ctx.acts({
    go: b => go(b.dataset.go),
    share: async () => { const r = await share({ title: n.title, text: `${n.title}. ${n.lede || ''}`.trim() }); if (r === 'copied') toast('Текст новости скопирован'); },
  });
  return {};
});

/* ───────── поддержка ───────── */
screen('support', ctx => {
  const mine = myClub().id, order = [mine, ...IDS.filter(x => x !== mine)], C = DATA.CONTACTS, sd = side();
  const clubGroup = id => {
    const c = club(id), k = contactOf(id);
    return `<div class="sp-club"><h3 class="sp-h">${esc(NAME[id])}${id === mine ? '<span>ваш клуб</span>' : ''}</h3>${group([
      row({ ic: 'whatsapp', title: 'Написать в WhatsApp', act: 'ext', chev: true, data: `data-href="${esc(c.whatsapp || k.whatsapp)}"` }),
      row({ ic: 'phone', title: 'Позвонить', value: c.phone || k.phone, act: 'ext', data: `data-href="${esc(tel(c))}"` }),
    ])}</div>`;
  };
  ctx.el.innerHTML = page({
    title: 'Поддержка', sub: 'Ответим здесь, в WhatsApp или по телефону',
    body: `<div class="sec" style="margin-top:6px">${group([row({ ic: 'chat', title: 'Спросить онлайн-помощника', sub: 'Ответит сразу и поможет с абонементом', act: 'ask', chev: true })])}</div>
      <div class="sec sp-sec"><h2 class="sec-h t-head">Администраторы клубов</h2>${order.map(clubGroup).join('')}</div>
      <div class="sec sp-sec"><h2 class="sec-h t-head">Если что-то не так</h2>${group([
        row({ ic: 'door', title: 'Не открывается дверь по пропуску', sub: 'Что проверить и что сказать на стойке', act: 'door', chev: true }),
        row({ ic: 'warn', title: 'Сообщить о проблеме в зале', sub: 'Поломка, чистота или что-то другое', act: 'report', chev: true }),
        row({ ic: 'smile', title: 'Оценить визит', sub: store.get().flags.rated === today() ? 'Сегодня вы уже оценили, спасибо' : 'Клуб читает каждую оценку', act: 'rate', chev: true }),
      ])}</div>
      <div class="sec sp-sec"><h2 class="sec-h t-head">Atletica в сети</h2>${group([
        row({ ic: 'instagram', title: 'Instagram', value: C.instagramHandle, act: 'ext', data: `data-href="${esc(C.instagram)}"` }),
        ...(sd === 'women' && C.instagramWoman ? [row({ ic: 'instagram', title: 'Instagram женского зала', value: C.instagramWoman, act: 'ext', data: `data-href="https://instagram.com/${esc(C.instagramWoman.replace(/^@/, ''))}"` })] : []),
        row({ ic: 'telegram', title: 'Telegram', value: '@' + C.telegram.split('/').pop(), act: 'ext', data: `data-href="${esc(C.telegram)}"` }),
      ])}</div>
      <div class="sec sp-sec">${group([row({ ic: 'doc', title: 'Документы', sub: 'Политика и согласия', act: 'docs', chev: true })])}</div>`,
  });
  ctx.acts({
    ask: () => go('ask'),
    ext: b => openExternal(b.dataset.href),
    docs: b => ctx.nav.push('docs', {}, { from: b }),
    rate: () => openRate(() => { const s = $('[data-act="rate"] .row-s', ctx.el); if (s) s.textContent = 'Сегодня вы уже оценили, спасибо'; }),
    door: () => openDoor(),
    report: () => openReport(),
  });
  return {};
});

function openRate(done) {
  const c = myClub();
  let val = 0;
  openSheet({
    detents: ['auto'], className: 'sp-sheet',
    render(s) {
      s.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Как прошёл визит</h2><p class="t-call c-2" style="margin-top:4px">${esc(`${c.short}, ${relDay(today())}`)}</p></div>
        <div class="sheet-body"><div class="rt" role="radiogroup" aria-label="Оценка от 1 до 5">${[1, 2, 3, 4, 5].map(n => `<button class="rt-b" role="radio" aria-checked="false" data-act="pick" data-n="${n}">${n}</button>`).join('')}</div>
          <div class="rt-ends"><span>плохо</span><span>отлично</span></div>
          <label class="field rt-f"><textarea data-t rows="3" maxlength="500" placeholder="Что понравилось или что исправить. Можно не писать"></textarea></label></div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="send" disabled>Отправить</button></div>`;
      const btn = $('[data-act="send"]', s.el);
      return bindActs(s.el, {
        pick: b => { val = +b.dataset.n; $$('.rt-b', s.el).forEach(x => { const on = +x.dataset.n <= val; x.classList.toggle('is-on', on); x.classList.toggle('is-cur', +x.dataset.n === val); x.setAttribute('aria-checked', +x.dataset.n === val); }); btn.disabled = false; haptic('select'); },
        send: async () => { if (!val) return; btn.classList.add('is-busy'); await backend.rateVisit({ stars: val, text: $('[data-t]', s.el).value.trim() }); haptic('success'); s.close('ok'); toast('Спасибо, оценка у клуба', { icon: icon('check') }); done?.(); },
      });
    },
  });
}

function openDoor() {
  const a = access(), m = membership(), c = club(a.clubId || myClub().id);
  const state = a.ok ? 'Абонемент действует, пропуск должен открывать дверь.' : a.why === 'frozen' ? 'Пока абонемент на паузе, пропуск не работает. Вернитесь с паузы, и он заработает сразу.' : a.why === 'expired' ? `Абонемент закончился ${fmt.day(m.end)}: после продления пропуск заработает сразу.` : a.why === 'planned' ? `Абонемент начнётся ${fmt.day(m.start)}, тогда заработает и пропуск.` : 'Абонемента пока нет: пропуск появится сразу после покупки.';
  openSheet({
    detents: ['auto'], className: 'sp-sheet',
    render(s) {
      s.el.innerHTML = `<div class="sheet-head"><h2 class="t-title2">Не открывается дверь</h2></div>
        <div class="sheet-body">
          ${a.ok ? `<div class="dr-code"><span class="t-foot c-2">Назовите администратору код</span><b class="tnum" data-code>${passCode().replace(/(\d{3})(\d{3})/, '$1 $2')}</b><i class="dr-bar"><i data-bar></i></i></div>` : ''}
          <div class="dr-list">
            <p>${icon('refresh')}<span><b>Код меняется каждые 30 секунд</b>Если пропуск был открыт давно, откройте его заново.</span></p>
            <p>${icon('qr')}<span><b>Поднесите экран ближе к сканеру</b>Держите телефон ровно, чтобы на экране не было бликов.</span></p>
            <p>${icon(a.ok ? 'check-circle' : 'warn')}<span><b>Абонемент</b>${esc(typo(state))}</span></p>
          </div></div>
        <div class="sheet-foot">${a.ok ? `<button class="btn btn-y" data-act="pass">${icon('qr')}<span>Открыть пропуск</span></button>` : a.why === 'frozen' ? `<button class="btn btn-y" data-act="go" data-go="unfreeze">Вернуться с паузы</button>` : a.why === 'expired' ? `<button class="btn btn-y" data-act="go" data-go="renew">Продлить</button>` : a.why === 'none' ? `<button class="btn btn-y" data-act="go" data-go="buy">Выбрать абонемент</button>` : ''}
          <button class="btn btn-line" data-act="call">${icon('phone')}<span>Позвонить ${esc(AT[c.id])}</span></button></div>`;
      const upd = () => { const k = $('[data-code]', s.el), b = $('[data-bar]', s.el); if (k) k.textContent = passCode().replace(/(\d{3})(\d{3})/, '$1 $2'); if (b) b.style.transform = `scaleX(${(passLeft() / 30).toFixed(3)})`; };
      upd(); const t = setInterval(upd, 1000);
      const off = bindActs(s.el, { pass: () => { s.close(); setTimeout(() => go('pass'), 140); }, go: b => { s.close(); setTimeout(() => go(b.dataset.go), 140); }, call: () => openExternal(tel(c)) });
      return () => { clearInterval(t); off(); };
    },
  });
}

/* сообщение о проблеме в зале: вид, клуб, текст, до трёх фото (остаются на телефоне) */
const CAMERA = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.2c0-.9.7-1.6 1.6-1.6h2.4l1.5-2.2h6l1.5 2.2h2.4c.9 0 1.6.7 1.6 1.6v9.7c0 .9-.7 1.6-1.6 1.6H5.1c-.9 0-1.6-.7-1.6-1.6z"/><circle cx="12" cy="12.9" r="3.7"/></svg>';
const KINDS = [{ id: 'broken', t: 'Поломка' }, { id: 'clean', t: 'Чистота' }, { id: 'other', t: 'Другое' }];
function openReport() {
  const st = { kind: 'broken', clubId: myClub().id, photos: [] };
  openSheet({
    detents: [1], className: 'sp-sheet rp-sheet',
    onClose() { st.photos.forEach(p => URL.revokeObjectURL(p.url)); },
    render(s) {
      s.el.innerHTML = `<div class="sheet-head rp-head"><h2 class="t-title2">Проблема в зале</h2><button class="sheet-x ibtn" data-act="x" aria-label="Закрыть">${icon('x')}</button></div>
        <div class="sheet-body rp-body">
          <h3 class="rp-h">Что случилось</h3>
          <div class="rp-seg" role="radiogroup">${KINDS.map(k => `<button class="rp-k" role="radio" data-act="kind" data-id="${k.id}">${esc(k.t)}</button>`).join('')}</div>
          <h3 class="rp-h">Где</h3>
          <div class="rp-clubs" data-scroll>${IDS.map(id => `<button class="chip rp-c" data-act="club" data-id="${id}">${esc(club(id).short)}</button>`).join('')}</div>
          <h3 class="rp-h">Подробности</h3>
          <label class="field rt-f"><textarea data-t rows="3" maxlength="800" placeholder="Например: на второй беговой дорожке не работает экран"></textarea></label>
          <div class="rp-ph" data-ph></div>
          <input type="file" accept="image/*" multiple hidden data-file>
          <p class="hint rp-hint" data-hint></p>
        </div>
        <div class="sheet-foot"><button class="btn btn-y" data-act="send" data-keep-kb>Отправить администратору</button></div>`;
      const ta = $('[data-t]', s.el), file = $('[data-file]', s.el), ph = $('[data-ph]', s.el), hint = $('[data-hint]', s.el);
      const paint = () => {
        $$('.rp-k', s.el).forEach(b => { const on = b.dataset.id === st.kind; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on); });
        $$('.rp-c', s.el).forEach(b => b.classList.toggle('is-on', b.dataset.id === st.clubId));
        ph.innerHTML = st.photos.map((p, i) => `<button class="rp-th tap" data-act="rm" data-i="${i}" aria-label="Убрать фото"><img src="${p.url}" alt=""><i>${icon('x')}</i></button>`).join('')
          + (st.photos.length < 3 ? `<button class="rp-add tap" data-act="add">${CAMERA}<span>${st.photos.length ? 'Ещё фото' : 'Добавить фото'}</span><small>${st.photos.length ? `${st.photos.length} из 3` : 'до трёх'}</small></button>` : '');
      };
      paint();
      file.addEventListener('change', () => {
        const fs = [...file.files].filter(f => /^image\//.test(f.type)).slice(0, 3 - st.photos.length);
        if (file.files.length > fs.length) toast('Можно приложить до трёх фото');
        fs.forEach(f => st.photos.push({ url: URL.createObjectURL(f) }));
        file.value = ''; hint.textContent = ''; paint();
      });
      ta.addEventListener('input', () => { hint.textContent = ''; });
      return bindActs(s.el, {
        x: () => s.close(),
        kind: b => { st.kind = b.dataset.id; haptic('select'); paint(); },
        club: b => { st.clubId = b.dataset.id; haptic('select'); paint(); },
        add: () => file.click(),
        rm: b => { const [p] = st.photos.splice(+b.dataset.i, 1); if (p) URL.revokeObjectURL(p.url); haptic('light'); paint(); },
        send: async b => {
          const text = ta.value.trim();
          if (!text && !st.photos.length) { hint.textContent = 'Опишите, что случилось, или приложите фото'; ta.closest('.field').classList.add('is-shake'); setTimeout(() => ta.closest('.field').classList.remove('is-shake'), 450); haptic('error'); return; }
          b.classList.add('is-busy');
          await backend.report({ kind: KINDS.find(k => k.id === st.kind).t, text, clubId: st.clubId, photos: st.photos.length });
          haptic('success'); s.close('ok');
          toast('Сообщение у администратора клуба. Ответ придёт в уведомления', { icon: icon('check'), ms: 3400 });
        },
      });
    },
  });
}

export { answer as askAnswer };
