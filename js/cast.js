/* ============================================================
   自在练 FitFree · 投屏 / 大屏联动引擎（v3.3 稳定版）
   1) 二维码送屏：生成带 #tv 深链的投屏地址，电视/投影仪浏览器扫码即打开大屏模式
   2) 同浏览器跨窗口实时遥控：BroadcastChannel + localStorage 双通道，
      6 位投屏码配对；心跳 + ACK 确认 + 指令重发去重，弱网 / 后台标签也不会丢指令
   3) 系统投屏（Miracast / AirPlay / DLNA / HDMI）：应用内一键进入 16:9 大屏模式，
      再用设备自带投屏把画面铺满电视；Remote Playback API 可用时给出提示
   全程不依赖后端、不上传任何数据、不发起额外网络请求。
   ============================================================ */
(function (global) {
  'use strict';

  const CODE_KEY = 'fitfree.v1:cast:code';
  const BUS_KEY = 'fitfree.v1:cast:bus';
  const CHANNEL = 'fitfree-cast-v2';
  const PEER_TTL = 9000;          /* 超过 9 秒没有心跳视为断开 */
  const HELLO_MS = 3000;          /* 每 3 秒广播一次存活 */
  const ACK_TTL = 4000;           /* 指令 ACK 去重窗口 */
  const RETRY_MS = [280, 760];    /* 没收到 ACK 时补发两次，防双通道丢包 */

  const clientId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let role = 'control';
  let code = '';
  let channel = null;
  let storageOk = true;
  let cmdCb = null;
  let peersCb = null;
  let stateCb = null;
  const peers = Object.create(null);
  const seenMsg = Object.create(null);
  const pending = Object.create(null);
  let hbTimer = null;
  let gcTimer = null;
  let lastAckAt = 0;
  let seq = 0;

  function randCode() {
    const a = Math.floor(100 + Math.random() * 900);
    const b = Math.floor(100 + Math.random() * 900);
    return String(a) + String(b);
  }
  function getCode() {
    if (code) return code;
    try { code = localStorage.getItem(CODE_KEY) || ''; } catch (err) { storageOk = false; }
    if (!/^\d{6}$/.test(code)) { code = randCode(); setCode(code); }
    return code;
  }
  function setCode(c) {
    const old = getCode();
    code = String(c || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) code = randCode();
    try { localStorage.setItem(CODE_KEY, code); storageOk = true; } catch (err) { storageOk = false; }
    if (old && old !== code) {
      /* 换码后旧配对立刻失效，并通知界面刷新 */
      emit('BYE', { reason: 'code-changed' }, old);
      Object.keys(peers).forEach(function (k) { delete peers[k]; });
      Object.keys(pending).forEach(function (k) { clearTimeout(pending[k]); delete pending[k]; });
      if (typeof peersCb === 'function') peersCb(listPeers());
      notifyState();
    }
    if (channel) emit('HELLO');
    return code;
  }
  function refreshCode() { return setCode(randCode()); }

  function transport() {
    if (channel && storageOk) return 'BroadcastChannel + 本地存储（双通道）';
    if (channel) return 'BroadcastChannel';
    if (storageOk) return '本地存储事件（兼容模式）';
    return '仅当前窗口（浏览器禁用了本地存储）';
  }
  function notifyState() {
    if (typeof stateCb === 'function') {
      try { stateCb(status()); } catch (err) { /* 界面回调失败不影响通道 */ }
    }
  }
  function status() {
    return {
      transport: transport(),
      code: getCode(),
      role: role,
      peers: listPeers(),
      lastAckAgo: lastAckAt ? Date.now() - lastAckAt : -1,
      ok: !!(channel || storageOk)
    };
  }

  function prune() {
    const now = Date.now();
    let changed = false;
    Object.keys(peers).forEach(function (k) {
      if (now - peers[k].seen > PEER_TTL) { delete peers[k]; changed = true; }
    });
    Object.keys(seenMsg).forEach(function (k) {
      if (now - seenMsg[k] > ACK_TTL) delete seenMsg[k];
    });
    if (changed) {
      if (typeof peersCb === 'function') peersCb(listPeers());
      notifyState();
    }
  }
  function listPeers() {
    prune();
    return Object.keys(peers).map(function (k) { return peers[k]; });
  }

  function emit(type, payload, useCode) {
    const msg = {
      id: clientId + '-' + (++seq) + '-' + Date.now().toString(36),
      from: clientId,
      role: role,
      code: useCode || getCode(),
      type: type,
      payload: payload || {},
      ts: Date.now()
    };
    if (channel) {
      try { channel.postMessage(msg); } catch (err) { channel = null; }
    }
    if (storageOk) {
      try {
        localStorage.setItem(BUS_KEY, JSON.stringify({ nonce: Math.random().toString(36).slice(2), msg: msg }));
      } catch (err) { storageOk = false; }
    }
    return msg;
  }

  function touchPeer(msg, extra) {
    if (!peers[msg.from]) peers[msg.from] = { id: msg.from, seen: Date.now() };
    Object.assign(peers[msg.from], { role: msg.role, seen: Date.now() }, extra || {});
    prune();
  }

  function receive(msg) {
    if (!msg || !msg.from || msg.from === clientId) return;
    if (msg.code !== getCode()) return;              /* 只接受同一投屏码的窗口 */
    if (msg.id) {
      if (seenMsg[msg.id]) return;                   /* 双通道重复投递 / 指令重发去重 */
      seenMsg[msg.id] = Date.now();
    }
    if (msg.type === 'BYE') {
      if (peers[msg.from]) {
        delete peers[msg.from];
        if (typeof peersCb === 'function') peersCb(listPeers());
        notifyState();
      }
      return;
    }
    if (msg.type === 'HELLO' || msg.type === 'HELLO_ACK') {
      const before = Object.keys(peers).length;
      touchPeer(msg, msg.type === 'HELLO_ACK' && msg.payload && msg.payload.echo
        ? { rtt: Math.max(0, Date.now() - msg.payload.echo) } : {});
      if (msg.type === 'HELLO') emit('HELLO_ACK', { echo: msg.ts });
      if (before === 0 || Object.keys(peers).length !== before) {
        if (typeof peersCb === 'function') peersCb(listPeers());
      }
      notifyState();
      return;
    }
    if (msg.type === 'ACK') {
      lastAckAt = Date.now();
      const id = msg.payload && msg.payload.id;
      if (id && pending[id]) {
        clearTimeout(pending[id]);
        delete pending[id];
      }
      touchPeer(msg, { lastAck: Date.now() });
      return;
    }
    if (msg.type === 'CMD') {
      /* 收到指令先回执，再交给应用执行，保证控制端知道大屏已收到 */
      emit('ACK', { id: msg.id, cmd: msg.payload && msg.payload.cmd });
      lastAckAt = Date.now();
      touchPeer(msg, { lastCmd: msg.payload && msg.payload.cmd, lastCmdAt: Date.now() });
      if (typeof cmdCb === 'function') {
        try { cmdCb(msg.payload, msg); } catch (err) { /* 指令执行失败不影响界面 */ }
      }
    }
  }

  function init() {
    if (hbTimer) return;
    try {
      if (typeof BroadcastChannel === 'function') {
        channel = new BroadcastChannel(CHANNEL);
        channel.onmessage = function (e) { receive(e && e.data); };
      }
    } catch (err) { channel = null; }
    try {
      window.addEventListener('storage', function (e) {
        if (e.key !== BUS_KEY || !e.newValue) return;
        try { receive(JSON.parse(e.newValue).msg); } catch (err) { /* ignore */ }
      });
    } catch (err) { storageOk = false; }
    /* 后台标签被节流后，切回前台 / 重新联网时立刻重新广播，避免「假离线」 */
    const reHello = function () { emit('HELLO'); prune(); };
    try {
      document.addEventListener('visibilitychange', function () { if (!document.hidden) reHello(); });
      window.addEventListener('focus', reHello);
      window.addEventListener('pageshow', reHello);
      window.addEventListener('online', reHello);
    } catch (err) { /* ignore */ }
    window.addEventListener('beforeunload', function () {
      emit('BYE');
      if (hbTimer) clearInterval(hbTimer);
      if (gcTimer) clearInterval(gcTimer);
    });
    emit('HELLO');
    hbTimer = setInterval(reHello, HELLO_MS);
    gcTimer = setInterval(prune, 3000);
    notifyState();
  }

  function setRole(r) {
    role = r === 'screen' ? 'screen' : 'control';
    getCode();
    init();
    emit('HELLO');
    notifyState();
    return role;
  }
  function send(cmd, payload) {
    getCode();
    init();
    const msg = emit('CMD', Object.assign({ cmd: cmd }, payload || {}));
    /* 没收到 ACK 时补发（同一 msg.id，接收端去重，不会重复执行） */
    RETRY_MS.forEach(function (ms) {
      pending[msg.id] = setTimeout(function () {
        /* ACK 到达后 pending[id] 会被清掉；这里已执行说明还没确认。
           复用同一 msg.id 重投，接收端按 id 去重，不会重复执行指令。 */
        if (!pending[msg.id]) return;
        const resend = Object.assign({}, msg, { ts: Date.now() });
        if (channel) { try { channel.postMessage(resend); } catch (err) { /* ignore */ } }
        if (storageOk) {
          try { localStorage.setItem(BUS_KEY, JSON.stringify({ nonce: Math.random().toString(36).slice(2), msg: resend })); } catch (err) { /* ignore */ }
        }
      }, ms);
    });
    pending[msg.id] = setTimeout(function () {
      delete pending[msg.id];
      notifyState();
    }, 2600);
    return msg.id;
  }
  function onCommand(fn) { cmdCb = typeof fn === 'function' ? fn : null; }
  function onPeers(fn) {
    peersCb = typeof fn === 'function' ? fn : null;
    if (peersCb) peersCb(listPeers());
  }
  function onState(fn) { stateCb = typeof fn === 'function' ? fn : null; if (stateCb) notifyState(); }

  /* 线上主站固定地址（带 sharecode）。安卓 APK 壳用的是 file:///android_asset/index.html，
     本机调试是 localhost / 127.0.0.1——这些地址电视或另一台手机根本打不开，这正是旧版
     「送屏链接连不上电视」的原因：遇到本地/离线地址时统一改用线上主站地址。 */
  const ONLINE_SITE = 'https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM';
  function localOnlyAddress() {
    try {
      const p = location.protocol;
      const h = location.hostname || '';
      if (p !== 'http:' && p !== 'https:') return true;
      return !h || h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
    } catch (err) { return true; }
  }
  /** 生成送屏链接：保留来源参数（如 sharecode），去掉临时参数 _u，锚点指向电视大屏 */
  function tvUrl(anchor) {
    const hash = anchor || '#tv';
    try {
      if (localOnlyAddress()) return ONLINE_SITE + hash;
      const u = new URL(location.href);
      u.hash = hash;
      u.searchParams.delete('_u');
      return u.href;
    } catch (err) {
      return ONLINE_SITE + hash;
    }
  }
  function onlineSite() { return ONLINE_SITE; }
  function linkLocal() { return localOnlyAddress(); }
  function remoteAvailable() {
    return typeof HTMLMediaElement !== 'undefined' && !!HTMLMediaElement.prototype.remote;
  }
  /** 若浏览器支持 Cast / DLNA 远程播放，可把伴奏媒体推送到电视（仅作能力提示） */
  function promptRemote() {
    if (!remoteAvailable()) return Promise.resolve(false);
    const v = document.createElement('video');
    v.muted = true;
    if (!v.remote || typeof v.remote.prompt !== 'function') return Promise.resolve(false);
    return v.remote.prompt().then(function () { return true; }).catch(function () { return false; });
  }

  global.FitCast = {
    code: getCode,
    setCode: setCode,
    refreshCode: refreshCode,
    role: function () { return role; },
    setRole: setRole,
    peers: listPeers,
    status: status,
    send: send,
    onCommand: onCommand,
    onPeers: onPeers,
    onState: onState,
    tvUrl: tvUrl,
    onlineSite: onlineSite,
    linkLocal: linkLocal,
    remoteAvailable: remoteAvailable,
    promptRemote: promptRemote
  };
})(typeof window !== 'undefined' ? window : globalThis);
