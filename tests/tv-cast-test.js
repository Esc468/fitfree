/* v3.2.0 电视投影 + 网络优化端到端验证：
   A 二维码引擎：标准 QR Matrix 2 / 21×21 finder / 数据容量 / SVG 输出 / 浏览器实扫解码
   B 我的页：电视投影卡 + 网络与离线卡 + 省流开关持久化
   C 电视大屏模式：data-tv、侧栏隐藏、16:9 课程列表与示范预览、全屏按钮
   D 遥控器：方向键切课程 / 换分类、确认键开始跟练、Escape 退出
   E 扫码送屏弹层：二维码、6 位投屏码、换码、复制链接
   F 跨窗口同步：同浏览器双窗口用投屏码配对，控制端启动课程自动同步到大屏
   G 网络优化：CDN 脚本不重复、SW 缓存含 qr/cast、cache-first 与导航超时
   运行前提：仓库根目录起静态服务，FIT_BASE 指向 index.html */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const SHOTS = path.join(__dirname, 'shots');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(400);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);

  /* A 二维码引擎 */
  const qr = await page.evaluate(() => {
    const q = window.FitQR.makeMatrix('HELLO WORLD');
    const url = window.FitCast.tvUrl();
    const big = window.FitQR.makeMatrix(url);
    const svg = window.FitQR.svg(url);
    const corner = (m, r0, c0) => {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const on = (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        if (!!m[r0 + r][c0 + c] !== on) return false;
      }
      return true;
    };
    return {
      ver: q.version, size: q.size,
      finders: corner(q.modules, 0, 0) && corner(q.modules, 0, 14) && corner(q.modules, 14, 0),
      dark: q.modules.flat().filter(Boolean).length,
      urlVer: big && big.version, urlSize: big && big.size,
      svgOk: svg.indexOf('<svg') === 0 && svg.indexOf('cast-qr') > -1 && svg.indexOf('<path') > -1,
      tooLong: window.FitQR.makeMatrix('X'.repeat(500)) === null,
      url: url
    };
  });
  check('A FitQR 已加载，HELLO WORLD 为 version 1 / 21×21', qr.ver === 1 && qr.size === 21, [qr.ver, qr.size]);
  check('A 三个定位图形（finder）位置与形态符合标准', qr.finders, qr.finders);
  check('A 矩阵黑白分布合理（约 50%）', qr.dark > 170 && qr.dark < 265, qr.dark + '/441');
  check('A 送屏链接可编码为二维码', qr.urlVer >= 1 && qr.urlSize >= 21 && /#tv/.test(qr.url), [qr.urlVer, qr.urlSize, qr.url]);
  check('A 生成 SVG 二维码且带路径', qr.svgOk, qr.svgOk);
  check('A 超长内容安全拒绝', qr.tooLong, qr.tooLong);

  /* 浏览器原生 BarcodeDetector 实扫（支持则验证，不支持则跳过） */
  const scan = await page.evaluate(async () => {
    if (!('BarcodeDetector' in window)) return { supported: false };
    try {
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      const svg = window.FitQR.svg(window.FitCast.tvUrl(), { fg: '#000000', bg: '#ffffff', quiet: 4 });
      const m = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
      const total = Number(m[1]);
      const img = new Image();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const u = URL.createObjectURL(blob);
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = u; });
      const scale = 8;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = total * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const found = await det.detect(canvas);
      URL.revokeObjectURL(u);
      return { supported: true, texts: found.map((f) => f.rawValue) };
    } catch (err) { return { supported: true, err: String(err) }; }
  });
  if (scan.supported) {
    check('A 浏览器扫码器成功解出送屏链接', Array.isArray(scan.texts) && scan.texts.indexOf(qr.url) > -1, scan.texts || scan.err);
  } else {
    check('A 当前浏览器无 BarcodeDetector（跳过实扫）', true, 'skip');
  }

  /* B「我的」页投屏卡与网络卡 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="me"]'); if (b) b.click(); });
  await page.waitForSelector('#view .cast-card', { timeout: 10000 });
  await sleep(300);
  const cards = await page.evaluate(() => {
    const c = document.querySelector('#view .cast-card');
    const n = document.querySelector('#view .net-card');
    return {
      castTitle: (c.querySelector('.ic-main > b') || {}).textContent || '',
      hasTvEnter: !!c.querySelector('[data-action="tv-enter"]'),
      hasCastOpen: !!c.querySelector('[data-action="cast-open"]'),
      code: (c.querySelector('.cast-code-inline') || {}).textContent || '',
      netTitle: (n && n.querySelector('.ic-main > b') || {}).textContent || '',
      netState: (n && n.querySelector('.net-state-val') || {}).textContent || '',
      hasLite: !!n && !!n.querySelector('[data-action="net-lite-toggle"]')
    };
  });
  check('B 我的页出现电视投影卡', /电视投影/.test(cards.castTitle), cards.castTitle);
  check('B 电视投影卡含「进入电视大屏」「扫码送屏」与 6 位投屏码', cards.hasTvEnter && cards.hasCastOpen && /^\d{3} \d{3}$/.test(cards.code), cards.code);
  check('B 我的页出现网络与离线卡', /网络与离线/.test(cards.netTitle), cards.netTitle);
  check('B 网络卡显示网络状态与省流开关', !!cards.netState && cards.hasLite, cards.netState);

  /* 省流模式开关 + 持久化 */
  await page.evaluate(() => document.querySelector('[data-action="net-lite-toggle"]').click());
  await sleep(250);
  const lite = await page.evaluate(() => ({
    stored: localStorage.getItem('fitfree.v1:lite'),
    btn: (document.querySelector('[data-action="net-lite-toggle"]') || {}).textContent || ''
  }));
  check('B 省流模式可开启并写入本地存档', lite.stored === '1' && /已开启/.test(lite.btn), lite);
  await page.evaluate(() => document.querySelector('[data-action="net-lite-toggle"]').click());
  await sleep(200);

  /* C 电视大屏模式 */
  await page.evaluate(() => document.querySelector('#view .cast-card [data-action="tv-enter"]').click());
  await sleep(500);
  const tv = await page.evaluate(() => {
    const scr = document.getElementById('tv-screen');
    const sb = document.getElementById('sidebar');
    return {
      attr: document.documentElement.getAttribute('data-tv'),
      view: !!scr,
      sidebarHidden: sb ? getComputedStyle(sb).display === 'none' : true,
      plans: document.querySelectorAll('#tv-list .tv-plan').length,
      active: document.querySelectorAll('#tv-list .tv-plan.active').length,
      demo: !!document.querySelector('#tv-demo .demo-card'),
      start: !!document.querySelector('[data-action="tv-start"]'),
      clock: (document.getElementById('tv-clock') || {}).textContent || '',
      foot: (document.querySelector('.tv-foot') || {}).textContent || ''
    };
  });
  check('C 进入电视大屏 → html[data-tv="1"] 且渲染 TV 屏幕', tv.attr === '1' && tv.view, tv.attr);
  check('C 电视大屏隐藏侧边栏，铺满屏幕', tv.sidebarHidden, tv.sidebarHidden);
  check('C 大屏课程列表与示范预览齐全', tv.plans === 15 && tv.active === 1 && tv.demo && tv.start, [tv.plans, tv.active, tv.demo, tv.start]);
  check('C 大屏显示时钟与遥控器提示', /^\d{2}:\d{2}$/.test(tv.clock) && /遥控器/.test(tv.foot), tv.clock);
  await page.screenshot({ path: path.join(SHOTS, 'tv-home.png') });

  /* D 遥控器方向键 */
  await page.keyboard.press('ArrowRight');
  await sleep(250);
  const focus2 = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('#tv-list .tv-plan'));
    return cards.findIndex((c) => c.classList.contains('active'));
  });
  check('D 遥控器右方向键切换选中课程', focus2 === 1, focus2);
  await page.keyboard.press('ArrowDown');
  await sleep(250);
  const eq = await page.evaluate(() => (document.querySelector('.tv-eq.active') || {}).textContent || '');
  check('D 遥控器下方向键切换器械分类', eq === '无器材', eq);
  await page.keyboard.press('ArrowUp');
  await sleep(200);
  await page.keyboard.press('Enter');
  await sleep(500);
  const playing = await page.evaluate(() => ({
    player: !!document.getElementById('player'),
    tvPlayer: !!document.querySelector('.player.tv-player'),
    title: (document.querySelector('.pt-title b') || {}).textContent || ''
  }));
  check('D 确认键开始跟练且播放器进入大屏样式', playing.player && playing.tvPlayer && !!playing.title, playing);
  await page.screenshot({ path: path.join(SHOTS, 'tv-player.png') });
  await page.keyboard.press('Escape');
  await sleep(350);
  const backTv = await page.evaluate(() => ({
    player: !!document.getElementById('player'),
    attr: document.documentElement.getAttribute('data-tv'),
    tv: !!document.getElementById('tv-screen')
  }));
  check('D 返回键先退出播放器并保留大屏模式', !backTv.player && backTv.attr === '1' && backTv.tv, backTv);
  await page.keyboard.press('Escape');
  await sleep(350);
  const exited = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-tv'),
    tv: !!document.getElementById('tv-screen'),
    stored: localStorage.getItem('fitfree.v1:tv')
  }));
  check('D 再按返回键退出电视大屏', exited.attr === null && !exited.tv && exited.stored === '0', exited);

  /* E 扫码送屏弹层 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="me"]'); if (b) b.click(); });
  await sleep(250);
  await page.evaluate(() => document.querySelector('#view .cast-card [data-action="cast-open"]').click());
  await sleep(300);
  const modal = await page.evaluate(() => {
    const m = document.querySelector('.cast-modal');
    return {
      ok: !!m,
      qr: !!m && !!m.querySelector('svg.cast-qr'),
      code: (m && m.querySelector('.cast-code-big') || {}).textContent || '',
      link: (m && m.querySelector('.cast-link') || {}).textContent || '',
      refresh: !!m && !!m.querySelector('[data-action="cast-refresh"]')
    };
  });
  check('E 投屏弹层含二维码 / 投屏码 / 送屏链接', modal.ok && modal.qr && /^\d{3} \d{3}$/.test(modal.code) && /#tv/.test(modal.link) && modal.refresh, modal);
  await page.screenshot({ path: path.join(SHOTS, 'cast-modal.png') });
  await page.evaluate(() => document.querySelector('[data-action="cast-refresh"]').click());
  await sleep(250);
  const code2 = await page.evaluate(() => (document.querySelector('.cast-code-big') || {}).textContent || '');
  check('E 可刷新投屏码', /^\d{3} \d{3}$/.test(code2) && code2 !== modal.code, [modal.code, code2]);
  await page.evaluate(() => document.querySelector('[data-action="cast-close"]').click());
  await sleep(200);

  /* F 跨窗口同步（同浏览器双标签 + 同投屏码） */
  const tvPage = await browser.newPage();
  await tvPage.setBypassServiceWorker(true);
  const tvErrs = [];
  tvPage.on('pageerror', (e) => tvErrs.push(e.message));
  await tvPage.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
  await tvPage.goto(ROOT.replace(/#.*$/, '') + '#tv', { waitUntil: 'networkidle2' });
  await sleep(900);
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="plans"]'); if (b) b.click(); });
  await sleep(300);
  await page.evaluate(() => { const b = document.querySelector('[data-action="open-plan"][data-id="hiit"]'); if (b) b.click(); });
  await sleep(300);
  await page.evaluate(() => { const b = document.querySelector('[data-action="start-plan"][data-id="hiit"]'); if (b) b.click(); });
  await sleep(1200);
  const synced = await tvPage.evaluate(() => ({
    player: !!document.getElementById('player'),
    title: (document.querySelector('.pt-title b') || {}).textContent || '',
    tv: document.documentElement.getAttribute('data-tv')
  }));
  check('F 控制端开始课程后，大屏窗口自动同步进入同一训练', synced.player && /燃脂|HIIT|全身/.test(synced.title) && synced.tv === '1', synced);
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(600);
  const syncedExit = await tvPage.evaluate(() => !document.getElementById('player'));
  check('F 控制端结束训练后，大屏窗口同步退出', syncedExit, syncedExit);
  check('F 大屏窗口控制台 0 报错', tvErrs.length === 0, tvErrs);

  /* G 网络优化检查 */
  const net = await page.evaluate(async () => {
    const html = await fetch('index.html').then((r) => r.text());
    const sw = await fetch('sw.js').then((r) => r.text());
    const analytics = (html.match(/workbuddy-analytics@latest/g) || []).length;
    return {
      analytics,
      qrScript: html.indexOf('js/qr.js') > -1,
      castScript: html.indexOf('js/cast.js') > -1,
      swCacheFirst: /静态资源：cache-first/.test(sw),
      swTimeout: /withTimeout\(fetch\(request\), 3500\)/.test(sw),
      swBatch: /const step = 6/.test(sw),
      swAssets: /'\.\/js\/qr\.js'/.test(sw) && /'\.\/js\/cast\.js'/.test(sw)
    };
  });
  check('G 统计脚本去重（仅加载一次）', net.analytics === 1, net.analytics);
  check('G 引入二维码与投屏模块', net.qrScript && net.castScript, [net.qrScript, net.castScript]);
  check('G SW 启用 cache-first / 分批预缓存 / 导航 3.5 秒超时并缓存新模块',
    net.swCacheFirst && swCheck(net), { cacheFirst: net.swCacheFirst, timeout: net.swTimeout, batch: net.swBatch, assets: net.swAssets });
  function swCheck(o) { return o.swTimeout && o.swBatch && o.swAssets; }

  check('控制台 0 报错', errs.length === 0, errs);
  const pass = results.filter((r) => r.ok).length;
  console.log('\nTV/投屏/网络验证：' + pass + '/' + results.length);
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
