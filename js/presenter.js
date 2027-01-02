/* ============================================================
   自在练 FitFree · 人物动态讲解方案（window.FitPresenter）
   ------------------------------------------------------------
   五套方案做成可交互 UI：A 镜面小骨教练 / B 剪影节拍带练 /
   C 双影对比纠错 / D 分镜运镜教学 / E 口令驱动教练带练。
   骨架由「姿态参数 + 正向运动学」生成：插值在角度空间进行，
   各段骨骼长度恒定（腿段由髋高反解），天然满足骨骼等长约束。
   phases 数组即分镜表：时长 / 姿态端点 / 缓动 / 口令 / 镜头 / 转场 / 计次。
   ============================================================ */
(function () {
  'use strict';

  var VERSION = '1.0';
  var TORSO = 0.15, NECK = 0.045, HEADR = 0.032, UPPER = 0.085, FORE = 0.08;
  var THIGH = 0.19, SHIN = 0.19, ANKLE = 0.925;

  /* ---------- 姿态参数（角度制极角：0 向右 / 90 向上 / 180 向左 / 270 向下） ---------- */
  var P = {
    K0:      { hipY: .545, torso: 90, head: 90, a1: 270, a2: 270, b1: 270, b2: 270, lean: 0, lift: 0, label: 'K0 站立' },
    K1:      { hipY: .615, torso: 82, head: 88, a1: 352, a2: 356, b1: 350, b2: 354, lean: 0, lift: 0, label: 'K1 半蹲' },
    K2:      { hipY: .685, torso: 66, head: 76, a1: 0, a2: 0, b1: 4, b2: 4, lean: 0, lift: 0, label: 'K2 蹲底' },
    T1:      { hipY: .55, torso: 88, head: 90, a1: 285, a2: 292, b1: 255, b2: 248, lean: 0, lift: 0, label: 'T1 过渡' },
    R0:      { hipY: .555, torso: 88, head: 88, a1: 305, a2: 145, b1: 235, b2: 35, lean: 0, lift: 0, label: 'R0 休息' },
    SWAY_L:  { hipY: .56, torso: 87, head: 84, a1: 265, a2: 270, b1: 275, b2: 280, lean: -.06, lift: 0, label: 'B1 左倾' },
    SWAY_R:  { hipY: .56, torso: 93, head: 96, a1: 275, a2: 280, b1: 265, b2: 270, lean: .06, lift: 0, label: 'B2 右倾' },
    REACH:   { hipY: .54, torso: 92, head: 92, a1: 100, a2: 100, b1: 80, b2: 80, lean: 0, lift: 0, label: '举手过顶' },
    BAL:     { hipY: .545, torso: 90, head: 90, a1: 180, a2: 180, b1: 0, b2: 0, lean: 0, lift: .12, label: '单脚站稳' },
    SWING_L: { hipY: .56, torso: 88, head: 90, a1: 350, a2: 355, b1: 250, b2: 255, lean: 0, lift: 0, label: '左臂前摆' },
    SWING_R: { hipY: .56, torso: 92, head: 90, a1: 250, a2: 255, b1: 350, b2: 355, lean: 0, lift: 0, label: '右臂前摆' }
  };

  /* ---------- 方案数据：phases 即分镜表，可直接供动画分镜使用 ---------- */
  var SH = {
    A: [{ name: '正面 0° · 全景', yaw: 0, zoom: 1 }, { name: '侧面 90° · 全景叠影', yaw: 90, zoom: 1 }],
    B: [{ name: '固定正面中景', yaw: 0, zoom: 1.35 }],
    C: [{ name: '固定正面双栏', yaw: 0, zoom: 1 }],
    D: [
      { name: 'D-1 0° 正面 · 全景', yaw: 0, zoom: 1 },
      { name: 'D-2 90° 侧面 · 全景', yaw: 90, zoom: 1 },
      { name: 'D-3 90° 侧面 · 特写', yaw: 90, zoom: 1.9 },
      { name: 'D-4 90° 侧面 · 全景', yaw: 90, zoom: 1 },
      { name: 'D-5 0° 正面 · 全景', yaw: 0, zoom: 1 },
      { name: 'D-6 0° 正面 · 中景', yaw: 0, zoom: 1.4 }
    ],
    E: [{ name: '教学段 · 固定镜面全景', yaw: 0, zoom: 1 }, { name: '休息段 · 中景', yaw: 0, zoom: 1.35 }]
  };

  var SCHEMES = [
    {
      id: 'mirror', key: 'A', name: '镜面小骨教练', tag: '照着做', scene: '体感反馈',
      role: 'Q 版小骷髅 · 镜面示范', tempo: '4.0s / 次 · 下 2.0 吸 / 停 0.5 / 起 1.2 呼',
      camera: '双镜头：镜面正面 + 侧面重心叠影，0.3s 叠化',
      voice: '精简口令循环，关键字对齐关键帧（下 / 停 / 起）',
      feedback: '完美 +5 闪字、连击倍率、进度条', apply: '体感页 14 项目示范 · 新手跟练 · 电视大屏',
      diff: '标准姿态锚点，节奏固定，用户照着做', mode: 'skeleton', shots: SH.A,
      phases: [
        { d: 2.0, a: 'K0', b: 'K2', ease: 'in', cue: '吸气，臀部向后坐，慢慢下蹲', shot: 0 },
        { d: 0.5, a: 'K2', b: 'K2', cue: '停一拍，膝盖对准脚尖', shot: 0 },
        { d: 1.2, a: 'K2', b: 'K0', ease: 'out', cue: '呼气，脚跟发力站起', shot: 1, trans: 'fade' },
        { d: 0.3, a: 'K0', b: 'K0', cue: '很好，稳住节奏', shot: 1, count: 1 }
      ]
    },
    {
      id: 'tempo', key: 'B', name: '剪影节拍带练', tag: '跟着拍', scene: '体感反馈',
      role: '深色剪影 + 冰青发光关节点', tempo: 'BPM 75 · 800ms 一拍 · 4 拍一循环',
      camera: '单镜固定不切，保持拍点视觉锚',
      voice: '拍前短口令 ≤4 字，逐字点亮',
      feedback: '4 节拍点 + 左右箭头脉冲，命中闪绿 / 落空变灰', apply: '轻健身 4 款 · 节拍摇摆 · 低端机 / 省流',
      diff: '节拍驱动一切，动作裁剪到拍点，跟着拍子做就一定对', mode: 'silhouette', shots: SH.B, bpm: 75,
      phases: [
        { d: .8, a: 'K0', b: 'SWAY_L', ease: 'out', cue: '向左——摆', shot: 0, beat: 'left' },
        { d: .8, a: 'SWAY_L', b: 'K0', ease: 'out', cue: '回中', shot: 0, beat: 'center' },
        { d: .8, a: 'K0', b: 'SWAY_R', ease: 'out', cue: '向右——摆', shot: 0, beat: 'right' },
        { d: .8, a: 'SWAY_R', b: 'K0', ease: 'out', cue: '回中，下一拍', shot: 0, beat: 'center' }
      ]
    },
    {
      id: 'compare', key: 'C', name: '双影对比纠错', tag: '对着改', scene: '体感反馈',
      role: '教练小骷髅 + 用户骨骼影子双栏', tempo: '教练固定 4.0s 循环 + 用户实时流',
      camera: '固定双栏无运镜，信息密度优先',
      voice: '触发式纠错，一句一因（只说最重的偏差）',
      feedback: '对齐度弧 + 关节色阶（绿 / 琥珀 / 珊瑚）+ 纠错摘要', apply: '摄像头进阶自查 · 姿势标准分冲榜',
      diff: '实时对比，把「差在哪」直接标在关节上', mode: 'compare', shots: SH.C,
      phases: [
        { d: 2.0, a: 'K0', b: 'K2', ease: 'in', cue: '对照教练：臀部向后坐', shot: 0 },
        { d: 0.5, a: 'K2', b: 'K2', cue: '注意膝盖角度差', shot: 0 },
        { d: 1.2, a: 'K2', b: 'K0', ease: 'out', cue: '呼气，脚跟发力站起', shot: 0, count: 1 },
        { d: 0.3, a: 'K0', b: 'K0', cue: '保持，就是这个感觉', shot: 0 }
      ]
    },
    {
      id: 'storyboard', key: 'D', name: '分镜运镜教学', tag: '先学会', scene: '教练跟练',
      role: 'Q 版小骷髅 · 多机位重投影', tempo: '0.75x 放慢 · 15s 六镜头两遍制',
      camera: '30° 原则 + 180° 轴线，端点帧硬切，同轴拉回 0.3s 叠化',
      voice: '分镜对应完整讲解段（姿势 → 路径 → 发力 → 呼吸 → 错误）',
      feedback: '特写镜头发力热区放大，镜头信息条实时显示', apply: '87 条动作详解 · 课程开场教学段',
      diff: '放慢两遍 + 六镜头轮换，理解优先', mode: 'skeleton', shots: SH.D,
      phases: [
        { d: 3.0, a: 'K0', b: 'K0', cue: '深蹲，练大腿和臀部。双脚与肩同宽', shot: 0 },
        { d: 3.5, a: 'K0', b: 'K2', ease: 'in', cue: '吸气，臀部向后坐，像坐椅子一样', shot: 1, trans: 'cut' },
        { d: 2.5, a: 'K2', b: 'K2', cue: '注意：膝盖方向对准脚尖，脚跟不要离地', shot: 2, trans: 'cut', focus: 1 },
        { d: 1.5, a: 'K2', b: 'K2', cue: '蹲到大腿接近平行地面，停一拍', shot: 3, trans: 'fade' },
        { d: 3.0, a: 'K2', b: 'K0', ease: 'out', cue: '呼气，脚跟发力站起来，跟我做 3 次', shot: 4, trans: 'cut', count: 1 },
        { d: 1.5, a: 'K0', b: 'T1', cue: '常见错误：弓腰。始终挺直背部', shot: 5, trans: 'cut' }
      ]
    },
    {
      id: 'coach', key: 'E', name: '口令驱动教练带练', tag: '一起练', scene: '教练跟练',
      role: 'Q 版小骷髅 · 口令即关键帧', tempo: '语音逐字回调驱动 · 「下 / 停 / 起 / 休」',
      camera: '三段式：教学段 → 跟练固定镜 → 休息中景',
      voice: '字幕高亮字与关键帧同帧（误差 <50ms）',
      feedback: '跟练进度环、计次闪字、组末庆祝小动作', apply: '15 套课程跟练 · 哑铃 / 拉力绳专课 · 电视大屏',
      diff: '讲解员每念到关键字，角色精确切到对应姿态', mode: 'skeleton', shots: SH.E,
      phases: [
        { d: 2.0, a: 'K0', b: 'K0', cue: '下一个动作：深蹲，双脚与肩同宽', shot: 0, word: '预' },
        { d: 2.0, a: 'K0', b: 'K2', ease: 'in', cue: '下', shot: 0, word: '下' },
        { d: 0.5, a: 'K2', b: 'K2', cue: '停', shot: 0, word: '停' },
        { d: 1.2, a: 'K2', b: 'K0', ease: 'out', cue: '起，脚跟发力', shot: 0, word: '起', count: 1 },
        { d: 1.5, a: 'K0', b: 'R0', cue: '休息一下，甩甩手臂', shot: 1, word: '休', trans: 'fade' },
        { d: 4.8, a: 'R0', b: 'R0', cue: '跟练进度 + 呼吸提示', shot: 1 }
      ]
    }
  ];
  function byId(id) { for (var i = 0; i < SCHEMES.length; i++) if (SCHEMES[i].id === id) return SCHEMES[i]; return SCHEMES[0]; }

  /* ---------- 数学与骨架 ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rad(d) { return d * Math.PI / 180; }
  function ease(t, k) {
    if (k === 'in') return t * t * (3 - 2 * t) * .5 + t * .5;
    if (k === 'out') return t * .5 + (1 - Math.pow(1 - t, 2)) * .5;
    return t;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function mixPose(a, b, t) {
    var o = {};
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) {
      o[k] = typeof a[k] === 'number' ? mix(a[k], b[k], t) : a[k];
    }
    o.label = t < .5 ? a.label : b.label;
    return o;
  }
  /* 正向运动学：角度空间 → 关键点坐标；各段长度恒定，绝不出现肢体缩短 */
  function figure(p, xs) {
    var hip = [.5 - p.lean * .2, p.hipY];
    var sh = [hip[0] + TORSO * Math.cos(rad(p.torso)) + p.lean, hip[1] - TORSO * Math.sin(rad(p.torso))];
    var neck = [sh[0] + NECK * Math.cos(rad(p.head)) + p.lean * .3, sh[1] - NECK * Math.sin(rad(p.head))];
    var head = [neck[0] + .028 * Math.cos(rad(p.head)), neck[1] - .028 * Math.sin(rad(p.head))];
    function arm(a1, a2, dx) {
      var s = [sh[0] + dx * xs, sh[1]];
      var e = [s[0] + UPPER * Math.cos(rad(a1)), s[1] - UPPER * Math.sin(rad(a1))];
      var w = [e[0] + FORE * Math.cos(rad(a2)), e[1] - FORE * Math.sin(rad(a2))];
      return [s, e, w];
    }
    var d = (ANKLE - p.hipY) / 2;
    var reach = Math.sqrt(Math.max(0, THIGH * THIGH - d * d));
    function leg(dx, lift) {
      var hp = [hip[0] + dx * xs, hip[1]];
      var kn = [hip[0] + dx * xs + reach + lift * .3, hip[1] + d - lift];
      var an = [hip[0] + dx * xs, ANKLE - lift];
      return [hp, kn, an];
    }
    return {
      hip: hip, shoulder: sh, neck: neck, head: head,
      armNear: arm(p.a1, p.a2, .028), armFar: arm(p.b1, p.b2, -.028),
      legNear: leg(.035, 0), legFar: leg(-.035, p.lift)
    };
  }
  function camOf(shot) {
    return { xs: .35 + .65 * Math.sin(rad(shot.yaw || 0)), zoom: shot.zoom || 1 };
  }
  function project(q, cm, W, H) {
    var cx = W * .5, cy = H * .55;
    return [cx + (q[0] - .5) * cm.xs * cm.zoom * Math.min(W, H) * .92 + (q[2] || 0),
            cy + (q[1] - .55) * cm.zoom * Math.min(W, H) * .92];
  }
  function cssv(name, fb) {
    try { var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(); return v || fb; }
    catch (e) { return fb; }
  }
  function palette() {
    return {
      accent: cssv('--accent', '#c9ff3d'), accent2: cssv('--accent-2', '#7ee8fa'),
      fg: cssv('--text', '#eef4e8'), dim: cssv('--muted', '#8b9885'),
      line: cssv('--line', 'rgba(255,255,255,.10)'),
      coral: '#ff8d72', amber: '#ffc861', bg: cssv('--bg', '#090b0e')
    };
  }

  /* ---------- 绘制 ---------- */
  function strokePath(ctx, pts, color, w, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke(); ctx.restore();
  }
  function dot(ctx, q, r, color, alpha) {
    ctx.save(); ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.283); ctx.fill(); ctx.restore();
  }
  function drawFigure(ctx, f, cm, W, H, opt) {
    var C = opt.C, mode = opt.mode, alpha = opt.alpha == null ? 1 : opt.alpha;
    var shift = opt.shift || 0;
    function pr(q) { var v = project(q, cm, W, H); return [v[0] + shift, v[1]]; }
    var col = opt.color || (mode === 'silhouette' ? C.accent2 : C.accent);
    var w = clamp(Math.min(W, H) * .014, 2.5, 7) * cm.zoom;
    var near = pr(f.armNear[0]), far = pr(f.armFar[0]);
    var limbs = [
      [pr(f.armNear[0]), pr(f.armNear[1]), pr(f.armNear[2])],
      [pr(f.legNear[0]), pr(f.legNear[1]), pr(f.legNear[2])],
      [pr(f.armFar[0]), pr(f.armFar[1]), pr(f.armFar[2])],
      [pr(f.legFar[0]), pr(f.legFar[1]), pr(f.legFar[2])]
    ];
    if (mode === 'silhouette') {
      ctx.save(); ctx.globalAlpha = alpha * .55; ctx.fillStyle = C.bg;
      ctx.strokeStyle = C.accent2; ctx.lineWidth = w * 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      limbs.forEach(function (pts) { strokePath(ctx, pts, C.accent2, w * 2.6, alpha * .55); });
      strokePath(ctx, [pr(f.hip), pr(f.shoulder)], C.accent2, w * 3.4, alpha * .55);
      ctx.restore();
    } else {
      limbs.forEach(function (pts, i) { strokePath(ctx, pts, col, w * (i > 1 ? .82 : 1), alpha * (i > 1 ? .6 : 1)); });
      strokePath(ctx, [pr(f.hip), pr(f.shoulder)], col, w * 1.25, alpha);
      strokePath(ctx, [pr(f.shoulder), pr(f.neck)], col, w * .9, alpha);
    }
    /* 关节点 */
    var pts = [f.armNear[1], f.armNear[2], f.armFar[1], f.armFar[2], f.legNear[1], f.legNear[2], f.legFar[1], f.legFar[2], f.hip, f.shoulder];
    pts.forEach(function (q) { dot(ctx, pr(q), w * (mode === 'silhouette' ? .52 : .42), mode === 'silhouette' ? C.accent2 : col, alpha); });
    /* 头：Q 版小骷髅眼窝 */
    var h = pr(f.head), hr = w * 1.55;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.fillStyle = mode === 'silhouette' ? C.bg : col;
    ctx.strokeStyle = col; ctx.lineWidth = w * .55;
    ctx.beginPath(); ctx.arc(h[0], h[1], hr, 0, 6.283); ctx.fill();
    if (mode === 'silhouette') ctx.stroke();
    else {
      ctx.fillStyle = C.bg;
      ctx.beginPath(); ctx.arc(h[0] - hr * .36, h[1] - hr * .1, hr * .24, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(h[0] + hr * .36, h[1] - hr * .1, hr * .24, 0, 6.283); ctx.fill();
      ctx.strokeStyle = C.bg; ctx.lineWidth = Math.max(1, hr * .16);
      ctx.beginPath(); ctx.moveTo(h[0] - hr * .3, h[1] + hr * .55); ctx.lineTo(h[0] + hr * .3, h[1] + hr * .55); ctx.stroke();
    }
    ctx.restore();
    /* 偏差关节高亮（方案 C 用户影子） */
    if (opt.badJoints && opt.badJoints.length) {
      opt.badJoints.forEach(function (q) {
        var v = pr(q);
        ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = C.coral; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(v[0], v[1], w * 1.5, 0, 6.283); ctx.stroke(); ctx.restore();
      });
    }
    return { head: h, shoulder: pr(f.shoulder), hip: pr(f.hip), knee: pr(f.legNear[1]), ankle: pr(f.legNear[2]) };
  }
  function drawScene(ctx, W, H, inst, st) {
    var C = inst.C;
    ctx.clearRect(0, 0, W, H);
    /* 地面与网格 */
    var gy = H * .9;
    ctx.save(); ctx.globalAlpha = .6; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
    for (var i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(W * i / 6, H * .08); ctx.lineTo(W * i / 6, gy); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = C.accent; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(W * .04, gy); ctx.lineTo(W * .96, gy); ctx.stroke();
    ctx.restore();
    var cm = camOf(inst.scheme.shots[st.shot] || inst.scheme.shots[0]);
    var alpha = 1, prevCm = null;
    if (inst.xfade && inst.xfade.left > 0) {
      prevCm = camOf(inst.scheme.shots[inst.xfade.from] || inst.scheme.shots[0]);
      alpha = 1 - inst.xfade.left / 300;
    }
    var f = figure(st.pose, cm.xs);
    var marks = null;
    if (prevCm) {
      var f0 = figure(st.pose, prevCm.xs);
      marks = drawFigure(ctx, f0, prevCm, W, H, { C: C, mode: inst.scheme.mode, alpha: 1 - alpha, color: C.accent });
    }
    marks = drawFigure(ctx, f, cm, W, H, { C: C, mode: inst.scheme.mode, alpha: alpha, color: C.accent });
    /* 重心垂线：须落在支撑面内 */
    if (inst.scheme.id !== 'tempo') {
      ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = C.coral; ctx.globalAlpha = .75 * alpha; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(marks.hip[0], marks.hip[1]); ctx.lineTo(marks.hip[0], gy); ctx.stroke();
      ctx.restore();
      dot(ctx, marks.hip, 3.5, C.coral, .9 * alpha);
    }
    /* 方案 C：用户骨骼影子与对齐度偏差关节 */
    if (inst.scheme.mode === 'compare') {
      var px = W * .26;
      var bad = inst.shadow ? [f.legNear[1], f.armNear[1]] : [];
      var uf = inst.shadow ? figure(mixPose(st.pose, P.K0, .12), cm.xs) : f;
      drawFigure(ctx, uf, { xs: cm.xs, zoom: cm.zoom }, W, H,
        { C: C, mode: 'shadow', alpha: .85, color: C.accent2, shift: px, badJoints: bad });
      ctx.save(); ctx.globalAlpha = .5; ctx.strokeStyle = C.line; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(W * .5, H * .06); ctx.lineTo(W * .5, gy); ctx.stroke(); ctx.restore();
    }
    /* 方案 D：特写热区 */
    if (st.focus) {
      ctx.save(); ctx.globalAlpha = .32 * alpha; ctx.fillStyle = C.amber;
      ctx.beginPath(); ctx.arc(marks.knee[0], marks.knee[1], Math.min(W, H) * .16, 0, 6.283); ctx.fill(); ctx.restore();
      dot(ctx, marks.knee, 6, C.amber, .95);
    }
  }

  /* ---------- 时间轴与状态 ---------- */
  function cycleOf(s) { var n = 0; s.phases.forEach(function (p) { n += p.d; }); return n; }
  function phaseAt(inst) {
    var s = inst.scheme, t = inst.time % cycleOf(s), acc = 0, idx = 0, local = 0;
    for (var i = 0; i < s.phases.length; i++) {
      if (t < acc + s.phases[i].d || i === s.phases.length - 1) { idx = i; local = t - acc; break; }
      acc += s.phases[i].d;
    }
    var ph = s.phases[idx], u = clamp(local / ph.d, 0, 1);
    var pose = mixPose(P[ph.a], P[ph.b], ease(u, ph.ease));
    return { idx: idx, local: local, u: u, phase: ph, pose: pose, shot: ph.shot || 0, cue: ph.cue || '', focus: !!ph.focus };
  }
  function flash(inst, text, level) {
    inst.flashText = text; inst.flashLevel = level; inst.flashUntil = inst.now + 1300;
    var el = inst.root.querySelector('#pr-flash');
    if (el) { el.textContent = text; el.className = 'pr-flash show ' + (level || 'l3'); }
  }
  function award(inst) {
    inst.count++; inst.combo++;
    inst.score += Math.round(5 * (1 + Math.min(inst.combo - 1, 4) * .5));
    flash(inst, '完美 +5 · 第 ' + inst.count + ' 次', 'l3');
  }
  function updateDOM(inst, st) {
    var Q = function (id) { return inst.root.querySelector(id); };
    var cue = Q('#pr-cue'), shot = Q('#pr-shot'), prog = Q('#pr-prog-i'), hud = Q('#pr-hud');
    if (cue) {
      var n = Math.max(1, Math.floor(st.cue.length * st.u) + 1);
      cue.innerHTML = '<span class="pr-on">' + esc(st.cue.slice(0, n)) + '</span>' + esc(st.cue.slice(n));
    }
    if (shot) {
      var sh = inst.scheme.shots[st.shot] || inst.scheme.shots[0];
      shot.textContent = (inst.scheme.shots.length > 1 ? '镜头 ' + (st.shot + 1) + '/' + inst.scheme.shots.length + ' · ' : '') + sh.name;
    }
    if (prog) prog.style.width = ((inst.time % cycleOf(inst.scheme)) / cycleOf(inst.scheme) * 100).toFixed(1) + '%';
    if (hud) {
      hud.innerHTML = '<span>循环 <b>' + (Math.floor(inst.time / cycleOf(inst.scheme)) + 1) + '</b></span>' +
        '<span>完成 <b>' + inst.count + '</b> 次</span><span>连击 <b>' + inst.combo + '</b></span>' +
        '<span>得分 <b>' + inst.score + '</b></span>' +
        (inst.scheme.mode === 'compare' ? '<span>对齐度 <b>' + inst.align + '%</b></span>' : '') +
        '<span>当前姿态 <b>' + esc(st.pose.label) + '</b></span>';
    }
    var beats = Q('#pr-beats');
    if (beats) {
      Array.prototype.forEach.call(beats.children, function (b, i) {
        var on = i === st.idx;
        b.className = 'pr-beat' + (on ? ' on' : '') + (inst.beatResult[i] === 'hit' ? ' hit' : inst.beatResult[i] === 'miss' ? ' miss' : '');
      });
    }
    var arrows = Q('#pr-arrows');
    if (arrows) {
      Array.prototype.forEach.call(arrows.children, function (b) {
        b.classList.toggle('target', st.phase.beat === b.getAttribute('data-dir'));
      });
    }
    var align = Q('#pr-align');
    if (align) {
      var v = inst.align;
      align.className = 'pr-align' + (inst.scheme.mode === 'compare' ? ' show' : '');
      align.innerHTML = '<div class="pa-label">对齐度</div><div class="pa-bar"><i style="width:' + v + '%"></i></div><b>' + v + '%</b>' +
        (v < 60 ? '<em>偏差：膝盖再弯深一点</em>' : v < 85 ? '<em>接近了，背挺直</em>' : '<em>保持，就是这个感觉</em>');
    }
    var focus = Q('#pr-focus');
    if (focus) { focus.className = 'pr-focus' + (st.focus ? ' show' : ''); if (st.focus) focus.textContent = '发力热区 · 膝踝'; }
    var si = Q('#pr-shotinfo');
    if (si) {
      si.innerHTML = '<b>分镜表（' + inst.scheme.phases.length + ' 段 / ' + cycleOf(inst.scheme).toFixed(1) + 's 循环）</b>' +
        inst.scheme.phases.map(function (p, i) {
          return '<div class="pr-row' + (i === st.idx ? ' on' : '') + '">' +
            '<span class="pr-no">' + (i + 1) + '</span><span class="pr-dur">' + p.d.toFixed(1) + 's</span>' +
            '<span class="pr-pose">' + p.a + (p.b !== p.a ? ' → ' + p.b : ' 保持') + '</span>' +
            '<span class="pr-cuet">' + esc(p.cue) + '</span>' +
            '<span class="pr-trans">' + (p.trans === 'fade' ? '叠化' : p.trans === 'cut' ? '硬切' : '—') + '</span></div>';
        }).join('');
    }
    if (inst.flashText && inst.now > inst.flashUntil) {
      inst.flashText = '';
      var fl = Q('#pr-flash'); if (fl) { fl.textContent = ''; fl.className = 'pr-flash'; }
    }
    var play = Q('#pr-play'); if (play) play.textContent = inst.playing ? '暂停' : '播放';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function sizeCanvas(inst) {
    var cv = inst.root.querySelector('#pr-canvas'), st = inst.root.querySelector('#pr-stage');
    if (!cv || !st) return;
    var w = st.clientWidth || 600, h = st.clientHeight || 340;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    inst.ctx = cv.getContext('2d'); inst.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    inst.W = w; inst.H = h;
  }

  function step(inst, ms) {
    inst.now += ms;
    if (inst.xfade) { inst.xfade.left -= ms; if (inst.xfade.left <= 0) inst.xfade = null; }
    if (!inst.playing) return;
    var dt = ms / 1000 * inst.speed;
    var prev = phaseAt(inst);
    inst.time += dt;
    var st = phaseAt(inst);
    if (st.idx !== prev.idx) {
      if (st.phase.trans === 'fade') inst.xfade = { from: prev.shot, to: st.shot, left: 300 };
      if (inst.scheme.id === 'tempo') inst.beatResult[st.idx] = '';
      if (st.phase.count) award(inst);
      if (inst.scheme.mode === 'compare') inst.align = inst.shadow ? clamp(58 + Math.round(28 * Math.abs(Math.sin(inst.time * 1.7))), 0, 99) : 92;
    }
    if (inst.scheme.mode === 'compare' && !inst.shadow) inst.align = 92;
    drawScene(inst.ctx, inst.W, inst.H, inst, st);
    updateDOM(inst, st);
    inst.st = st;
  }
  function loop() {
    var inst = INST; if (!inst || !inst.raf) return;
    var t = Date.now(), dt = Math.min(80, t - inst.last); inst.last = t;
    step(inst, dt);
    inst.raf = requestAnimationFrame(loop);
  }

  /* ---------- 界面骨架 ---------- */
  function schemeCards(inst) {
    return SCHEMES.map(function (s) {
      return '<button type="button" class="pr-scheme' + (s.id === inst.scheme.id ? ' on' : '') + '" data-pact="scheme" data-id="' + s.id + '" aria-pressed="' + (s.id === inst.scheme.id) + '">' +
        '<span class="ps-key">' + s.key + '</span><span class="ps-body"><b>' + esc(s.name) + '</b>' +
        '<em>' + esc(s.tag) + ' · ' + esc(s.scene) + '</em><small>' + esc(s.tempo) + '</small></span>' +
        '<span class="ps-go">›</span></button>';
    }).join('');
  }
  function controls(inst) {
    var s = inst.scheme;
    return '<div class="pr-ctl">' +
      '<button type="button" class="btn btn-primary btn-sm" id="pr-play" data-pact="play">' + (inst.playing ? '暂停' : '播放') + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-pact="replay">重播</button>' +
      '<span class="pr-ctl-label">速度</span>' +
      [0.75, 1, 1.25].map(function (v) { return '<button type="button" class="chip' + (inst.speed === v ? ' active' : '') + '" data-pact="speed" data-v="' + v + '">' + v + 'x</button>'; }).join('') +
      '<span class="pr-ctl-label">场景</span>' +
      '<button type="button" class="chip' + (inst.scene === '体感反馈' ? ' active' : '') + '" data-pact="scene" data-v="体感反馈">体感反馈</button>' +
      '<button type="button" class="chip' + (inst.scene === '教练跟练' ? ' active' : '') + '" data-pact="scene" data-v="教练跟练">教练跟练</button>' +
      (s.id === 'compare' ? '<button type="button" class="chip' + (inst.shadow ? ' active' : '') + '" data-pact="shadow">模拟用户影子</button>' : '') +
      (s.id === 'coach' ? '<span class="pr-ctl-label">口令即帧</span>' + ['预', '下', '停', '起', '休'].map(function (w) { return '<button type="button" class="chip" data-pact="word" data-v="' + w + '">' + w + '</button>'; }).join('') : '') +
      '<button type="button" class="btn btn-ghost btn-sm" data-pact="say">播报当前讲解</button>' +
      '</div>';
  }
  function infoCard(inst) {
    var s = inst.scheme;
    return '<div class="pr-info"><div class="pi-head"><b>' + s.key + ' · ' + esc(s.name) + '</b><span class="pill accent">' + esc(s.tag) + '</span></div>' +
      '<div class="pi-grid">' +
      '<div><span>角色形式</span><b>' + esc(s.role) + '</b></div>' +
      '<div><span>动作节奏</span><b>' + esc(s.tempo) + '</b></div>' +
      '<div><span>镜头策略</span><b>' + esc(s.camera) + '</b></div>' +
      '<div><span>讲解配合</span><b>' + esc(s.voice) + '</b></div>' +
      '<div><span>互动反馈</span><b>' + esc(s.feedback) + '</b></div>' +
      '<div><span>适用场景</span><b>' + esc(s.apply) + '</b></div></div>' +
      '<p class="pi-diff">' + esc(s.diff) + '</p></div>';
  }
  function shell(inst) {
    var s = inst.scheme;
    inst.root.innerHTML =
      '<div class="pr-schemes" id="pr-schemes">' + schemeCards(inst) + '</div>' +
      '<div class="pr-main"><div class="pr-left">' +
      '<div class="pr-stage" id="pr-stage">' +
      '<canvas id="pr-canvas" aria-label="人物动态讲解舞台"></canvas>' +
      '<div class="pr-cue" id="pr-cue"></div>' +
      '<div class="pr-shot" id="pr-shot"></div>' +
      '<div class="pr-flash" id="pr-flash"></div>' +
      '<div class="pr-align" id="pr-align"></div>' +
      '<div class="pr-focus" id="pr-focus"></div>' +
      '<div class="pr-beats" id="pr-beats">' + [0, 1, 2, 3].map(function (i) { return '<i class="pr-beat" data-beat="' + i + '"></i>'; }).join('') + '</div>' +
      '<div class="pr-arrows" id="pr-arrows"><button type="button" data-pact="beat" data-dir="left" aria-label="向左摆">‹</button>' +
      '<button type="button" data-pact="beat" data-dir="right" aria-label="向右摆">›</button></div>' +
      '<div class="pr-prog"><i id="pr-prog-i"></i></div>' +
      '</div>' +
      controls(inst) +
      '<div class="pr-hud" id="pr-hud"></div>' +
      '<div class="pr-shotinfo" id="pr-shotinfo"></div>' +
      '</div><div class="pr-right">' + infoCard(inst) +
      '<div class="pr-compare"><b>五套方案差异</b>' + SCHEMES.map(function (x) {
        return '<div class="pc-row' + (x.id === s.id ? ' on' : '') + '"><span>' + x.key + '</span><b>' + esc(x.name) + '</b><em>' + esc(x.tag) + '</em><small>' + esc(x.scene) + '</small></div>';
      }).join('') + '<p>共享同一关键帧库（K0–K3 + T1/R0）、四级反馈体系与镜头衔接规则；课程跟练可嵌套：教学段用 D、轻健身段用 B、摄像头叠加层用 C。</p></div>' +
      '</div></div>';
    inst.root.setAttribute('data-scheme', s.id);
    inst.root.setAttribute('data-mode', s.mode);
    inst.root.setAttribute('data-scene', s.scene);
  }

  function setScheme(inst, id) {
    inst.scheme = byId(id);
    inst.time = 0; inst.lastPhase = -1; inst.xfade = null;
    inst.beatResult = ['', '', '', '']; inst.flashText = '';
    inst.scene = inst.scheme.scene;
    shell(inst);
    sizeCanvas(inst);
    var st = phaseAt(inst);
    drawScene(inst.ctx, inst.W, inst.H, inst, st);
    updateDOM(inst, st);
    inst.st = st;
  }

  function onClick(e) {
    var inst = INST; if (!inst) return;
    var b = e.target && e.target.closest ? e.target.closest('[data-pact]') : null;
    if (!b || !inst.root.contains(b)) return;
    var act = b.getAttribute('data-pact'), v = b.getAttribute('data-v');
    if (act === 'scheme') { setScheme(inst, b.getAttribute('data-id')); return; }
    if (act === 'play') { inst.playing = !inst.playing; var p = inst.root.querySelector('#pr-play'); if (p) p.textContent = inst.playing ? '暂停' : '播放'; return; }
    if (act === 'replay') { inst.time = 0; inst.count = 0; inst.combo = 0; inst.score = 0; inst.playing = true; return; }
    if (act === 'speed') { inst.speed = Number(v) || 1; Array.prototype.forEach.call(inst.root.querySelectorAll('[data-pact="speed"]'), function (x) { x.classList.toggle('active', x === b); }); return; }
    if (act === 'scene') {
      inst.scene = v; inst.root.setAttribute('data-scene', v);
      Array.prototype.forEach.call(inst.root.querySelectorAll('[data-pact="scene"]'), function (x) { x.classList.toggle('active', x === b); });
      var list = SCHEMES.filter(function (s) { return s.scene === v; });
      if (list.length && list.indexOf(inst.scheme) < 0) setScheme(inst, list[0].id);
      return;
    }
    if (act === 'shadow') { inst.shadow = !inst.shadow; b.classList.toggle('active', inst.shadow); inst.align = inst.shadow ? 58 : 92; flash(inst, inst.shadow ? '已叠加用户骨骼影子 · 正在纠错' : '影子已收起', 'l1'); return; }
    if (act === 'beat') {
      var st = inst.st || phaseAt(inst), want = st.phase.beat || 'center';
      var ok = b.getAttribute('data-dir') === want;
      inst.beatResult[st.idx] = ok ? 'hit' : 'miss';
      if (ok) { inst.count++; inst.combo++; inst.score += 5; flash(inst, '踩中拍子！完美 +5', 'l3'); }
      else { inst.combo = 0; flash(inst, '没跟上 · 下一拍继续', 'l1'); }
      return;
    }
    if (act === 'word') {
      var idx = -1;
      inst.scheme.phases.forEach(function (p, i) { if (p.word === v) idx = i; });
      if (idx < 0) return;
      var acc = 0; for (var i = 0; i < idx; i++) acc += inst.scheme.phases[i].d;
      inst.time = acc + .01; inst.playing = true;
      flash(inst, '口令「' + v + '」→ ' + (inst.scheme.phases[idx].b || 'K0') + ' 关键帧', 'l3');
      return;
    }
    if (act === 'say' && window.FitVoice && window.FitVoice.say) {
      var cue = (inst.st && inst.st.cue) || '';
      if (cue) window.FitVoice.say(cue);
      flash(inst, '播报：' + cue, 'l1');
      return;
    }
  }

  var INST = null;
  function mount(root, id) {
    if (INST && INST.root !== root) destroy();
    var inst = {
      root: root, scheme: byId(id || 'mirror'), time: 0, now: 0, speed: 1, playing: true,
      count: 0, combo: 0, score: 0, align: 92, shadow: true, scene: '体感反馈',
      beatResult: ['', '', '', ''], xfade: null, flashText: '', flashUntil: 0,
      last: Date.now(), raf: 0, C: palette(), W: 600, H: 340, ctx: null, st: null
    };
    INST = inst;
    inst.scene = inst.scheme.scene;
    shell(inst);
    sizeCanvas(inst);
    var st = phaseAt(inst);
    drawScene(inst.ctx, inst.W, inst.H, inst, st);
    updateDOM(inst, st);
    inst.st = st;
    inst.onClick = onClick;
    document.addEventListener('click', onClick);
    inst.onResize = function () { if (INST === inst) { sizeCanvas(inst); } };
    window.addEventListener('resize', inst.onResize);
    inst.onTheme = function () { if (INST === inst) inst.C = palette(); };
    try { inst.obs = new MutationObserver(inst.onTheme); inst.obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-clarity', 'data-tv'] }); } catch (e) {}
    inst.raf = requestAnimationFrame(loop);
    return api();
  }
  function destroy() {
    var inst = INST; if (!inst) return;
    if (inst.raf) cancelAnimationFrame(inst.raf);
    document.removeEventListener('click', onClick);
    window.removeEventListener('resize', inst.onResize);
    if (inst.obs) inst.obs.disconnect();
    INST = null;
  }
  function api() {
    return {
      destroy: destroy,
      setScheme: function (id) { if (INST) setScheme(INST, id); },
      step: function (ms) { if (INST) step(INST, ms); },
      getState: function () {
        if (!INST) return null;
        var s = INST.st || phaseAt(INST);
        return {
          scheme: INST.scheme.id, key: INST.scheme.key, playing: INST.playing, speed: INST.speed,
          time: INST.time, cycle: cycleOf(INST.scheme), phase: s.idx, cue: s.cue, shot: s.shot,
          shotName: (INST.scheme.shots[s.shot] || {}).name, pose: s.pose.label,
          count: INST.count, combo: INST.combo, score: INST.score, align: INST.align,
          shadow: INST.shadow, scene: INST.scene, mode: INST.scheme.mode,
          phases: INST.scheme.phases.length, shots: INST.scheme.shots.length,
          flash: INST.flashText
        };
      }
    };
  }
  window.FitPresenter = {
    version: VERSION, SCHEMES: SCHEMES, POSES: P, mount: mount, destroy: destroy,
    state: function () { return api().getState(); }, setScheme: function (id) { return api().setScheme(id); },
    step: function (ms) { return api().step(ms); }, figure: figure, cycleOf: function (s) { return cycleOf(byId(s)); }
  };
})();
