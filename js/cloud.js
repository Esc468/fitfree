/* ============================================================
   自在练 FitFree · 云服务接入（WorkBuddy Cloud Service）
   纯静态、零构建：SDK 由 index.html 以 CDN <script async> 加载（全局 WorkBuddyCloud），
   本文件负责：
     1) 用 publicConfig（endpoint / oauthRelayBaseUrl / publishableKey）初始化唯一客户端
     2) 账号：邮箱 / 手机验证码登录与注册、微信登录（OAuth 回调处理）、会话、退出
     3) 云数据库：fitfree_profiles（每位用户一份档案）与 fitfree_records（训练记录）
     4) 云端大模型：流式 AI 饮食建议（无密钥，由云服务代管）
   安全边界：所有用户数据读写在服务端由 RLS（owner_id = auth.uid()）隔离；
   前端不传 owner_id、不碰 token，也不手写 /.cloud/** 请求。
   本地文件（APK / exe / file://）或非发布域名打开时云能力自动停用，应用照常离线可用。
   ============================================================ */
(function (global) {
  'use strict';

  /* 云服务 publicConfig（由 workbuddy_cloud_service 开通后下发，可随前端发布；不含任何私钥） */
  var PUBLIC_CONFIG = {
    endpoint: 'https://zizailian-fitness.app.workbuddy.host',
    oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
    publishableKey: 'wbpk_tI7xw2WEq658ClWakF0n2r_qxr6mclojZgynIL6wRZlXgI7IgogTZ2r'
  };
  var SDK_SRC = 'https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js';
  var SDK_WAIT_MS = 12000;

  var PROFILE_TABLE = 'fitfree_profiles';
  var RECORD_TABLE = 'fitfree_records';
  var LOG_TABLE = 'fitfree_body_logs';
  var ACCESS_TABLE = 'fitfree_access_requests';
  var BOARD_TABLE = 'fitfree_leaderboard';
  var ACCESS_COLS = 'id, name, channel, contact, note, status, source, created_at, reviewed_at';
  var PROFILE_COLS = 'id, sex, age, height, weight, activity, goal, weekly_goal, diet_goal, quiz, records_cleared_at, updated_at';
  var RECORD_COLS = 'local_id, name, minutes, kcal, work_sec, elapsed_sec, done_at';
  var LOG_COLS = 'log_date, weight, body_fat, waist, hip, chest, arm, thigh, energy, note, updated_at';
  var RECORD_PULL_LIMIT = 500;
  var RECORD_PUSH_BATCH = 200;
  var LOG_PULL_LIMIT = 400;
  var BOARD_COLS = 'name, form_score, form_game, form_detail, streak_score, streak_days, week_sessions, total_sessions, updated_at';
  var BOARD_PULL_LIMIT = 200;

  var IS_WEB = /^https?:$/.test(String(global.location && global.location.protocol));
  function originOf(href) { try { return new URL(href).origin; } catch (e) { return ''; } }
  /* 云服务后端按发布域名做精确 Origin 校验：只有正式发布域名（或测试开关）才启用云能力，
     避免本地预览 / 双击打开时发出必然被拒的跨域请求。 */
  var TEST_MODE = false;
  try { TEST_MODE = global.__FIT_CLOUD_TEST__ === true; } catch (e) { TEST_MODE = false; }
  var ORIGIN_OK = IS_WEB && originOf(PUBLIC_CONFIG.endpoint) === String(global.location.origin);
  var ENABLED = IS_WEB && (ORIGIN_OK || TEST_MODE);

  /* ---------------- SDK 加载与客户端初始化 ---------------- */
  var sdkPromise = null;
  function sdkReady() {
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise(function (resolve) {
      var W = global.WorkBuddyCloud;
      if (W && typeof W.createWorkBuddyCloud === 'function') { resolve(W); return; }
      if (!IS_WEB || (typeof navigator !== 'undefined' && navigator.onLine === false)) { resolve(null); return; }
      var done = false;
      var timer = null;
      function finish() {
        if (done) return;
        done = true;
        if (timer) clearInterval(timer);
        var G = global.WorkBuddyCloud;
        resolve(G && typeof G.createWorkBuddyCloud === 'function' ? G : null);
      }
      var tag = document.getElementById('fit-cloud-sdk');
      if (tag) {
        tag.addEventListener('load', finish);
        tag.addEventListener('error', finish);
      } else {
        /* 页面里没有预置脚本标签时按需补一次（与 index.html 中的地址一致） */
        tag = document.createElement('script');
        tag.id = 'fit-cloud-sdk';
        tag.src = SDK_SRC;
        tag.async = true;
        tag.addEventListener('load', finish);
        tag.addEventListener('error', finish);
        (document.head || document.documentElement).appendChild(tag);
      }
      var ticks = 0;
      timer = setInterval(function () {
        ticks++;
        var G = global.WorkBuddyCloud;
        if (G && typeof G.createWorkBuddyCloud === 'function') { finish(); return; }
        if (ticks >= Math.ceil(SDK_WAIT_MS / 250)) finish();
      }, 250);
    });
    return sdkPromise;
  }

  var client = null;
  function ensureClient() {
    if (client) return Promise.resolve(client);
    if (!ENABLED) return Promise.resolve(null);
    return sdkReady().then(function (W) {
      if (!W) return null;
      if (!client) {
        /* 唯一一处初始化：endpoint / oauthRelayBaseUrl / publishableKey 全部取自 publicConfig */
        client = W.createWorkBuddyCloud({
          endpoint: PUBLIC_CONFIG.endpoint,
          oauthRelayBaseUrl: PUBLIC_CONFIG.oauthRelayBaseUrl,
          publishableKey: PUBLIC_CONFIG.publishableKey
        });
      }
      return client;
    }).catch(function () { return null; });
  }

  /* ---------------- 错误语义（稳定 kind / code，不把原始异常或 token 抛给界面） ---------------- */
  var unavailable = { kind: 'cloud_unavailable', code: 'cloud_unavailable', message: '云端服务暂时连不上，请检查网络后重试' };
  function fail(err) { return { ok: false, error: err || unavailable }; }

  function zhOr(msg, fallback) {
    var m = String(msg || '').trim();
    if (!m) return fallback;
    return /[\u4e00-\u9fa5]/.test(m) ? m.slice(0, 80) : fallback;
  }
  function authError(err) {
    if (!err) return unavailable;
    var kind = String(err.kind || '');
    var msg = String(err.message || err.msg || err.error_description || '');
    var status = Number(err.status) || 0;
    var code = String(err.code || '');
    if (kind === 'network' || (!status && /failed to fetch|networkerror|load failed|network|request failed before a response/i.test(msg))) {
      return { kind: 'network', code: code, message: '网络似乎不可用，请检查网络后重试' };
    }
    if (/未打开|未开通|未启用|not enabled|disabled/i.test(msg)) {
      return { kind: 'provider_disabled', code: code, message: '该登录方式暂未开放：' + zhOr(msg.replace(/^.*?(未打开|未开通|未启用)/, '$1'), '请联系应用管理员在云服务面板开启') };
    }
    if (/too many|rate.?limit|频繁/i.test(msg) || status === 429) {
      return { kind: 'rate_limited', code: code, message: '操作过于频繁，请稍后再试' };
    }
    if (kind === 'unauthenticated' || kind === 'no_session' || /no active session|session (expired|invalid)|登录状态已失效/i.test(msg)) {
      return { kind: 'unauthenticated', code: code, message: '登录状态已失效，请重新登录' };
    }
    if (/expired|过期/i.test(msg)) return { kind: 'expired', code: code, message: '验证码已过期，请重新获取' };
    if (kind === 'invalid_grant' || kind === 'invalid_code' || /invalid|incorrect|wrong|mismatch|verification code|验证码/i.test(msg)) {
      return { kind: 'invalid_code', code: code, message: '验证码不正确，请检查后重试' };
    }
    if (/已存在|已注册|already/i.test(msg)) return { kind: 'exists', code: code, message: '该账号已注册，请直接登录' };
    if (status >= 500 || kind === 'backend-unavailable') return { kind: 'server', code: code, message: '云服务暂时繁忙，请稍后再试' };
    if (status === 403) return { kind: 'forbidden', code: code, message: zhOr(msg, '当前操作暂不可用，请稍后再试') };
    return { kind: kind || 'unknown', code: code, message: zhOr(msg, '操作失败，请稍后重试') };
  }

  /* 数据库 / 同步错误：PostgreSQL 错误码优先（证明请求已到达数据库） */
  function explainError(err) {
    if (!err) return unavailable;
    if (err.kind === 'cloud_unavailable' || err.kind === 'network' || err.kind === 'offline') return err;
    var code = String(err.code || '');
    var msg = String(err.message || '');
    if (code === '42P01') return { kind: 'schema', code: code, message: '云端数据表尚未就绪，请联系应用管理员' };
    if (code === '42501') return { kind: 'permission', code: code, message: '当前账号没有权限读写云端数据，请重新登录后再试' };
    if (code === '23505') return { kind: 'duplicate', code: code, message: '数据已存在' };
    if (code === 'PGRST301' || /jwt|token|permission|not authorized/i.test(msg)) return { kind: 'unauthenticated', code: code, message: '登录状态已失效，请重新登录' };
    if (/failed to fetch|networkerror|load failed|fetch failed|network/i.test(msg) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return { kind: 'network', code: code, message: '网络似乎不可用，稍后会自动重试' };
    }
    var text = zhOr(msg, '云端同步没有成功，请稍后重试');
    return { kind: err.kind || 'unknown', code: code, message: text };
  }

  /* ---------------- 账号（Auth）：会话 / 验证码（邮箱·手机·QQ 邮箱）/ 微信登录 / 退出 ---------------- */
  function sessionInfo(session) {
    if (!session || !session.user || !session.user.id) return null;
    var u = session.user;
    return {
      id: String(u.id),
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      avatarUrl: u.avatarUrl || '',
      isAnonymous: u.isAnonymous === true
    };
  }

  function getSession() {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版（APK / exe / 本地打开），云端同步不可用' }));
    return ensureClient().then(function (c) {
      if (!c) return fail(unavailable);
      return c.auth.getSession().then(function (r) {
        if (r && r.error) {
          var e = authError(r.error);
          /* 会话过期 / 无效是正常状态（按未登录处理，不弹错误）；网络问题才如实返回失败 */
          if (e.kind === 'unauthenticated') return { ok: true, session: null };
          return fail(e);
        }
        return { ok: true, session: sessionInfo(r && r.data) };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  function onAuthChange(cb) {
    if (typeof cb !== 'function' || !ENABLED) return;
    ensureClient().then(function (c) {
      if (!c || typeof c.auth.onAuthStateChange !== 'function') return;
      try {
        c.auth.onAuthStateChange(function (event, session) {
          try { cb(String(event || ''), sessionInfo(session)); } catch (e) { /* 监听器异常不影响 SDK */ }
        });
      } catch (e) { /* ignore */ }
    });
  }

  /* 发送验证码：target = { email } 或 { phone }（互斥，且原样传给 SDK，不在前端做 +86 归一化） */
  function sendCode(target) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端登录不可用' }));
    var args = target && target.phone != null ? { phone: String(target.phone) } : { email: String((target && target.email) || '').trim() };
    if (args.phone === undefined && !args.email) return Promise.resolve(fail({ kind: 'invalid', code: 'invalid_target', message: '请先填写邮箱' }));
    return ensureClient().then(function (c) {
      if (!c) return fail(unavailable);
      return c.auth.sendOtp(args).then(function (r) {
        if (r && r.error) return fail(authError(r.error));
        var d = (r && r.data) || {};
        if (!d.verificationId) return fail({ kind: 'unknown', code: 'no_verification_id', message: '验证码发送失败，请稍后重试' });
        return { ok: true, data: { verificationId: String(d.verificationId), isExistingUser: d.isExistingUser === true } };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  /* 校验验证码并登录 / 注册：pending = { channel: 'email'|'phone', target, verificationId, isExistingUser } */
  function verifyCode(pending, token) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端登录不可用' }));
    if (!pending || !pending.verificationId || !pending.target) return Promise.resolve(fail({ kind: 'invalid', code: 'no_pending', message: '请先获取验证码' }));
    var body = { verificationId: pending.verificationId, isExistingUser: pending.isExistingUser === true, token: String(token || '').trim() };
    if (pending.channel === 'phone') body.phone = pending.target; else body.email = pending.target;
    return ensureClient().then(function (c) {
      if (!c) return fail(unavailable);
      return c.auth.verifyOtp(body).then(function (r) {
        if (r && r.error) return fail(authError(r.error));
        var info = sessionInfo(r && r.data);
        if (!info) return fail({ kind: 'unknown', code: 'no_session', message: '登录未完成，请再试一次' });
        return { ok: true, session: info };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  /* 登录成功后回跳地址：必须是发布域名的站点根路径（静态托管没有 /auth/callback 路由），
     同时保留应用自己的查询参数（sharecode 等）与 hash，只去掉上一次回调残留的字段。 */
  function redirectTarget() {
    try {
      var u = new URL(global.location.href);
      u.pathname = '/';
      ['code', 'state', 'provider', 'error', 'error_description'].forEach(function (k) { u.searchParams.delete(k); });
      return u.toString();
    } catch (e) { return PUBLIC_CONFIG.endpoint + '/'; }
  }

  function readOAuthCallback() {
    var u;
    try { u = new URL(global.location.href); } catch (e) { return null; }
    if (!u.searchParams.has('code') && !u.searchParams.has('error')) return null;
    return { provider: String(u.searchParams.get('provider') || ''), hasCode: u.searchParams.has('code'), error: String(u.searchParams.get('error') || '') };
  }
  function hasOAuthCallback() { return !!readOAuthCallback(); }

  /* 去掉回调参数，保留 sharecode 等业务参数与 #hash（state 一次性，刷新不能重放） */
  function clearAuthParams() {
    try {
      var u = new URL(global.location.href);
      var changed = false;
      ['code', 'state', 'provider', 'error', 'error_description'].forEach(function (k) {
        if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
      });
      if (changed) global.history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch (e) { /* ignore */ }
  }

  /* 微信登录（网站应用授权：快捷确认或扫码由微信按客户端条件决定）。返回要跳转的 URL，由调用方同标签页跳转 */
  function startWechatLogin() {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端登录不可用' }));
    return ensureClient().then(function (c) {
      if (!c) return fail(unavailable);
      return c.auth.signInWithOAuth({ provider: 'wechat', redirectTo: redirectTarget() }).then(function (r) {
        if (r && r.error) return fail(authError(r.error));
        var url = r && r.data && r.data.url;
        if (!url) return fail({ kind: 'unknown', code: 'no_url', message: '微信登录暂时不可用，请稍后重试' });
        return { ok: true, url: String(url) };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  /* 页面启动时处理 OAuth 回调（必须在任何登录守卫之前调用一次） */
  function handleOAuthCallback() {
    var cb = readOAuthCallback();
    if (!cb) return Promise.resolve({ handled: false });
    if (cb.provider !== 'workbuddy' && cb.provider !== 'wechat') {
      clearAuthParams();
      return Promise.resolve({ handled: true, ok: false, error: { kind: 'invalid_callback', code: '', message: '授权回调缺少有效的登录方式，请重新登录' } });
    }
    return ensureClient().then(function (c) {
      if (!c) return { handled: true, ok: false, error: unavailable };
      var fn = cb.provider === 'workbuddy' ? c.auth.handleWorkBuddyCallback : c.auth.handleWechatWebCallback;
      if (typeof fn !== 'function') return { handled: true, ok: false, error: { kind: 'sdk', code: '', message: '当前云服务组件版本不支持该登录方式，请刷新页面后重试' } };
      return Promise.resolve(fn.call(c.auth)).then(function (r) {
        if (r && r.error) return { handled: true, ok: false, error: authError(r.error) };
        var info = sessionInfo(r && r.data);
        if (info) return { handled: true, ok: true, session: info };
        return { handled: true, ok: false, error: { kind: 'unknown', code: '', message: '登录未完成，请重试' } };
      });
    }).catch(function (err) {
      return { handled: true, ok: false, error: authError(err) };
    });
  }

  /* ---------------- 账号申请与后台审核（fitfree_access_requests / fitfree_admins） ---------------- */
  function rpcData(name, params) {
    return db().then(function (d) {
      return d.rpc(name, params || {});
    }).then(function (r) {
      if (r && r.error) throw r.error;
      var data = r ? r.data : null;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { /* keep string */ } }
      if (Array.isArray(data) && data.length === 1 && data[0] && typeof data[0] === 'object' && !Array.isArray(data[0])) data = data[0];
      if (data && data.ok === false) {
        var code = String(data.error || '');
        if (code === 'forbidden') throw { kind: 'forbidden', code: code, message: '当前账号没有管理权限，请先输入管理口令' };
        if (code === 'bad_code') throw { kind: 'bad_code', code: code, message: '管理口令不正确，请核对后再试' };
        if (code === 'login_required') throw { kind: 'unauthenticated', code: code, message: '请先登录账号' };
        throw { kind: 'unknown', code: code, message: '操作没有成功，请稍后重试' };
      }
      return data || {};
    }).catch(function (err) { throw explainError(err); });
  }

  /* 当前账号的审核状态：{ ok, mode: 是否开启审核, status: pending/approved/rejected/'' , admin, id } */
  function myAccess() {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    return rpcData('fitfree_my_access').then(function (d) {
      if (d.ok !== true) return fail({ kind: 'unknown', code: 'no_data', message: '读取账号状态失败，请稍后重试' });
      return { ok: true, mode: d.mode === true, status: String(d.status || ''), admin: d.admin === true, id: Number(d.id) || 0 };
    }).catch(function (err) { return fail(err); });
  }

  /* 登录后登记 / 认领申请：开启审核时新账号进入 pending；关闭审核时直接 approved */
  function requestAccess(info) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    var i = info || {};
    return rpcData('fitfree_request_access', {
      p_name: String(i.name || ''), p_contact: String(i.contact || ''),
      p_channel: String(i.channel || ''), p_note: String(i.note || '')
    }).then(function (d) {
      if (d.ok !== true) return fail({ kind: 'unknown', code: 'no_data', message: '提交账号申请失败，请稍后重试' });
      return { ok: true, mode: d.mode === true, status: String(d.status || ''), admin: d.admin === true, id: Number(d.id) || 0 };
    }).catch(function (err) { return fail(err); });
  }

  /* 未登录时提交开通申请（匿名可写，仅允许 pending 状态） */
  function submitApplication(info) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，暂不能提交申请' }));
    var i = info || {};
    var row = {
      name: String(i.name || '').slice(0, 60), channel: String(i.channel || 'phone').slice(0, 20),
      contact: String(i.contact || '').trim().slice(0, 120), note: String(i.note || '').slice(0, 300),
      status: 'pending', source: 'apply'
    };
    return db().then(function (d) {
      return d.from(ACCESS_TABLE).insert([row]);
    }).then(function (r) {
      if (r && r.error) throw r.error;
      return { ok: true };
    }).catch(function (err) { return fail(explainError(err)); });
  }

  /* 管理后台：输入管理口令成为管理员（口令只存服务端设置表，前端不内置） */
  function claimAdmin(code) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    return rpcData('fitfree_admin_claim', { p_code: String(code || '').trim() }).then(function () { return { ok: true }; }).catch(function (err) { return fail(err); });
  }

  function listRequests() {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    return db().then(function (d) {
      return d.from(ACCESS_TABLE).select(ACCESS_COLS + ', owner_id').order('created_at', { ascending: false }).limit(100);
    }).then(function (r) {
      if (r && r.error) throw r.error;
      return { ok: true, rows: Array.isArray(r && r.data) ? r.data : [] };
    }).catch(function (err) { return fail(explainError(err)); });
  }

  function reviewRequest(id, status) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    return rpcData('fitfree_admin_review', { p_id: Number(id) || 0, p_status: String(status || '') }).then(function () { return { ok: true }; }).catch(function (err) { return fail(err); });
  }

  function setReviewMode(on) {
    if (!ENABLED) return Promise.resolve(fail({ kind: 'unavailable', code: 'local', message: '当前是本地离线版，云端账号不可用' }));
    return rpcData('fitfree_admin_set_review', { p_on: on === true }).then(function (d) { return { ok: true, mode: d.mode === true }; }).catch(function (err) { return fail(err); });
  }

  function signOut() {
    if (!ENABLED) return Promise.resolve({ ok: true });
    return ensureClient().then(function (c) {
      if (!c) return { ok: true };
      return c.auth.signOut().then(function (r) {
        if (r && r.error) return fail(authError(r.error));
        return { ok: true };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  function getUser() {
    if (!ENABLED) return Promise.resolve(fail(unavailable));
    return ensureClient().then(function (c) {
      if (!c) return fail(unavailable);
      return c.auth.getUser().then(function (r) {
        if (r && r.error) return fail(authError(r.error));
        var raw = r && r.data;
        if (!raw || !raw.id) return fail({ kind: 'unauthenticated', code: '', message: '登录状态已失效，请重新登录' });
        return { ok: true, user: sessionInfo({ user: raw }) };
      });
    }).catch(function (err) { return fail(authError(err)); });
  }

  /* ---------------- 云数据库（Database）：档案与训练记录，均由 RLS 按 auth.uid() 隔离 ---------------- */
  function db() {
    return ensureClient().then(function (c) {
      if (!c || !c.database) throw unavailable;
      return c.database;
    });
  }

  function pullProfile() {
    return db().then(function (d) {
      return d.from(PROFILE_TABLE).select(PROFILE_COLS).maybeSingle();
    }).then(function (r) {
      if (r.error) throw r.error;
      return r.data || null;
    }).catch(function (err) { throw explainError(err); });
  }

  function pullRecords() {
    return db().then(function (d) {
      return d.from(RECORD_TABLE).select(RECORD_COLS).order('done_at', { ascending: false }).limit(RECORD_PULL_LIMIT);
    }).then(function (r) {
      if (r.error) throw r.error;
      return Array.isArray(r.data) ? r.data : [];
    }).catch(function (err) { throw explainError(err); });
  }

  /* 每位用户一条档案：按 owner_id 冲突更新；不发送 owner_id（由 DEFAULT auth.uid() 填充，RLS 校验） */
  function pushProfile(row, ownerName) {
    var payload = Object.assign({}, row, { owner_name: ownerName || null });
    return db().then(function (d) {
      return d.from(PROFILE_TABLE).upsert(payload, { onConflict: 'owner_id' }).select('id, updated_at');
    }).then(function (r) {
      if (r.error) throw r.error;
      var rows = Array.isArray(r.data) ? r.data : [];
      if (!rows.length) throw { kind: 'permission', code: 'rls', message: '云端档案保存失败：当前账号没有写入权限，请重新登录后再试' };
      return rows[0];
    }).catch(function (err) { throw explainError(err); });
  }

  /* 训练记录幂等上传：按 (owner_id, local_id) 唯一约束跳过已存在的行，分批发送 */
  function pushRecords(rows, ownerName) {
    if (!rows || !rows.length) return Promise.resolve(0);
    var payload = rows.map(function (r) { return Object.assign({}, r, { owner_name: ownerName || null }); });
    var pushed = 0;
    return db().then(function (d) {
      var chain = Promise.resolve();
      for (var i = 0; i < payload.length; i += RECORD_PUSH_BATCH) {
        (function (batch) {
          chain = chain.then(function () {
            return d.from(RECORD_TABLE)
              .upsert(batch, { onConflict: 'owner_id,local_id', ignoreDuplicates: true })
              .select('id')
              .then(function (r) {
                if (r.error) throw r.error;
                pushed += (r.data || []).length;
              });
          });
        })(payload.slice(i, i + RECORD_PUSH_BATCH));
      }
      return chain;
    }).then(function () { return pushed; }).catch(function (err) { throw explainError(err); });
  }

  /* 清空当前账号的云端训练记录（RLS 只允许删自己的行；条件里的 owner_id 仅作过滤，不是安全边界） */
  function clearRecords(uid) {
    if (!uid) return Promise.resolve(0);
    return db().then(function (d) {
      return d.from(RECORD_TABLE).delete().eq('owner_id', String(uid)).select('id');
    }).then(function (r) {
      if (r.error) throw r.error;
      return (r.data || []).length;
    }).catch(function (err) { throw explainError(err); });
  }

  /* ---------------- 云数据库：身体打卡日志（仅登录用户；每位用户每天一条） ---------------- */
  function pullLogs(limit) {
    var n = Math.max(1, Math.min(LOG_PULL_LIMIT, Number(limit) || LOG_PULL_LIMIT));
    return db().then(function (d) {
      return d.from(LOG_TABLE).select(LOG_COLS).order('log_date', { ascending: false }).limit(n);
    }).then(function (r) {
      if (r.error) throw r.error;
      return Array.isArray(r.data) ? r.data : [];
    }).catch(function (err) { throw explainError(err); });
  }

  /* 按日打卡：同一 (owner_id, log_date) 覆盖更新；不发送 owner_id（DEFAULT auth.uid() + RLS 校验） */
  function pushLog(row, ownerName) {
    var payload = Object.assign({}, row, { owner_name: ownerName || null });
    return db().then(function (d) {
      return d.from(LOG_TABLE).upsert(payload, { onConflict: 'owner_id,log_date' }).select('log_date, updated_at');
    }).then(function (r) {
      if (r.error) throw r.error;
      var rows = Array.isArray(r.data) ? r.data : [];
      if (!rows.length) throw { kind: 'permission', code: 'rls', message: '身体打卡保存失败：当前账号没有写入权限，请重新登录后再试' };
      return rows[0];
    }).catch(function (err) { throw explainError(err); });
  }

  /* 删除某一天的打卡（RLS 只允许删自己的行；log_date 仅作过滤） */
  function deleteLog(logDate) {
    if (!logDate) return Promise.resolve(0);
    return db().then(function (d) {
      return d.from(LOG_TABLE).delete().eq('log_date', logDate).select('id');
    }).then(function (r) {
      if (r.error) throw r.error;
      return (r.data || []).length;
    }).catch(function (err) { throw explainError(err); });
  }

  /* ---------------- 云数据库：排行榜（v4.1）
     全站榜：所有人可读（含未登录访客）；登录用户只能写自己那一行（owner_id = auth.uid()，RLS 校验）。
     姿势标准分榜与连续训练分榜共用一行：form_score / streak_score + 说明列。 ---------------- */
  function pullLeaderboard(limit) {
    var n = Math.max(1, Math.min(BOARD_PULL_LIMIT, Number(limit) || BOARD_PULL_LIMIT));
    return db().then(function (d) {
      return d.from(BOARD_TABLE).select(BOARD_COLS).order('updated_at', { ascending: false }).limit(n);
    }).then(function (r) {
      if (r.error) throw r.error;
      return Array.isArray(r.data) ? r.data : [];
    }).catch(function (err) { throw explainError(err); });
  }

  /* 上传 / 更新我的榜单成绩（每位用户一行，按 owner_id 冲突更新；不发送 owner_id） */
  function pushLeaderboard(row) {
    var payload = Object.assign({}, row, { updated_at: new Date().toISOString() });
    return db().then(function (d) {
      return d.from(BOARD_TABLE).upsert(payload, { onConflict: 'owner_id' }).select('name, form_score, streak_score, updated_at');
    }).then(function (r) {
      if (r.error) throw r.error;
      var rows = Array.isArray(r.data) ? r.data : [];
      if (!rows.length) throw { kind: 'permission', code: 'rls', message: '排行榜成绩上传失败：当前账号没有写入权限，请重新登录后再试' };
      return rows[0];
    }).catch(function (err) { throw explainError(err); });
  }

  /* ---------------- 云端大模型（LLM）：流式生成，无需密钥 ---------------- */
  function llmError(err) {
    if (err && err.name === 'AbortError') return { kind: 'aborted', code: 'aborted', message: '已停止生成' };
    var inner = (err && err.error) || {};
    var code = String(inner.code || (err && err.code) || '');
    var message = String(inner.message || (err && err.message) || '');
    var status = Number(err && err.status) || 0;
    if (status === 0 || /failed to fetch|networkerror|load failed|fetch failed|network/i.test(message)) {
      return { kind: 'network', code: code, message: '网络连接中断，请检查网络后重试' };
    }
    if (code === 'capability_disabled') return { kind: 'disabled', code: code, message: 'AI 建议功能暂未开启，可在云服务面板打开大模型能力' };
    if (code === 'login_required') return { kind: 'login_required', code: code, message: '登录后即可使用 AI 建议' };
    if (code === 'model_not_granted') return { kind: 'model', code: code, message: '当前模型未开放，请稍后重试' };
    if (/^quota_/.test(code)) return { kind: 'quota', code: code, message: /rate_limited/.test(code) ? '请求太频繁了，请稍等片刻再试' : 'AI 额度已用完，请稍后再试' };
    if (/^auth_/.test(code)) return { kind: 'auth', code: code, message: '云服务校验失败，请确认从正式发布地址访问' };
    if (/^request_/.test(code)) return { kind: 'request', code: code, message: '请求未能通过校验，请稍后再试' };
    if (/^(gateway_|model_|internal_)/.test(code) || status >= 500) return { kind: 'gateway', code: code, message: '模型服务暂时繁忙，请稍后再试' };
    return { kind: 'unknown', code: code, message: zhOr(message, 'AI 生成失败，请稍后重试') };
  }

  function listModels() {
    return ensureClient().then(function (c) {
      if (!c || !c.llm) throw unavailable;
      return c.llm.models.list();
    }).then(function (list) {
      var arr = Array.isArray(list) ? list : ((list && (list.data || list.models)) || []);
      return arr.filter(function (m) { return m && m.id && m.disabled !== true && m.enabled !== false; });
    }).catch(function (err) { throw explainError(err); });
  }

  /* 流式问答：system 固定由应用提供；用户内容只放在 user 消息里。
     返回 { ok, text, model } 或 { ok:false, text, error, aborted }（保留已生成的文本）。 */
  function askAI(opts) {
    var o = opts || {};
    var text = '';
    var modelId = '';
    if (!ENABLED) return Promise.resolve({ ok: false, text: '', error: unavailable });
    var c = null;
    return ensureClient().then(function (cc) {
      c = cc;
      if (!c || !c.llm) return null;
      return listModels();
    }).then(function (models) {
      if (!c) return { ok: false, text: '', error: unavailable };
      if (!models || !models.length) return { ok: false, text: '', error: { kind: 'no_model', code: 'no_model', message: '当前没有可用的云端模型，请稍后再试' } };
      var model = models[0];
      modelId = model.id;
      var args = {
        model: model.id,
        messages: [
          { role: 'system', content: String(o.system || 'You are a helpful assistant. Be concise and helpful.') },
          { role: 'user', content: String(o.prompt || '') }
        ],
        stream: true,
        temperature: typeof o.temperature === 'number' ? o.temperature : 0.7
      };
      if (o.signal) args.signal = o.signal;
      return (async function () {
        try {
          for await (var chunk of c.llm.chat.completions.create(args)) {
            var choice = chunk && chunk.choices && chunk.choices[0];
            var delta = choice && choice.delta;
            if (delta && delta.content) {
              text += delta.content;
              if (typeof o.onDelta === 'function') { try { o.onDelta(delta.content, text); } catch (e) { /* ignore */ } }
            }
          }
          return { ok: true, text: text, model: modelId };
        } catch (err) {
          var e = llmError(err);
          return { ok: false, text: text, model: modelId, error: e, aborted: e.kind === 'aborted' };
        }
      })();
    }).catch(function (err) {
      var e = explainError(err);
      return { ok: false, text: text, model: modelId, error: e, aborted: false };
    });
  }

  /* ---------------- 对外接口 ---------------- */
  global.FitCloud = {
    enabled: ENABLED,
    isWeb: IS_WEB,
    endpoint: PUBLIC_CONFIG.endpoint,
    /* 测试用：确认 SDK 与客户端可初始化（不发起业务请求） */
    ready: function () { return ensureClient().then(function (c) { return !!c; }); },
    /* 账号 */
    getSession: getSession,
    onAuthChange: onAuthChange,
    getUser: getUser,
    sendCode: sendCode,
    verifyCode: verifyCode,
    startWechatLogin: startWechatLogin,
    hasOAuthCallback: hasOAuthCallback,
    handleOAuthCallback: handleOAuthCallback,
    clearAuthParams: clearAuthParams,
    redirectTarget: redirectTarget,
    signOut: signOut,
    /* 账号申请 / 管理后台 */
    myAccess: myAccess,
    requestAccess: requestAccess,
    submitApplication: submitApplication,
    claimAdmin: claimAdmin,
    listRequests: listRequests,
    reviewRequest: reviewRequest,
    setReviewMode: setReviewMode,
    /* 数据 */
    pullProfile: pullProfile,
    pullRecords: pullRecords,
    pushProfile: pushProfile,
    pushRecords: pushRecords,
    clearRecords: clearRecords,
    pullLogs: pullLogs,
    pushLog: pushLog,
    deleteLog: deleteLog,
    pullLeaderboard: pullLeaderboard,
    pushLeaderboard: pushLeaderboard,
    /* 大模型 */
    listModels: listModels,
    askAI: askAI,
    /* 错误 */
    explainError: explainError
  };
})(window);
