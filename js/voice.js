/* ============================================================
   自在练 FitFree · 语音讲解（系统 TTS / 安卓原生 TTS，零音频文件、离线可用）
   ------------------------------------------------------------
   · 只讲中文：只使用普通话（zh-CN / zh-Hans）音色，台语、粤语、
     英语等其它语言配音一律不进入列表、也不会被选中；讲解稿里的
     英文、字母缩写由 zhOnly() 改写成中文读法或直接不读
   · 三种「讲解人」：温柔女声 / 沉稳男声 / 元气助教，各自对应
     不同的音色偏好、音高与语速，界面只显示中文称呼
   · 去人机感：讲解稿按标点切成短句，一句一句读，句与句之间留出
     自然停顿；每句的音高与语速有细微起伏（同一句话每次一致），
     不再一口气平铺直叙
   · 字幕跟读：示范 / 跟练换字幕时朗读「阶段 + 细分讲解」
   · 朗读期间自动压低背景音乐（人声闪避）；不支持的浏览器静默降级
   · v4.5 修复「不出声」：
       1) 安卓 APK 的 WebView 没有 Web Speech 语音合成（window.speechSynthesis
          不存在），以前讲解完全静音 → 改走原生 TextToSpeech 桥（window.FitTTS）
       2) Chromium / Safari 在 cancel() 后立刻 speak() 或引擎卡在 paused 时，
          这一句会被「吞掉」且不触发 onstart / onend，队列从此永远卡死 →
          增加 2.4 秒看门狗：没开口就复位引擎、重试一句再跳过
       3) speechSynthesis.pause() 在 Windows Chrome / 安卓 Chrome 上不可靠（暂停后
          再也出不了声）→ 朗读暂停改为「停掉当前句并记住位置，继续时重读该句」
       4) 新增讲解音量（0～1，可静音，随设置持久化），系统 TTS 与原生 TTS 都生效
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'fitfree.v1:voice';
  const PERSONAE = [
    { id: 'warm', name: '温柔女声', hint: '轻声细语、语速平稳，拉伸与入门讲解更舒服', rate: 1.0, pitch: 1.06, prefer: ['xiaoxiao', 'xiaoyi', 'huihui', 'yaoyao', 'tingting', 'meijia', 'xiaomo', 'xiaohan', 'female'] },
    { id: 'calm', name: '沉稳男声', hint: '声音低沉、节奏更稳，力量训练与要点提示更提神', rate: 0.95, pitch: 0.86, prefer: ['yunxi', 'yunyang', 'yunjian', 'yunxia', 'kangkang', 'male'] },
    { id: 'lively', name: '元气助教', hint: '语调响亮、节奏偏快，HIIT 与跟练像有人在旁边陪你', rate: 1.07, pitch: 1.16, prefer: ['xiaoyi', 'xiaomo', 'xiaoxiao', 'yaoyao', 'xiaorui', 'xiaoshuang'] }
  ];
  const SPEEDS = [0.92, 1.0, 1.12];    /* 慢 / 适中 / 快 */

  const S = {
    read: false,          /* 字幕跟读开关（示范 / 跟练时自动朗读） */
    persona: 'warm',      /* 讲解人：warm / calm / lively */
    rate: 1.0,            /* 语速系数：0.92 慢 / 1.0 适中 / 1.12 快 */
    volume: 1,            /* 讲解音量：0 静音 ～ 1 最大 */
    speaking: false,
    seq: 0,
    lastKey: '',
    paused: false,
    hold: null,           /* 暂停中的朗读现场：{ items, start, hooks } */
    stalled: 0            /* 被内核吞掉的句数（诊断用） */
  };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        if (o.read === true || o.read === 1) S.read = true;
        if (typeof o.persona === 'string' && PERSONAE.filter(function (p) { return p.id === o.persona; }).length) S.persona = o.persona;
        if (typeof o.rate === 'number' && o.rate >= 0.8 && o.rate <= 1.3) S.rate = o.rate;
        if (typeof o.volume === 'number' && o.volume >= 0 && o.volume <= 1) S.volume = o.volume;
      }
    }
  } catch (err) { /* 存储不可用：用默认设置 */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ read: S.read, persona: S.persona, rate: S.rate, volume: S.volume })); } catch (err) { /* ignore */ }
  }
  function synth() { return window.speechSynthesis || null; }
  function clamp01(n) { n = Number(n); if (!isFinite(n)) return 1; return Math.max(0, Math.min(1, n)); }
  function clampRate(n) { return Math.max(0.6, Math.min(1.6, n)); }
  function clampPitch(n) { return Math.max(0.5, Math.min(1.7, n)); }
  function persona() { return PERSONAE.filter(function (p) { return p.id === S.persona; })[0] || PERSONAE[0]; }

  /* ---------- 安卓原生 TTS 桥（APK / WebView 里 speechSynthesis 不存在时使用） ----------
     Java 侧：window.FitTTS.speak(id, text, rate, pitch, volume) / stop() / ready()
     回调：window.FitTTSNative.ready(ok) / ev(id, 'start'|'end'|'error') */
  const NATIVE = (typeof window !== 'undefined' && window.FitTTS && typeof window.FitTTS.speak === 'function') ? window.FitTTS : null;
  let nativeReady = false;
  if (NATIVE) { try { nativeReady = typeof NATIVE.ready === 'function' ? !!NATIVE.ready() : true; } catch (err) { nativeReady = false; } }
  const NCB = {};
  let nseq = 0;
  function nativeOn() { return !!(NATIVE && nativeReady); }
  window.FitTTSNative = {
    ready: function (ok) {
      nativeReady = !!ok;
      try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    },
    ev: function (id, type) {
      const cb = NCB[id];
      if (!cb) return;
      if (type === 'start') { if (cb.onstart) { try { cb.onstart(); } catch (err) { /* ignore */ } } return; }
      delete NCB[id];
      if (type === 'end') { if (cb.onend) { try { cb.onend(); } catch (err) { /* ignore */ } } }
      else if (cb.onerror) { try { cb.onerror(); } catch (err) { /* ignore */ } }
      else if (cb.onend) { try { cb.onend(); } catch (err) { /* ignore */ } }
    }
  };

  function available() {
    if (nativeOn()) return true;
    return !!(synth() && typeof window.SpeechSynthesisUtterance !== 'undefined');
  }
  function personaById(id) { return PERSONAE.filter(function (p) { return p.id === id; })[0] || PERSONAE[0]; }

  /* 音色短名：去掉 Microsoft / Online (Natural) / - Chinese (Mainland) 之类的长后缀 */
  function shortName(v) {
    let n = String(v.name || '');
    n = n.replace(/^Microsoft\s+/i, '').replace(/^Google\s+/i, '').replace(/^Apple\s+/i, '');
    n = n.replace(/\s*-\s*Chinese.*$/i, '').replace(/\s*\(Natural\)/i, '').replace(/\s*Online/i, '').replace(/\s*Desktop\b/i, '');
    n = n.replace(/^Chinese\s*/i, '').replace(/\s*\(.*?\)\s*$/, '').trim();
    return n || String(v.name || '默认');
  }

  /* 只认普通话：lang 为 zh-CN / zh-Hans / zh-SG 之类；zh-TW / zh-HK / zh-yue（粤语）一律排除 */
  function isMandarin(v) {
    const nm = String(v.name || '');
    const lang = String(v.lang || '').toLowerCase().replace('_', '-');
    if (/cantonese|粤语|粵語|hong kong|taiwan|台灣|台湾|yue|zh-(tw|hk|mo)|zh-hant/i.test(nm + ' ' + lang)) return false;
    if (lang) {
      if (lang.indexOf('zh') !== 0) return false;
      return /^zh(-(cn|sg|hans|cmn))?$/.test(lang);
    }
    return /chinese|中文|普通话|國語|国语/i.test(nm);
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
      if (!v || !isMandarin(v)) continue;
      const nm = String(v.name || '');
      if (seen[nm]) continue;
      seen[nm] = 1;
      out.push({
        name: nm, short: shortName(v), lang: v.lang || 'zh-CN',
        local: v.localService !== false,
        natural: /natural|neural|online|premium|enhanced/i.test(nm)
      });
    }
    /* 自然音色（在线 / 神经网络）排前，其次本地，再其次普通普通话 */
    out.sort(function (a, b) {
      if (a.natural !== b.natural) return a.natural ? -1 : 1;
      if (a.local !== b.local) return a.local ? -1 : 1;
      return 0;
    });
    _voices = out;
    return out;
  }
  function voices() { if (!_voices) refresh(); return _voices.slice(); }

  /* 按讲解人的偏好挑一个普通话音色：先找自然音色，再退回普通音色 */
  function pickVoice() {
    const list = voices();
    if (!list.length) return null;
    const p = persona();
    for (let round = 0; round < 2; round++) {
      for (let k = 0; k < p.prefer.length; k++) {
        for (let i = 0; i < list.length; i++) {
          if (list[i].name.toLowerCase().indexOf(p.prefer[k]) < 0) continue;
          if (round === 0 && !list[i].natural) continue;
          return list[i].name;
        }
      }
    }
    return (list[0] && list[0].name) || null;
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
      .replace(/\bAI\b/g, '智能').replace(/\bAPP\b/gi, '应用').replace(/\bOK\b/g, '好')
      .replace(/\bRM\b/g, '最大重复次数').replace(/\bRPE\b/gi, '用力程度').replace(/\bBMI\b/g, '身体质量指数');
    s = s.replace(/[A-Za-z]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([，。；、：！？])/g, '$1').trim();
    return s;
  }

  /* 口语化：把书面符号改成停顿，去掉引号书名号，长句留给 segment() 再切 */
  function spoken(text) {
    let s = zhOnly(text);
    s = s.replace(/→|->|=>/g, '，').replace(/[·•]/g, '、')
      .replace(/[「」『』“”"'’‘《》]/g, '')
      .replace(/[；;]/g, '。').replace(/：/g, '，')
      .replace(/[，、]{2,}/g, '，').replace(/\s+/g, ' ').trim();
    /* 中文标点两侧不留空格，读起来才连贯 */
    s = s.replace(/\s*([，。；、：！？])\s*/g, '$1');
    return s;
  }

  /* 切句：先按句末标点切，再把过长的句子按逗号切成两口「气」，并给出每口之后的停顿毫秒 */
  function segment(text) {
    const s = spoken(text);
    const out = [];
    if (!s) return out;
    const sentences = s.match(/[^。！？!?]+[。！？!?]?/g) || [s];
    for (let i = 0; i < sentences.length; i++) {
      const sen = sentences[i].trim();
      if (!sen) continue;
      const end = /[。！？!?]$/.test(sen);
      const groups = [];
      if (sen.length <= 20) groups.push(sen);
      else {
        const raw = sen.match(/[^，,、]+[，,、]?/g) || [sen];
        /* 逗号之间仍超过 20 字的长分句，按 20 字再切开，保证每口「气」都不长 */
        const parts = [];
        for (let k = 0; k < raw.length; k++) {
          let pt = raw[k];
          while (pt.length > 20) { parts.push(pt.slice(0, 20)); pt = pt.slice(20); }
          if (pt) parts.push(pt);
        }
        let buf = '';
        for (let k = 0; k < parts.length; k++) {
          if (buf && (buf + parts[k]).length > 20) { groups.push(buf); buf = parts[k]; }
          else buf += parts[k];
        }
        if (buf) groups.push(buf);
      }
      for (let g = 0; g < groups.length; g++) {
        const last = g === groups.length - 1;
        out.push({ t: groups[g], gap: last ? (end ? 300 : 170) : 130 });
      }
    }
    return out;
  }

  function hashOf(s) {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h;
  }

  /* ---------- 原生 TTS 朗读一句（安卓 APK 用） ---------- */
  function nativeUtter(text, opts) {
    const id = ++nseq;
    let settled = false, started = false, wd = 0;
    const clear = function () { if (wd) { clearTimeout(wd); wd = 0; } };
    const finish = function (ok) {
      if (settled) return;
      settled = true; clear(); delete NCB[id];
      S.speaking = false;
      if (S.seq === 0 || !S.hooks) duck(false);
      if (ok) { if (opts.onend) { try { opts.onend({}); } catch (err) { /* ignore */ } } }
      else {
        S.stalled++;
        if (opts.onerror) { try { opts.onerror({ error: 'native' }); } catch (err) { /* ignore */ } }
        else if (opts.onend) { try { opts.onend({}); } catch (err) { /* ignore */ } }
      }
    };
    wd = setTimeout(function () { if (!started && !settled) finish(false); }, Math.max(1500, opts.timeout || 3000));
    NCB[id] = {
      onstart: function () {
        if (settled) return;
        started = true; clear();
        S.speaking = true; S.paused = false; duck(true);
        if (opts.onstart) { try { opts.onstart(); } catch (err) { /* ignore */ } }
      },
      onend: function () { finish(true); },
      onerror: function () { finish(false); }
    };
    try {
      try { if (typeof NATIVE.stop === 'function') NATIVE.stop(); } catch (err) { /* ignore */ }
      NATIVE.speak(id, text, clampRate(opts.rate || S.rate), clampPitch(opts.pitch || persona().pitch), clamp01(S.volume));
      return true;
    } catch (err) {
      delete NCB[id]; clear();
      return false;
    }
  }

  /* 朗读一段文字；opts: { interrupt, onstart, onend, onerror, rate, pitch } */
  function utter(text, opts) {
    opts = opts || {};
    text = zhOnly(text);
    if (!text) return false;
    if (nativeOn()) return nativeUtter(text, opts);
    const sy = synth();
    if (!sy || typeof window.SpeechSynthesisUtterance === 'undefined') return false;
    /* 只要中文：设备返回了语音列表但没有普通话音色时，宁可不读，也不用外语语音念中文稿 */
    let rawVoices = [];
    try { rawVoices = sy.getVoices() || []; } catch (err) { rawVoices = []; }
    if (rawVoices.length && !pickVoice()) return false;
    try {
      if (opts.interrupt) sy.cancel();
      try { if (sy.paused) sy.resume(); } catch (err) { /* ignore */ }
      const u = new window.SpeechSynthesisUtterance(String(text));
      u.lang = 'zh-CN';
      u.rate = clampRate(opts.rate || S.rate);
      u.pitch = clampPitch(opts.pitch || persona().pitch);
      u.volume = clamp01(S.volume);
      const vn = pickVoice();
      if (vn) {
        const list = (synth().getVoices() || []);
        for (let i = 0; i < list.length; i++) if (list[i].name === vn) { u.voice = list[i]; break; }
      }
      /* 看门狗：cancel 之后立刻 speak、或引擎卡在 paused 时，这一句可能被内核吞掉（既不 onstart
         也不 onend），以前队列会永远停在这里 → 超时没开口就复位引擎并按失败推进，稍后重试 */
      let settled = false, started = false, wd = 0;
      const clear = function () { if (wd) { clearTimeout(wd); wd = 0; } };
      wd = setTimeout(function () {
        if (settled || started) return;
        settled = true;
        S.stalled++;
        S.speaking = false;
        if (S._cur === u) S._cur = null;
        try { sy.cancel(); if (sy.paused && sy.resume) sy.resume(); } catch (err) { /* ignore */ }
        if (opts.onerror) { try { opts.onerror({ error: 'stalled' }); } catch (err) { /* ignore */ } }
        else if (opts.onend) { try { opts.onend({ error: 'stalled' }); } catch (err) { /* ignore */ } }
      }, Math.max(1400, opts.timeout || 2400));
      u.onstart = function () {
        if (settled) return;
        started = true; clear();
        S.speaking = true; S.paused = false; duck(true);
        if (opts.onstart) { try { opts.onstart(); } catch (err) { /* ignore */ } }
      };
      const done = function (ev) {
        if (settled) return;
        settled = true; clear();
        S.speaking = false;
        if (S._cur === u) S._cur = null;
        if (S.seq === 0 || !S.hooks) duck(false);
        if (opts.onend) { try { opts.onend(ev); } catch (err) { /* ignore */ } }
        else if (!S.hooks) duck(false);
      };
      u.onend = done;
      u.onerror = function (ev) {
        if (settled) return;
        settled = true; clear();
        S.speaking = false;
        if (S._cur === u) S._cur = null;
        if (opts.onerror) { try { opts.onerror(ev); } catch (err) { /* ignore */ } }
        else if (opts.onend) { try { opts.onend(ev); } catch (err) { /* ignore */ } }
      };
      S._cur = u;   /* 防止被垃圾回收后 onend 不触发 */
      sy.speak(u);
      return true;
    } catch (err) { return false; }
  }

  /* ---------- 自然朗读队列：一句一句读，句间停顿，音高语调略有起伏 ---------- */
  const Q = { seq: 0, timer: 0, i: 0, cur: -1, items: [], hooks: null };

  function stopQueue() {
    Q.seq++;
    Q.items = [];
    Q.i = 0;
    Q.cur = -1;
    Q.hooks = null;
    if (Q.timer) { clearTimeout(Q.timer); Q.timer = 0; }
  }

  /* items: [{ key, t, gap }]；hooks: { onSection(key), onStart(), onEnd() } */
  function queueSpeak(items, hooks, interrupt) {
    if (!available() || !items.length) return false;
    stopQueue();
    S.hold = null;
    const id = Q.seq;
    Q.items = items;
    Q.i = 0;
    Q.cur = -1;
    Q.hooks = hooks || {};
    S.hooks = Q.hooks;                 /* 朗读过程中不让音乐在每个短句之间来回闪避 */
    if (interrupt) { try { const sy = synth(); if (sy && !nativeOn()) sy.cancel(); } catch (err) { /* ignore */ } }
    const p = persona();
    const baseRate = clampRate(S.rate * p.rate);
    let lastKey = null;
    let started = false;

    const step = function () {
      Q.timer = 0;
      if (id !== Q.seq) return;
      if (Q.i >= Q.items.length) {
        const h = Q.hooks;
        Q.hooks = null;
        S.hooks = null;
        S.hold = null;
        S.speaking = false;
        Q.cur = -1;
        duck(false);
        if (h && h.onEnd) { try { h.onEnd(); } catch (err) { /* ignore */ } }
        return;
      }
      const idx = Q.i++;
      const it = Q.items[idx];
      Q.cur = idx;
      if (Q.hooks && typeof it.key === 'string' && it.key !== lastKey) {
        lastKey = it.key;
        if (Q.hooks.onSection) { try { Q.hooks.onSection(it.key); } catch (err) { /* ignore */ } }
      }
      const h = hashOf(it.t);
      /* 用无符号右移取哈希位：h 是 32 位无符号数，带符号右移会变负数导致系数跑偏 */
      const rate = baseRate * (0.965 + ((h >>> 3) % 7) * 0.011);
      const pitch = clampPitch(p.pitch * (0.98 + ((h >>> 9) % 5) * 0.012));
      const fail = function () {
        if (id !== Q.seq) return;
        Q.cur = -1;
        /* 被内核吞掉 / 引擎报错：同一句最多重试一次（给引擎一点恢复时间），再不行跳下一句 */
        if (!it.tries) {
          it.tries = 1;
          Q.i = idx;
          Q.timer = setTimeout(step, 160);
        } else {
          Q.timer = setTimeout(step, 80);
        }
      };
      const ok = utter(it.t, {
        interrupt: false, rate: rate, pitch: pitch,
        onstart: function () { if (!started) { started = true; if (Q.hooks && Q.hooks.onStart) { try { Q.hooks.onStart(); } catch (err) { /* ignore */ } } } },
        onend: function () { if (id !== Q.seq) return; Q.cur = -1; Q.timer = setTimeout(step, (it.gap || 160) + (h % 60)); },
        onerror: fail
      });
      if (!ok) { Q.cur = -1; Q.timer = setTimeout(step, 30); }
      else S.speaking = true;      /* 有的内核不发 onstart，这里先标记为正在朗读，试听按钮才能切换成「停止」 */
    };
    /* Chromium / WebView 内核：cancel() 后同一轮事件里立刻 speak() 会被吞掉（点了没声音），
       所以打断后先停一拍（约 70ms）再读第一句；期间若又被新的朗读/停止打断，seq 已变，直接作废 */
    const begin = function () {
      Q.timer = 0;
      if (id !== Q.seq) return;
      const sy = synth();
      if (sy && !nativeOn()) { try { if (sy.paused) sy.resume(); } catch (err) { /* ignore */ } }
      S.paused = false;
      step();
    };
    if (interrupt) {
      if (!nativeOn()) { try { const sy = synth(); if (sy) sy.cancel(); } catch (err) { /* ignore */ } }
      Q.timer = setTimeout(begin, 70);
    } else {
      step();
    }
    return true;
  }

  function seqCancel() {
    S.seq++;
    S.hooks = null;
    stopQueue();
    duck(false);
    S.speaking = false;
    S.paused = false;
    S._cur = null;
    if (nativeOn()) {
      try { if (typeof NATIVE.stop === 'function') NATIVE.stop(); } catch (err) { /* ignore */ }
      Object.keys(NCB).forEach(function (k) { delete NCB[k]; });
    } else {
      const sy = synth();
      if (sy) { try { sy.cancel(); } catch (err) { /* ignore */ } }
    }
  }
  function stop() { seqCancel(); S.hold = null; }
  /* 是否正在读 / 排着要读（含打断后 70ms 的等待窗口），试听按钮据此切换「试听 ↔ 停止」 */
  function active() { return !!(S.speaking || Q.hooks || Q.i < Q.items.length || Q.timer); }
  /* 暂停朗读：不调用 speechSynthesis.pause()（Windows Chrome / 安卓 Chrome 上暂停后容易再也出不了声），
     而是停掉当前这一句、记住位置；继续时从被停的那一句重新读起 */
  function pause() {
    if (!active()) { S.paused = true; return; }
    const from = Q.cur >= 0 ? Q.cur : Math.min(Q.i, Q.items.length);
    const snapshot = Q.hooks ? { items: Q.items.slice(), start: from, hooks: Q.hooks } : null;
    seqCancel();
    S.hold = snapshot;
    S.paused = true;
  }
  function resume() {
    const h = S.hold;
    S.paused = false;
    if (!h) return;
    S.hold = null;
    if (!available() || h.start >= h.items.length) return;
    queueSpeak(h.items.slice(h.start), h.hooks, true);
  }

  /* 直接朗读一句（试听 / 切换视角 / 明确点「听讲解」时用，不受开关限制）：会按标点切成短句自然读出 */
  function say(text, opts) {
    opts = opts || {};
    if (!available()) return false;
    seqCancel();
    const pieces = segment(text);
    if (!pieces.length) return false;
    const items = pieces.map(function (p) { return { key: '', t: p.t, gap: p.gap }; });
    return queueSpeak(items, { onEnd: opts.onend, onStart: opts.onstart }, true);
  }

  /* 连读多段：list = [{ key, text }]；hooks = { onSection(key), onEnd() } */
  function speakSections(list, hooks) {
    seqCancel();
    if (!available() || !list || !list.length) return false;
    const items = [];
    for (let i = 0; i < list.length; i++) {
      const sec = list[i];
      const pieces = segment(sec.text || '');
      for (let k = 0; k < pieces.length; k++) items.push({ key: sec.key, t: pieces[k].t, gap: pieces[k].gap });
    }
    if (!items.length) return false;
    S.hooks = hooks || {};
    return queueSpeak(items, hooks, true);
  }

  /* 示范卡字幕变化时的回调（由 anim.js 触发）：仅在「字幕跟读」开启且位于详情弹层 / 跟练播放器时朗读 */
  /* 刚打开字幕跟读的确认语说完之前，不让示范卡的字幕变化把它打断 */
  let captionHoldUntil = 0;
  function holdCaptions(ms) { captionHoldUntil = Date.now() + Math.max(0, Number(ms) || 0); }
  function onCaption(ev) {
    if (!S.read || !available() || document.hidden) return;
    if (Date.now() < captionHoldUntil) return;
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
    say(text);
  }

  function setRead(on) {
    S.read = !!on;
    save();
    if (!S.read) stop();
    try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    return S.read;
  }
  function setPersona(id) {
    if (!PERSONAE.filter(function (p) { return p.id === id; }).length) return S.persona;
    S.persona = id;
    save();
    return S.persona;
  }
  /* 兼容旧接口：只认普通话音色名（不再支持手动指定非中文音色） */
  function setVoice(name) {
    if (!name) return false;
    return voices().some(function (v) { return v.name === name; });
  }
  function setRate(r) {
    const n = Number(r);
    if (isFinite(n) && n >= 0.8 && n <= 1.3) { S.rate = n; save(); }
    return S.rate;
  }
  function rateLabel() { return S.rate <= 0.96 ? '慢' : S.rate <= 1.05 ? '适中' : '快'; }
  /* 讲解音量 0～1：0 静音，≥0.45 可听清 */
  function setVolume(v) {
    S.volume = clamp01(v);
    save();
    try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    return S.volume;
  }
  function volume() { return S.volume; }

  const F = {
    available: available,
    native: function () { return nativeOn(); },
    zhOnly: zhOnly,
    spoken: spoken,
    segment: segment,
    refresh: refresh,
    voices: voices,
    voiceName: function () { return pickVoice() || ''; },
    chosenName: function () { return pickVoice() || ''; },
    setVoice: setVoice,
    setRate: setRate,
    rate: function () { return S.rate; },
    rateLabel: rateLabel,
    speeds: function () { return SPEEDS.slice(); },
    personae: function () { return PERSONAE.map(function (p) { return { id: p.id, name: p.name, hint: p.hint }; }); },
    persona: function () { return S.persona; },
    personaName: function () { return persona().name; },
    personaById: function (id) { return personaById(id).name; },
    setPersona: setPersona,
    read: function () { return S.read; },
    setRead: setRead,
    setVolume: setVolume,
    volume: volume,
    say: say,
    speakSections: speakSections,
    stop: stop,
    pause: pause,
    resume: resume,
    onCaption: onCaption,
    holdCaptions: holdCaptions,
    speaking: function () { return S.speaking; },
    active: active,
    state: function () { return { read: S.read, persona: S.persona, rate: S.rate, volume: S.volume, speaking: S.speaking, supported: available(), native: nativeOn(), stalled: S.stalled, voices: voices().length }; }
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
