// Хранилище состояния на телефоне: одна запись в localStorage, подписка, версии.
// Это кэш приложения: когда появится сервер, сюда же ложатся его ответы (см. backend.mock.js).

export function createStore(key, defaults) {
  let state;
  const subs = new Set();
  const fresh = () => structuredClone(defaults);
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null');
    state = raw && raw.v === defaults.v ? { ...fresh(), ...raw } : fresh();
  } catch { state = fresh(); }
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(key, JSON.stringify(state)); } catch { } }, 30); };
  const emit = () => { for (const f of [...subs]) { try { f(state); } catch (e) { console.error(e); } } };
  if (typeof addEventListener !== 'undefined') addEventListener('pagehide', () => { try { localStorage.setItem(key, JSON.stringify(state)); } catch { } });
  return {
    key,
    get: () => state,
    /** set(fn) — fn меняет черновик на месте */
    set(fn) { fn(state); save(); emit(); return state; },
    reset(next) { state = next ? { ...fresh(), ...structuredClone(next) } : fresh(); save(); emit(); return state; },
    sub(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
