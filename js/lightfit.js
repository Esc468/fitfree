/* ============================================================
   自在练 FitFree ·「睡前轻健身 · 爬楼」体感小游戏（v4.10）
   玩法：像「牛马一分钟」一样自动跟练、不用点屏幕 ——
        跟着卡通角色与大字口令做动作，按节拍一路「爬楼」：
        1F 全程热身 → 2F 悬空脉冲 → 3F 持续泵感（3 星满格）→ 4F 高位冲刺 → 5F 顶层精神。
        左下角像视频播放器一样能暂停、±5 秒、0.8× 慢练；完全离线，不需要摄像头。
   - window.FitLight     数据与工具：GAMES / game / chart / rating / best / saveBest ...
   - window.FitLightGame 全屏游戏引擎：open / close / pause / resume / restart / setRate / seek / jump ...
   ============================================================ */
(function () {
  'use strict';

  const BEST_KEY = 'fitfree.v1:lightGameBest';
  const SOUND_KEY = 'fitfree.v1:officeGameSound';
  const LEAD_MS = 2400;

  /* 5 层爬楼：进度分界（对应「超越 16 / 38 / 60 / 80 / 99%」）与每层节奏系数、模式 */
  const FRACS = [0.16, 0.38, 0.6, 0.8, 1];
  const BEATS_PCT = [16, 38, 60, 80, 99];
  const FLOOR_BASE = [
    { no: '1F', name: '全程热身', mode: 'full', mult: 1.00, stage: '热身定格' },
    { no: '2F', name: '悬空脉冲', mode: 'pulse', mult: 0.90, stage: '悬空定格' },
    { no: '3F', name: '持续泵感', mode: 'full', mult: 0.84, stage: '三星定格' },
    { no: '4F', name: '高位冲刺', mode: 'pulse', mult: 0.78, stage: '高位定格' },
    { no: '5F', name: '顶层精神', mode: 'full', mult: 0.72, stage: '皇冠定格' }
  ];

  const GAMES = [
    {
      id: 'bridge', name: '睡前臀桥 50 次', short: '臀桥', tag: '睡前轻健身 · 臀腿', move: 'bridge', icon: 'heart',
      total: 50, beatMs: 1150, kcal: 4,
      cmdUp: '顶起 · 落下', cmdPulse: '高位弹顶',
      pulseBanner: '2F 切换悬空脉冲！屁股不落床，高位小幅弹顶 + 长条顶住！',
      pulseNote: '屁股悬空不落床 · 高位小幅弹顶（5–10cm）',
      fullNote: '全幅起落 · 顶端停一拍 · 慢慢落下不砸床',
      note: '日常睡前活动 · 夹臀不顶腰 · 自然呼吸切勿憋气',
      desc: '躺平屈膝、脚踩床面，夹臀把髋顶起再慢慢落下。跟着角色爬 5 层楼：热身 → 悬空脉冲 → 持续泵感 → 高位冲刺 → 顶层精神，越爬越快，一局约 1 分钟。',
      tips: ['脚后跟踩实、夹紧臀部把髋顶起，别用腰硬顶', '顶端停一拍，自然呼吸别憋气', '2F / 4F 悬空脉冲：屁股不落床，高位小幅弹顶 5–10cm'],
      cues: [
        '全幅起落：脚踩实、夹臀顶到最高，停一拍再慢慢落下',
        '屁股不落床，高位小幅弹顶 + 长条顶住（5–10cm）',
        '夹臀不顶腰，一上一下持续泵感，自然呼吸别憋气',
        '高位冲刺：小幅弹顶加快，臀部始终悬空',
        '最后冲刺：顶起夹紧，稳稳做完最后几下'
      ]
    },
    {
      id: 'legraise', name: '睡前抬腿 40 次', short: '抬腿', tag: '睡前轻健身 · 下腹', move: 'legraise', icon: 'flame',
      total: 40, beatMs: 1300, kcal: 4,
      cmdUp: '抬腿 · 放平', cmdPulse: '悬空快抬',
      pulseBanner: '2F 切换悬空脉冲！双腿不落地，高位小幅快抬！',
      pulseNote: '双腿悬空不落地 · 高位小幅快抬（不触床）',
      fullNote: '抬到斜上方 · 慢慢放平不碰床',
      note: '日常睡前活动 · 腰贴床面 · 自然呼吸切勿憋气',
      desc: '仰卧双腿并拢伸直，下腹发力把腿抬到斜上方，再慢慢放到快贴床。爬 5 层楼一路加速，腰始终贴住床面，一局约 1 分钟。',
      tips: ['腰背贴住床面，别用腰硬顶', '放下时脚不碰床，下腹一直绷着', '2F / 4F 悬空脉冲：双腿悬空不落地，高位小幅快抬'],
      cues: [
        '双腿并拢伸直，下腹发力抬到斜上方，再慢慢放平',
        '双腿悬空不落地，高位小幅快抬，腰始终贴住床面',
        '一上一下持续泵感，别用腰硬顶、自然呼吸',
        '高位冲刺：小幅快抬加快，腿始终悬空',
        '最后冲刺：下腹收紧，稳稳做完最后几下'
      ]
    },
    {
      id: 'crunch', name: '睡前卷腹 40 次', short: '卷腹', tag: '睡前轻健身 · 核心', move: 'crunch', icon: 'target',
      total: 40, beatMs: 1300, kcal: 3.5,
      cmdUp: '卷起 · 躺回', cmdPulse: '悬空卷腹',
      pulseBanner: '2F 切换悬空脉冲！肩膀离床不躺平，高位小幅卷动！',
      pulseNote: '肩膀悬空不躺平 · 高位小幅卷动（下巴微收）',
      fullNote: '卷起肩胛 · 慢慢躺回 · 下巴微收',
      note: '日常睡前活动 · 别用脖子使劲 · 自然呼吸切勿憋气',
      desc: '仰卧屈膝、双手放耳侧，呼气卷起肩胛离开床面，吸气慢慢躺回。爬 5 层楼一路加速，脖子放松别较劲，一局约 1 分钟。',
      tips: ['下巴微收，用腹部把肩胛卷起来，别用脖子拽', '卷起呼气、躺回吸气，动作放慢', '2F / 4F 悬空脉冲：肩膀不躺平，高位小幅卷动'],
      cues: [
        '双手放耳侧，下巴微收、卷起肩胛离开床面，再慢慢躺回',
        '肩膀悬空不躺平，高位小幅卷动，别用脖子使劲',
        '一上一下持续泵感，呼气卷起、吸气躺回',
        '高位冲刺：小幅快卷加快，肩膀始终离床',
        '最后冲刺：下腹收紧，稳住脖子做完最后几下'
      ]
    }
  ];

  function game(id) {
    for (let i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return GAMES[0];
  }
  function multTiers(total) {
    return { x2: Math.max(4, Math.round(total * 0.2)), x3: Math.max(8, Math.round(total * 0.5)), x4: Math.max(12, Math.round(total * 0.8)) };
  }
  /* 连击倍率：×1 起，20% 处 ×2、50% 处 ×3、80% 处 ×4（50 次 = 10 / 25 / 40，21 连击时 ×2） */
  function multOf(combo, total) {
    const t = multTiers(total || 50);
    return combo >= t.x4 ? 4 : combo >= t.x3 ? 3 : combo >= t.x2 ? 2 : 1;
  }

  const CHARTS = {};
  function chart(id) {
    const gm = game(id);
    if (CHARTS[gm.id]) return CHARTS[gm.id];
    const total = gm.total;
    const banners = [
      '1F 全程热身 · 先跟着角色把幅度做满',
      gm.pulseBanner,
      '3 STARS! · 3 星满格 · 进入皇冠赛！',
      '4F 高位冲刺 · 节奏加快，幅度别缩水',
      '5F 顶层精神 · 最后冲刺，稳住呼吸'
    ];
    const floors = FLOOR_BASE.map(function (f, i) {
      const from = i === 0 ? 0 : Math.round(total * FRACS[i - 1]);
      const to = Math.round(total * FRACS[i]);
      return {
        i: i, no: f.no, name: f.name, mode: f.mode, stage: f.stage, pct: BEATS_PCT[i],
        cmd: f.mode === 'pulse' ? gm.cmdPulse : gm.cmdUp,
        note: f.mode === 'pulse' ? gm.pulseNote : gm.fullNote,
        cue: gm.cues[i], banner: banners[i],
        beat: Math.round(gm.beatMs * f.mult),
        from: from, to: to, len: to - from, t0: 0, t1: 0
      };
    });
    let t = LEAD_MS;
    const beats = [];
    floors.forEach(function (f) {
      f.t0 = t;
      for (let k = f.from; k < f.to; k++) {
        t += f.beat;
        beats.push({ i: k, t: t, floor: f.i, mode: f.mode, beat: f.beat });
      }
      f.t1 = t;
    });
    const scores = [0];
    for (let k = 1; k <= total; k++) scores.push(scores[k - 1] + 100 * multOf(k, total));
    CHARTS[gm.id] = {
      game: gm.id, total: total, leadMs: LEAD_MS, beatMs: gm.beatMs, endAt: t + 500,
      beats: beats, floors: floors, scores: scores, maxScore: scores[total], tiers: multTiers(total),
      starsAt: function (done) {
        return (done >= floors[0].to ? 1 : 0) + (done >= floors[1].to ? 1 : 0) + (done >= floors[2].to ? 1 : 0);
      }
    };
    return CHARTS[gm.id];
  }

  const GRADE_ORDER = { D: 0, C: 1, B: 2, A: 3, S: 4 };
  const RATING_TEXT = {
    S: '一层层稳稳爬到顶，睡前状态拉满',
    A: '全程跟下来了，节奏很稳',
    B: '不错，再爬一遍就更顺了',
    C: '有点跟不上？试试 0.8× 慢练再来',
    D: '别急，先跟着角色慢慢做'
  };
  function rating(r) {
    const max = Number(r && r.maxScore) || 0, sc = Number(r && r.score) || 0;
    if (!max) return 'C';
    const k = sc / max;
    if (k >= 0.98) return 'S';
    if (k >= 0.8) return 'A';
    if (k >= 0.55) return 'B';
    if (k >= 0.3) return 'C';
    return 'D';
  }

  /* ---------- 最佳成绩 / 音效开关（本机） ---------- */
  function bestKey(id) { return BEST_KEY + ':' + game(id).id; }
  function best(id) {
    try {
      const raw = localStorage.getItem(bestKey(id));
      if (!raw) return null;
      const b = JSON.parse(raw);
      if (!b || typeof b.score !== 'number') return null;
      return b;
    } catch (e) { return null; }
  }
  function bestAll() {
    const out = {};
    GAMES.forEach(function (g) { const b = best(g.id); if (b) out[g.id] = b; });
    return out;
  }
  function saveBest(r, id) {
    if (!r) return false;
    const prev = best(id || r.game);
    const better = !prev || r.score > prev.score || (r.score === prev.score && (r.maxCombo || 0) > (prev.maxCombo || 0));
    if (!better) return false;
    const rec = { score: r.score || 0, maxCombo: r.maxCombo || 0, stars: r.stars || 0, grade: r.grade || 'C', at: Date.now() };
    try { localStorage.setItem(bestKey(id || r.game), JSON.stringify(rec)); } catch (e) { /* ignore */ }
    return true;
  }
  function soundOn() {
    try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch (e) { return true; }
  }
  function setSound(on) {
    try { localStorage.setItem(SOUND_KEY, on === false ? '0' : '1'); } catch (e) { /* ignore */ }
  }

  /* ============================================================
     全屏游戏引擎
     ============================================================ */
  const ICON = {
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M9 5v14M15 5v14"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 1 2.6 5.9"/><path d="M4 19.5V15h4.5"/><text x="12" y="15.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none">5</text></svg>',
    fwd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 0-2.6 5.9"/><path d="M20 19.5V15h-4.5"/><text x="12" y="15.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="currentColor" stroke="none">5</text></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5l4.5 3.6V5.9L7.5 9.5H4z"/><path d="M15.6 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5l4.5 3.6V5.9L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.6 2.2c.5 3-1.3 4.6-2.7 6.1-1.5 1.6-2.9 3.2-2.9 5.8 0 3.3 2.7 5.9 6 5.9s6-2.6 6-5.9c0-2.4-1.1-4.2-2.4-5.7-.3 1.2-.9 2-1.7 2.5.2-3.2-.7-6.4-2.3-8.7z"/></svg>'
  };
  const SPEEDS = [1, 0.8];

  let G = null;
  let AC = null;

  function el(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function fmtSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2);
  }
  function fmtNum(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function setText(id, txt) {
    const e = el(id);
    if (e && e.textContent !== String(txt)) e.textContent = String(txt);
  }
  function starsHTML(n) {
    let s = '';
    for (let i = 0; i < 3; i++) s += '<i class="lg-star' + (i < n ? ' on' : '') + '">★</i>';
    return s;
  }
  function chevronsHTML() {
    let s = '';
    for (let i = 0; i < 5; i++) s += '<svg viewBox="0 0 24 14" style="--i:' + i + '"><path d="M2 12 12 2l10 10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return s;
  }

  /* ---------- 音频 ---------- */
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
      g.gain.exponentialRampToValueAtTime(vol || 0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 无音频环境忽略 */ }
  }

  /* ---------- 界面模板 ---------- */
  function ladderHTML(C) {
    let out = '';
    for (let i = C.floors.length - 1; i >= 0; i--) {
      const f = C.floors[i];
      out += '<li class="lg-floor" data-floor="' + i + '">' +
        '<span class="lgf-no">' + f.no + '</span>' +
        '<span class="lgf-main"><b>' + f.name + '</b><em>超越 ' + f.pct + '%</em></span>' +
        '</li>';
    }
    return '<aside class="lg-ladder" aria-label="电梯爬楼进度">' +
      '<div class="lg-ladder-head"><span>电梯爬楼 · <b id="lg-floor">' + C.floors[0].no + '</b></span><em>超越 <b id="lg-beat">0%</b></em></div>' +
      '<ol class="lg-floors" id="lg-floors">' + out + '</ol>' +
      '<div class="lg-ladder-foot"><i></i>1F→5F 爬楼</div>' +
      '</aside>';
  }

  function shellHTML(gm, C) {
    const f0 = C.floors[0];
    return '<div class="lg" data-state="play" data-game="' + gm.id + '" data-move="' + gm.move + '" data-mode="' + f0.mode + '" data-floor="0" data-stars="0" role="application" aria-label="' + gm.name + ' 睡前轻健身爬楼游戏">' +
      '<div class="lg-glow" aria-hidden="true"></div>' +
      '<div class="lg-wrap">' +
        '<header class="lg-top">' +
          '<div class="lg-name"><b>' + gm.name + '</b></div>' +
          '<span class="lg-pct" id="lg-pct">0%</span>' +
          '<span class="lg-clock" id="lg-clock">' + fmtSec(Math.ceil(C.endAt / 1000)) + '</span>' +
        '</header>' +
        '<div class="lg-title" id="lg-stage">' + f0.stage + '</div>' +
        '<p class="lg-tip" id="lg-tip">' + ICON.flame + '<span>' + f0.cue + '</span></p>' +
        '<div class="lg-banner" id="lg-banner"><span class="lg-bstars" id="lg-bstars">' + starsHTML(0) + '</span><b id="lg-btext">' + f0.banner + '</b></div>' +
        '<div class="lg-main">' +
          ladderHTML(C) +
          '<div class="lg-panel">' +
            '<div class="lg-hud">' +
              '<div class="lg-pill lg-combo"><span>COMBO</span><b>×<i id="lg-combo">0</i></b></div>' +
              '<div class="lg-pill lg-score"><b id="lg-mult">×1</b><span id="lg-score">0</span></div>' +
            '</div>' +
            '<div class="lg-cmd" id="lg-cmd">' + f0.cmd + '</div>' +
            '<div class="lg-card" id="lg-card">' +
              '<div class="lg-arrows" aria-hidden="true">' + chevronsHTML() + '</div>' +
              '<div class="lg-card-tag" id="lg-card-tag">' + f0.stage + '</div>' +
            '</div>' +
            '<p class="lg-note" id="lg-note">' + f0.note + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="lg-char">' +
          '<canvas id="lg-canvas" aria-label="动作角色示范"></canvas>' +
          '<div class="lg-char-note">' + gm.note + '</div>' +
        '</div>' +
        '<footer class="lg-ctrl">' +
          '<button type="button" class="lg-ic" data-lg="close" aria-label="退出游戏">' + ICON.close + '</button>' +
          '<button type="button" class="lg-ic lg-back" data-lg="back" aria-label="后退 5 秒">' + ICON.back + '</button>' +
          '<button type="button" class="lg-ic lg-pause" data-lg="pause" aria-label="暂停">' + ICON.pause + '</button>' +
          '<button type="button" class="lg-ic lg-fwd" data-lg="fwd" aria-label="前进 5 秒">' + ICON.fwd + '</button>' +
          '<button type="button" class="lg-ic lg-speed" data-lg="speed" aria-label="切换速度（1× / 慢练 0.8×）" aria-pressed="false">1×</button>' +
          '<button type="button" class="lg-ic lg-snd" data-lg="sound" aria-label="音效开关" aria-pressed="true">' + ICON.sound + '</button>' +
        '</footer>' +
      '</div>' +
      '<div class="lg-mask" id="lg-mask" hidden><div class="lg-mask-card"><b>已暂停</b><span>躺好、调整一下，回来接着爬楼</span>' +
        '<button type="button" class="lg-btn primary" data-lg="resume">' + ICON.play + '继续跟练</button></div></div>' +
      '<div class="lg-res" id="lg-res" hidden></div>' +
      '</div>';
  }

  /* ---------- 打开 / 关闭 ---------- */
  function open(opts) {
    opts = opts || {};
    close();
    const gm = game(opts.gameId || opts.game || 'bridge');
    const C = chart(gm.id);
    const root = document.createElement('div');
    root.id = 'light-game-root';
    root.innerHTML = shellHTML(gm, C);
    document.body.appendChild(root);
    document.body.classList.add('lg-open');
    document.documentElement.classList.add('lg-open');

    const sound = soundOn();
    G = {
      root: root, opts: opts, gameId: gm.id, game: gm, C: C, rate: 1, sound: sound, paused: false, over: false,
      t0: performance.now(), raf: 0, song: 0, idx: 0, done: 0, score: 0, combo: 0, maxCombo: 0,
      floor: -1, cmd: '', stars: -1, cdStep: 4, result: null,
      lastPct: -1, lastRemain: -1, lastScore: -1, lastCombo: -1, lastMult: -1,
      cw: 0, ch: 0, dpr: 0
    };
    G.lg = root.querySelector('.lg');
    G.canvas = root.querySelector('#lg-canvas');
    G.ctx = G.canvas ? G.canvas.getContext('2d') : null;
    const sb = root.querySelector('.lg-snd');
    if (sb) { sb.innerHTML = sound ? ICON.sound : ICON.mute; sb.setAttribute('aria-pressed', sound ? 'true' : 'false'); }
    fitCanvas();
    bind();
    updateHud(performance.now(), true);
    G.raf = requestAnimationFrame(frame);
    return api();
  }

  function close() {
    if (G) {
      cancelAnimationFrame(G.raf);
      const root = G.root;
      if (root) {
        if (G.onClick) root.removeEventListener('click', G.onClick);
        if (root.parentNode) root.parentNode.removeChild(root);
      }
      if (G.onKey) document.removeEventListener('keydown', G.onKey, true);
      if (G.onVis) document.removeEventListener('visibilitychange', G.onVis);
      if (G.onResize) window.removeEventListener('resize', G.onResize);
    }
    const old = document.getElementById('light-game-root');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    document.body.classList.remove('lg-open');
    document.documentElement.classList.remove('lg-open');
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

  function bind() {
    const root = G.root;
    G.onClick = function (e) {
      const t = e.target instanceof Element ? e.target : null;
      if (!t || !G) return;
      const btn = t.closest('[data-lg]');
      if (!btn) return;
      const act = btn.getAttribute('data-lg');
      if (act === 'close') onClose();
      else if (act === 'pause') togglePause();
      else if (act === 'resume') resume();
      else if (act === 'restart' || act === 'retry') restart();
      else if (act === 'speed') toggleSpeed();
      else if (act === 'sound') toggleSound();
      else if (act === 'back') jump(-5000);
      else if (act === 'fwd') jump(5000);
    };
    G.onKey = function (e) {
      if (!G) return;
      const k = e.key || '';
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
      if (k === ' ' || k === 'Spacebar' || e.code === 'Space') {
        e.preventDefault(); e.stopPropagation();
        if (!G.over) togglePause();
      }
      if (k === 'ArrowLeft') { e.preventDefault(); jump(-5000); }
      if (k === 'ArrowRight') { e.preventDefault(); jump(5000); }
    };
    G.onVis = function () { if (G && document.visibilityState === 'hidden' && !G.paused && !G.over) pause(); };
    G.onResize = function () { fitCanvas(); };
    root.addEventListener('click', G.onClick);
    document.addEventListener('keydown', G.onKey, true);
    document.addEventListener('visibilitychange', G.onVis);
    window.addEventListener('resize', G.onResize);
  }

  /* ---------- 主循环 ---------- */
  function frame() {
    if (!G || G.over) return;
    const C = G.C;
    const song = (performance.now() - G.t0) * G.rate;
    G.song = song;
    if (song < C.leadMs) {
      const step = Math.floor((C.leadMs - song) / 600);
      if (step <= 3 && step >= 1 && step !== G.cdStep) { G.cdStep = step; tone(880, 0.06, 'triangle', 0.05); }
    } else {
      while (G.idx < C.total && C.beats[G.idx].t <= song) {
        const i = G.idx;
        G.idx++; G.done = G.idx; G.combo = G.done;
        if (G.combo > G.maxCombo) G.maxCombo = G.combo;
        G.score = C.scores[G.done];
        onRep(i);
      }
    }
    updateHud(performance.now());
    draw(performance.now());
    if (song >= C.endAt) { finish(); return; }
    G.raf = requestAnimationFrame(frame);
  }

  function onRep(i) {
    if (!G) return;
    const b = G.C.beats[i];
    const f = G.C.floors[b.floor];
    const up = i - f.from;
    tone(520 + f.i * 60 + (up % 2 ? 0 : 36), 0.05, 'triangle', 0.05);
  }

  function updateHud(now, force) {
    if (!G) return;
    const C = G.C;
    const song = G.song;
    const remain = Math.max(0, Math.ceil((C.endAt - song) / 1000));
    if (force || remain !== G.lastRemain) { G.lastRemain = remain; setText('lg-clock', fmtSec(remain)); }
    const pct = Math.min(100, Math.round(G.done / C.total * 100));
    if (force || pct !== G.lastPct) {
      G.lastPct = pct;
      setText('lg-pct', pct + '%');
      setText('lg-beat', pct + '%');
    }
    if (force || G.score !== G.lastScore) { G.lastScore = G.score; setText('lg-score', fmtNum(G.score)); }
    if (force || G.combo !== G.lastCombo) { G.lastCombo = G.combo; setText('lg-combo', String(G.combo)); }
    const mult = multOf(G.combo, C.total);
    if (force || mult !== G.lastMult) { G.lastMult = mult; setText('lg-mult', '×' + mult); G.lg.setAttribute('data-mult', String(mult)); }

    /* 当前层：正在做的那一次所在的楼层（全部做完停在最后一层） */
    const cur = C.beats[Math.min(G.idx, C.total - 1)];
    const fi = song < C.leadMs ? 0 : cur.floor;
    if (fi !== G.floor) {
      const first = G.floor < 0;
      G.floor = fi;
      const f = C.floors[fi];
      G.lg.setAttribute('data-floor', String(fi));
      G.lg.setAttribute('data-mode', f.mode);
      G.root.querySelectorAll('.lg-floor').forEach(function (li) {
        const k = Number(li.getAttribute('data-floor'));
        li.classList.toggle('done', k < fi);
        li.classList.toggle('cur', k === fi);
      });
      setText('lg-floor', f.no);
      setText('lg-stage', f.stage);
      setText('lg-cmd', f.cmd);
      const ce = el('lg-cmd'); if (ce) ce.setAttribute('data-mode', f.mode);
      const tip = el('lg-tip');
      if (tip && tip.lastElementChild) tip.lastElementChild.textContent = f.cue;
      setText('lg-card-tag', f.stage);
      setText('lg-note', f.note);
      setText('lg-btext', f.banner);
      const bn = el('lg-banner');
      if (bn && !force) { bn.classList.remove('pop'); void bn.offsetWidth; bn.classList.add('pop'); }
      if (!first && !force) { tone(880, 0.08, 'triangle', 0.05); tone(1175, 0.1, 'triangle', 0.045, 0.07); }
    }
    /* 星级：完成 1F / 2F / 3F 各点亮一颗 */
    const st = C.starsAt(G.done);
    if (force || st !== G.stars) {
      G.stars = st;
      const bs = el('lg-bstars');
      if (bs) bs.innerHTML = starsHTML(st);
      G.lg.setAttribute('data-stars', String(st));
    }
  }

  /* ---------- 暂停 / 速度 / 音效 / 跳转 ---------- */
  function pause() {
    if (!G || G.over || G.paused) return;
    G.song = Math.max(0, (performance.now() - G.t0) * G.rate);
    G.paused = true;
    cancelAnimationFrame(G.raf);
    G.lg.setAttribute('data-state', 'pause');
    const mask = el('lg-mask');
    if (mask) mask.hidden = false;
    const pb = G.root.querySelector('.lg-pause');
    if (pb) { pb.innerHTML = ICON.play; pb.setAttribute('aria-label', '继续'); }
  }
  function resume() {
    if (!G || G.over || !G.paused) return;
    G.paused = false;
    G.t0 = performance.now() - G.song / G.rate;
    G.lg.setAttribute('data-state', 'play');
    const mask = el('lg-mask');
    if (mask) mask.hidden = true;
    const pb = G.root.querySelector('.lg-pause');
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
    const sb = G.root.querySelector('.lg-speed');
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
    setSound(G.sound);
    const b = G.root.querySelector('.lg-snd');
    if (b) {
      b.innerHTML = G.sound ? ICON.sound : ICON.mute;
      b.setAttribute('aria-pressed', G.sound ? 'true' : 'false');
    }
  }

  /** 像视频进度条一样跳到某个时间点：完成次数 / 连击 / 得分按已过的拍点重算 */
  function seek(ms) {
    if (!G || G.over) return false;
    const C = G.C;
    const v = clamp(Number(ms) || 0, 0, C.endAt);
    G.song = v;
    G.t0 = performance.now() - v / G.rate;
    let idx = 0;
    while (idx < C.total && C.beats[idx].t <= v) idx++;
    G.idx = idx;
    G.done = idx;
    G.score = C.scores[idx];
    G.combo = idx;
    if (idx > G.maxCombo) G.maxCombo = idx;
    G.lastScore = -1; G.lastCombo = -1; G.lastMult = -1; G.lastPct = -1; G.lastRemain = -1;
    if (idx === 0) G.floor = -1;
    return true;
  }
  function jump(delta) {
    if (!G || G.over) return;
    seek(G.song + delta);
    if (G.sound) tone(delta < 0 ? 480 : 760, 0.05, 'sine', 0.04);
  }

  /* ---------- 结算 ---------- */
  function finish() {
    if (!G || G.over) return;
    G.over = true;
    G.paused = false;
    cancelAnimationFrame(G.raf);
    const gm = G.game, C = G.C;
    const res = {
      game: gm.id, gameName: gm.name, short: gm.short,
      score: G.score, maxScore: C.maxScore, maxCombo: G.maxCombo, done: G.done, total: C.total,
      stars: C.starsAt(G.done), elapsedSec: Math.round(C.endAt / 1000),
      grade: rating({ score: G.score, maxScore: C.maxScore })
    };
    const prev = best(gm.id);
    res.newBest = saveBest(res, gm.id);
    res.firstBest = !prev;
    G.result = res;
    G.lg.setAttribute('data-state', 'result');
    setText('lg-pct', '100%');
    setText('lg-beat', '100%');
    fillResult(res);
    const panel = el('lg-res');
    if (panel) panel.hidden = false;
    if (typeof G.opts.onFinish === 'function') { try { G.opts.onFinish(res); } catch (e) { /* ignore */ } }
    tone(660, 0.12, 'sine', 0.06);
    tone(880, 0.14, 'sine', 0.06, 0.14);
    tone(1175, 0.24, 'sine', 0.06, 0.28);
  }
  function fillResult(res) {
    const panel = el('lg-res');
    if (!panel || !G) return;
    const gm = G.game;
    panel.innerHTML = '<div class="lg-res-card" data-grade="' + res.grade + '">' +
      '<div class="lg-res-top"><em>评级</em><b>' + res.grade + '</b><span class="lg-res-stars">' + starsHTML(res.stars) + '</span></div>' +
      '<h3>' + gm.name + ' 完成！' + (res.newBest ? '<span class="lg-newbest">新纪录</span>' : '') + '</h3>' +
      '<p class="lg-res-sub">' + RATING_TEXT[res.grade] + ' · 爬到 5F 顶层精神</p>' +
      '<div class="lg-res-stats">' +
        '<div><b>' + res.done + '<i>/' + res.total + '</i></b><span>完成次数</span></div>' +
        '<div><b>' + fmtNum(res.score) + '</b><span>总分</span></div>' +
        '<div><b>' + res.maxCombo + '</b><span>最高连击</span></div>' +
        '<div><b>' + fmtSec(res.elapsedSec) + '</b><span>用时</span></div>' +
      '</div>' +
      '<div class="lg-res-actions">' +
        '<button type="button" class="lg-btn primary" data-lg="retry">' + ICON.rotate + '再爬一遍</button>' +
        '<button type="button" class="lg-btn" data-lg="close">返回体感页</button>' +
      '</div></div>';
  }

  /* ============================================================
     角色示范（Canvas 2D 侧视卡通人物：臀桥 / 抬腿 / 卷腹）
     ============================================================ */
  function fitCanvas() {
    if (!G || !G.canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(120, G.canvas.clientWidth || 320), h = Math.max(80, G.canvas.clientHeight || 160);
    if (G.cw !== w || G.ch !== h || G.dpr !== dpr) {
      G.cw = w; G.ch = h; G.dpr = dpr;
      G.canvas.width = Math.round(w * dpr); G.canvas.height = Math.round(h * dpr);
    }
  }

  /* 单次动作的「抬起程度」：full = 起 → 顶端停 → 落；pulse = 高位小幅弹顶（不落底） */
  function liftAt(mode, p) {
    p = clamp(p, 0, 1);
    if (mode === 'pulse') return 0.74 + 0.22 * Math.sin(p * Math.PI);
    if (p < 0.42) return ease(p / 0.42);
    if (p < 0.58) return 1;
    return 1 - ease((p - 0.58) / 0.42);
  }
  function currentLift(song, now) {
    const C = G.C;
    if (song < C.leadMs) return 0.05 + 0.04 * Math.sin(now / 520);
    const i = Math.min(G.idx, C.total - 1);
    const b = C.beats[i];
    const p = G.idx >= C.total ? 1 : clamp((song - (b.t - b.beat)) / b.beat, 0, 1);
    return liftAt(b.mode, p);
  }
  function currentMode(song) {
    const C = G.C;
    if (song < C.leadMs) return 'idle';
    return C.beats[Math.min(G.idx, C.total - 1)].mode;
  }

  function draw(now) {
    if (!G || !G.ctx || !G.cw) return;
    const ctx = G.ctx;
    ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    ctx.clearRect(0, 0, G.cw, G.ch);
    /* 视框只框住角色活动范围（x 40–330 / y 25–190），让人物尽量充满画布 */
    const VX = 40, VY = 25, VW = 290, VH = 165;
    const s = Math.min(G.cw / VW, G.ch / VH);
    ctx.save();
    ctx.translate((G.cw - VW * s) / 2 - VX * s, (G.ch - VH * s) / 2 - VY * s);
    ctx.scale(s, s);
    const lift = currentLift(G.song, now);
    const mode = currentMode(G.song);
    /* 床垫 */
    ctx.fillStyle = 'rgba(255,214,180,.10)';
    roundRect(ctx, 24, 163, 312, 13, 6); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(36, 163, 288, 1.5);
    const mv = G.game.move;
    if (mv === 'bridge') drawBridge(ctx, lift, now, mode);
    else if (mv === 'legraise') drawLegraise(ctx, lift, now, mode);
    else drawCrunch(ctx, lift, now, mode);
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function seg(ctx, a, b, w, style) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  function limb(ctx, pts, w, style) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
  function glow(ctx, x, y, r, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,150,84,' + clamp(alpha, 0, 1).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  /* 两段骨骼 IK：已知髋 / 脚与两段长度，求膝盖（up=true 膝盖朝上） */
  function ik2(a, b, l1, l2, up) {
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    const dd = Math.min(d, l1 + l2 - 0.01);
    const k = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd);
    const h = Math.sqrt(Math.max(0, l1 * l1 - k * k));
    const mx = a.x + dx * (k / d), my = a.y + dy * (k / d);
    const sgn = up ? -1 : 1;
    return { x: mx + sgn * (-dy / d) * h, y: my + sgn * (dx / d) * h };
  }
  function torsoStyle(ctx, a, b) {
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, '#ffb457'); g.addColorStop(1, '#ff6a3d');
    return g;
  }
  function pantsStyle(ctx, a, b) {
    const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
    g.addColorStop(0, '#8170e6'); g.addColorStop(1, '#4a3d9c');
    return g;
  }
  function head(ctx, x, y, r, tilt) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(tilt || 0);
    ctx.fillStyle = '#ffe0c9';
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3b2c42';
    ctx.beginPath(); ctx.arc(0, -1, r, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(r * 0.2, -r * 0.2); ctx.closePath(); ctx.fill();
    /* 眼睛 */
    ctx.fillStyle = '#3b2c42';
    ctx.beginPath(); ctx.arc(-r * 0.34, r * 0.12, r * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function hangingLine(ctx, y, x1, x2, label) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,196,150,.55)';
    ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
    ctx.setLineDash([]);
    if (label) {
      ctx.fillStyle = 'rgba(255,214,180,.9)';
      ctx.font = '700 11px "PingFang SC","Microsoft YaHei",sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillText(label, x2, y - 4);
    }
    ctx.restore();
  }

  /* 臀桥：肩与脚撑地，髋从床面顶起（可高位小幅脉冲） */
  function drawBridge(ctx, lift, now, mode) {
    const shoulder = { x: 108, y: 148 };
    const foot = { x: 264, y: 158 };
    const hip = { x: 170 + 4 * lift, y: 148 - 48 * lift };
    const knee = ik2(hip, foot, 58, 58, true);
    glow(ctx, hip.x, hip.y, 30 + 26 * lift, 0.26 + 0.5 * lift);
    /* 远侧腿 */
    limb(ctx, [{ x: hip.x + 5, y: hip.y + 2 }, { x: knee.x + 5, y: knee.y + 2 }, { x: foot.x + 3, y: foot.y }], 22, 'rgba(56,45,118,.92)');
    /* 躯干（运动衣） */
    seg(ctx, shoulder, hip, 31, torsoStyle(ctx, shoulder, hip));
    /* 近侧腿（运动裤） */
    const pg = pantsStyle(ctx, hip, foot);
    seg(ctx, hip, knee, 28, pg);
    seg(ctx, knee, foot, 23, pg);
    seg(ctx, foot, { x: foot.x + 16, y: foot.y - 3 }, 14, '#40357f');
    /* 手臂贴床 */
    seg(ctx, { x: shoulder.x + 2, y: 153 }, { x: 156, y: 158 }, 10, '#ffd0a3');
    /* 头 */
    head(ctx, 80, 142, 15, -0.12);
    /* 悬空提示 */
    if (mode === 'pulse') hangingLine(ctx, 124, 128, 328, '悬空不落床');
    /* 髋部高亮环 */
    ctx.strokeStyle = 'rgba(255,168,98,' + (0.3 + 0.6 * lift).toFixed(2) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(hip.x, hip.y, 20 + 4 * Math.sin(now / 190), 0, Math.PI * 2); ctx.stroke();
  }

  /* 仰卧抬腿：髋固定在床面，双腿并拢伸直抬起 / 放下（脉冲时双腿悬空快抬） */
  function drawLegraise(ctx, lift, now, mode) {
    const hip = { x: 178, y: 150 };
    const ang = (12 + 62 * lift) * Math.PI / 180;
    const L = 118;
    const foot = { x: hip.x + L * Math.cos(ang), y: hip.y - L * Math.sin(ang) };
    const knee = { x: hip.x + L * 0.52 * Math.cos(ang), y: hip.y - L * 0.52 * Math.sin(ang) };
    const shoulder = { x: 102, y: 150 };
    glow(ctx, 170, 136, 34 + 18 * lift, 0.22 + 0.42 * lift);
    /* 远侧腿 */
    limb(ctx, [{ x: hip.x + 6, y: hip.y + 1 }, { x: knee.x + 6, y: knee.y + 1 }, { x: foot.x + 6, y: foot.y + 1 }], 22, 'rgba(56,45,118,.92)');
    /* 躯干 */
    seg(ctx, shoulder, hip, 31, torsoStyle(ctx, shoulder, hip));
    /* 近侧腿 */
    const pg = pantsStyle(ctx, hip, foot);
    seg(ctx, hip, knee, 28, pg);
    seg(ctx, knee, foot, 23, pg);
    seg(ctx, foot, { x: foot.x - Math.sin(ang) * 9, y: foot.y - Math.cos(ang) * 9 }, 13, '#40357f');
    /* 手臂贴床 */
    seg(ctx, { x: shoulder.x + 2, y: 154 }, { x: 150, y: 159 }, 10, '#ffd0a3');
    /* 头 */
    head(ctx, 76, 142, 15, -0.1);
    if (mode === 'pulse') hangingLine(ctx, 140, 150, 328, '悬空不落地');
    ctx.strokeStyle = 'rgba(255,168,98,' + (0.3 + 0.5 * lift).toFixed(2) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(hip.x - 8, hip.y - 12, 18 + 4 * Math.sin(now / 190), 0, Math.PI * 2); ctx.stroke();
  }

  /* 仰卧卷腹：屈膝踩床，肩胛离开床面卷起（脉冲时肩膀悬空小幅卷动） */
  function drawCrunch(ctx, lift, now, mode) {
    const hip = { x: 182, y: 150 };
    const foot = { x: 270, y: 158 };
    const knee = ik2(hip, foot, 62, 62, true);
    const S = { x: 104 + 16 * lift, y: 148 - 46 * lift };
    const ddx = S.x - hip.x, ddy = S.y - hip.y, dl = Math.hypot(ddx, ddy) || 1;
    const dir = { x: ddx / dl, y: ddy / dl };
    const hd = { x: S.x + dir.x * 24, y: S.y + dir.y * 24 };
    glow(ctx, S.x - dir.x * 6, S.y + 2, 30 + 14 * lift, 0.24 + 0.44 * lift);
    /* 腿（屈膝踩床） */
    const pg = pantsStyle(ctx, hip, foot);
    limb(ctx, [{ x: hip.x + 5, y: hip.y + 2 }, { x: knee.x + 5, y: knee.y + 2 }, { x: foot.x + 3, y: foot.y }], 22, 'rgba(56,45,118,.92)');
    seg(ctx, hip, knee, 28, pg);
    seg(ctx, knee, foot, 23, pg);
    seg(ctx, foot, { x: foot.x + 16, y: foot.y - 3 }, 14, '#40357f');
    /* 躯干 */
    seg(ctx, S, hip, 31, torsoStyle(ctx, S, hip));
    /* 手臂：屈肘、手放耳侧 */
    const px = -dir.y, py = dir.x;
    const elbow = { x: S.x + px * 18 + dir.x * 4, y: S.y + py * 18 + dir.y * 4 };
    const hand = { x: hd.x + dir.x * 4 - px * 8, y: hd.y + dir.y * 4 - py * 8 };
    limb(ctx, [S, elbow, hand], 10, '#ffd0a3');
    /* 头 */
    head(ctx, hd.x, hd.y, 15, Math.atan2(dir.y, dir.x) * 0.35);
    if (mode === 'pulse') hangingLine(ctx, 132, 92, 328, '悬空不躺平');
    ctx.strokeStyle = 'rgba(255,168,98,' + (0.3 + 0.5 * lift).toFixed(2) + ')';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(S.x - dir.x * 8, S.y + 4, 19 + 4 * Math.sin(now / 190), 0, Math.PI * 2); ctx.stroke();
  }

  /* ---------- 对外接口 ---------- */
  function api() {
    if (!G) return null;
    return { root: G.root, chart: G.C, game: G.game };
  }
  function state() {
    if (!G) return { open: false, state: 'closed' };
    const C = G.C;
    const f = C.floors[Math.max(0, G.floor)];
    return {
      open: true, state: G.over ? 'result' : G.paused ? 'pause' : 'play',
      song: Math.round(G.song || 0), done: G.done, total: C.total, pct: Math.min(100, Math.round(G.done / C.total * 100)),
      score: G.score, combo: G.combo, mult: multOf(G.combo, C.total), maxCombo: G.maxCombo,
      floor: Math.max(0, G.floor), floorNo: f.no, floorName: f.name, mode: f.mode, cmd: f.cmd, stage: f.stage,
      stars: C.starsAt(G.done), rate: G.rate, sound: G.sound,
      result: G.result || null, game: G.gameId, gameName: G.game.name,
      best: best(G.gameId)
    };
  }

  window.FitLight = {
    GAMES: GAMES, LEAD_MS: LEAD_MS, FRACS: FRACS, BEATS_PCT: BEATS_PCT,
    game: game, chart: chart, multOf: multOf, multTiers: multTiers, rating: rating, RATING_TEXT: RATING_TEXT,
    best: best, bestAll: bestAll, saveBest: saveBest, soundOn: soundOn, setSound: setSound
  };
  window.FitLightGame = {
    open: open, close: close, pause: pause, resume: resume, togglePause: togglePause,
    restart: restart, setRate: setRate, toggleSpeed: toggleSpeed, toggleSound: toggleSound,
    jump: jump, seek: seek, state: state, isOpen: function () { return !!G; },
    _debug: function () { return G ? { idx: G.idx, done: G.done, floor: G.floor, lift: G.song >= G.C.leadMs ? currentLift(G.song, performance.now()) : 0 } : null; }
  };
})();
