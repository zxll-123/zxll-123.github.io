/* 极轻量访问计数：页面加载完再上报，不阻塞渲染，失败静默。
   两层：整站 PV/UV + 按登录账号分开记（u-<账号>-<页面>-pv） */
(function () {
  var NS = 'zxll-123-gh-io';
  var API = 'https://abacus.jasoncameron.dev/hit/';

  function pageKey() {
    var p = location.pathname;
    if (p.indexOf('/choujiang') === 0) return 'choujiang';
    if (p.indexOf('/duck') === 0) return 'duck';
    if (p.indexOf('/snake') === 0) return 'snake';
    if (p.indexOf('/dino') === 0) return 'dino';
    if (p.indexOf('/admin') === 0) return null;   // 后台自己不算访问
    return 'home';
  }

  function ping(key) {
    try {
      // no-cors：拿不到响应内容也无所谓，只要计数成功
      fetch(API + NS + '/' + key, { mode: 'no-cors', cache: 'no-store', keepalive: true })['catch'](function () {});
    } catch (e) {}
  }

  function user() {
    try { return localStorage.getItem('zxll_login') || ''; } catch (e) { return ''; }
  }

  /* 登录成功那一刻调用：这次首页访问发生在登录之前，加载时还归不到账号头上 */
  window.zxllHitUser = function (u, page) {
    if (!u || !/^[a-z0-9_-]{1,16}$/.test(u)) return;
    ping('u-' + u + '-' + (page || 'home') + '-pv');
  };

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
    window.zxllHitUser(user(), k);
  }

  function later() { setTimeout(run, 900); }
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later);
})();
