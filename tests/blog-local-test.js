/* 本地预览（非发布域名）：云能力停用 → 游客模式离线版，身体打卡只显示说明，不影响其它功能 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  p.on('requestfailed', (r) => errs.push('reqfail: ' + r.url().slice(0, 120)));
  await p.setViewport({ width: 390, height: 844, isMobile: true });
  await p.goto(BASE + '#me', { waitUntil: 'networkidle2' });
  await sleep(1000);
  const me = await p.evaluate(() => ({
    cloud: (document.querySelector('#cloud-card') || {}).textContent || '',
    blog: (document.querySelector('#blog-card') || {}).textContent || '',
    blogBtns: document.querySelectorAll('#blog-card [data-action="blog-open"], #blog-card [data-action="blog-trend"], #blog-card [data-action="cloud-open-login"]').length,
    enabled: window.FitCloud ? window.FitCloud.enabled : null,
    ov: document.documentElement.scrollWidth - window.innerWidth
  }));
  ok(me.enabled === false, '本地预览：FitCloud.enabled=false，云能力停用且不发请求', me.enabled);
  ok(/游客模式/.test(me.cloud), '「我的」云卡显示游客模式（本地离线版）', me.cloud.slice(0, 40));
  ok(/身体打卡/.test(me.blog) && /需登录账号/.test(me.blog), '身体打卡卡只显示说明，无打卡入口', me.blog.slice(0, 60));
  ok(me.blogBtns === 0, '游客/离线模式下不出现打卡或趋势按钮', me.blogBtns);
  ok(me.ov <= 0, '390 宽无横向溢出', me.ov);
  /* 其它功能照常：首页 / 跟练 / 知识饮食 / 开始一次训练 */
  const flow = await p.evaluate(async () => {
    const wait = () => new Promise((r) => setTimeout(r, 120));
    const click = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
    click('[data-action="nav"][data-view="home"]'); await wait();
    const home = !!document.querySelector('.hero, .home-hero, .home-wrap');
    const hm = document.querySelector('#home-mode');
    const mode = hm ? { cls: hm.className, txt: hm.textContent.replace(/\s+/g, ' ').slice(0, 80), login: !!hm.querySelector('[data-action="cloud-open-login"]'), guest: !!hm.querySelector('[data-action="home-guest"]'), opts: hm.querySelectorAll('.hm-opt').length } : null;
    click('[data-action="nav"][data-view="plans"]'); await wait();
    const plans = document.querySelectorAll('.plan-card, [data-action="open-plan"]').length;
    const knowledgeNav = click('.side-nav [data-action="nav"][data-view="knowledge"], [data-action="nav"][data-view="knowledge"]'); await wait();
    const ktab = click('[data-action="k-tab"][data-tab="diet"], [data-action="nav"][data-tab="diet"]'); await wait();
    const diet = !!document.querySelector('.diet-wrap');
    const ai = !!document.querySelector('#diet-ai-card');
    click('[data-action="nav"][data-view="me"]'); await wait();
    click('[data-action="blog-open"]'); await wait();
    return { home, mode, plans, knowledgeNav, ktab, diet, ai, blogSheet: !!document.querySelector('#blog-weight') };
  });
  ok(flow.mode && /is-offline/.test(flow.mode.cls) && /游客模式 · 本地离线版/.test(flow.mode.txt) && flow.mode.login === true && flow.mode.guest === false && flow.mode.opts === 0, '本地离线版首页显示游客模式卡：无游客选择 / 无选择卡，仅保留登录说明入口', flow.mode);
  ok(flow.plans >= 1 && flow.diet && flow.ai, '跟练 / 饮食 / AI 卡在游客离线模式下照常可用', flow);
  ok(flow.blogSheet === false, '无打卡入口时不会打开打卡表单（容错）', flow.blogSheet);
  ok(errs.length === 0, '0 控制台错误 / 0 失败请求', errs.slice(0, 4));
  console.log('\n===== 本地游客模式：' + pass + ' passed, ' + fail + ' failed =====');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
