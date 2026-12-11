// Регистрация сервис-воркера (работа без сети). Подключается классическим <script defer>.
// В нативной оболочке (Capacitor) не регистрируется: там файлы и так локальные.
// Когда выкачена новая версия: новый воркер ставится в фоне, берёт управление, страница
// получает событие window 'atl:update' ({detail:{version}}) и, если его не отменили
// (event.preventDefault()), тихо перезагружается один раз.
(function () {
  var native = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  if (native || !('serviceWorker' in navigator) || location.protocol === 'file:') return;

  var hadController = !!navigator.serviceWorker.controller;
  var reloading = false;

  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type === 'SW_ACTIVATED') window.ATL_SW_VERSION = d.version;
  });

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!hadController) { hadController = true; return; } // первая установка: перезагрузка не нужна
    if (reloading) return;
    var ev = new CustomEvent('atl:update', { cancelable: true, detail: { version: window.ATL_SW_VERSION } });
    if (window.dispatchEvent(ev)) { reloading = true; location.reload(); }
  });

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js', { scope: './' }).then(function (reg) {
      // Приложение с экрана «Домой» живёт долго: проверяем обновление при возврате на экран.
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {});
      });
    }).catch(function (err) { console.warn('SW register failed', err); });
  });
})();
