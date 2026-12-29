/* SW v17：注册、预缓存清单（含 anim-detail.js / music.js / voice.js / version.json）、离线打开 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(1500);
  const info = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    const items = keys.length ? await (await caches.open(keys[0])).keys() : [];
    let appVer = '';
    try {
      const hit = await caches.match('js/app.js');
      appVer = hit ? ((/APP_VERSION = '[^']+'/.exec(await hit.text()) || [''])[0]) : '';
    } catch (e) { appVer = 'err'; }
    return { reg: !!reg, active: !!(reg && reg.active), keys, items: items.map(r => new URL(r.url).pathname.split('/').pop() || '/'), appVer, ctrl: !!navigator.serviceWorker.controller };
  });
  console.log('SW:', JSON.stringify(info));
  await page.setOfflineMode(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(900);
  const offline = await page.evaluate(() => ({
    anim: !!window.FitAnim, count: Object.keys(window.FIT_ANIM || {}).length,
    detail: Object.keys(window.FIT_DETAIL || {}).length, music: !!window.FitMusic, voice: !!window.FitVoice,
    hash: location.hash, card: !!document.querySelector('.demo-card'), title: document.title,
    foot: (document.querySelector('.foot-note') || {}).textContent.slice(0, 30)
  }));
  console.log('离线刷新:', JSON.stringify(offline));
  const need = ['index.html', 'style.css', 'app.js', 'anim.js', 'anim-detail.js', 'anim-data.js', 'music.js', 'voice.js', 'cloud.js', 'data.js', 'diet-data.js', 'version.json'];
  const missing = need.filter(n => info.items.indexOf(n) < 0);
  console.log('预缓存缺少:', missing.length ? missing.join(',') : '无');
  console.log('错误:', errs.length ? errs.join(' | ') : '无');
  await browser.close();
  const ok = info.active && info.ctrl && info.keys.indexOf('fitfree-shell-v17') >= 0 && info.items.length >= 17 && !missing.length &&
    offline.anim && offline.count === 78 && offline.detail === 75 && offline.music && offline.voice && !errs.length;
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
