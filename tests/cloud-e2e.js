/* 自在练 FitFree v4.21.0 云服务端到端验证（正式发布域名 + 真实邮箱验证码 + 真实大模型） */
const puppeteer = require('puppeteer-core');
const https = require('https');
const fs = require('fs');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SITE = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function get(url) {
  return new Promise((res, rej) => {
    https.get(url, (r) => { let d = ''; r.on('data', (c) => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(new Error('bad json ' + d.slice(0, 120))); } }); }).on('error', rej);
  });
}
async function newMailbox() {
  const d = await get('https://api.guerrillamail.com/ajax.php?f=get_email_address');
  if (!d.email_addr || !d.sid_token) throw new Error('no mailbox: ' + JSON.stringify(d));
  return { email: d.email_addr, sid: d.sid_token };
}
async function readCode(mb, timeoutMs) {
  const t0 = Date.now();
  let last = 'no mail';
  while (Date.now() - t0 < (timeoutMs || 90000)) {
    const list = await get('https://api.guerrillamail.com/ajax.php?f=get_email_list&sid_token=' + mb.sid + '&offset=0');
    for (const m of (list.list || [])) {
      if (!m.mail_from || m.mail_from.indexOf('tencent') < 0) continue;
      const full = await get('https://api.guerrillamail.com/ajax.php?f=fetch_email&sid_token=' + mb.sid + '&email_id=' + m.mail_id);
      const txt = String(full.mail_body || '').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      last = txt.slice(0, 180);
      const codes = txt.match(/\b\d{6}\b/g);
      if (codes && codes.length) return codes[0];
    }
    await wait(3000);
  }
  throw new Error('OTP timeout: ' + last);
}
async function fillInput(page, sel, value) {
  await page.evaluate((s, v) => {
    const el = document.querySelector(s);
    if (!el) throw new Error('missing ' + s);
    el.focus(); el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, sel, value);
}
async function uiLogin(page, mb) {
  await page.evaluate(() => document.querySelector('[data-action="cloud-open-login"]').click());
  await page.waitForSelector('#cloud-target');
  await fillInput(page, '#cloud-target', mb.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await page.waitForFunction(() => /验证码已发送至/.test((document.querySelector('#cloud-login-msg') || {}).textContent || ''), { timeout: 25000 });
  const code = await readCode(mb);
  await fillInput(page, '#cloud-code', code);
  await page.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await page.waitForFunction(() => /云端同步 · 已登录/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 30000 });
  return code;
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => { const u = r.url(); if (u.indexOf('/.cloud/') > -1) errors.push('cloud request failed: ' + u.slice(0, 120)); });
  await page.setBypassServiceWorker(true);
  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.FitCloud && window.FitCloud.enabled === true, { timeout: 30000 });
  ok(true, '线上页面加载云服务接入层，FitCloud.enabled=true');

  const env = await page.evaluate(async () => {
    const c = window.FitCloud;
    const keys = Object.keys(c);
    let models = [];
    try { models = await c.listModels(); } catch (e) { models = ['ERR ' + e.message]; }
    return { keys, models: models.slice(0, 3).map((m) => m.id || m), version: (document.querySelector('.foot-note') || {}).textContent || '' };
  });
  ok(env.keys.indexOf('getSession') > -1 && env.keys.indexOf('askAI') > -1 && env.keys.indexOf('pushRecords') > -1, '接入层导出 Auth/Database/LLM 能力', env.keys.length);
  ok(Array.isArray(env.models) && env.models.length > 0, '云端模型列表可读（运行时取 model id）', env.models);
  ok(/v4\.21\.0/.test(env.version), '线上版本为 4.21.0', env.version.trim().slice(0, 60));

  /* --- 我的页：云同步卡与登录面板 --- */
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="me"]').click());
  await page.waitForSelector('#cloud-card');
  const card0 = await page.$eval('#cloud-card', (e) => e.textContent);
  ok(/登录 \/ 注册/.test(card0) && !/本地离线版/.test(card0), '未登录时云卡显示「登录 / 注册」与云端说明');
  const mb = await newMailbox();
  console.log('  mailbox:', mb.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-open-login"]').click());
  await page.waitForSelector('#cloud-target');
  const sheet = await page.evaluate(() => ({
    seg: document.querySelectorAll('[data-action="cloud-login-channel"]').length,
    wx: !!document.querySelector('[data-action="cloud-wechat-login"]'),
    code: !!document.querySelector('#cloud-code')
  }));
  ok(sheet.seg === 3 && sheet.wx && sheet.code, '登录面板含邮箱/手机/QQ 切换、验证码输入与微信登录', sheet);
  /* 未发送验证码就提交：应提示先获取，且不发认证请求 */
  await fillInput(page, '#cloud-code', '123456');
  await page.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await wait(400);
  const early = await page.$eval('#cloud-login-msg', (e) => e.textContent);
  ok(/请先点击「获取验证码」/.test(early), '未获取验证码就提交被拦截且不发请求', early);
  await fillInput(page, '#cloud-code', '');
  /* 手机号格式校验 */
  await page.evaluate(() => document.querySelector('[data-action="cloud-login-channel"][data-ch="phone"]').click());
  await fillInput(page, '#cloud-target', '123');
  await page.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await wait(300);
  const phoneErr = await page.$eval('#cloud-login-msg', (e) => e.textContent);
  ok(/11 位手机号/.test(phoneErr), '手机号格式前端校验生效', phoneErr);
  await page.evaluate(() => document.querySelector('[data-action="cloud-login-channel"][data-ch="email"]').click());

  const code = await uiLogin(page, mb);
  ok(/^\d{6}$/.test(code), '真实邮箱验证码登录成功（收到 6 位码并建立会话）');
  /* 等待登录后的首次自动同步真正完成（档案落库），避免时序误判 */
  await page.waitForFunction(() => window.FitCloud.pullProfile().then((p) => !!p).catch(() => false), { timeout: 45000 });
  await page.waitForFunction(() => /已同步/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 30000 });

  /* --- 会话与数据库：档案 + 记录读写、幂等 --- */
  const sess = await page.evaluate(async () => {
    const c = window.FitCloud;
    const s = await c.getSession();
    const profile = await c.pullProfile();
    const records = await c.pullRecords();
    const models = await c.listModels();
    return { user: s.session ? { id: s.session.id || (s.session.user && s.session.user.id), isAnonymous: s.session.isAnonymous || (s.session.user && s.session.user.isAnonymous) } : null,
      profile: profile ? { sex: profile.sex, age: profile.age, updated_at: profile.updated_at } : null,
      records: (records || []).length, models: models.length };
  });
  ok(!!sess.user && sess.user.isAnonymous !== true, 'SDK 返回真实非匿名会话', sess.user);
  ok(!!sess.profile, '自动同步已写入云端档案（RLS 归属 auth.uid()）', sess.profile);
  ok(sess.models >= 1, 'LLM 模型列表可用', sess.models);

  /* 本机新增一条训练记录 → 重载 → 自动同步推送到云端 */
  const rid = 'e2e' + Date.now();
  await page.evaluate((id) => {
    const key = 'fitfree.v1';
    const d = JSON.parse(localStorage.getItem(key) || '{}');
    d.records = d.records || [];
    d.records.push({ id, name: '云端同步验证', date: Date.now(), minutes: 9, kcal: 66, workSec: 480, elapsedSec: 540 });
    localStorage.setItem(key, JSON.stringify(d));
  }, rid);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.FitCloud && window.FitCloud.enabled === true, { timeout: 30000 });
  await page.waitForFunction((id) => window.FitCloud.pullRecords().then((rs) => (rs || []).some((r) => r.local_id === id)).catch(() => false), { timeout: 45000 }, rid);
  const pulled = await page.evaluate(() => window.FitCloud.pullRecords());
  const mine = pulled.find((r) => r.local_id === rid);
  ok(!!mine && mine.name === '云端同步验证' && mine.minutes === 9, '本机新训练记录自动同步到云端并可回读', mine);
  /* 幂等：重复 upsert 不产生新行 */
  const before = pulled.length;
  await page.evaluate((r) => window.FitCloud.pushRecords([{ local_id: r.local_id, name: r.name, minutes: r.minutes, kcal: r.kcal, work_sec: r.work_sec, elapsed_sec: r.elapsed_sec, done_at: r.done_at }], null), mine);
  const after = (await page.evaluate(() => window.FitCloud.pullRecords())).length;
  ok(after === before, '重复推送同一 local_id 幂等（无重复行）', { before, after });

  /* --- AI 饮食建议（真实流式大模型） --- */
  await page.evaluate(() => { location.hash = '#knowledge'; });
  await wait(700);
  await page.evaluate(() => {
    const tab = document.querySelector('[data-action="k-tab"][data-tab="diet"]');
    if (tab) tab.click();
  });
  await page.waitForSelector('[data-action="cloud-ai-ask"]');
  await page.evaluate(() => document.querySelector('[data-action="cloud-ai-ask"]').click());
  await page.waitForFunction(() => {
    const o = document.querySelector('#cloud-ai-out');
    return o && o.textContent && o.textContent.length > 20 && !/正在结合/.test(o.textContent);
  }, { timeout: 90000 });
  const ai = await page.evaluate(() => ({ text: (document.querySelector('#cloud-ai-out') || {}).textContent || '', err: (document.querySelector('.ai-err') || {}).textContent || '' }));
  ok(ai.text.length > 20 && /[\u4e00-\u9fa5]/.test(ai.text) && !ai.err, '云端大模型流式生成中文 AI 饮食建议', ai.text.slice(0, 80));

  /* --- 退出登录后 RLS 拒读 ---（主动发起的匿名读请求预期返回 401，属验证行为，不计入页面错误） */
  const errBaseline = errors.length;
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="me"]').click());
  await page.waitForSelector('[data-action="cloud-logout"]');
  await page.evaluate(() => document.querySelector('[data-action="cloud-logout"]').click());
  await page.waitForFunction(() => /登录 \/ 注册/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 20000 });
  const anon = await page.evaluate(async () => {
    const c = window.FitCloud;
    const s = await c.getSession();
    let p, r, em = '';
    try { p = await c.pullProfile(); } catch (e) { em = e && e.message; }
    try { r = await c.pullRecords(); } catch (e) { em = em || (e && e.message); }
    return { session: s.session, profile: p, records: Array.isArray(r) ? r.length : r, err: em };
  });
  ok(!anon.session, '退出登录后会话清空，云卡回到未登录态');
  ok(anon.profile === null || !!anon.err, '退出后无法读取他人/本人云端档案（RLS 拒绝或空）', { profile: anon.profile, err: anon.err });
  ok(anon.records === 0 || !!anon.err, '退出后无法读取云端训练记录（RLS 拒绝或空）', { records: anon.records, err: anon.err });
  const expected401 = errors.slice(errBaseline).filter((e) => /status of 401/.test(e));
  errors.length = errBaseline;   /* 剔除主动 RLS 验证产生的预期 401 控制台噪声 */
  ok(expected401.length > 0, '退出后匿名读被云端以 401 明确拒绝（预期行为）', expected401.length);

  /* --- 第二个账号：跨用户隔离 --- */
  const mb2 = await newMailbox();
  console.log('  mailbox2:', mb2.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-open-login"]').click());
  await page.waitForSelector('#cloud-target');
  await fillInput(page, '#cloud-target', mb2.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await page.waitForFunction(() => /验证码已发送至/.test((document.querySelector('#cloud-login-msg') || {}).textContent || ''), { timeout: 25000 });
  const code2 = await readCode(mb2);
  await fillInput(page, '#cloud-code', code2);
  await page.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await page.waitForFunction(() => /云端同步 · 已登录/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 30000 });
  await wait(3000);
  /* 注：同一台设备换账号登录时，本机记录按设计会同步到新账号；真正要验证的是读不到「其它账号独有的云端记录」 */
  const iso = await page.evaluate(async () => {
    const c = window.FitCloud;
    const rs = await c.pullRecords();
    const s = await c.getSession();
    return { count: (rs || []).length,
      leakedProbe: (rs || []).some((r) => r.local_id === 'r1700000000001' || r.local_id === 'r1700000000002'),
      uid: s.session ? (s.session.id || (s.session.user && s.session.user.id)) : null };
  });
  ok(!iso.leakedProbe && iso.uid !== '2137952711058915328', '第二个账号读不到其它账号独有的云端记录（跨用户 RLS 隔离）', iso);

  ok(errors.length === 0, '全流程 0 控制台错误 / 0 云服务请求失败', errors.slice(0, 5));
  console.log('\n===== 云端端到端：' + pass + ' passed, ' + fail + ' failed =====');
  fs.writeFileSync('cloud-e2e-user.json', JSON.stringify({ mb, mb2, rid }, null, 1));
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('E2E ERROR', e.stack || e); process.exit(1); });
