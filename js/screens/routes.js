// Переходы по имени: с главного экрана, из уведомлений, из ответов помощника, по ссылке ?go=… и с ярлыка на значке.
// Раздел сам объявляет свои имена: route('freeze', () => openFreeze()). Имя с двоеточием несёт параметр: go('club:mirkato').
// Если имя никто не объявил, открывается экран с таким именем из стопки: go('trainer:t13') → nav.push('trainer', {id: 't13'}).
import { nav } from '../core/nav.js';
const table = new Map();
const TABS = ['today', 'clubs', 'book', 'form'];
export const route = (name, fn) => table.set(name, fn);
export function go(name, opts = {}) {
  const s = String(name || ''), i = s.indexOf(':'), n = i < 0 ? s : s.slice(0, i), arg = i < 0 ? undefined : s.slice(i + 1);
  if (!n) return;
  if (table.has(n)) return table.get(n)(arg, opts);
  if (TABS.includes(n)) { nav.popToRoot(); return nav.tab(n); }
  try { return nav.push(n, arg !== undefined ? { id: arg } : {}, opts); } catch (e) { console.warn('Нет перехода:', name, e); }
}
