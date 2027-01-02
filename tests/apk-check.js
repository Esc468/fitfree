const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const FILE = 'file:///C:/Users/Administrator/WorkBuddy/2026-12-29-20-15-47/apk-build/project/assets/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { ok ? (pass++, console.log('  PASS ' + n + (d ? '  ' + d : ''))) : (fail++, console.log('  FAIL ' + n + (d ? '  ' + d : ''))); };

(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.goto(FILE, { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(700);

  const home = await p.evaluate(() => ({
    title: document.title,
    viewLen: document.querySelector('#view').innerHTML.length,
    hero: !!document.querySelector('.hero'),
    back: typeof window.FitFreeBack,
    anim: typeof window.FitAnim,
    specs: window.FitAnim ? Object.keys(window.FitAnim.specs()).length : 0,
    analytics: document.querySelectorAll('script[src*="analytics"]').length,
    overflow: document.documentElement.scrollWidth - window.innerWidth
  }));
  ck('离线 file:// 首页正常渲染', home.hero && home.viewLen > 10000, JSON.stringify(home));
  ck('87 个动作 + 3 条使用教学示范数据就位', home.specs === 90, 'specs=' + home.specs);
  ck('离线副本无外链统计请求', home.analytics === 0, 'analytics=' + home.analytics);
  ck('APK 返回键桥可用', home.back === 'function' && home.anim === 'object', home.back + '/' + home.anim);
  ck('无横向溢出', home.overflow <= 1, 'overflow=' + home.overflow);

  await p.evaluate(() => { location.hash = '#ex/squat-bw'; });
  await sleep(900);
  const demo = await p.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    return { card: !!c, joints: c ? c.querySelectorAll('[data-joint]').length : 0,
      label: c && c.querySelector('[data-ref="label"]').textContent,
      trail: c && c.querySelector('[data-ref="trail1"]').getAttribute('d').length,
      shoe: c && c.querySelector('[data-ref="shoeN"]').getAttribute('transform') };
  });
  ck('动态示范（含残影/鞋）离线渲染', demo.card && demo.joints === 10 && demo.trail > 40 && !!demo.shoe, JSON.stringify(demo));

  // 返回键桥：打开弹层 -> 调 FitFreeBack -> 关闭
  const back = await p.evaluate(() => {
    const before = !!document.querySelector('#sheet-root .sheet-panel');
    const r = window.FitFreeBack();
    return { before, r, after: !!document.querySelector('#sheet-root .sheet-panel') };
  });
  ck('返回键桥收起弹层', back.before && back.r === true && !back.after, JSON.stringify(back));

  await p.evaluate(() => { location.hash = '#play/hiit'; });
  await sleep(800);
  const pl = await p.evaluate(() => ({ player: !!document.querySelector('#player-root .player'), ring: !!document.querySelector('#pr-time') }));
  ck('离线跟练播放器可启动', pl.player && pl.ring, JSON.stringify(pl));

  ck('0 控制台错误', errs.length === 0, errs.slice(0, 5).join(' | '));
  await p.screenshot({ path: 'C:/Users/Administrator/AppData/Local/Temp/fit-test/shots/apk-offline.png' });
  await b.close();
  console.log('\n===== ' + pass + ' passed, ' + fail + ' failed =====');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
