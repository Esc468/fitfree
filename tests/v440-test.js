/* v4.4.0 首页精简（一屏「今日」）端到端验证：
   A 桌面总览：hero 3 颗按钮 + 4 张紧凑入口卡（2×2/一排）+ 底部工具条（训练页三段胶囊 / 发现 4 芯片 / 饮食一行）
      + 不再有「逛逛」大列表、不再有重复的「动作库」入口卡、整页高度收紧且工具条落在首屏内
   B 交互：紧凑入口卡跳转、训练页胶囊进入对应器械训练页并记住选择、返回首页回总览、排行榜 / 上班也能练 / 饮食直达
   C 移动端 390：入口卡 2×2 等宽、工具条竖排不溢出、0 横向滚动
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
  await sleep(550);
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(850);

  /* ---------- A 桌面总览结构 ---------- */
  const h = await page.evaluate(() => {
    const dock = document.querySelector('.hub-dock');
    const rows = Array.from(document.querySelectorAll('.hub-dock .hd-row'));
    return {
      heroBtns: Array.from(document.querySelectorAll('.hero-actions .btn')).map((b) => b.getAttribute('data-action') + (b.getAttribute('data-view') ? ':' + b.getAttribute('data-view') : '')),
      ring: !!document.querySelector('.hub-hero .ring-num'),
      sub: ((document.querySelector('.topbar p') || {}).textContent || ''),
      tiles: Array.from(document.querySelectorAll('.hub-tile')).map((n) => ((n.querySelector('.ht-main b') || {}).textContent || '') + '|' + ((n.querySelector('.ht-meta') || {}).textContent || '')),
      icons: document.querySelectorAll('.hub-tile .ht-ico svg').length,
      wide: document.querySelectorAll('.hub-tile.wide').length,
      gridCols: getComputedStyle(document.querySelector('.hub-grid')).gridTemplateColumns.split(' ').length,
      secHeads: Array.from(document.querySelectorAll('.hub-sec-head h2')).map((n) => n.textContent.trim()),
      rows: rows.map((r) => r.className),
      labels: Array.from(document.querySelectorAll('.hub-dock .hd-label')).map((n) => n.textContent.trim()),
      eq: Array.from(document.querySelectorAll('.hd-equip #equip-choose.compact .equip-card')).map((n) => n.getAttribute('data-equip') + ':' + (n.classList.contains('active') ? 'on' : 'off') + ':' + /当前/.test(n.textContent)),
      eqBox: Array.from(document.querySelectorAll('.hd-equip .equip-card')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }),
      links: Array.from(document.querySelectorAll('.hd-more .hub-link')).map((n) => ((n.querySelector('.hl-main b') || {}).textContent || '') + '|' + Math.round(n.getBoundingClientRect().height)),
      chipsRow: (function () { const hs = Array.from(document.querySelectorAll('.hd-more .hub-link')).map((n) => Math.round(n.getBoundingClientRect().top)); return new Set(hs).size; })(),
      diet: !!document.querySelector('.hd-diet .home-diet'),
      dietH: Math.round((document.querySelector('.hd-diet .home-diet') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height),
      oldBrowse: document.querySelectorAll('.home-office, .know-teaser, .part-tile, .poster-card').length,
      docH: document.documentElement.scrollHeight,
      dockBottom: dock ? Math.round(dock.getBoundingClientRect().bottom + window.scrollY) : -1,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('hero 精简为 3 颗按钮（开始今日训练 / 先热身 / 训练页），保留本周圆环', h.heroBtns.length === 3 && h.heroBtns[0] === 'start-plan' && h.heroBtns[1] === 'nav:warm' && h.heroBtns[2] === 'home-train' && h.ring, h.heroBtns);
  check('顶部不再有副标题长句', h.sub === '', h.sub);
  check('入口卡 4 张：体感跟练 / 热身激活 / 跟练课程 / AI 套餐（一排 4 列、无跨列宽卡、无动作库重复入口）', h.tiles.length === 4 && /^体感跟练\|/.test(h.tiles[0]) && /^热身激活\|/.test(h.tiles[1]) && /^跟练课程\|/.test(h.tiles[2]) && /^AI 套餐\|/.test(h.tiles[3]) && h.wide === 0 && h.gridCols === 4 && h.icons === 4, h.tiles);
  check('首页只保留「今天练什么」一个小节头，不再有「逛逛」', h.secHeads.length === 1 && /今天练什么/.test(h.secHeads[0]), h.secHeads);
  check('底部工具条 3 行：训练页 / 发现 / 饮食', h.rows.length === 3 && /hd-equip/.test(h.rows[0]) && /hd-more/.test(h.rows[1]) && /hd-diet/.test(h.rows[2]) && h.labels.join('/') === '训练页/发现/饮食', h.labels);
  check('训练页：三段胶囊 3 个（只给当前器械标「当前」），单行高度紧凑', h.eq.length === 3 && h.eq.join('|') === 'none:on:true|dumbbell:off:false|band:off:false' && h.eqBox.every((b) => b.h <= 44), h.eq);
  check('发现：4 个芯片同排（排行榜 / 上班也能练 / 知识 · 计算 / 我的），小高度', h.links.length === 4 && h.chipsRow === 1 && h.links.every((x) => /^\S/.test(x) && parseInt(x.split('|')[1], 10) <= 44), h.links);
  check('饮食：一行细条（高度 ≤ 64）', h.diet && h.dietH > 0 && h.dietH <= 64, h.dietH);
  check('首页不再堆叠办公室 / 知识速览 / 部位格 / 课程海报', h.oldBrowse === 0, h.oldBrowse);
  check('整页收紧：桌面文档高 ≤ 1250 且工具条落在 900 首屏内、无横向溢出', h.docH <= 1250 && h.dockBottom > 0 && h.dockBottom <= 900 && h.sw <= h.iw, { docH: h.docH, dockBottom: h.dockBottom, sw: h.sw });
  await page.screenshot({ path: path.join(SHOTS, 'v440-hub-desktop.png'), fullPage: true });

  /* ---------- B 交互 ---------- */
  /* 入口卡：热身激活 → 热身页 */
  await page.evaluate(() => document.querySelector('.hub-tile[data-view="warm"]').click());
  await sleep(800);
  const wp = await page.evaluate(() => ({ ai: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-card').length, title: (document.querySelector('#view .topbar h1') || {}).textContent || '' }));
  check('入口卡「热身激活」→ 热身页（AI 卡 + 10 套）', wp.ai && wp.cards === 10 && /热身/.test(wp.title), wp);
  await homeBack(page);

  /* 入口卡：AI 套餐 → 套餐页 */
  await page.evaluate(() => document.querySelector('.hub-tile[data-view="combo"]').click());
  await sleep(800);
  const cp = await page.evaluate(() => ({ tabs: document.querySelectorAll('.combo-tabs .combo-tab').length, picks: document.querySelectorAll('.pick-chip').length }));
  check('入口卡「AI 套餐」→ 套餐 · AI 陪练页', cp.tabs >= 2 && cp.picks > 0, cp);
  await homeBack(page);

  /* 发现芯片：排行榜 → 体感页并滚到榜卡 */
  await page.evaluate(() => document.querySelector('.hd-more .hub-link[data-action="goto-rank"]').click());
  await sleep(900);
  const rk = await page.evaluate(() => { const c = document.getElementById('rank-card'); const r = c ? c.getBoundingClientRect() : null; return { motion: !!document.querySelector('#motion-root'), card: !!c, top: r ? Math.round(r.top) : -1, ih: window.innerHeight }; });
  check('发现芯片「排行榜」→ 体感页并滚到排行榜卡片', rk.motion && rk.card && rk.top < rk.ih && rk.top > -200, rk);
  await homeBack(page);

  /* 发现芯片：上班也能练 → 办公室轻健身页（牛马一分钟 + 11 个 1–2 分钟小锻炼） */
  await page.evaluate(() => document.querySelector('.hd-more .hub-link[data-view="office"]').click());
  await sleep(700);
  const off = await page.evaluate(() => ({ view: !!document.querySelector('#view .om-hero'), cards: document.querySelectorAll('.om-card').length, title: (document.querySelector('#view .topbar') || {}).textContent || '' }));
  check('发现芯片「上班也能练」→ 进入办公室轻健身页（牛马一分钟 + 11 个 1–2 分钟小锻炼）', off.view && off.cards === 11 && /上班也能练/.test(off.title) && /1–2 分钟/.test(off.title), { cards: off.cards });
  await page.evaluate(() => { const b = document.querySelector('.train-back'); if (b) b.click(); });
  await sleep(500);

  /* 饮食一行 → 饮食搭配页 */
  await page.evaluate(() => document.querySelector('.hd-diet .home-diet').click());
  await sleep(650);
  const dt = await page.evaluate(() => ({ active: (document.querySelector('.subtabs button.active') || {}).textContent || '', wrap: !!document.querySelector('.diet-wrap') }));
  check('饮食一行 → 直达饮食搭配页', dt.active === '饮食' && dt.wrap, dt);
  await homeBack(page);

  /* 发现芯片：知识 · 计算 / 我的 */
  await page.evaluate(() => document.querySelector('.hd-more .hub-link[data-view="knowledge"]').click());
  await sleep(650);
  const kn = await page.evaluate(() => !!document.querySelector('.subtabs'));
  check('发现芯片「知识 · 计算」→ 知识页', kn, kn);
  await homeBack(page);
  await page.evaluate(() => document.querySelector('.hd-more .hub-link[data-view="me"]').click());
  await sleep(650);
  const me = await page.evaluate(() => !!document.querySelector('.profile-card'));
  check('发现芯片「我的」→ 我的页', me, me);
  await homeBack(page);

  /* 训练页胶囊：哑铃 → 哑铃训练页（完整画面 + 返回条 + 当前页面） */
  await page.evaluate(() => document.querySelector('.hd-equip .equip-card[data-equip="dumbbell"]').click());
  await sleep(850);
  const db = await page.evaluate(() => ({
    hero: !!document.querySelector('.hero-dumbbell'), back: !!document.querySelector('.train-back'), cards: document.querySelectorAll('.gear-grid .gear-card').length,
    rows: document.querySelectorAll('.amp-board .amp-row').length, active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '',
    cur: /当前页面/.test((document.querySelector('#equip-choose .equip-card.active') || {}).textContent || '')
  }));
  check('训练页胶囊「哑铃」→ 哑铃训练页：专属 hero + 返回条 + 28 动作 + 28 行幅度 + 器械卡标「当前页面」', db.hero && db.back && db.cards === 28 && db.rows === 28 && db.active === 'dumbbell' && db.cur, db);
  await page.evaluate(() => document.querySelector('.train-back').click());
  await sleep(600);
  const bk = await page.evaluate(() => ({
    tiles: document.querySelectorAll('.hub-tile').length, back: !!document.querySelector('.train-back'),
    active: (document.querySelector('.hd-equip .equip-card.active') || {}).getAttribute('data-equip') || '',
    state: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').equip || ''
  }));
  check('「返回首页」→ 回精简总览，工具条记住当前器械（哑铃）', bk.tiles === 4 && !bk.back && bk.active === 'dumbbell' && bk.state === 'dumbbell', bk);
  /* 哑铃状态下 hero 第三颗还是进入哑铃训练页 */
  const dyn = await page.evaluate(() => Array.from(document.querySelectorAll('.hero-actions .btn')).map((b) => b.textContent.trim()));
  check('当前器械为哑铃时：hero 第三颗变成「进入哑铃训练页」', /进入哑铃训练页/.test(dyn[2] || ''), dyn);
  /* 复位为无器材 */
  await page.evaluate(() => document.querySelector('.hd-equip .equip-card[data-equip="none"]').click());
  await sleep(750);
  await page.evaluate(() => document.querySelector('.train-back').click());
  await sleep(550);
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
  await sleep(900);
  const m = await pm.evaluate(() => {
    const ts = Array.from(document.querySelectorAll('.hub-tile')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), r: Math.round(r.right), t: Math.round(r.top) }; });
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    const chips = Array.from(document.querySelectorAll('.hd-more .hub-link')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), r: Math.round(r.right) }; });
    const eq = Array.from(document.querySelectorAll('.hd-equip .equip-card')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), r: Math.round(r.right), h: Math.round(r.height) }; });
    return {
      tiles: ts, chips: chips, eq: eq, over: over.slice(0, 6), rows: document.querySelectorAll('.tab-item').length,
      docH: document.documentElement.scrollHeight, sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      dockRows: document.querySelectorAll('.hub-dock .hd-row').length, diet: !!document.querySelector('.hd-diet .home-diet')
    };
  });
  check('移动端：入口卡 4 张 2×2 等宽排布（无跨列宽卡）', m.tiles.length === 4 && m.tiles[0].w === m.tiles[1].w && m.tiles[2].w === m.tiles[0].w && m.tiles[1].r <= 391 && m.tiles[2].t > m.tiles[0].t, m.tiles);
  check('移动端：发现芯片 2×2、训练页胶囊 3 个单行不溢出', m.chips.length === 4 && m.chips[0].w === m.chips[1].w && m.chips.every((c) => c.r <= 390) && m.eq.length === 3 && m.eq.every((c) => c.r <= 390 && c.h <= 44), { chips: m.chips, eq: m.eq });
  check('移动端：工具条 3 行 + 饮食一行都在，390 宽 0 横向溢出、无子元素越界', m.dockRows === 3 && m.diet && m.sw <= m.iw && m.over.length === 0, { sw: m.sw, over: m.over });
  check('移动端：底栏 6 个标签仍在，整页高度收紧（≤ 1900）', m.rows === 6 && m.docH <= 1900, { rows: m.rows, docH: m.docH });
  await pm.screenshot({ path: path.join(SHOTS, 'v440-hub-mobile.png'), fullPage: true });

  await pm.evaluate(() => document.querySelector('.hub-tile[data-view="motion"]').click());
  await sleep(800);
  const mv = await pm.evaluate(() => ({ root: !!document.querySelector('#motion-root'), sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端入口卡「体感跟练」→ 体感页且不溢出', mv.root && mv.sw <= mv.iw, mv);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(600);
  const m2 = await pm.evaluate(() => ({ tiles: document.querySelectorAll('.hub-tile').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端底栏「首页」→ 回到精简总览', m2.tiles === 4 && m2.sw <= m2.iw, m2);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await ctx.close();

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.4.0 首页精简：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
