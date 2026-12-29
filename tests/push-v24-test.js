/* v2.4.0 手机端更新推送端到端验证：
   A 推送开关 + 测试通知 + 新版通知（按钮 / data.url / 文案）+ 点通知（APPLY_UPDATE + 回执端口）一键更新
   B 通知发送失败 → 明确提示「未送达」并可重试恢复
   C 微信内置浏览器 → 引导用浏览器打开 / 添加到主屏
   D version.json 异常 → 不误报「已是最新」 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}

const STUB = () => {
  window.__notifs = [];
  window.__perm = 'default';
  window.__reject = false;
  try {
    Object.defineProperty(window, 'Notification', {
      configurable: true, writable: true,
      value: {
        get permission() { return window.__perm; },
        requestPermission: function () { window.__perm = 'granted'; return Promise.resolve('granted'); },
        set permission(v) { window.__perm = v; }
      }
    });
  } catch (e) { window.__stubErr = String(e); }
  try {
    ServiceWorkerRegistration.prototype.showNotification = function (title, opts) {
      if (window.__reject) return Promise.reject(new Error('blocked by system'));
      window.__notifs.push({ title: title, opts: opts || {} });
      return Promise.resolve();
    };
  } catch (e) { window.__stubErr2 = String(e); }
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

  /* ================= A. 推送开关 / 测试通知 / 新版通知 / 点通知更新 ================= */
  const ctxA = await browser.createBrowserContext();
  const pa = await ctxA.newPage();
  const errsA = [];
  pa.on('pageerror', (e) => errsA.push('pageerror: ' + e.message));
  pa.on('console', (m) => { if (m.type() === 'error') errsA.push('console: ' + m.text()); });
  pa.evaluateOnNewDocument(STUB);
  await pa.setBypassServiceWorker(true);
  await pa.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pa.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1800);

  const a0 = await pa.evaluate(() => {
    const row = document.querySelector('.up-push');
    return {
      text: row ? row.textContent : '', chip: (document.querySelector('.up-push .chip') || {}).textContent || '',
      testBtn: !!document.querySelector('[data-action="test-update-push"]'),
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  check('未开启推送：显示「开启推送」开关，不显示测试通知，390 宽无溢出', /新版本推送/.test(a0.text) && a0.chip === '开启推送' && !a0.testBtn && a0.overflow <= 1, a0);

  await pa.evaluate(() => document.querySelector('[data-action="toggle-update-push"]').click());
  await sleep(450);
  const a1 = await pa.evaluate(() => {
    const row = document.querySelector('.up-push');
    return {
      chip: (document.querySelector('.up-push .chip') || {}).textContent || '',
      testBtn: !!document.querySelector('[data-action="test-update-push"]'),
      testLabel: (document.querySelector('[data-action="test-update-push"]') || {}).textContent || '',
      text: row ? row.textContent : '', saved: localStorage.getItem('fitfree.v1:updatePush'),
      chipW: (document.querySelector('.up-push .chip') || {}).getBoundingClientRect ? document.querySelector('.up-push .chip').getBoundingClientRect().width : 0,
      rowW: row ? row.getBoundingClientRect().width : 0,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  check('开启推送：开关变「关闭」+ 出现「测试通知」按钮 + 文案说明可点通知更新', a1.chip === '关闭' && a1.testBtn && a1.testLabel === '测试通知' && /已开启/.test(a1.text) && /点通知立即更新/.test(a1.text) && /测试通知/.test(a1.text) && a1.saved === '1' && a1.overflow <= 1, a1);

  await pa.evaluate(() => document.querySelector('[data-action="test-update-push"]').click());
  await sleep(450);
  const a2 = await pa.evaluate(() => ({ notifs: window.__notifs || [], toast: (document.querySelector('#toast') || {}).textContent || '' }));
  const tn = a2.notifs[0] || { opts: {} };
  check('点「测试通知」→ 立即发出一条测试通知并提示查看通知栏', a2.notifs.length === 1 && /通知测试/.test(tn.title) && tn.opts.tag === 'fitfree-update-test' && /推送正常/.test(tn.opts.body || '') && /测试通知/.test(a2.toast), { n: a2.notifs.length, tag: tn.opts.tag, toast: a2.toast });

  /* 模拟线上发布 9.9.9 */
  await pa.setRequestInterception(true);
  pa.on('request', (req) => {
    if (req.url().indexOf('version.json') >= 0) {
      req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ version: '9.9.9', notes: ['推送实测：v9.9.9 已发布'] }) });
    } else req.continue();
  });
  await pa.evaluate(() => sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())));
  await pa.evaluate(() => document.querySelector('[data-action="check-update"]').click());
  await sleep(1600);
  const a3 = await pa.evaluate(() => ({ notifs: window.__notifs || [], bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '' }));
  const un = a3.notifs[1] || { opts: {}, title: '' };
  const acts = (un.opts.actions || []).map((x) => x.action + ':' + x.title);
  const durl = (un.opts.data || {}).url || '';
  check('发现新版本 → 推送系统通知：标题 + 说明 + 两个操作按钮（立即更新 / 稍后提醒）',
    a3.notifs.length === 2 && /自在练有新版本 v9\.9\.9/.test(un.title) && /推送实测/.test(un.opts.body || '') && /一键更新/.test(un.opts.body || '') &&
    un.opts.tag === 'fitfree-update' && un.opts.renotify === true && acts.join('|') === 'apply:立即更新|later:稍后提醒',
    { title: un.title, acts, tag: un.opts.tag });
  check('通知携带同源打开地址（保留路径与查询参数，供点通知后打开应用）', durl.indexOf(location0()) === 0 && /index\.html/.test(durl) && un.opts.lang === 'zh-CN' && /^https?:\/\/.+\/icons\/icon-192\.png$/.test(un.opts.icon || ''), durl);
  check('同时应用内浮条提示新版本', /发现新版本 v9\.9\.9/.test(a3.bar), a3.bar.slice(0, 40));

  /* 点通知 → SW 发 APPLY_UPDATE（带端口）→ 页面检查后回执 applied 并自动更新 */
  let navA = 0;
  pa.on('framenavigated', (f) => { if (f === pa.mainFrame()) navA++; });
  const ack = await pa.evaluate(() => new Promise((resolve) => {
    const ch = new MessageChannel();
    let done = false;
    ch.port1.onmessage = (e) => { done = true; resolve({ ack: e.data }); };
    try {
      navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { type: 'APPLY_UPDATE', version: '9.9.9', from: 'notification' }, ports: [ch.port2] }));
    } catch (err) { resolve({ err: String(err) }); return; }
    setTimeout(() => { if (!done) resolve({ timeout: true }); }, 2500);
  }));
  await sleep(2200);
  const a4 = await pa.evaluate(() => ({ search: location.search, hash: location.hash, alive: !!document.querySelector('.update-card') }));
  check('点通知 → 页面回执「正在更新」并自动重载为新外壳（_u 已清理，仍停在 #me）', ack && ack.ack && ack.ack.applied === true && navA >= 1 && a4.search === '' && a4.hash === '#me' && a4.alive, { ack, navA, a4 });
  check('A 流程无控制台错误', errsA.length === 0, errsA.slice(0, 3));
  await ctxA.close();

  /* ================= B. 通知发送失败 → 明确提示并可重试 ================= */
  const ctxB = await browser.createBrowserContext();
  const pb = await ctxB.newPage();
  pb.evaluateOnNewDocument(STUB);
  await pb.setBypassServiceWorker(true);
  await pb.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pb.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1600);
  await pb.evaluate(() => { window.__reject = true; });
  await pb.evaluate(() => document.querySelector('[data-action="toggle-update-push"]').click());
  await sleep(400);
  await pb.setRequestInterception(true);
  pb.on('request', (req) => {
    if (req.url().indexOf('version.json') >= 0) {
      req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ version: '9.9.9', notes: ['推送实测：v9.9.9 已发布'] }) });
    } else req.continue();
  });
  await pb.evaluate(() => sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())));
  await pb.evaluate(() => document.querySelector('[data-action="check-update"]').click());
  await sleep(1600);
  const b1 = await pb.evaluate(() => ({ text: (document.querySelector('.up-push') || {}).textContent || '', notifs: (window.__notifs || []).length, bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '' }));
  check('系统拦截通知 → 版本卡明确标注「已开启（未送达）」并说明原因，应用内浮条仍提示新版', /已开启（未送达）/.test(b1.text) && /没有发出去/.test(b1.text) && b1.notifs === 0 && /发现新版本 v9\.9\.9/.test(b1.bar), { text: b1.text.slice(0, 60), bar: b1.bar.slice(0, 20) });

  await pb.evaluate(() => document.querySelector('[data-action="test-update-push"]').click());
  await sleep(450);
  const b2 = await pb.evaluate(() => ({ toast: (document.querySelector('#toast') || {}).textContent || '', text: (document.querySelector('.up-push') || {}).textContent || '' }));
  check('发送失败时点「测试通知」：提示失败原因，状态保持未送达', /发送失败/.test(b2.toast) && /已开启（未送达）/.test(b2.text), b2.toast);

  await pb.evaluate(() => { window.__reject = false; });
  await pb.evaluate(() => document.querySelector('[data-action="test-update-push"]').click());
  await sleep(600);
  const b3 = await pb.evaluate(() => ({ toast: (document.querySelector('#toast') || {}).textContent || '', text: (document.querySelector('.up-push') || {}).textContent || '', notifs: (window.__notifs || []).length }));
  check('恢复后点「测试通知」：成功送达并回到正常「已开启」说明', b3.notifs === 1 && /已发送测试通知/.test(b3.toast) && /已开启：发现新版本/.test(b3.text) && !/未送达/.test(b3.text), { toast: b3.toast, n: b3.notifs });
  await ctxB.close();

  /* ================= C. 微信内置浏览器 ================= */
  const ctxC = await browser.createBrowserContext();
  const pc = await ctxC.newPage();
  pc.evaluateOnNewDocument(STUB);
  await pc.setBypassServiceWorker(true);
  await pc.setUserAgent('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36 MicroMessenger/8.0.40.2420');
  await pc.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pc.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1600);
  const c1 = await pc.evaluate(() => ({
    text: (document.querySelector('.up-push') || {}).textContent || '',
    chip: !!document.querySelector('.up-push .chip'),
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check('微信内置浏览器：不显示无效的推送开关，直接引导「在浏览器打开 / 添加到主屏幕」', /微信内置浏览器收不到系统通知/.test(c1.text) && /在浏览器打开/.test(c1.text) && !c1.chip && c1.overflow <= 1, { text: c1.text.slice(0, 50), chip: c1.chip });
  await ctxC.close();

  /* ================= D. version.json 内容异常（没有 version 字段） ================= */
  const ctxD = await browser.createBrowserContext();
  const pd = await ctxD.newPage();
  pd.evaluateOnNewDocument(STUB);
  await pd.setBypassServiceWorker(true);
  await pd.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pd.setRequestInterception(true);
  pd.on('request', (req) => {
    if (req.url().indexOf('version.json') >= 0) {
      req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ ok: 1 }) });
    } else req.continue();
  });
  await pd.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1600);
  await pd.evaluate(() => document.querySelector('.update-card [data-action="check-update"]').click());
  await sleep(900);
  const d1 = await pd.evaluate(() => ({ toast: (document.querySelector('#toast') || {}).textContent || '', card: (document.querySelector('.update-card .ic-main p') || {}).textContent || '' }));
  check('version.json 异常：提示检查失败，不误报「已是最新版本」', /检查更新失败/.test(d1.toast) && /检查更新失败/.test(d1.card) && !/已是最新/.test(d1.card + d1.toast), d1);
  await ctxD.close();

  await browser.close();
  const bad = results.filter((r) => !r.ok);
  console.log('\n合计：' + results.length + ' 项，失败 ' + bad.length + ' 项');
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('测试异常', e); process.exit(1); });

function location0() { return 'http://127.0.0.1:8089/'; }
