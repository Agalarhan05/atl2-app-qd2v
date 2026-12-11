// Все экраны приложения. Порядок не важен: каждый модуль сам регистрирует экраны (screen) и переходы (route).
// Модули грузятся по отдельности: ошибка в одном разделе не кладёт приложение целиком (остальные разделы работают).
const NAMES = ['today', 'pass', 'buy', 'clubs', 'book', 'form', 'membership', 'profile', 'welcome', 'ask'];
export const failed = [];
export const ready = Promise.all(NAMES.map(n => import(`./${n}.js`).catch(e => { failed.push(n); console.error(`Раздел «${n}» не загрузился:`, e); })));
