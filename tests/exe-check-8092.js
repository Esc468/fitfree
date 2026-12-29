/* 验证 exe 启动器提供的站点：应用渲染、示范动画、SW/PWA 注册、无错误 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:8092/index.html#ex/squat-bw';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.setViewport({ width: 1000, height: 860 });
  await p.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(900);
  const r = await p.evaluate(async () => {
    const card = document.querySelector('#sheet-root .demo-card');
    const d1 = card && card.querySelector('[data-ref="torsoWear"]').getAttribute('d');
    const sw = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    return {
      title: document.title,
      card: !!card,
      id: card && card.getAttribute('data-demo'),
      wear: d1,
      joints: card ? card.querySelectorAll('[data-joint]').length : 0,
      label: card && card.querySelector('[data-ref="label"]').textContent,
      swActive: !!(sw && sw.active),
      caches: keys,
      manifest: !!document.querySelector('link[rel="manifest"]')
    };
  });
  await sleep(600);
  const d2 = await p.evaluate(() => document.querySelector('#sheet-root [data-ref="torsoWear"]').getAttribute('d'));
  console.log(JSON.stringify(r, null, 2));
  console.log('动画在跑:', r.wear !== d2, r.wear, '->', d2);
  console.log('错误:', errs.length ? errs.slice(0, 4).join(' | ') : '无');
  await b.close();
  const ok = r.title.indexOf('FitFree') >= 0 && r.card && r.id === 'squat-bw' && r.joints === 10 &&
    r.label && r.swActive && r.manifest && r.wear !== d2 && !errs.length;
  console.log(ok ? '=== EXE 自检通过 ===' : '=== EXE 自检失败 ===');
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
