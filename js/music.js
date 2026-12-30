/* ============================================================
   自在练 FitFree · 训练动感音乐（纯 WebAudio 实时合成，零音频文件）
   ------------------------------------------------------------
   · 8 套风格随课程主题切换：pulse 律动 / drive 电子 / burn 燃脂 / power 力量 / cool 清冷 / chill 舒缓
     + v4.1 新增 funk 放克 / electro 电音（更有律动感的动感音乐，体感游戏与课程都能用）
   · 新增的 burn / power 专为健身编排：切分贝斯、拍手军鼓、通鼓过门、滚奏推高，动感点卡在发力与动作切换上
   · BPM 由应用按当前动作的节奏传入（matchBpm：让鼓点对齐每次动作）
   · 休息环节自动换到半速层：鼓点变稀、贝斯拉长、加入铺底和弦
   · 暂停淡出 / 恢复淡入 / 退出淡出后停止；离线、APK、exe 内都能用
   · 可被手机 / 电脑控制：配合应用层 Media Session 与键盘媒体键（播放·暂停、上一首·下一首切风格、快进·快退切环节）
   ============================================================ */
(function () {
  'use strict';
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  /* 风格配置：根音（MIDI）、4 小节和弦进行偏移、16 步节奏型（每小节 16 个 16 分音符） */
  const STYLES = {
    pulse: { base: 116, root: 45, prog: [0, -4, 3, -2], kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], ohat: [14], bass: [0, 3, 6, 8, 11, 14], arp: [0, 2, 4, 6, 8, 10, 12, 14], lead: [2, 10], wave: 'sawtooth' },
    drive: { base: 128, root: 43, prog: [0, 3, 5, -2], kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ohat: [2, 6, 10, 14], bass: [0, 2, 4, 6, 8, 10, 12, 14], arp: [0, 3, 6, 8, 11, 14], lead: [1, 5, 9, 13], wave: 'square' },
    burn:  { base: 148, root: 40, prog: [0, 2, 3, 5], kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ohat: [2, 6, 10, 14], bass: [0, 2, 4, 5, 8, 10, 12, 14], arp: [0, 3, 6, 8, 11, 14], lead: [0, 4, 8, 12], wave: 'square', clap: [4, 12], roll: true, stab: [2, 6, 10, 14], sub: true },
    power: { base: 120, root: 41, prog: [0, 0, -2, -4], kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], ohat: [], bass: [0, 3, 6, 8, 11, 14], arp: [0, 4, 8, 12], lead: [6, 14], wave: 'sawtooth', clap: [4, 12], tom: [7, 15], fill: true, sub: true },
    cool:  { base: 102, root: 48, prog: [0, -3, -5, -7], kick: [0, 8, 10], snare: [4, 12], hat: [2, 6, 10, 14], ohat: [], bass: [0, 3, 8, 11, 14], arp: [0, 2, 4, 7, 8, 10, 12, 15], lead: [], wave: 'triangle' },
    chill: { base: 86, root: 50, prog: [0, -2, -4, -5], kick: [0, 10], snare: [], hat: [4, 12], ohat: [], bass: [0, 8], arp: [0, 4, 8, 12], lead: [], wave: 'sine', pad: true },
    funk:  { base: 112, root: 45, prog: [0, 3, -2, 5], kick: [0, 3, 8, 10], snare: [4, 12], hat: [0, 2, 3, 6, 8, 10, 11, 14], ohat: [6, 14], bass: [0, 2, 3, 5, 6, 8, 10, 11, 13, 14], arp: [1, 4, 7, 9, 12, 15], lead: [4, 12], wave: 'sawtooth', clap: [12], stab: [3, 7, 11], sub: true },
    electro: { base: 132, root: 40, prog: [0, 0, 3, 5], kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], ohat: [2, 6, 10, 14], bass: [0, 2, 4, 6, 7, 8, 10, 12, 14], arp: [0, 2, 5, 7, 10, 12, 15], lead: [0, 3, 6, 9, 12, 15], wave: 'square', clap: [4, 12], roll: true, stab: [0, 4, 8, 12], fill: true, sub: true }
  };
  const STYLE_NAMES = { pulse: '律动', drive: '电子', burn: '燃脂', power: '力量', cool: '清冷', chill: '舒缓', funk: '放克', electro: '电音' };
  const STYLE_DESC = {
    pulse: '四拍律动：底鼓 + 沙锤，最适合大多数力量与塑形课',
    drive: '电子舞曲：更密的踩镲与更快的拍子，配 HIIT / 燃脂',
    burn: '燃脂 HIIT：高速四拍 + 切分贝斯 + 拍手军鼓 + 小节滚奏，动感点卡在冲刺与间歇',
    power: '力量抗阻：厚重底鼓 + 拍手军鼓 + 通鼓过门 + 重音和弦，配哑铃与增肌塑形',
    cool: '清冷电子：鼓点稀疏、音色干净，配入门与核心',
    chill: '舒缓氛围：只有轻鼓点与铺底和弦，配拉伸与办公室轻练',
    funk: '放克律动：切分底鼓 + 拍手军鼓 + 跳跃贝斯，动感不吵，配体感游戏与塑形',
    electro: '电音派对：132 BPM 四拍 + 离拍踩镲 + 合成主音 + 小节滚奏，体感游戏最带劲'
  };
  const CHORD = [0, 3, 7, 10];   /* 小七和弦：根音 / 小三度 / 五度 / 小七度 */
  const MOOD_STYLE = { lime: 'pulse', teal: 'chill', amber: 'power', flame: 'burn', pink: 'power', cyan: 'cool', indigo: 'chill', violet: 'chill' };

  const S = {
    on: false, style: 'pulse', phase: 'work', bpm: 112, vol: 0.72,
    paused: false, step: 0, steps: 0, nextT: 0, timer: null, duck: false
  };
  let ctx = null, master = null, noise = null, filter = null;
  const FADE_MS = 260;

  function ensureCtx() {
    if (ctx) return ctx;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try {
      ctx = new C();
      master = ctx.createGain();
      master.gain.value = 0.0001;
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 9200;
      master.connect(filter);
      filter.connect(ctx.destination);
      /* 1 秒白噪声，军鼓 / 踩镲共用 */
      const len = Math.floor(ctx.sampleRate * 1);
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    } catch (err) { ctx = null; master = null; noise = null; }
    return ctx;
  }

  /* ---------------- 音色 ---------------- */
  function tone(type, freq, t, dur, peak, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.06);
  }
  function kick(t, p) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.95 * p, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.32);
  }
  function noiseHit(t, peak, hp, dur, q) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = hp ? 'highpass' : 'bandpass';
    f.frequency.value = hp || 1700;
    if (q) f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peak), t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }
  function bass(t, midi, dur, p) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    tone('triangle', f, t, dur, 0.5 * p);
    tone('sawtooth', f, t, dur * 0.6, 0.1 * p);
  }
  function tom(t, f, p) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.52, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.6 * p, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + 0.3);
  }
  function clap(t, p) {
    /* 拍手：三次极短噪声叠在一起，比军鼓更“脆”，力量 / HIIT 的重拍 */
    noiseHit(t, 0.34 * p, 1250, 0.05, 0.9);
    noiseHit(t + 0.012, 0.26 * p, 1500, 0.07, 0.9);
    noiseHit(t + 0.024, 0.3 * p, 1100, 0.11, 0.8);
  }
  function pluck(t, midi, dur, p, wave) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    tone(wave || 'sawtooth', f, t, dur, 0.085 * p);
  }
  function pad(t, notes, dur, p) {
    notes.forEach(function (m) {
      const f = 440 * Math.pow(2, (m - 69) / 12);
      [0, 1].forEach(function (k) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = f * (k ? 1.006 : 1);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.05 * p, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(master);
        o.start(t); o.stop(t + dur + 0.1);
      });
    });
  }

  /* ---------------- 单步编曲 ---------------- */
  function playStep(step, t) {
    const st = STYLES[S.style] || STYLES.pulse;
    const rest = S.phase === 'rest';
    const s = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const root = st.root + (st.prog[bar] || 0);
    const chord = CHORD.map(function (c) { return root + 12 + c; });
    const spb = 60 / S.bpm / 4;   /* 一个 16 分音符的时长 */
    const has = function (arr) { return arr && arr.indexOf(s) > -1; };

    if (rest) {
      /* 休息层：半速鼓点 + 拉长贝斯 + 铺底和弦 */
      if (s === 0 || s === 8) kick(t, 0.55);
      if (s === 4 || s === 12) noiseHit(t, 0.09, 5200, 0.05);
      if (s === 0) bass(t, root - 12, spb * 12, 0.8);
      if (s === 0 || s === 4 || s === 8 || s === 12) {
        const n = chord[(s / 4) % chord.length];
        pluck(t, n + 12, spb * 2.4, 0.6, st.wave);
      }
      if (s === 0) pad(t, chord, spb * 16, 0.9);
      S.steps++;
      return;
    }

    if (has(st.kick)) kick(t, 1);
    if (has(st.snare)) { noiseHit(t, 0.4, 0, 0.15, 0.9); tone('triangle', 190, t, 0.09, 0.16); }
    if (has(st.clap)) clap(t, 1);
    if (has(st.hat)) noiseHit(t, 0.11, 7600, 0.035);
    if (has(st.ohat)) noiseHit(t, 0.09, 6800, 0.11);
    if (has(st.tom)) tom(t, s === (st.tom[0] || 0) ? 165 : 118, 0.9);
    /* 过门：每 4 小节最后一小节的末尾加通鼓下滑 / 军鼓滚奏，把动感推向下一段 */
    if (st.fill && bar === 3 && (s === 12 || s === 14 || s === 15)) tom(t, s === 12 ? 150 : (s === 14 ? 128 : 104), 0.8);
    if (st.roll && bar === 3 && s >= 12) {
      const k = s - 12;
      noiseHit(t, 0.14 + k * 0.07, 0, 0.055, 1.1);
    }

    if (has(st.bass)) {
      const i = st.bass.indexOf(s);
      const jump = (i % 2 === 1 && S.style !== 'cool') ? 12 : 0;
      bass(t, root - 12 + jump, spb * 1.7, 1);
      if (st.sub && s === 0) tone('sine', 440 * Math.pow(2, ((root - 24) - 69) / 12), t, spb * 6, 0.42);
    }
    if (has(st.stab)) {
      pluck(t, chord[1] + 12, spb * 0.85, 1.5, st.wave);
      pluck(t, chord[3] + 12, spb * 0.85, 1.1, st.wave);
    }
    if (has(st.arp)) {
      const i = st.arp.indexOf(s);
      const n = chord[i % chord.length] + (i >= chord.length ? 12 : 0);
      pluck(t, n + 12, spb * 1.6, 1, st.wave);
    }
    if (has(st.lead)) {
      const n = chord[(s + bar) % chord.length] + 24;
      pluck(t, n, spb * 3.2, 0.7, 'triangle');
    }
    if (st.pad && s === 0) pad(t, chord, spb * 12, 0.6);
    S.steps++;
  }

  /* ---------------- 调度器 ---------------- */
  function tick() {
    if (!ctx || !S.on || S.paused) return;
    const horizon = ctx.currentTime + 0.16;
    let guard = 0;
    while (S.nextT < horizon && guard++ < 16) {
      playStep(S.step, Math.max(S.nextT, ctx.currentTime + 0.01));
      S.step++;
      S.nextT += 60 / S.bpm / 4;
    }
  }
  function stopTimer() { if (S.timer) { clearInterval(S.timer); S.timer = null; } }
  function startTimer() {
    stopTimer();
    S.nextT = (ctx ? ctx.currentTime : 0) + 0.08;
    S.timer = setInterval(tick, 30);
  }

  function targetGain() {
    if (!S.on || S.paused) return 0.0001;
    /* 语音讲解朗读时（duck）自动压低到约 42%，让人声听得清 */
    return (S.phase === 'rest' ? 0.78 : 1) * S.vol * 0.5 * (S.duck ? 0.42 : 1);
  }
  function rampGain(sec) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(targetGain(), t, Math.max(0.03, (sec || 0.25) / 3));
    } catch (err) { master.gain.value = targetGain(); }
  }
  function resumeCtx() {
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended' && ctx.resume) {
        const pr = ctx.resume();
        if (pr && typeof pr.catch === 'function') pr.catch(function () {});
      }
    } catch (err) { /* ignore */ }
  }

  /* ---------------- 对外接口 ---------------- */
  function start(opts) {
    if (!ensureCtx()) return false;
    resumeCtx();
    opts = opts || {};
    if (opts.style && STYLES[opts.style]) S.style = opts.style;
    if (opts.bpm) S.bpm = clamp(Math.round(opts.bpm), 60, 180);
    if (opts.phase) S.phase = opts.phase === 'rest' ? 'rest' : 'work';
    if (typeof opts.vol === 'number') S.vol = clamp(opts.vol, 0, 1);
    S.on = true;
    S.paused = false;
    S.step = 0;
    rampGain(0.35);
    startTimer();
    return true;
  }
  function update(opts) {
    opts = opts || {};
    if (opts.style && STYLES[opts.style]) S.style = opts.style;
    if (opts.bpm) S.bpm = clamp(Math.round(opts.bpm), 60, 180);
    if (opts.phase) S.phase = opts.phase === 'rest' ? 'rest' : 'work';
    if (typeof opts.vol === 'number') S.vol = clamp(opts.vol, 0, 1);
    rampGain(0.3);
  }
  function pause() {
    if (!S.on || S.paused) return;
    S.paused = true;
    rampGain(0.12);
    stopTimer();
  }
  function resume() {
    if (!S.on || !ctx) return;
    resumeCtx();
    if (S.paused) {
      S.paused = false;
      S.nextT = ctx.currentTime + 0.06;
      startTimer();
    }
    rampGain(0.2);
  }
  function stop() {
    S.on = false;
    S.paused = false;
    stopTimer();
    rampGain(0.1);
    const m = master;
    setTimeout(function () {
      if (S.on || !ctx || master !== m) return;
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
      } catch (err) { /* ignore */ }
    }, FADE_MS);
  }
  function setVolume(v) {
    S.vol = clamp(Number(v) || 0, 0, 1);
    rampGain(0.15);
  }
  /* 人声闪避：语音讲解时压低背景音乐，读完恢复 */
  function setDuck(on) {
    const next = !!on;
    if (S.duck === next) return;
    S.duck = next;
    rampGain(0.15);
  }
  function styleName(k) { return STYLE_NAMES[k] || k; }
  function styles() {
    return Object.keys(STYLE_NAMES).map(function (k) { return { key: k, name: STYLE_NAMES[k], desc: STYLE_DESC[k] || '' }; });
  }
  function isOn() { return S.on && !S.paused; }
  function baseBpm(style) { return (STYLES[style] || STYLES.pulse).base; }
  function styleForMood(mood) { return MOOD_STYLE[mood] || 'pulse'; }

  /* 让 BPM 与动作节奏对齐：每次动作占整数拍，优先贴近风格基准速度 */
  function matchBpm(base, tempo, hold, type) {
    base = base || 112;
    const tp = String(type || '');
    if (hold || tp.indexOf('拉伸') > -1 || tp.indexOf('体态') > -1) {
      return clamp(Math.round(base * 0.84 / 2) * 2, 76, 104);
    }
    const txt = String(tempo || '');
    let cycle = 0;
    const once = /约\s*(\d+(?:\.\d+)?)\s*秒\s*一次/.exec(txt);
    if (once) cycle = parseFloat(once[1]);
    if (!cycle) {
      const nums = txt.match(/(\d+(?:\.\d+)?)\s*秒/g) || [];
      if (nums.length >= 2) cycle = parseFloat(nums[0]) + parseFloat(nums[1]);
      else if (nums.length === 1) cycle = parseFloat(nums[0]);
    }
    if (!cycle || !(cycle > 0)) return clamp(Math.round(base), 70, 150);
    const base2 = 120 / cycle;                       /* 每次动作 2 拍时的 BPM */
    let k = Math.max(1, Math.round(base / base2));
    let bpm = k * base2;
    if (bpm > 150) bpm = base2 > 150 ? 150 : Math.floor(150 / base2) * base2;
    if (bpm < 76) {
      const k2 = Math.max(1, Math.ceil(76 / base2));
      bpm = k2 * base2;
      if (bpm > 150) bpm = base2 > 150 ? 150 : Math.floor(150 / base2) * base2;
    }
    return clamp(Math.round(bpm), 70, 150);
  }

  window.FitMusic = {
    start: start, update: update, pause: pause, resume: resume, stop: stop,
    setVolume: setVolume, setDuck: setDuck, isOn: isOn, baseBpm: baseBpm, styleForMood: styleForMood,
    styleName: styleName, styles: styles, hasStyle: function (k) { return !!STYLES[k]; },
    matchBpm: matchBpm, ctx: ensureCtx,
    state: function () {
      return { on: S.on, paused: S.paused, style: S.style, phase: S.phase, bpm: S.bpm, vol: S.vol, steps: S.steps, duck: S.duck, ctx: ctx ? ctx.state : 'none' };
    }
  };
})();
