/* 极轻量访问计数：页面加载完再上报，不阻塞渲染，失败静默。
   两层：整站 PV/UV + 按登录账号分开记（u-<账号>-<页面>-pv）
   另加：访客 IP 记录（Cloudflare Worker，代码见 worker/ip-logger.js）。
   IPLOG 填成 Worker 地址后开始记录；留空则整段跳过，不影响原有统计。 */
(function () {
  var NS = 'zxll-123-gh-io';
  var API = 'https://abacus.jasoncameron.dev/hit/';

  /* ===== 唯一需要改的一行：Worker 地址，末尾不要带斜杠 ===== */
  var IPLOG = '';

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

  /* 上报一次 IP 记录。IP 由 Worker 从 Cloudflare 头里读，前端传不了也伪造不了 */
  function logIp(page) {
    if (!IPLOG) return;
    try {
      fetch(IPLOG + '/hit', {
        method: 'POST',
        mode: 'cors',
        cache: 'no-store',
        keepalive: true,
        // text/plain 是 CORS 简单请求，不触发预检，成功率更高
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({ p: page, u: user() })
      })['catch'](function () {});
    } catch (e) {}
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
    logIp(k);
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
