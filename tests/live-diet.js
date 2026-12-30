const puppeteer = require('puppeteer-core');
const EDGE = 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM#knowledge/diet';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
function ck(n, ok, x) { ok ? pass++ : fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x !== undefined ? ' | ' + JSON.stringify(x) : '')); }
(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [], bad = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(2500);
  const r = await p.evaluate(async () => {
    try { await Promise.race([navigator.serviceWorker.ready, new Promise((res) => setTimeout(res, 9000))]); } catch (e) {}
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    return {
      active: (document.querySelector('.subtabs button.active') || {}).textContent,
      diet: !!window.FIT_DIET, dishes: window.FIT_DIET ? window.FIT_DIET.dishes.length : 0,
      kcal: (document.querySelector('.dh-kcal b') || {}).textContent,
      menu: (document.querySelector('.dmenu-top h3') || {}).textContent,
      meals: document.querySelectorAll('.dmenu-meal').length,
      dishCards: document.querySelectorAll('.diet-dish').length,
      ov: document.documentElement.scrollWidth - window.innerWidth,
      sw: !!(reg && reg.active),
      keys: keys,
      bar: !!document.querySelector('#update-bar-root .update-bar'),
      ver: (document.querySelector('.topbar') || {}).textContent ? 'ok' : ''
    };
  });
  ck('线上饮食页正常：减脂餐目标 1460 千卡 / 4 餐 / 38 菜品 / 无溢出', r.active === '饮食' && r.diet && r.dishes === 38 && r.kcal === '1460' && r.meals === 4 && r.dishCards === 38 && r.ov <= 1, r);
  ck('线上 SW v39 已激活，缓存目录为 fitfree-shell-v39', r.sw && r.keys.indexOf('fitfree-shell-v39') >= 0, r.keys);
  ck('线上未误报可更新', r.bar === false, { bar: r.bar });
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(1200);
  const me = await p.evaluate(() => ({
    push: (document.querySelector('.up-push') || {}).textContent || '',
    chip: (document.querySelector('.up-push .chip') || {}).textContent || '',
    ver: (document.querySelector('.update-card .ic-main b') || {}).textContent || '',
    ov: document.documentElement.scrollWidth - window.innerWidth
  }));
  ck('线上「我的」出现新版本推送开关且版本 v4.13.0', /新版本推送/.test(me.push) && me.chip === '开启推送' && /v4\.13\.0/.test(me.ver) && me.ov <= 1, me);
  ck('线上 0 个 4xx/5xx', bad.length === 0, bad.slice(0, 3));
  ck('线上 0 控制台错误', errs.length === 0, errs.slice(0, 3));
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  await b.close();
  process.exit(fail ? 1 : 0);
})();
