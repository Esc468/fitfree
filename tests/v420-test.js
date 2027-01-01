/* v4.2.0 首页总览演进回归（v4.18.0 精简为 4 项主菜单后）
   A 主页 4 项：热身菜单 / 初级 / 中级 / 高级，不再堆叠旧总览板块
   B 主菜单跳转：01 → 热身页；02/03/04 → 跟练页并自动选中初级/中级/高级
   C 底栏各专区可达：练哪里 / 跟练 / 体感 / 知识 / 我的，以及套餐 / 办公室 / 排行榜
   D 移动端 390：4 项一屏、点级进课程页、返回首页仍 4 项、0 控制台错误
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
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);

  const snap = () => page.evaluate(() => ({
    tiles: document.querySelectorAll('.home-menu-item').length,
    titles: Array.from(document.querySelectorAll('.home-menu-item .hmi-main b')).map(b => b.textContent),
    oldBlocks: document.querySelectorAll('.hub-hero, .hub-grid, .hub-links, .hub-dock, .home-mode, .home-diet, .equip-choose, .part-tile, .poster-card, .home-office, .know-teaser').length,
    trainBack: !!document.querySelector('.train-back'),
    sw: document.documentElement.scrollWidth, iw: window.innerWidth
  }));
  const home = async () => { await page.evaluate(() => { const b = document.querySelector('.nav-item[data-view="home"]') || document.querySelector('[data-action="nav"][data-view="home"]'); if (b) b.click(); }); await sleep(450); };

  /* ---------- A 主页 4 项 ---------- */
  const h0 = await snap();
  check('主页只有 4 项主菜单：热身菜单 / 初级 / 中级 / 高级', h0.tiles === 4 && h0.titles.join(',') === '热身菜单,初级,中级,高级', h0.titles);
  check('主页不再堆叠旧 hero / 工具条 / 部位格 / 海报 / 办公室 / 知识速览', h0.oldBlocks === 0 && !h0.trainBack && h0.sw <= h0.iw, h0);
  await page.screenshot({ path: path.join(SHOTS, 'v420-hub-desktop.png'), fullPage: true });

  /* ---------- B 4 项跳转 ---------- */
  await page.evaluate(() => document.querySelector('.home-menu-item[data-view="warm"]').click());
  await sleep(650);
  const wm = await page.evaluate(() => ({ ai: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-card').length }));
  check('01 热身菜单 → 热身指导（AI + 10 套）', wm.ai && wm.cards === 10, wm);
  await home();

  const levels = [['1', '初级', 7], ['2', '中级', 6], ['3', '高级', 2]];
  for (let i = 0; i < levels.length; i++) {
    const [lv, label, count] = levels[i];
    await page.evaluate((l) => document.querySelector('.home-menu-item[data-level="' + l + '"]').click(), lv);
    await sleep(500);
    const r = await page.evaluate(() => ({ active: (document.querySelector('.chips .chip.active') || {}).textContent, cards: document.querySelectorAll('.plans-grid .plan-card').length }));
    check('0' + (i + 2) + ' ' + label + ' → 跟练页自动筛选 ' + label + ' ' + count + ' 套', r.active === label && r.cards === count, r);
    await home();
  }

  /* ---------- C 底栏与专区仍可达 ---------- */
  const navCheck = async (view, sel, name) => {
    await page.evaluate((v) => document.querySelector('.nav-item[data-view="' + v + '"]').click(), view);
    await sleep(550);
    const ok = await page.evaluate((s) => document.querySelectorAll(s).length > 0, sel);
    check('底栏「' + name + '」→ 对应专区正常', ok, { view, sel });
    await home();
  };
  await navCheck('body', '.body-layout .ex-card', '练哪里');
  await navCheck('plans', '.plans-grid .plan-card', '跟练');
  await navCheck('motion', '#motion-root .motion-card', '体感');
  await navCheck('knowledge', '.subtabs button', '知识');
  await navCheck('me', '.profile-card', '我的');

  await page.evaluate(() => document.querySelector('.nav-item[data-view="plans"]').click());
  await sleep(450);
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="combo"]').click());
  await sleep(550);
  const cb = await page.evaluate(() => ({ tabs: document.querySelectorAll('.combo-tabs .combo-tab').length, picks: document.querySelectorAll('.pick-chip').length }));
  check('套餐 · AI 陪练页仍可从跟练页进入', cb.tabs >= 2 && cb.picks > 0, cb);
  await home();
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  /* ---------- D 移动端 390 ---------- */
  const ctxM = await browser.createBrowserContext();
  const pm = await ctxM.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push(e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const m0 = await pm.evaluate(() => {
    const ts = Array.from(document.querySelectorAll('.home-menu-item')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    return { tiles: ts, sw: document.documentElement.scrollWidth, iw: window.innerWidth, over: over.slice(0, 5), rows: document.querySelectorAll('.tab-item').length };
  });
  check('移动端主页：4 项等宽一屏内、无横向溢出、底栏 6 标签', m0.tiles.length === 4 && m0.tiles.every(t => t.right <= 391 && t.w === m0.tiles[0].w) && m0.tiles[3].bottom <= 844 && m0.sw <= m0.iw && m0.over.length === 0 && m0.rows === 6, m0);
  await pm.screenshot({ path: path.join(SHOTS, 'v420-hub-mobile.png'), fullPage: true });
  await pm.evaluate(() => document.querySelector('.home-menu-item[data-level="2"]').click());
  await sleep(650);
  const m1 = await pm.evaluate(() => ({ active: (document.querySelector('.chips .chip.active') || {}).textContent, cards: document.querySelectorAll('.plan-card').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端点「中级」→ 中级 6 套且不溢出', m1.active === '中级' && m1.cards === 6 && m1.sw <= m1.iw, m1);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(550);
  const m2 = await pm.evaluate(() => ({ tiles: document.querySelectorAll('.home-menu-item').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端点底栏「首页」→ 回到 4 项主页', m2.tiles === 4 && m2.sw <= m2.iw, m2);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await ctxM.close();

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.2.0 首页总览回归（4 项主菜单）：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error('FATAL', e && e.stack || e); process.exit(1); });
