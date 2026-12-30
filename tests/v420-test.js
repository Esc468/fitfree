/* v4.2.0 首页交互式总览（hub）端到端验证：
   A 总览：入口卡片 5 + 快捷入口 3 + hero / 今日吃什么，不再堆叠课程 / 部位 / 知识 / 办公室板块
   B 入口跳转：体感 / 课程 / 动作库 / AI 套餐 / 知识 / 排行榜 / 上班也能练 / 我的
   C 器械训练页：无器材 / 哑铃 / 拉力绳 + 「返回首页」，旧版完整板块都收在训练页里
   D 移动端 390：两列入口卡不溢出、点卡片进页面、回首页仍是总览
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
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);

  const snap = () => page.evaluate(() => ({
    tiles: document.querySelectorAll('.hub-tile').length, links: document.querySelectorAll('.hub-link').length,
    hero: document.querySelectorAll('.hero').length, ring: !!document.querySelector('.ring-num'),
    parts: document.querySelectorAll('.part-tile').length, posters: document.querySelectorAll('.poster-card').length,
    office: document.querySelectorAll('.home-office').length, teasers: document.querySelectorAll('.know-teaser').length,
    diet: !!document.querySelector('.home-diet'), trainBack: !!document.querySelector('.train-back'),
    equip: Array.from(document.querySelectorAll('#equip-choose .equip-card')).map((n) => n.getAttribute('data-equip') + ':' + /当前/.test(n.textContent)),
    active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute ? document.querySelector('#equip-choose .equip-card.active').getAttribute('data-equip') : '',
    extra: document.querySelectorAll('.hub-equip-wrap .ec-extra').length,
    heroBtns: document.querySelectorAll('.hero-actions .btn').length,
    sw: document.documentElement.scrollWidth, iw: window.innerWidth
  }));

  /* ---------- A 总览 ---------- */
  const h0 = await snap();
  check('总览：4 张入口卡 + 4 个快捷芯片 + hero + 本周圆环', h0.tiles === 4 && h0.links === 4 && h0.hero === 1 && h0.ring, h0);
  check('总览不再堆叠：无部位格 / 课程海报 / 办公室区块 / 知识速览', h0.parts === 0 && h0.posters === 0 && h0.office === 0 && h0.teasers === 0, h0);
  check('总览：训练页三段胶囊 3 个（只给当前器械标「当前」，不重复放 AI 套餐 / 体感按钮）', h0.equip.join('|') === 'none:true|dumbbell:false|band:false' && h0.extra === 0, { equip: h0.equip, extra: h0.extra });
  check('总览：hero 3 颗按钮（开始今日训练 / 先热身 / 训练页）+ 饮食入口 + 桌面无横向溢出', h0.heroBtns === 3 && h0.diet && h0.sw <= h0.iw, { btns: h0.heroBtns, sw: h0.sw });
  await page.screenshot({ path: path.join(SHOTS, 'v420-hub-desktop.png'), fullPage: true });

  /* 点「今天吃什么」→ 饮食页 */
  await page.evaluate(() => document.querySelector('.home-diet').click());
  await sleep(600);
  const diet = await page.evaluate(() => ({ active: (document.querySelector('.subtabs button.active') || {}).textContent || '', wrap: !!document.querySelector('.diet-wrap') }));
  check('总览「今天吃什么」→ 直达饮食搭配页', diet.active === '饮食' && diet.wrap, diet);

  const home = async () => { await page.evaluate(() => { const b = document.querySelector('.nav-item[data-view="home"]') || document.querySelector('[data-action="nav"][data-view="home"]'); if (b) b.click(); }); await sleep(500); };
  await home();
  const back1 = await snap();
  check('从其它页面点「首页」：回到的是总览页（不保留训练页）', back1.tiles === 4 && !back1.trainBack, { tiles: back1.tiles, trainBack: back1.trainBack });

  /* ---------- B 入口跳转 ---------- */
  const tile = async (view) => { await page.evaluate((v) => { const b = document.querySelector('.hub-tile[data-view="' + v + '"]'); if (b) b.click(); }, view); await sleep(700); };
  await tile('motion');
  const mv = await page.evaluate(() => ({ root: !!document.querySelector('#motion-root'), rank: !!document.querySelector('.rank-card'), tab: (document.querySelector('.nav-item.active') || document.querySelector('.tab-item.active') || {}).textContent || '' }));
  check('入口「体感跟练」→ 体感页（体感舞台 + 排行榜）', mv.root && mv.rank && /体感/.test(mv.tab), mv);
  await home();

  await tile('plans');
  const pl = await page.evaluate(() => ({ cards: document.querySelectorAll('.plan-card').length, tab: (document.querySelector('.nav-item.active') || document.querySelector('.tab-item.active') || {}).textContent || '' }));
  check('入口「跟练课程」→ 课程页（15 套课程卡）', pl.cards === 15 && /跟练/.test(pl.tab), pl);
  await home();

  await page.evaluate(() => document.querySelector('.nav-item[data-view="body"]').click());
  await sleep(700);
  const bd = await page.evaluate(() => ({ layout: !!document.querySelector('.body-layout'), ex: document.querySelectorAll('#ex-list .ex-card').length, tab: (document.querySelector('.nav-item.active') || document.querySelector('.tab-item.active') || {}).textContent || '' }));
  check('动作库并入底栏「练哪里」（身体地图 + 动作列表），首页不再重复放入口卡', bd.layout && bd.ex > 0 && /练哪里/.test(bd.tab), bd);
  await home();

  await tile('combo');
  const cb = await page.evaluate(() => ({ tabs: document.querySelectorAll('.combo-tabs .combo-tab').length, title: (document.querySelector('#view .topbar h1') || {}).textContent || '', picks: document.querySelectorAll('.pick-chip').length }));
  check('入口「AI 套餐」→ 套餐 · AI 陪练页（套餐 / AI 两个分组 + 自选课程芯片）', cb.tabs >= 2 && cb.picks > 0 && /AI|一天几练/.test(cb.title), cb);
  await home();

  await page.evaluate(() => { const b = document.querySelector('.hub-link[data-view="knowledge"]'); if (b) b.click(); });
  await sleep(700);
  const kn = await page.evaluate(() => ({ tabs: document.querySelectorAll('.subtabs button').length, has: !!document.querySelector('.subtabs') }));
  check('快捷入口「知识 · 计算」→ 知识页（原理 / 饮食 / 算一算 / 自测）', kn.has && kn.tabs >= 4, kn);
  await home();

  /* 排行榜快捷入口：跳到体感页并滚到排行榜 */
  await page.evaluate(() => { const b = document.querySelector('.hub-link[data-action="goto-rank"]'); if (b) b.click(); });
  await sleep(900);
  const rk = await page.evaluate(() => {
    const c = document.getElementById('rank-card');
    const r = c ? c.getBoundingClientRect() : null;
    return { motion: !!document.querySelector('#motion-root'), card: !!c, top: r ? Math.round(r.top) : -1, ih: window.innerHeight, sy: Math.round(window.scrollY) };
  });
  check('快捷入口「排行榜」→ 体感页并滚到排行榜卡片', rk.motion && rk.card && rk.top < rk.ih && rk.top > -200, rk);
  await home();

  /* 上班也能练：进入办公室轻健身页（牛马一分钟 + 11 个 1–2 分钟独立小锻炼） */
  await page.evaluate(() => { const b = document.querySelector('.hub-link[data-view="office"]'); if (b) b.click(); });
  await sleep(700);
  const off = await page.evaluate(() => ({ view: !!document.querySelector('#view .om-hero'), cards: document.querySelectorAll('.om-card').length, title: (document.querySelector('#view .topbar') || {}).textContent || '' }));
  check('快捷入口「上班也能练」→ 进入办公室轻健身页（牛马一分钟 + 11 个 1–2 分钟小锻炼）', off.view && off.cards === 11 && /上班也能练/.test(off.title) && /1–2 分钟/.test(off.title), { cards: off.cards });
  await page.evaluate(() => { const b = document.querySelector('.train-back'); if (b) b.click(); });
  await sleep(500);

  await page.evaluate(() => { const b = document.querySelector('.hub-link[data-view="me"]'); if (b) b.click(); });
  await sleep(700);
  const me = await page.evaluate(() => ({ card: !!document.querySelector('.profile-card'), tab: (document.querySelector('.nav-item.active') || document.querySelector('.tab-item.active') || {}).textContent || '' }));
  check('快捷入口「我的」→ 我的页', me.card && /我的/.test(me.tab), me);
  await home();

  /* ---------- C 器械训练页 ---------- */
  await page.evaluate(() => { const b = document.querySelector('[data-action="home-train"]'); if (b) b.click(); });
  await sleep(800);
  const tr = await page.evaluate(() => ({
    back: !!document.querySelector('.train-back'), hero: !!document.querySelector('.hero'), parts: document.querySelectorAll('.part-tile').length,
    posters: document.querySelectorAll('.poster-row .poster-card').length, office: document.querySelectorAll('.home-office .ho-chip').length,
    stats: document.querySelectorAll('.stats-row .stat').length, active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '',
    cur: /当前页面/.test((document.querySelector('#equip-choose .equip-card.active') || {}).textContent || '')
  }));
  check('hero「进入无器材训练页」→ 训练页：返回条 + 8 部位 + 5 海报 + 办公室 4 动作 + 统计 3 格', tr.back && tr.hero && tr.parts === 8 && tr.posters === 5 && tr.office === 4 && tr.stats === 3, tr);
  check('训练页：器械卡标「当前页面」', tr.active === 'none' && tr.cur, { active: tr.active, cur: tr.cur });
  await page.screenshot({ path: path.join(SHOTS, 'v420-train.png') });

  await page.evaluate(() => document.querySelector('.train-back').click());
  await sleep(500);
  const bk = await snap();
  check('训练页「返回首页」→ 回到总览', bk.tiles === 4 && !bk.trainBack, { tiles: bk.tiles, back: bk.trainBack });

  /* 点哑铃卡 → 哑铃训练页（旧版完整画面） */
  await page.evaluate(() => document.querySelector('#equip-choose .equip-card[data-equip="dumbbell"]').click());
  await sleep(800);
  const db = await page.evaluate(() => ({ hero: !!document.querySelector('.hero-dumbbell'), cards: document.querySelectorAll('.gear-grid .gear-card').length, rows: document.querySelectorAll('.amp-board .amp-row').length, picks: document.querySelectorAll('.pick-grid .pick-card').length, back: !!document.querySelector('.train-back') }));
  check('点「哑铃」器械卡 → 哑铃训练页：专属 hero + 3 张须知 + 28 动作 + 28 行幅度', db.hero && db.cards === 28 && db.rows === 28 && db.picks === 3 && db.back, db);
  await page.evaluate(() => document.querySelector('#equip-choose .equip-card[data-equip="band"]').click());
  await sleep(800);
  const bd2 = await page.evaluate(() => ({ hero: !!document.querySelector('.hero-band'), cards: document.querySelectorAll('.gear-grid .gear-card').length, guides: document.querySelectorAll('.guide-grid .guide-card').length, back: !!document.querySelector('.train-back') }));
  check('训练页内切到「拉力绳」→ 拉力绳训练页：3 张使用教学 + 10 动作', bd2.hero && bd2.cards === 10 && bd2.guides === 3 && bd2.back, bd2);
  await page.evaluate(() => document.querySelector('.train-back').click());
  await sleep(600);
  const persist = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('fitfree.v1') || '{}'); return { tiles: document.querySelectorAll('.hub-tile').length, active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '', equip: s.equip, gear: s.gearFilter }; });
  check('返回总览：总览记住当前器械（拉力绳），器械筛选联动', persist.tiles === 4 && persist.active === 'band' && persist.equip === 'band' && persist.gear === 'band', persist);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);
  const again = await page.evaluate(() => ({ tiles: document.querySelectorAll('.hub-tile').length, back: !!document.querySelector('.train-back'), hero: !!document.querySelector('.hub-hero') }));
  check('刷新后仍停留在总览（不会强制回到上次的训练页）', again.tiles === 4 && !again.back && again.hero, again);
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  /* ---------- D 移动端 390 ---------- */
  const ctxM = await browser.createBrowserContext();
  const pm = await ctxM.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const m0 = await pm.evaluate(() => {
    const ts = Array.from(document.querySelectorAll('.hub-tile')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right) }; });
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    return { tiles: ts, links: document.querySelectorAll('.hub-link').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth, over: over.slice(0, 5), rows: document.querySelectorAll('.tab-item').length };
  });
  check('移动端总览：4 张入口卡 + 4 个快捷芯片，无横向溢出', m0.tiles.length === 4 && m0.links === 4 && m0.sw <= m0.iw && m0.over.length === 0 && m0.rows === 6, m0);
  check('移动端入口卡 2×2 等宽排布（不再有跨列宽卡）', m0.tiles[0].w === m0.tiles[1].w && m0.tiles[2].w === m0.tiles[0].w && m0.tiles[1].right <= 391, m0.tiles.map((t) => t.w));
  await pm.screenshot({ path: path.join(SHOTS, 'v420-hub-mobile.png'), fullPage: true });
  /* 点卡片进页面 → 回首页 */
  await pm.evaluate(() => document.querySelector('.hub-tile[data-view="plans"]').click());
  await sleep(800);
  const m1 = await pm.evaluate(() => ({ cards: document.querySelectorAll('.plan-card').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端点「跟练课程」→ 进入课程页且不溢出', m1.cards === 15 && m1.sw <= m1.iw, m1);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(600);
  const m2 = await pm.evaluate(() => ({ tiles: document.querySelectorAll('.hub-tile').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check('移动端点底栏「首页」→ 回到总览', m2.tiles === 4 && m2.sw <= m2.iw, m2);
  /* 移动端进入训练页再返回 */
  await pm.evaluate(() => document.querySelector('[data-action="home-train"]').click());
  await sleep(800);
  const m3 = await pm.evaluate(() => ({ back: !!document.querySelector('.train-back'), parts: document.querySelectorAll('.part-tile').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth, backR: Math.round((document.querySelector('.train-back') || { getBoundingClientRect: () => ({ right: 0 }) }).getBoundingClientRect().right) }));
  check('移动端训练页：返回条可见 + 8 部位 + 不溢出', m3.back && m3.parts === 8 && m3.sw <= m3.iw && m3.backR <= 391, m3);
  await pm.evaluate(() => document.querySelector('.train-back').click());
  await sleep(600);
  const m4 = await pm.evaluate(() => ({ tiles: document.querySelectorAll('.hub-tile').length, back: !!document.querySelector('.train-back') }));
  check('移动端训练页「返回首页」→ 回到总览', m4.tiles === 4 && !m4.back, m4);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.2.0 首页交互式总览（v4.4 精简后回归）：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();
