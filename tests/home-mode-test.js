/* 首页使用方式与账号（游客模式 / 用户登录 / 已登录）本地验证
 * 用请求拦截把 js/cloud.js 换成桩：覆盖 在线未登录选择卡 → 游客模式（持久化 / 重新选择）→
 * 登录 → 已登录账号卡（打卡摘要 / 今日打卡 / 立即同步 / 我的主页）→ 退出回游客；
 * 另开一个不拦截的页面覆盖 本地离线版（云停用）形态。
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

const readHome = (p) => p.evaluate(() => {
  const m = document.querySelector('#home-mode');
  const btns = (root, sel) => Array.from(root.querySelectorAll(sel)).map((b) => b.getAttribute('data-action') + (b.getAttribute('data-view') ? ':' + b.getAttribute('data-view') : ''));
  return {
    cls: m ? m.className : '',
    id: !!m,
    title: m ? ((m.querySelector('.hm-title b') || {}).textContent || '') : '',
    text: m ? m.textContent.replace(/\s+/g, ' ').trim() : '',
    actions: m ? btns(m, '[data-action]') : [],
    heroBtns: btns(document, '.hero-actions .btn'),
    opts: m ? m.querySelectorAll('.hm-opt').length : 0,
    toast: (document.querySelector('#toast') || {}).textContent || '',
    sheet: !!document.querySelector('.sheet #cloud-target'),
    blogSheet: !!document.querySelector('.sheet #blog-weight'),
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    stored: (function () { try { return JSON.parse(localStorage.getItem('fitfree.v1') || '{}'); } catch (e) { return {}; } })(),
    logKeys: (function () { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('fitfree.v1:logs:') === 0) out.push(k); } return out; })()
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

  /* 1) 未登录且未选择过：首页出现「游客模式 / 用户登录」两张选择卡 + hero 第三颗按钮 */
  let s = await readHome(p);
  ok(s.id && /\bis-choose\b/.test(s.cls) && s.opts === 2, '在线未登录：首页显示使用方式选择卡（游客模式 / 用户登录 两张）', s.cls);
  ok(/选择使用方式/.test(s.text) && /游客模式/.test(s.text) && /用户登录/.test(s.text), '选择卡文案写明游客模式与用户登录的权益差异', s.text.slice(0, 70));
  ok(s.actions.indexOf('home-guest') >= 0 && s.actions.indexOf('cloud-open-login') >= 0, '选择卡内两个按钮：以游客模式开始 / 登录注册', s.actions);
  ok(s.heroBtns.length === 3 && s.heroBtns[1] === 'nav:warm' && s.heroBtns[2] === 'home-train', 'hero 精简为 3 颗：开始今日训练 / 先热身 / 进入训练页（登录入口在选择卡里）', s.heroBtns);
  ok(s.overflow <= 0, '390 宽无横向溢出', s.overflow);

  /* 2) 点「以游客模式开始」→ 紧凑游客状态条 + 持久化 */
  await p.evaluate(() => document.querySelector('#home-mode [data-action="home-guest"]').click());
  await sleep(350);
  s = await readHome(p);
  ok(/\bis-guest\b/.test(s.cls) && /游客模式 · 使用中/.test(s.title), '点击后首页切换为「游客模式 · 使用中」状态条', { cls: s.cls, title: s.title });
  ok(s.stored.guestMode === true, '选择结果写入本地存档 guestMode=true', s.stored.guestMode);
  ok(s.actions.indexOf('cloud-open-login') >= 0 && s.actions.indexOf('home-mode-reset') >= 0, '游客状态条保留「登录 / 注册」与「重新选择」入口', s.actions);
  ok(/已进入游客模式/.test(s.toast), '给出进入游客模式的提示', s.toast);
  ok(s.heroBtns.length === 3 && s.heroBtns[2] === 'home-train', '未登录时 hero 保持 3 颗（登录入口在状态条里，不重复占位）', s.heroBtns);

  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  s = await readHome(p);
  ok(/\bis-guest\b/.test(s.cls), '刷新后保持游客模式状态条（不再反复出现选择卡）', s.cls);

  await p.evaluate(() => document.querySelector('#home-mode [data-action="home-mode-reset"]').click());
  await sleep(300);
  s = await readHome(p);
  ok(/\bis-choose\b/.test(s.cls) && s.opts === 2 && s.stored.guestMode === false, '「重新选择」回到两张选择卡并清除标记', { cls: s.cls, guestMode: s.stored.guestMode });

  /* 3) 选择卡点「登录 / 注册」→ 登录面板；登录成功 → 已登录账号卡 */
  await p.evaluate(() => document.querySelector('#home-mode .hm-opt.login [data-action="cloud-open-login"]').click());
  await sleep(350);
  s = await readHome(p);
  ok(s.sheet, '选择卡「登录 / 注册」打开登录面板', s.sheet);
  await p.evaluate(() => { window.FitCloud.__login({ id: 'u1', email: 'tester@example.com' }); });
  await sleep(1600);
  s = await readHome(p);
  ok(/\bis-user\b/.test(s.cls) && /已登录 · te\*\*\*@example\.com/.test(s.title), '登录后首页切换为「已登录 · 账号」卡片（邮箱脱敏）', { cls: s.cls, title: s.title });
  ok(!s.sheet, '登录完成后登录面板自动关闭', s.sheet);
  ok(/身体打卡 2 天/.test(s.text) && /连续 2 天/.test(s.text) && /58\.8kg/.test(s.text), '账号卡展示身体打卡摘要（天数 / 连续 / 最近体重）', s.text.slice(0, 120));
  ok(/已同步|正在同步|已登录/.test(s.text) && /云端同步|待同步/.test(s.text), '账号卡展示云端同步状态', s.text.slice(0, 80));
  ok(['blog-open', 'blog-trend', 'cloud-sync', 'nav:me'].every((a) => s.actions.indexOf(a) >= 0), '已登录账号卡按钮：今日打卡 / 身体变化 / 立即同步 / 我的主页', s.actions);
  ok(s.heroBtns.length === 3 && s.heroBtns[2] === 'home-train', '已登录时 hero 保持 3 颗（今日打卡在账号卡里）', s.heroBtns);
  ok(s.overflow <= 0, '已登录卡片 390 宽无横向溢出', s.overflow);

  /* 4) 首页直接打开今日打卡 / 身体变化 / 我的主页 */
  await p.evaluate(() => document.querySelector('#home-mode [data-action="blog-open"]').click());
  await sleep(500);
  s = await readHome(p);
  ok(s.blogSheet, '首页「今日打卡」直接打开打卡表单', s.blogSheet);
  await p.evaluate(() => { const c = document.querySelector('.sheet [data-action="close-sheet"]'); if (c) c.click(); });
  await sleep(300);
  await p.evaluate(() => document.querySelector('#home-mode [data-action="blog-trend"]').click());
  await sleep(700);
  const trend = await p.evaluate(() => {
    const sh = document.querySelector('.sheet');
    return { open: !!sh, txt: sh ? sh.textContent.replace(/\s+/g, ' ').slice(0, 60) : '', svg: !!document.querySelector('.sheet .blog-svg') };
  });
  ok(trend.open && /身体变化/.test(trend.txt) && trend.svg, '首页「身体变化」打开趋势弹层并渲染体重曲线', trend);
  await p.evaluate(() => { const c = document.querySelector('.sheet [data-action="close-sheet"]'); if (c) c.click(); });
  await sleep(300);
  await p.evaluate(() => document.querySelector('#home-mode [data-action="nav"][data-view="me"]').click());
  await sleep(500);
  const me = await p.evaluate(() => ({ view: !!document.querySelector('#cloud-card'), title: ((document.querySelector('#cloud-card b') || {}).textContent || '') }));
  ok(me.view && /已登录/.test(me.title), '首页「我的主页」跳到「我的」并显示云端同步 · 已登录', me);
  await p.evaluate(() => document.querySelector('[data-action="nav"][data-view="home"]').click());
  await sleep(500);

  /* 5) 退出登录：没选过游客 → 回到「选择使用方式」，本机打卡缓存清空 */
  await p.evaluate(() => { window.FitCloud.__logout(); });
  await sleep(600);
  s = await readHome(p);
  ok(/\bis-choose\b/.test(s.cls) && s.logKeys.length === 0, '退出登录后回到「选择使用方式」，本机打卡缓存清空', { cls: s.cls, logKeys: s.logKeys });

  /* 6) 选游客 → 状态条 → 真正的验证码登录流程（发送验证码 → 填码 → 登录 / 注册）→ 退出回游客 */
  await p.evaluate(() => document.querySelector('#home-mode [data-action="home-guest"]').click());
  await sleep(350);
  s = await readHome(p);
  ok(/\bis-guest\b/.test(s.cls), '再次选择游客模式 → 状态条', s.cls);
  await p.evaluate(() => document.querySelector('#home-mode [data-action="cloud-open-login"]').click());
  await sleep(350);
  s = await readHome(p);
  ok(s.sheet, '游客状态条「登录 / 注册」打开登录面板', s.sheet);
  await p.evaluate(() => { const el = document.querySelector('#cloud-target'); el.value = 'tester@example.com'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await sleep(500);
  const sent = await p.evaluate(() => (document.querySelector('#cloud-login-msg') || {}).textContent || '');
  ok(/验证码已发送至/.test(sent), '登录面板：点「获取验证码」给出已发送提示', sent);
  await p.evaluate(() => { const el = document.querySelector('#cloud-code'); el.value = '123456'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await sleep(1500);
  s = await readHome(p);
  ok(/\bis-user\b/.test(s.cls) && !s.sheet, '验证码登录成功 → 首页切到已登录账号卡，登录面板自动关闭', { cls: s.cls, sheet: s.sheet });
  await p.evaluate(() => { window.FitCloud.__logout(); });
  await sleep(500);
  s = await readHome(p);
  ok(/\bis-guest\b/.test(s.cls) && s.logKeys.length === 0, '退出登录后回到「游客模式 · 使用中」（保留之前选的游客身份）', { cls: s.cls, logKeys: s.logKeys });

  /* 7) 全程无控制台错误 */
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
  ok(/\bis-offline\b/.test(s.cls) && /游客模式 · 本地离线版/.test(s.title), '本地离线版：首页显示「游客模式 · 本地离线版」', { cls: s.cls, title: s.title });
  ok(s.actions.indexOf('cloud-open-login') >= 0 && s.actions.indexOf('home-guest') < 0 && s.opts === 0, '本地离线版：无选择卡 / 无游客按钮，仅保留登录说明入口', s.actions);
  ok(s.heroBtns.length === 3 && s.heroBtns[2] === 'home-train', '本地离线版：hero 保持 3 颗，饮食入口在底部工具条', s.heroBtns);
  await p2.evaluate(() => document.querySelector('#home-mode [data-action="cloud-open-login"]').click());
  await sleep(300);
  s = await readHome(p2);
  ok(/本地离线版/.test(s.toast) && !s.sheet, '本地离线版点登录：只提示需从线上地址打开，不打开登录面板', s.toast);
  await p2.evaluate(() => document.querySelector('.hub-link[data-view="knowledge"]').click());
  await sleep(500);
  const diet = await p2.evaluate(() => ({ tabs: document.querySelectorAll('.subtabs button').length, active: (document.querySelector('.subtabs button.active') || {}).textContent || '' }));
  ok(diet.tabs >= 4 && diet.active.length > 0, '本地离线版「知识 · 计算」快捷芯片直达知识页', diet);
  ok(s.overflow <= 0, '本地离线版 390 宽无横向溢出', s.overflow);
  ok(errs2.length === 0, '本地离线版 0 控制台错误 / 0 页面异常', errs2.slice(0, 3));
  await ctx2.close();

  console.log('\n===== 首页游客模式 / 用户登录：' + pass + ' passed, ' + fail + ' failed =====');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
