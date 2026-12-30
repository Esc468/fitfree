/* v4.14.0 全屏沉浸 + 边缘内滑返回（无返回按钮）端到端验证：
   A 全屏沉浸 UI：页面里没有任何返回按钮 / 浮层胶囊（#edge-back 不存在）；更新提示条改为占位下压（body.has-update）；
      底部导航贴底整条 dock（左右贴边、与屏幕底边齐平）；内容全宽（桌面 max-width 1360、手机左右 10px 呼吸边）；横屏轻提示浮层取消
   B 安全区桥接：window.FitSafe(top,bottom,left,right) 写入 --sat/--sab/--sal/--sar（APK 壳的刘海 / 手势条安全区），CSS 全部用 var(--sa*)
   C 静默手势（桌面鼠标左缘右拖）：越阈值轻震一次、无任何可见提示、松手返回上一页
   D 防误触：中间起滑 / 左缘纵向滑 / 距离不足 → 都不触发返回
   E 覆盖层与特殊页面：课程弹层一滑关闭；播放器首次滑暂停、再滑退出；牛马一分钟一滑关闭；首页器械训练子页 → 回总览
   F 多级历史：home → plans → body 逐级回退到首页，首页再滑无动作
   G 移动端 390：触摸滑动（阈值 59px）返回、无任何浮层、贴底整条 dock 几何、截图
   H 版本 4.14.0 / fitfree-shell-v40、源码检查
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
  return { nc, drag: document.body.classList.contains('eb-drag') };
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
  const floaters = Array.from(document.querySelectorAll('body *')).filter((n) => {
    const cs = getComputedStyle(n);
    return cs.position === 'fixed' && cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05 &&
      /返回|back/i.test((n.id || '') + ' ' + (n.className && n.className.baseVal !== undefined ? n.className.baseVal : n.className || ''));
  }).length;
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
    backEl: !!document.getElementById('edge-back') || floaters > 0,
    scrollX: document.documentElement.scrollWidth - window.innerWidth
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
  await page.evaluateOnNewDocument(() => {
    window.__buzz = [];
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (x) { window.__buzz.push(x); return true; } }); } catch (e) {}
  });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);
  await page.click('#tabbar .tab-item[data-view="home"]').catch(() => {});
  await sleep(200);

  /* ============ A 全屏沉浸 UI（桌面 1440） ============ */
  const a0 = await snap(page);
  check('启动在首页总览，页面里不存在任何返回按钮 / 浮层胶囊（#edge-back 与名字含「返回/back」的 fixed 元素都为 0）',
    a0.tab === 'home' && a0.hub === true && a0.backEl === false, { tab: a0.tab, hub: a0.hub, backEl: a0.backEl });
  const ui = await page.evaluate(() => {
    const mi = document.querySelector('.main-inner');
    const cs = getComputedStyle(mi);
    const safeBefore = getComputedStyle(document.documentElement).getPropertyValue('--sat').trim();
    window.FitSafe(24, 18, 3, 5);
    const rootCs = getComputedStyle(document.documentElement);
    const after = { sat: rootCs.getPropertyValue('--sat').trim(), sab: rootCs.getPropertyValue('--sab').trim(), sal: rootCs.getPropertyValue('--sal').trim(), sar: rootCs.getPropertyValue('--sar').trim() };
    window.FitSafe(0, 0, 0, 0);
    const tab = document.getElementById('tabbar');
    return {
      maxW: cs.maxWidth, padL: cs.paddingLeft, padR: cs.paddingRight, viewW: Math.round(mi.getBoundingClientRect().width),
      safeBefore, after, hasFitSafe: typeof window.FitSafe === 'function',
      tabDisplay: getComputedStyle(tab).display, sw: document.documentElement.scrollWidth, iw: innerWidth,
      rotate: getComputedStyle(document.querySelector('.rotate-hint')).display,
      edgeCss: /#edge-back/.test(Array.from(document.styleSheets).map((s) => { try { return Array.from(s.cssRules).map((r) => r.cssText).join('\n'); } catch (e) { return ''; } }).join('\n')),
      hasUpdateClass: document.body.classList.contains('has-update'), hasUpdateBar: !!document.querySelector('.update-bar')
    };
  });
  check('桌面全屏铺满：.main-inner 最宽 1360px、内容区加宽（≥ 1100px）且无横向溢出；侧边栏布局下 tabbar 隐藏',
    ui.maxW === '1360px' && ui.viewW >= 1100 && ui.sw <= ui.iw && ui.tabDisplay === 'none', { maxW: ui.maxW, viewW: ui.viewW, sw: ui.sw });
  check('安全区桥接 window.FitSafe：写入 --sat/--sab/--sal/--sar（24/18/3/5px），未被写入时回落 env() 变量',
    ui.hasFitSafe && ui.after.sat === '24px' && ui.after.sab === '18px' && ui.after.sal === '3px' && ui.after.sar === '5px' && ui.safeBefore !== '', ui.after);
  check('横屏轻提示浮层取消（.rotate-hint display:none），样式表里没有 #edge-back 规则',
    ui.rotate === 'none' && ui.edgeCss === false, { rotate: ui.rotate, edge: ui.edgeCss });
  check('更新提示条未出现时 body 无 has-update；出现时给 body 加 has-update 把内容下压（占位不遮盖）', ui.hasUpdateClass === (ui.hasUpdateBar));

  /* ============ C 静默手势：桌面鼠标左缘右拖 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(140);
  await page.click('#view .topbar').catch(() => {});
  const c0 = await snap(page);
  await page.evaluate(() => { window.__buzz = []; });
  await page.mouse.move(8, 460);
  await page.mouse.down();
  await page.mouse.move(70, 462, { steps: 4 });   /* dx = 62 < 96 */
  const c1 = await snap(page);
  const c1b = await page.evaluate(() => ({ buzz: window.__buzz.length, floatVisible: Array.from(document.querySelectorAll('body *')).filter((n) => { const cs = getComputedStyle(n); return cs.position === 'fixed' && cs.left === '0px' && parseFloat(cs.width) > 40 && parseFloat(cs.width) < 220 && parseFloat(cs.opacity) > 0.05; }).length }));
  await page.mouse.move(160, 462, { steps: 5 });  /* dx = 152 ≥ 96 */
  const c2 = await page.evaluate(() => ({ buzz: window.__buzz.slice(), drag: document.body.classList.contains('eb-drag') }));
  await page.mouse.up();
  await sleep(220);
  const c3 = await snap(page);
  check('静默手势：左缘按住右拖时没有出现任何提示胶囊 / 浮层，仅越过阈值时轻震一次（vibrate 10）',
    c0.tab === 'me' && c1.drag === true && c1.backEl === false && c1b.buzz === 0 && c2.buzz.length === 1 && c2.buzz[0] === 10, { drag: c1.drag, buzzBefore: c1b.buzz, buzz: c2.buzz });
  check('松手 → 返回上一页（首页总览），拖拽状态清理', c3.tab === 'home' && c3.hub === true && c3.drag === false && c3.backEl === false, { tab: c3.tab, hub: c3.hub, drag: c3.drag });

  /* ============ D 防误触 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(120);
  await tStart(page, 300, 450); await tMove(page, 480, 452); await tEnd(page);
  await sleep(140);
  const d1 = await snap(page);
  check('从屏幕中间起滑（x=300 → 480）不触发返回，仍在我的页', d1.tab === 'me' && d1.drag === false, { tab: d1.tab });

  await tStart(page, 6, 300);
  const d2m = await tMove(page, 12, 90);   /* 纵向为主：dy = -210 */
  await tEnd(page);
  await sleep(140);
  const d2 = await snap(page);
  check('左缘纵向滑动（dx=6 / dy=-210）不触发返回，且立即取消跟踪（eb-drag 清理）', d2.tab === 'me' && d2m.drag === false && d2.drag === false, { tab: d2.tab, mid: d2m.drag });

  await tStart(page, 6, 450);
  await tMove(page, 60, 450);  /* dx = 54 < 96 */
  await tEnd(page);
  await sleep(140);
  const d3 = await snap(page);
  check('左缘滑动距离不足（dx=54 < 阈值 96）不触发返回，仍在我的页', d3.tab === 'me' && d3.drag === false, { tab: d3.tab });

  /* ============ E1 弹层：课程弹层一滑关闭 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="plans"]').click());
  await sleep(140);
  await page.evaluate(() => document.querySelector('.plan-card .poster-card').click());
  await sleep(200);
  const e10 = await snap(page);
  check('跟练页点课程卡 → 打开课程弹层（#sheet-root 有内容）', e10.tab === 'plans' && e10.sheet === true && e10.backEl === false, { sheet: e10.sheet });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(200);
  const e11 = await snap(page);
  check('弹层上左缘内滑 → 只关闭弹层，页面留在跟练课程页', e11.sheet === false && e11.tab === 'plans', { sheet: e11.sheet, tab: e11.tab });

  /* ============ E2 播放器：首次滑暂停，再滑退出 ============ */
  await page.evaluate(() => document.querySelector('.plan-card .poster-card').click());
  await sleep(200);
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="start-plan"]').click());
  await sleep(450);
  const e20 = await snap(page);
  check('课程弹层点「开始跟练」→ 全屏播放器打开（#player，按钮为「暂停」）', e20.player === true && e20.pt === '暂停', { player: e20.player, pt: e20.pt });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(220);
  const e21 = await snap(page);
  check('播放器第一次内滑 → 暂停并提示「训练已暂停，再按一次返回退出训练」（播放器仍在）',
    e21.player === true && e21.pt === '继续' && /训练已暂停/.test(e21.toast), { player: e21.player, pt: e21.pt, toast: e21.toast });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(240);
  const e22 = await snap(page);
  check('播放器第二次内滑 → 退出播放器，回到跟练课程页并提示未完成不计档案',
    e22.player === false && e22.tab === 'plans' && /已结束本次训练/.test(e22.toast), { player: e22.player, tab: e22.tab, toast: e22.toast });

  /* ============ E3 牛马一分钟游戏：一滑直接关闭 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(140);
  await page.evaluate(() => { const el = document.querySelector('.hub-link[data-view="office"]') || document.querySelector('[data-view="office"]'); el.click(); });
  await sleep(200);
  const e30 = await snap(page);
  await page.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(300);
  const e31 = await snap(page);
  check('首页进办公室页，点「开始」打开牛马一分钟全屏游戏（.og），游戏内无返回按钮浮层',
    e30.office === true && e31.og === true && e31.backEl === false, { office: e30.office, og: e31.og });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(280);
  const e32 = await snap(page);
  check('游戏里内滑 → 关闭游戏回到办公室页（不用点 ✕）', e32.og === false && e32.office === true, { og: e32.og, office: e32.office });

  /* ============ E4 首页器械训练子页 → 回总览 ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="home"]').click());
  await sleep(140);
  await page.evaluate(() => document.querySelector('[data-action="home-train"]').click());
  await sleep(200);
  const e40 = await snap(page);
  check('首页点「进入训练页」→ 器械训练子页（.train-back 出现）', e40.train === true && e40.hub === false, { train: e40.train, hub: e40.hub });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const e41 = await snap(page);
  check('训练子页内滑 → 回到首页交互式总览（.hub-tile 回来）', e41.train === false && e41.hub === true && e41.tab === 'home', { train: e41.train, hub: e41.hub });

  /* ============ F 多级历史：home ← plans ← body ============ */
  await page.evaluate(() => document.querySelector('.tab-item[data-view="plans"]').click());
  await sleep(120);
  await page.evaluate(() => document.querySelector('.tab-item[data-view="body"]').click());
  await sleep(140);
  const f0 = await snap(page);
  check('依次点底部「跟练」「练哪里」→ 当前在练哪里页', f0.tab === 'body');
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const f1 = await snap(page);
  check('第 1 次内滑 → 退回上一页「跟练」', f1.tab === 'plans', { tab: f1.tab });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const f2 = await snap(page);
  check('第 2 次内滑 → 退回首页总览', f2.tab === 'home' && f2.hub === true, { tab: f2.tab, hub: f2.hub });
  await tStart(page, 6, 450); await tMove(page, 140, 450); await tEnd(page);
  await sleep(180);
  const f3 = await snap(page);
  check('已在首页总览再内滑 → 无上一页可退，留在首页不报错', f3.tab === 'home' && f3.hub === true && f3.drag === false, { tab: f3.tab });
  await page.screenshot({ path: path.join(SHOTS, 'v480-fullscreen-desktop.png') });

  /* ============ G 移动端 390：触摸内滑 + 贴底整条 dock + 截图 ============ */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  pm.on('dialog', (d) => d.accept().catch(() => {}));
  await pm.evaluateOnNewDocument(() => {
    window.__buzz = [];
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (x) { window.__buzz.push(x); return true; } }); } catch (e) {}
  });
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(500);
  const lay = await pm.evaluate(() => {
    const tb = document.getElementById('tabbar'), tr = tb.getBoundingClientRect(), cs = getComputedStyle(tb);
    const mi = document.querySelector('.main-inner'), mc = getComputedStyle(mi);
    return {
      tab: { l: Math.round(tr.left), r: Math.round(tr.right), b: Math.round(tr.bottom), w: Math.round(tr.width), iw: innerWidth, ih: innerHeight, radius: cs.borderTopLeftRadius, items: tb.querySelectorAll('.tab-item').length },
      padL: mc.paddingLeft, padR: mc.paddingRight, maxW: mc.maxWidth, sw: document.documentElement.scrollWidth,
      backEl: !!document.getElementById('edge-back')
    };
  });
  check('移动端 390：底部导航为贴底整条 dock（左右贴边 0→390、底边与屏幕底边齐平、6 个标签），内容全宽无横向溢出、无返回按钮',
    lay.tab.l === 0 && lay.tab.r === lay.tab.iw && lay.tab.b === lay.tab.ih && lay.tab.w === lay.tab.iw && lay.tab.items === 6 && lay.maxW === 'none' && lay.padL === '10px' && lay.padR === '10px' && lay.sw <= lay.tab.iw && lay.backEl === false,
    lay);
  await pm.evaluate(() => document.querySelector('.tab-item[data-view="me"]').click());
  await sleep(160);
  await tStart(pm, 6, 400);
  await tMove(pm, 36, 400);   /* dx = 30 < 移动阈值 59 */
  await tEnd(pm);
  await sleep(160);
  const m2 = await snap(pm);
  check('移动端 390：左缘滑动 dx=30（未达阈值 59）不触发返回，仍在我的页、无任何浮层', m2.tab === 'me' && m2.drag === false && m2.backEl === false, { tab: m2.tab });
  await tStart(pm, 6, 400);
  await tMove(pm, 50, 402);   /* dx = 44 < 59 */
  const m3 = await pm.evaluate(() => ({ buzz: window.__buzz.length, drag: document.body.classList.contains('eb-drag') }));
  await tMove(pm, 96, 402);   /* dx = 90 ≥ 59 */
  const m4 = await pm.evaluate(() => ({ buzz: window.__buzz.slice(), drag: document.body.classList.contains('eb-drag'), backEl: !!document.getElementById('edge-back') }));
  await tEnd(pm);
  await sleep(200);
  const m5 = await snap(pm);
  check('移动端 390：左缘内滑越过阈值（dx=44 → 90）→ 轻震一次、松手回到首页；全程没有任何可见提示 / 返回按钮',
    m3.buzz === 0 && m3.drag === true && m4.buzz.length === 1 && m4.backEl === false && m5.tab === 'home' && m5.hub === true && m5.backEl === false,
    { buzz3: m3.buzz, buzz4: m4.buzz, tab: m5.tab });
  await pm.screenshot({ path: path.join(SHOTS, 'v480-fullscreen-mobile.png') });
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await pm.close();

  /* ============ H 版本 / 源码检查 ============ */
  const repo = process.env.FIT_REPO || path.join(__dirname, '..');
  const meta = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js', 'app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(repo, 'css', 'style.css'), 'utf8');
  const idxSrc = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  check('版本 4.14.0 / 缓存 fitfree-shell-v40（app.js / sw.js / version.json 一致）',
    meta.version === '4.14.0' && meta.cache === 'fitfree-shell-v40' && /const CACHE = 'fitfree-shell-v40'/.test(swSrc) && /const VERSION = '4\.14\.0'/.test(swSrc) && /const APP_VERSION = '4\.14\.0'/.test(appSrc),
    { v: meta.version, c: meta.cache });
  check('源码就位：无 edge-back 元素 / 样式；FitSafe 桥接；安全区变量；贴底 dock；更新条占位；提示说明写明本版更新',
    !/edge-back/.test(appSrc) && !/edge-back/.test(cssSrc) && !/#edge-back/.test(idxSrc) && /window\.FitSafe\s*=/.test(idxSrc) && /--sat:\s*env\(safe-area-inset-top/.test(cssSrc) && /var\(--sat\)/.test(cssSrc) && /body\.has-update \.main-inner/.test(cssSrc) && /\.tabbar \{[\s\S]{0,160}left: 0; right: 0; bottom: 0; border-radius: 20px 20px 0 0;/.test(cssSrc) && /动态指导/.test(meta.notes[0] || ''));
  check('notes 4 条：首条写明本版动态指导重做（发力点热区），末条注明 Q 版小骷髅 / 教练跟练 / 投屏 2.0 与轻健身保持不变', Array.isArray(meta.notes) && meta.notes.length === 4 && /动态指导/.test(meta.notes[0]) && /发力点/.test(meta.notes[0]) && /Q 版小骷髅/.test(meta.notes[3]) && /教练跟练/.test(meta.notes[3]) && /投屏 2\.0/.test(meta.notes[3]) && /轻健身/.test(meta.notes[3]));
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.14.0 全屏沉浸 + 边缘内滑返回（无返回按钮）：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
