/* 自在练 FitFree v3.0.0：游客模式 + 登录专属「身体打卡 / 身体变化」端到端验证（正式发布域名 + 真实邮箱验证码） */
const puppeteer = require('puppeteer-core');
const https = require('https');
const fs = require('fs');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SITE = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
let pass = 0, fail = 0;
const ok = (c, m, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dk = (ts) => { const d = new Date(ts); const p = (n) => (n < 10 ? '0' + n : '' + n); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
function get(url) {
  return new Promise((res, rej) => {
    https.get(url, (r) => { let d = ''; r.on('data', (c) => d += c); r.on('end', () => { try { res(JSON.parse(d)); } catch (e) { rej(new Error('bad json ' + d.slice(0, 120))); } }); }).on('error', rej);
  });
}
async function newMailbox() {
  const d = await get('https://api.guerrillamail.com/ajax.php?f=get_email_address');
  return { email: d.email_addr, sid: d.sid_token };
}
async function readCode(mb, timeoutMs, minId) {
  const t0 = Date.now();
  while (Date.now() - t0 < (timeoutMs || 90000)) {
    const list = await get('https://api.guerrillamail.com/ajax.php?f=get_email_list&sid_token=' + mb.sid + '&offset=0');
    for (const m of (list.list || [])) {
      if (!m.mail_from || m.mail_from.indexOf('tencent') < 0) continue;
      if (minId && Number(m.mail_id) <= Number(minId)) continue;
      const full = await get('https://api.guerrillamail.com/ajax.php?f=fetch_email&sid_token=' + mb.sid + '&email_id=' + m.mail_id);
      const txt = String(full.mail_body || '').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
      const codes = txt.match(/\b\d{6}\b/g);
      if (codes && codes.length) return codes[0];
    }
    await wait(3000);
  }
  throw new Error('OTP timeout');
}
async function fill(page, sel, value) {
  await page.evaluate((s, v) => { const el = document.querySelector(s); if (!el) throw new Error('missing ' + s); el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }, sel, value);
}
const blogState = (page) => page.evaluate(() => ({
  cloud: (document.querySelector('#cloud-card') || {}).textContent || '',
  blog: (document.querySelector('#blog-card') || {}).textContent || '',
  blogOpen: document.querySelectorAll('#blog-card [data-action="blog-open"]').length,
  blogTrend: document.querySelectorAll('#blog-card [data-action="blog-trend"]').length,
  logKeys: Object.keys(localStorage).filter((k) => k.indexOf('fitfree.v1:logs:') === 0).length,
  trendOpen: !!document.querySelector('.blog-trend'),
  formOpen: !!document.querySelector('#blog-weight'),
  rows: document.querySelectorAll('.bl-row').length,
  svg: !!document.querySelector('.blog-svg .line'),
  dots: document.querySelectorAll('.blog-svg .dot').length,
  sum: (document.querySelector('.blog-sum') || {}).textContent || '',
  hist: (document.querySelector('.blog-hist') || {}).textContent || '',
  note: (document.querySelector('.blog-chart-note') || {}).textContent || ''
}));
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.setBypassServiceWorker(true);
  await page.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForFunction(() => window.FitCloud && window.FitCloud.enabled === true, { timeout: 30000 });

  /* ---------- 0) 首页：使用方式选择卡（游客模式 / 用户登录） ---------- */
  await page.waitForFunction(() => /is-choose/.test((document.querySelector('#home-mode') || {}).className || ''), { timeout: 30000 });
  const home0 = await page.evaluate(() => {
    const m = document.querySelector('#home-mode');
    return {
      opts: m.querySelectorAll('.hm-opt').length,
      guest: !!m.querySelector('[data-action="home-guest"]'),
      login: !!m.querySelector('[data-action="cloud-open-login"]'),
      hero: Array.from(document.querySelectorAll('.hero-actions .btn')).map((b) => b.textContent.trim()),
    };
  });
  ok(home0.opts === 2 && home0.guest && home0.login, '线上首页：未登录首屏显示「游客模式 / 用户登录」两张选择卡', home0);
  ok(home0.hero.length === 3 && /先热身/.test(home0.hero[1]) && /训练页/.test(home0.hero[2]), '线上首页：hero 精简为 3 颗（开始今日训练 / 先热身 / 进入训练页）', home0.hero);
  await page.evaluate(() => document.querySelector('#home-mode [data-action="home-guest"]').click());
  await page.waitForFunction(() => /is-guest/.test((document.querySelector('#home-mode') || {}).className || ''), { timeout: 8000 });
  const homeGuest = await page.evaluate(() => ({
    txt: document.querySelector('#home-mode').textContent.replace(/\s+/g, ' ').slice(0, 40),
    stored: (JSON.parse(localStorage.getItem('fitfree.v1') || '{}')).guestMode,
    sheet: !!document.querySelector('#cloud-target'),
  }));
  ok(/游客模式 · 使用中/.test(homeGuest.txt) && homeGuest.stored === true && !homeGuest.sheet, '线上首页：点「以游客模式开始」→ 游客状态条 + guestMode 写入本地存档', homeGuest);

  /* ---------- 1) 游客模式（未登录） ---------- */
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="me"]').click());
  await page.waitForSelector('#blog-card');
  await wait(600);
  let s = await blogState(page);
  ok(/游客模式 · 本地使用/.test(s.cloud) && !/本地离线版/.test(s.cloud), '未登录 = 游客模式：云卡显示「游客模式 · 本地使用」', s.cloud.slice(0, 24));
  ok(/身体打卡 · 登录后可用/.test(s.blog), '游客模式下身体打卡卡只显示「登录后可用」说明', s.blog.slice(0, 30));
  ok(s.blogOpen === 0 && s.blogTrend === 0, '游客模式不出现打卡 / 身体变化入口', { open: s.blogOpen, trend: s.blogTrend });
  ok(s.logKeys === 0, '游客模式不写入任何打卡数据（无 logs 本地缓存）', s.logKeys);
  const guest = await page.evaluate(async () => {
    const w = () => new Promise((r) => setTimeout(r, 120));
    const c = (sel) => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
    c('[data-action="nav"][data-view="home"]'); await w();
    const home = !!document.querySelector('.hero, .home-wrap, .home-hero');
    c('[data-action="nav"][data-view="plans"]'); await w();
    const plans = document.querySelectorAll('[data-action="open-plan"]').length;
    const kn = document.querySelector('[data-action="nav"][data-view="knowledge"]'); if (kn) kn.click(); await w();
    const kb = document.querySelector('[data-action="k-tab"][data-tab="diet"]'); if (kb) kb.click(); await w();
    const diet = !!document.querySelector('.diet-wrap'), ai = !!document.querySelector('#diet-ai-card'), aiBtn = !!document.querySelector('[data-action="cloud-ai-ask"]');
    c('[data-action="nav"][data-view="me"]'); await w();
    return { home, plans, diet, ai, aiBtn };
  });
  ok(guest.home && guest.plans >= 9 && guest.diet && guest.ai && guest.aiBtn, '游客模式下首页 / 跟练 / 饮食 / AI 饮食建议全部可用', guest);

  /* ---------- 2) 游客点打卡卡登录 → 真实邮箱验证码 ---------- */
  await page.evaluate(() => document.querySelector('#blog-card [data-action="cloud-open-login"]').click());
  await page.waitForSelector('#cloud-target');
  const mb = await newMailbox();
  console.log('  mailbox:', mb.email);
  await fill(page, '#cloud-target', mb.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await page.waitForFunction(() => /验证码已发送至/.test((document.querySelector('#cloud-login-msg') || {}).textContent || ''), { timeout: 25000 });
  const code = await readCode(mb);
  await fill(page, '#cloud-code', code);
  await page.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await page.waitForFunction(() => /已登录/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('#blog-card [data-action="blog-open"]').length > 0, { timeout: 30000 });
  await wait(1200);
  s = await blogState(page);
  ok(s.blogOpen === 1 && s.blogTrend === 1, '登录后身体打卡卡出现「今日打卡」与「身体变化」入口', { open: s.blogOpen, trend: s.blogTrend });
  ok(/还没有打卡记录/.test(s.blog), '首次登录显示空状态引导', s.blog.slice(0, 40));

  /* ---------- 3) 今日打卡 ---------- */
  const today = dk(Date.now());
  const yest = dk(Date.now() - 86400000);
  await page.evaluate(() => document.querySelector('#blog-card [data-action="blog-open"]').click());
  await page.waitForSelector('#blog-weight');
  await fill(page, '#blog-weight', '62.4');
  await fill(page, '#blog-bodyfat', '24.5');
  await fill(page, '#blog-waist', '72');
  await fill(page, '#blog-note', 'e2e 晨起空腹');
  await page.evaluate(() => document.querySelector('[data-action="blog-energy"][data-v="4"]').click());
  await wait(200);
  const chipOn = await page.evaluate(() => (document.querySelector('[data-action="blog-energy"].active') || {}).textContent || '');
  ok(chipOn === '不错', '状态标签可选中（不错）', chipOn);
  await page.evaluate(() => document.querySelector('#blog-save').click());
  await page.waitForFunction(() => !!document.querySelector('.blog-trend'), { timeout: 20000 });
  await wait(500);
  let logs = await page.evaluate(() => window.FitCloud.pullLogs());
  let todayRow = logs.find((l) => String(l.log_date).slice(0, 10) === today);
  ok(!!todayRow && Number(todayRow.weight) === 62.4 && Number(todayRow.body_fat) === 24.5 && Number(todayRow.waist) === 72 && Number(todayRow.energy) === 4 && todayRow.note === 'e2e 晨起空腹', '今日打卡写入云端（体重/体脂/腰围/状态/备注）', todayRow);
  let prof = null;
  for (let i = 0; i < 16; i++) {
    prof = await page.evaluate(() => window.FitCloud.pullProfile());
    if (prof && Number(prof.weight) === 62.4) break;
    await wait(500);
  }
  ok(prof && Number(prof.weight) === 62.4, '打卡体重自动同步为当前体重（云端档案）', prof && prof.weight);
  s = await blogState(page);
  ok(s.rows === 1 && !s.svg && /记录 2 次以上体重/.test((await page.evaluate(() => (document.querySelector('.blog-chart-empty') || {}).textContent || ''))), '只有 1 条记录时展示列表与绘图提示', { rows: s.rows, svg: s.svg });

  /* ---------- 4) 补记昨天 + 体重变化曲线 ---------- */
  await page.evaluate(() => document.querySelector('.blog-trend [data-action="blog-open"]').click());
  await page.waitForSelector('#blog-date');
  await page.evaluate((d) => { const el = document.querySelector('#blog-date'); el.value = d; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, yest);
  await wait(250);
  const dateVal = await page.$eval('#blog-date', (e) => e.value);
  ok(dateVal === yest, '打卡日期可切换到昨天', dateVal);
  await fill(page, '#blog-weight', '63.1');
  await fill(page, '#blog-waist', '73');
  await page.evaluate(() => document.querySelector('#blog-save').click());
  await page.waitForFunction(() => !!document.querySelector('.blog-trend'), { timeout: 20000 });
  await wait(800);
  logs = await page.evaluate(() => window.FitCloud.pullLogs());
  ok(logs.length === 2 && logs.some((l) => String(l.log_date).slice(0, 10) === yest && Number(l.weight) === 63.1), '可补记历史日期，云端按日各存一条', logs.map((l) => ({ d: l.log_date, w: l.weight })));
  s = await blogState(page);
  ok(s.svg && s.dots === 2 && /最低 62\.4 \/ 最高 63\.1/.test(s.note), '两条体重记录绘出变化曲线（2 个点 + 高低值）', { dots: s.dots, note: s.note });
  ok(/-0\.7/.test(s.sum), '统计显示较首次 -0.7kg', s.sum);

  /* ---------- 5) 同日再次打卡 → 更新不新增 ---------- */
  await page.evaluate(() => document.querySelector('.blog-trend [data-action="blog-open"]').click());
  await page.waitForSelector('#blog-weight');
  const prefilled = await page.$eval('#blog-weight', (e) => e.value);
  ok(prefilled === '62.4' || prefilled === '62.4', '今日已有打卡时表单预填当日值', prefilled);
  await fill(page, '#blog-weight', '62');
  await page.evaluate(() => document.querySelector('#blog-save').click());
  await page.waitForFunction(() => !!document.querySelector('.blog-trend'), { timeout: 20000 });
  await wait(800);
  logs = await page.evaluate(() => window.FitCloud.pullLogs());
  todayRow = logs.find((l) => String(l.log_date).slice(0, 10) === today);
  ok(logs.length === 2 && Number(todayRow.weight) === 62 && Number(todayRow.waist) === 72, '同一天再次保存 = 更新当日记录（不新增行，未重填的腰围保留）', todayRow);

  /* ---------- 6) 删除昨天的打卡 ---------- */
  await page.evaluate((d) => { const b = document.querySelector('.bl-del[data-date="' + d + '"]'); if (b) b.click(); }, yest);
  await page.waitForFunction(() => document.querySelectorAll('.bl-row').length === 1, { timeout: 15000 });
  await wait(600);
  logs = await page.evaluate(() => window.FitCloud.pullLogs());
  ok(logs.length === 1 && String(logs[0].log_date).slice(0, 10) === today, '删除某天打卡后云端同步移除', logs.map((l) => l.log_date));

  /* ---------- 7) 退出登录 → 回到游客模式，打卡数据不再保留在本机 ---------- */
  await page.evaluate(() => { const c = document.querySelector('.sheet-backdrop'); if (c) c.click(); });
  await wait(300);
  await page.waitForFunction(() => !!document.querySelector('[data-action="cloud-logout"]'), { timeout: 10000 });
  await page.evaluate(() => document.querySelector('[data-action="cloud-logout"]').click());
  await page.waitForFunction(() => /游客模式 · 本地使用/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 20000 });
  await wait(400);
  s = await blogState(page);
  ok(/身体打卡 · 登录后可用/.test(s.blog) && s.blogOpen === 0, '退出登录后回到游客模式，打卡入口消失', s.blog.slice(0, 30));
  ok(s.logKeys === 0, '退出登录后本机打卡缓存已清除', s.logKeys);
  /* 重新登录同一账号：打卡数据从云端恢复 */
  const mailList0 = await get('https://api.guerrillamail.com/ajax.php?f=get_email_list&sid_token=' + mb.sid + '&offset=0');
  const baseMailId = Math.max.apply(null, (mailList0.list || []).map((m) => Number(m.mail_id) || 0).concat([0]));
  await page.evaluate(() => document.querySelector('#blog-card [data-action="cloud-open-login"]').click());
  await page.waitForSelector('#cloud-target');
  await fill(page, '#cloud-target', mb.email);
  await page.evaluate(() => document.querySelector('[data-action="cloud-send-code"]').click());
  await page.waitForFunction(() => /验证码已发送至/.test((document.querySelector('#cloud-login-msg') || {}).textContent || ''), { timeout: 25000 });
  const code2 = await readCode(mb, 90000, baseMailId);
  await fill(page, '#cloud-code', code2);
  await page.evaluate(() => document.querySelector('[data-action="cloud-verify"]').click());
  await page.waitForFunction(() => /已登录/.test((document.querySelector('#cloud-card') || {}).textContent || ''), { timeout: 30000 });
  await page.waitForFunction(() => /累计打卡 1 天/.test((document.querySelector('#blog-card') || {}).textContent || ''), { timeout: 30000 });
  s = await blogState(page);
  ok(/累计打卡 1 天/.test(s.blog) && /62kg/.test(s.blog), '同一账号重新登录：打卡记录自云端恢复', s.blog.slice(0, 70));

  ok(errors.length === 0, '全流程 0 控制台错误', errors.slice(0, 4));
  console.log('\n===== 游客模式 + 身体打卡端到端：' + pass + ' passed, ' + fail + ' failed =====');
  fs.writeFileSync('blog-e2e-user.json', JSON.stringify({ mb, today, yest }, null, 1));
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('E2E ERROR', e.stack || e); process.exit(1); });
