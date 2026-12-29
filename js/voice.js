/* ============================================================
   自在练 FitFree · 语音讲解（系统 TTS，零音频文件、离线可用）
   ------------------------------------------------------------
   · 用浏览器 / WebView 自带的 SpeechSynthesis 朗读：不联网、不占体积
   · 字幕跟读：示范 / 跟练换字幕时朗读「阶段 + 细分讲解」
   · 整段讲解：动作详情页把「练什么 / 发力顺序 / 峰值 / 感觉 / 代偿 / 当前视角」连读
   · 音色、语速自选并记忆；朗读期间自动压低背景音乐（人声闪避）
   · 不支持的浏览器静默降级：available() 为 false，其它功能不受影响
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'fitfree.v1:voice';
  const S = {
    read: false,          /* 字幕跟读开关（示范 / 跟练时自动朗读） */
    name: '',             /* 选中的音色 name（空 = 自动挑中文音色） */
    rate: 1.05,           /* 语速 0.9 / 1.05 / 1.25 */
    speaking: false,
    seq: 0,
    lastKey: '',
    hooks: null,
    paused: false
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        if (o.read === true || o.read === 1) S.read = true;
        if (typeof o.name === 'string') S.name = o.name;
        if (typeof o.rate === 'number' && o.rate >= 0.6 && o.rate <= 1.8) S.rate = o.rate;
      }
    }
  } catch (err) { /* 存储不可用：用默认设置 */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ read: S.read, name: S.name, rate: S.rate })); } catch (err) { /* ignore */ }
  }
  function synth() { return window.speechSynthesis || null; }
  function available() { return !!(synth() && typeof window.SpeechSynthesisUtterance !== 'undefined'); }

  /* 音色短名：去掉 Microsoft / Online (Natural) / - Chinese (Mainland) 之类的长后缀 */
  function shortName(v) {
    let n = String(v.name || '');
    n = n.replace(/^Microsoft\s+/i, '').replace(/^Google\s+/i, '').replace(/^Apple\s+/i, '');
    n = n.replace(/\s*-\s*Chinese.*$/i, '').replace(/\s*\(Natural\)/i, '').replace(/\s*Online/i, '').replace(/\s*Desktop\b/i, '');
    n = n.replace(/^Chinese\s*/i, '').replace(/\s*\(.*?\)\s*$/, '').trim();
    return n || String(v.name || '默认');
  }
  let _voices = null;
  function refresh() {
    const sy = synth();
    if (!sy || typeof sy.getVoices !== 'function') { _voices = []; return _voices; }
    let all = [];
    try { all = sy.getVoices() || []; } catch (err) { all = []; }
    const out = [];
    const seen = {};
    for (let i = 0; i < all.length; i++) {
      const v = all[i];
      if (!v) continue;
      const lang = String(v.lang || '').toLowerCase();
      const nm = String(v.name || '');
      if (lang.indexOf('zh') !== 0 && !/chinese|中文|普通话|國語|国语/i.test(nm)) continue;
      if (seen[nm]) continue;
      seen[nm] = 1;
      out.push({ name: nm, short: shortName(v), lang: v.lang || 'zh-CN', local: v.localService !== false });
    }
    out.sort(function (a, b) {
      const al = a.local ? 0 : 1, bl = b.local ? 0 : 1;
      if (al !== bl) return al - bl;
      const ac = /zh[-_]?cn|zh[-_]?hans/i.test(a.lang) ? 0 : 1;
      const bc = /zh[-_]?cn|zh[-_]?hans/i.test(b.lang) ? 0 : 1;
      return ac - bc;
    });
    _voices = out;
    return out;
  }
  function voices() { if (!_voices) refresh(); return _voices.slice(); }
  function pickVoice() {
    const list = voices();
    if (!list.length) return null;
    if (S.name) {
      for (let i = 0; i < list.length; i++) if (list[i].name === S.name) return list[i].name;
    }
    /* 优先普通话本地女声（听感更清楚），否则第一项 */
    const prefer = ['xiaoxiao', 'xiaoyi', 'huihui', 'yaoyao', 'tingting', 'meijia', 'sinji', 'kangkang'];
    for (let p = 0; p < prefer.length; p++) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].name.toLowerCase().indexOf(prefer[p]) > -1 && list[i].local) return list[i].name;
      }
    }
    return list[0].name;
  }
  function duck(on) {
    if (window.FitMusic && typeof window.FitMusic.setDuck === 'function') {
      try { window.FitMusic.setDuck(!!on); } catch (err) { /* ignore */ }
    }
  }

  /* 只讲中文：把讲解稿里的英文/字母缩写改写成中文读法，其余英文直接不读，避免冒出外语发音 */
  function zhOnly(text) {
    let s = String(text || '');
    const shape = function (c) {
      const map = { y: '分叉形', t: '丁字形', w: '双折角', v: '倒三角形', l: '直角形', x: '交叉形', i: '直条形' };
      return map[String(c).toLowerCase()] || '字形';
    };
    /* 1) 连写的字母串：Y/T/W、Y→T→W、Y - T - W（后面可带「字母 / 字」）→ 分叉形、丁字形、双折角 */
    s = s.replace(/[YTLWXIVytlwx]\s*(?:[\/→\-–—、·]\s*[YTLWXIVytlwx])+\s*(?:字母|字)?/g, function (m) {
      return m.replace(/[YTLWXIVytlwx]/g, function (c) { return shape(c); })
        .replace(/\s*[\/→\-–—、·]\s*/g, '、').replace(/\s*(?:字母|字)\s*$/, '');
    });
    /* 2) 单字母 + 「字 / 字母」：Y 字 → 分叉形 */
    s = s.replace(/([YTLWXIVytlwx])\s*(?:字母|字)/g, function (m, c) { return shape(c); });
    /* 3) 其余单独出现的 Y/T/W/L/X/I/V 也按字形读，避免读成孤零零的字母 */
    s = s.replace(/(^|[^A-Za-z])([YTLWXIVytlwx])(?![A-Za-z])/g, function (m, p, c) { return p + shape(c); });
    s = s.replace(/\bHIIT\b/gi, '高强度间歇').replace(/\bTabata\b/gi, '高强度间歇')
      .replace(/\bAI\b/g, '智能').replace(/\bAPP\b/gi, '应用').replace(/\bOK\b/gi, '好')
      .replace(/\bRM\b/g, '最大重复次数').replace(/\bRPE\b/gi, '用力程度').replace(/\bBMI\b/gi, '身体质量指数');
    s = s.replace(/[A-Za-z]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([，。；、：！？])/g, '$1').trim();
    return s;
  }

  /* 朗读一段文字；opts: { interrupt, onstart, onend, onerror, rate } */
  function utter(text, opts) {
    opts = opts || {};
    const sy = synth();
    text = zhOnly(text);
    if (!available() || !sy || !text) return false;
    /* 只要中文：设备返回了语音列表但没有中文音色时，宁可不读，也不用外语语音念中文稿 */
    let rawVoices = [];
    try { rawVoices = sy.getVoices() || []; } catch (err) { rawVoices = []; }
    if (rawVoices.length && !pickVoice()) return false;
    try {
      if (opts.interrupt) sy.cancel();
      const u = new window.SpeechSynthesisUtterance(String(text));
      u.lang = 'zh-CN';
      u.rate = opts.rate || S.rate;
      u.pitch = 1;
      u.volume = 1;
      const vn = pickVoice();
      if (vn) {
        const list = (synth().getVoices() || []);
        for (let i = 0; i < list.length; i++) if (list[i].name === vn) { u.voice = list[i]; break; }
      }
      u.onstart = function () { S.speaking = true; S.paused = false; duck(true); if (opts.onstart) try { opts.onstart(); } catch (err) {} };
      const done = function (ev) {
        S.speaking = false;
        if (S.seq === 0 || !S.hooks) duck(false);
        if (opts.onend) try { opts.onend(ev); } catch (err) {}
        else if (!S.hooks) duck(false);
      };
      u.onend = done;
      u.onerror = function (ev) {
        S.speaking = false;
        if (opts.onerror) try { opts.onerror(ev); } catch (err) {}
        else if (opts.onend) try { opts.onend(ev); } catch (err) {}
      };
      S._cur = u;   /* 防止被垃圾回收后 onend 不触发 */
      sy.speak(u);
      return true;
    } catch (err) { return false; }
  }

  function seqCancel() {
    S.seq++;
    S.hooks = null;
    duck(false);
    S.speaking = false;
    S.paused = false;
    const sy = synth();
    if (sy) { try { sy.cancel(); } catch (err) { /* ignore */ } }
  }
  function stop() { seqCancel(); }
  function pause() {
    const sy = synth();
    if (!sy || !S.speaking) return;
    try { sy.pause(); S.paused = true; } catch (err) { /* ignore */ }
  }
  function resume() {
    const sy = synth();
    if (!sy || !S.paused) return;
    try { sy.resume(); S.paused = false; } catch (err) { /* ignore */ }
  }

  /* 直接朗读一句（试听 / 切换视角 / 明确点「听讲解」时用，不受开关限制） */
  function say(text, opts) { opts = opts || {}; if (!available()) return false; seqCancel(); return utter(text, Object.assign({ interrupt: true }, opts)); }

  /* 连读多段：list = [{ key, text }]；hooks = { onSection(key), onEnd() } */
  function speakSections(list, hooks) {
    seqCancel();
    if (!available() || !list || !list.length) return false;
    const id = S.seq;
    S.hooks = hooks || {};
    let i = 0;
    const next = function () {
      if (id !== S.seq) return;
      if (i >= list.length) {
        const h = S.hooks;
        S.hooks = null;
        S.speaking = false;
        duck(false);
        if (h && h.onEnd) try { h.onEnd(); } catch (err) {}
        return;
      }
      const item = list[i++];
      if (S.hooks && S.hooks.onSection) try { S.hooks.onSection(item.key); } catch (err) {}
      if (!item.text) { next(); return; }
      const ok = utter(item.text, {
        interrupt: false,
        onend: function () { if (id === S.seq) setTimeout(next, 70); },
        onerror: function () { if (id === S.seq) setTimeout(next, 70); }
      });
      if (!ok) next();
    };
    next();
    return true;
  }

  /* 示范卡字幕变化时的回调（由 anim.js 触发）：仅在「字幕跟读」开启且位于详情弹层 / 跟练播放器时朗读 */
  function onCaption(ev) {
    if (!S.read || !available() || document.hidden) return;
    if (!ev || !ev.inst || !ev.inst.el || !ev.inst.el.closest) return;
    if (!ev.label && !ev.sub) return;
    const inSheet = !!ev.inst.el.closest('.sheet');
    if (ev.mode !== 'player' && !inSheet) return;
    if (ev.inst.forcePaused) return;
    const text = (ev.label ? ev.label + '。' : '') + (ev.sub || '');
    if (!zhOnly(text)) return;
    const key = ev.id + '|' + text;
    if (key === S.lastKey) return;
    S.lastKey = key;
    seqCancel();
    S.seq++;                       /* 独立编号，避免被上一轮 onEnd 干扰 */
    utter(text, { interrupt: true });
  }

  function setRead(on) {
    S.read = !!on;
    save();
    if (!S.read) stop();
    try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    return S.read;
  }
  function setVoice(name) {
    S.name = typeof name === 'string' ? name : '';
    save();
  }
  function setRate(r) {
    const n = Number(r);
    if (isFinite(n) && n >= 0.6 && n <= 1.8) { S.rate = n; save(); }
    return S.rate;
  }
  function rateLabel() { return S.rate <= 0.98 ? '慢' : S.rate <= 1.12 ? '适中' : '快'; }

  const F = {
    available: available,
    zhOnly: zhOnly,
    refresh: refresh,
    voices: voices,
    voiceName: function () { return pickVoice() || ''; },
    chosenName: function () { return S.name; },
    setVoice: setVoice,
    setRate: setRate,
    rate: function () { return S.rate; },
    rateLabel: rateLabel,
    read: function () { return S.read; },
    setRead: setRead,
    say: say,
    speakSections: speakSections,
    stop: stop,
    pause: pause,
    resume: resume,
    onCaption: onCaption,
    speaking: function () { return S.speaking; },
    state: function () { return { read: S.read, name: S.name, rate: S.rate, speaking: S.speaking, supported: available(), voices: voices().length }; }
  };
  window.FitVoice = F;

  /* 系统语音列表异步加载完成后刷新缓存 */
  try {
    const sy = synth();
    if (sy && typeof sy.addEventListener === 'function') {
      sy.addEventListener('voiceschanged', function () { refresh(); });
    }
  } catch (err) { /* ignore */ }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
  });
})();
