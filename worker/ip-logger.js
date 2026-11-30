/**
 * zxll 站点 · 访客 IP 记录（Cloudflare Worker + KV，免费额度足够）
 *
 * 绑定：KV 命名空间变量名必须是  IPS
 * 变量：STATS_KEY（后台读取用的密钥，不设则默认 zxll666）
 *
 * 接口：
 *   POST /hit    记录一次访问（IP 由 Cloudflare 提供，不信任前端传的 IP）
 *   GET  /stats?k=<STATS_KEY>   返回全部 IP 汇总
 */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400'
};

function json(o, status) {
  return new Response(JSON.stringify(o), {
    status: status || 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

function clean(s, max) {
  return String(s == null ? '' : s).replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, max || 16);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });

    const SECRET = env.STATS_KEY || 'zxll666';

    /* ---------- 记一次访问 ---------- */
    if (url.pathname === '/hit') {
      // 真实访客 IP 只从 Cloudflare 头里取，前端伪造无效
      const ip = request.headers.get('CF-Connecting-IP') || '';
      if (!ip) return json({ ok: false, e: 'no-ip' }, 400);

      let body = {};
      if (request.method === 'POST') {
        try {
          const raw = await request.text();
          body = raw ? JSON.parse(raw) : {};
        } catch (e) { body = {}; }
      }
      const page = clean(body.p || url.searchParams.get('p') || 'home', 20) || 'home';
      const user = clean(body.u || '', 16);
      const ua = (request.headers.get('User-Agent') || '').slice(0, 180);
      const cf = request.cf || {};

      const key = 'ip:' + ip;
      let rec = null;
      try {
        const old = await env.IPS.get(key);
        if (old) rec = JSON.parse(old);
      } catch (e) { rec = null; }
      if (!rec) rec = { ip: ip, n: 0, first: 0, last: 0, pages: {}, users: {}, ua: '', country: '', region: '', city: '', asn: 0 };

      rec.n = (rec.n | 0) + 1;
      rec.last = Date.now();
      if (!rec.first) rec.first = rec.last;
      rec.pages[page] = (rec.pages[page] | 0) + 1;
      if (user) rec.users[user] = (rec.users[user] | 0) + 1;
      rec.ua = ua || rec.ua;
      rec.country = cf.country || rec.country || '';
      rec.region = cf.region || rec.region || '';
      rec.city = cf.city || rec.city || '';
      rec.asn = cf.asn || rec.asn || 0;

      await env.IPS.put(key, JSON.stringify(rec));
      return json({ ok: true });
    }

    /* ---------- 后台读全部 ---------- */
    if (url.pathname === '/stats') {
      if (url.searchParams.get('k') !== SECRET) return json({ ok: false, e: 'forbidden' }, 403);

      let cursor = null;
      let names = [];
      for (let guard = 0; guard < 5; guard++) {
        const r = await env.IPS.list({ prefix: 'ip:', cursor: cursor || undefined, limit: 1000 });
        names = names.concat(r.keys.map(function (k) { return k.name; }));
        if (r.list_complete) break;
        cursor = r.cursor;
      }

      const list = [];
      for (let i = 0; i < names.length; i += 50) {
        const chunk = await Promise.all(names.slice(i, i + 50).map(async function (k) {
          try {
            const raw = await env.IPS.get(k);
            return raw ? JSON.parse(raw) : null;
          } catch (e) { return null; }
        }));
        chunk.forEach(function (x) { if (x && x.ip) list.push(x); });
      }
      list.sort(function (a, b) { return (b.n - a.n) || (b.last - a.last); });
      let total = 0;
      list.forEach(function (x) { total += x.n | 0; });

      return json({ ok: true, unique: list.length, total: total, list: list, at: Date.now() });
    }

    /* ---------- 清空全部（后台按钮用） ---------- */
    if (url.pathname === '/reset') {
      if (url.searchParams.get('k') !== SECRET) return json({ ok: false, e: 'forbidden' }, 403);
      let cursor = null, deleted = 0;
      for (let guard = 0; guard < 10; guard++) {
        const r = await env.IPS.list({ prefix: 'ip:', cursor: cursor || undefined, limit: 1000 });
        const names = r.keys.map(function (k) { return k.name; });
        if (names.length) { await env.IPS.delete(names); deleted += names.length; }
        if (r.list_complete) break;
        cursor = r.cursor;
      }
      return json({ ok: true, deleted: deleted });
    }

    return json({ ok: true, tip: 'zxll ip logger' });
  }
};
