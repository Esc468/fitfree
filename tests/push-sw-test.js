/* sw.js 通知点击链路单元测试（Node vm 沙箱，不依赖浏览器）：
   · 点通知 / 点「立即更新」按钮 → 唤醒已有窗口并让页面一键更新（带回执端口）
   · 点「稍后提醒」→ 只关闭通知
   · 旧版页面 4.5 秒不回执 → SW 直接带 _u 重载该窗口
   · 没有打开的窗口 → openWindow 带 _u 打开应用（保留 sharecode 等同源查询参数；跨站地址一律回退）
   · 多个窗口时优先当前可见的窗口 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { MessageChannel } = require('worker_threads');

const SRC = 'C:/Users/Administrator/WorkBuddy/2026-12-29-15-25-53/fitfree';
const SCOPE = 'https://fitfree.example/app/';
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + JSON.stringify(extra) : ''));
}

const src = fs.readFileSync(path.join(SRC, 'sw.js'), 'utf8');
const listeners = {};
const timers = [];
let clientsNow = [];
const opened = [];

const self = {
  location: { origin: 'https://fitfree.example', href: SCOPE + 'sw.js' },
  registration: { scope: SCOPE },
  addEventListener: (t, f) => { listeners[t] = f; },
  skipWaiting: () => {},
  clients: {
    matchAll: () => Promise.resolve(clientsNow),
    openWindow: (u) => { opened.push(u); return Promise.resolve(null); },
    claim: () => Promise.resolve()
  }
};
const ctx = {
  self, URL, Promise, console, MessageChannel,
  setTimeout: (fn, ms) => { const t = { fn, ms, live: true }; timers.push(t); return t; },
  clearTimeout: (t) => { if (t) t.live = false; },
  Response: global.Response, Request: global.Request, fetch: () => Promise.reject(new Error('no net')),
  caches: { open: () => Promise.resolve({ put: () => Promise.resolve() }), keys: () => Promise.resolve([]) }
};
vm.runInNewContext(src, ctx, { filename: 'sw.js' });
check('sw.js 注册了 notificationclick 监听', typeof listeners.notificationclick === 'function');

const flush = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
const fireTimers = (minMs) => { timers.filter((t) => t.live && t.ms >= minMs).forEach((t) => { t.live = false; t.fn(); }); };

function fakeClient(url, visibility) {
  const c = {
    url: url, visibilityState: visibility || 'visible', focused: 0, focusedOk: 0, navigated: [], msgs: [],
    postMessage(m, transfer) { c.msgs.push(m); c.lastPort = transfer && transfer[0]; },
    focus() { c.focused++; return Promise.resolve(); },
    navigate(u) { c.navigated.push(u); return Promise.resolve(c); }
  };
  return c;
}
function note(data) {
  const n = { data: data || {}, closed: 0, close() { n.closed++; } };
  return n;
}
function fire(action, notification) {
  const ev = { action: action || '', notification: notification, waitUntil(p) { ev.p = p; } };
  listeners.notificationclick(ev);
  return ev;
}

(async () => {
  /* 1) 「稍后提醒」：只关通知，不打扰窗口 */
  timers.length = 0; opened.length = 0;
  const c1 = fakeClient(SCOPE + 'index.html?sharecode=NQXY', 'visible');
  clientsNow = [c1];
  const e1 = fire('later', note({ url: SCOPE + 'index.html' }));
  await e1.p; await flush();
  check('点「稍后提醒」：关闭通知且不唤醒 / 不刷新窗口', e1.notification.closed === 1 && c1.msgs.length === 0 && c1.focused === 0 && c1.navigated.length === 0 && opened.length === 0, { msgs: c1.msgs.length, nav: c1.navigated });

  /* 2) 点通知本体：页面收到 APPLY_UPDATE + 端口，并回执 applied → 不再强制重载 */
  timers.length = 0; opened.length = 0;
  const c2 = fakeClient(SCOPE + 'index.html?sharecode=NQXY#me', 'hidden');
  clientsNow = [c2];
  const e2 = fire('', note({ version: '9.9.9', url: 'https://fitfree.example/app/index.html?sharecode=NQXY' }));
  await flush(); await flush();
  check('点通知 → 给已有窗口发 APPLY_UPDATE（带版本号与回执端口）并聚焦窗口', c2.msgs.length === 1 && c2.msgs[0].type === 'APPLY_UPDATE' && c2.msgs[0].version === '9.9.9' && !!c2.lastPort && c2.focused === 1, c2.msgs);
  c2.lastPort.postMessage({ applied: true });
  await flush();
  fireTimers(4000);
  await e2.p;
  check('页面已接手更新（回执 applied）→ 4.5 秒后不再强制重载', c2.navigated.length === 0, c2.navigated);

  /* 3) 训练中回执 deferred / 已是最新回执 latest → 同样不强制重载 */
  for (const ack of ['deferred', 'latest']) {
    timers.length = 0;
    const c3 = fakeClient(SCOPE + 'index.html', 'visible');
    clientsNow = [c3];
    const e3 = fire('apply', note({ version: '9.9.9' }));
    await flush(); await flush();
    c3.lastPort.postMessage({ applied: false, [ack]: true });
    await flush();
    fireTimers(4000);
    await e3.p;
    check('回执 ' + ack + ' → 不强制重载（不打断训练 / 不重复刷新）', c3.navigated.length === 0, c3.navigated);
  }

  /* 4) 旧版页面不回应端口 → 4.5 秒后 SW 带 _u 重载该窗口 */
  timers.length = 0;
  const c4 = fakeClient(SCOPE + 'index.html?sharecode=NQXY#me', 'visible');
  clientsNow = [c4];
  const e4 = fire('', note({ version: '9.9.9' }));
  await flush(); await flush();
  check('旧版页面未回执前不会立刻刷新（先给页面 4.5 秒自己更新）', c4.navigated.length === 0 && timers.some((t) => t.live && t.ms === 4500), timers.map((t) => t.ms));
  fireTimers(4000);
  await e4.p;
  const nav4 = c4.navigated[0] || '';
  check('旧版页面 4.5 秒无回执 → SW 带 _u 重载该窗口（保留 sharecode 与 hash）', c4.navigated.length === 1 && /_u=\d+/.test(nav4) && /sharecode=NQXY/.test(nav4) && /#me$/.test(nav4) && nav4.indexOf(SCOPE) === 0, nav4);

  /* 5) 多个窗口：优先当前可见的那个 */
  timers.length = 0;
  const h1 = fakeClient(SCOPE + 'index.html#home', 'hidden');
  const v1 = fakeClient(SCOPE + 'index.html#me', 'visible');
  clientsNow = [h1, v1];
  const e5 = fire('', note({ version: '9.9.9' }));
  await flush(); await flush();
  check('多个窗口 → 只通知当前可见的窗口', v1.msgs.length === 1 && h1.msgs.length === 0 && v1.focused === 1 && h1.focused === 0, { v: v1.msgs.length, h: h1.msgs.length });
  v1.lastPort.postMessage({ applied: true });
  await flush(); fireTimers(4000); await e5.p;
  check('多窗口场景不产生额外重载', v1.navigated.length === 0 && h1.navigated.length === 0);

  /* 6) 没有打开的窗口 → openWindow 带 _u 打开原页面（同源 sharecode 保留） */
  timers.length = 0; opened.length = 0;
  clientsNow = [];
  const e6 = fire('', note({ version: '9.9.9', url: 'https://fitfree.example/app/index.html?sharecode=NQXY' }));
  await e6.p;
  const open6 = opened[0] || '';
  check('没有窗口 → openWindow 带 _u 打开应用并保留 sharecode', opened.length === 1 && /_u=\d+/.test(open6) && /sharecode=NQXY/.test(open6) && open6.indexOf('https://fitfree.example/app/index.html') === 0, open6);

  /* 7) 跨站地址一律丢弃，回退到应用首页 */
  opened.length = 0; clientsNow = [];
  const e7 = fire('', note({ version: '9.9.9', url: 'https://evil.example.com/phish?x=1' }));
  await e7.p;
  const open7 = opened[0] || '';
  check('通知里的跨站地址被忽略 → 回退到应用自身地址', opened.length === 1 && open7.indexOf(SCOPE) === 0 && open7.indexOf('evil') < 0 && /_u=\d+/.test(open7), open7);

  /* 8) 其它作用域的窗口不参与（避免误唤醒别的应用） */
  timers.length = 0; opened.length = 0;
  const other = fakeClient('https://fitfree.example/other-app/index.html', 'visible');
  clientsNow = [other];
  const e8 = fire('', note({ url: SCOPE }));
  await e8.p;
  check('其它作用域的窗口不唤醒，改为打开本应用', other.msgs.length === 0 && other.focused === 0 && opened.length === 1 && opened[0].indexOf(SCOPE) === 0, { msgs: other.msgs.length, opened });

  const bad = results.filter((r) => !r.ok);
  console.log('\n合计：' + results.length + ' 项，失败 ' + bad.length + ' 项');
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('测试异常', e); process.exit(1); });
