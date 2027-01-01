/* 主页精简后的账号 / 游客模式验证（v4.19.0）
 * 主页只保留 4 项主菜单（热身菜单 / 初级 / 中级 / 高级），账号与打卡入口统一在「我的」页；
 * 用请求拦截把 js/cloud.js 换成桩，覆盖 在线未登录 → 登录 → 已登录账号卡（打卡摘要）→ 退出；
 * 另开不拦截页面覆盖本地离线版。
 * 运行：python -m http.server 8089 起在仓库根目录，然后 node tests/home-mode-test.js
 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const STUB = `(function () {
  var cb = null, session = null;
  window.FitCloud = {
    enabled: true, isWeb: true, endpoint: 'https://stub.local',
    ready: function () { return Promise.resolve(true); },
    getSession: function () { return Promise.resolve({ ok: true, session: session }); },
    onAuthChange: function (fn) { cb = fn; },
    sendCode: function () { return Promise.resolve({ ok: true, data: { verificationId: 'v1', isExistingUser: false } }); },
    verifyCode: function () { session = { id: 'u1', email: 'tester@example.com' }; return Promise.resolve({ ok: true, session: session }); },
    signOut: function () { session = null; return Promise.resolve({ ok: true }); },
    pullProfile: function () { return Promise.resolve({ weight: 58, sex: 'f', age: 28, height: 165, weekly_goal: 3 }); },
    pullRecords: function () { return Promise.resolve([]); },
    pushProfile: function () { return Promise.resolve({ ok: true }); },
    pushRecords: function () { return Promise.resolve(1); },
    pullLogs: function () {
      const key = (off) => { const d = new Date(); d.setDate(d.getDate() - off); const p = (n) => (n < 10 ? '0' + n : '' + n); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
      return Promise.resolve([
        { log_date: key(1), weight: 59.2, energy: 4 },
        { log_date: key(0), weight: 58.8, energy: 5, note: 'stub' }
      ]);
    },
    pushLog: function () { return Promise.resolve({ ok: true }); },
    deleteLog: function () { return Promise.resolve({ ok: true }); },
    clearRecords: function () { return Promise.resolve({ ok: true }); },
    listModels: function () { return Promise.resolve([]); },
    askAI: function () { return Promise.resolve({ ok: true, text: 'stub' }); },
    explainError: function (e) { return { kind: 'unknown', message: String((e && e.message) || e) }; },
    __login: function (s) { session = s; if (cb) cb('SIGNED_IN', s); },
    __logout: function () { session = null; if (cb) cb('SIGNED_OUT', null); }
  };
})();`;

const readHome = (p) => p.evaluate(() => ({
  titles: Array.from(document.querySelectorAll('.home-menu-item')).map(b => (b.querySelector('.hmi-main b') || {}).textContent),
  oldBlocks: document.querySelectorAll('.home-mode, .hub-hero, .hub-dock, .hub-grid, .home-diet').length,
  toast: (document.querySelector('#toast') || {}).textContent || '',
  sheet: !!document.querySelector('.sheet #cloud-target'),
  blogSheet: !!document.querySelector('.sheet #blog-weight'),
  overflow: document.documentElement.scrollWidth - window.innerWidth,
  logKeys: (function () { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('fitfree.v1:logs:') === 0) out.push(k); } return out; })()
}));
const readMe = (p) => p.evaluate(() => {
  const c = document.querySelector('#cloud-card'), blog = document.querySelector('#blog-card');
  return {
    cloudText: c ? c.textContent.replace(/\s+/g, ' ').trim() : '',
    blogText: blog ? blog.textContent.replace(/\s+/g, ' ').trim() : '',
    loginBtn: !!document.querySelector('#cloud-card [data-action="cloud-open-login"]'),
    blogOpen: !!document.querySelector('#blog-card [data-action="blog-open"]'),
    blogTrend: !!document.querySelector('#blog-card [data-action="blog-trend"]'),
    sheet: !!document.querySelector('.sheet #cloud-target')
  };
});

(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });

  /* ============ 一、在线版（云能力启用 + 桩） ============ */
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await p.setBypassServiceWorker(true);
  await p.setRequestInterception(true);
  p.on('request', (req) => {
    if (/\/js\/cloud\.js(\?.*)?$/.test(req.url())) {
      return req.respond({ status: 200, contentType: 'application/javascript; charset=utf-8', body: STUB });
    }
    req.continue();
  });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(BASE + '#home', { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(900);

  let s = await readHome(p);
  ok(s.titles.join(',') === '热身菜单,初级,中级,高级' && s.oldBlocks === 0 && s.overflow <= 0,
    '在线未登录：主页仍只有 4 项主菜单，无账号卡 / hero / 工具条', s.titles);

  /* 登录入口在「我的」页 */
  await p.evaluate(() => document.querySelector('.tabbar [data-view="me"]').click());
  await sleep(450);
  let me = await readMe(p);
  ok(me.loginBtn && /登录/.test(me.cloudText), '「我的」页提供登录 / 注册入口', { loginBtn: me.loginBtn, txt: me.cloudText.slice(0, 60) });
  await p.evaluate(() => document.querySelector('#cloud-card [data-action="cloud-open-login"]').click());
  await sleep(350);
  me = await readMe(p);
  ok(me.sheet, '「我的」页点登录打开登录面板', me.sheet);

  /* 验证码登录 */
  await p.evaluate(() => { const el = document.querySelector('#cloud-target'); el.value = 'tester@example.com'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await sleep(450);
  const sent = await p.evaluate(() => (document.querySelector('#cloud-login-msg') || {}).textContent || '');
  ok(/验证码已发送至/.test(sent), '登录面板：点「获取验证码」给出已发送提示', sent);
  await p.evaluate(() => { const el = document.querySelector('#cloud-code'); el.value = '123456'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await sleep(1500);
  me = await readMe(p);
  ok(/已登录账号：te\*\*\*@example\.com/.test(me.cloudText) && !me.sheet, '验证码登录成功：「我的」显示脱敏邮箱且登录面板关闭', me.cloudText.slice(0, 70));
  ok(/累计打卡 2 天/.test(me.blogText) && /连续 2 天/.test(me.blogText) && /58\.8kg/.test(me.blogText),
    '「我的」账号卡展示身体打卡摘要（天数 / 连续 / 最近体重）', me.blogText.slice(0, 90));
  ok(/已同步|正在同步|已登录/.test(me.cloudText) && /云端同步|待同步/.test(me.cloudText), '「我的」展示云端同步状态', me.cloudText.slice(0, 80));
  ok(me.blogOpen && me.blogTrend, '「我的」仍有今日打卡 / 身体变化入口', { open: me.blogOpen, trend: me.blogTrend });

  await p.evaluate(() => document.querySelector('#blog-card [data-action="blog-open"]').click());
  await sleep(450);
  s = await readHome(p);
  ok(s.blogSheet, '「今日打卡」直接打开打卡表单', s.blogSheet);
  await p.evaluate(() => { const c = document.querySelector('.sheet [data-action="close-sheet"]'); if (c) c.click(); });
  await sleep(250);
  await p.evaluate(() => document.querySelector('#blog-card [data-action="blog-trend"]').click());
  await sleep(600);
  const trend = await p.evaluate(() => ({ open: !!document.querySelector('.sheet'), txt: (document.querySelector('.sheet') || {}).textContent.replace(/\s+/g, ' ').slice(0, 60), svg: !!document.querySelector('.sheet .blog-svg') }));
  ok(trend.open && /身体变化/.test(trend.txt) && trend.svg, '「身体变化」打开趋势弹层并渲染体重曲线', trend);
  await p.evaluate(() => { const c = document.querySelector('.sheet [data-action="close-sheet"]'); if (c) c.click(); });
  await sleep(250);

  /* 回首页仍是 4 项，退出登录再检查 */
  await p.evaluate(() => document.querySelector('.tabbar [data-view="home"]').click());
  await sleep(350);
  s = await readHome(p);
  ok(s.titles.join(',') === '热身菜单,初级,中级,高级', '已登录回首页仍只有 4 项主菜单', s.titles);
  await p.evaluate(() => { window.FitCloud.__logout(); });
  await sleep(600);
  await p.evaluate(() => document.querySelector('.tabbar [data-view="me"]').click());
  await sleep(400);
  me = await readMe(p);
  const afterOut = await readHome(p);
  ok(me.loginBtn && afterOut.logKeys.length === 0, '退出登录后「我的」回到登录入口，本机打卡缓存清空', { loginBtn: me.loginBtn, keys: afterOut.logKeys.length });
  ok(errs.length === 0, '在线流程 0 控制台错误 / 0 页面异常', errs.slice(0, 3));
  await ctx.close();

  /* ============ 二、本地离线版（不拦截：本地 8089 云能力自动停用） ============ */
  const ctx2 = await b.createBrowserContext();
  const p2 = await ctx2.newPage();
  const errs2 = [];
  p2.on('pageerror', (e) => errs2.push('pageerror: ' + e.message));
  p2.on('console', (m) => { if (m.type() === 'error') errs2.push('console: ' + m.text().slice(0, 160)); });
  await p2.setBypassServiceWorker(true);
  await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p2.goto(BASE + '#home', { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(900);
  s = await readHome(p2);
  ok(s.titles.join(',') === '热身菜单,初级,中级,高级' && s.oldBlocks === 0, '本地离线版：主页仍只有 4 项主菜单', s.titles);
  await p2.evaluate(() => document.querySelector('.tabbar [data-view="me"]').click());
  await sleep(400);
  me = await readMe(p2);
  if (me.loginBtn) {
    await p2.evaluate(() => document.querySelector('#cloud-card [data-action="cloud-open-login"]').click());
    await sleep(300);
    s = await readHome(p2);
    ok(/本地/.test(s.toast) && !me.sheet, '本地离线版点登录：提示需从线上地址打开，不打开登录面板', s.toast);
  } else {
    ok(true, '本地离线版：「我的」不显示在线登录入口', {});
  }
  ok(s.overflow <= 0 && errs2.length === 0, '本地离线版 390 宽无横向溢出 / 0 控制台错误', { overflow: s.overflow, errs: errs2.slice(0, 2) });
  await ctx2.close();

  console.log('\n===== 主页精简后账号 / 游客模式：' + pass + ' passed, ' + fail + ' failed =====');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e && e.stack || e); process.exit(1); });
