/* ============================================================
   自在练 FitFree · 语音讲解 5.0（在线真人级语音优先 + 逐字字幕同步）
   ------------------------------------------------------------
   · 讲解音源（按优先级自动回落）：
       1) 在线语音：百度翻译语音接口（标准普通话女声，免密钥、无需登录）
          —— 通过 spd 参数 + 变速变调得到三位讲解人：
             温柔女声（标准）/ 沉稳男声（降调慢读）/ 元气助教（明快）
       2) 在线备用：谷歌翻译语音接口（百度不可达时自动切换）
       3) 系统语音：安卓原生 TTS 桥（window.FitTTS）或浏览器 Web Speech
     任一在线音源超时 / 被拦截 / 断网时自动回落到下一个音源，不中断朗读队列
   · 逐字字幕：朗读时屏幕底部浮出当前句，读到的字逐个点亮（在线音频按播放
     进度精确推进；系统语音按语速估算并支持 onboundary）
   · 只讲中文：讲解稿里的英文 / 字母缩写由 zhOnly() 改写成中文读法或直接不读
   · 口语化：讲解稿按标点切成短句，一句一句读，句间留自然停顿，音高语调有起伏
   · 朗读期间自动压低背景音乐（人声闪避）
   ============================================================ */
(function () {
  'use strict';

  const KEY = 'fitfree.v1:voice';
  /* 三位讲解人：同一在线音源通过「语速 + 降调」区分音色；系统语音保留原音色偏好 */
  const PERSONAE = [
    { id: 'warm', name: '温柔女声', hint: '在线百度女声 · 语速平稳，拉伸与入门讲解更舒服', rate: 1.0, pitch: 1.06, spd: 4, voRate: 1.0,
      prefer: ['xiaoxiao', 'xiaoyi', 'huihui', 'yaoyao', 'tingting', 'meijia', 'xiaomo', 'xiaohan', 'female'] },
    { id: 'calm', name: '沉稳男声', hint: '在线百度女声降调慢读 · 低沉稳重，力量训练更提神', rate: 0.95, pitch: 0.86, spd: 5, voRate: 0.86,
      prefer: ['yunxi', 'yunyang', 'yunjian', 'yunxia', 'kangkang', 'male'] },
    { id: 'lively', name: '元气助教', hint: '在线百度女声快读 · 响亮明快，HIIT 跟练像有人陪', rate: 1.06, pitch: 1.16, spd: 6, voRate: 1.03,
      prefer: ['xiaoyi', 'xiaomo', 'xiaoxiao', 'yaoyao', 'xiaorui', 'xiaoshuang'] }
  ];
  const SPEEDS = [0.92, 1.0, 1.12];    /* 慢 / 适中 / 快 */
  const ENGINES = [
    { id: 'auto', name: '自动', hint: '在线语音优先，失败自动回落系统语音' },
    { id: 'online', name: '仅在线', hint: '只用在线语音，失败不回落（可能没有声音）' },
    { id: 'system', name: '系统语音', hint: '只用系统 / 安卓原生 TTS' }
  ];
  /* 在线音源：免密钥、免登录；返回 mp3 音频地址（<audio> 直接播放，不要求 CORS） */
  const PROVIDERS = [
    { id: 'baidu', name: '百度在线语音', short: '百度女声',
      build: function (text, p) {
        const spd = Math.max(2, Math.min(6, Math.round(p.spd || 5)));
        return 'https://fanyi.baidu.com/gettts?lan=zh&text=' + encodeURIComponent(text) + '&spd=' + spd + '&source=web';
      } },
    { id: 'google', name: '谷歌在线语音', short: '谷歌女声',
      build: function (text) {
        return 'https://translate.google.com/translate_tts?ie=UTF-8&tl=zh-CN&client=tw-ob&q=' + encodeURIComponent(text);
      } }
  ];

  const S = {
    read: false,          /* 字幕跟读开关（示范 / 跟练时自动朗读） */
    persona: 'warm',      /* 讲解人：warm / calm / lively */
    rate: 1.0,            /* 语速系数：0.92 慢 / 1.0 适中 / 1.12 快 */
    volume: 1,            /* 讲解音量：0 静音 ～ 1 最大 */
    engine: 'auto',       /* 音源：auto 在线优先 / online 仅在线 / system 系统 */
    speaking: false,
    seq: 0,
    lastKey: '',
    paused: false,
    hold: null,           /* 暂停中的朗读现场：{ items, start, hooks } */
    stalled: 0,           /* 被内核吞掉的句数（诊断用） */
    onlineOk: 0,          /* 在线语音成功次数 */
    onlineFail: 0,        /* 在线语音失败次数（触发回落） */
    src: ''               /* 最近一次朗读使用的音源：online / native / system */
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
        if (typeof o.engine === 'string' && ENGINES.filter(function (e) { return e.id === o.engine; }).length) S.engine = o.engine;
      }
    }
  } catch (err) { /* 存储不可用：用默认设置 */ }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ read: S.read, persona: S.persona, rate: S.rate, volume: S.volume, engine: S.engine }));
    } catch (err) { /* ignore */ }
  }
  function synth() { return window.speechSynthesis || null; }
  function clamp01(n) { n = Number(n); if (!isFinite(n)) return 1; return Math.max(0, Math.min(1, n)); }
  function clampRate(n) { return Math.max(0.6, Math.min(1.6, n)); }
  function clampPitch(n) { return Math.max(0.5, Math.min(1.7, n)); }
  function persona() { return PERSONAE.filter(function (p) { return p.id === S.persona; })[0] || PERSONAE[0]; }
  function personaById(id) { return PERSONAE.filter(function (p) { return p.id === id; })[0] || PERSONAE[0]; }
  function escHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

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

  function sysAvailable() {
    return nativeOn() || !!(synth() && typeof window.SpeechSynthesisUtterance !== 'undefined');
  }
  function onlineAllowed() {
    if (S.engine === 'system') return false;
    if (window.__fitForceSystemVoice) return false;   /* 自动化测试：强制走系统语音分支 */
    if (typeof window === 'undefined' || typeof window.Audio === 'undefined') return false;
    try { if (typeof navigator !== 'undefined' && navigator.onLine === false) return false; } catch (err) { /* ignore */ }
    return true;
  }
  function available() { return onlineAllowed() || sysAvailable(); }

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
      out.push({ name: nm, short: shortName(v), lang: v.lang || 'zh-CN', local: v.localService !== false, natural: /natural|neural|online|premium|enhanced/i.test(nm) });
    }
    out.sort(function (a, b) {
      if (a.natural !== b.natural) return a.natural ? -1 : 1;
      if (a.local !== b.local) return a.local ? -1 : 1;
      return 0;
    });
    _voices = out;
    return out;
  }
  function voices() { if (!_voices) refresh(); return _voices.slice(); }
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
    s = s.replace(/\s*([，。；、：！？])\s*/g, '$1');
    return s;
  }

  /* 朗读前的「逐字准确」清洗：把数字单位 / 符号改成汉字读法，保证每个字都读出来不走样 */
  function speakable(text) {
    /* 先改单位 / 符号（要在 zhOnly 删英文之前做，否则 kg / lb / cm 会被当英文删掉） */
    let s = String(text || '');
    s = s.replace(/(\d)\s*[°º]/g, '$1度')
      .replace(/(\d)\s*[%％]/g, '百分之$1')
      .replace(/(\d)\s*[–—~～-]\s*(\d)/g, '$1到$2')
      .replace(/(\d)\s*(kg|KG|Kg)\b/g, '$1公斤')
      .replace(/(\d)\s*(lb|LB|磅)\b/g, '$1磅')
      .replace(/(\d)\s*(cm|CM)\b/g, '$1厘米')
      .replace(/(\d)\s*['′]/g, '$1分钟')
      .replace(/(\d)\s*(″|")/g, '$1秒')
      .replace(/(\d)\s*[×xX*]\s*(\d)/g, '$1乘$2')
      .replace(/[×xX*]/g, '乘')
      .replace(/[°º]/g, '度').replace(/[＋+]/g, '加').replace(/[＝=]/g, '等于')
      .replace(/[\/／]/g, '、')
      .replace(/[（）()]/g, '，').replace(/[【】\[\]]/g, '，');
    s = spoken(s);
    s = s.replace(/[，、]{2,}/g, '，').replace(/^，|，$/g, '').trim();
    return s;
  }

  /* 切句：先按句末标点切，再把过长的句子按逗号切成两口「气」，并给出每口之后的停顿毫秒 */
  function segment(text) {
    const s = speakable(text);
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

  /* ============================================================
     逐字字幕：屏幕底部浮层，读到的字逐个点亮
     ============================================================ */
  const CAP = { el: null, chars: [], text: '', idx: -1, hideT: 0, show: false };
  function ensureCap() {
    if (CAP.el && CAP.el.isConnected) return CAP.el;
    let el = document.getElementById('fit-voice-cap');
    if (!el) {
      el = document.createElement('div');
      el.id = 'fit-voice-cap';
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    CAP.el = el;
    return el;
  }
  function capShow(text) {
    if (!text) return;
    const el = ensureCap();
    if (CAP.text !== text) {
      CAP.text = text;
      CAP.idx = -1;
      const p = persona();
      el.innerHTML = '<span class="vc-tag"><i></i>' + escHtml(p.name) + '</span><span class="vc-txt">' +
        Array.from(text).map(function (c) { return '<i>' + escHtml(c) + '</i>'; }).join('') + '</span>';
      CAP.chars = Array.prototype.slice.call(el.querySelectorAll('.vc-txt i'));
    }
    if (CAP.hideT) { clearTimeout(CAP.hideT); CAP.hideT = 0; }
    el.classList.add('show');
    CAP.show = true;
  }
  function capProgress(text, idx) {
    if (!CAP.el || CAP.text !== text) return;
    const total = CAP.chars.length;
    if (idx < 0) idx = 0;
    if (idx > total) idx = total;
    if (idx === CAP.idx) return;
    CAP.idx = idx;
    for (let i = 0; i < total; i++) {
      const c = CAP.chars[i];
      const want = i < idx ? 'done' : i === idx ? 'on' : '';
      if (c.className !== want) c.className = want;
    }
  }
  function capHide(delay) {
    if (!CAP.el) return;
    if (CAP.hideT) clearTimeout(CAP.hideT);
    CAP.hideT = setTimeout(function () {
      if (CAP.el) CAP.el.classList.remove('show');
      CAP.show = false; CAP.text = ''; CAP.chars = []; CAP.idx = -1; CAP.hideT = 0;
    }, delay == null ? 660 : delay);
  }
  function capKill() {
    if (CAP.hideT) { clearTimeout(CAP.hideT); CAP.hideT = 0; }
    if (CAP.el) CAP.el.classList.remove('show');
    CAP.show = false; CAP.text = ''; CAP.chars = []; CAP.idx = -1;
  }

  /* ============================================================
     在线语音（<audio> 播放 mp3；失败 / 超时 / 被拦截 → 自动回落）
     ============================================================ */
  const DOWN = {};          /* 音源冷却：provider.id -> 解封时间戳 */
  let CUR_AUDIO = null;     /* 正在播放的在线音频（stop 时暂停并解绑） */

  function pickProvider() {
    const now = Date.now();
    for (let i = 0; i < PROVIDERS.length; i++) if (!(DOWN[PROVIDERS[i].id] > now)) return PROVIDERS[i];
    return null;
  }
  function onlineUtter(text, opts, prov) {
    let audio;
    try { audio = new window.Audio(); } catch (err) { return false; }
    const p = persona();
    const url = prov.build(text, p, S.rate);
    const total = Array.from(text).length;
    let settled = false, started = false, wd = 0, charT = 0, lastIdx = -1;
    const clear = function () {
      if (wd) { clearTimeout(wd); wd = 0; }
      if (charT) { clearInterval(charT); charT = 0; }
    };
    const unbind = function () {
      audio.onplaying = audio.onended = audio.onerror = audio.onstalled = null;
      try { audio.pause(); } catch (err) { /* ignore */ }
      if (CUR_AUDIO === audio) CUR_AUDIO = null;
    };
    /* 在线失败：冷却该音源 30 秒 → 若还有别的在线音源则由队列下一轮尝试（这里直接回落系统，
       系统也不可用时再报错把句子交回队列重试；下一句会优先用仍在冷却之外的其它在线音源） */
    const fallback = function () {
      if (settled) return;
      settled = true; clear(); unbind();
      DOWN[prov.id] = Date.now() + 30000;
      S.onlineFail++;
      S.speaking = false;
      if (S.engine !== 'online' && sysUtter(text, opts)) return;
      /* 仅在线模式 / 系统也不可用：尝试另一个在线音源（如果存在且未冷却） */
      if (S.engine !== 'system') {
        const alt = pickProvider();
        if (alt && alt.id !== prov.id && onlineUtter(text, opts, alt)) return;
      }
      if (opts.onerror) { try { opts.onerror({ error: 'online' }); } catch (err) { /* ignore */ } }
      else if (opts.onend) { try { opts.onend({ error: 'online' }); } catch (err) { /* ignore */ } }
    };
    const finish = function () {
      if (settled) return;
      settled = true; clear(); unbind();
      S.speaking = false;
      S.src = 'online';
      if (S.seq === 0 || !S.hooks) duck(false);
      capProgress(text, total);
      capHide(660);
      if (opts.onend) { try { opts.onend({ online: true, provider: prov.id }); } catch (err) { /* ignore */ } }
    };
    const begin = function () {
      if (settled || started) return;
      started = true;
      if (wd) { clearTimeout(wd); wd = 0; }
      S.speaking = true; S.paused = false; S.onlineOk++; S.src = 'online';
      try { audio.playbackRate = Math.max(0.65, Math.min(1.5, (p.voRate || 1) * S.rate)); } catch (err) { /* ignore */ }
      duck(true);
      capShow(text);
      capProgress(text, 0);
      if (opts.onstart) { try { opts.onstart(); } catch (err) { /* ignore */ } }
      /* 逐字高亮：按音频真实播放进度推进（duration 未知时按 4.2 字/秒估算） */
      charT = setInterval(function () {
        if (settled) return;
        let ratio = 0;
        const d = audio.duration;
        if (isFinite(d) && d > 0.05) ratio = Math.min(1, (audio.currentTime || 0) / d);
        else ratio = Math.min(1, (audio.currentTime || 0) / Math.max(1.1, total / 4.2));
        const idx = Math.min(total, Math.floor(ratio * total));
        if (idx !== lastIdx) { lastIdx = idx; capProgress(text, idx); }
      }, 60);
    };
    try {
      if ('preservesPitch' in audio) audio.preservesPitch = false;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = false;
      audio.preload = 'auto';
      audio.onplaying = begin;
      audio.onended = finish;
      audio.onerror = fallback;
      audio.onstalled = function () { if (!started) fallback(); };
      audio.src = url;
      CUR_AUDIO = audio;
      /* 看门狗：3.2 秒内没出声（网络慢 / 被拦截 / 自动播放被禁）→ 回落 */
      wd = setTimeout(function () { if (!settled && !started) fallback(); }, opts.timeout || 3200);
      const pr = audio.play();
      if (pr && typeof pr.catch === 'function') pr.catch(function () { if (!settled && !started) fallback(); });
      return true;
    } catch (err) {
      clear(); unbind();
      return false;
    }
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
        S.speaking = true; S.paused = false; S.src = 'native'; duck(true);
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

  /* ---------- 系统语音朗读一句（浏览器 Web Speech，带逐字字幕估算） ---------- */
  function sysUtter(text, opts) {
    opts = opts || {};
    if (!text) return false;
    const total = Array.from(text).length;
    let capT = 0, capDone = false;
    const capStart = function () {
      capShow(text); capProgress(text, 0);
      const cps = 4.4 * Math.max(0.6, (opts.rate || S.rate) * S.rate);
      const dur = Math.max(0.8, total / cps);
      const t0 = Date.now();
      capT = setInterval(function () {
        const idx = Math.min(total, Math.floor(((Date.now() - t0) / 1000) / dur * total));
        capProgress(text, idx);
      }, 80);
    };
    const capEnd = function (ok) {
      if (capDone) return;
      capDone = true;
      if (capT) { clearInterval(capT); capT = 0; }
      if (ok) { capProgress(text, total); capHide(660); } else capHide(180);
    };
    const o = {
      rate: opts.rate, pitch: opts.pitch, timeout: opts.timeout, interrupt: opts.interrupt,
      onstart: function () { capStart(); if (opts.onstart) { try { opts.onstart(); } catch (err) { /* ignore */ } } },
      onend: function (ev) { capEnd(true); if (opts.onend) { try { opts.onend(ev); } catch (err) { /* ignore */ } } },
      onerror: function (ev) { capEnd(false); if (opts.onerror) { try { opts.onerror(ev); } catch (err) { /* ignore */ } } }
    };
    if (nativeOn()) { const okN = nativeUtter(text, o); if (okN) return true; }
    const sy = synth();
    if (!sy || typeof window.SpeechSynthesisUtterance === 'undefined') { capEnd(false); return false; }
    /* 只要中文：设备返回了语音列表但没有普通话音色时，宁可不读，也不用外语语音念中文稿 */
    let rawVoices = [];
    try { rawVoices = sy.getVoices() || []; } catch (err) { rawVoices = []; }
    if (rawVoices.length && !pickVoice()) return false;
    try {
      if (o.interrupt) sy.cancel();
      try { if (sy.paused) sy.resume(); } catch (err) { /* ignore */ }
      const u = new window.SpeechSynthesisUtterance(String(text));
      u.lang = 'zh-CN';
      u.rate = clampRate(o.rate || S.rate);
      u.pitch = clampPitch(o.pitch || persona().pitch);
      u.volume = clamp01(S.volume);
      const vn = pickVoice();
      if (vn) {
        const list = (synth().getVoices() || []);
        for (let i = 0; i < list.length; i++) if (list[i].name === vn) { u.voice = list[i]; break; }
      }
      /* 看门狗：cancel 之后立刻 speak、或引擎卡在 paused 时，这一句可能被内核吞掉 → 超时复位 */
      let settled = false, started = false, wd = 0;
      const clear = function () { if (wd) { clearTimeout(wd); wd = 0; } };
      wd = setTimeout(function () {
        if (settled || started) return;
        settled = true;
        S.stalled++;
        S.speaking = false;
        if (S._cur === u) S._cur = null;
        try { sy.cancel(); if (sy.paused && sy.resume) sy.resume(); } catch (err) { /* ignore */ }
        o.onerror({ error: 'stalled' });
      }, Math.max(1400, o.timeout || 2400));
      u.onstart = function () {
        if (settled) return;
        started = true; clear();
        S.speaking = true; S.paused = false; S.src = 'system'; duck(true);
        o.onstart();
      };
      /* 有的内核会给出逐字边界事件（charIndex）：优先用真实边界推进字幕 */
      u.onboundary = function (ev) {
        if (settled || !ev || typeof ev.charIndex !== 'number') return;
        const pre = String(text).slice(0, ev.charIndex);
        const idx = Array.from(pre).length;
        if (capT && idx >= 0) capProgress(text, idx);
      };
      const done = function (ev) {
        if (settled) return;
        settled = true; clear();
        S.speaking = false;
        if (S._cur === u) S._cur = null;
        if (S.seq === 0 || !S.hooks) duck(false);
        if (ev && ev.error) o.onerror(ev); else o.onend(ev);
      };
      u.onend = function (ev) { done(ev); };
      u.onerror = function (ev) { done(ev); };
      S._cur = u;   /* 防止被垃圾回收后 onend 不触发 */
      sy.speak(u);
      return true;
    } catch (err) { capEnd(false); return false; }
  }

  /* 朗读一段文字：在线优先 → 系统兜底；opts: { interrupt, onstart, onend, onerror, rate, pitch, timeout } */
  function utter(text, opts) {
    opts = opts || {};
    text = zhOnly(text);
    if (!text) return false;
    if (onlineAllowed()) {
      const prov = pickProvider();
      if (prov && onlineUtter(text, opts, prov)) return true;
    }
    return sysUtter(text, opts);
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
    S.hooks = Q.hooks;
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
      const rate = baseRate * (0.965 + ((h >>> 3) % 7) * 0.011);
      const pitch = clampPitch(p.pitch * (0.98 + ((h >>> 9) % 5) * 0.012));
      const fail = function () {
        if (id !== Q.seq) return;
        Q.cur = -1;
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
      else S.speaking = true;
    };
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

  function killAudio() {
    if (CUR_AUDIO) {
      const a = CUR_AUDIO;
      CUR_AUDIO = null;
      try { a.onplaying = a.onended = a.onerror = a.onstalled = null; a.pause(); } catch (err) { /* ignore */ }
    }
  }
  function seqCancel() {
    S.seq++;
    S.hooks = null;
    stopQueue();
    killAudio();
    capKill();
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
  function active() { return !!(S.speaking || Q.hooks || Q.i < Q.items.length || Q.timer || CUR_AUDIO); }
  /* 暂停朗读：停掉当前这一句、记住位置；继续时从被停的那一句重新读起 */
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

  /* 直接朗读一句（试听 / 切换视角 / 明确点「听讲解」时用）：按标点切成短句自然读出 */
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
  function setVolume(v) {
    S.volume = clamp01(v);
    save();
    try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    return S.volume;
  }
  function volume() { return S.volume; }
  function setEngine(id) {
    if (!ENGINES.filter(function (e) { return e.id === id; }).length) return S.engine;
    S.engine = id;
    save();
    try { window.dispatchEvent(new CustomEvent('fitfree:voice')); } catch (err) { /* ignore */ }
    return S.engine;
  }
  function engineLabel() {
    if (S.engine === 'system') return '系统语音';
    if (S.engine === 'online') return '仅在线语音';
    return '自动（在线优先）';
  }
  /* 探测在线音源是否可达：返回 Promise<{ ok, provider, ms }>（试听 / 设置页显示用） */
  function ping(timeout) {
    return new Promise(function (resolve) {
      if (!onlineAllowed()) { resolve({ ok: false, provider: '', ms: 0, reason: 'offline' }); return; }
      const prov = pickProvider();
      if (!prov) { resolve({ ok: false, provider: '', ms: 0, reason: 'cooldown' }); return; }
      let audio;
      try { audio = new window.Audio(); } catch (err) { resolve({ ok: false, provider: '', ms: 0, reason: 'no-audio' }); return; }
      const t0 = Date.now();
      let done = false;
      const fin = function (ok, reason) {
        if (done) return; done = true;
        try { audio.onplaying = audio.oncanplay = audio.onerror = null; audio.pause(); } catch (err) { /* ignore */ }
        if (!ok) DOWN[prov.id] = Date.now() + 8000;
        resolve({ ok: ok, provider: prov.name, id: prov.id, ms: Date.now() - t0, reason: reason || '' });
      };
      audio.preload = 'auto';
      audio.onplaying = function () { fin(true); };
      audio.oncanplay = function () { fin(true); };
      audio.onerror = function () { fin(false, 'error'); };
      setTimeout(function () { fin(false, 'timeout'); }, timeout || 2600);
      try {
        const u = prov.build('呼气发力', persona(), 1);
        audio.src = u;
        const pr = audio.play();
        if (pr && pr.catch) pr.catch(function () { fin(false, 'blocked'); });
      } catch (err) { fin(false, 'throw'); }
    });
  }

  const F = {
    available: available,
    native: function () { return nativeOn(); },
    zhOnly: zhOnly,
    spoken: spoken,
    speakable: speakable,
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
    engines: function () { return ENGINES.map(function (e) { return { id: e.id, name: e.name, hint: e.hint }; }); },
    engine: function () { return S.engine; },
    setEngine: setEngine,
    engineLabel: engineLabel,
    providers: function () { return PROVIDERS.map(function (p) { return { id: p.id, name: p.name, short: p.short, down: !!(DOWN[p.id] > Date.now()) }; }); },
    ping: ping,
    onlineAllowed: onlineAllowed,
    say: say,
    speakSections: speakSections,
    stop: stop,
    pause: pause,
    resume: resume,
    onCaption: onCaption,
    holdCaptions: holdCaptions,
    speaking: function () { return S.speaking; },
    active: active,
    caption: function () { return { show: CAP.show, text: CAP.text, idx: CAP.idx }; },
    state: function () {
      return { read: S.read, persona: S.persona, rate: S.rate, volume: S.volume, engine: S.engine, speaking: S.speaking,
        supported: available(), native: nativeOn(), online: onlineAllowed(), onlineOk: S.onlineOk, onlineFail: S.onlineFail,
        src: S.src, stalled: S.stalled, voices: voices().length };
    }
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
