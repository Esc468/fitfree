/* v4.19.0 拉伸卡片页 + 拉伸详情弹层 端到端验证：
   A 数据：FitStudio.relaxAll('stretch') 20 个拉伸 / relaxAll() 27 项，带部位信息
   B 桌面 1280 #relax：20 张可点击卡片（01–20 编号 + 部位 + 时长 + 看步骤），点开详情弹层（步骤 / 提示 / 感觉 / 看示范 / 跟练这一步）
   C 弹层联动：看示范 → 叠开动作详情 → 返回；跟练这一步 → 关弹层进播放器；部位卡片（含按摩）也可点开
   D 移动端 390：卡片页两列、无横向溢出、弹层按钮都在屏内
   E 版本 4.19.0 / fitfree-shell-v46 + 0 报错
   运行前提：仓库根目录起静态服务（127.0.0.1:8089） */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const REPO = path.resolve(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
const STRETCH_ORDER = ['颈部侧屈拉伸', '门框扩胸拉伸', '肩后侧跨胸拉伸', '侧腰拉伸', '弓步髋前侧拉伸', '猫牛式伸展', '婴儿式放松', '下犬式伸展', '仰卧脊柱扭转', '肱三头肌拉伸', '肱二头肌拉伸', '上斜方肌拉伸', '前臂屈肌拉伸', '前臂伸肌拉伸', '大腿前侧拉伸', '大腿后侧拉伸', '小腿靠墙拉伸', '仰卧「4 字」臀部拉伸', '蝴蝶式内收肌拉伸', '坐姿腿后侧拉伸'];

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const appSrc = fs.readFileSync(path.join(REPO, 'js/app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO, 'css/style.css'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(REPO, 'js/studio.js'), 'utf8');
  check('源码：studio.js 提供 relaxAll；app.js 含卡片页（rlXCardHTML / rlCardHTML / rlStretchDeckHTML / relaxSheetHTML / open-relax）；css 含 .rl-deck / .rl-xcard / .rls-',
    /function relaxAll\(kind\)/.test(studioSrc) && /relaxAll: relaxAll/.test(studioSrc) &&
    /function rlXCardHTML/.test(appSrc) && /function rlCardHTML/.test(appSrc) && /function rlStretchDeckHTML/.test(appSrc) && /function relaxSheetHTML/.test(appSrc) &&
    /case 'open-relax'/.test(appSrc) && /top\.type === 'relax'/.test(appSrc) &&
    /\.rl-deck \{/.test(cssSrc) && /\.rl-xcard \{/.test(cssSrc) && /\.rls-steps li \{/.test(cssSrc));

  /* ============ 桌面 1280 ============ */
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  await page.goto(ROOT + '#relax', { waitUntil: 'networkidle2' });
  await sleep(900);

  /* ============ A 数据 ============ */
  const data = await page.evaluate(() => {
    const S = window.FitStudio;
    const st = S.relaxAll('stretch'), all = S.relaxAll(), ms = S.relaxAll('massage');
    return {
      st: st.length, all: all.length, ms: ms.length,
      names: st.map((x) => x.name),
      hasArea: st.every((x) => !!x.area && !!x.areaName && !!x.areaTone && !!x.areaIcon),
      areas: Array.from(new Set(st.map((x) => x.areaName))),
      kindsOk: st.every((x) => x.kind === 'stretch') && ms.every((x) => x.kind === 'massage')
    };
  });
  check('FitStudio.relaxAll：20 个拉伸 / 27 项全部 / 7 个按摩，每个都带所属部位（名称 / 颜色 / 图标）',
    data.st === 20 && data.all === 27 && data.ms === 7 && data.hasArea && data.kindsOk && data.names.join('/') === STRETCH_ORDER.join('/') && data.areas.length === 7,
    { st: data.st, all: data.all, ms: data.ms, areas: data.areas });

  /* ============ B 桌面卡片页 ============ */
  const deck = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.rl-deck .rl-xcard'));
    const g = document.querySelector('.rl-deck');
    return {
      n: cards.length,
      nos: cards.map((c) => (c.querySelector('.rlx-no') || {}).textContent || ''),
      names: cards.map((c) => (c.querySelector('.rlx-name') || {}).textContent || ''),
      parts: cards.map((c) => (c.querySelector('.rlx-part') || {}).textContent || ''),
      secs: cards.map((c) => (c.querySelector('.rlx-sec') || {}).textContent || ''),
      gos: cards.map((c) => (c.querySelector('.rlx-go') || {}).textContent || ''),
      demos: cards.filter((c) => c.querySelector('.rlx-demo')).length,
      dogDemo: !!cards.find((c) => c.dataset.id === 'rl-back-dog').querySelector('.rlx-demo'),
      cols: g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0,
      head: (Array.from(document.querySelectorAll('.hub-sec-head h2')).find((h) => /20 个拉伸/.test(h.textContent)) || {}).textContent || '',
      openRelax: cards.filter((c) => c.dataset.action === 'open-relax').length,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('桌面 #relax：20 张拉伸卡片（01–20 编号、部位标签、时长、看步骤），名称顺序与数据一致，多列布局无溢出',
    deck.n === 20 && deck.openRelax === 20 && deck.nos[0] === '01' && deck.nos[19] === '20' && deck.names.join('/') === STRETCH_ORDER.join('/') &&
    deck.parts.every((p) => p && p.length >= 1) && deck.secs.every((s) => /秒/.test(s)) && deck.gos.every((s) => /看步骤/.test(s)) &&
    deck.cols >= 3 && /20 个拉伸/.test(deck.head) && deck.sw <= deck.iw + 1,
    { n: deck.n, cols: deck.cols, demos: deck.demos, head: deck.head, sw: deck.sw });
  check('带动态示范的拉伸卡标注「示范」（7 张，含下犬式伸展）', deck.demos === 7 && deck.dogDemo, { demos: deck.demos, dogDemo: deck.dogDemo });

  await page.screenshot({ path: path.join(SHOTS, 'v4150-rl-deck-desktop.png'), fullPage: false });

  /* 点第 1 张卡 → 详情弹层 */
  await page.evaluate(() => document.querySelector('.rl-deck .rl-xcard').click());
  await sleep(500);
  const sheet1 = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    if (!sh) return null;
    const cta = sh.querySelector('.sheet-cta');
    const btns = Array.from(sh.querySelectorAll('.sheet-cta .btn'));
    return {
      title: (sh.querySelector('.sheet-top .st-title') || {}).textContent || '',
      pill: (sh.querySelector('.sheet-top .pill') || {}).textContent || '',
      h2: (sh.querySelector('.rls-main h2') || {}).textContent || '',
      sub: (sh.querySelector('.rls-main p') || {}).textContent || '',
      tags: Array.from(sh.querySelectorAll('.rls-tag')).map((t) => t.textContent),
      steps: Array.from(sh.querySelectorAll('.rls-steps li')).map((l) => l.textContent),
      cues: Array.from(sh.querySelectorAll('.rls-cues li')).map((l) => l.textContent),
      feel: (sh.querySelector('.rls-feel') || {}).textContent || '',
      tip: !!sh.querySelector('.rls-tip'),
      ctaInfo: (cta.querySelector('.cta-info b') || {}).textContent || '',
      btns: btns.map((b) => b.textContent),
      primary: !!cta.querySelector('.btn-primary[data-action="relax-item-start"]'),
      demo: !!cta.querySelector('[data-action="open-ex"]'),
      bodyOverflow: document.body.style.overflow
    };
  });
  check('点第 1 张卡「颈部侧屈拉伸」→ 弹出拉伸详情：标题 / 时长 / 部位标签 / 3 步做法 / 2 条提示 / 做到位的感觉 / 看示范与跟练按钮',
    sheet1 && sheet1.title === '拉伸详情' && /30 秒/.test(sheet1.pill) && sheet1.h2 === '颈部侧屈拉伸' && /颈侧/.test(sheet1.sub) &&
    sheet1.tags.join('|').indexOf('拉伸') === 0 && sheet1.tags.join('|').indexOf('颈部') > -1 && /动态示范/.test(sheet1.tags.join('|')) &&
    sheet1.steps.length === 3 && sheet1.cues.length === 2 && /颈侧到肩上有温热拉伸感/.test(sheet1.feel) && sheet1.tip &&
    sheet1.primary && /跟练这一步/.test(sheet1.btns.join('|')) && sheet1.demo && /看示范/.test(sheet1.btns.join('|')) && sheet1.bodyOverflow === 'hidden',
    sheet1 && { title: sheet1.title, h2: sheet1.h2, steps: sheet1.steps.length, cues: sheet1.cues.length, btns: sheet1.btns, tags: sheet1.tags });

  /* ============ C 弹层联动 ============ */
  await page.evaluate(() => document.querySelector('#sheet-root .sheet-cta [data-action="open-ex"]').click());
  await sleep(600);
  const exSheet = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    return {
      n: document.querySelectorAll('#sheet-root .sheet').length,
      exHero: (sh.querySelector('.ex-hero h2') || {}).textContent || '',
      title: (sh.querySelector('.sheet-top .st-title') || {}).textContent || '',
      demo: !!sh.querySelector('.ex-demo-sec, .demo-card')
    };
  });
  check('详情里点「看示范」→ 叠开动作详情弹层（带动态示范，标题不再是拉伸详情）',
    exSheet.n === 1 && exSheet.exHero.length >= 2 && exSheet.title !== '拉伸详情' && exSheet.demo, exSheet);
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="sheet-back"]').click());
  await sleep(450);
  const back1 = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    return sh ? { h2: (sh.querySelector('.rls-main h2') || {}).textContent || '', title: (sh.querySelector('.sheet-top .st-title') || {}).textContent || '' } : null;
  });
  check('动作详情点返回 → 回到「颈部侧屈拉伸」拉伸详情弹层', back1 && back1.h2 === '颈部侧屈拉伸' && back1.title === '拉伸详情', back1);
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="sheet-back"]').click());
  await sleep(400);
  check('再点返回 → 弹层关闭，回到拉伸按摩馆卡片页', await page.evaluate(() => !document.querySelector('#sheet-root .sheet') && document.querySelectorAll('.rl-deck .rl-xcard').length === 20), null);

  /* 点「下犬式伸展」卡片 → 跟练这一步 → 播放器 */
  await page.evaluate(() => document.querySelector('.rl-deck .rl-xcard[data-id="rl-back-dog"]').click());
  await sleep(500);
  const dogSheet = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    return sh ? { h2: (sh.querySelector('.rls-main h2') || {}).textContent || '', steps: sh.querySelectorAll('.rls-steps li').length, demo: !!sh.querySelector('.sheet-cta [data-action="open-ex"]') } : null;
  });
  await page.evaluate(() => document.querySelector('#sheet-root .sheet-cta [data-action="relax-item-start"]').click());
  await sleep(800);
  const play = await page.evaluate(() => ({
    player: !!document.querySelector('#player'),
    sheetGone: !document.querySelector('#sheet-root .sheet'),
    title: (document.querySelector('.pt-title b') || {}).textContent || '',
    name: (document.querySelector('.player-name') || {}).textContent || ''
  }));
  check('点「下犬式伸展」卡片→跟练这一步：弹层关闭并进入播放器「拉伸按摩 · 下犬式伸展」，第一步同名',
    dogSheet && dogSheet.h2 === '下犬式伸展' && dogSheet.steps === 3 && dogSheet.demo && play.player && play.sheetGone && /拉伸按摩 · 下犬式伸展/.test(play.title) && play.name === '下犬式伸展',
    { dogSheet, play });
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(500);

  /* 部位分区卡片（按摩）也可点开 */
  await page.evaluate(() => { const t = Array.from(document.querySelectorAll('.rl-tab')).find((x) => x.dataset.val === 'legs'); if (t) t.click(); });
  await sleep(600);
  const legs = await page.evaluate(() => ({
    cards: document.querySelectorAll('.rl-card').length,
    openable: document.querySelectorAll('.rl-card[data-action="open-relax"]').length,
    kinds: Array.from(document.querySelectorAll('.rl-card .rl-kind')).map((x) => x.textContent),
    mini: Array.from(document.querySelectorAll('.rl-card .rl-mini')).map((x) => x.textContent),
    active: (document.querySelector('.rl-tab.active b') || {}).textContent || ''
  }));
  await page.evaluate(() => document.querySelector('.rl-card.massage').click());
  await sleep(500);
  const msSheet = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    return sh ? {
      title: (sh.querySelector('.sheet-top .st-title') || {}).textContent || '',
      h2: (sh.querySelector('.rls-main h2') || {}).textContent || '',
      massKind: !!sh.querySelector('.rls-tag.kind.massage'),
      demo: !!sh.querySelector('.sheet-cta [data-action="open-ex"]'),
      steps: sh.querySelectorAll('.rls-steps li').length,
      cta: !!sh.querySelector('.sheet-cta [data-action="relax-item-start"]')
    } : null;
  });
  check('部位分区也改成可点击卡：腿部 7 张都可点，点按摩卡弹出「自我按摩详情」（含步骤 / 跟练这一步，无看示范按钮）',
    legs.active === '腿部' && legs.cards === 7 && legs.openable === 7 && legs.kinds.filter((k) => k === '自我按摩').length === 1 &&
    legs.mini.every((m) => /步 · \d+ 个提示/.test(m)) && msSheet && msSheet.title === '自我按摩详情' && msSheet.h2 === '小腿揉捏放松' && msSheet.massKind && !msSheet.demo && msSheet.steps >= 3 && msSheet.cta,
    { legs: { cards: legs.cards, openable: legs.openable, mini: legs.mini.slice(0, 2) }, msSheet });
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="sheet-back"]').click());
  await sleep(400);
  check('关闭按摩详情后仍停留在腿部（状态保持）', await page.evaluate(() => (document.querySelector('.rl-tab.active b') || {}).textContent === '腿部' && !document.querySelector('#sheet-root .sheet')), null);

  /* ============ D 移动端 390 ============ */
  const mp = await browser.newPage();
  await mp.setBypassServiceWorker(true);
  const merrs = [];
  mp.on('pageerror', (e) => merrs.push('pageerror: ' + e.message));
  mp.on('console', (m) => { if (m.type() === 'error') merrs.push('console: ' + m.text()); });
  await mp.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await mp.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(500);
  await mp.goto(ROOT + '#relax', { waitUntil: 'networkidle2' });
  await sleep(800);
  const mdeck = await mp.evaluate(() => {
    const g = document.querySelector('.rl-deck');
    const cards = Array.from(document.querySelectorAll('.rl-deck .rl-xcard'));
    return {
      n: cards.length,
      cols: g ? getComputedStyle(g).gridTemplateColumns.split(' ').length : 0,
      minH: Math.min.apply(null, cards.map((c) => Math.round(c.getBoundingClientRect().height))),
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('移动端 390：20 张拉伸卡两列排布，无横向溢出，卡片高度足够好点', mdeck.n === 20 && mdeck.cols === 2 && mdeck.minH >= 70 && mdeck.sw <= mdeck.iw + 1, mdeck);
  await mp.evaluate(() => document.querySelector('.rl-deck').scrollIntoView({ block: 'start' }));
  await sleep(400);
  await mp.screenshot({ path: path.join(SHOTS, 'v4150-m-rl-deck.png') });
  await mp.evaluate(() => document.querySelectorAll('.rl-deck .rl-xcard')[7].click());
  await sleep(600);
  const msheet = await mp.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    if (!sh) return null;
    const btns = Array.from(sh.querySelectorAll('.sheet-cta .btn'));
    const vw = window.innerWidth, vh = window.innerHeight;
    return {
      h2: (sh.querySelector('.rls-main h2') || {}).textContent || '',
      steps: sh.querySelectorAll('.rls-steps li').length,
      btns: btns.map((b) => b.textContent),
      inView: btns.every((b) => { const r = b.getBoundingClientRect(); return r.left >= -1 && r.right <= vw + 1 && r.bottom <= vh + 1 && r.height >= 30; }),
      sheetSw: sh.scrollWidth, panelW: Math.round(sh.querySelector('.sheet-panel').getBoundingClientRect().width), vw
    };
  });
  await mp.screenshot({ path: path.join(SHOTS, 'v4150-m-rl-sheet.png') });
  check('移动端点第 8 张卡「下犬式伸展」→ 详情弹层铺满屏宽、步骤与按钮都在屏内（看示范 + 跟练这一步可点）',
    msheet && msheet.h2 === '下犬式伸展' && msheet.steps === 3 && msheet.btns.length === 2 && msheet.inView && msheet.panelW <= msheet.vw + 1,
    msheet);
  await mp.close();

  /* ============ E 版本 ============ */
  const ver = await page.evaluate(async () => {
    const meta = await (await fetch('version.json?t=' + Date.now())).json();
    const src = await (await fetch('js/app.js?t=' + Date.now())).text();
    const mm = src.match(/const APP_VERSION = '([^']+)'/);
    return { meta, appVer: mm ? mm[1] : '' };
  });
  const swSrc = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  check('版本 4.19.0 / 缓存 fitfree-shell-v46；更新说明 4 条、含 20 个拉伸卡片页与顶部更新胶囊',
    ver.meta.version === '4.19.0' && ver.meta.cache === 'fitfree-shell-v46' && ver.appVer === '4.19.0' &&
    /const CACHE = 'fitfree-shell-v46'/.test(swSrc) && /const VERSION = '4\.19\.0'/.test(swSrc) &&
    Array.isArray(ver.meta.notes) && ver.meta.notes.length === 4 && /20 个拉伸/.test(ver.meta.notes.join(' ')) && /卡片/.test(ver.meta.notes.join(' ')) && /更新/.test(ver.meta.notes[0]) && /胶囊/.test(ver.meta.notes[0]),
    { v: ver.meta.version, c: ver.meta.cache, appVer: ver.appVer, note: (ver.meta.notes || [])[0].slice(0, 36) });

  const allErrs = errs.concat(merrs);
  check('全程 0 页面异常 / 控制台错误', allErrs.length === 0, allErrs.slice(0, 4));

  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log('\n===== v4.19.0 拉伸卡片页 + 详情弹层：' + passed + ' 通过 / ' + (results.length - passed) + ' 失败 =====');
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
