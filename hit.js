/* 极轻量访问计数：页面加载完再上报，不阻塞渲染，失败静默 */
(function () {
  var NS = 'zxll-123-gh-io';
  var API = 'https://abacus.jasoncameron.dev/hit/';

  function pageKey() {
    var p = location.pathname;
    if (p.indexOf('/choujiang') === 0) return 'choujiang';
    if (p.indexOf('/admin') === 0) return null;   // 后台自己不算访问
    if (p.indexOf('/avril') === 0) return null;   // 这页在解锁看到图之后才自己计数
    return 'home';
  }

  function ping(key) {
    try {
      // no-cors：拿不到响应内容也无所谓，只要计数成功
      fetch(API + NS + '/' + key, { mode: 'no-cors', cache: 'no-store', keepalive: true })['catch'](function () {});
    } catch (e) {}
  }

  function run() {
    var k = pageKey();
    if (!k) return;
    ping(k + '-pv');
    try {
      var flag = 'cnt_uv_' + k;
      if (!localStorage.getItem(flag)) {
        localStorage.setItem(flag, '1');
        ping(k + '-uv');
      }
    } catch (e) {
      ping(k + '-uv');
    }
  }

  function later() { setTimeout(run, 900); }
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later);
})();
