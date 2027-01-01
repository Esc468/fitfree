/* v4.17.0 顶部常驻「更新」胶囊 端到端验证：
   A 版本 4.17.0 / fitfree-shell-v44 / 更新说明首条写「更新」胶囊
   B 源码：app.js 含 updateFabState / syncUpdateFab，css 含 .update-fab 三态样式
   C 移动端 390：已是最新 → 胶囊在右上角固定、变灰不可按（disabled）
   D 模拟新版 4.17.1：点检查更新 → 胶囊橙色高亮「新版 v4.17.1 · 立即更新」，首页 / 我的都置顶可见（不用滚动）
   E 点高亮胶囊 → 立即进入「更新中…」不可按
   F 本地离线版（APK）：发现线上新版 → 胶囊高亮；点一下打开 FitFree.apk 下载页；已是最新时变灰
   G 离线：检查更新失败 → 胶囊变「当前离线 / 点此重试」可点
   H 桌面端（≥901px）隐藏胶囊，不遮挡顶栏；移动端无横向溢出、0 报错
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
const readFab = (p) => p.evaluate(() => {
  const el = document.getElementById('update-fab');
  if (!el) return { none: true };
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return {
    state: el.dataset.state, dis: el.disabled, aria: el.getAttribute('aria-disabled'), label: el.getAttribute('aria-label') || '',
    txt: el.textContent.replace(/\s+/g, ' ').trim(), top: Math.round(r.top), right: Math.round(innerWidth - r.right),
    w: Math.round(r.width), h: Math.round(r.height), pos: cs.position, opacity: cs.opacity, bg: cs.backgroundImage,
    anim: cs.animationName, pe: cs.pointerEvents, disp: cs.display, ico: (el.querySelector('.uf-ico') || {}).innerHTML || '',
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth
  };
});
const NEW_ONLINE = { version: '4.17.1', build: '2026-12-31', cache: 'fitfree-shell-v45', notes: ['模拟新版：顶部更新胶囊高亮'] };
const NEW_LOCAL = { version: '4.17.1', build: '2026-12-31', cache: 'fitfree-shell-v45', notes: ['本地版模拟新版：胶囊高亮并可下载'] };
const SAME_LOCAL = { version: '4.17.0', build: '2026-12-31', cache: 'fitfree-shell-v44', notes: ['已是最新'] };

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const errs = [];

  /* ============ A / B 源码与版本 ============ */
  const appSrc = fs.readFileSync(path.join(REPO, 'js/app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO, 'css/style.css'), 'utf8');
  const swSrc = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  const meta = JSON.parse(fs.readFileSync(path.join(REPO, 'version.json'), 'utf8'));
  const mApp = appSrc.match(/const APP_VERSION = '([^']+)'/);
  check('版本 4.17.0 / 缓存 fitfree-shell-v44（app.js / sw.js / version.json 一致）',
    meta.version === '4.17.0' && meta.cache === 'fitfree-shell-v44' && /const CACHE = 'fitfree-shell-v44'/.test(swSrc) && /const VERSION = '4\.17\.0'/.test(swSrc) && mApp && mApp[1] === '4.17.0',
    { v: meta.version, c: meta.cache, app: mApp && mApp[1] });
  check('更新说明 4 条：首条写顶部「更新」胶囊（高亮 / 变灰 / 重试），末条保留 Q 版小骷髅与教练跟练',
    meta.notes.length === 4 && /更新/.test(meta.notes[0]) && /胶囊/.test(meta.notes[0]) && /高亮/.test(meta.notes[0]) && /变灰/.test(meta.notes[0]) && /Q 版小骷髅/.test(meta.notes[3]) && /教练跟练/.test(meta.notes[3]),
    meta.notes[0].slice(0, 40));
  check('app.js 含顶部更新胶囊（updateFabState / syncUpdateFab / ensureUpdateFab）与 4.17.0 版本号',
    /function updateFabState/.test(appSrc) && /function syncUpdateFab/.test(appSrc) && /function ensureUpdateFab/.test(appSrc) && /data-state/.test(appSrc) && /update-fab/.test(appSrc));
  check('css 含三态样式：new 橙色高亮渐变 + 呼吸动画、latest 变灰不可按、retry 可点重试、桌面端隐藏',
    /\.update-fab\[data-state="new"\]/.test(cssSrc) && /linear-gradient\(135deg, #ffa524, #ff5b36\)/.test(cssSrc) && /@keyframes ufabPulse/.test(cssSrc) &&
    /\.update-fab\[data-state="latest"\], \.update-fab\[data-state="busy"\] \{ cursor: default; opacity: \.56;/.test(cssSrc) && /\.update-fab\[data-state="retry"\]/.test(cssSrc) &&
    /@media \(min-width: 901px\) \{\s*\.update-fab \{ display: none; \}/.test(cssSrc));

  /* ============ C 移动端：已是最新 ============ */
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(1100);
  const c0 = await readFab(page);
  check('移动端首页：已是最新 → 胶囊固定在右上角（top≤20 / right≤20），写「已是最新 v4.17.0」',
    !c0.none && c0.state === 'latest' && c0.pos === 'fixed' && c0.top >= 0 && c0.top <= 20 && c0.right >= 0 && c0.right <= 20 && /^已是最新\s*v4\.17\.0$/.test(c0.txt),
    { state: c0.state, top: c0.top, right: c0.right, txt: c0.txt });
  check('没有更新时变灰不可按：disabled + aria-disabled=true + opacity < 0.7 + pointer-events:none + 无高亮动画',
    c0.dis === true && c0.aria === 'true' && parseFloat(c0.opacity) <= 0.7 && c0.pe === 'none' && c0.anim === 'none' && !/gradient/.test(c0.bg),
    { opacity: c0.opacity, pe: c0.pe, anim: c0.anim });
  await page.screenshot({ path: path.join(SHOTS, 'v4141-m-home-latest.png') });
  await page.evaluate(() => { location.hash = '#me'; });
  await sleep(800);
  const c1 = await readFab(page);
  check('移动端「我的」页：胶囊同样在顶部可见（不随长页面滚动位置变化）', c1.state === 'latest' && c1.dis === true && c1.top <= 20 && c1.right <= 20, { top: c1.top, right: c1.right });

  /* ============ D 模拟新版 → 高亮 ============ */
  await page.evaluate((nv) => {
    try { sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())); } catch (e) {}
    window.__origFetch = window.fetch.bind(window);
    window.fetch = function (u, o) {
      if (String(u).indexOf('version.json') >= 0) return Promise.resolve(new Response(JSON.stringify(nv), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      return window.__origFetch(u, o);
    };
  }, NEW_ONLINE);
  await page.evaluate(() => { const b = document.querySelector('.update-card [data-action="check-update"]'); if (b) b.click(); });
  await sleep(1300);
  const c2 = await readFab(page);
  check('模拟新版 4.17.1：胶囊橙色高亮「新版 v4.17.1 · 立即更新」，可点（未禁用）+ 呼吸光晕动画',
    c2.state === 'new' && c2.dis === false && c2.aria === 'false' && /新版 v4\.17\.1/.test(c2.txt) && /立即更新/.test(c2.txt) && /gradient/.test(c2.bg) && c2.anim === 'ufabPulse' && c2.pe !== 'none',
    { state: c2.state, txt: c2.txt, anim: c2.anim });
  check('高亮胶囊仍在顶部显眼位置（top≤20 / right≤20）并带「点击更新」无障碍说明',
    c2.top >= 0 && c2.top <= 20 && c2.right >= 0 && c2.right <= 20 && /点击更新/.test(c2.label), { top: c2.top, right: c2.right, label: c2.label });
  await page.screenshot({ path: path.join(SHOTS, 'v4141-m-me-new.png') });
  await page.evaluate(() => { location.hash = '#home'; });
  await sleep(900);
  const c3 = await readFab(page);
  check('切回首页：胶囊仍高亮可见（不用翻页、不用滚动）', c3.state === 'new' && c3.dis === false && c3.top <= 20 && c3.right <= 20 && /新版 v4\.17\.1/.test(c3.txt), { top: c3.top, right: c3.right, txt: c3.txt });
  await page.screenshot({ path: path.join(SHOTS, 'v4141-m-home-new.png') });

  /* ============ E 点高亮胶囊 → 立即更新 ============ */
  const race = await page.evaluate(() => {
    const el = document.getElementById('update-fab');
    el.click();
    return { state: el.dataset.state, dis: el.disabled, txt: el.textContent.replace(/\s+/g, ' ').trim(), toast: (document.querySelector('#toast') || {}).textContent || '' };
  });
  check('点高亮胶囊 → 立即进入「更新中…」不可按（并提示正在应用新版本）',
    race.state === 'busy' && race.dis === true && /更新中/.test(race.txt) && /正在应用新版本/.test(race.toast), race);
  await sleep(2500);
  await page.close();

  /* ============ F 本地离线版（APK） ============ */
  async function localPage(mark, mode, manifest) {
    const p = await browser.newPage();
    await p.setBypassServiceWorker(true);
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await p.evaluateOnNewDocument((m) => { window.__FITFREE_LOCAL_BUILD__ = m; window.__opened = []; window.open = function (u) { window.__opened.push(String(u)); return {}; }; }, mark);
    await p.setRequestInterception(true);
    p.on('request', (req) => {
      if (req.url().indexOf('https://esc468.github.io/fitfree/version.json') === 0) {
        req.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: JSON.stringify(manifest) });
      } else req.continue();
    });
    await p.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
    await p.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
    await p.goto(ROOT + '#home?r=' + Date.now(), { waitUntil: 'networkidle2' });
    await sleep(2400);
    return p;
  }
  const lp = await localPage('apk', 'new', NEW_LOCAL);
  const l0 = await readFab(lp);
  check('APK 本地版：启动自动检查到线上新版 → 胶囊橙色高亮「新版 v4.17.1 · 立即更新」',
    l0.state === 'new' && l0.dis === false && /新版 v4\.17\.1/.test(l0.txt) && /立即更新/.test(l0.txt) && /gradient/.test(l0.bg), { state: l0.state, txt: l0.txt });
  await lp.evaluate(() => { document.getElementById('update-fab').click(); });
  await sleep(500);
  const l1 = await lp.evaluate(() => ({ opened: window.__opened || [], toast: (document.querySelector('#toast') || {}).textContent || '' }));
  check('APK 点高亮胶囊 → 直接打开 FitFree.apk 下载页', l1.opened.some((u) => /releases\/latest\/download\/FitFree\.apk$/.test(u)) && /下载/.test(l1.toast), l1);
  await lp.screenshot({ path: path.join(SHOTS, 'v4141-m-local-new.png') });
  await lp.close();

  const lq = await localPage('apk', 'same', SAME_LOCAL);
  const l2 = await readFab(lq);
  check('APK 已是最新：胶囊变灰不可按，写「已是最新 v4.17.0」', l2.state === 'latest' && l2.dis === true && /^已是最新\s*v4\.17\.0$/.test(l2.txt) && parseFloat(l2.opacity) <= 0.7, { state: l2.state, txt: l2.txt, opacity: l2.opacity });
  await lq.close();

  /* ============ G 离线 → 可点重试 ============ */
  const op = await browser.newPage();
  await op.setBypassServiceWorker(true);
  op.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await op.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await op.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(1000);
  await op.setOfflineMode(true);
  await op.evaluate(() => { const b = document.querySelector('.update-card [data-action="check-update"]'); if (b) b.click(); });
  await sleep(600);
  const g0 = await readFab(op);
  check('离线点检查更新 → 胶囊「当前离线 / 点此重试」可点（未禁用、非高亮、无指针屏蔽）',
    g0.state === 'retry' && g0.dis === false && g0.aria === 'false' && /当前离线/.test(g0.txt) && /点此重试/.test(g0.txt) && g0.pe !== 'none' && !/gradient/.test(g0.bg), { state: g0.state, txt: g0.txt });
  await op.screenshot({ path: path.join(SHOTS, 'v4141-m-offline-retry.png') });
  await op.evaluate(() => { document.getElementById('update-fab').click(); });
  await sleep(400);
  const g1 = await readFab(op);
  check('点「点此重试」不报错且保持离线提示', g1.state === 'retry' && !/undefined/.test(g1.txt), { state: g1.state, txt: g1.txt });
  await op.close();

  /* ============ H 桌面端隐藏 + 无溢出 + 0 报错 ============ */
  const dp = await browser.newPage();
  await dp.setBypassServiceWorker(true);
  dp.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await dp.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await dp.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(900);
  const d0 = await readFab(dp);
  check('桌面端（1280）：胶囊隐藏（display:none），不遮挡顶栏右侧按钮', d0.disp === 'none', { disp: d0.disp });
  await dp.close();
  check('移动端 390 首页 / 我的无横向溢出（无新增溢出）', c0.sw <= c0.cw && c3.sw <= c3.cw, { home: [c0.sw, c0.cw], me: [c1.sw, c1.cw] });
  check('全程 0 页面异常 / 控制台错误', errs.length === 0, errs.slice(0, 4));

  const passed = results.filter((r) => r.ok).length;
  console.log('\n===== v4.17.0 更新胶囊测试：' + passed + ' 通过 / ' + (results.length - passed) + ' 失败 =====');
  await browser.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
