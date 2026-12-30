/* ============================================================
   自在练 FitFree ·「牛马一分钟 · 工位跟练」办公室轻健身节奏游戏
   玩法：看左右两条轨道落下的「勾」块，到判定线时点对应一侧
        （手机点轨道 / 底部大按钮；电脑按 A / L 或 ← / →）。
   100 拍 ≈ 1 分半：01 双脚同步（24 拍）→ 02 左右交替（36 拍）→ 03 变奏挑战（40 拍）。
   依赖 js/office.js（谱面 / 判定 / 最佳成绩）；不需要摄像头，离线可用。
   ============================================================ */
(function () {
  'use strict';

  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5l4.5 3.6V5.9L7.5 9.5H4z"/><path d="M15.6 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5l4.5 3.6V5.9L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.6 4.6L19 7"/></svg>'
  };

  const FALL_MS = 1800;   /* 块从轨道顶部落到判定线用时（2 拍） */
  const HIT_MS = 360;     /* 漏拍后块继续掉出轨道的时间 */
  const SPEEDS = [1, 0.8];

  let G = null;
  let AC = null;

  function el(id) { return document.getElementById(id); }
  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  /* ---------- 音频（复用训练音乐的 AudioContext，没有就自建） ---------- */
  function ac() {
    try {
      if (window.FitMusic && typeof window.FitMusic.ctx === 'function') {
        const c = window.FitMusic.ctx();
        if (c) return c;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) { AC = AC || new Ctor(); return AC; }
    } catch (e) { /* 无音频环境 */ }
    return null;
  }
  function tone(freq, dur, type, vol, delay) {
    if (!G || !G.sound) return;
    try {
      const c = ac();
      if (!c) return;
      if (c.state === 'suspended' && typeof c.resume === 'function') c.resume();
      const t = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.06, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 无音频环境忽略 */ }
  }
  function soundHit(perf) {
    tone(perf ? 990 : 740, 0.07, 'sine', 0.07);
    if (perf) tone(1480, 0.06, 'sine', 0.04, 0.03);
  }
  function soundMiss() { tone(190, 0.09, 'sawtooth', 0.04); }

  /* ---------- 界面模板 ---------- */
  function laneHTML(side, name) {
    return '<div class="og-lane ' + side + '" data-side="' + side + '">' +
      '<div class="og-lane-head"><b>' + side.toUpperCase() + '</b><i>·</i><span>' + name + '</span></div>' +
      '<div class="og-track" data-side="' + side + '"><div class="og-notes"></div><span class="og-hitbar" aria-hidden="true"></span></div>' +
      '</div>';
  }
  function shellHTML(C) {
    const steps = C.segments.map(function (sg, i) {
      let dots = '';
      for (let k = sg.from; k < sg.to; k++) dots += '<i data-b="' + k + '"></i>';
      return '<div class="og-step" data-seg="' + i + '">' +
        '<div class="og-step-head"><em>' + sg.no + '</em><b>' + sg.name + '</b><span class="og-tick" aria-hidden="true">' + ICON.check + '</span></div>' +
        '<div class="og-dots">' + dots + '</div></div>';
    }).join('');
    return '<div class="og" data-state="play" data-seg="0" role="application" aria-label="牛马一分钟 工位跟练游戏">' +
      '<div class="og-glow" aria-hidden="true"></div>' +
      '<div class="og-wrap">' +
        '<header class="og-top">' +
          '<button type="button" class="og-ic" data-og="close" aria-label="退出游戏">' + ICON.close + '</button>' +
          '<div class="og-title"><b>牛马一分钟</b><i>·</i><span>工位跟练</span></div>' +
          '<span class="og-clock" id="og-clock">--:--</span>' +
        '</header>' +
        '<div class="og-steps" id="og-steps">' + steps + '</div>' +
        '<div class="og-hud">' +
          '<div class="og-score"><b id="og-score">0</b><span>/ ' + C.total + '</span></div>' +
          '<div class="og-combo"><em>连击</em><b id="og-combo">0</b></div>' +
        '</div>' +
        '<div class="og-cmd" id="og-cmd" data-act="ready">准备</div>' +
        '<div class="og-lanes">' +
          laneHTML('l', '左脚') + laneHTML('r', '右脚') +
          '<div class="og-judge" id="og-judge" aria-live="polite"></div>' +
        '</div>' +
        '<p class="og-cue" id="og-cue">' + C.segments[0].cue + '</p>' +
        '<div class="og-pads">' +
          '<button type="button" class="og-pad l" data-og="hit" data-side="l" aria-label="左脚勾（键盘 A 或左方向键）"><b>左脚</b><span>A · ←</span></button>' +
          '<button type="button" class="og-pad r" data-og="hit" data-side="r" aria-label="右脚勾（键盘 L 或右方向键）"><b>右脚</b><span>L · →</span></button>' +
        '</div>' +
        '<div class="og-stage">' +
          '<img class="og-art" src="media/office/og-worker.webp" alt="坐在工位勾脚的上班族插画" draggable="false">' +
          '<div class="og-muscle"><img src="media/office/og-calf.webp" alt="" draggable="false"><span><b>小腿前侧</b><em>侧面 · 胫骨前肌</em></span></div>' +
          '<div class="og-foot"><span class="og-rank">当前段位 <b id="og-rank">' + C.segments[0].rank + '</b></span><span class="og-goal">工位勾脚 ' + C.total + ' 次</span></div>' +
        '</div>' +
        '<footer class="og-ctrl">' +
          '<button type="button" class="og-ic" data-og="close" aria-label="退出">' + ICON.close + '</button>' +
          '<button type="button" class="og-ic" data-og="restart" aria-label="重新开始">' + ICON.rotate + '</button>' +
          '<button type="button" class="og-ic og-pause" data-og="pause" aria-label="暂停">' + ICON.pause + '</button>' +
          '<button type="button" class="og-ic og-speed" data-og="speed" aria-label="切换速度（1× / 慢练 0.8×）" aria-pressed="false">1×</button>' +
          '<button type="button" class="og-ic og-snd" data-og="sound" aria-label="音效开关" aria-pressed="true">' + ICON.sound + '</button>' +
        '</footer>' +
      '</div>' +
      '<div class="og-mask" id="og-mask" hidden><div class="og-mask-card"><b>已暂停</b><span>休息一下，回来接着跟</span>' +
        '<button type="button" class="og-btn primary" data-og="resume">' + ICON.play + '继续跟练</button></div></div>' +
      '<div class="og-res" id="og-res" hidden></div>' +
      '</div>';
  }

  /* ---------- 打开 / 关闭 ---------- */
  function open(opts) {
    opts = opts || {};
    close();
    const O = window.FitOffice;
    if (!O) return null;
    const C = O.chart();
    const root = document.createElement('div');
    root.id = 'office-game-root';
    root.innerHTML = shellHTML(C);
    document.body.appendChild(root);
    document.body.classList.add('og-open');
    document.documentElement.classList.add('og-open');

    const sound = O.soundOn();
    G = {
      root: root, opts: opts, C: C, rate: 1, sound: sound, paused: false, over: false,
      t0: performance.now(), song: 0, raf: 0,
      notes: [], dots: [], judged: C.beats.map(function () { return { l: null, r: null, settled: false }; }),
      score: 0, combo: 0, maxCombo: 0, perfect: 0, good: 0, miss: 0,
      tickBeat: -1, cdStep: 4, seg: -1, cmd: '', curIdx: -1, lastRemain: -1,
      judgeTimer: 0, trackH: 0, lineY: 0, result: null
    };
    const og = root.querySelector('.og');
    G.og = og;
    og.setAttribute('data-state', 'play');
    root.querySelector('.og-snd').innerHTML = sound ? ICON.sound : ICON.mute;
    root.querySelector('.og-snd').setAttribute('aria-pressed', sound ? 'true' : 'false');

    /* 预建音符块 + 收集进度点 */
    C.beats.forEach(function (b, i) {
      ['l', 'r'].forEach(function (side) {
        if (!(side === 'l' ? b.l : b.r)) return;
        const n = document.createElement('i');
        n.className = 'og-note ' + side;
        n.textContent = '勾';
        n.style.display = 'none';
        root.querySelector('.og-track[data-side="' + side + '"] .og-notes').appendChild(n);
        G.notes.push({ el: n, i: i, side: side, shown: false });
      });
    });
    root.querySelectorAll('.og-dots i').forEach(function (d) { G.dots[Number(d.getAttribute('data-b'))] = d; });

    measure();
    bind();
    updateHud(0);
    G.raf = requestAnimationFrame(frame);
    return api();
  }

  function measure() {
    if (!G) return;
    const track = G.root.querySelector('.og-track');
    if (!track) return;
    const h = track.clientHeight || 170;
    G.trackH = h;
    G.lineY = h - 22;   /* 判定线中心（CSS: .og-hitbar bottom 15px, 高 6px → 中心距顶 h-18，块中心略压线） */
  }

  function bind() {
    const root = G.root;
    G.onClick = function (e) {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || !G) return;
      const pad = t.closest('[data-og="hit"]');
      if (pad) { if (e.detail === 0) hit(pad.dataset.side); return; }   /* 键盘回车 / 空格触发按钮 click */
      const btn = t.closest('[data-og]');
      if (!btn) return;
      const act = btn.getAttribute('data-og');
      if (act === 'close') onClose();
      else if (act === 'pause') togglePause();
      else if (act === 'resume') resume();
      else if (act === 'restart' || act === 'retry') restart();
      else if (act === 'speed') toggleSpeed();
      else if (act === 'sound') toggleSound();
    };
    G.onDown = function (e) {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || !G) return;
      const pad = t.closest('[data-og="hit"]');
      if (pad) { e.preventDefault(); hit(pad.dataset.side); return; }   /* 点按即判，不等 click */
      const tr = t.closest('.og-track');
      if (tr) { e.preventDefault(); hit(tr.dataset.side); }
    };
    G.onKey = function (e) {
      if (!G) return;
      const k = e.key || '';
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
      if (k === ' ' || k === 'Spacebar' || e.code === 'Space') {
        e.preventDefault(); e.stopPropagation();
        if (!G.over) togglePause();
        return;
      }
      let side = '';
      if (k === 'a' || k === 'A' || k === 'ArrowLeft' || k === 'f' || k === 'F') side = 'l';
      else if (k === 'l' || k === 'L' || k === 'ArrowRight' || k === 'j' || k === 'J' || k === 'd' || k === 'D') side = 'r';
      if (!side) return;
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      hit(side);
    };
    G.onVis = function () {
      if (G && document.visibilityState === 'hidden' && !G.paused && !G.over) pause();
    };
    G.onResize = function () { measure(); };
    root.addEventListener('click', G.onClick);
    root.addEventListener('pointerdown', G.onDown);
    document.addEventListener('keydown', G.onKey, true);
    document.addEventListener('visibilitychange', G.onVis);
    window.addEventListener('resize', G.onResize);
  }

  function close() {
    if (G) {
      cancelAnimationFrame(G.raf);
      clearTimeout(G.judgeTimer);
      const root = G.root;
      if (root) {
        root.removeEventListener('click', G.onClick);
        root.removeEventListener('pointerdown', G.onDown);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
      document.removeEventListener('keydown', G.onKey, true);
      document.removeEventListener('visibilitychange', G.onVis);
      window.removeEventListener('resize', G.onResize);
    }
    const old = document.getElementById('office-game-root');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    document.body.classList.remove('og-open');
    document.documentElement.classList.remove('og-open');
    G = null;
  }
  function onClose() {
    const fn = G && G.opts && typeof G.opts.onClose === 'function' ? G.opts.onClose : null;
    close();
    if (fn) { try { fn(); } catch (e) { /* ignore */ } }
  }
  function restart() {
    if (!G) return;
    const opts = G.opts;
    open(opts);
  }

  /* ---------- 主循环 ---------- */
  function frame() {
    if (!G || G.over) return;
    const song = (performance.now() - G.t0) * G.rate;
    G.song = song;
    tickAudio(song);
    expire(song);
    updateNotes(song);
    updateHud(song);
    if (song >= G.C.endAt) { finish(); return; }
    G.raf = requestAnimationFrame(frame);
  }

  function tickAudio(song) {
    const C = G.C;
    if (song < C.leadMs) {
      /* 前奏倒数 3 声（1.8s / 1.2s / 0.6s） */
      const step = Math.floor((C.leadMs - song) / 600);
      if (step <= 3 && step >= 1 && step !== G.cdStep) { G.cdStep = step; tone(880, 0.06, 'triangle', 0.05); }
      return;
    }
    const idx = Math.floor((song - C.leadMs) / C.beatMs + 0.0001);
    if (idx < 0 || idx >= C.total || idx === G.tickBeat) return;
    G.tickBeat = idx;
    if (idx % 4 === 0) tone(1320, 0.035, 'triangle', 0.045);
    else tone(1040, 0.03, 'triangle', 0.03);
  }

  /** 超过判定窗口还没按的拍：未判定的侧记漏拍（一次漏很多拍时不逐拍弹提示/播音，避免刷屏） */
  function expire(song) {
    const beats = G.C.beats;
    const due = [];
    for (let i = 0; i < beats.length; i++) {
      const st = G.judged[i];
      if (st.settled) continue;
      const b = beats[i];
      if (song <= b.t + G.C.windowMs) continue;
      if (b.l && !st.l) st.l = 'miss';
      if (b.r && !st.r) st.r = 'miss';
      due.push(i);
    }
    const silent = due.length > 3;
    for (let k = 0; k < due.length; k++) settle(due[k], silent);
  }

  function settle(i, silent) {
    const st = G.judged[i];
    if (st.settled) return;
    st.settled = true;
    const b = G.C.beats[i];
    const allHit = (!b.l || st.l !== 'miss') && (!b.r || st.r !== 'miss');
    if (allHit) {
      const perf = (!b.l || st.l === 'perfect') && (!b.r || st.r === 'perfect');
      G.score++;
      G.combo++;
      if (G.combo > G.maxCombo) G.maxCombo = G.combo;
      if (perf) G.perfect++; else G.good++;
      setDot(i, 'hit');
      if (!silent) { showJudge(perf ? 'perfect' : 'good'); soundHit(perf); }
    } else {
      G.miss++;
      G.combo = 0;
      setDot(i, 'miss');
      if (!silent) { showJudge('miss'); soundMiss(); }
    }
    syncScore();
  }

  function setDot(i, kind) {
    const d = G.dots[i];
    if (!d) return;
    d.classList.add(kind);
  }
  function syncScore() {
    if (!G) return;
    const s = el('og-score'), c = el('og-combo');
    if (s) s.textContent = String(G.score);
    if (c) c.textContent = String(G.combo);
  }
  function showJudge(kind) {
    if (!G) return;
    const j = el('og-judge');
    if (!j) return;
    j.textContent = kind === 'perfect' ? '完美' : kind === 'good' ? '不错' : '漏拍';
    j.className = 'og-judge ' + kind;
    void j.offsetWidth;   /* 重触发弹出动画 */
    j.classList.add('show');
    clearTimeout(G.judgeTimer);
    G.judgeTimer = setTimeout(function () {
      if (G && j) j.classList.remove('show');
    }, 420);
  }

  /** 每帧更新音符块位置：到的时刻正好落在判定线上 */
  function updateNotes(song) {
    const notes = G.notes;
    for (let k = 0; k < notes.length; k++) {
      const n = notes[k];
      const b = G.C.beats[n.i];
      const st = G.judged[n.i][n.side];
      const e = n.el;
      if (st === 'perfect' || st === 'good') { if (n.shown) { e.style.display = 'none'; n.shown = false; } continue; }
      const dt = b.t - song;
      if (dt > FALL_MS || dt < -HIT_MS) { if (n.shown) { e.style.display = 'none'; n.shown = false; } continue; }
      if (!n.shown) { e.style.display = ''; n.shown = true; }
      const y = G.lineY - (dt / FALL_MS) * (G.lineY + 24);
      e.style.transform = 'translate3d(0,' + y.toFixed(1) + 'px,0)';
      const near = dt <= 130 && dt >= -90;
      if (near !== n.near) { n.near = near; e.classList.toggle('near', near); }
    }
  }

  function updateHud(song) {
    const C = G.C;
    /* 剩余时间 */
    const remain = Math.max(0, Math.ceil((C.endAt - song) / 1000));
    if (remain !== G.lastRemain) {
      G.lastRemain = remain;
      const ck = el('og-clock');
      if (ck) ck.textContent = fmtSec(remain);
    }
    /* 当前段 */
    let seg = 0;
    if (song >= C.beats[C.segments[1].from].t) seg = 1;
    if (song >= C.beats[C.segments[2].from].t) seg = 2;
    if (seg !== G.seg) {
      const first = G.seg < 0;
      G.seg = seg;
      G.og.setAttribute('data-seg', String(seg));
      G.root.querySelectorAll('.og-step').forEach(function (s, i) {
        s.classList.toggle('done', i < seg);
        s.classList.toggle('cur', i === seg);
      });
      const rk = el('og-rank');
      if (rk) rk.textContent = C.segments[seg].rank;
      const cq = el('og-cue');
      if (cq) cq.textContent = C.segments[seg].cue;
      if (!first) { /* 换段提示音 */ tone(1175, 0.08, 'triangle', 0.05); }
    }
    /* 当前拍（进度点） */
    const idx = song < C.leadMs ? -1 : Math.min(C.total - 1, Math.floor((song - C.leadMs) / C.beatMs + 0.0001));
    if (idx !== G.curIdx) {
      if (G.curIdx >= 0 && G.dots[G.curIdx]) G.dots[G.curIdx].classList.remove('cur');
      G.curIdx = idx;
      if (idx >= 0 && G.dots[idx] && !G.dots[idx].classList.contains('hit') && !G.dots[idx].classList.contains('miss')) G.dots[idx].classList.add('cur');
    }
    /* 大字指令：勾 / 放下 / 准备 */
    let cmd = 'rest';
    if (song < C.leadMs - 320) cmd = 'ready';
    else {
      const near = Math.round((song - C.leadMs) / C.beatMs);
      if (near >= 0 && near < C.total) {
        const dt = song - C.beats[near].t;
        if (dt >= -320 && dt <= 280) cmd = 'hit';
      }
    }
    if (cmd !== G.cmd) {
      G.cmd = cmd;
      const cm = el('og-cmd');
      if (cm) {
        cm.setAttribute('data-act', cmd);
        cm.textContent = cmd === 'hit' ? '勾' : cmd === 'ready' ? '准备' : '放下';
      }
    }
  }

  /* ---------- 判定 ---------- */
  function hit(side) {
    if (!G || G.over || G.paused) return { ok: false, why: 'idle' };
    if (side !== 'l' && side !== 'r') return { ok: false, why: 'side' };
    const song = (performance.now() - G.t0) * G.rate;
    const beats = G.C.beats;
    let bi = -1, bestDt = 1e9;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (side === 'l' ? !b.l : !b.r) continue;
      if (G.judged[i][side]) continue;
      const dt = song - b.t;
      if (dt < -G.C.windowMs - 500) break;   /* 后面只会更早 */
      if (Math.abs(dt) <= G.C.windowMs && Math.abs(dt) < Math.abs(bestDt)) { bi = i; bestDt = dt; }
    }
    if (bi < 0) return { ok: false, why: 'none' };
    const grade = window.FitOffice.judge(bestDt);
    if (!grade) return { ok: false, why: 'none' };
    G.judged[bi][side] = grade;
    const b = beats[bi];
    if ((!b.l || G.judged[bi].l) && (!b.r || G.judged[bi].r)) settle(bi);
    else flashSide(side);   /* 双押先按中一侧：先给这一侧一点反馈 */
    return { ok: true, grade: grade, i: bi, side: side };
  }
  function flashSide(side) {
    const pad = G.root.querySelector('.og-pad.' + side);
    if (!pad) return;
    pad.classList.remove('tap');
    /* 下一帧再加回：避免同一帧内双押连按时的强制回流拖慢第二次判定 */
    requestAnimationFrame(function () { if (G && pad.isConnected) pad.classList.add('tap'); });
  }

  /* ---------- 暂停 / 速度 / 音效 ---------- */
  function pause() {
    if (!G || G.over || G.paused) return;
    G.song = Math.max(0, (performance.now() - G.t0) * G.rate);
    G.paused = true;
    cancelAnimationFrame(G.raf);
    G.og.setAttribute('data-state', 'pause');
    const mask = el('og-mask');
    if (mask) mask.hidden = false;
    const pb = G.root.querySelector('.og-pause');
    if (pb) { pb.innerHTML = ICON.play; pb.setAttribute('aria-label', '继续'); }
  }
  function resume() {
    if (!G || G.over || !G.paused) return;
    G.paused = false;
    G.t0 = performance.now() - G.song / G.rate;
    G.og.setAttribute('data-state', 'play');
    const mask = el('og-mask');
    if (mask) mask.hidden = true;
    const pb = G.root.querySelector('.og-pause');
    if (pb) { pb.innerHTML = ICON.pause; pb.setAttribute('aria-label', '暂停'); }
    G.raf = requestAnimationFrame(frame);
  }
  function togglePause() { if (!G || G.over) return; if (G.paused) resume(); else pause(); }

  function setRate(rate) {
    if (!G) return;
    const r = SPEEDS.indexOf(rate) > -1 ? rate : 1;
    if (!G.paused && !G.over) {
      const now = performance.now();
      const song = (now - G.t0) * G.rate;
      G.rate = r;
      G.t0 = now - song / r;
    } else G.rate = r;
    const sb = G.root.querySelector('.og-speed');
    if (sb) {
      sb.textContent = r === 1 ? '1×' : '0.8×';
      sb.classList.toggle('on', r !== 1);
      sb.setAttribute('aria-pressed', r !== 1 ? 'true' : 'false');
    }
  }
  function toggleSpeed() {
    if (!G) return;
    setRate(G.rate === 1 ? 0.8 : 1);
  }
  function toggleSound() {
    if (!G) return;
    G.sound = !G.sound;
    if (window.FitOffice) window.FitOffice.setSound(G.sound);
    const b = G.root.querySelector('.og-snd');
    if (b) {
      b.innerHTML = G.sound ? ICON.sound : ICON.mute;
      b.setAttribute('aria-pressed', G.sound ? 'true' : 'false');
    }
  }

  /* ---------- 结算 ---------- */
  function finish() {
    if (!G || G.over) return;
    const O = window.FitOffice;
    G.over = true;
    G.paused = false;
    cancelAnimationFrame(G.raf);
    const res = {
      score: G.score, perfect: G.perfect, good: G.good, miss: G.miss, maxCombo: G.maxCombo,
      total: G.C.total, elapsedSec: Math.round(G.C.endAt / 1000),
      grade: O.rating({ score: G.score, perfect: G.perfect })
    };
    const prev = O.best();
    res.newBest = O.saveBest(res);
    res.firstBest = !prev;
    G.result = res;
    G.og.setAttribute('data-state', 'result');
    fillResult(res);
    const panel = el('og-res');
    if (panel) panel.hidden = false;
    if (typeof G.opts.onFinish === 'function') { try { G.opts.onFinish(res); } catch (e) { /* ignore */ } }
    tone(660, 0.12, 'sine', 0.06);
    tone(880, 0.14, 'sine', 0.06, 0.14);
    tone(1175, 0.22, 'sine', 0.06, 0.28);
  }
  function fillResult(res) {
    const O = window.FitOffice;
    const panel = el('og-res');
    if (!panel) return;
    panel.innerHTML = '<div class="og-res-card" data-grade="' + res.grade + '">' +
      '<div class="og-res-grade"><em>评级</em><b>' + res.grade + '</b></div>' +
      '<h3>工位跟练完成！' + (res.newBest && !res.firstBest ? '<span class="og-newbest">新纪录</span>' : '') + '</h3>' +
      '<p class="og-res-sub">' + O.RATING_TEXT[res.grade] + '</p>' +
      '<div class="og-res-stats">' +
        '<div><b>' + res.score + '<i>/' + res.total + '</i></b><span>命中拍数</span></div>' +
        '<div><b>' + res.perfect + '</b><span>完美拍</span></div>' +
        '<div><b>' + res.maxCombo + '</b><span>最高连击</span></div>' +
        '<div><b>' + fmtSec(res.elapsedSec) + '</b><span>用时</span></div>' +
      '</div>' +
      '<div class="og-res-actions">' +
        '<button type="button" class="og-btn primary" data-og="retry">再来一遍</button>' +
        '<button type="button" class="og-btn" data-og="close">返回办公室轻健身</button>' +
      '</div></div>';
  }

  /* ---------- 对外接口 ---------- */
  function api() {
    if (!G) return null;
    return { root: G.root, chart: G.C };
  }
  function state() {
    if (!G) return { open: false, state: 'closed' };
    return {
      open: true,
      state: G.over ? 'result' : G.paused ? 'pause' : 'play',
      song: Math.round(G.song || 0), score: G.score, combo: G.combo, maxCombo: G.maxCombo,
      perfect: G.perfect, good: G.good, miss: G.miss, rate: G.rate, sound: G.sound,
      seg: G.seg, total: G.C.total, cmd: G.cmd, result: G.result || null,
      best: window.FitOffice ? window.FitOffice.best() : null
    };
  }
  /** 调试 / 测试用：把歌曲时间跳到 ms 毫秒处（下一帧生效；跳过未按的拍会按漏拍计） */
  function seek(ms) {
    if (!G || G.over) return false;
    const v = Math.max(0, Number(ms) || 0);
    G.song = v;
    G.t0 = performance.now() - v / G.rate;
    return true;
  }

  window.FitOfficeGame = {
    open: open, close: close, pause: pause, resume: resume, togglePause: togglePause,
    restart: restart, setRate: setRate, toggleSpeed: toggleSpeed, toggleSound: toggleSound,
    state: state, isOpen: function () { return !!G; },
    /* 测试 / 排障入口 */
    _hit: hit, _seek: seek
  };
})();
