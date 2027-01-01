/* v4.17.0 主页精简端到端验证：只保留 01 热身菜单 / 02 初级 / 03 中级 / 04 高级
   A 主页结构：4 张主菜单卡，旧 hero / 工具条 / 器械胶囊 / 账号卡 / 饮食入口全部移除
   B 01 热身菜单 → 热身指导页，返回首页仍 4 项
   C 02/03/04 初/中/高 → 跟练课程页自动选中对应难度，课程数 7/6/2
   D 课程页筛选芯片改「初级 / 中级 / 高级」
   E 桌面 1280 与移动 390 无横向溢出、4 项一屏可见、截图
   F 版本 4.17.0 / fitfree-shell-v44、0 控制台错误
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
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(500);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);

  /* ---------- A 主页结构 ---------- */
  const home = await page.evaluate(() => ({
    view: (document.querySelector('.topbar h1') || {}).textContent,
    items: Array.from(document.querySelectorAll('.home-menu-item')).map(b => ({
      no: (b.querySelector('.hmi-no') || {}).textContent,
      title: (b.querySelector('.hmi-main b') || {}).textContent,
      sub: (b.querySelector('.hmi-main small') || {}).textContent,
      meta: (b.querySelector('.hmi-meta') || {}).textContent,
      action: b.dataset.action, view: b.dataset.view, level: b.dataset.level
    })),
    menuCount: document.querySelectorAll('.home-menu').length,
    oldHero: document.querySelectorAll('.hub-hero, .hero.hub-hero').length,
    oldDock: document.querySelectorAll('.hub-dock, .hub-grid, .hub-links, .home-mode, .home-diet, .equip-choose').length,
    tabbar: Array.from(document.querySelectorAll('.tabbar .tab-item')).map(t => t.textContent.trim()),
    sw: innerWidth >= document.documentElement.scrollWidth
  }));
  check('A 主页只有 1 组 4 项主菜单：01 热身菜单 / 02 初级 / 03 中级 / 04 高级',
    home.menuCount === 1 && home.items.length === 4 &&
    home.items.map(i => i.no + ':' + i.title).join(',') === '01:热身菜单,02:初级,03:中级,04:高级', home.items);
  check('A 无旧 hero / 工具条 / 器械胶囊 / 账号卡 / 饮食入口，底部导航仍在',
    home.oldHero === 0 && home.oldDock === 0 && home.tabbar.length >= 6 && home.sw,
    { oldHero: home.oldHero, oldDock: home.oldDock, tabbar: home.tabbar.length });
  check('A 02/03/04 均绑定 home-level 且级别 1/2/3；01 指向 warm',
    home.items[0].action === 'nav' && home.items[0].view === 'warm' &&
    [1, 2, 3].every((lv, i) => home.items[i + 1].action === 'home-level' && home.items[i + 1].level === String(lv)), home.items.map(i => i.action + ':' + (i.view || i.level)));
  await page.screenshot({ path: path.join(SHOTS, 'v470-home-desktop.png') });

  /* ---------- B 01 热身菜单 ---------- */
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="warm"]').click());
  await sleep(350);
  const warm = await page.evaluate(() => ({
    title: (document.querySelector('.topbar h1') || {}).textContent,
    cards: document.querySelectorAll('.warm-card').length,
    ai: !!document.querySelector('[data-action="warm-gen"]')
  }));
  check('B 点「热身菜单」进入热身指导（10 套现成 + AI 定制）',
    /先热身/.test(warm.title || '') && warm.cards === 10 && warm.ai, warm);
  await page.evaluate(() => document.querySelector('.train-back[data-view="home"], [data-action="nav"][data-view="home"]').click());
  await sleep(300);
  const backHome = await page.evaluate(() => document.querySelectorAll('.home-menu-item').length);
  check('B 从热身返回首页仍是 4 项菜单', backHome === 4, backHome);

  /* ---------- C 02/03/04 初/中/高 ---------- */
  const expected = [{ level: '1', count: 7 }, { level: '2', count: 6 }, { level: '3', count: 2 }];
  let chipSnap = null;
  for (let i = 0; i < expected.length; i++) {
    const lv = expected[i].level;
    await page.evaluate((l) => document.querySelector('.home-menu-item[data-level="' + l + '"]').click(), lv);
    await sleep(320);
    const res = await page.evaluate(() => ({
      eyebrow: (document.querySelector('.topbar .eyebrow, .topbar small') || {}).textContent,
      active: (document.querySelector('.chips .chip.active') || {}).textContent,
      count: document.querySelectorAll('.plans-grid .plan-card').length,
      menu: document.querySelectorAll('.home-menu-item').length,
      chips: Array.from(document.querySelectorAll('.chips .chip')).slice(0, 4).map(c => c.textContent)
    }));
    if (i === 0) chipSnap = res.chips;
    check('C 点 0' + (i + 2) + ' → 跟练页自动筛选「' + ['初级', '中级', '高级'][i] + '」共 ' + expected[i].count + ' 套',
      res.menu === 0 && res.active === ['初级', '中级', '高级'][i] && res.count === expected[i].count, res);
    /* 返回首页 */
    await page.evaluate(() => document.querySelector('.tabbar .tab-item[data-view="home"], .tabbar [data-view="home"]').click());
    await sleep(260);
  }

  /* ---------- D 筛选芯片文案 ---------- */
  check('D 课程筛选芯片为 全部 / 初级 / 中级 / 高级', (chipSnap || []).join(',') === '全部,初级,中级,高级', chipSnap);

  /* ---------- D2 器械专区迁到「练哪里」页，不占主页但仍可达 ---------- */
  await page.evaluate(() => document.querySelector('.tabbar .tab-item[data-view="body"]').click());
  await sleep(400);
  const gear = await page.evaluate(() => ({
    entry: Array.from(document.querySelectorAll('.body-gear-entry .bge-item')).map(b => b.dataset.equip),
    homeMenu: document.querySelectorAll('.home-menu-item').length
  }));
  await page.evaluate(() => document.querySelector('.bge-item[data-equip="band"]').click());
  await sleep(450);
  const bandPage = await page.evaluate(() => ({
    gear: document.querySelectorAll('.gear-card').length, sb: document.querySelectorAll('.sb-card').length,
    back: !!document.querySelector('.train-back'), homeMenu: document.querySelectorAll('.home-menu-item').length
  }));
  check('D2 原器械专区迁至「练哪里」：3 个专区入口，拉力绳 10 基础 + 12 拓展仍可达',
    gear.entry.join(',') === 'none,dumbbell,band' && bandPage.gear === 10 && bandPage.sb === 12 && bandPage.back && bandPage.homeMenu === 0,
    { gear: gear.entry, bandPage });
  await page.evaluate(() => document.querySelector('.train-back').click());
  await sleep(350);
  const back4 = await page.evaluate(() => document.querySelectorAll('.home-menu-item').length);
  check('D2 从器械专区「返回首页」回到 4 项主菜单', back4 === 4, back4);

  /* ---------- E 移动端 390 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(350);
  const mob = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.home-menu-item'));
    const bottom = items.length ? Math.max.apply(null, items.map(x => x.getBoundingClientRect().bottom)) : 0;
    return {
      n: items.length, sw: document.documentElement.scrollWidth, iw: innerWidth,
      bottom: Math.round(bottom), vh: innerHeight,
      titles: items.map(x => (x.querySelector('.hmi-main b') || {}).textContent)
    };
  });
  check('E 移动端 390 无横向溢出、4 项一屏内可见',
    mob.n === 4 && mob.sw <= mob.iw + 1 && mob.bottom <= mob.vh,
    mob);
  await page.screenshot({ path: path.join(SHOTS, 'v470-home-mobile.png') });

  /* ---------- F 版本与 0 错误 ---------- */
  const meta = await page.evaluate(async () => {
    const ver = await (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json();
    const app = await (await fetch('js/app.js?t=' + Date.now(), { cache: 'no-store' })).text();
    const sw = await (await fetch('sw.js?t=' + Date.now(), { cache: 'no-store' })).text();
    return { ver, app: /const APP_VERSION = '4\.17\.0'/.test(app), sw: /const CACHE = 'fitfree-shell-v44'/.test(sw) && /const VERSION = '4\.17\.0'/.test(sw) };
  });
  check('F 版本 4.17.0 / fitfree-shell-v44，notes 4 条首条写主页 4 项与更新胶囊',
    meta.ver.version === '4.17.0' && meta.ver.cache === 'fitfree-shell-v44' && meta.app && meta.sw &&
    meta.ver.notes.length === 4 && /更新/.test(meta.ver.notes[0]) && /胶囊/.test(meta.ver.notes[0]) && /热身菜单/.test(meta.ver.notes[0]) && /初级/.test(meta.ver.notes[0]),
    { v: meta.ver.version, cache: meta.ver.cache, app: meta.app, sw: meta.sw });
  check('F 全程 0 控制台错误 / 0 页面异常', errs.length === 0, errs);

  const pass = results.filter(r => r.ok).length, fail = results.length - pass;
  console.log('===== v4.17.0 主页 4 项精简验证：' + pass + '/' + results.length + '（失败 ' + fail + '）=====');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e && e.stack || e); process.exit(1); });
