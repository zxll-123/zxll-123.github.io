# 访客 IP 记录（Cloudflare Worker）

站点是 GitHub Pages 纯静态托管，**服务器不会把访客 IP 交给网页**（IP 只有服务器看得到）。
所以「每个 IP 一个计数器」必须有一个能存东西的小端点。这里用 Cloudflare Worker + KV：
免费额度（每天 10 万次读 / 1000 次写、1GB 存储）对这种个人站完全够用，不需要绑卡。

## 部署（约 3 分钟）

1. 打开 <https://dash.cloudflare.com> 注册或登录（免费账号即可，不用加付款方式）。
2. 左侧 **Workers & Pages** → **Create** → **Worker** → 起名 `zxll-ip` → **Deploy**。
3. 进这个 Worker → **Settings** → **KV Namespace Bindings** → **Add binding**
   - Variable name: `IPS`
   - KV namespace: 新建一个，名字随意（如 `zxll-ip-kv`）
4. 回到 **Edit code**（或 Deploy 后点 **Edit code**），把 `ip-logger.js` 全文粘进去 → **Deploy**。
5. 记下地址，形如 `https://zxll-ip.你的子域.workers.dev`。

## 填地址（两处，各一行）

| 文件 | 常量 | 值 |
| --- | --- | --- |
| `hit.js` | `IPLOG` | `https://zxll-ip.你的子域.workers.dev`（末尾不带斜杠）|
| `admin/index.html` | `IPSTAT` | 同上 |
| `admin/index.html` | `IPKEY` | 与 Worker 变量 `STATS_KEY` 一致；不设则默认 `zxll666` |

改完 `git push`，等 40~85 秒生效。此后每打开一页，`hit.js` 会往 `/hit` 打一个点，
后台「访客 IP」表里就会多一行（新 IP 自动新建，带 NEW 标记表示 24 小时内首次出现）。

## 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/hit` | body `{p: 页面名, u: 账号}`；IP 取 `CF-Connecting-IP`，前端伪造无效 |
| GET | `/stats?k=密钥` | 返回 `{unique, total, list[]}`，按次数降序 |
| POST | `/reset?k=密钥` | 清空全部 IP 记录（后台「清空 IP 记录」按钮用）|

## 数据长这样（每个 IP 一个 KV 键 `ip:<地址>`）

```json
{
  "ip": "116.25.44.201",
  "n": 8,
  "first": 1796051808131,
  "last": 1796051808274,
  "pages": { "home": 5, "dino": 3 },
  "users": { "zxll": 2 },
  "ua": "Mozilla/5.0 (iPhone; ...)",
  "country": "CN", "region": "河北", "city": "石家庄", "asn": 4837
}
```

## 注意

- KV 写入是「读-改-写」，同一 IP 两个标签页同时访问，极偶尔会少记一次，个人站可接受。
- 想改密钥：Worker → Settings → Variables and Secrets 加 `STATS_KEY`，同时改 `admin/index.html` 的 `IPKEY`。
- 不想记了就清空 KV（后台按钮或 Cloudflare 控制台删命名空间），`IPLOG` 留空则整段逻辑自动跳过。
