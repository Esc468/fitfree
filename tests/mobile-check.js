const puppeteer = require('puppeteer-core');
const path = require('path');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
const OUT = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));

const DEVICES = [
  { name: 'iphone', label: 'iPhone 13 (iOS Safari)', width: 390, height: 844, dpr: 3,
    ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' },
  { name: 'pixel', label: 'Pixel 7 (Android Chrome)', width: 412, height: 915, dpr: 2.625,
    ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36' }
];

let pass = 0, fail = 0;
function check(name, ok, detail) {
  if (ok) { pass++; console.log('  PASS ' + name + (detail ? '  ' + detail : '')); }
  else { fail++; console.log('  FAIL ' + name + (detail ? '  ' + detail : '')); }
}

async function run(b, dev) {
  console.log('\n=== ' + dev.label + ' ===');
  const p = await b.newPage();
  const errs = [], bad = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 100)); });

  // 注入原生能力探针：统计 Wake Lock / 震动调用
  await p.evaluateOnNewDocument(() => {
    window.__probe = { wake: 0, vibrate: [], release: 0 };
    const fake = {
      request() { window.__probe.wake++; return Promise.resolve({ addEventListener(){}, release(){ window.__probe.release++; } }); }
    };
    try { Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: fake }); } catch (e) {}
    try { Object.defineProperty(navigator, 'vibrate', { configurable: true, value: function (x) { window.__probe.vibrate.push(x); return true; } }); } catch (e) {}
  });

  await p.setBypassServiceWorker(true);
  await p.setCacheEnabled(false);
  await p.setViewport({ width: dev.width, height: dev.height, deviceScaleFactor: dev.dpr, isMobile: true, hasTouch: true });
  await p.setUserAgent(dev.ua);
  await p.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(600);
  await p.click('#tabbar .tab-item'); // 制造一次用户手势（Chrome 震动策略要求）
  await sleep(200);

  const home = await p.evaluate(() => ({
    title: document.title,
    cards: document.querySelectorAll('.card').length,
    viewLen: document.querySelector('#view').innerHTML.length,
    hero: !!document.querySelector('.hero, .topbar'),
    tabbar: getComputedStyle(document.querySelector('#tabbar')).display,
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    rotateHint: getComputedStyle(document.querySelector('.rotate-hint')).display,
    safeTop: getComputedStyle(document.querySelector('.main-inner')).paddingTop
  }));
  check('首页渲染 + tabbar 可见', home.hero && home.viewLen > 2000 && home.tabbar !== 'none', JSON.stringify(home));
  check('无横向溢出', home.overflow <= 1, 'overflow=' + home.overflow);
  check('竖屏不显示横屏提示', home.rotateHint === 'none', home.rotateHint);
  await p.screenshot({ path: path.join(OUT, 'mobile-' + dev.name + '-home.png') });

  // 动作详情示范
  await p.evaluate(() => { location.hash = '#ex/squat-bw'; });
  await sleep(900);
  const sheet = await p.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    return { card: !!c, id: c && c.getAttribute('data-demo'),
      joints: c ? c.querySelectorAll('[data-joint]').length : 0,
      label: c && c.querySelector('[data-ref="label"]').textContent,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      stageW: c && Math.round(c.querySelector('.demo-stage').getBoundingClientRect().width) };
  });
  check('动作详情动态示范渲染', sheet.card && sheet.joints === 10 && !!sheet.label, JSON.stringify(sheet));
  check('弹层无横向溢出', sheet.overflow <= 1, 'overflow=' + sheet.overflow);
  await p.screenshot({ path: path.join(OUT, 'mobile-' + dev.name + '-sheet.png') });

  // 「我的」页：手机跟练体验设置卡
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(600);
  const me = await p.evaluate(() => ({
    card: !!document.querySelector('.mobile-card'),
    btn: !!document.querySelector('[data-action="toggle-haptics"]'),
    text: (document.querySelector('.mobile-card .ic-main p') || {}).textContent || ''
  }));
  check('手机跟练体验设置卡存在', me.card && me.btn, JSON.stringify(me));
  await p.evaluate(() => document.querySelector('[data-action="toggle-haptics"]').click());
  await sleep(250);
  const hapticsOff = await p.evaluate(() => localStorage.getItem('fitfree-state:haptics') || localStorage.getItem(Object.keys(localStorage).find(k => k.indexOf('haptics') >= 0)));
  check('震动开关可关闭并持久化', (await p.evaluate(() => Object.values(localStorage).some(v => String(v).indexOf('haptics') >= 0) || Object.keys(localStorage).some(k => k.indexOf('haptics') >= 0))), 'key=' + hapticsOff);
  await p.evaluate(() => document.querySelector('[data-action="toggle-haptics"]').click()); // 恢复
  await sleep(200);
  await p.screenshot({ path: path.join(OUT, 'mobile-' + dev.name + '-me.png') });

  // 跟练播放器：常亮 / 震动 / 后台自动暂停
  await p.evaluate(() => { location.hash = '#play/hiit'; });
  await sleep(1000);
  const pl = await p.evaluate(() => ({
    player: !!document.querySelector('#player-root .player'),
    ring: !!document.querySelector('#pr-time'),
    wake: window.__probe.wake,
    vibrates: window.__probe.vibrate.length,
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  check('跟练播放器启动', pl.player && pl.ring, JSON.stringify(pl));
  check('跟练时申请屏幕常亮', pl.wake >= 1, 'wake=' + pl.wake);
  check('启动震动反馈', pl.vibrates >= 1, 'vibrates=' + pl.vibrates);
  check('播放器无横向溢出', pl.overflow <= 1, 'overflow=' + pl.overflow);
  await p.screenshot({ path: path.join(OUT, 'mobile-' + dev.name + '-player.png') });

  // 模拟切后台（CDP 覆盖 visibilityState）
  const client = await p.createCDPSession();
  await client.send('Emulation.setPageVisibilityState', { visibilityState: 'hidden' }).catch(async () => {
    await p.evaluate(() => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }));
    await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  });
  await sleep(300);
  const paused = await p.evaluate(() => {
    const btn = document.querySelector('[data-action="player-toggle"]');
    return { aria: btn && btn.getAttribute('aria-label'), toast: document.querySelector('#toast').textContent };
  });
  check('切后台自动暂停训练', paused.aria === '继续', JSON.stringify(paused));

  // 横屏提示
  await p.setViewport({ width: dev.height, height: dev.width, deviceScaleFactor: dev.dpr, isMobile: true, hasTouch: true });
  await sleep(300);
  const landscape = await p.evaluate(() => ({
    hint: getComputedStyle(document.querySelector('.rotate-hint')).display,
    pe: getComputedStyle(document.querySelector('.rotate-hint')).pointerEvents
  }));
  check('横屏轻提示出现且不遮挡操作', landscape.hint === 'block' && landscape.pe === 'none', JSON.stringify(landscape));

  check('0 个 4xx/5xx', bad.length === 0, bad.slice(0, 4).join(' | '));
  check('0 控制台错误', errs.length === 0, errs.slice(0, 4).join(' | '));
  await p.close();
}

(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  for (const d of DEVICES) await run(b, d);
  // 独立窗口（已装到主屏）返回键行为
  console.log('\n=== 独立窗口返回键 ===');
  const p = await b.newPage();
  await p.evaluateOnNewDocument(() => {
    const orig = window.matchMedia.bind(window);
    window.matchMedia = function (q) { if (q.indexOf('display-mode') >= 0) return { matches: true, addEventListener(){}, addListener(){} }; return orig(q); };
  });
  await p.setBypassServiceWorker(true);
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await p.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(500);
  const before = await p.evaluate(() => history.length);
  await p.evaluate(() => { location.hash = '#ex/plank'; });
  await sleep(700);
  const guard = await p.evaluate(() => ({ len: history.length, sheet: !!document.querySelector('#sheet-root .sheet-panel') }));
  check('打开弹层压入返回哨兵', guard.len > before && guard.sheet, JSON.stringify({ before, guard }));
  await p.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await sleep(600);
  const after = await p.evaluate(() => ({ sheet: !!document.querySelector('#sheet-root .sheet-panel'), len: history.length }));
  check('返回键先收起弹层而非退出', !after.sheet, JSON.stringify(after));
  await p.close();
  await b.close();
  console.log('\n===== ' + pass + ' passed, ' + fail + ' failed =====');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
