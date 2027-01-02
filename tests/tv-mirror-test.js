/* v4.21.0 投屏 2.0 端到端验证：
   A 送屏链接修复：APK 内置页（file://）/ localhost 地址自动换成线上主站地址 + #tv
   B 我的页电视投影卡：三方式说明 + 横屏状态诊断 + 两个入口
   C 投屏中心三标签：无线同屏（默认）/ HDMI 有线 / 网页送屏，分步引导与二维码保留
   D 进入横屏大屏：全屏 + 锁横屏（FitScreen 原生桥 + screen.orientation.lock）调用
   E 横屏 844×390 大屏布局：两栏、无纵向滚动、预览与按钮都在屏内
   F 横屏播放器：tv-player 双栏、控件不出屏、Esc 依次退播放器 / 退大屏并解横屏
   G 竖屏大屏：单列 + 「把手机横过来」提示条
   H 版本 4.21.0 / fitfree-shell-v48 / notes 4 条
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
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(400);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);

  /* A 送屏链接修复 */
  const link = await page.evaluate(() => {
    const st = window.FitCast;
    return {
      url: st.tvUrl(),
      local: st.linkLocal(),
      site: st.onlineSite(),
      castSrc: null
    };
  });
  check('A 本机地址（127.0.0.1）下送屏链接自动换成线上主站 + #tv',
    /^https:\/\/zizailian-fitness\.app\.workbuddy\.host\/\?sharecode=NQXYNZXRKM#tv$/.test(link.url) && link.local === true && /NQXYNZXRKM/.test(link.site), link);
  const castSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'cast.js'), 'utf8');
  check('A cast.js 含 localOnlyAddress / ONLINE_SITE 修复逻辑', /function localOnlyAddress/.test(castSrc) && /const ONLINE_SITE = 'https:\/\/zizailian-fitness\.app\.workbuddy\.host/.test(castSrc));

  /* B 我的页电视投影卡 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="me"]'); if (b) b.click(); });
  await page.waitForSelector('#view .cast-card', { timeout: 10000 });
  await sleep(300);
  const card = await page.evaluate(() => {
    const c = document.querySelector('#view .cast-card');
    return {
      title: (c.querySelector('.ic-main > b') || {}).textContent || '',
      ways: Array.from(c.querySelectorAll('.cast-way')).map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
      state: (c.querySelector('.cast-state-text') || {}).textContent || '',
      enter: !!c.querySelector('[data-action="tv-enter"]'),
      open: !!c.querySelector('[data-action="cast-open"]'),
      code: (c.querySelector('.cast-code-inline') || {}).textContent || '',
      text: c.textContent
    };
  });
  check('B 投屏卡标题为「电视投影 · 手机连电视（横屏大屏）」', /电视投影/.test(card.title) && /手机连电视/.test(card.title), card.title);
  check('B 三种方式说明齐全（无线同屏 / HDMI 有线 / 网页送屏）',
    card.ways.length === 3 && /无线同屏/.test(card.ways[0]) && /HDMI/.test(card.ways[1]) && /网页送屏/.test(card.ways[2]), card.ways);
  check('B 说明电视无需浏览器、自动全屏锁横屏', /没有浏览器/.test(card.text) && /HDMI/.test(card.text) && /锁.*横屏|横屏/.test(card.text));
  check('B 显示横屏状态诊断与两个入口按钮', /(竖屏|横屏) · 未进入大屏/.test(card.state) && card.enter && card.open && /^\d{3} \d{3}$/.test(card.code), card.state);

  /* C 投屏中心三标签 */
  await page.evaluate(() => document.querySelector('#view .cast-card [data-action="cast-open"]').click());
  await sleep(350);
  const m0 = await page.evaluate(() => {
    const m = document.querySelector('.cast-modal');
    const vis = (sel) => { const el = m.querySelector(sel); return el ? getComputedStyle(el).display : 'missing'; };
    return {
      ok: !!m,
      tabs: Array.from(m.querySelectorAll('.cast-tab')).map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
      active: (m.querySelector('.cast-tab.active b') || {}).textContent || '',
      mirrorDisp: vis('.cast-pane[data-pane="mirror"]'), hdmiDisp: vis('.cast-pane[data-pane="hdmi"]'), webDisp: vis('.cast-pane[data-pane="web"]'),
      mirrorText: (m.querySelector('.cast-pane[data-pane="mirror"]') || {}).textContent || '',
      cta: !!m.querySelector('.cast-pane[data-pane="mirror"] [data-action="tv-enter"]'),
      diag: (m.querySelector('.cast-diag-line') || {}).textContent || ''
    };
  });
  check('C 投屏中心弹层含三标签且默认选中「无线同屏」', m0.ok && m0.tabs.length === 3 && m0.active === '无线同屏' && /HDMI 有线/.test(m0.tabs[1]) && /网页送屏/.test(m0.tabs[2]), m0.tabs);
  check('C 默认只显示无线同屏面板，另外两个面板隐藏', m0.mirrorDisp !== 'none' && m0.hdmiDisp === 'none' && m0.webDisp === 'none', [m0.mirrorDisp, m0.hdmiDisp, m0.webDisp]);
  check('C 无线同屏引导含电视无需浏览器、Miracast / AirPlay、电视品牌入口与连不上排查',
    /电视不用装浏览器/.test(m0.mirrorText) && /Miracast/.test(m0.mirrorText) && /AirPlay/.test(m0.mirrorText) && /屏幕镜像/.test(m0.mirrorText) && /小米/.test(m0.mirrorText) && /同一个 WiFi/.test(m0.mirrorText) && /连不上电视/.test(m0.mirrorText) && m0.cta,
    m0.mirrorText.slice(0, 40));
  check('C 弹层显示当前横屏状态', /当前：/.test(m0.diag) && /(竖屏|横屏)/.test(m0.diag), m0.diag);
  await page.screenshot({ path: path.join(SHOTS, 'v4110-cast-mirror-mobile.png') });

  await page.evaluate(() => document.querySelector('[data-action="cast-tab"][data-val="hdmi"]').click());
  await sleep(300);
  const m1 = await page.evaluate(() => {
    const m = document.querySelector('.cast-modal');
    const vis = (sel) => getComputedStyle(m.querySelector(sel)).display;
    return {
      active: (m.querySelector('.cast-tab.active b') || {}).textContent || '',
      mirrorDisp: vis('.cast-pane[data-pane="mirror"]'), hdmiDisp: vis('.cast-pane[data-pane="hdmi"]'),
      hdmiText: m.querySelector('.cast-pane[data-pane="hdmi"]').textContent,
      cta: !!m.querySelector('.cast-pane[data-pane="hdmi"] [data-action="tv-enter"]')
    };
  });
  check('C 切到「HDMI 有线」：面板切换且含 Type-C / 信号源 / 零延迟', m1.active === 'HDMI 有线' && m1.mirrorDisp === 'none' && m1.hdmiDisp !== 'none' && /Type-C/.test(m1.hdmiText) && /信号源/.test(m1.hdmiText) && /零延迟/.test(m1.hdmiText) && m1.cta, m1.active);

  await page.evaluate(() => document.querySelector('[data-action="cast-tab"][data-val="web"]').click());
  await sleep(350);
  const m2 = await page.evaluate(() => {
    const m = document.querySelector('.cast-modal');
    const wrap = m.querySelector('.cast-pane[data-pane="web"] .cast-qr-wrap');
    const r = wrap ? wrap.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      active: (m.querySelector('.cast-tab.active b') || {}).textContent || '',
      webDisp: getComputedStyle(m.querySelector('.cast-pane[data-pane="web"]')).display,
      qrVisible: !!m.querySelector('svg.cast-qr') && r.width > 100 && r.height > 100,
      note: (m.querySelector('.cast-pane[data-pane="web"] .cast-note') || {}).textContent || '',
      link: (m.querySelector('.cast-link') || {}).textContent || '',
      code: (m.querySelector('.cast-code-big') || {}).textContent || '',
      pair: !!m.querySelector('#cast-code-input'),
      diag: (m.querySelector('.cm-diag') || {}).textContent || ''
    };
  });
  check('C 切到「网页送屏」：二维码 / 投屏码 / 链接 / 配对框可见', m2.active === '网页送屏' && m2.webDisp !== 'none' && m2.qrVisible && /^\d{3} \d{3}$/.test(m2.code) && m2.pair, m2.code);
  check('C 网页送屏链接为线上主站地址 + #tv，并提示仅电视带浏览器时使用', /^https:\/\/zizailian-fitness\.app\.workbuddy\.host\/\?sharecode=NQXYNZXRKM#tv$/.test(m2.link) && /仅适用于/.test(m2.note) && /无线同屏/.test(m2.note), m2.link);
  check('C 网页送屏诊断行仍显示通道信息', /通道：/.test(m2.diag), m2.diag);
  await page.screenshot({ path: path.join(SHOTS, 'v4110-cast-web-mobile.png') });

  /* D 进入横屏大屏：手机横屏 844×390，埋点记录原生桥与 orientation.lock 调用 */
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1 });
  await page.evaluate(() => {
    window.__nativeCalls = []; window.__lockCalls = [];
    window.FitScreen = { landscape: function (on) { window.__nativeCalls.push(!!on); return true; } };
    const so = screen.orientation;
    if (so) {
      try {
        Object.defineProperty(so, 'lock', { configurable: true, value: function (o) { window.__lockCalls.push('lock:' + o); return Promise.resolve(); } });
        Object.defineProperty(so, 'unlock', { configurable: true, value: function () { window.__lockCalls.push('unlock'); } });
      } catch (e) { window.__lockCalls.push('err:' + e); }
    }
  });
  await page.evaluate(() => document.querySelector('[data-action="cast-tab"][data-val="mirror"]').click());
  await sleep(250);
  await page.evaluate(() => document.querySelector('.cast-pane[data-pane="mirror"] [data-action="tv-enter"]').click());
  await sleep(700);
  const tv = await page.evaluate(() => {
    const scr = document.getElementById('tv-screen');
    const r = scr ? scr.getBoundingClientRect() : null;
    const body = document.querySelector('.tv-body');
    const right = document.querySelector('.tv-right');
    const cta = document.querySelector('.tv-preview-cta');
    const demo = document.querySelector('#tv-demo .demo-card');
    const list = document.getElementById('tv-list');
    const rot = document.querySelector('.tv-rotate');
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    return {
      attr: document.documentElement.getAttribute('data-tv'),
      modalGone: !document.querySelector('.cast-modal'),
      native: window.__nativeCalls.slice(),
      locks: window.__lockCalls.slice(),
      vw: window.innerWidth, vh: window.innerHeight,
      scr: rect(scr), right: rect(right), cta: rect(cta), demo: rect(demo),
      bodyCols: body ? getComputedStyle(body).gridTemplateColumns : '',
      listScroll: list ? list.scrollHeight > list.clientHeight : false,
      listH: list ? Math.round(list.getBoundingClientRect().height) : 0,
      plans: document.querySelectorAll('#tv-list .tv-plan').length,
      rotDisp: rot ? getComputedStyle(rot).display : 'missing',
      scrollW: document.documentElement.scrollWidth,
      scrollH: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)
    };
  });
  check('D 点击「进入横屏大屏」→ 大屏开启、弹层关闭、原生桥收到 landscape(true)', tv.attr === '1' && tv.modalGone && tv.native.indexOf(true) >= 0, { native: tv.native, attr: tv.attr });
  check('D 同时请求 screen.orientation.lock(landscape)', tv.locks.indexOf('lock:landscape') >= 0, tv.locks);
  check('E 横屏 844×390 大屏铺满且无溢出（scrollWidth/Height 不超视口）',
    tv.scr && Math.abs(tv.scr.h - tv.vh) <= 2 && tv.scrollW <= tv.vw && tv.scrollH <= tv.vh + 1, { scr: tv.scr, vw: tv.vw, vh: tv.vh, scrollW: tv.scrollW, scrollH: tv.scrollH });
  check('E 大屏两栏布局（列表 + 预览），右侧是同一行两列', tv.bodyCols.split(' ').length === 2, tv.bodyCols);
  check('E 课程列表可纵向滚动、15 门课与预览都在屏内', tv.plans === 15 && tv.listH > 80 && tv.listScroll && tv.right && tv.right.b <= tv.vh && tv.right.r <= tv.vw, { listH: tv.listH, right: tv.right, plans: tv.plans });
  check('E 开始按钮与示范预览都在右侧面板内、不出屏', tv.cta && tv.cta.b <= tv.right.b && tv.cta.b <= tv.vh && tv.demo && tv.demo.w > 90 && tv.demo.b <= tv.right.b, { cta: tv.cta, demo: tv.demo, right: tv.right });
  check('E 横屏时不显示「把手机横过来」提示', tv.rotDisp === 'none', tv.rotDisp);
  await sleep(2600);   /* 等进入大屏的 toast 消失后再截图 */
  await page.screenshot({ path: path.join(SHOTS, 'v4110-tv-landscape-844x390.png') });

  /* F 横屏播放器 */
  await page.evaluate(() => document.querySelector('.tv-start-btn').click());
  await sleep(1000);
  const pl = await page.evaluate(() => {
    const p = document.getElementById('player');
    const stage = document.querySelector('.player-stage');
    const ctrl = document.querySelector('.player-ctrl');
    const name = document.querySelector('.player-name');
    const ring = document.querySelector('.player-ring');
    const demo = document.querySelector('.player-demo .demo-card');
    const rect = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    return {
      player: !!p, tvPlayer: !!p && p.classList.contains('tv-player'),
      hasDemo: !!stage && stage.classList.contains('has-demo'),
      cols: stage ? getComputedStyle(stage).gridTemplateColumns : '',
      pRect: rect(p), stage: rect(stage), ctrl: rect(ctrl), name: rect(name), ring: rect(ring), demo: rect(demo),
      title: (document.querySelector('.pt-title b') || {}).textContent || '',
      vh: window.innerHeight, vw: window.innerWidth,
      scrollH: p ? p.scrollHeight : 0
    };
  });
  check('F 点击开始进入横屏播放器（.tv-player + 双栏 + 示范）', pl.player && pl.tvPlayer && pl.hasDemo && pl.cols.split(' ').length === 2 && pl.title.length >= 2, { title: pl.title, tvPlayer: pl.tvPlayer, hasDemo: pl.hasDemo, cols: pl.cols });
  check('F 横屏 844×390 播放器铺满屏，控制按钮与倒计时环都在屏内', pl.pRect && Math.abs(pl.pRect.h - pl.vh) <= 2 && pl.ctrl && pl.ctrl.b <= pl.vh && pl.ctrl.t > 0 && pl.ring && pl.ring.t >= 0 && pl.ring.b <= pl.vh && pl.demo && pl.demo.b <= pl.vh && pl.scrollH <= pl.vh + 2,
    { p: pl.pRect, ctrl: pl.ctrl, ring: pl.ring, demo: pl.demo, scrollH: pl.scrollH });
  await page.screenshot({ path: path.join(SHOTS, 'v4110-tv-player-844x390.png') });

  await page.keyboard.press('Escape');
  await sleep(450);
  const back = await page.evaluate(() => ({ player: !!document.getElementById('player'), attr: document.documentElement.getAttribute('data-tv'), tv: !!document.getElementById('tv-screen') }));
  check('F 第一次 Esc 退出播放器仍留在大屏', !back.player && back.attr === '1' && back.tv, back);
  await page.keyboard.press('Escape');
  await sleep(450);
  const exited = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-tv'),
    tv: !!document.getElementById('tv-screen'),
    stored: localStorage.getItem('fitfree.v1:tv'),
    native: window.__nativeCalls.slice(),
    locks: window.__lockCalls.slice()
  }));
  check('F 第二次 Esc 退出大屏并解除横屏（原生桥 landscape(false) + orientation.unlock）',
    exited.attr === null && !exited.tv && exited.stored === '0' && exited.native[exited.native.length - 1] === false && exited.locks.indexOf('unlock') >= 0,
    { attr: exited.attr, native: exited.native, locks: exited.locks });

  /* G 竖屏 390×844 打开大屏：单列 + 横过来提示 */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await page.goto(ROOT + '?g=' + Date.now() + '#tv', { waitUntil: 'networkidle2' });
  await sleep(800);
  const pt = await page.evaluate(() => {
    const rot = document.querySelector('.tv-rotate');
    const body = document.querySelector('.tv-body');
    const r = rot ? rot.getBoundingClientRect() : null;
    return {
      attr: document.documentElement.getAttribute('data-tv'),
      rotDisp: rot ? getComputedStyle(rot).display : 'missing',
      rotText: rot ? rot.textContent : '',
      rotRect: r ? { l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom) } : null,
      cols: body ? getComputedStyle(body).gridTemplateColumns : '',
      vw: window.innerWidth, vh: window.innerHeight,
      scrollW: document.documentElement.scrollWidth
    };
  });
  check('G 竖屏打开大屏：显示「把手机横过来」提示条且在屏内', pt.attr === '1' && pt.rotDisp === 'flex' && /把手机横过来/.test(pt.rotText) && pt.rotRect && pt.rotRect.l >= 0 && pt.rotRect.r <= pt.vw && pt.rotRect.b <= pt.vh, pt.rotRect);
  check('G 竖屏大屏退化为单列且不横向溢出', pt.cols.split(' ').length === 1 && pt.scrollW <= pt.vw, { cols: pt.cols, scrollW: pt.scrollW });
  await page.screenshot({ path: path.join(SHOTS, 'v4110-tv-portrait-390.png') });
  await page.evaluate(() => document.querySelector('[data-action="tv-exit"]').click());
  await sleep(300);

  /* H 版本与更新说明 */
  const ver = await page.evaluate(async () => {
    const meta = await fetch('version.json').then((r) => r.json());
    const app = await fetch('js/app.js').then((r) => r.text());
    const sw = await fetch('sw.js').then((r) => r.text());
    return {
      meta: meta,
      appOk: /const APP_VERSION = '4\.21\.0'/.test(app),
      tvLock: /function tvLockLandscape/.test(app) && /FitScreen/.test(app) && /tvLockLandscape\(true\)/.test(app),
      swOk: /const CACHE = 'fitfree-shell-v48'/.test(sw) && /const VERSION = '4\.21\.0'/.test(sw) && /'\.\/js\/cast\.js'/.test(sw)
    };
  });
  check('H 版本 4.21.0 / 缓存 fitfree-shell-v48（app.js / sw.js / version.json 一致）',
    ver.meta.version === '4.21.0' && ver.meta.cache === 'fitfree-shell-v48' && ver.appOk && ver.swOk, [ver.meta.version, ver.meta.cache]);
  check('H app.js 接入横屏锁（tvLockLandscape + FitScreen 原生桥）', ver.tvLock);
  check('H notes 4 条：首条写动态指导重做，次条写视角自动轮换，三条写在线语音 + 逐字字幕，末条保留 Q 版小骷髅 / 教练跟练 / 投屏 2.0 与轻健身',
    Array.isArray(ver.meta.notes) && ver.meta.notes.length === 4 && /更新/.test(ver.meta.notes[0]) && /胶囊/.test(ver.meta.notes[0]) && /自动轮换/.test(ver.meta.notes[2]) && /在线/.test(ver.meta.notes[2]) && /逐字字幕/.test(ver.meta.notes[2]) && /Q 版小骷髅/.test(ver.meta.notes[3]) && /教练跟练/.test(ver.meta.notes[3]) && /投屏 2\.0/.test(ver.meta.notes[3]) && /轻健身/.test(ver.meta.notes[3]));
  check('H 新增说明：投屏卡 / 投屏中心样式写入 css（.cast-tabs / .tv-rotate / 横屏媒体查询）',
    /\.cast-tabs \{/.test(fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')) && /@media \(orientation: landscape\)/.test(fs.readFileSync(path.join(__dirname, '..', 'css', 'style.css'), 'utf8')));

  check('控制台 0 报错', errs.length === 0, errs);
  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.21.0 投屏 2.0（手机连电视 + 横屏大屏）：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
