/* ============================================================
   自在练 FitFree · 投屏 / 大屏联动引擎
   1) 二维码送屏：生成带 #tv 深链的投屏地址，电视/投影仪浏览器扫码即打开大屏模式
   2) 同一浏览器跨窗口实时遥控：BroadcastChannel + localStorage 事件双通道，
      手机/电脑控制端与电视大屏接收端用 6 位投屏码配对，可同步开始/暂停/跳过/换主题
   3) 系统投屏（Miracast / AirPlay / DLNA / HDMI）：应用内一键进入 16:9 大屏模式，
      再用设备自带投屏把画面铺满电视；Remote Playback API 可用时给出提示
   全程不依赖后端、不上传任何数据、不发起额外网络请求。
   ============================================================ */
(function (global) {
  'use strict';

  const CODE_KEY = 'fitfree.v1:cast:code';
  const BUS_KEY = 'fitfree.v1:cast:bus';
  const CHANNEL = 'fitfree-cast-v1';
  const PEER_TTL = 12000;

  const clientId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let role = 'control';
  let code = '';
  let channel = null;
  let cmdCb = null;
  let peersCb = null;
  const peers = Object.create(null);
  let hbTimer = null;

  function randCode() {
    const a = Math.floor(100 + Math.random() * 900);
    const b = Math.floor(100 + Math.random() * 900);
    return String(a) + String(b);
  }
  function getCode() {
    if (code) return code;
    try { code = localStorage.getItem(CODE_KEY) || ''; } catch (err) { /* ignore */ }
    if (!/^\d{6}$/.test(code)) { code = randCode(); setCode(code); }
    return code;
  }
  function setCode(c) {
    code = String(c || '').replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(code)) code = randCode();
    try { localStorage.setItem(CODE_KEY, code); } catch (err) { /* ignore */ }
    return code;
  }
  function refreshCode() { return setCode(randCode()); }

  function prune() {
    const now = Date.now();
    let changed = false;
    Object.keys(peers).forEach(function (k) {
      if (now - peers[k].seen > PEER_TTL) { delete peers[k]; changed = true; }
    });
    if (changed && typeof peersCb === 'function') peersCb(listPeers());
  }
  function listPeers() {
    prune();
    return Object.keys(peers).map(function (k) { return peers[k]; });
  }

  function emit(type, payload) {
    const msg = {
      from: clientId,
      role: role,
      code: getCode(),
      type: type,
      payload: payload || {},
      ts: Date.now()
    };
    if (channel) {
      try { channel.postMessage(msg); } catch (err) { /* 通道关闭时降级到 storage */ }
    }
    try {
      localStorage.setItem(BUS_KEY, JSON.stringify({ nonce: Math.random().toString(36).slice(2), msg: msg }));
    } catch (err) { /* 隐私模式 / file:// 下静默跳过 */ }
  }

  function receive(msg) {
    if (!msg || !msg.from || msg.from === clientId) return;
    if (msg.code !== getCode()) return;              /* 只接受同一投屏码的窗口 */
    if (msg.type === 'HELLO' || msg.type === 'BYE') {
      if (msg.type === 'BYE') { delete peers[msg.from]; }
      else {
        const before = Object.keys(peers).length;
        peers[msg.from] = { id: msg.from, role: msg.role, seen: Date.now() };
        if (before === 0 && typeof peersCb === 'function') peersCb(listPeers());
      }
      prune();
      return;
    }
    if (msg.type === 'CMD' && typeof cmdCb === 'function') {
      try { cmdCb(msg.payload, msg); } catch (err) { /* 指令执行失败不影响界面 */ }
    }
  }

  function init() {
    if (channel) return;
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
    } catch (err) { /* ignore */ }
    emit('HELLO');
    hbTimer = setInterval(function () {
      emit('HELLO');
      prune();
    }, 4000);
    window.addEventListener('beforeunload', function () {
      emit('BYE');
      if (hbTimer) clearInterval(hbTimer);
    });
  }

  function setRole(r) {
    role = r === 'screen' ? 'screen' : 'control';
    getCode();
    init();
    emit('HELLO');
    return role;
  }
  function send(cmd, payload) {
    getCode();
    init();
    emit('CMD', Object.assign({ cmd: cmd }, payload || {}));
  }
  function onCommand(fn) { cmdCb = typeof fn === 'function' ? fn : null; }
  function onPeers(fn) {
    peersCb = typeof fn === 'function' ? fn : null;
    if (peersCb) peersCb(listPeers());
  }

  /** 生成送屏链接：保留来源参数（如 sharecode），去掉临时参数 _u，锚点指向电视大屏 */
  function tvUrl(anchor) {
    try {
      const u = new URL(location.href);
      u.hash = anchor || '#tv';
      u.searchParams.delete('_u');
      return u.href;
    } catch (err) {
      return String(location.href).split('#')[0] + (anchor || '#tv');
    }
  }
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
    refreshCode: refreshCode,
    setCode: setCode,
    role: function () { return role; },
    setRole: setRole,
    peers: listPeers,
    send: send,
    onCommand: onCommand,
    onPeers: onPeers,
    tvUrl: tvUrl,
    remoteAvailable: remoteAvailable,
    promptRemote: promptRemote
  };
})(typeof window !== 'undefined' ? window : globalThis);
