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

  /* ================= 「牛马一分钟 · 工位跟练」谱面 ================= */
  const SEGMENTS = [
    { no: '01', key: 'sync', name: '双脚同步', rank: '双脚开工', cue: '双脚一起勾：两侧同时到线，一起点下去', from: 0, to: 24 },
    { no: '02', key: 'alt', name: '左右交替', rank: '左右开弓', cue: '看左右轨道，轮流勾脚', from: 24, to: 60 },
    { no: '03', key: 'mix', name: '变奏挑战', rank: '变奏冲刺', cue: '双押、连勾都来了，盯住落点别抢拍', from: 60, to: 100 }
  ];
  /* 第 3 段变奏谱：B=双脚同步 / L=左脚 / R=右脚（共 40 拍，14 个双押 + 26 个单侧） */
  const MIX = [
    'B', 'L', 'R', 'L', 'B', 'R', 'R', 'L',
    'B', 'R', 'L', 'R', 'B', 'L', 'L', 'B',
    'R', 'B', 'L', 'R', 'B', 'R', 'L', 'B',
    'R', 'B', 'L', 'R', 'B', 'L', 'R', 'L',
    'B', 'R', 'L', 'B', 'L', 'R', 'B', 'B'
  ];

  let CHART = null;
  function chart() {
    if (CHART) return CHART;
    const seq = [];
    for (let i = 0; i < 24; i++) seq.push('B');                 /* 01 双脚同步：24 拍全部双押 */
    for (let i = 0; i < 36; i++) seq.push(i % 2 === 0 ? 'L' : 'R'); /* 02 左右交替：36 拍 */
    MIX.forEach(function (c) { seq.push(c); });                 /* 03 变奏挑战：40 拍 */
    const beats = seq.map(function (k, i) {
      return {
        i: i, kind: k,
        l: k === 'B' || k === 'L',
        r: k === 'B' || k === 'R',
        t: LEAD_MS + i * BEAT_MS,
        seg: i < 24 ? 0 : i < 60 ? 1 : 2
      };
    });
    CHART = {
      beats: beats, total: beats.length, beatMs: BEAT_MS, leadMs: LEAD_MS,
      windowMs: WINDOW_MS, perfectMs: PERFECT_MS,
      endAt: LEAD_MS + beats.length * BEAT_MS + 500,
      segments: SEGMENTS.map(function (s) {
        return { no: s.no, key: s.key, name: s.name, rank: s.rank, cue: s.cue, from: s.from, to: s.to, len: s.to - s.from };
      })
    };
    return CHART;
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

  /* ================= 最佳成绩 / 音效开关（本机） ================= */
  function best() {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      if (!raw) return null;
      const b = JSON.parse(raw);
      if (!b || typeof b.score !== 'number') return null;
      return b;
    } catch (e) { return null; }
  }
  function saveBest(r) {
    if (!r) return false;
    const prev = best();
    const better = !prev || r.score > prev.score || (r.score === prev.score && (r.perfect || 0) > (prev.perfect || 0));
    if (!better) return false;
    const rec = {
      score: r.score || 0, perfect: r.perfect || 0, maxCombo: r.maxCombo || 0,
      grade: r.grade || rating(r), at: Date.now()
    };
    try { localStorage.setItem(BEST_KEY, JSON.stringify(rec)); } catch (e) { /* ignore */ }
    return true;
  }
  function soundOn() {
    try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch (e) { return true; }
  }
  function setSound(on) {
    try { localStorage.setItem(SOUND_KEY, on === false ? '0' : '1'); } catch (e) { /* ignore */ }
  }

  window.FitOffice = {
    CATS: CATS, SESSIONS: SESSIONS, TOTAL_BEATS: TOTAL_BEATS,
    BEAT_MS: BEAT_MS, LEAD_MS: LEAD_MS, WINDOW_MS: WINDOW_MS, PERFECT_MS: PERFECT_MS,
    byId: byId, list: list, totalSec: totalSec, durLabel: durLabel, exList: exList,
    chart: chart, judge: judge, rating: rating, gradeBetter: gradeBetter, RATING_TEXT: RATING_TEXT,
    best: best, saveBest: saveBest, soundOn: soundOn, setSound: setSound
  };
})();
