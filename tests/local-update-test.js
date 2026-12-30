/* 本地离线版（APK / exe）检查线上新版 · 本地验证
 * 用 window.__FITFREE_LOCAL_BUILD__ 模拟 exe / apk 形态，拦截线上 version.json：
 *   启动自动检查 → 顶部「发现线上新版本 · 下载新版」浮条 + 「我的」版本卡（更新说明 / 下载新版 / 打开在线版）
 *   下载链接按平台区分（exe → FitFree.exe，apk → FitFree.apk）
 *   稍后提醒持久化（同一版本不再弹浮条）、检查更新（有新 / 已是最新 / 无网络 / 返回异常）
 *   对照：不带标记的线上形态不走本地检查（仍是 SW 热更新卡片）
 * 运行：python -m http.server 8089 起在仓库根目录，然后 node tests/local-update-test.js
 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
const MANIFEST = 'https://esc468.github.io/fitfree/version.json';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const NEW_VER = { version: '4.15.1', build: '2026-12-30', cache: 'fitfree-shell-v43', notes: ['本地版更新实测：支持检测线上新版', '第二条更新说明'] };
const SAME_VER = { version: '4.15.0', build: '2026-12-30', cache: 'fitfree-shell-v42', notes: ['当前版本'] };

async function makePage(b, mark) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await p.setBypassServiceWorker(true);
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const state = { mode: 'new', remoteHits: 0, allHits: 0 };
  if (mark) await p.evaluateOnNewDocument((m) => { window.__FITFREE_LOCAL_BUILD__ = m; window.__opened = []; window.open = function (u) { window.__opened.push(String(u)); return {}; }; }, mark);
  else await p.evaluateOnNewDocument(() => { window.__opened = []; window.open = function (u) { window.__opened.push(String(u)); return {}; }; });
  await p.setRequestInterception(true);
  p.on('request', (req) => {
    if (req.url().indexOf('https://esc468.github.io/fitfree/version.json') === 0) {
      state.remoteHits++;
      if (state.mode === 'new') req.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: JSON.stringify(NEW_VER) });
      else if (state.mode === 'same') req.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: JSON.stringify(SAME_VER) });
      else req.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: '{}' });
    } else req.continue();
  });
  return { ctx, p, errs, state };
}

const readBar = (p) => p.evaluate(() => {
  const b = document.querySelector('#update-bar-root .update-bar');
  return { show: !!b, text: b ? b.textContent.replace(/\s+/g, ' ').trim() : '', actions: b ? Array.from(b.querySelectorAll('[data-action]')).map((x) => x.getAttribute('data-action')) : [] };
});
const readCard = (p) => p.evaluate(() => {
  const c = document.querySelector('#view .update-card');
  return {
    text: c ? c.textContent.replace(/\s+/g, ' ').trim() : '',
    title: c ? ((c.querySelector('.ic-main b') || {}).textContent || '') : '',
    notes: c ? c.querySelectorAll('.up-notes li').length : 0,
    actions: c ? Array.from(c.querySelectorAll('[data-action]')).map((x) => x.getAttribute('data-action')) : [],
    toast: (document.querySelector('#toast') || {}).textContent || '',
    opened: window.__opened || []
  };
});

(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });

  /* ============ 一、exe 形态：启动自动检查 → 浮条 + 版本卡 ============ */
  const A = await makePage(b, 'exe');
  await A.p.goto(BASE + '#home', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(2400);
  let bar = await readBar(A.p);
  ok(A.state.remoteHits >= 1, 'exe 形态：启动 1.2 秒后自动检查线上 version.json', { hits: A.state.remoteHits });
  ok(bar.show && /发现线上新版本 v4\.15\.1/.test(bar.text) && bar.actions.indexOf('local-download') >= 0 && bar.actions.indexOf('dismiss-local-update') >= 0, '首页顶部出现「发现线上新版本 · 下载新版」浮条', bar);
  await A.p.evaluate(() => { location.hash = '#me'; });
  await sleep(600);
  let card = await readCard(A.p);
  ok(/版本与更新 · v4\.15\.0（本地离线版）/.test(card.title), '「我的」版本卡标题标明本地离线版与当前版本', card.title);
  ok(/发现线上新版本 v4\.15\.1/.test(card.text) && card.notes === 2 && /本地版更新实测/.test(card.text), '版本卡显示线上新版本号与更新说明', { notes: card.notes, text: card.text.slice(0, 80) });
  ok(card.actions.indexOf('local-download') >= 0 && card.actions.indexOf('check-update') >= 0 && card.actions.indexOf('local-open-online') >= 0, '版本卡提供「下载新版 / 检查更新 / 打开在线版」', card.actions);
  ok(card.actions.indexOf('apply-update') < 0 && !/新版本推送/.test(card.text), '本地版不显示在线热更新专属的「一键更新」与推送开关', card.actions);

  /* 下载新版（exe → FitFree.exe；不在当前页跳走） */
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="local-download"]').click());
  await sleep(250);
  card = await readCard(A.p);
  ok(card.opened.length === 1 && card.opened[0] === 'https://github.com/Esc468/fitfree/releases/latest/download/FitFree.exe', 'exe 点「下载新版」→ 打开 GitHub Releases 的 FitFree.exe 下载地址', card.opened);
  ok(A.p.url().indexOf('http://127.0.0.1:8089/index.html') === 0, '点下载不会离开当前应用页面', A.p.url());

  /* 打开在线版 */
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="local-open-online"]').click());
  await sleep(250);
  card = await readCard(A.p);
  ok(card.opened.length === 2 && card.opened[1] === 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM', '点「打开在线版」→ 打开带 sharecode 的线上主站（始终最新）', card.opened[1]);

  /* 稍后提醒：浮条收起并记住，重载后不再弹；版本卡仍提示有新版本 */
  await A.p.evaluate(() => { window.scrollTo(0, 0); document.querySelector('#update-bar-root [data-action="dismiss-local-update"]').click(); });
  await sleep(300);
  bar = await readBar(A.p);
  ok(!bar.show, '点浮条关闭 → 浮条收起', bar);
  await A.p.reload({ waitUntil: 'domcontentloaded' });
  await sleep(2200);
  bar = await readBar(A.p);
  card = await readCard(A.p);
  ok(!bar.show, '重载后同一版本不再弹浮条（稍后提醒已持久化）', bar);
  ok(/发现线上新版本 v4\.15\.1/.test(card.text), '稍后提醒不影响版本卡里的更新入口', card.text.slice(0, 60));

  /* 手动检查：已是最新 / 无网络 / 返回异常 */
  A.state.mode = 'same';
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  await sleep(600);
  card = await readCard(A.p);
  ok(/已是最新版本 · v4\.15\.0/.test(card.toast) && /（本地离线版）已是最新版本 · 上次检查/.test(card.text) && !/发现线上新版本/.test(card.text) && card.actions.indexOf('local-download') < 0, '手动检查（线上同为 4.15.0）→ 提示已是最新版本，下载按钮收起', { toast: card.toast, head: card.text.slice(0, 40) });

  A.state.mode = 'bad';
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  await sleep(600);
  card = await readCard(A.p);
  ok(/检查线上新版本失败/.test(card.toast) && /检查线上新版本失败/.test(card.text), '线上版本文件异常 → 明确提示检查失败，不误报已是最新', card.toast);

  await A.p.setOfflineMode(true);
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  await sleep(500);
  card = await readCard(A.p);
  ok(/当前没有网络/.test(card.toast) && /当前没有网络/.test(card.text), '断网时手动检查 → 提示当前没有网络', card.toast);
  await A.p.setOfflineMode(false);
  await sleep(500);

  A.state.mode = 'new';
  await A.p.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  await sleep(600);
  card = await readCard(A.p);
  bar = await readBar(A.p);
  ok(/发现线上新版本 v4\.15\.1/.test(card.toast) && /发现线上新版本 v4\.15\.1/.test(card.text) && card.actions.indexOf('local-download') >= 0, '恢复联网后手动检查 → 再次发现 v4.15.0 并给出下载按钮', card.toast);
  ok(A.errs.length === 0, 'exe 流程 0 控制台错误 / 0 页面异常', A.errs.slice(0, 3));
  await A.ctx.close();

  /* ============ 二、APK 形态：下载链接指向 FitFree.apk ============ */
  const B = await makePage(b, 'apk');
  await B.p.goto(BASE + '#me', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(2300);
  let bcard = await readCard(B.p);
  ok(/发现线上新版本 v4\.15\.1/.test(bcard.text) && bcard.actions.indexOf('local-download') >= 0, 'APK 形态：同样在版本卡提示线上新版本', bcard.text.slice(0, 60));
  await B.p.evaluate(() => document.querySelector('#view .update-card [data-action="local-download"]').click());
  await sleep(250);
  bcard = await readCard(B.p);
  ok(bcard.opened.length === 1 && bcard.opened[0] === 'https://github.com/Esc468/fitfree/releases/latest/download/FitFree.apk', 'APK 点「下载新版」→ 打开 GitHub Releases 的 FitFree.apk 下载地址', bcard.opened);
  ok(B.errs.length === 0, 'APK 流程 0 控制台错误 / 0 页面异常', B.errs.slice(0, 3));
  await B.ctx.close();

  /* ============ 三、对照：线上形态（无标记）不走本地检查，仍是 SW 热更新卡片 ============ */
  const C = await makePage(b, '');
  await C.p.goto(BASE + '#me', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(2300);
  const ccard = await readCard(C.p);
  ok(C.state.remoteHits === 0, '线上形态不请求本地检查用的镜像 version.json', { hits: C.state.remoteHits });
  ok(/版本与热更新 · v4\.15\.0/.test(ccard.title) && !/本地离线版/.test(ccard.title), '线上形态仍显示「版本与热更新」在线卡片（未被本地版逻辑误伤）', ccard.title);
  await C.ctx.close();

  console.log('\n===== 本地离线版检查线上新版：' + pass + ' passed, ' + fail + ' failed =====');
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
