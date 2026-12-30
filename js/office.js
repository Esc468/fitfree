/* ============================================================
   自在练 FitFree · 办公室轻健身（久坐族）
   - SESSIONS：把原来 7 分钟整套的「办公室久坐轻练」拆成 11 个
     1–2 分钟就能做完的独立小锻炼（坐姿动作定义见 js/data.js）
   - 「牛马一分钟 · 工位跟练」节奏游戏的谱面 / 判定 / 最佳成绩
     （界面与引擎见 js/office-game.js）
   ============================================================ */
(function () {
  'use strict';

  const BEST_KEY = 'fitfree.v1:officeGameBest';
  const SOUND_KEY = 'fitfree.v1:officeGameSound';

  /* 节奏游戏参数：100 拍 × 0.9 秒 ≈ 90 秒；±110ms 完美，±230ms 命中 */
  const BEAT_MS = 900;
  const LEAD_MS = 2400;
  const WINDOW_MS = 230;
  const PERFECT_MS = 110;
  const TOTAL_BEATS = 100;

  const CATS = [
    { key: 'all', label: '全部' },
    { key: 'pump', label: '泵血循环' },
    { key: 'core', label: '核心臀腿' },
    { key: 'back', label: '肩背体态' },
    { key: 'stretch', label: '拉伸放松' }
  ];

  /* 每个小锻炼都 ≤ 2 分钟：items 与跟练播放器队列同构（{ex,sec} 动作秒数 / {rest:秒} 休息） */
  const SESSIONS = [
    {
      id: 'og-toe', name: '勾脚泵血', cat: 'pump', ex: 'seated-toe-raise',
      label: '小腿前侧 · 胫骨前肌',
      tip: '脚跟始终贴地，脚尖用力上勾，顶端停 1 秒；勾 1 秒、放 2 秒最稳。',
      items: [{ ex: 'seated-toe-raise', sec: 35 }, { rest: 5 }, { ex: 'seated-toe-raise', sec: 20 }]
    },
    {
      id: 'og-heel', name: '提踵泵血', cat: 'pump', ex: 'seated-heel-raise',
      label: '小腿后侧 · 小腿三头肌',
      tip: '前脚掌压地，脚跟尽量抬高，顶端停 1 秒再慢慢落下。',
      items: [{ ex: 'seated-heel-raise', sec: 35 }, { rest: 5 }, { ex: 'seated-heel-raise', sec: 20 }]
    },
    {
      id: 'og-flow-leg', name: '下肢循环 · 勾脚 + 提踵', cat: 'pump', ex: 'seated-toe-raise',
      label: '踝泵组合 · 消肿防胀',
      tip: '勾脚和提踵轮着来，像踩缝纫机一样把小腿的血泵回心脏。',
      items: [{ ex: 'seated-toe-raise', sec: 40 }, { rest: 5 }, { ex: 'seated-heel-raise', sec: 40 }, { rest: 5 }, { ex: 'seated-toe-raise', sec: 30 }]
    },
    {
      id: 'og-tuck', name: '坐姿收膝', cat: 'core', ex: 'seated-knee-tuck',
      label: '下腹 · 髂腰肌',
      tip: '含胸卷腹，把膝盖收向胸口；下放时脚不落地，肚子一直绷着。',
      items: [{ ex: 'seated-knee-tuck', sec: 35 }, { rest: 5 }, { ex: 'seated-knee-tuck', sec: 20 }]
    },
    {
      id: 'og-leg', name: '坐姿抬腿', cat: 'core', ex: 'seated-leg-raise',
      label: '大腿前侧 · 股四头肌',
      tip: '一条腿向前伸直抬平、脚尖回勾，顶端停 1 秒；腰背贴住椅背。',
      items: [{ ex: 'seated-leg-raise', sec: 35 }, { rest: 5 }, { ex: 'seated-leg-raise', sec: 20 }]
    },
    {
      id: 'og-hip', name: '坐姿抬臀', cat: 'core', ex: 'seated-hip-lift',
      label: '臀大肌 · 肱三头肌',
      tip: '双手压住椅面，把身体抬离椅面 2–3 厘米，顶端停 3 秒再落回。',
      items: [{ ex: 'seated-hip-lift', sec: 35 }, { rest: 5 }, { ex: 'seated-hip-lift', sec: 20 }]
    },
    {
      id: 'og-squat', name: '坐姿起立', cat: 'core', ex: 'chair-squat',
      label: '臀腿 · 核心',
      tip: '臀部向后坐、轻触椅面就站起，膝盖对准脚尖，尽量不用手撑。',
      items: [{ ex: 'chair-squat', sec: 35 }, { rest: 5 }, { ex: 'chair-squat', sec: 20 }]
    },
    {
      id: 'og-flow-core', name: '腰背回正 · 夹肩胛 + 收膝', cat: 'back', ex: 'seated-scap-squeeze',
      label: '中下斜方 · 菱形肌 + 下腹',
      tip: '前面夹肩胛打开胸口，后面收膝唤醒肚子，久坐的圆肩和塌腰一起救。',
      items: [{ ex: 'seated-scap-squeeze', sec: 40 }, { rest: 5 }, { ex: 'seated-knee-tuck', sec: 40 }, { rest: 5 }, { ex: 'seated-scap-squeeze', sec: 30 }]
    },
    {
      id: 'og-scap', name: '夹肩胛', cat: 'back', ex: 'seated-scap-squeeze',
      label: '中下斜方 · 菱形肌',
      tip: '双臂前平举后屈肘向后拉，把两片肩胛骨夹在一起，顶端停 2 秒。',
      items: [{ ex: 'seated-scap-squeeze', sec: 35 }, { rest: 5 }, { ex: 'seated-scap-squeeze', sec: 20 }]
    },
    {
      id: 'og-flow-glute', name: '臀腿唤醒 · 抬臀 + 起立', cat: 'core', ex: 'seated-hip-lift',
      label: '臀大肌 · 股四头肌',
      tip: '先在椅子上把臀抬起来，再练坐姿起立，臀腿一起热起来。',
      items: [{ ex: 'seated-hip-lift', sec: 40 }, { rest: 5 }, { ex: 'chair-squat', sec: 40 }, { rest: 5 }, { ex: 'seated-hip-lift', sec: 30 }]
    },
    {
      id: 'og-stretch', name: '腿后侧拉伸', cat: 'stretch', ex: 'seated-hamstring-stretch',
      label: '腘绳肌 · 小腿后侧 · 下背',
      tip: '一条腿向前伸直、脚尖回勾，从髋部往前折；每侧停 20–30 秒，别弓腰。',
      items: [{ ex: 'seated-hamstring-stretch', sec: 40 }, { rest: 5 }, { ex: 'seated-hamstring-stretch', sec: 45 }]
    }
  ];

  function byId(id) {
    for (let i = 0; i < SESSIONS.length; i++) if (SESSIONS[i].id === id) return SESSIONS[i];
    return null;
  }
  function list(cat) {
    if (!cat || cat === 'all') return SESSIONS.slice();
    return SESSIONS.filter(function (s) { return s.cat === cat; });
  }
  /** 总秒数（含动作之间的小休息）：60 / 90 / 120 */
  function totalSec(s) {
    if (typeof s === 'number') return s;
    if (!s || !s.items) return 0;
    let t = 0;
    s.items.forEach(function (it) { t += (it.rest != null ? it.rest : (it.sec || 0)); });
    return t;
  }
  function durLabel(s) {
    const sec = totalSec(s);
    const m = Math.floor(sec / 60), r = sec % 60;
    return r ? m + ' 分 ' + r + ' 秒' : m + ' 分钟';
  }
  /** 这个小锻炼用到的动作 id（去重，按出现顺序） */
  function exList(s) {
    const out = [];
    (s && s.items || []).forEach(function (it) {
      if (it.ex && out.indexOf(it.ex) < 0) out.push(it.ex);
    });
    return out;
  }

  /* ================= 「牛马一分钟 · 工位跟练」多个小游戏 =================
     pump   勾脚泵血   —— 坐在工位把小腿前侧泵醒
     heel   提踵泵血   —— 前脚掌压地、脚跟抬起，泵小腿后侧
     tuck   坐姿收膝   —— 双膝收向胸口，唤醒下腹
     scap   夹肩胛     —— 双臂后拉夹紧肩胛，救圆肩驼背
     stretch 腿后侧拉伸 —— 左右腿轮流前伸回勾，慢慢拉
     每个游戏都是 100 拍、三段段位（24 全双押 + 36 左右交替 + 40 变奏），
     只是节奏速度 / 变奏谱 / 口令 / 段位 / 插画 / 目标不同。 */
  const SEGMENTS = [
    { no: '01', key: 'sync', name: '双脚同步', rank: '双脚开工', cue: '双脚一起勾：两侧同时到线，一起点下去', from: 0, to: 24 },
    { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流勾脚', from: 24, to: 60 },
    { no: '03', key: 'mix', name: '变奏挑战', rank: '变奏冲刺', cue: '双押、连勾都来了，盯住落点别抢拍', from: 60, to: 100 }
  ];
  /* 变奏谱：B=双脚同步 / L=左脚 / R=右脚（40 拍） */
  const MIX = [
    'B', 'L', 'R', 'L', 'B', 'R', 'R', 'L',
    'B', 'R', 'L', 'R', 'B', 'L', 'L', 'B',
    'R', 'B', 'L', 'R', 'B', 'R', 'L', 'B',
    'R', 'B', 'L', 'R', 'B', 'L', 'R', 'L',
    'B', 'R', 'L', 'B', 'L', 'R', 'B', 'B'
  ];
  /* 提踵：偏交替 + 少量双押（14 个双押） */
  const MIX_HEEL = [
    'B', 'L', 'R', 'L', 'R', 'B', 'L', 'R',
    'L', 'R', 'B', 'L', 'B', 'R', 'L', 'R',
    'B', 'L', 'R', 'L', 'B', 'R', 'R', 'L',
    'B', 'L', 'R', 'L', 'R', 'B', 'L', 'R',
    'L', 'B', 'R', 'L', 'B', 'R', 'L', 'R'
  ];
  /* 收膝：双押更多、更黏（18 个双押） */
  const MIX_TUCK = [
    'B', 'L', 'R', 'B', 'L', 'R', 'B', 'B',
    'L', 'R', 'B', 'L', 'B', 'R', 'B', 'L',
    'R', 'L', 'B', 'B', 'R', 'L', 'B', 'R',
    'B', 'L', 'R', 'B', 'L', 'L', 'B', 'R',
    'B', 'L', 'R', 'B', 'B', 'L', 'R', 'B'
  ];
  /* 夹肩胛：双押 + 连左右（15 个双押） */
  const MIX_SCAP = [
    'B', 'R', 'L', 'R', 'B', 'L', 'B', 'R',
    'L', 'B', 'R', 'R', 'L', 'B', 'L', 'R',
    'B', 'L', 'B', 'R', 'L', 'B', 'L', 'R',
    'B', 'R', 'L', 'B', 'L', 'B', 'R', 'L',
    'B', 'R', 'L', 'R', 'B', 'L', 'B', 'R'
  ];
  /* 拉伸：慢速、以交替为主（9 个双押） */
  const MIX_STRETCH = [
    'B', 'L', 'R', 'L', 'R', 'L', 'B', 'R',
    'L', 'R', 'L', 'R', 'B', 'L', 'R', 'B',
    'L', 'R', 'L', 'R', 'B', 'L', 'R', 'L',
    'B', 'R', 'L', 'R', 'L', 'R', 'B', 'L',
    'R', 'L', 'B', 'R', 'L', 'R', 'B', 'L'
  ];

  const GAMES = [
    {
      id: 'pump', name: '勾脚泵血', short: '勾脚', tag: '泵血循环', beatMs: 900, mix: MIX,
      hit: '勾', rest: '放下', note: '勾', left: '左脚', right: '右脚', keyHint: '工位勾脚',
      goal: '工位勾脚 100 次',
      desc: '自动跟练：轨道落下的「勾」块到线就跟着勾，大字口令提醒「勾 / 放下」，不用点屏幕。双脚同步 → 左右交替 → 变奏挑战，共 100 拍，坐着就把小腿泵醒。',
      art: 'media/office/og-worker.webp', artAlt: '坐在工位勾脚的上班族插画',
      muscle: { title: '小腿前侧', sub: '侧面 · 胫骨前肌', img: 'media/office/og-calf.webp' },
      segs: SEGMENTS
    },
    {
      id: 'heel', name: '提踵泵血', short: '提踵', tag: '泵血循环', beatMs: 860, mix: MIX_HEEL,
      hit: '踮', rest: '落下', note: '踮', left: '左脚', right: '右脚', keyHint: '工位提踵',
      goal: '工位提踵 100 次',
      desc: '自动跟练：轨道落下的「踮」块到线就跟着踮，口令提醒「踮 / 落下」，不用点屏幕。前脚掌压地、脚跟抬起，节奏比勾脚稍快，一局把小腿后侧泵醒。',
      art: 'media/office/og-heel.webp', artAlt: '坐在工位提踵的上班族插画',
      muscle: { title: '小腿后侧', sub: '背面 · 小腿三头肌', img: 'media/office/og-m-heel.webp' },
      segs: [
        { no: '01', key: 'sync', name: '双脚同步', rank: '脚跟开工', cue: '双脚一起踮：两侧同时到线，一起点下去', from: 0, to: 24 },
        { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流踮脚', from: 24, to: 60 },
        { no: '03', key: 'mix', name: '变奏挑战', rank: '变奏冲刺', cue: '双押、连踮都来了，盯住落点别抢拍', from: 60, to: 100 }
      ]
    },
    {
      id: 'tuck', name: '坐姿收膝', short: '收膝', tag: '核心臀腿', beatMs: 920, mix: MIX_TUCK,
      hit: '收', rest: '放', note: '收', left: '左膝', right: '右膝', keyHint: '坐姿收膝',
      goal: '坐姿收膝 100 次',
      desc: '自动跟练：轨道落下的「收」块到线就跟着收，口令提醒「收 / 放」，不用点屏幕。含胸卷腹、双膝收向胸口，脚不落地，一局把下腹叫醒。',
      art: 'media/office/og-tuck.webp', artAlt: '坐在工位收膝的上班族插画',
      muscle: { title: '下腹 · 髂腰肌', sub: '侧面 · 腹直肌', img: 'media/office/og-m-tuck.webp' },
      segs: [
        { no: '01', key: 'sync', name: '双脚同步', rank: '收膝开工', cue: '双膝一起收：两侧同时到线，一起点下去', from: 0, to: 24 },
        { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流收膝', from: 24, to: 60 },
        { no: '03', key: 'mix', name: '变奏挑战', rank: '变奏冲刺', cue: '双押、连收都来了，盯住落点别抢拍', from: 60, to: 100 }
      ]
    },
    {
      id: 'scap', name: '夹肩胛', short: '夹肩胛', tag: '肩背体态', beatMs: 880, mix: MIX_SCAP,
      hit: '夹', rest: '打开', note: '夹', left: '左肩', right: '右肩', keyHint: '夹肩胛',
      goal: '夹肩胛 100 次',
      desc: '自动跟练：轨道落下的「夹」块到线就跟着夹，口令提醒「夹 / 打开」，不用点屏幕。双臂前平举后屈肘向后拉、夹紧肩胛，一局救回久坐的圆肩驼背。',
      art: 'media/office/og-scap.webp', artAlt: '坐在工位夹肩胛的上班族插画',
      muscle: { title: '肩胛之间', sub: '背面 · 中下斜方 · 菱形肌', img: 'media/office/og-m-scap.webp' },
      segs: [
        { no: '01', key: 'sync', name: '双侧同步', rank: '挺胸开工', cue: '双肩一起夹：两侧同时到线，一起点下去', from: 0, to: 24 },
        { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流向后夹', from: 24, to: 60 },
        { no: '03', key: 'mix', name: '变奏挑战', rank: '变奏冲刺', cue: '双押、连夹都来了，盯住落点别抢拍', from: 60, to: 100 }
      ]
    },
    {
      id: 'stretch', name: '腿后侧拉伸', short: '拉伸', tag: '拉伸放松', beatMs: 1000, mix: MIX_STRETCH,
      hit: '伸', rest: '放松', note: '伸', left: '左腿', right: '右腿', keyHint: '交替前伸',
      goal: '交替前伸 100 次',
      desc: '自动跟练：轨道落下的「伸」块到线就跟着伸，口令提醒「伸 / 放松」，不用点屏幕。左右腿轮流前伸、脚尖回勾，1 秒一拍，跟着呼吸慢慢拉。',
      art: 'media/office/og-stretch.webp', artAlt: '坐在工位做腿后侧拉伸的上班族插画',
      muscle: { title: '大腿后侧', sub: '侧面 · 腘绳肌', img: 'media/office/og-m-stretch.webp' },
      segs: [
        { no: '01', key: 'sync', name: '双侧同步', rank: '拉伸开始', cue: '双腿一起伸：两侧同时到线，一起点下去', from: 0, to: 24 },
        { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流前伸', from: 24, to: 60 },
        { no: '03', key: 'mix', name: '变奏挑战', rank: '呼吸冲刺', cue: '保持呼吸别憋气，慢慢伸到线再放松', from: 60, to: 100 }
      ]
    }
  ];

  function game(id) {
    for (let i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return GAMES[0];
  }

  const CHARTS = {};
  function chart(id) {
    const gm = game(id || 'pump');
    if (CHARTS[gm.id]) return CHARTS[gm.id];
    const seq = [];
    for (let i = 0; i < 24; i++) seq.push('B');                 /* 01 双脚同步：24 拍全部双押 */
    for (let i = 0; i < 36; i++) seq.push(i % 2 === 0 ? 'L' : 'R'); /* 02 左右交替：36 拍 */
    gm.mix.forEach(function (c) { seq.push(c); });              /* 03 变奏挑战：40 拍 */
    const beats = seq.map(function (k, i) {
      return {
        i: i, kind: k,
        l: k === 'B' || k === 'L',
        r: k === 'B' || k === 'R',
        t: LEAD_MS + i * gm.beatMs,
        seg: i < 24 ? 0 : i < 60 ? 1 : 2
      };
    });
    CHARTS[gm.id] = {
      game: gm.id, beats: beats, total: beats.length, beatMs: gm.beatMs, leadMs: LEAD_MS,
      windowMs: WINDOW_MS, perfectMs: PERFECT_MS,
      endAt: LEAD_MS + beats.length * gm.beatMs + 500,
      segments: gm.segs.map(function (s) {
        return { no: s.no, key: s.key, name: s.name, rank: s.rank, cue: s.cue, from: s.from, to: s.to, len: s.to - s.from };
      })
    };
    return CHARTS[gm.id];
  }

  /** 按下时刻与拍点的差值 → 判定档位（null 表示没踩在窗口内） */
  function judge(dt) {
    const a = Math.abs(dt);
    if (a <= PERFECT_MS) return 'perfect';
    if (a <= WINDOW_MS) return 'good';
    return null;
  }

  const GRADE_ORDER = { D: 0, C: 1, B: 2, A: 3, S: 4 };
  const RATING_TEXT = {
    S: '稳得像节拍器，工位之王就是你',
    A: '状态在线，腿脚很跟得上',
    B: '不错，再跟两遍就顺了',
    C: '有点跟不上？试试「慢练」再来一遍',
    D: '别急，跟着拍子慢慢勾，先把节奏踩稳'
  };
  /** 评级：命中拍数 + 完美拍数（满分 100 拍） */
  function rating(r) {
    const hit = Number(r && r.score) || 0, perf = Number(r && r.perfect) || 0;
    if (hit >= 98 && perf >= 85) return 'S';
    if (hit >= 90) return 'A';
    if (hit >= 76) return 'B';
    if (hit >= 56) return 'C';
    return 'D';
  }
  function gradeBetter(a, b) {
    return (GRADE_ORDER[a] || 0) > (GRADE_ORDER[b] || 0);
  }

  /* ================= 最佳成绩 / 音效开关（本机） =================
     默认「勾脚泵血」仍存 BEST_KEY（老版本记录自动沿用），其余小游戏存 BEST_KEY + ':' + id */
  function bestKey(id) {
    const gm = game(id || 'pump');
    return gm.id === 'pump' ? BEST_KEY : BEST_KEY + ':' + gm.id;
  }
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
    const better = !prev || r.score > prev.score || (r.score === prev.score && (r.perfect || 0) > (prev.perfect || 0));
    if (!better) return false;
    const rec = {
      score: r.score || 0, perfect: r.perfect || 0, maxCombo: r.maxCombo || 0,
      grade: r.grade || rating(r), at: Date.now()
    };
    try { localStorage.setItem(bestKey(id || r.game), JSON.stringify(rec)); } catch (e) { /* ignore */ }
    return true;
  }
  function soundOn() {
    try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch (e) { return true; }
  }
  function setSound(on) {
    try { localStorage.setItem(SOUND_KEY, on === false ? '0' : '1'); } catch (e) { /* ignore */ }
  }

  window.FitOffice = {
    CATS: CATS, SESSIONS: SESSIONS, TOTAL_BEATS: TOTAL_BEATS, GAMES: GAMES,
    BEAT_MS: BEAT_MS, LEAD_MS: LEAD_MS, WINDOW_MS: WINDOW_MS, PERFECT_MS: PERFECT_MS,
    byId: byId, list: list, totalSec: totalSec, durLabel: durLabel, exList: exList,
    game: game, chart: chart, judge: judge, rating: rating, gradeBetter: gradeBetter, RATING_TEXT: RATING_TEXT,
    best: best, bestAll: bestAll, saveBest: saveBest, soundOn: soundOn, setSound: setSound
  };
})();
