/* v4.7.0 左缘右滑「返回上一页」全局手势 端到端验证：
   A 基础：跟手胶囊 #edge-back 存在（「返回上一页」固定浮层）；从屏幕左缘右滑（触摸）越过阈值 → 返回上一页；拖动中胶囊跟手、达阈值 .ready、松手清理 .eb-drag
   B 防误触：从屏幕中间起滑 / 左缘纵向滑动 / 滑动距离不足 → 都不触发返回
   C 覆盖层与特殊页面：课程弹层一滑关闭；训练播放器首次滑暂停（提示再滑退出）、再滑退出；牛马一分钟游戏一滑关闭并回到办公室页；首页器械训练子页 → 回总览
   D 多级历史：home → plans → body 逐级回退到首页，首页再滑无动作
   E 桌面鼠标：左缘按住向右拖同样返回
   F 移动端 390：触摸滑动返回（阈值随屏宽 59px）、未达阈值不触发、胶囊不溢出屏幕
   G 版本 4.7.0 / fitfree-shell-v33、源码检查
   运行前提：仓库根目录起静态服务（run-with-server.js 8089），FIT_BASE 可覆盖地址 */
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

/* ---------- 合成触摸手势（走真实的 touchstart / touchmove / touchend 监听） ---------- */
const tStart = (page, x, y) => page.evaluate(({ x, y }) => {
  const t = new Touch({ identifier: 21, target: document.body, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
  const ev = new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] });
  return document.body.dispatchEvent(ev);
}, { x, y });
const tMove = (page, x, y) => page.evaluate(({ x, y }) => {
  const t = new Touch({ identifier: 21, target: document.body, clientX: x, clientY: y, pageX: x, pageY: y, screenX: x, screenY: y });
  const ev = new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [t], targetTouches: [t], changedTouches: [t] });
  const nc = document.body.dispatchEvent(ev);
  const el = document.getElementById('edge-back');
  return {
    nc, ready: el.classList.contains('ready'), drag: document.body.classList.contains('eb-drag'),
    op: parseFloat(el.style.opacity || '0'), tf: el.style.transform || ''
  };
}, { x, y });
const tEnd = (page) => page.evaluate(() => {
  const t = new Touch({ identifier: 21, target: document.body, clientX: 0, clientY: 0, pageX: 0, pageY: 0, screenX: 0, screenY: 0 });
  const ev = new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [t] });
  document.body.dispatchEvent(ev);
});

/* ---------- 页面状态快照 ---------- */
const snap = (page) => page.evaluate(() => {
  const act = document.querySelector('.tab-item.active');
  const pt = document.querySelector('[data-action="player-toggle"]');
  const el = document.getElementById('edge-back');
  return {
    tab: act ? act.getAttribute('data-view') : null,
    hub: !!document.querySelector('.hub-tile'),
    train: !!document.querySelector('.train-back'),
    sheet: document.getElementById('sheet-root').children.length > 0,
    modal: document.getElementById('modal-root').children.length > 0,
    player: !!document.getElementById('player'),
    pt: pt ? pt.getAttribute('aria-label') : '',
    og: !!document.querySelector('.og'),
    office: !!document.querySelector('.om-hero'),
    toast: (document.getElementById('toast') || {}).textContent || '',
    drag: document.body.classList.contains('eb-drag'),
    ready: !!(el && el.classList.contains('ready')),
    indOp: el ? el.style.opacity : ''
  };
});

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);

  /* ============ A 基础：左缘右滑返回上一页 ============ */
  const s0 = await snap(page);
  check('启动在首页总览（.hub-tile）', s0.tab === 'home' && s0.hub === true, { tab: s0.tab, hub: s0.hub });
  const ind = await page.evaluate(() => {
    const e = document.getElementById('edge-back');
    if (!e) return null;
    const cs = getComputedStyle(e);
    return { txt: e.textContent.replace(/\s+/g, ' ').trim(), pos: cs.position, pe: cs.pointerEvents, z: cs.zIndex, op: cs.opacity };
  });
  check('页面注入左缘「返回上一页」提示胶囊 #edge-back（fixed / 不拦点击 / 初始隐藏）',
    ind && ind.txt.indexOf('返回上一页') > -1 && ind.pos === 'fixed' && ind.pe === 'none' && ind.op === '0', ind);

  await page.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(120);
  const a0 = await snap(page);
  check('点底部「我的」→ 进入我的页', a0.tab === 'me');

  await tStart(page, 6, 450);
  const a1 = await tMove(page, 48, 452);   /* dx = 42 < 桌面阈值 96 */
  check('拖动中：胶囊跟手滑出（body.eb-drag、透明度 > 0、未达阈值 .ready = false、触摸移动被接管 preventDefault）',
    a1.drag === true && a1.op > 0 && a1.ready === false && a1.nc === false && /translate3d/.test(a1.tf), a1);
  const a2 = await tMove(page, 130, 452);  /* dx = 124 ≥ 96 */
  check('继续右移越过阈值：胶囊变强调色（.ready = true，透明度 ≈ 1）', a2.ready === true && a2.op >= 0.9, { ready: a2.ready, op: a2.op });
  await tEnd(page);
  await sleep(180);
  const a3 = await snap(page);
  check('松手 → 返回上一页（回到首页总览），拖拽状态清理（body 无 eb-drag、胶囊复位）',
    a3.tab === 'home' && a3.hub === true && a3.drag === false && a3.ready === false, { tab: a3.tab, hub: a3.hub, drag: a3.drag, ready: a3.ready });

  /* ============ B 防误触 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(100);
  await tStart(page, 300, 450); await tMove(page, 480, 452); await tEnd(page);
  await sleep(140);
  const b1 = await snap(page);
  check('从屏幕中间起滑（x=300 → 480）不触发返回，仍在我的页', b1.tab === 'me' && b1.drag === false, { tab: b1.tab, drag: b1.drag });

  await tStart(page, 6, 300);
  const b2m = await tMove(page, 12, 90);   /* 纵向为主：dy = -210 */
  await tEnd(page);
  await sleep(140);
  const b2 = await snap(page);
  check('左缘纵向滑动（dx=6 / dy=-210）不触发返回，且立即取消跟踪（.eb-drag / .ready 清理）',
    b2.tab === 'me' && b2m.drag === false && b2m.ready === false && b2.drag === false, { tab: b2.tab, mid: b2m.drag, ready: b2m.ready });

  await tStart(page, 6, 450);
  const b3m = await tMove(page, 60, 450);  /* dx = 54 < 96 */
  await tEnd(page);
  await sleep(140);
  const b3 = await snap(page);
  check('左缘滑动距离不足（dx=54 < 阈值 96）不触发返回，仍在我的页', b3.tab === 'me' && b3m.ready === false && b3.ready === false, { tab: b3.tab, ready: b3m.ready });

  /* ============ C1 弹层：课程弹层一滑关闭 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="plans"]').click());
  await sleep(140);
  await page.evaluate(() => document.querySelector('.plan-card .poster-card').click());
  await sleep(200);
  const c10 = await snap(page);
  check('跟练页点课程卡 → 打开课程弹层（#sheet-root 有内容）', c10.tab === 'plans' && c10.sheet === true, { sheet: c10.sheet });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(200);
  const c11 = await snap(page);
  check('弹层上左缘右滑 → 只关闭弹层，页面留在跟练课程页', c11.sheet === false && c11.tab === 'plans', { sheet: c11.sheet, tab: c11.tab });

  /* ============ C2 播放器：首次滑暂停，再滑退出 ============ */
  await page.evaluate(() => document.querySelector('.plan-card .poster-card').click());
  await sleep(200);
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="start-plan"]').click());
  await sleep(450);
  const c20 = await snap(page);
  check('课程弹层点「开始跟练」→ 全屏播放器打开（#player，按钮为「暂停」）', c20.player === true && c20.pt === '暂停', { player: c20.player, pt: c20.pt });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(220);
  const c21 = await snap(page);
  check('播放器第一次左缘右滑 → 暂停并提示「训练已暂停，再按一次返回退出训练」（播放器仍在）',
    c21.player === true && c21.pt === '继续' && /训练已暂停/.test(c21.toast), { player: c21.player, pt: c21.pt, toast: c21.toast });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(240);
  const c22 = await snap(page);
  check('播放器第二次左缘右滑 → 退出播放器，回到跟练课程页并提示未完成不计档案',
    c22.player === false && c22.tab === 'plans' && /已结束本次训练/.test(c22.toast), { player: c22.player, tab: c22.tab, toast: c22.toast });

  /* ============ C3 牛马一分钟游戏：一滑直接关闭 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(140);
  await page.evaluate(() => { const el = document.querySelector('.hub-link[data-view="office"]') || document.querySelector('[data-view="office"]'); el.click(); });
  await sleep(200);
  const c30 = await snap(page);
  await page.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(300);
  const c31 = await snap(page);
  check('首页点「上班也能练」进办公室页，点「开始」打开牛马一分钟全屏游戏（.og）',
    c30.office === true && c31.og === true, { office: c30.office, og: c31.og });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(280);
  const c32 = await snap(page);
  check('游戏里左缘右滑 → 关闭游戏回到办公室页（不会误触计分，也不用点 ✕）', c32.og === false && c32.office === true, { og: c32.og, office: c32.office });

  /* ============ C4 首页器械训练子页 → 回总览 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(140);
  await page.evaluate(() => document.querySelector('[data-action="home-train"]').click());
  await sleep(200);
  const c40 = await snap(page);
  check('首页点「进入训练页」→ 器械训练子页（.train-back 出现）', c40.train === true && c40.hub === false, { train: c40.train, hub: c40.hub });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const c41 = await snap(page);
  check('训练子页左缘右滑 → 回到首页交互式总览（.hub-tile 回来）', c41.train === false && c41.hub === true && c41.tab === 'home', { train: c41.train, hub: c41.hub });

  /* ============ D 多级历史：home ← plans ← body ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="plans"]').click());
  await sleep(120);
  await page.evaluate(() => document.querySelector('.tab-item[data-view="body"]').click());
  await sleep(140);
  const d0 = await snap(page);
  check('依次点底部「跟练」「练哪里」→ 当前在练哪里页', d0.tab === 'body');
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const d1 = await snap(page);
  check('第 1 次右滑 → 退回上一页「跟练」', d1.tab === 'plans', { tab: d1.tab });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const d2 = await snap(page);
  check('第 2 次右滑 → 退回首页总览', d2.tab === 'home' && d2.hub === true, { tab: d2.tab, hub: d2.hub });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const d3 = await snap(page);
  check('已在首页总览再右滑 → 无上一页可退，留在首页不报错', d3.tab === 'home' && d3.hub === true && d3.drag === false, { tab: d3.tab });

  /* ============ E 桌面鼠标：左缘按住右拖 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(120);
  await page.mouse.move(8, 460);
  await page.mouse.down();
  await page.mouse.move(70, 462, { steps: 4 });
  const e1 = await snap(page);
  await page.mouse.move(160, 462, { steps: 5 });
  const e2 = await snap(page);
  await page.mouse.up();
  await sleep(220);
  const e3 = await snap(page);
  check('鼠标在左边缘（x=8）按住向右拖：拖动中胶囊出现、越过阈值变 .ready，松手返回首页',
    e1.drag === true && e2.ready === true && e3.tab === 'home' && e3.hub === true && e3.drag === false,
    { drag: e1.drag, ready: e2.ready, tab: e3.tab });

  /* ============ F 移动端 390：触摸滑动 + 阈值随屏宽 ============ */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  pm.on('dialog', (d) => d.accept().catch(() => {}));
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(500);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(140);
  const f0 = await snap(pm);
  await tStart(pm, 6, 400);
  const f1 = await tMove(pm, 36, 400);   /* dx = 30 < 移动阈值 59 */
  await tEnd(pm);
  await sleep(160);
  const f2 = await snap(pm);
  check('移动端 390：左缘滑动 dx=30（未达阈值 59）不触发返回，胶囊不亮', f0.tab === 'me' && f2.tab === 'me' && f1.ready === false && f2.drag === false, { tab: f2.tab, ready: f1.ready });
  await tStart(pm, 6, 400);
  const f3 = await tMove(pm, 50, 402);   /* dx = 44 < 59 */
  const f4 = await tMove(pm, 96, 402);   /* dx = 90 ≥ 59 */
  const rect = await pm.evaluate(() => {
    const r = document.getElementById('edge-back').getBoundingClientRect();
    return { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), vw: innerWidth, vh: innerHeight, top: Math.round(r.top), bottom: Math.round(r.bottom), sw: document.documentElement.scrollWidth };
  });
  await pm.screenshot({ path: path.join(SHOTS, 'v470-gesture-mobile.png') });
  await tEnd(pm);
  await sleep(180);
  const f5 = await snap(pm);
  check('移动端 390：左缘右滑越过阈值（dx=44 → 90）→ 松手回到首页；胶囊整颗滑入屏幕（含箭头）且不撑破页面宽度',
    f3.ready === false && f4.ready === true && f5.tab === 'home' && f5.hub === true && rect.l >= 0 && rect.r <= rect.vw && rect.w > 60 && rect.top > 0 && rect.bottom < rect.vh && rect.sw <= rect.vw,
    { ready3: f3.ready, ready4: f4.ready, tab: f5.tab, rect });
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await pm.close();

  /* ============ G 版本 / 源码检查 ============ */
  const repo = process.env.FIT_REPO || path.join(__dirname, '..');
  const meta = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js', 'app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(repo, 'css', 'style.css'), 'utf8');
  check('版本 4.7.0 / 缓存 fitfree-shell-v33（app.js / sw.js / version.json 一致）',
    meta.version === '4.7.0' && meta.cache === 'fitfree-shell-v33' && /const CACHE = 'fitfree-shell-v33'/.test(swSrc) && /const VERSION = '4\.7\.0'/.test(swSrc) && /const APP_VERSION = '4\.7\.0'/.test(appSrc),
    { v: meta.version, c: meta.cache });
  check('源码就位：gestureBack / edgeBackInit / BACK 返回栈 / 启动调用 / #edge-back 样式 / 更新说明首条写明左缘右滑',
    /function gestureBack\(\)/.test(appSrc) && /function edgeBackInit\(\)/.test(appSrc) && /const BACK = \{ stack: \[\], busy: false \}/.test(appSrc) && /edgeBackInit\(\);/.test(appSrc) && /#edge-back \{/.test(cssSrc) && /左缘右滑/.test(meta.notes[0] || ''));
  check('notes 4 条，且旧版 v4.6.2 说明保留为后续条目', Array.isArray(meta.notes) && meta.notes.length === 4 && /v4\.6\.2/.test(meta.notes[3] || ''));
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.7.0 左缘右滑返回上一页：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
