/* v4.4.0 首页精简演进回归（v4.18.0：只保留 01 热身 / 02 初级 / 03 中级 / 04 高级）
   A 桌面：4 项主菜单单列居中、编号与标题、无旧工具条、顶栏无副标题长句、首屏内可见
   B 主页 4 项交互与返回：初/中/高直达对应筛选、热身直达、底栏回首页
   C 移动端 390：4 项一屏内、0 横向溢出、0 子元素越界
   D 0 控制台错误 / 0 页面异常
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
const homeBack = async (p) => {
  await p.evaluate(() => { const b = document.querySelector('.nav-item[data-view="home"]'); if (b) b.click(); });
  await sleep(450);
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);

  /* ---------- A 桌面布局 ---------- */
  const h = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.home-menu-item'));
    return {
      sub: ((document.querySelector('.topbar p') || {}).textContent || ''),
      titles: items.map(n => (n.querySelector('.hmi-no') || {}).textContent + ':' + (n.querySelector('.hmi-main b') || {}).textContent),
      metas: items.map(n => (n.querySelector('.hmi-meta') || {}).textContent),
      ios: items.map(n => Math.round(n.getBoundingClientRect().left)),
      bottom: items.length ? Math.round(Math.max.apply(null, items.map(n => n.getBoundingClientRect().bottom))) : 0,
      docH: document.documentElement.scrollHeight,
      oldBlocks: document.querySelectorAll('.hub-hero, .hub-grid, .hub-dock, .hub-links, .home-mode, .home-diet, .equip-choose, .home-office, .know-teaser, .part-tile, .poster-card').length,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('桌面主页 4 项单列居中：01 热身菜单 / 02 初级 / 03 中级 / 04 高级',
    h.titles.join(',') === '01:热身菜单,02:初级,03:中级,04:高级' && new Set(h.ios).size === 1, h.titles);
  check('每项标出内容量：10 套 + AI / 7 套课程 / 6 套课程 / 2 套课程',
    h.metas.join(',') === '10 套 + AI,7 套课程,6 套课程,2 套课程', h.metas);
  check('顶部无副标题长句、无旧 hero / 工具条 / 器械胶囊 / 账号卡 / 饮食入口', h.sub === '' && h.oldBlocks === 0, { sub: h.sub, oldBlocks: h.oldBlocks });
  check('桌面整页高度收紧（≤ 1250）、4 项全在 900 首屏内、0 横向溢出',
    h.docH <= 1250 && h.bottom <= 900 && h.sw <= h.iw, { docH: h.docH, bottom: h.bottom, sw: h.sw });
  await page.screenshot({ path: path.join(SHOTS, 'v440-hub-desktop.png'), fullPage: true });

  /* ---------- B 交互 ---------- */
  await page.evaluate(() => document.querySelector('.home-menu-item[data-view="warm"]').click());
  await sleep(600);
  const wp = await page.evaluate(() => ({ ai: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-card').length }));
  check('01 热身菜单 → 热身页（AI 卡 + 10 套）', wp.ai && wp.cards === 10, wp);
  await homeBack(page);

  await page.evaluate(() => document.querySelector('.home-menu-item[data-level="3"]').click());
  await sleep(500);
  const hp = await page.evaluate(() => ({ active: (document.querySelector('.chips .chip.active') || {}).textContent, cards: document.querySelectorAll('.plan-card').length }));
  check('04 高级 → 跟练页高级 2 套', hp.active === '高级' && hp.cards === 2, hp);
  await homeBack(page);
  const bk = await page.evaluate(() => document.querySelectorAll('.home-menu-item').length);
  check('返回首页仍是 4 项主菜单', bk === 4, bk);
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  /* ---------- C 移动端 390 ---------- */
  const ctx = await browser.createBrowserContext();
  const pm = await ctx.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(850);
  const m = await pm.evaluate(() => {
    const ts = Array.from(document.querySelectorAll('.home-menu-item')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    return {
      tiles: ts, over: over.slice(0, 6), rows: document.querySelectorAll('.tab-item').length,
      docH: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('移动端 4 项等宽全在一屏内，390 宽 0 横向溢出 / 0 子元素越界',
    m.tiles.length === 4 && m.tiles.every(t => t.w === m.tiles[0].w && t.right <= 391) && m.tiles[3].bottom <= 844 &&
    m.sw <= m.iw && m.over.length === 0, { tiles: m.tiles.length, bottom: m.tiles[3] && m.tiles[3].bottom, sw: m.sw, over: m.over });
  check('移动端底栏 6 个标签仍在，整页高度收紧（≤ 1900）', m.rows === 6 && m.docH <= 1900, { rows: m.rows, docH: m.docH });
  await pm.screenshot({ path: path.join(SHOTS, 'v440-hub-mobile.png'), fullPage: true });
  await pm.evaluate(() => document.querySelector('.home-menu-item[data-level="1"]').click());
  await sleep(600);
  const mv = await pm.evaluate(() => ({ active: (document.querySelector('.chips .chip.active') || {}).textContent, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端点「初级」→ 课程页且不溢出', mv.active === '初级' && mv.sw <= mv.iw, mv);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(500);
  const m2 = await pm.evaluate(() => ({ tiles: document.querySelectorAll('.home-menu-item').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端底栏「首页」→ 回到 4 项主页', m2.tiles === 4 && m2.sw <= m2.iw, m2);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await ctx.close();

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.4.0 首页精简回归（4 项主菜单）：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e && e.stack || e); process.exit(1); });
