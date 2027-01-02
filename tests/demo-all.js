/* 遍历 87 个动作，验证每个示范都能渲染 + SW 预缓存清单 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8089/index.html';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const src = fs.readFileSync('C:/Users/Administrator/WorkBuddy/2026-12-29-15-25-53/fitfree/js/data.js', 'utf8');
const ids = src.split('const EXERCISES = [')[1].split('const PLANS')[0].match(/id: '([a-z0-9-]+)', name:/g).map(s => s.match(/id: '([^']+)'/)[1]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setBypassServiceWorker(true);
  await page.setViewport({ width: 1100, height: 860 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });

  let ok = 0; const bad = [];
  for (const id of ids) {
    await page.evaluate(h => { location.hash = '#ex/' + h; }, id);
    await sleep(130);
    const r = await page.evaluate(() => {
      const c = document.querySelector('#sheet-root .demo-card');
      if (!c) return { ok: false, why: 'no card' };
      const d = c.querySelector('[data-ref="torso"]').getAttribute('d');
      const label = c.querySelector('[data-ref="label"]').textContent;
      const sub = c.querySelector('[data-ref="sub"]').textContent;
      const bar = c.querySelector('[data-ref="bar"]').style.width;
      return { ok: !!(d && d.length > 5 && label && sub), id: c.getAttribute('data-demo'), label, sub: sub.length, bar };
    });
    if (r.ok && r.id === id) ok++; else bad.push(id + ':' + JSON.stringify(r));
  }
  console.log('动作示范渲染 ' + ok + '/' + ids.length + (bad.length ? ' | 失败: ' + bad.join(' ; ') : ''));

  /* 资源可达性（SW 预缓存清单） */
  const urls = ['./', './index.html', './css/style.css', './js/data.js', './js/anim-data.js', './js/anim.js', './js/app.js', './manifest.webmanifest',
    './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon-180.png'];
  const codes = await page.evaluate(async (list) => {
    const out = [];
    for (const u of list) { try { const r = await fetch(u, { cache: 'no-store' }); out.push(u + ':' + r.status); } catch (e) { out.push(u + ':ERR'); } }
    return out;
  }, urls);
  console.log('预缓存清单:', codes.join(' '));
  console.log('全部 200:', codes.every(c => c.endsWith(':200')));
  console.log('页面错误:', errors.length ? errors.slice(0, 5).join(' | ') : '无');
  await browser.close();
  process.exit(ok === ids.length && codes.every(c => c.endsWith(':200')) && !errors.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
