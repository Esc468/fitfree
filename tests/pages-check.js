/* GitHub Pages 镜像冒烟测试
 * 地址：https://esc468.github.io/fitfree/
 * 校验：页面与 SW 缓存（fitfree-shell-v47）就位、版本号 4.20.0 且不误报更新、
 *       镜像域名下云能力自动停用（不请求云数据、界面显示本地离线版）、
 *       以及「手机端更新推送」：把 version.json 模拟成 4.20.1 后点检查更新 →
 *       顶部浮条 + 系统通知（showNotification）都触发
 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'https://esc468.github.io/fitfree/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { ok ? (pass++, console.log('PASS ' + n + (d !== undefined ? ' | ' + JSON.stringify(d) : ''))) : (fail++, console.log('FAIL ' + n + (d !== undefined ? ' | ' + JSON.stringify(d) : ''))); };
(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  const args = ['--no-sandbox'];
  if (proxy) args.push('--proxy-server=' + proxy);
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args });
  const ctx = await b.createBrowserContext();
  await ctx.overridePermissions('https://esc468.github.io', ['notifications']);
  const p = await ctx.newPage();
  const errs = [], bad = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 110)); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(1500);
  /* 等待新 Service Worker 安装完成并预缓存满 27 项（GitHub Pages 偶发较慢，最多等 40 秒） */
  for (let i = 0; i < 40; i++) {
    const ready = await p.evaluate(async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg || !reg.active) return false;
        const c = await caches.open('fitfree-shell-v47');
        return (await c.keys()).length >= 38;
      } catch (e) { return false; }
    });
    if (ready) break;
    await sleep(1000);
  }
  await sleep(1500);

  const base = await p.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    let cached = 0;
    try { cached = (await (await caches.open('fitfree-shell-v47')).keys()).length; } catch (e) { cached = -1; }
    let swUrl = '', scope = '';
    try { swUrl = reg.active && reg.active.scriptURL; scope = reg.scope; } catch (e) {}
    return {
      title: document.title,
      hero: document.querySelectorAll('.home-menu-item').length,
      menuTitles: Array.from(document.querySelectorAll('.home-menu-item .hmi-main b')).map(b => b.textContent),
      keys, cached,
      active: !!(reg && reg.active), ctrl: !!navigator.serviceWorker.controller, swUrl, scope,
      foot: ((document.querySelector('.foot-note') || {}).textContent || '').slice(0, 40),
      bar: !!document.querySelector('#update-bar-root .update-bar'),
      cloud: window.FitCloud ? { enabled: window.FitCloud.enabled, endpoint: window.FitCloud.endpoint } : null,
      /* 首页「使用方式与账号」卡：镜像上应为本地离线版（游客模式使用中，不给游客选择按钮） */
      mode: (function () {
        const m = document.querySelector('#home-mode');
        if (!m) return null;
        return {
          cls: m.className,
          txt: m.textContent.replace(/\s+/g, ' ').slice(0, 140),
          login: !!m.querySelector('[data-action="cloud-open-login"]'),
          guest: !!m.querySelector('[data-action="home-guest"]'),
          opts: m.querySelectorAll('.hm-opt').length,
        };
      })(),
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  ck('GitHub Pages 镜像首页正常加载（标题 / 4 项主菜单 / 无横向溢出）', /FitFree/.test(base.title) && base.hero === 4 && base.overflow <= 1, { title: base.title, menu: base.hero, overflow: base.overflow });
  ck('镜像主页只保留 4 项主菜单（热身菜单 / 初级 / 中级 / 高级），无旧游客选择卡',
    base.menuTitles.join(',') === '热身菜单,初级,中级,高级' && !base.mode,
    { titles: base.menuTitles, oldMode: !!base.mode });
  ck('Service Worker 激活接管，预缓存 fitfree-shell-v47（38 项）', base.active && base.ctrl && base.keys.indexOf('fitfree-shell-v47') >= 0 && base.cached >= 38 && /esc468\.github\.io\/fitfree\/sw\.js$/.test(base.swUrl), { keys: base.keys, cached: base.cached, swUrl: base.swUrl, scope: base.scope });
  ck('镜像版本号 v4.20.0，且未误报可更新', /v4\.20\.0/.test(base.foot) && base.bar === false, { foot: base.foot, bar: base.bar });
  ck('镜像域名下云能力自动停用（enabled=false，不指向云端）', !!base.cloud && base.cloud.enabled === false, base.cloud);

  /* 我的页：云卡显示本地离线版、打卡卡只给登录说明 */
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(900);
  const me = await p.evaluate(() => {
    const c = document.querySelector('#cloud-card');
    const bl = document.querySelector('#blog-card');
    return {
      cloudTitle: c ? (c.querySelector('b') || {}).textContent : '',
      cloudTxt: c ? c.textContent.slice(0, 80) : '',
      blogTxt: bl ? bl.textContent.slice(0, 60) : '',
      blogOpen: !!document.querySelector('[data-action="blog-open"]'),
    };
  });
  ck('「我的」页云卡显示本地离线版（镜像不提供登录）', /本地离线版/.test(me.cloudTitle) && me.cloudTxt.indexOf('本地') >= 0, me.cloudTitle);
  ck('镜像上游客模式：打卡入口不出现，只给登录说明', me.blogOpen === false && me.blogTxt.length > 0, { blogOpen: me.blogOpen });

  /* 饮食页：AI 卡片在（镜像上不调用云端） */
  await p.evaluate(() => {
    const kn = document.querySelector('[data-action="nav"][data-view="knowledge"]'); if (kn) kn.click();
  });
  await sleep(600);
  await p.evaluate(() => { const kb = document.querySelector('[data-action="k-tab"][data-tab="diet"]'); if (kb) kb.click(); });
  await sleep(600);
  const diet = await p.evaluate(() => {
    const c = document.querySelector('#diet-ai-card');
    return { card: !!c, txt: c ? c.textContent.replace(/\s+/g, ' ').slice(0, 96) : '', hasAsk: !!document.querySelector('[data-action="cloud-ai-ask"]') };
  });
  ck('饮食页 AI 饮食建议卡在镜像展示，并按设计提示云端能力已停用（不给调用按钮）', diet.card && /云端能力已停用/.test(diet.txt) && diet.hasAsk === false, diet);

  /* 更新推送验证：模拟线上 version.json 变为 4.20.1，开启推送后点「检查更新」 */
  await p.evaluate(() => {
    try { localStorage.setItem('fitfree.v1:updatePush', '1'); } catch (e) {}
  });
  await p.reload({ waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(3500);
  const pushPrep = await p.evaluate(() => {
    /* 避免命中「启动 10 秒内发现新版自动应用」——本次要验证的是更新浮条 + 系统通知 */
    try { sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())); } catch (e) {}
    window.__notified = [];
    const rec = function (title, opts) { window.__notified.push({ title, body: (opts && opts.body) || '', tag: opts && opts.tag, actions: (opts && (opts.actions || []).map((a) => a.title)) || [] }); return Promise.resolve(); };
    try { ServiceWorkerRegistration.prototype.showNotification = rec; } catch (e) {}
    try { if (!ServiceWorkerRegistration.prototype.showNotification || ServiceWorkerRegistration.prototype.showNotification !== rec) Object.defineProperty(ServiceWorkerRegistration.prototype, 'showNotification', { value: rec, configurable: true, writable: true }); } catch (e) {}
    const orig = window.fetch.bind(window);
    window.fetch = function (u, o) {
      if (String(u).indexOf('version.json') >= 0) {
        return Promise.resolve(new Response(JSON.stringify({ version: '4.20.1', build: '2026-12-30', cache: 'fitfree-shell-v48', notes: ['模拟线上发布新版本：用于验证手机端更新推送'] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }
      return orig(u, o);
    };
    return { perm: typeof Notification !== 'undefined' ? Notification.permission : 'none', pushOn: false };
  });
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(900);
  const clicked = await p.evaluate(() => {
    const btn = document.querySelector('[data-action="check-update"]');
    if (btn) btn.click();
    return !!btn;
  });
  await sleep(2200);
  const upd = await p.evaluate(() => {
    const bar = document.querySelector('#update-bar-root .update-bar');
    const card = document.querySelector('.update-card');
    return {
      clicked: true,
      bar: !!bar,
      barTxt: bar ? bar.textContent.replace(/\s+/g, ' ').slice(0, 110) : '',
      cardTxt: card ? card.textContent.replace(/\s+/g, ' ').slice(0, 130) : '',
      notified: window.__notified || [],
    };
  });
  ck('模拟新版本 4.20.1：点检查更新后顶部弹出更新浮条', clicked && upd.bar && /发现新版本/.test(upd.barTxt) && /4\.20\.1/.test(upd.barTxt), { barTxt: upd.barTxt });
  ck('版本卡同步显示可一键更新', /4\.20\.1/.test(upd.cardTxt), { cardTxt: upd.cardTxt });
  ck('已开启推送且已授权：发出系统通知「自在练有新版本 v4.20.1」（带立即更新/稍后提醒按钮）',
    upd.notified.length === 1 && /自在练有新版本/.test(upd.notified[0].title) && /4\.20\.1/.test(upd.notified[0].title) && /模拟线上发布/.test(upd.notified[0].body),
    upd.notified[0] || null);

  ck('全程无控制台错误 / 无 4xx 失败请求', errs.length === 0 && bad.length === 0, { errs: errs.slice(0, 4), bad: bad.slice(0, 4) });
  console.log('\n===== 汇总: ' + pass + ' 通过 / ' + fail + ' 失败 =====');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
