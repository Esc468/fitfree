/* 饮食搭配 + 新版本推送 + 一键更新（含 _u 清理）端到端验证 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

  /* ================= A. 数据 + 桌面端饮食页 ================= */
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1280, height: 950 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(900);

  const data = await page.evaluate(() => {
    const D = window.FIT_DIET;
    if (!D) return { ok: false };
    const bad = [];
    const menus = [];
    Object.keys(D.menus).forEach((g) => D.menus[g].forEach((m) => {
      let k = 0, p = 0, meals = 0;
      m.meals.forEach((meal) => {
        meals++;
        if (!meal.name || !meal.dishes || !meal.dishes.length) bad.push(m.id + ':' + meal.name);
        meal.dishes.forEach((d) => {
          if (!d.n || typeof d.k !== 'number' || typeof d.g !== 'number') bad.push(m.id + ':' + d.n);
          k += d.k; p += d.g;
        });
      });
      menus.push({ id: m.id, goal: g, meals, kcal: k, protein: Math.round(p) });
      if (!m.title || !m.desc || meals < 4) bad.push(m.id + ':menu');
    }));
    D.dishes.forEach((d) => { if (!d.name || !d.unit || !d.note || typeof d.k !== 'number' || typeof d.g !== 'number') bad.push('dish:' + d.id); });
    return {
      ok: true, bad, menus, dishes: D.dishes.length, cats: D.cats.map((c) => c.key),
      myths: D.myths.length, outings: D.outings.length, timing: D.timing.length,
      tips: D.gainTips.length, shop: D.shopping.length, combos: D.combos.length,
      hand: D.hand.length, habits: D.habits.length, goals: Object.keys(D.goals)
    };
  });
  check('饮食数据完整：8 套餐单 / 38 种菜品 / 10 误区 / 5 场景 / 4 训练时机', data.ok && data.bad.length === 0 && data.menus.length === 8 && data.dishes === 38 && data.myths === 10 && data.outings === 5 && data.timing === 4 && data.tips === 6 && data.shop === 5 && data.combos === 5 && data.hand === 4 && data.habits === 6 && data.goals.join() === 'lose,maintain,gain', { bad: data.bad, menus: data.menus.map((m) => m.id + ':' + m.kcal + '/' + m.protein) });
  check('8 套餐单热量合理（减脂 1420–1560、维持 1650–1850、增肌 2250–2600）', data.menus.every((m) => m.goal === 'lose' ? (m.kcal >= 1420 && m.kcal <= 1560) : m.goal === 'maintain' ? (m.kcal >= 1650 && m.kcal <= 1850) : (m.kcal >= 2250 && m.kcal <= 2600)), data.menus);

  const home = await page.evaluate(() => {
    const t = document.querySelector('.home-diet');
    return { has: !!t, text: t ? t.textContent : '' };
  });
  check('首页出现「今天吃什么」入口并显示每日目标', home.has && /减脂餐 · /.test(home.text) && /每日 1460 千卡 · 蛋白 96g/.test(home.text), home.text.slice(0, 60));

  await page.evaluate(() => document.querySelector('.home-diet').click());
  await sleep(650);
  const diet = await page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    return {
      active: (q('.subtabs button.active') || {}).textContent,
      kcal: (q('.dh-kcal b') || {}).textContent,
      macros: Array.from(document.querySelectorAll('.dh-m b')).map((e) => e.textContent),
      goals: document.querySelectorAll('.diet-goal').length,
      activeGoal: (q('.diet-goal.active b') || {}).textContent,
      principle: (q('.diet-principle h3') || {}).textContent,
      points: document.querySelectorAll('.dp-point').length,
      dos: document.querySelectorAll('.dp-do li').length,
      avoids: document.querySelectorAll('.dp-avoid li').length,
      meals: Array.from(document.querySelectorAll('.dmenu-meal-head b')).map((e) => e.textContent),
      dishRows: document.querySelectorAll('.dmenu-meal li').length,
      hand: document.querySelectorAll('.diet-hand-tile').length,
      split: document.querySelectorAll('.diet-split-item').length,
      habits: document.querySelectorAll('.diet-habit').length,
      combos: document.querySelectorAll('.diet-combo').length,
      dishes: document.querySelectorAll('.diet-dish').length,
      mythCount: document.querySelectorAll('.diet-myth').length,
      outings: document.querySelectorAll('.diet-out-card').length,
      timing: document.querySelectorAll('.dt-row').length,
      tips: document.querySelectorAll('.diet-tip').length,
      shop: document.querySelectorAll('.ds-group').length,
      disclaimer: (q('.diet-disclaimer') || {}).textContent || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  check('默认按身体数据算出减脂目标：1460 千卡 / 蛋白 96g / 碳水 148g / 脂肪 54g', diet.active === '饮食' && diet.kcal === '1460' && diet.macros.join() === '96g,148g,54g,1460kcal' && diet.activeGoal === '减脂餐', { kcal: diet.kcal, macros: diet.macros });
  check('减脂原则卡：4 条原则 + 照着做 / 别这样做', /减脂不是饿肚子/.test(diet.principle || '') && diet.points === 4 && diet.dos >= 3 && diet.avoids >= 3, { principle: diet.principle });
  check('减脂餐单首套 4 餐 × 菜品行 + 按目标换算份量', diet.meals.join() === '早餐,午餐,加餐,晚餐' && diet.dishRows >= 12, { meals: diet.meals, dishRows: diet.dishRows });
  check('页面模块齐全：手测 4 / 餐次 4 / 习惯 6 / 搭餐 5 / 菜品 38 / 误区 10 / 外食 5 / 时机 4 / 增肌 6 / 采购 5', diet.hand === 4 && diet.split === 4 && diet.habits === 6 && diet.combos === 5 && diet.dishes === 38 && diet.mythCount === 10 && diet.outings === 5 && diet.timing === 4 && diet.tips === 6 && diet.shop === 5, { diet });
  check('页面带营养科普免责声明，无横向溢出', /不能替代医生或注册营养师/.test(diet.disclaimer) && diet.overflow <= 1, { overflow: diet.overflow });

  /* 换一套 + 目标切换 + 菜品筛选 + 误区展开（默认餐单按日期轮换，断言用菜单表反推，避免日期相关） */
  const beforeMenu = await page.evaluate(() => (document.querySelector('.dmenu-top h3') || {}).textContent);
  await page.evaluate(() => document.querySelector('[data-action="diet-shuffle"]').click());
  await sleep(350);
  const shuf = await page.evaluate((prevTitle) => {
    const list = window.FIT_DIET.menus.lose;
    const title = (document.querySelector('.dmenu-top h3') || {}).textContent;
    const tag = (document.querySelector('.dmenu-top .tag') || {}).textContent || '';
    const prevIdx = list.findIndex((m) => m.title === prevTitle);
    const idx = list.findIndex((m) => m.title === title);
    return { title, tag, prevIdx, idx, expectIdx: prevIdx >= 0 ? (prevIdx + 1) % list.length : -1, n: list.length };
  }, beforeMenu);
  check('「换一套」切到下一套减脂餐并标记对应套数', shuf.prevIdx >= 0 && shuf.idx === shuf.expectIdx && shuf.tag.indexOf('第 ' + (shuf.idx + 1) + ' 套') >= 0 && /减脂餐/.test(shuf.tag), shuf);

  await page.evaluate(() => document.querySelector('.diet-goal[data-goal="gain"]').click());
  await sleep(400);
  const gain = await page.evaluate(() => ({
    known: window.FIT_DIET.menus.gain.some((m) => m.title === ((document.querySelector('.dmenu-top h3') || {}).textContent || '')),
    kcal: (document.querySelector('.dh-kcal b') || {}).textContent,
    macros: Array.from(document.querySelectorAll('.dh-m b')).map((e) => e.textContent),
    title: (document.querySelector('.dmenu-top h3') || {}).textContent,
    meals: document.querySelectorAll('.dmenu-meal').length,
    warn: !!document.querySelector('.dh-warn'),
    activeGoal: (document.querySelector('.diet-goal.active b') || {}).textContent,
    principle: (document.querySelector('.diet-principle h3') || {}).textContent
  }));
  check('切到增肌餐：目标 2010 千卡 / 蛋白 108g，5 餐，提示与身体数据目标不同', gain.kcal === '2010' && gain.macros.join() === '108g,273g,54g,2010kcal' && gain.known && gain.meals === 5 && gain.warn && gain.activeGoal === '增肌餐' && /增肌/.test(gain.principle || ''), gain);

  await page.evaluate(() => document.querySelector('.diet-goal[data-goal="maintain"]').click());
  await sleep(400);
  const maintain = await page.evaluate(() => ({ kcal: (document.querySelector('.dh-kcal b') || {}).textContent, protein: (document.querySelector('.dh-m b') || {}).textContent, title: (document.querySelector('.dmenu-top h3') || {}).textContent }));
  check('切到均衡餐：1830 千卡 / 蛋白 72g，餐单切换为均衡餐', maintain.kcal === '1830' && maintain.protein === '72g' && ['均衡家常版', '外食友好版'].indexOf(maintain.title) >= 0, maintain);

  await page.evaluate(() => document.querySelector('.diet-goal[data-goal="lose"]').click());
  await sleep(350);
  const cats = {};
  for (const key of ['protein', 'staple', 'veg', 'snack', 'out', 'drink', 'all']) {
    await page.evaluate((k) => document.querySelector('.diet-cat[data-cat="' + k + '"], [data-action="diet-cat"][data-cat="' + k + '"]').click(), key);
    await sleep(240);
    cats[key] = await page.evaluate(() => document.querySelectorAll('.diet-dish').length);
  }
  check('菜品库分类筛选：高蛋白 11 / 主食 8 / 蔬菜 6 / 加餐 6 / 外食 5 / 饮品 2 / 全部 38', cats.protein === 11 && cats.staple === 8 && cats.veg === 6 && cats.snack === 6 && cats.out === 5 && cats.drink === 2 && cats.all === 38, cats);

  const myth = await page.evaluate(() => {
    const m = document.querySelector('.diet-myth');
    const s = m.querySelector('summary');
    s.click();
    return { open: m.hasAttribute('open'), q: s.textContent, a: m.querySelector('p').textContent };
  });
  check('饮食误区可点开查看答案', myth.open && /不吃主食/.test(myth.q || '') && /水分和糖原/.test(myth.a || ''), { open: myth.open });

  /* 与身体数据联动：改体重 70kg → 目标随之变化 */
  await page.evaluate(() => document.querySelector('.subtabs [data-tab="calc"]').click());
  await sleep(450);
  await page.evaluate(() => {
    const inp = document.querySelector('#calc-weight');
    inp.value = '70';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(350);
  await page.evaluate(() => document.querySelector('.subtabs [data-tab="diet"]').click());
  await sleep(450);
  const linked = await page.evaluate(() => ({ kcal: (document.querySelector('.dh-kcal b') || {}).textContent, sub: (document.querySelector('.dh-sub') || {}).textContent }));
  check('身体数据改为 70kg 后，饮食目标自动升到 1570 千卡', linked.kcal === '1570' && /70kg/.test(linked.sub || ''), linked);
  /* 恢复 60kg + 清掉手动选套餐，回到今日推荐 */
  await page.evaluate(() => document.querySelector('.subtabs [data-tab="calc"]').click());
  await sleep(350);
  await page.evaluate(() => {
    const inp = document.querySelector('#calc-weight');
    inp.value = '60';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await sleep(250);
  await page.evaluate(() => { location.hash = '#home'; });
  await sleep(400);
  await page.evaluate(() => { location.hash = '#knowledge/diet'; });
  await sleep(600);
  check('深链 #knowledge/diet 直接进入饮食页', await page.evaluate(() => (document.querySelector('.subtabs button.active') || {}).textContent === '饮食' && !!document.querySelector('.diet-hero')));
  check('A 流程无控制台错误', errs.length === 0, errs.slice(0, 3));

  /* ================= B. 新版本推送 + 一键更新 ================= */
  const ctxB = await browser.createBrowserContext();
  const pb = await ctxB.newPage();
  const errsB = [];
  pb.on('pageerror', (e) => errsB.push('pageerror: ' + e.message));
  pb.on('console', (m) => { if (m.type() === 'error') errsB.push('console: ' + m.text()); });
  await pb.evaluateOnNewDocument(() => {
    window.__notifs = [];
    window.__perm = 'default';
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
        window.__notifs.push({ title: title, opts: opts || {} });
        return Promise.resolve();
      };
    } catch (e) { window.__stubErr2 = String(e); }
  });
  await pb.setBypassServiceWorker(true);   /* 旁路 SW 才能用请求拦截模拟线上新版本 */
  await pb.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pb.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1800);
  const swReady = await pb.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { reg: !!reg };
  });
  check('测试页已注册 Service Worker（旁路接管以便模拟线上新版本）', swReady.reg, swReady);

  const before = await pb.evaluate(() => ({
    text: (document.querySelector('.up-push') || {}).textContent || '',
    chip: (document.querySelector('.up-push .chip') || {}).textContent || '',
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check('「我的」版本卡出现「新版本推送」开关，390 宽无溢出', /新版本推送/.test(before.text) && before.chip === '开启推送' && before.overflow <= 1, before);

  /* 允许通知 → 点开启推送 */
  await pb.evaluate(() => { window.__perm = 'granted'; });
  await pb.evaluate(() => document.querySelector('[data-action="toggle-update-push"]').click());
  await sleep(450);
  const on = await pb.evaluate(() => ({
    chip: (document.querySelector('.up-push .chip') || {}).textContent || '',
    active: (document.querySelector('.up-push .chip') || {}).classList ? document.querySelector('.up-push .chip').classList.contains('active') : false,
    text: (document.querySelector('.up-push') || {}).textContent || '',
    saved: localStorage.getItem('fitfree.v1:updatePush')
  }));
  check('开启推送 → 开关变为「关闭」并持久化', on.chip === '关闭' && on.active && /已开启/.test(on.text) && on.saved === '1', on);

  /* 拦截 version.json 模拟 9.9.9；阻止启动自动应用 */
  await pb.setRequestInterception(true);
  pb.on('request', (req) => {
    if (req.url().indexOf('version.json') >= 0) {
      req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ version: '9.9.9', notes: ['热更新推送实测：v9.9.9 已发布'] }) });
    } else req.continue();
  });
  await pb.evaluate(() => sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())));
  await pb.evaluate(() => document.querySelector('[data-action="check-update"]').click());
  await sleep(1600);
  const pushed = await pb.evaluate(() => ({
    notifs: window.__notifs || [],
    bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '',
    card: (document.querySelector('.update-card') || {}).textContent || '',
    hasApply: !!document.querySelector('.update-card [data-action="apply-update"]'),
    chip: (document.querySelector('.up-push .chip') || {}).textContent || ''
  }));
  check('发现新版本 → 弹出系统推送通知（标题含版本号 + 更新说明 + 点击更新）', pushed.notifs.length === 1 && /自在练有新版本 v9\.9\.9/.test(pushed.notifs[0].title) && /热更新推送实测/.test(pushed.notifs[0].opts.body || '') && /一键更新/.test(pushed.notifs[0].opts.body || '') && pushed.notifs[0].opts.tag === 'fitfree-update', pushed.notifs);
  check('同时出现应用内浮条 + 版本卡「一键更新」按钮', /发现新版本 v9\.9\.9/.test(pushed.bar) && /发现新版本 v9\.9\.9/.test(pushed.card) && pushed.hasApply, { bar: pushed.bar.slice(0, 40) });

  /* 一键更新：无 waiting SW → 清缓存 + 带 _u 重载 → 启动时清理 URL */
  const navP = new Promise((resolve) => {
    let n = 0;
    const h = () => { n++; };
    pb.on('framenavigated', h);
    setTimeout(() => resolve(n), 3200);
  });
  await pb.evaluate(() => document.querySelector('#update-bar-root [data-action="apply-update"]').click());
  const navN = await navP;
  await sleep(500);
  const afterReload = await pb.evaluate(() => ({
    url: location.href, search: location.search, hash: location.hash,
    alive: !!document.querySelector('#view .update-card') || !!document.querySelector('#view .profile-card'),
    tried: sessionStorage.getItem('fitfree.autoUpdate'),
    version: (document.querySelector('.update-card .ic-main b') || {}).textContent || ''
  }));
  check('点「一键更新」→ 立即重载一次并清理 _u 参数，页面正常', navN === 2 && afterReload.search === '' && !/_u=/.test(afterReload.url) && afterReload.hash === '#me' && afterReload.alive && /v\d+\.\d+\.\d+/.test(afterReload.version || ''), { navN, afterReload });
  await sleep(1800);
  const barAgain = await pb.evaluate(() => ({ bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '', tried: sessionStorage.getItem('fitfree.autoUpdate') }));
  check('重载后新版本仍在（60 秒防循环生效，不会无限刷新）', /发现新版本 v9\.9\.9/.test(barAgain.bar || ''), barAgain);

  /* 撤掉模拟新版本，恢复正常站点 */
  await pb.setRequestInterception(false);
  await pb.removeAllListeners('request');
  await pb.reload({ waitUntil: 'networkidle2' });
  await sleep(1800);

  /* 关闭推送 */
  await pb.evaluate(() => document.querySelector('[data-action="toggle-update-push"]').click());
  await sleep(350);
  const off = await pb.evaluate(() => ({ chip: (document.querySelector('.up-push .chip') || {}).textContent || '', saved: localStorage.getItem('fitfree.v1:updatePush'), text: (document.querySelector('.up-push') || {}).textContent || '' }));
  check('关闭推送 → 开关恢复「开启推送」，持久化为 0', off.chip === '开启推送' && off.saved === '0' && /未开启|开启后/.test(off.text), off);

  /* 断网提示 */
  await pb.setOfflineMode(true);
  await pb.evaluate(() => document.querySelector('.update-card [data-action="check-update"]').click());
  await sleep(900);
  const offline = await pb.evaluate(() => ({ card: (document.querySelector('.update-card .ic-main p') || {}).textContent || '', toast: (document.querySelector('#toast') || {}).textContent || '', bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '' }));
  check('断网时检查更新：明确提示没有网络，不误报已是最新', /当前没有网络/.test(offline.card) && (/没有网络/.test(offline.toast) || /联网/.test(offline.toast)), offline.toast ? { card: offline.card.slice(0, 30), toast: offline.toast } : offline);
  await pb.setOfflineMode(false);
  check('B 流程无控制台错误', errsB.length === 0, errsB.slice(0, 3));
  await ctxB.close();

  /* ================= C. 移动端 390 宽：首页 / 饮食页 / 我的 ================= */
  const ctxC = await browser.createBrowserContext();
  const pc = await ctxC.newPage();
  const errsC = [];
  pc.on('pageerror', (e) => errsC.push('pageerror: ' + e.message));
  pc.on('console', (m) => { if (m.type() === 'error') errsC.push('console: ' + m.text()); });
  await pc.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pc.goto(ROOT + '#knowledge/diet', { waitUntil: 'networkidle2' });
  await sleep(900);
  const mobile = await pc.evaluate(() => {
    const tabs = document.querySelector('.subtabs').getBoundingClientRect();
    const btns = Array.from(document.querySelectorAll('.subtabs button')).map((e) => e.getBoundingClientRect());
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      tabsIn: tabs.left >= 0 && tabs.right <= window.innerWidth + 0.5,
      btnsIn: btns.every((r) => r.left >= 0 && r.right <= window.innerWidth + 0.5 && r.height >= 40),
      tabRows: new Set(btns.map((r) => Math.round(r.top))).size,
      kcal: (document.querySelector('.dh-kcal b') || {}).textContent,
      heroIn: document.querySelector('.diet-hero').getBoundingClientRect().right <= window.innerWidth + 0.5,
      dishIn: document.querySelector('.diet-dish').getBoundingClientRect().right <= window.innerWidth + 0.5,
      mealIn: document.querySelector('.dmenu-meal').getBoundingClientRect().right <= window.innerWidth + 0.5,
      goalTexts: Array.from(document.querySelectorAll('.diet-goal span')).map((e) => ({ t: e.textContent, h: Math.round(e.getBoundingClientRect().height) }))
    };
  });
  check('移动端饮食页：4 个标签同排、触控高度 ≥ 40、无横向溢出', mobile.overflow <= 1 && mobile.tabsIn && mobile.btnsIn && mobile.tabRows === 1 && mobile.heroIn && mobile.dishIn && mobile.mealIn && mobile.kcal === '1460', mobile);
  check('移动端目标卡副标题不出现单字折行（每项 ≤ 2 行）', mobile.goalTexts.every((g) => g.h <= 32), mobile.goalTexts);
  /* 移动端点按：换一套 / 目标 / 菜品筛选 / 强调展开 */
  await pc.evaluate(() => document.querySelector('[data-action="diet-shuffle"]').click());
  await sleep(300);
  await pc.evaluate(() => document.querySelector('.diet-goal[data-goal="gain"]').click());
  await sleep(350);
  await pc.evaluate(() => document.querySelector('[data-action="diet-cat"][data-cat="veg"]').click());
  await sleep(300);
  const tapped = await pc.evaluate(() => ({
    title: (document.querySelector('.dmenu-top h3') || {}).textContent,
    known: window.FIT_DIET.menus.gain.some((m) => m.title === ((document.querySelector('.dmenu-top h3') || {}).textContent || '')),
    dishes: document.querySelectorAll('.diet-dish').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check('移动端触控操作正常（换套餐 / 切增肌 / 选蔬菜）且仍无溢出', tapped.known && tapped.dishes === 6 && tapped.overflow <= 1, tapped);
  await pc.evaluate(() => { location.hash = '#home'; });
  await sleep(500);
  const mhome = await pc.evaluate(() => ({ overflow: document.documentElement.scrollWidth - window.innerWidth, teaser: !!document.querySelector('.home-diet') }));
  check('移动端首页「今天吃什么」入口正常且无溢出', mhome.teaser && mhome.overflow <= 1, mhome);
  check('C 流程无控制台错误', errsC.length === 0, errsC.slice(0, 3));
  await ctxC.close();

  const failed = results.filter((r) => !r.ok);
  console.log('\n合计 ' + (results.length - failed.length) + '/' + results.length + ' 通过' + (failed.length ? '，失败：' + failed.map((f) => f.name).join('；') : ''));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})();
