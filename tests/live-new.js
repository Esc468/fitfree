/* 线上版新功能冒烟：SW v27、7 视角、发力详解、语音、音乐卡、热更新状态、无 4xx / 控制台错误 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const URL = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const ck = (n, ok, d) => { ok ? (pass++, console.log('PASS ' + n + (d ? ' | ' + JSON.stringify(d) : ''))) : (fail++, console.log('FAIL ' + n + (d ? ' | ' + JSON.stringify(d) : ''))); };
(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [], bad = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 110)); });
  await p.setViewport({ width: 400, height: 860, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(URL, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(4200);
  const base = await p.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const keys = await caches.keys();
    const view = document.querySelector('#view');
    return {
      title: document.title, keys, active: !!(reg && reg.active), ctrl: !!navigator.serviceWorker.controller,
      detail: Object.keys(window.FIT_DETAIL || {}).length, music: !!window.FitMusic, voice: !!window.FitVoice,
      foot: ((document.querySelector('.foot-note') || {}).textContent || '').slice(0, 26),
      hero: document.querySelectorAll('.home-menu-item').length, bar: !!document.querySelector('#update-bar-root .update-bar'),
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  ck('线上首页正常（4 项主菜单）+ SW 激活接管 + 新数据/音乐/语音引擎就位', base.hero === 4 && base.keys.indexOf('fitfree-shell-v45') >= 0 && base.active && base.ctrl && base.detail === 87 && base.music && base.voice && base.overflow <= 1, base);
  ck('线上版本号 4.18.0 且未误报可更新', /v4\.18\.0/.test(base.foot) && base.bar === false, { foot: base.foot, bar: base.bar });

  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(900);
  const me = await p.evaluate(() => {
    const v = document.querySelector('#view');
    const c = v.querySelector('.music-card'), u = v.querySelector('.update-card');
    return { music: !!c, update: !!u, upText: u ? u.textContent.slice(0, 30) : '', volChips: c ? c.querySelectorAll('[data-action="music-vol"]').length : 0, overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  ck('线上「我的」有音乐卡与版本卡且不溢出', me.music && me.update && me.volChips === 3 && /版本与热更新 · v4\.18\.0/.test(me.upText) && me.overflow <= 1, me);

  await p.evaluate(() => { location.hash = '#ex/pushup-standard'; });
  await sleep(1000);
  const ex = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { rows: root.querySelectorAll('.dm-row').length, angles: root.querySelectorAll('.dd-angle').length, views: root.querySelectorAll('.demo-view').length, focus: (root.querySelector('.demo-focus-tag') || {}).textContent, overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  await p.evaluate(() => document.querySelector('#sheet-root .dd-angle[data-view="iso"]').click());
  await sleep(400);
  const sw = await p.evaluate(() => ({ stage: document.querySelector('#sheet-root .demo-stage').getAttribute('data-view'), on: document.querySelector('#sheet-root .demo-view.on').dataset.view }));
  ck('线上详情页多角度讲解与切换正常', ex.rows >= 3 && ex.angles === 9 && ex.views === 9 && /发力点 · 胸大肌/.test(ex.focus || '') && sw.stage === 'iso' && sw.on === 'iso' && ex.overflow <= 1, { ex, sw });

  const noBad = bad.filter((x) => x.indexOf('favicon') < 0);
  ck('线上 0 个 4xx/5xx', noBad.length === 0, noBad.slice(0, 4));
  ck('线上 0 控制台错误', errs.length === 0, errs.slice(0, 4));
  await ctx.close();
  await b.close();
  console.log('\n=== 线上冒烟 ' + pass + '/' + (pass + fail) + ' ===');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
