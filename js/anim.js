/* ============================================================
   自在练 FitFree · 动态指导引擎 5.0（纯 SVG + 原生 JS，无外部依赖）
   ------------------------------------------------------------
   v5 推倒重做要点：
   · 看得懂发力点：在骨架对应肌群上叠加「发力热区」（主动肌亮橙脉冲 +
     协同肌柔光），呼气 / 发力峰值时热区变亮变粗；舞台左下角显示
     「发力点 · 胸大肌 / 协同 肱三头肌」标签，下方给出「发力顺序」。
   · 自动切换视角：默认按 侧视 → 斜侧 → 特写（推近发力区）→ 正面 / 后侧
     → 仰视 / 斜俯 →（贴地动作）俯视 循环轮换，相机角度平滑过渡；
     训练时不用碰手机。手动点任意视角按钮会锁定到该视角并从它继续轮换。
   · 运动方向大箭头 + 活动关节脉冲环 + 身体直线参考 + 运动残影。
   · 每个动作由「姿势 + 时间轴帧」描述（anim-data.js），引擎负责关键帧插值、
     逐帧绘制、阶段字幕、呼吸提示、次数计数、步进定格、倍速、暂停。
   ============================================================ */
(function () {
  'use strict';

  const RAD = Math.PI / 180;
  const B = {
    torso: 50, neck: 14, headR: 12,
    upper: 26, fore: 24, hand: 6,
    thigh: 42, shin: 42, foot: 13
  };
  const DEFAULTS = [-90, -92, -90, -92, -90, -88];
  const ANG_IDX = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const rad = (d) => d * RAD;
  const fx = (n) => Math.round(n * 10) / 10;

  /* ---------------- 配重标识：从动作数据里取建议配重 / 阻力等级 ---------------- */
  function loadOf(id) {
    if (typeof EXERCISES === 'undefined' || !EXERCISES) return null;
    for (let i = 0; i < EXERCISES.length; i++) {
      if (EXERCISES[i].id === id) return EXERCISES[i].load || null;
    }
    return null;
  }
  function loadText(ld) {
    if (!ld) return '';
    if (ld.level) return '阻力 ' + ld.level + ' · ' + ld.lb + ' 磅';
    if (ld.kg != null) return '配重 ' + ld.kg + ' kg';
    return '';
  }
  function loadClass(ld) {
    if (!ld) return '';
    if (ld.level === '轻') return 'lv-light';
    if (ld.level === '重') return 'lv-heavy';
    if (ld.level === '中') return 'lv-mid';
    return 'lv-kg';
  }

  /* ---------------- 两段骨骼 IK：返回 [近端角度, 远端角度]（度） ---------------- */
  function ik2(rx, ry, tx, ty, l1, l2, k) {
    let dx = tx - rx, dy = ty - ry;
    let d = Math.hypot(dx, dy);
    if (d < 0.01) { d = 0.01; dx = 0.01; dy = 0; }
    const base = Math.atan2(-dy, dx);
    d = clamp(d, Math.abs(l1 - l2) + 0.6, l1 + l2 - 0.3);
    const ex = rx + Math.cos(base) * d, ey = ry - Math.sin(base) * d;
    const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const A = Math.acos(cosA);
    const a0 = base + (k >= 0 ? A : -A);
    const jx = rx + l1 * Math.cos(a0), jy = ry - l1 * Math.sin(a0);
    const a1 = Math.atan2(-(ey - jy), ex - jx);
    return [a0 / RAD, a1 / RAD];
  }

  /* ---------------- 姿势 -> 14 维数值向量 ---------------- */
  function resolve(raw) {
    const p = raw && raw.p ? raw.p : [160, 120];
    const t = num(raw.t, 90);
    const hd = num(raw.hd, t);
    const sx = p[0] + B.torso * Math.cos(rad(t));
    const sy = p[1] - B.torso * Math.sin(rad(t));
    let armN, armF, legN, legF;
    if (raw.ha) armN = ik2(sx, sy, raw.ha[0], raw.ha[1], B.upper, B.fore, num(raw.hk, -1));
    else armN = raw.a || [DEFAULTS[0], DEFAULTS[1]];
    if (raw.ha2) armF = ik2(sx, sy, raw.ha2[0], raw.ha2[1], B.upper, B.fore, num(raw.hk2, num(raw.hk, -1)));
    else armF = raw.a2 || (raw.a ? armN : [DEFAULTS[2], DEFAULTS[3]]);
    if (raw.la) legN = ik2(p[0], p[1], raw.la[0], raw.la[1], B.thigh, B.shin, num(raw.lk, 1));
    else legN = raw.l || [DEFAULTS[4], DEFAULTS[5]];
    if (raw.la2) legF = ik2(p[0], p[1], raw.la2[0], raw.la2[1], B.thigh, B.shin, num(raw.lk2, num(raw.lk, 1)));
    else legF = raw.l2 || (raw.l ? legN : legN);
    const f = num(raw.f, legN[1] + 90);
    const f2 = raw.f2 != null ? raw.f2 : (raw.f != null ? f : legF[1] + 90);
    return [p[0], p[1], t, hd, armN[0], armN[1], armF[0], armF[1], legN[0], legN[1], legF[0], legF[1], f, f2];
  }

  function lerpPose(a, b, k) {
    const out = new Array(14);
    for (let i = 0; i < 14; i++) {
      if (ANG_IDX.indexOf(i) >= 0) {
        const d = ((b[i] - a[i] + 540) % 360) - 180;
        out[i] = a[i] + d * k;
      } else {
        out[i] = a[i] + (b[i] - a[i]) * k;
      }
    }
    return out;
  }

  /* ---------------- 向量 -> 关节点坐标 ---------------- */
  function points(v) {
    const P = [v[0], v[1]];
    const S = [P[0] + B.torso * Math.cos(rad(v[2])), P[1] - B.torso * Math.sin(rad(v[2]))];
    const H = [S[0] + (B.neck - 4) * Math.cos(rad(v[3])), S[1] - (B.neck - 4) * Math.sin(rad(v[3]))];
    const arm = (a1, a2) => {
      const E = [S[0] + B.upper * Math.cos(rad(a1)), S[1] - B.upper * Math.sin(rad(a1))];
      const W = [E[0] + B.fore * Math.cos(rad(a2)), E[1] - B.fore * Math.sin(rad(a2))];
      const T = [W[0] + B.hand * Math.cos(rad(a2)), W[1] - B.hand * Math.sin(rad(a2))];
      return [S, E, W, T];
    };
    const leg = (a1, a2, fa) => {
      const K = [P[0] + B.thigh * Math.cos(rad(a1)), P[1] - B.thigh * Math.sin(rad(a1))];
      const A = [K[0] + B.shin * Math.cos(rad(a2)), K[1] - B.shin * Math.sin(rad(a2))];
      const T = [A[0] + B.foot * Math.cos(rad(fa)), A[1] - B.foot * Math.sin(rad(fa))];
      return [P, K, A, T];
    };
    return { P, S, H, armN: arm(v[4], v[5]), armF: arm(v[6], v[7]), legN: leg(v[8], v[9], v[12]), legF: leg(v[10], v[11], v[13]) };
  }

  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const toward = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

  /* 重点发力区锚点（镜头特写跟随 / 光晕中心） */
  const FOCUS = {
    chest: (q) => toward(q.P, q.S, 0.74),
    core: (q) => toward(q.P, q.S, 0.32),
    back: (q) => { const c = toward(q.P, q.S, 0.6); return [c[0] - 7, c[1]]; },
    glutes: (q) => [q.P[0] - 3, q.P[1] + 1],
    glute: (q) => [q.P[0] - 3, q.P[1] + 1],
    thigh: (q) => mid(q.legN[0], q.legN[1]),
    ham: (q) => mid(q.legN[0], q.legN[1]),
    calf: (q) => mid(q.legN[1], q.legN[2]),
    shoulder: (q) => q.S,
    arm: (q) => mid(q.armN[0], q.armN[1]),
    forearm: (q) => mid(q.armN[1], q.armN[2]),
    neck: (q) => mid(q.S, q.H),
    upper: (q) => toward(q.P, q.S, 0.55),
    full: (q) => toward(q.P, q.S, 0.5),
    chestArm: (q) => mid(toward(q.P, q.S, 0.76), q.armN[1])
  };

  /* ---------------- 发力热区（贴在骨架上的「肌肉发光带」） ----------------
     把发力点直接画在对应肌群上：每个热区是一条带圆头的粗线段（热区胶囊），
     落在目标肌群的解剖位置；主动肌亮橙脉冲 + 外发光，协同肌柔光。 */
  const ZONES = {
    chest:    (q) => [{ p1: toward(q.P, q.S, 0.58), p2: toward(q.P, q.S, 0.88), w: 23 }],
    core:     (q) => [{ p1: toward(q.P, q.S, 0.13), p2: toward(q.P, q.S, 0.46), w: 20 }],
    back:     (q) => [{ p1: toward(q.P, q.S, 0.40), p2: toward(q.P, q.S, 0.82), w: 21 }],
    glutes:   (q) => [{ p1: toward(q.P, q.S, -0.14), p2: toward(q.P, q.S, 0.05), w: 23 }],
    glute:    (q) => [{ p1: toward(q.P, q.S, -0.14), p2: toward(q.P, q.S, 0.05), w: 23 }],
    thigh:    (q) => [{ p1: toward(q.legN[0], q.legN[1], 0.10), p2: toward(q.legN[0], q.legN[1], 0.88), w: 16 }],
    ham:      (q) => [{ p1: toward(q.legN[0], q.legN[1], 0.12), p2: toward(q.legN[0], q.legN[1], 0.86), w: 16 }],
    calf:     (q) => [{ p1: toward(q.legN[1], q.legN[2], 0.10), p2: toward(q.legN[1], q.legN[2], 0.86), w: 13 }],
    shoulder: (q) => [{ p1: toward(q.S, q.armN[1], 0.0), p2: toward(q.S, q.armN[1], 0.30), w: 15 }],
    arm:      (q) => [{ p1: toward(q.S, q.armN[1], 0.18), p2: toward(q.S, q.armN[1], 0.86), w: 13 }],
    forearm:  (q) => [{ p1: toward(q.armN[1], q.armN[2], 0.15), p2: toward(q.armN[1], q.armN[2], 0.88), w: 11 }],
    neck:     (q) => [{ p1: toward(q.S, q.H, 0.10), p2: toward(q.S, q.H, 0.85), w: 10 }],
    upper:    (q) => [{ p1: toward(q.P, q.S, 0.28), p2: toward(q.P, q.S, 0.86), w: 24 }],
    chestArm: (q) => [{ p1: toward(q.P, q.S, 0.58), p2: toward(q.P, q.S, 0.88), w: 23 }, { p1: toward(q.S, q.armN[1], 0.18), p2: toward(q.S, q.armN[1], 0.86), w: 13 }],
    full:     (q) => [{ p1: toward(q.P, q.S, 0.12), p2: toward(q.P, q.S, 0.9), w: 24 }, { p1: toward(q.P, q.legN[1], 0.12), p2: toward(q.P, q.legN[1], 0.88), w: 15 }]
  };
  /* 肌群名称 -> 热区 key（用于把「协同肌」也标出来） */
  const MUSCLE_ZONE = [
    [/胸/, 'chest'], [/腹|核心/, 'core'], [/背|斜方|菱形|竖脊/, 'back'], [/臀/, 'glutes'],
    [/股四|大腿前|髂腰/, 'thigh'], [/腘绳|大腿后/, 'ham'], [/腓肠|小腿|胫骨/, 'calf'],
    [/三角/, 'shoulder'], [/三头|二头|肱肌|上臂/, 'arm'], [/前臂|屈肌/, 'forearm'], [/颈/, 'neck']
  ];
  function zoneKeyOf(name) {
    const s = String(name || '');
    for (let i = 0; i < MUSCLE_ZONE.length; i++) if (MUSCLE_ZONE[i][0].test(s)) return MUSCLE_ZONE[i][1];
    return '';
  }

  /* 箭头指向的关节 */
  const JOINT = {
    hip: (q) => q.P, shoulder: (q) => q.S, head: (q) => q.H,
    hand: (q) => q.armN[2], elbow: (q) => q.armN[1], wrist: (q) => q.armN[2],
    knee: (q) => q.legN[1], ankle: (q) => q.legN[2], toe: (q) => q.legN[3],
    chest: (q) => toward(q.P, q.S, 0.76), belly: (q) => toward(q.P, q.S, 0.28)
  };

  /* ---------------- 多角度视角 ----------------
     side   侧视：原图（x 为前后、y 为上下）
     front  正面：绕身体竖轴转 62°
     back   后侧：绕身体竖轴转 145°，看肩胛 / 腰背 / 臀部发力
     iso    斜侧：绕身体竖轴转 34°
     low    仰视：俯仰 -30°
     high   斜俯：高位俯拍 24° 并轻微侧转
     top    俯视：绕身体横轴俯拍 46°（仅贴地动作）
     close  特写：镜头推近并跟随发力区
     mirror 对侧：整个舞台水平镜像 */
  const VIEWS = {
    side:   { name: '侧视', tip: '侧面看：动作轨迹、关节角度、身体是否成一条直线' },
    front:  { name: '正面', tip: '转到正面：左右是否对称、双肩双髋是否水平、膝盖有没有内扣' },
    back:   { name: '后侧', tip: '转到后侧 145°：从背后看肩胛是否后收下沉、腰背有没有代偿、臀部有没有夹紧' },
    iso:    { name: '斜侧', tip: '转 34° 斜看：轮廓更立体，看躯干有没有歪、手肘有没有外翻' },
    low:    { name: '仰视', tip: '从下往上看：脚尖与膝盖是否同向、脚跟有没有离地、髋有没有塌' },
    high:   { name: '斜俯', tip: '高位斜俯 24°：从斜上方看整体轮廓、重心落点与身体中线是否对齐' },
    top:    { name: '俯视', tip: '从上方俯看：地面动作看身体是否一条线、肩膀与骨盆有没有扭转' },
    close:  { name: '特写', tip: '镜头推近发力区：盯住亮起的肌肉，看它在哪一拍最胀、哪一拍被拉长' },
    mirror: { name: '对侧', tip: '镜像到另一侧：换边动作看另一侧是否同样稳、幅度是否一致' }
  };
  const VIEW_ORDER = ['side', 'front', 'back', 'iso', 'low', 'high', 'top', 'close', 'mirror'];
  const TOP_OK = ['pushup-knee', 'pushup-standard', 'pushup-wide', 'pushup-diamond', 'plank', 'side-plank', 'dead-bug', 'crunch',
    'leg-raise', 'bird-dog', 'mountain-climber', 'glute-bridge', 'single-leg-bridge',
    'superman', 'ytw-lift', 'table-row', 'cat-cow', 'child-pose'];
  const DEPTH = 15;
  /* 各视角相机：yaw 绕竖轴（左右转），pit 绕横轴（俯仰，负值=仰视），zoom 推近倍数 */
  const VIEW_CAM = {
    side:   { yaw: 0, pit: 0, zoom: 1 },
    front:  { yaw: 62, pit: 0, zoom: 1 },
    back:   { yaw: 145, pit: 0, zoom: 1 },
    iso:    { yaw: 34, pit: 0, zoom: 1 },
    low:    { yaw: 0, pit: -30, zoom: 1 },
    high:   { yaw: 18, pit: 24, zoom: 1 },
    top:    { yaw: 0, pit: 46, zoom: 1 },
    close:  { yaw: 24, pit: 0, zoom: 1.9 },
    mirror: { yaw: 0, pit: 0, zoom: 1 }
  };
  const VIEW_KEY = 'fitfree.v1:demoView';
  const AUTO_STEP = 4.6;          /* 自动切换视角的间隔（秒） */
  let lastView = 'side';
  try {
    const saved = localStorage.getItem(VIEW_KEY);
    if (saved && VIEWS[saved]) lastView = saved;
  } catch (err) { /* 存储不可用时用默认视角 */ }

  function allowsTop(spec) {
    const id = typeof spec === 'string' ? spec : (spec && spec.id);
    return TOP_OK.indexOf(id) > -1;
  }
  function detailOf(id) {
    const k = typeof id === 'string' ? id : (id && id.id);
    return (window.FIT_DETAIL && k && window.FIT_DETAIL[k]) || null;
  }
  function initialView(spec) {
    if (spec && spec.defaultView && VIEWS[spec.defaultView]) return spec.defaultView;
    if (lastView === 'top' && !allowsTop(spec)) return 'side';
    return VIEWS[lastView] ? lastView : 'side';
  }
  /* 自动轮换队列：起始视角 → 斜侧 → 特写（发力区）→ 正面 / 后侧 → 仰视 / 斜俯 →（贴地）俯视 */
  function autoViews(spec) {
    const d = detailOf(spec);
    const ds = d && d.views ? d.views : null;
    const base = (spec && spec.defaultView && VIEWS[spec.defaultView]) ? spec.defaultView : 'side';
    const list = [base, 'iso', 'close'];
    const rest = base === 'front' ? ['back', 'low', 'high'] : ['front', 'back', 'low', 'high'];
    rest.forEach((k) => {
      if (ds && !ds[k]) return;
      if (list.indexOf(k) < 0) list.push(k);
    });
    if (allowsTop(spec) && list.indexOf('top') < 0) list.push('top');
    return list;
  }
  function saveView(v) {
    lastView = v;
    try { localStorage.setItem(VIEW_KEY, v); } catch (err) { /* ignore */ }
  }
  /* 把二维侧视关节点投影到指定相机角度；mirror 交给 SVG 组变换，这里原样返回 */
  function projectCam(q, cam) {
    if (!cam || (!cam.yaw && !cam.pit)) return q;
    const cyw = Math.cos(cam.yaw * RAD), syw = Math.sin(cam.yaw * RAD);
    const cpt = Math.cos(cam.pit * RAD), spt = Math.sin(cam.pit * RAD);
    const cx = (q.P[0] + q.S[0]) / 2, cy = (q.P[1] + q.S[1]) / 2;
    const sc = 1 + 0.06 * Math.min(1, Math.abs(syw));
    const mk = (p, d) => {
      const x = p[0] - cx, y = p[1] - cy, z = d * DEPTH;
      const x1 = x * cyw + z * syw;
      const z1 = -x * syw + z * cyw;
      const y1 = y * cpt + z1 * spt;
      return [cx + x1 * sc, cy + y1];
    };
    const seg2 = (pts, d) => pts.map((pt) => mk(pt, d));
    return {
      P: mk(q.P, 0), S: mk(q.S, 0), H: mk(q.H, 0),
      armN: seg2(q.armN, 1), armF: seg2(q.armF, -1),
      legN: seg2(q.legN, 1), legF: seg2(q.legF, -1)
    };
  }
  function projectPose(q, view) {
    const c = VIEW_CAM[view];
    if (!c || view === 'side' || view === 'mirror') return q;
    return projectCam(q, c);
  }
  function camOf(view) {
    const c = VIEW_CAM[view] || VIEW_CAM.side;
    return { yaw: c.yaw, pit: c.pit, zoom: c.zoom };
  }

  function detailMain(spec) {
    const d = detailOf(spec);
    if (d && d.main) return d.main;
    if (spec && spec.id && typeof EXERCISES !== 'undefined' && EXERCISES) {
      for (let i = 0; i < EXERCISES.length; i++) {
        if (EXERCISES[i].id === spec.id && EXERCISES[i].targets) return String(EXERCISES[i].targets).split(' · ')[0];
      }
    }
    return '';
  }
  function detailSecondary(spec) {
    const d = detailOf(spec);
    const out = [];
    if (d && d.muscles) {
      for (let i = 0; i < d.muscles.length && out.length < 2; i++) {
        if (d.muscles[i].role === '协同肌') out.push(d.muscles[i].name);
      }
    }
    if (!out.length && spec && spec.id && typeof EXERCISES !== 'undefined' && EXERCISES) {
      for (let i = 0; i < EXERCISES.length; i++) {
        if (EXERCISES[i].id === spec.id && EXERCISES[i].targets) {
          const parts = String(EXERCISES[i].targets).split(' · ').slice(1, 3);
          for (let k = 0; k < parts.length; k++) out.push(parts[k]);
          break;
        }
      }
    }
    return out;
  }
  /* 本动作的热区列表：主动肌（focus） + 最多 2 个协同肌 */
  function zoneListFor(spec) {
    const out = [];
    const base = ZONES[spec.focus] ? spec.focus : 'core';
    out.push({ key: base, main: true });
    const d = detailOf(spec);
    if (d && d.muscles) {
      for (let i = 0; i < d.muscles.length && out.length < 3; i++) {
        const m = d.muscles[i];
        if (m.role !== '协同肌') continue;
        const key = zoneKeyOf(m.name);
        if (!key || out.some((z) => z.key === key)) continue;
        out.push({ key: key, main: false, name: m.name });
      }
    }
    return out;
  }

  /* ---------------- 场景道具（静态 SVG） ---------------- */
  const SCENES = {
    mat: '<rect class="sc-mat" x="30" y="189" width="260" height="11" rx="5.5"/>',
    'wall-l': '<rect class="sc-wall" x="18" y="8" width="16" height="188" rx="5"/><path class="sc-tick" d="M34 24l10-8M34 44l10-8M34 64l10-8M34 84l10-8M34 104l10-8M34 124l10-8M34 144l10-8M34 164l10-8"/>',
    'wall-r': '<rect class="sc-wall" x="286" y="8" width="16" height="188" rx="5"/><path class="sc-tick" d="M286 24l-10-8M286 44l-10-8M286 64l-10-8M286 84l-10-8M286 104l-10-8M286 124l-10-8M286 144l-10-8M286 164l-10-8"/>',
    'door-r': '<path class="sc-wall" d="M262 8h46v188h-14V22h-18v174h-14z"/>',
    'chair-l': '<path class="sc-props" d="M22 96h56v10H22zM26 106h8v84h-8zM66 106h8v84h-8zM22 60h8v40h-8zM30 60h30v8H30z"/>',
    'table-hi': '<path class="sc-props" d="M22 66h276v11H22zM36 77h9v110h-9zM275 77h9v110h-9z"/>',
    'table-r': '<path class="sc-props" d="M214 110h92v10h-92zM246 120h8v68h-8zM268 120h8v68h-8z"/>',
    'step-r': '<path class="sc-props" d="M232 168h74v22h-74z"/>',
    'bench-l': '<path class="sc-props" d="M38 148h66v12H38zM46 160h8v30h-8zM84 160h8v30h-8z"/>',
    'office-chair': '<path class="sc-props" d="M60 152h68v9H60zM68 161h8v29h-8zM112 161h8v29h-8zM50 84h10v70h-10zM50 84h36v9H50z"/>',
    'office-desk': '<path class="sc-props" d="M206 82h106v9H206zM214 91h8v99h-8zM296 91h8v99h-8z"/>',
    'post-l': '<path class="sc-props" d="M14 34h14v156H14zM11 33h20v8H11z"/><circle class="sc-hole" cx="21" cy="70" r="2.4"/><circle class="sc-hole" cx="21" cy="106" r="2.4"/><circle class="sc-hole" cx="21" cy="142" r="2.4"/>',
    'post-r': '<path class="sc-props" d="M292 34h14v156h-14zM289 33h20v8h-20z"/><circle class="sc-hole" cx="299" cy="70" r="2.4"/><circle class="sc-hole" cx="299" cy="106" r="2.4"/><circle class="sc-hole" cx="299" cy="142" r="2.4"/>'
  };

  /* ---------------- 时间轴 ---------------- */
  function ease(k, mode) {
    k = clamp(k, 0, 1);
    if (mode === 'out') return 1 - (1 - k) * (1 - k);
    if (mode === 'in') return k * k;
    if (mode === 'linear') return k;
    return k * k * (3 - 2 * k);
  }
  function stateAt(frames, t) {
    const n = frames.length;
    let acc = 0;
    for (let i = 1; i < n; i++) {
      if (t < acc + frames[i].dur) {
        return { from: frames[i - 1].poseV, to: frames[i].poseV, k: ease((t - acc) / frames[i].dur, frames[i].ease), frame: frames[i], p: (t - acc) / frames[i].dur };
      }
      acc += frames[i].dur;
    }
    const f0 = frames[0];
    return { from: frames[n - 1].poseV, to: f0.poseV, k: ease((t - acc) / f0.dur, f0.ease), frame: f0, p: (t - acc) / f0.dur };
  }
  function timeForStep(frames, total, step) {
    let pick = -1, best = -1;
    for (let i = 0; i < frames.length; i++) {
      const s = frames[i].step;
      if (typeof s !== 'number') continue;
      if (s === step) { pick = i; break; }
      if (s < step && s > best) { best = s; pick = i; }
    }
    if (pick < 0) pick = 0;
    if (pick === 0) return total - 0.02;
    let acc = 0;
    for (let i = 1; i <= pick; i++) acc += frames[i].dur;
    return acc - 0.02;
  }

  /* ---------------- 实例管理 ---------------- */
  const list = [];
  let rafId = null, lastTs = 0, uidSeq = 0;

  function specOf(id) {
    if (!window.FIT_ANIM || !Object.prototype.hasOwnProperty.call(window.FIT_ANIM, id)) return null;
    const s = window.FIT_ANIM[id];
    if (s && !s.id) s.id = id;
    return s;
  }
  function normFrames(spec) {
    const frames = (spec.frames || []).map((f) => Object.assign({ dur: 1.2, ease: 'inout' }, f));
    frames.forEach((f) => { if (!(f.dur > 0)) f.dur = 1.2; });
    return frames;
  }
  const JOINT_CLASS = ['far', 'far', 'far', 'far', 'near', 'near', 'near', 'near', 'near', 'near'];

  /* ---------------- 卡片模板 ---------------- */
  function cardHTML(inst) {
    const sp = inst.spec;
    const scenes = (sp.scene || []).map((k) => SCENES[k] || '').join('');
    const uid = 'dg' + inst.uid;
    const ld = loadOf(inst.id);
    const ldTxt = loadText(ld), ldCls = loadClass(ld);
    const bandStops = ld && ld.level === '轻' ? ['#9af3da', '#36c3aa'] : (ld && ld.level === '重' ? ['#ff9e8c', '#e1503f'] : ['#ffd08a', '#ff8d6b']);
    const tips = (sp.tips || []).map((t) => '<li>' + t + '</li>').join('');
    const gHalo = uid + 'hl', gShade = uid + 's';
    const defs = '<defs>' +
      '<linearGradient id="' + uid + 'bd" gradientUnits="userSpaceOnUse" x1="20" y1="40" x2="290" y2="190">' +
        '<stop offset="0" stop-color="' + bandStops[0] + '"/><stop offset="1" stop-color="' + bandStops[1] + '"/></linearGradient>' +
      '<radialGradient id="' + gHalo + '"><stop offset="0" stop-color="currentColor" stop-opacity=".3"/><stop offset=".55" stop-color="currentColor" stop-opacity=".1"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + gShade + '"><stop offset="0" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="' + uid + '" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".95"/><stop offset=".55" stop-color="#ff7a3d" stop-opacity=".55"/><stop offset="1" stop-color="#ff7a3d" stop-opacity="0"/></radialGradient>' +
      '</defs>';
    const deco = '<g class="demo-deco" aria-hidden="true">' +
      '<path class="dc-grid" d="M0 202H320M0 210H320M0 218H320"/>' +
      '<path class="dc-ray" d="M160 190L30 220M160 190L92 220M160 190L228 220M160 190L290 220"/>' +
      '<path class="dc-floor" d="M16 196H304"/>' +
      '<circle class="dc-dot" cx="16" cy="196" r="2"/><circle class="dc-dot" cx="304" cy="196" r="2"/>' +
      '<path class="dc-corner" d="M11 27V11H27M293 11H309V27M11 165V181H27M293 181H309V165"/>' +
      '</g>';
    const joints = JOINT_CLASS.map((c, i) =>
      '<circle class="fig-joint ' + c + '" data-joint="' + i + '" cx="0" cy="0" r="' + (c === 'far' ? 2.7 : 3.3) + '"/>').join('');
    const bandFront = !!(sp.gear === 'band' && sp.band && sp.band.front);
    const bandMarkup = (sp.gear === 'band' && sp.band)
      ? '<circle class="band-anchor far" data-ref="bandAF" cx="' + fx((sp.band.a2 || sp.band.a)[0]) + '" cy="' + fx((sp.band.a2 || sp.band.a)[1]) + '" r="3.6"/>' +
        '<path class="demo-band far" data-ref="bandF" d="" stroke="url(#' + uid + 'bd)"/>' +
        '<circle class="band-anchor" data-ref="bandAN" cx="' + fx(sp.band.a[0]) + '" cy="' + fx(sp.band.a[1]) + '" r="4.2"/>' +
        '<path class="demo-band" data-ref="bandN" d="" stroke="url(#' + uid + 'bd)"/>'
      : '';
    const vkeys = VIEW_ORDER.filter((k) => k !== 'top' || allowsTop(sp));
    const vbtns = vkeys.map((k) =>
      '<button type="button" class="demo-view" data-demo-act="view" data-view="' + k + '" aria-pressed="false">' + VIEWS[k].name + '</button>').join('');
    /* 发力热区（最多 3 个：主动肌 + 2 个协同肌） */
    const heat = inst.zoneList.map((z, i) =>
      '<g class="heat-zone ' + (z.main ? 'main' : 'sec') + '" data-hz="' + i + '">' +
      '<path class="hz-glow" d=""/><path class="hz-core" d=""/>' +
      '<circle class="hz-dot" cx="0" cy="0" r="2.6"/></g>').join('');
    const mainName = detailMain(sp);
    const secNames = detailSecondary(sp);
    const G_VOICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.6h3.1L12 5.7v12.6L7.1 14.4H4z"/><path d="M15.2 9.2a4.2 4.2 0 0 1 0 5.6"/><path d="M17.9 6.6a7.8 7.8 0 0 1 0 10.8"/></svg>';
    const G_AUTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>';
    const voiceBtn = window.FitVoice
      ? '<button type="button" class="demo-tool demo-voice" data-demo-act="voice" aria-label="语音跟读字幕" title="语音跟读字幕" aria-pressed="false">' + G_VOICE + '</button>' : '';
    const d = detailOf(sp);
    return '<div class="demo-topbar"><span class="demo-topbar-title"><i></i>动态指导<em>发力点实时标注</em></span>' +
      '<span class="demo-topbar-right">' +
      (sp.tempo ? '<span class="demo-tempo">' + sp.tempo + '</span>' : '') +
      '<button type="button" class="demo-auto-btn on" data-demo-act="auto" aria-pressed="true" title="自动轮换视角开关" aria-label="自动轮换视角">' + G_AUTO + '<span>自动视角</span></button>' +
      '</span></div>' +
      '<div class="demo-stage" data-view="side">' +
      '<svg class="demo-svg" data-ref="svg" viewBox="0 0 320 220" aria-hidden="true" focusable="false">' +
      defs +
      '<g class="demo-world" data-ref="world">' +
      deco +
      '<g class="demo-scene">' + scenes + '</g>' +
      '<line class="demo-guide" data-ref="guide" x1="0" y1="0" x2="0" y2="0" style="display:none"/>' +
      '<g class="fig-heat" data-ref="heat" aria-hidden="true">' + heat + '</g>' +
      '<circle class="demo-glow" data-ref="glow" cx="0" cy="0" r="34" fill="url(#' + uid + ')"/>' +
      '<circle class="fig-breathe" data-ref="bring" cx="0" cy="0" r="30"/>' +
      '<g class="fig-ring" data-ref="ring" style="display:none"><circle class="fr-1" r="10"/><circle class="fr-2" r="15"/></g>' +
      '<g class="demo-arrow" data-ref="arrowG" style="display:none"><path data-ref="arrow" d=""/><polygon data-ref="arrowHead" points=""/></g>' +
      '<g class="demo-figure">' +
      '<ellipse class="fig-shadow" data-ref="shadow" cx="160" cy="197" rx="46" ry="7" fill="url(#' + gShade + ')"/>' +
      '<g class="fig-trails" aria-hidden="true">' +
        '<path class="fig-trail tr2" data-ref="trail2" d=""/>' +
        '<path class="fig-trail tr1" data-ref="trail1" d=""/>' +
      '</g>' +
      (bandMarkup && !bandFront ? bandMarkup : '') +
      '<path class="demo-far" data-ref="farArm" d=""/>' +
      '<path class="demo-far" data-ref="farLeg" d=""/>' +
      '<path class="fig-wear" data-ref="torsoWear" d=""/>' +
      '<g class="fig-ribs" data-ref="ribs" aria-hidden="true">' +
        '<path d="M-10 -7Q0 -11.5 10 -7"/><path d="M-11.5 -1Q0 -5.5 11.5 -1"/><path d="M-10 5Q0 1 10 5"/>' +
      '</g>' +
      '<path class="demo-torso" data-ref="torso" d=""/>' +
      '<path class="fig-neck" data-ref="neck" d=""/>' +
      '<path class="fig-collar" data-ref="collar" d=""/>' +
      '<path class="demo-near" data-ref="nearLeg" d=""/>' +
      '<path class="demo-near thin" data-ref="nearArm" d=""/>' +
      '<g class="fig-joints">' + joints + '</g>' +
      '<g class="fig-gear" aria-hidden="true">' +
        '<g class="fig-shoe far" data-ref="shoeF"><path class="sk-foot" d="M0 0H13"/></g>' +
        '<g class="fig-shoe near" data-ref="shoeN"><path class="sk-foot" d="M0 0H13"/></g>' +
        '<rect class="fig-shorts" data-ref="shorts" x="-8" y="-9" width="16" height="18" rx="5.5"/>' +
        '<path class="fig-shorts-line" data-ref="shortsLine" d="M-4.5 0H4.5"/>' +
        (sp.gear === 'dumbbell'
          ? '<g class="demo-db far" data-ref="dbF"><rect class="db-bar" x="-1.7" y="-8" width="3.4" height="16" rx="1.2"/><rect class="db-plate" x="-6" y="-10.5" width="12" height="4.6" rx="1.4"/><rect class="db-plate" x="-6" y="5.9" width="12" height="4.6" rx="1.4"/></g>' +
            '<g class="demo-db" data-ref="dbN"><rect class="db-bar" x="-1.7" y="-8" width="3.4" height="16" rx="1.2"/><rect class="db-plate" x="-6" y="-10.5" width="12" height="4.6" rx="1.4"/><rect class="db-plate" x="-6" y="5.9" width="12" height="4.6" rx="1.4"/></g>'
          : '') +
        (bandFront ? bandMarkup : '') +
      '</g>' +
      '<circle class="fig-head-halo" data-ref="headHalo" cx="0" cy="0" r="19" fill="url(#' + gHalo + ')"/>' +
      '<circle class="demo-head" data-ref="head" cx="0" cy="0" r="' + B.headR + '" fill="none" stroke="none"/>' +
      '<g class="fig-face" data-ref="face">' +
        '<path class="sk-head" d="M0 -16.2C8.6 -16.2 15 -10.6 15 -3.4C15 1 13.2 4.4 11 6.8C10.2 10.6 8 14.6 4.2 15.2C3.6 15.6 2 16 0 16C-2 16 -3.6 15.6 -4.2 15.2C-8 14.6 -10.2 10.6 -11 6.8C-13.2 4.4 -15 1 -15 -3.4C-15 -10.6 -8.6 -16.2 0 -16.2Z"/>' +
        '<ellipse class="sk-socket" cx="-5.9" cy="-2.4" rx="4.3" ry="5.1"/>' +
        '<ellipse class="sk-socket" cx="5.9" cy="-2.4" rx="4.3" ry="5.1"/>' +
        '<circle class="sk-glint" cx="-4.7" cy="-1.1" r="1.45"/>' +
        '<circle class="sk-glint" cx="7.1" cy="-1.1" r="1.45"/>' +
        '<path class="sk-nose" d="M0 2.4L-2.7 7.3Q0 8.4 2.7 7.3Z"/>' +
        '<path class="sk-teeth" d="M-5.4 10.6H5.4M-2.7 10.6V13.4M0 10.6V13.6M2.7 10.6V13.4"/>' +
        '<path class="sk-crack" d="M-9.4 -9.8l2.3 2.5-1.7 1.7"/>' +
      '</g></g>' +
      '</g>' +
      '</svg>' +
      '<span class="demo-flag">' + (sp.guide ? '使用教学 · 动态讲解' : (sp.hold ? '动态指导 · 保持' : '动态指导')) + '</span>' +
      (ldTxt ? '<span class="demo-load ' + ldCls + '">' + ldTxt + '</span>' : '') +
      '<span class="demo-auto-pill" data-ref="autoTag">自动视角</span>' +
      (mainName ? '<span class="demo-focus-tag" data-ref="focusTag"><i class="ft-dot"></i><b data-ref="focusMain">发力点 · ' + mainName + '</b><em data-ref="focusSub">' + (secNames.length ? '协同 ' + secNames.join(' · ') : '核心稳定') + '</em></span>' : '') +
      '<span class="demo-count" data-ref="count"></span>' +
      '<span class="demo-phase" data-ref="phase"></span>' +
      '</div>' +
      (mainName ? '<div class="demo-forcebar" data-ref="forceBar">' +
        '<span class="dfb-tag">发力顺序</span>' +
        '<span class="dfb-txt" data-ref="fbOrder">' + (d && d.order ? d.order : '按节奏发力 · 还原时慢慢放回') + '</span>' +
        '<span class="dfb-peak" data-ref="fbPeak">峰值 ' + (d && d.peak ? d.peak : '发力最胀的那一拍') + '</span>' +
        '</div>' : '') +
      '<div class="demo-views" role="group" aria-label="示范视角（自动轮换，也可手动切换）">' + vbtns +
      '<span class="demo-viewtip" data-ref="viewtip"></span></div>' +
      '<div class="demo-track"><i data-ref="bar"></i></div>' +
      '<div class="demo-panel">' +
      '<div class="demo-now"><span class="demo-breath" data-ref="breath"></span><div class="demo-text"><b data-ref="label"></b><span data-ref="sub"></span></div></div>' +
      '<div class="demo-tools">' + voiceBtn +
      '<button type="button" class="demo-tool" data-demo-act="reset" aria-label="从头播放示范" title="从头播放">↺</button>' +
      '<button type="button" class="demo-tool" data-demo-act="speed" aria-label="切换示范速度" title="切换速度">1×</button>' +
      '<button type="button" class="demo-tool demo-tool-main" data-demo-act="toggle" aria-label="暂停示范">' +
      '<svg class="ico-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/></svg>' +
      '<svg class="ico-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.6.6 0 0 0 .92.5l11-6.8a.6.6 0 0 0 0-1L8.92 4.7A.6.6 0 0 0 8 5.2z"/></svg>' +
      '</button></div></div>' +
      (tips ? '<div class="demo-tips"><b>教练提示</b><ul>' + tips + '</ul></div>' : '');
  }

  function mount(el, opts) {
    const id = el.getAttribute('data-demo');
    const spec = specOf(id);
    if (!spec) return null;
    opts = opts || {};
    const frames = normFrames(spec);
    frames.forEach((f) => {
      const raw = spec.poses && spec.poses[f.pose];
      f.poseV = raw ? resolve(raw) : resolve({ p: [160, 120], t: 90 });
    });
    let total = 0;
    frames.forEach((f) => { total += f.dur; });
    const vq = autoViews(spec);
    const iv = initialView(spec);
    const inst = {
      el, id, spec, frames, total, uid: ++uidSeq,
      root: opts.root || null,
      t: 0, reps: 0, holdSec: 0, speed: 1, userPaused: false, forcePaused: false,
      mode: opts.mode || 'card', stepSel: null, refs: {}, lastStep: -1, lastCount: '',
      view: vq.indexOf(iv) >= 0 ? iv : vq[0],
      viewQueue: vq, autoIdx: Math.max(0, vq.indexOf(iv)), autoView: true, autoT: 0,
      cam: camOf(iv), camTo: camOf(iv),
      zoneList: zoneListFor(spec)
    };
    inst.autoIdx = Math.max(0, vq.indexOf(inst.view));
    inst.camTo = camOf(inst.view);
    inst.cam = camOf(inst.view);
    el.classList.add('demo-card');
    if (inst.mode === 'player') el.classList.add('is-player');
    el.innerHTML = cardHTML(inst);
    el.querySelectorAll('[data-ref]').forEach((n) => { inst.refs[n.getAttribute('data-ref')] = n; });
    inst.joints = Array.prototype.slice.call(el.querySelectorAll('[data-joint]'));
    inst.vbtns = Array.prototype.slice.call(el.querySelectorAll('[data-demo-act="view"]'));
    inst.zones = Array.prototype.slice.call(el.querySelectorAll('.heat-zone')).map((g) => ({
      g, glow: g.querySelector('.hz-glow'), core: g.querySelector('.hz-core'), dot: g.querySelector('.hz-dot')
    }));
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) inst.userPaused = true;

    const onClick = (ev) => {
      const btn = ev.target.closest ? ev.target.closest('[data-demo-act]') : null;
      if (!btn) return;
      ev.preventDefault();
      const act = btn.getAttribute('data-demo-act');
      if (act === 'toggle') { inst.userPaused = !inst.userPaused; inst.stepSel = null; if (!inst.userPaused) inst._voiceKey = ''; syncTools(inst); paint(inst, true); }
      else if (act === 'speed') { inst.speed = inst.speed === 1 ? 0.5 : 1; syncTools(inst); }
      else if (act === 'view') { if (inst.autoView) setAuto(inst, false); setView(inst, btn.getAttribute('data-view')); }
      else if (act === 'auto') { setAuto(inst, !inst.autoView); }
      else if (act === 'reset') { inst.t = 0; inst.reps = 0; inst.holdSec = 0; inst.userPaused = false; inst.stepSel = null; inst._voiceKey = ''; inst.autoT = 0; syncTools(inst); paint(inst, true); }
    };
    el.addEventListener('click', onClick);
    inst.cleanup = () => el.removeEventListener('click', onClick);

    syncTools(inst);
    list.push(inst);
    paint(inst, true);
    ensureLoop();
    return inst;
  }

  function setView(inst, view, opts) {
    opts = opts || {};
    if (!VIEWS[view]) return;
    if (view === 'top' && !allowsTop(inst.spec)) view = 'side';
    if (inst.view !== view) {
      inst.view = view;
      inst.camTo = camOf(view);
      if (!opts.auto) saveView(view);
      syncTools(inst);
      try {
        inst.el.dispatchEvent(new CustomEvent('fitfree:demo-view', { bubbles: true, detail: { view: view, id: inst.id, auto: !!opts.auto } }));
      } catch (err) { /* ignore */ }
    }
    inst.autoT = 0;
    const qi = inst.viewQueue.indexOf(view);
    if (qi >= 0) inst.autoIdx = qi;
    paint(inst, true);
  }
  function setAuto(inst, on) {
    inst.autoView = !!on;
    inst.autoT = 0;
    syncTools(inst);
  }
  /* 切换视角：把世界组镜像（其余视角在投影阶段处理） */
  function applyWorld(inst) {
    const w = inst.refs.world;
    if (!w) return;
    if (inst.view === 'mirror') w.setAttribute('transform', 'translate(320 0) scale(-1 1)');
    else w.removeAttribute('transform');
  }

  function syncTools(inst) {
    const tb = inst.el.querySelector('[data-demo-act="toggle"]');
    if (tb) {
      const paused = inst.userPaused || inst.forcePaused;
      tb.classList.toggle('paused', paused);
      tb.setAttribute('aria-label', paused ? '播放示范' : '暂停示范');
    }
    const sb = inst.el.querySelector('[data-demo-act="speed"]');
    if (sb) { sb.textContent = inst.speed + '×'; sb.classList.toggle('on', inst.speed !== 1); }
    const vb = inst.el.querySelector('[data-demo-act="voice"]');
    if (vb && window.FitVoice) {
      const on = !!window.FitVoice.read();
      vb.classList.toggle('on', on);
      vb.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    const ab = inst.el.querySelector('[data-demo-act="auto"]');
    if (ab) {
      ab.classList.toggle('on', !!inst.autoView);
      ab.setAttribute('aria-pressed', inst.autoView ? 'true' : 'false');
      const sp = ab.querySelector('span');
      if (sp) sp.textContent = inst.autoView ? '自动视角' : '手动视角';
    }
    if (inst.vbtns) {
      for (let i = 0; i < inst.vbtns.length; i++) {
        const on = inst.vbtns[i].getAttribute('data-view') === inst.view;
        inst.vbtns[i].classList.toggle('on', on);
        inst.vbtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    const d = detailOf(inst.spec);
    const tip = (d && d.views && d.views[inst.view]) || (VIEWS[inst.view] ? VIEWS[inst.view].tip : '');
    if (inst.refs.viewtip) inst.refs.viewtip.textContent = tip;
    if (inst.refs.autoTag) {
      const idx = Math.max(0, inst.viewQueue.indexOf(inst.view));
      inst.refs.autoTag.textContent = (inst.autoView ? '自动视角 ' + (idx + 1) + '/' + inst.viewQueue.length : '手动视角') + ' · ' + (VIEWS[inst.view] ? VIEWS[inst.view].name : '');
      inst.refs.autoTag.classList.toggle('auto', !!inst.autoView);
    }
    const stage = inst.el.querySelector('.demo-stage');
    if (stage) stage.setAttribute('data-view', inst.view);
  }

  /* ---------------- 绘制 ---------------- */
  const seg = (pts) => pts.map((p, i) => (i ? 'L' : 'M') + fx(p[0]) + ' ' + fx(p[1])).join('');
  const setD = (n, d) => { if (n) n.setAttribute('d', d); };
  function poseAt(inst, t) {
    const T = inst.total || 1;
    const tt = ((t % T) + T) % T;
    const st = stateAt(inst.frames, tt);
    return projectCam(points(lerpPose(st.from, st.to, st.k)), inst.cam);
  }
  const ghostPath = (q) => [seg([q.P, q.S]), seg(q.armN), seg(q.legN), seg(q.armF), seg(q.legF)].join(' ');
  function setShoe(node, leg) {
    if (!node) return;
    const A = leg[2], T = leg[3];
    const a = Math.atan2(T[1] - A[1], T[0] - A[0]) * 180 / Math.PI;
    node.setAttribute('transform', 'translate(' + fx(A[0]) + ' ' + fx(A[1]) + ') rotate(' + fx(a) + ')');
  }
  function placeDb(node, arm) {
    if (!node || !arm) return;
    const W = arm[2], T = arm[3];
    const deg = Math.atan2(T[1] - W[1], T[0] - W[0]) * 180 / Math.PI;
    node.setAttribute('transform', 'translate(' + fx(T[0]) + ' ' + fx(T[1]) + ') rotate(' + fx(deg) + ')');
  }
  function placeBand(node, anchor, arm) {
    if (!node || !anchor || !arm) return;
    const W = arm[2];
    const ax = anchor[0], ay = anchor[1];
    const dx = W[0] - ax, dy = W[1] - ay;
    const len = Math.hypot(dx, dy) || 1;
    const mx = (ax + W[0]) / 2, my = (ay + W[1]) / 2;
    let nx = -dy / len, ny = dx / len;
    if (ny < 0) { nx = -nx; ny = -ny; }
    const bow = Math.min(6.5, 1 + len * 0.028);
    const d = 'M' + fx(ax) + ' ' + fx(ay) + 'Q' + fx(mx + nx * bow) + ' ' + fx(my + ny * bow) + ' ' + fx(W[0]) + ' ' + fx(W[1]);
    if (node._d !== d) { node._d = d; node.setAttribute('d', d); }
  }

  /* 热区几何：把一条热区定义展开成带圆头的路径（多段则拼接） */
  function zonePath(key, q) {
    const fn = ZONES[key] || ZONES.core;
    const shapes = fn(q);
    let d = '', w = 0;
    for (let i = 0; i < shapes.length; i++) {
      const s = shapes[i];
      d += 'M' + fx(s.p1[0]) + ' ' + fx(s.p1[1]) + 'L' + fx(s.p2[0]) + ' ' + fx(s.p2[1]);
      if (s.w > w) w = s.w;
    }
    return { d: d, w: w, c: shapes[0] ? mid(shapes[0].p1, shapes[0].p2) : [0, 0] };
  }

  function paint(inst, force, dt) {
    const st = stateAt(inst.frames, inst.t);
    const v = lerpPose(st.from, st.to, st.k);
    /* 相机插值：自动 / 手动切视角时平滑过渡，不硬切 */
    const cam = inst.cam, to = inst.camTo;
    if (force) { cam.yaw = to.yaw; cam.pit = to.pit; cam.zoom = to.zoom; }
    else if (dt) {
      const k = 1 - Math.exp(-dt * 5.4);
      cam.yaw += (to.yaw - cam.yaw) * k;
      cam.pit += (to.pit - cam.pit) * k;
      cam.zoom += (to.zoom - cam.zoom) * k;
      if (Math.abs(to.yaw - cam.yaw) < 0.06) cam.yaw = to.yaw;
      if (Math.abs(to.pit - cam.pit) < 0.06) cam.pit = to.pit;
      if (Math.abs(to.zoom - cam.zoom) < 0.004) cam.zoom = to.zoom;
    }
    const q = projectCam(points(v), cam);
    const r = inst.refs;
    if (inst._worldView !== inst.view) { inst._worldView = inst.view; applyWorld(inst); }
    /* 特写镜头：viewBox 推近并平滑跟随发力区（其余视角复位为全舞台） */
    if (r.svg) {
      if (cam.zoom > 1.015) {
        const fnF = FOCUS[inst.spec.focus] || FOCUS.core;
        const at = fnF(q);
        const vw = 320 / cam.zoom, vh = 220 / cam.zoom;
        const tx = clamp(at[0] - vw / 2, 0, 320 - vw), ty = clamp(at[1] - vh / 2, 0, 220 - vh);
        if (force || !inst._cam) inst._cam = { x: tx, y: ty };
        else { inst._cam.x += (tx - inst._cam.x) * 0.16; inst._cam.y += (ty - inst._cam.y) * 0.16; }
        const vb = fx(inst._cam.x) + ' ' + fx(inst._cam.y) + ' ' + fx(vw) + ' ' + fx(vh);
        if (inst._vb !== vb) { inst._vb = vb; r.svg.setAttribute('viewBox', vb); r.svg.setAttribute('data-zoom', '1'); }
      } else if (inst._vb) {
        inst._vb = '';
        inst._cam = null;
        r.svg.setAttribute('viewBox', '0 0 320 220');
        r.svg.removeAttribute('data-zoom');
      }
    }
    setD(r.neck, seg([q.S, q.H]));
    setD(r.torsoWear, seg([q.P, q.S]));
    setD(r.torso, seg([q.P, q.S]));
    if (r.collar) {
      const cdx = q.S[0] - q.P[0], cdy = q.S[1] - q.P[1], cl = Math.hypot(cdx, cdy) || 1;
      const ux = cdx / cl, uy = cdy / cl, nx = -uy, ny = ux;
      const ax = q.S[0] + nx * 4.2, ay = q.S[1] + ny * 4.2;
      const bx = q.S[0] - nx * 4.2, by = q.S[1] - ny * 4.2;
      const tx = q.S[0] + ux * 10, ty = q.S[1] + uy * 10;
      setD(r.collar, 'M' + fx(ax) + ' ' + fx(ay) + 'L' + fx(tx) + ' ' + fx(ty) + 'L' + fx(bx) + ' ' + fx(by) + 'Z');
    }
    setD(r.nearArm, seg(q.armN));
    setD(r.farArm, seg(q.armF));
    setD(r.nearLeg, seg(q.legN));
    setD(r.farLeg, seg(q.legF));
    if (r.head) { r.head.setAttribute('cx', fx(q.H[0])); r.head.setAttribute('cy', fx(q.H[1])); }
    if (r.headHalo) { r.headHalo.setAttribute('cx', fx(q.H[0])); r.headHalo.setAttribute('cy', fx(q.H[1])); }
    if (r.face) {
      r.face.setAttribute('transform', 'translate(' + fx(q.H[0]) + ' ' + fx(q.H[1]) + ') rotate(' + fx(90 - v[3]) + ') scale(0.9)');
    }
    if (inst.joints && inst.joints.length) {
      const jp = [q.armF[1], q.armF[2], q.legF[1], q.legF[2],
        q.S, q.armN[1], q.armN[2], q.P, q.legN[1], q.legN[2]];
      for (let i = 0; i < inst.joints.length; i++) {
        const pt = jp[i];
        if (!pt) continue;
        inst.joints[i].setAttribute('cx', fx(pt[0]));
        inst.joints[i].setAttribute('cy', fx(pt[1]));
      }
    }
    if (r.shadow) {
      const xs = [q.P[0], q.S[0], q.H[0], q.legN[2][0], q.legF[2][0], q.armN[2][0]];
      let cx = 0;
      for (let i = 0; i < xs.length; i++) cx += xs[i];
      r.shadow.setAttribute('cx', fx(cx / xs.length));
    }
    /* 运动残影 */
    if (r.trail1) {
      const q1 = poseAt(inst, inst.t - 0.12);
      const q2 = poseAt(inst, inst.t - 0.24);
      setD(r.trail1, ghostPath(q1));
      if (r.trail2) setD(r.trail2, ghostPath(q2));
      const mv = Math.hypot(q.P[0] - q1.P[0], q.P[1] - q1.P[1]) +
        Math.hypot(q.armN[2][0] - q1.armN[2][0], q.armN[2][1] - q1.armN[2][1]);
      r.trail1.style.opacity = String(Math.min(0.22, 0.05 + mv / 80).toFixed(2));
      if (r.trail2) r.trail2.style.opacity = String(Math.min(0.11, 0.02 + mv / 150).toFixed(2));
    }
    setShoe(r.shoeN, q.legN);
    setShoe(r.shoeF, q.legF);
    placeDb(r.dbN, q.armN);
    placeDb(r.dbF, q.armF);
    if (inst.spec.band) {
      placeBand(r.bandN, inst.spec.band.a, q.armN);
      placeBand(r.bandF, inst.spec.band.a2 || inst.spec.band.a, q.armF);
    }
    if (r.shorts) {
      const a = Math.atan2(q.S[1] - q.P[1], q.S[0] - q.P[0]) * 180 / Math.PI;
      const tr = 'translate(' + fx(q.P[0]) + ' ' + fx(q.P[1]) + ') rotate(' + fx(a) + ')';
      r.shorts.setAttribute('transform', tr);
      if (r.shortsLine) r.shortsLine.setAttribute('transform', tr);
    }
    if (r.ribs) {
      const ra = Math.atan2(q.S[1] - q.P[1], q.S[0] - q.P[0]) * 180 / Math.PI + 90;
      const rx = q.P[0] + (q.S[0] - q.P[0]) * 0.6, ry = q.P[1] + (q.S[1] - q.P[1]) * 0.6;
      r.ribs.setAttribute('transform', 'translate(' + fx(rx) + ' ' + fx(ry) + ') rotate(' + fx(ra) + ')');
    }

    /* ===== 发力热区：呼气 / 发力峰值点亮并变粗，吸气 / 还原时回落 ===== */
    const hot = st.frame.breath === '呼' || !!inst.spec.hold;
    const pulse = 0.5 + 0.5 * Math.sin(inst.t * 6.4);
    if (inst.zones && inst.zones.length) {
      for (let i = 0; i < inst.zones.length; i++) {
        const z = inst.zones[i];
        const def = inst.zoneList[i] || { key: 'core', main: i === 0 };
        const geo = zonePath(def.key, q);
        if (z._d !== geo.d) { z._d = geo.d; z.glow.setAttribute('d', geo.d); z.core.setAttribute('d', geo.d); }
        if (z.dot) { z.dot.setAttribute('cx', fx(geo.c[0])); z.dot.setAttribute('cy', fx(geo.c[1])); }
        const main = !!def.main;
        if (main) {
          z.glow.setAttribute('stroke-width', fx(geo.w * (hot ? 1.75 + 0.35 * pulse : 1.35)));
          z.core.setAttribute('stroke-width', fx(geo.w * (hot ? 0.95 : 0.7)));
          z.glow.style.opacity = String(hot ? (0.55 + 0.35 * pulse).toFixed(2) : '0.30');
          z.core.style.opacity = String(hot ? '0.95' : '0.5');
          if (z.dot) z.dot.style.opacity = String(hot ? '1' : '0.45');
        } else {
          z.glow.setAttribute('stroke-width', fx(geo.w * 1.25));
          z.core.setAttribute('stroke-width', fx(geo.w * (hot ? 0.62 : 0.45)));
          z.glow.style.opacity = String(hot ? '0.34' : '0.16');
          z.core.style.opacity = String(hot ? '0.62' : '0.3');
          if (z.dot) z.dot.style.opacity = String(hot ? '0.85' : '0.35');
        }
      }
      inst.el.setAttribute('data-heat', hot ? 'hot' : 'cool');
    }
    if (r.bring) {
      const at = (FOCUS[inst.spec.focus] || FOCUS.core)(q);
      r.bring.setAttribute('cx', fx(at[0]));
      r.bring.setAttribute('cy', fx(at[1]));
      r.bring.setAttribute('r', fx(30 * (1 + 0.09 * Math.sin(inst.t * 2.6))));
    }
    if (r.glow) {
      const fn = FOCUS[inst.spec.focus] || FOCUS.core;
      const at = fn(q);
      const breathe = 1 + 0.09 * Math.sin(inst.t * 2.6);
      const exhale = st.frame.breath === '呼' ? 1.16 : 1;
      r.glow.setAttribute('cx', fx(at[0]));
      r.glow.setAttribute('cy', fx(at[1]));
      r.glow.setAttribute('r', fx(34 * breathe * exhale));
    }

    /* 运动方向大箭头：当前关节位置 -> 目标姿势的同名关节位置 */
    if (r.arrowG) {
      const jf = JOINT[inst.spec.arrow];
      if (jf && st.k < 0.93 && inst.total > 0) {
        const q2 = projectCam(points(st.to), cam);
        const a = jf(q), b = jf(q2);
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const len = Math.hypot(dx, dy);
        if (len > 9) {
          const ux = dx / len, uy = dy / len;
          const s = [a[0] + ux * 13, a[1] + uy * 13];
          const e = [a[0] + ux * (len - 4), a[1] + uy * (len - 4)];
          const hx = a[0] + ux * len, hy = a[1] + uy * len;
          const w = 6.4;
          r.arrow.setAttribute('d', 'M' + fx(s[0]) + ' ' + fx(s[1]) + 'L' + fx(e[0]) + ' ' + fx(e[1]));
          r.arrowHead.setAttribute('points', fx(hx) + ',' + fx(hy) + ' ' + fx(hx - ux * 11 - uy * w) + ',' + fx(hy - uy * 11 + ux * w) + ' ' + fx(hx - ux * 11 + uy * w) + ',' + fx(hy - uy * 11 - ux * w));
          r.arrowG.style.display = '';
          r.arrowG.style.opacity = String(Math.min(1, (1 - st.k) * 2.4).toFixed(2));
        } else r.arrowG.style.display = 'none';
      } else r.arrowG.style.display = 'none';
    }
    /* 活动关节脉冲环（箭头指向的那个关节） */
    if (r.ring) {
      const jf2 = JOINT[inst.spec.arrow];
      const p2 = jf2 ? jf2(q) : null;
      if (p2 && st.k < 0.95) {
        r.ring.style.display = '';
        r.ring.setAttribute('transform', 'translate(' + fx(p2[0]) + ' ' + fx(p2[1]) + ')');
        r.ring.setAttribute('opacity', String(Math.min(1, (1 - st.k) * 1.8).toFixed(2)));
        const c1 = r.ring.querySelector('.fr-1'), c2 = r.ring.querySelector('.fr-2');
        if (c1) c1.setAttribute('r', fx(10 * (1 + 0.22 * pulse)));
        if (c2) c2.setAttribute('r', fx(15 * (0.8 + 0.3 * pulse)));
      } else r.ring.style.display = 'none';
    }

    /* 身体直线参考（平板 / 俯卧撑 / 臀桥）：头 → 肩 → 踝 的连线 */
    if (r.guide && inst.spec.guide === 'body') {
      const a = q.legN[2], b = q.H;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = Math.hypot(dx, dy) || 1;
      const ux = dx / L, uy = dy / L;
      r.guide.style.display = '';
      r.guide.setAttribute('x1', fx(a[0] + ux * 18)); r.guide.setAttribute('y1', fx(a[1] + uy * 18));
      r.guide.setAttribute('x2', fx(b[0] + ux * 20)); r.guide.setAttribute('y2', fx(b[1] + uy * 20));
    } else if (r.guide) r.guide.style.display = 'none';

    if (r.bar) r.bar.style.width = clamp(inst.t / inst.total * 100, 0, 100).toFixed(1) + '%';

    /* 字幕：阶段 + 呼吸 */
    const f = st.frame;
    const key = f.label + '|' + (f.sub || '') + '|' + (f.breath || '');
    if (force || key !== inst._capKey) {
      inst._capKey = key;
      if (r.label) r.label.textContent = f.label || '';
      if (r.sub) r.sub.textContent = f.sub || '';
      if (r.breath) {
        const b = f.breath || '';
        r.breath.className = 'demo-breath' + (b === '吸' ? ' inhale' : b === '呼' ? ' exhale' : ' hold');
        r.breath.textContent = b || '·';
      }
      inst.el.setAttribute('data-breath', f.breath || '');
    }
    /* 语音讲解：字幕换段时通知语音模块 */
    if (window.FitVoice && window.FitVoice.onCaption && inst._voiceKey !== key) {
      inst._voiceKey = key;
      try {
        window.FitVoice.onCaption({ inst: inst, id: inst.id, mode: inst.mode, label: f.label || '', sub: f.sub || '', breath: f.breath || '', paused: !!(inst.userPaused || inst.forcePaused) });
      } catch (err) { /* 语音不可用时不影响示范播放 */ }
    }
    /* 发力点标签：呼气（向心发力）或静态保持时点亮 */
    if (r.focusTag) {
      const isHot = f.breath === '呼' || (!!inst.spec.hold && f.breath !== '吸');
      if (inst._hot !== isHot) { inst._hot = isHot; r.focusTag.classList.toggle('hot', isHot); }
    }

    let cnt;
    if (inst.spec.hold) cnt = '已保持 <b>' + Math.floor(inst.holdSec) + '</b> 秒';
    else cnt = '第 <b>' + (inst.reps + 1) + '</b> 次';
    if (cnt !== inst.lastCount) { inst.lastCount = cnt; if (r.count) r.count.innerHTML = cnt; }

    if (r.phase) {
      const idx = inst.frames.indexOf(st.frame);
      const ph = '阶段 ' + (idx + 1) + ' / ' + inst.frames.length;
      if (ph !== inst._phase) { inst._phase = ph; r.phase.textContent = ph; }
    }

    const step = inst.stepSel != null ? inst.stepSel : (typeof f.step === 'number' ? f.step : null);
    if (step !== inst.lastStep) {
      inst.lastStep = step;
      const scope = inst.root && inst.root.querySelectorAll ? inst.root : document;
      const items = scope.querySelectorAll('.demo-steps li[data-step]');
      items.forEach((li) => {
        li.classList.toggle('on', step != null && Number(li.getAttribute('data-step')) === step);
      });
    }
  }

  /* ---------------- 主循环 ---------------- */
  function ensureLoop() {
    if (rafId == null) { lastTs = 0; rafId = requestAnimationFrame(tick); }
  }
  function tick(ts) {
    rafId = null;
    const dt = lastTs ? Math.min(0.06, (ts - lastTs) / 1000) : 0;
    lastTs = ts;
    for (let i = list.length - 1; i >= 0; i--) {
      const inst = list[i];
      if (inst.userPaused || inst.forcePaused) continue;
      if (inst.spec.hold) inst.holdSec += dt;
      /* 自动轮换视角：训练时不用碰手机，每 AUTO_STEP 秒切到下一个机位（平滑过渡） */
      if (inst.autoView && inst.viewQueue.length > 1) {
        inst.autoT += dt;
        if (inst.autoT >= AUTO_STEP + (inst.speed < 1 ? 1.2 : 0)) {
          inst.autoIdx = (inst.autoIdx + 1) % inst.viewQueue.length;
          setView(inst, inst.viewQueue[inst.autoIdx], { auto: true });
        }
      }
      let t = inst.t + dt * inst.speed;
      while (t >= inst.total) { t -= inst.total; inst.reps++; }
      inst.t = t;
      paint(inst, false, dt);
    }
    if (list.length) rafId = requestAnimationFrame(tick);
  }
  function stopLoop() { if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; } }

  /* ---------------- 对外接口 ---------------- */
  function clearInst(inst) {
    if (inst.cleanup) inst.cleanup();
    if (inst.stepCleanup) inst.stepCleanup();
    if (inst.el) { inst.el.innerHTML = ''; inst.el.classList.remove('demo-card', 'is-player'); inst.el.removeAttribute('data-breath'); inst.el.removeAttribute('data-heat'); }
  }
  function destroyIn(root) {
    for (let i = list.length - 1; i >= 0; i--) {
      const inst = list[i];
      if (root && root.contains && !root.contains(inst.el)) continue;
      clearInst(inst);
      list.splice(i, 1);
    }
    if (!list.length) stopLoop();
    if (root && root.querySelectorAll) {
      root.querySelectorAll('.demo-steps li.on').forEach((li) => li.classList.remove('on'));
    }
  }
  function destroyAll() {
    destroyIn(null);
    document.querySelectorAll('.demo-steps li.on').forEach((li) => li.classList.remove('on'));
  }

  function mountAll(root) {
    destroyIn(root);
    if (!root || !root.querySelectorAll) return [];
    const out = [];
    const els = root.querySelectorAll('[data-demo]');
    els.forEach((el) => {
      const inst = mount(el, { mode: el.getAttribute('data-demo-mode') || 'card', root: root });
      if (inst) out.push(inst);
    });
    const stepsEl = root.querySelector('.demo-steps');
    if (stepsEl && out.length) {
      const inst = out[0];
      const onStep = (ev) => {
        const li = ev.target.closest ? ev.target.closest('li[data-step]') : null;
        if (!li) return;
        ev.preventDefault();
        const k = Number(li.getAttribute('data-step'));
        inst.t = timeForStep(inst.frames, inst.total, k);
        inst.userPaused = true;
        inst.stepSel = k;
        inst.reps = 0;
        syncTools(inst);
        paint(inst, true);
      };
      stepsEl.addEventListener('click', onStep);
      inst.stepCleanup = () => stepsEl.removeEventListener('click', onStep);
    }
    return out;
  }

  function each(id, fn) { list.forEach((i) => { if (!id || i.id === id) fn(i); }); }
  function setViewIn(root, view) {
    if (!root || !root.querySelector) return false;
    let hit = false;
    list.forEach((i) => { if (root.contains(i.el) && VIEWS[view]) { setView(i, view); hit = true; } });
    return hit;
  }
  function currentView(root) {
    let v = '';
    if (root && root.contains) list.forEach((i) => { if (root.contains(i.el)) v = i.view; });
    return v;
  }
  function setAutoIn(root, on) {
    if (!root || !root.contains) return false;
    let hit = false;
    list.forEach((i) => { if (root.contains(i.el)) { setAuto(i, !!on); hit = true; } });
    return hit;
  }
  function isAuto(root) {
    let v = null;
    if (root && root.contains) list.forEach((i) => { if (root.contains(i.el)) v = !!i.autoView; });
    return v;
  }
  function toggle(id) { each(id, (i) => { i.userPaused = !i.userPaused; i.stepSel = null; syncTools(i); paint(i, true); }); }
  function seekStep(id, step) { each(id, (i) => { i.t = timeForStep(i.frames, i.total, step); i.userPaused = true; i.stepSel = step; syncTools(i); paint(i, true); }); }
  function setForcePaused(v) {
    list.forEach((i) => { if (i.mode === 'player') { i.forcePaused = !!v; syncTools(i); } });
  }
  function specs() {
    const all = window.FIT_ANIM || {};
    Object.keys(all).forEach(function (k) { if (all[k] && !all[k].id) all[k].id = k; });
    return all;
  }
  function has(id) { return !!specOf(id); }
  function meta(id) { const s = specOf(id); return s ? { tempo: s.tempo || '', hold: !!s.hold } : null; }
  function refreshTools() { list.forEach((i) => syncTools(i)); }

  window.FitAnim = {
    mount: mount, mountAll: mountAll, destroyAll: destroyAll, destroyIn: destroyIn, toggle: toggle,
    seekStep: seekStep, setForcePaused: setForcePaused, has: has, meta: meta, specs: specs,
    setViewIn: setViewIn, currentView: currentView, setAutoIn: setAutoIn, isAuto: isAuto,
    autoViews: autoViews, zoneListFor: zoneListFor, autoStep: AUTO_STEP,
    views: VIEWS, viewOrder: VIEW_ORDER, allowsTop: allowsTop, refreshTools: refreshTools,
    _resolve: resolve, _points: points, _timeForStep: timeForStep, _project: projectPose
  };
})();
