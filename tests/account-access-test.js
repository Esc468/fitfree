/* 账号登录方式 + 账号申请 + 审核 + 管理后台 本地验证（用请求拦截把 js/cloud.js 换成有状态的桩）
   覆盖：登录面板（邮箱 / 手机 / QQ 三切换 + 微信）→ QQ 号校验与 QQ 邮箱目标 → 验证码登录 →
        匿名提交开通申请（校验 / 成功）→ 管理后台未登录提示 → 开启审核后新账号待审核（同步/ AI 被拦）→
        管理员口令认领（错误/正确）→ 审核通过 / 拒绝 → 审核模式开关 → 我的页「账号权限」卡各状态 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const BASE = 'http://127.0.0.1:8089/index.html';
let pass = 0, fail = 0;
const ok = (m, c, extra) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (extra !== undefined ? ' | ' + JSON.stringify(extra) : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const STUB = `(function () {
  var cb = null, session = null;
  var st = {
    mode: false, admin: false, seq: 2, lastTarget: '', lastChannel: '', calls: [],
    me: {}, rows: [{ id: 1, name: '小练', channel: 'phone', contact: '13800002222', note: '想同步手机和电脑', status: 'pending', source: 'apply', created_at: '2026-12-30T09:00:00Z' }]
  };
  function myRow() { return session ? st.me[session.id] : null; }
  function access() {
    if (!session) return { ok: true, mode: st.mode, status: '', admin: false, id: 0 };
    if (st.admin) return { ok: true, mode: st.mode, status: 'approved', admin: true, id: 1 };
    var r = myRow();
    return { ok: true, mode: st.mode, status: r ? r.status : '', admin: false, id: r ? r.id : 0 };
  }
  window.__stub = {
    st: st,
    setMode: function (on) { st.mode = !!on; },
    approveMe: function () { var r = myRow(); if (r) r.status = 'approved'; },
    rejectMe: function () { var r = myRow(); if (r) r.status = 'rejected'; },
    login: function (s) { session = s; if (cb) cb('SIGNED_IN', s); },
    logout: function () { session = null; if (cb) cb('SIGNED_OUT', null); }
  };
  window.FitCloud = {
    enabled: true, isWeb: true, endpoint: 'https://stub.local',
    ready: function () { return Promise.resolve(true); },
    getSession: function () { return Promise.resolve({ ok: true, session: session }); },
    onAuthChange: function (fn) { cb = fn; },
    sendCode: function (t) {
      st.lastChannel = t && t.phone != null ? 'phone' : 'email';
      st.lastTarget = t && t.phone != null ? String(t.phone) : String((t && t.email) || '');
      st.calls.push('sendCode:' + st.lastChannel + ':' + st.lastTarget);
      return Promise.resolve({ ok: true, data: { verificationId: 'v1', isExistingUser: false } });
    },
    verifyCode: function (pending, token) {
      st.calls.push('verifyCode:' + pending.channel + ':' + pending.target + ':' + token);
      if (String(token) !== '123456') return Promise.resolve({ ok: false, error: { kind: 'bad_code', message: '验证码不正确' } });
      var id = 'u-' + pending.target;
      session = pending.channel === 'phone' ? { id: id, phone: pending.target } : { id: id, email: pending.target };
      return Promise.resolve({ ok: true, session: session });
    },
    startWechatLogin: function () { return Promise.resolve({ ok: true, url: '#wx' }); },
    hasOAuthCallback: function () { return false; },
    handleOAuthCallback: function () { return Promise.resolve({ ok: false }); },
    clearAuthParams: function () {},
    redirectTarget: function () { return location.href; },
    signOut: function () { session = null; return Promise.resolve({ ok: true }); },
    myAccess: function () { return Promise.resolve(access()); },
    requestAccess: function (info) {
      st.calls.push('requestAccess:' + info.channel + ':' + info.contact);
      var row = { id: st.seq++, name: info.name || '新用户', channel: info.channel, contact: info.contact, note: info.note || '', status: st.mode ? 'pending' : 'approved', source: 'signup', created_at: '2026-12-30T10:00:00Z', owner_id: session ? session.id : null };
      if (session) st.me[session.id] = row;
      st.rows.unshift(row);
      return Promise.resolve({ ok: true, mode: st.mode, status: row.status, admin: false, id: row.id });
    },
    submitApplication: function (info) {
      st.calls.push('submitApplication:' + info.channel + ':' + info.contact);
      st.rows.unshift({ id: st.seq++, name: info.name, channel: info.channel, contact: info.contact, note: info.note || '', status: 'pending', source: 'apply', created_at: '2026-12-30T09:30:00Z' });
      return Promise.resolve({ ok: true });
    },
    claimAdmin: function (code) {
      st.calls.push('claimAdmin:' + code);
      if (String(code) === 'FITFREE-ADMIN-7Q4M-9XK2') { st.admin = true; return Promise.resolve({ ok: true }); }
      return Promise.resolve({ ok: false, error: { kind: 'bad_code', message: '管理口令不正确' } });
    },
    listRequests: function () {
      if (!st.admin) return Promise.resolve({ ok: false, error: { kind: 'forbidden', message: '仅管理员可查看' } });
      return Promise.resolve({ ok: true, rows: st.rows.slice() });
    },
    reviewRequest: function (id, status) {
      st.calls.push('review:' + id + ':' + status);
      for (var i = 0; i < st.rows.length; i++) if (Number(st.rows[i].id) === Number(id)) { st.rows[i].status = status; }
      return Promise.resolve({ ok: true });
    },
    setReviewMode: function (on) { st.mode = !!on; st.calls.push('setReviewMode:' + st.mode); return Promise.resolve({ ok: true, mode: st.mode }); },
    pullProfile: function () { return Promise.resolve({ weight: 58, sex: 'f', age: 28, height: 165, weekly_goal: 3 }); },
    pullRecords: function () { return Promise.resolve([]); },
    pushProfile: function () { return Promise.resolve({ ok: true }); },
    pushRecords: function () { return Promise.resolve(0); },
    pullLogs: function () { return Promise.resolve([]); },
    pushLog: function () { return Promise.resolve({ ok: true }); },
    deleteLog: function () { return Promise.resolve({ ok: true }); },
    clearRecords: function () { return Promise.resolve({ ok: true }); },
    listModels: function () { return Promise.resolve([]); },
    askAI: function (o) { st.calls.push('askAI'); if (o && o.onDelta) o.onDelta('建议', '今天不错，多喝水。'); return Promise.resolve({ ok: true, text: '今天不错，多喝水。' }); },
    explainError: function (e) { return { kind: (e && e.kind) || 'unknown', message: String((e && e.message) || e) }; }
  };
})();`;

(async () => {
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  await p.setBypassServiceWorker(true);
  await p.setRequestInterception(true);
  p.on('request', (req) => {
    if (/\/js\/cloud\.js(\?.*)?$/.test(req.url())) return req.respond({ status: 200, contentType: 'application/javascript; charset=utf-8', body: STUB });
    req.continue();
  });
  await p.setViewport({ width: 1280, height: 900 });
  await p.goto(BASE + '#me', { waitUntil: 'networkidle2' });
  await sleep(700);

  /* ---------- A. 未登录：「我的」账号权限卡 + 登录面板四渠道 ---------- */
  const card0 = await p.evaluate(() => { const c = document.querySelector('#access-card'); return { text: c ? c.textContent.replace(/\s+/g, ' ').trim() : '', acts: c ? Array.from(c.querySelectorAll('[data-action]')).map((n) => n.dataset.action) : [] }; });
  ok('未登录：「我的」有账号权限卡（申请开通 / 管理后台）', /申请开通/.test(card0.text) && card0.acts.join() === 'access-open-apply,access-open-admin', card0);

  await p.evaluate(() => document.querySelector('#access-card [data-action="access-open-apply"]').click());
  await sleep(300);
  const apply0 = await p.evaluate(() => { const s = document.querySelector('#sheet-root .sheet'); return { title: s ? s.querySelector('h2').textContent : '', chs: s ? Array.from(s.querySelectorAll('[data-action="apply-channel"]')).map((n) => n.textContent) : [], fields: s ? s.querySelectorAll('input').length : 0 }; });
  ok('点「申请开通」→ 申请表单（称呼 + 4 种联系方式 + 说明）', apply0.title === '申请开通账号' && apply0.chs.join() === '手机号,邮箱,QQ 号,微信号' && apply0.fields === 3, apply0);

  /* 空称呼 */
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="apply-submit"]').click());
  await sleep(250);
  const e1 = await p.evaluate(() => (document.querySelector('#sheet-root .cl-msg') || {}).textContent || '');
  /* 手机号格式错 */
  await p.evaluate(() => { const el = document.querySelector('#sheet-root #apply-name'); el.value = '小练'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => { const el = document.querySelector('#sheet-root #apply-contact'); el.value = '123'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="apply-submit"]').click());
  await sleep(250);
  const e2 = await p.evaluate(() => (document.querySelector('#sheet-root .cl-msg') || {}).textContent || '');
  ok('申请表单校验：空称呼 / 手机号格式错误分别提示', /请填写称呼/.test(e1) && /11 位手机号/.test(e2), { e1, e2 });

  /* 切到 QQ 并填对 → 提交成功 */
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="apply-channel"][data-ch="qq"]').click());
  await sleep(200);
  await p.evaluate(() => { const el = document.querySelector('#sheet-root #apply-contact'); el.value = '123456789'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="apply-submit"]').click());
  await sleep(350);
  const sub = await p.evaluate(() => ({ msg: (document.querySelector('#sheet-root .cl-msg') || {}).textContent || '', calls: window.__stub.st.calls.filter((x) => x.indexOf('submitApplication') === 0), rows: window.__stub.st.rows.length }));
  ok('申请提交：校验通过 → 写入待审核申请并提示等待后台审核', /申请已提交/.test(sub.msg) && sub.calls.length === 1 && /qq:123456789/.test(sub.calls[0]) && sub.rows === 2, sub);

  /* ---------- B. 管理后台未登录 → 引导去登录；登录面板 3 + 微信 ---------- */
  await p.evaluate(() => { document.querySelector('#sheet-root [data-action="close-sheet"]').click(); });
  await sleep(200);
  await p.evaluate(() => document.querySelector('#access-card [data-action="access-open-admin"]').click());
  await sleep(300);
  const adm0 = await p.evaluate(() => { const s = document.querySelector('#sheet-root .sheet'); return { text: s ? s.textContent.replace(/\s+/g, ' ').trim() : '', login: !!(s && s.querySelector('[data-action="cloud-open-login"]')) }; });
  ok('未登录进管理后台 → 提示先登录', /管理后台需要先登录/.test(adm0.text) && adm0.login, adm0.text.slice(0, 60));

  await p.evaluate(() => document.querySelector('#sheet-root [data-action="cloud-open-login"]').click());
  await sleep(300);
  const lg = await p.evaluate(() => { const s = document.querySelector('#sheet-root .sheet'); return { seg: Array.from(s.querySelectorAll('[data-action="cloud-login-channel"]')).map((n) => n.textContent.replace(/\s+/g, '')), wx: !!s.querySelector('[data-action="cloud-wechat-login"]'), wxText: s.querySelector('[data-action="cloud-wechat-login"]').textContent, links: Array.from(s.querySelectorAll('.cl-extra [data-action]')).map((n) => n.dataset.action) }; });
  ok('登录面板：邮箱 / 手机号 / QQ 登录三切换 + 微信登录 + 申请/后台入口', lg.seg.join() === '邮箱,手机号,QQ登录' && lg.wx && /微信登录/.test(lg.wxText) && lg.links.join() === 'access-open-apply,access-open-admin', lg);

  /* QQ 号校验：错误格式 → 提示；正确 → 以 QQ 号@qq.com 发验证码 */
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="cloud-login-channel"][data-ch="qq"]').click());
  await sleep(250);
  const qqUI = await p.evaluate(() => { const all = document.querySelectorAll('#sheet-root .sheet'); const s = all[all.length - 1]; return { label: s.querySelector('label[for="cloud-target"]').textContent, ph: s.querySelector('#cloud-target').placeholder, note: (s.querySelector('.cl-note') || {}).textContent || '' }; });
  await p.evaluate(() => { const el = document.querySelector('#cloud-target'); el.value = '12ab'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-send-btn').click());
  await sleep(250);
  const qqErr = await p.evaluate(() => (document.querySelector('#cloud-login-msg') || {}).textContent || '');
  await p.evaluate(() => { const el = document.querySelector('#cloud-target'); el.value = '123456789'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-send-btn').click());
  await sleep(450);
  const qqSent = await p.evaluate(() => ({ msg: (document.querySelector('#cloud-login-msg') || {}).textContent || '', target: window.__stub.st.lastTarget, channel: window.__stub.st.lastChannel }));
  const qqBool = { label: qqUI.label === 'QQ 号', note: /QQ 号@qq\.com/.test(qqUI.note), err: /请输入正确的 QQ 号/.test(qqErr), target: qqSent.target === '123456789@qq.com', ch: qqSent.channel === 'email', msg: /验证码已发送/.test(qqSent.msg), rawLabel: JSON.stringify(qqUI.label) };
  ok('QQ 登录：输入框与说明切到 QQ 号，格式错误拦截，正确 QQ 号以「QQ号@qq.com」发送验证码', Object.keys(qqBool).filter((k) => k !== 'rawLabel').every((k) => qqBool[k]), { qqBool, qqErr, qqSent });

  /* 验证码登录（开放注册 → 直接可用） */
  await p.evaluate(() => { const el = document.querySelector('#cloud-code'); el.value = '000000'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-verify-btn').click());
  await sleep(350);
  const badCode = await p.evaluate(() => ({ msg: (document.querySelector('#cloud-login-msg') || {}).textContent || '', open: !!document.querySelector('#sheet-root .cloud-login') }));
  await p.evaluate(() => { const el = document.querySelector('#cloud-code'); el.value = '123456'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-verify-btn').click());
  await sleep(900);
  const openState = await p.evaluate(() => ({ sheet: !!document.querySelector('#sheet-root .sheet'), card: (document.querySelector('#access-card') || {}).textContent || '', stored: Object.keys(JSON.parse(localStorage.getItem('fitfree.v1') || '{}')).filter((k) => /cloud|access/i.test(k)) }));
  ok('验证码错误有提示；正确登录（开放注册）→ 账号权限卡显示已通过 / 开放注册', /验证码不正确/.test(badCode.msg) && badCode.open && !openState.sheet && /已通过/.test(openState.card) && /开放注册/.test(openState.card), { badCode: badCode.msg, card: openState.card.slice(0, 80) });

  /* ---------- C. 开启审核：新账号登录 → 自动登记 pending → 同步 / AI 被拦 ---------- */
  await p.evaluate(() => window.__stub.setMode(true));
  await p.evaluate(() => window.__stub.logout());
  await sleep(400);
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(400);
  await p.evaluate(() => document.querySelector('#access-card [data-action="access-open-admin"]').click());
  await sleep(250);
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="cloud-open-login"]').click());
  await sleep(250);
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="cloud-login-channel"][data-ch="email"]').click());
  await sleep(200);
  await p.evaluate(() => { const el = document.querySelector('#cloud-target'); el.value = 'newbie@example.com'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-send-btn').click());
  await sleep(400);
  const emSent = await p.evaluate(() => ({ target: window.__stub.st.lastTarget, channel: window.__stub.st.lastChannel }));
  await p.evaluate(() => { const el = document.querySelector('#cloud-code'); el.value = '123456'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#cloud-verify-btn').click());
  await sleep(900);
  const pend = await p.evaluate(() => ({ card: (document.querySelector('#access-card') || {}).textContent || '', acts: Array.from(document.querySelectorAll('#access-card [data-action]')).map((n) => n.dataset.action), calls: window.__stub.st.calls.filter((x) => x.indexOf('requestAccess') === 0), rows: window.__stub.st.rows.length }));
  ok('邮箱登录仍可用（发送到该邮箱）；开启审核后新账号自动登记为待审核', emSent.channel === 'email' && emSent.target === 'newbie@example.com' && pend.calls.length === 1 && pend.rows === 3 && /等待后台审核/.test(pend.card) && pend.acts.join() === 'access-refresh,access-open-admin', { emSent, card: pend.card.slice(0, 70), acts: pend.acts });

  /* 待审核期间 AI 建议被拦（不调用云端模型） */
  const askBefore = await p.evaluate(() => window.__stub.st.calls.filter((x) => x === 'askAI').length);
  await p.evaluate(() => { location.hash = '#knowledge/diet'; });
  await sleep(700);
  await p.evaluate(() => document.querySelector('#diet-ai-card [data-action="cloud-ai-ask"]').click());
  await sleep(400);
  const aiBlocked = await p.evaluate(() => ({ err: (document.querySelector('#diet-ai-card .ai-err') || {}).textContent || '', calls: window.__stub.st.calls.filter((x) => x === 'askAI').length }));
  ok('待审核账号点 AI 饮食建议 → 提示等待审核，不发起云端生成', /等待后台审核/.test(aiBlocked.err) && aiBlocked.calls === askBefore, aiBlocked);

  /* ---------- D. 管理员：口令认领（错误 / 正确）→ 审核列表 → 通过 / 拒绝 → 审核模式开关 ---------- */
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(500);
  await p.evaluate(() => document.querySelector('#access-card [data-action="access-open-admin"]').click());
  await sleep(350);
  const claimUI = await p.evaluate(() => ({ code: !!document.querySelector('#sheet-root #admin-code'), btn: !!document.querySelector('#sheet-root [data-action="admin-claim"]') }));
  await p.evaluate(() => { const el = document.querySelector('#admin-code'); el.value = 'wrong-code'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="admin-claim"]').click());
  await sleep(350);
  const claimErr = await p.evaluate(() => (document.querySelector('#sheet-root .cl-msg') || {}).textContent || '');
  await p.evaluate(() => { const el = document.querySelector('#admin-code'); el.value = 'FITFREE-ADMIN-7Q4M-9XK2'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.evaluate(() => document.querySelector('#sheet-root [data-action="admin-claim"]').click());
  await sleep(700);
  const adm = await p.evaluate(() => { const s = document.querySelector('#sheet-root .sheet'); return { text: s ? s.textContent.replace(/\s+/g, ' ') : '', rows: s ? s.querySelectorAll('.adm-row').length : 0, modeBtn: s && s.querySelector('[data-action="admin-mode"]') ? s.querySelector('[data-action="admin-mode"]').textContent : '', modeTxt: s && s.querySelector('.adm-mode b') ? s.querySelector('.adm-mode b').textContent : '', approved: s ? s.querySelectorAll('.adm-row.is-approved').length : 0, pending: s ? s.querySelectorAll('.adm-row.is-pending').length : 0, ids: s ? Array.from(s.querySelectorAll('[data-action="admin-review"][data-status="approved"]')).map((n) => n.dataset.id) : [] }; });
  ok('管理员口令：错误提示；正确认领后显示审核模式与申请列表（含刚提交的两条待审核）', /管理口令不正确/.test(claimErr) && claimUI.code && adm.rows >= 3 && adm.pending >= 3 && /已开启/.test(adm.modeTxt) && /关闭审核/.test(adm.modeBtn), { claimErr, rows: adm.rows, pending: adm.pending, modeTxt: adm.modeTxt, modeBtn: adm.modeBtn });

  /* 通过刚提交的 QQ 申请（id=2） */
  await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#sheet-root [data-action="admin-review"][data-id="2"][data-status="approved"]')); all.pop().click(); });
  await sleep(700);
  const afterPass = await p.evaluate(() => { const ap = Array.from(document.querySelectorAll('#sheet-root .adm-row.is-approved')); const last = ap[ap.length - 1]; return { rows: window.__stub.st.rows.map((r) => r.id + ':' + r.status).join(','), approvedRows: ap.length, badge: last && last.querySelector('.adm-badge') ? last.querySelector('.adm-badge').textContent : '' }; });
  ok('审核通过一名申请 → 状态变为 approved，列表徽标更新为「已通过」', /2:approved/.test(afterPass.rows) && afterPass.approvedRows >= 1 && /已通过/.test(afterPass.badge), afterPass);

  /* 拒绝新注册用户（id=3） */
  const idNew = await p.evaluate(() => { const r = window.__stub.st.rows.filter((x) => x.contact === 'newbie@example.com')[0]; return r ? r.id : 0; });
  await p.evaluate((id) => { const all = Array.from(document.querySelectorAll('#sheet-root [data-action="admin-review"][data-id="' + id + '"][data-status="rejected"]')); const b = all.pop(); if (b) b.click(); }, idNew);
  await sleep(700);
  const afterRej = await p.evaluate((id) => { const ap = Array.from(document.querySelectorAll('#sheet-root .adm-row.is-rejected')); return { st: (window.__stub.st.rows.filter((x) => x.id === id)[0] || {}).status, rejectedRows: ap.length }; }, idNew);
  ok('审核拒绝 → 状态变为 rejected，列表出现「已拒绝」行', afterRej.st === 'rejected' && afterRej.rejectedRows >= 1, afterRej);

  /* 关闭审核 → 模式切换 */
  await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#sheet-root [data-action="admin-mode"]')); all.pop().click(); });
  await sleep(650);
  const modeOff = await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#sheet-root .adm-mode')); const m = all[all.length - 1]; const bs = Array.from(document.querySelectorAll('#sheet-root [data-action="admin-mode"]')); const b = bs[bs.length - 1]; return { mode: window.__stub.st.mode, txt: m && m.querySelector('b') ? m.querySelector('b').textContent : '', btn: b ? b.textContent : '' }; });
  ok('切换审核模式 → 关闭审核（开放注册）状态与按钮同步', modeOff.mode === false && /已关闭/.test(modeOff.txt) && /开启审核/.test(modeOff.btn), modeOff);

  /* 被拒绝的本账号刷新状态 → 卡片提示未通过；管理员则仍可用 */
  for (let i = 0; i < 5; i++) { const more = await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#sheet-root [data-action="close-sheet"]')); if (!all.length) return false; all[all.length - 1].click(); return true; }); if (!more) break; await sleep(220); }
  const finalCard = await p.evaluate(() => { const c = document.querySelector('#access-card'); return { text: c ? c.textContent.replace(/\s+/g, ' ').trim() : '', adminBtn: c && c.querySelector('[data-action="access-open-admin"]') ? c.querySelector('[data-action="access-open-admin"]').textContent : '' }; });
  ok('管理员身份下账号权限卡显示管理员可审核', /你是管理员/.test(finalCard.text) && /管理后台（管理员）/.test(finalCard.adminBtn || ''), { text: finalCard.text.slice(0, 70), adminBtn: finalCard.adminBtn });

  ok('全程无控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 4));
  await b.close();
  console.log('\nSUMMARY ' + pass + '/' + (pass + fail) + ' passed');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
