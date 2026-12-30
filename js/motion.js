/* ============================================================
   自在练 FitFree · 体感健身引擎（v4.0）
   - FitMotion.GAMES      体感项目：深蹲 / 开合跳 / 拳击快打 / 高抬腿 / 侧平举
   - FitMotion.Rules      纯逻辑动作判定：COCO-17 关键点 → 次数 / 质量 / 提示
   - FitMotion.createGame 一场体感训练：倒计时 → 计时 → 姿态来源（摄像头 AI 骨骼 / 手机加速度 /
                          节奏点按 / 角色示范）→ 画布角色实时镜像 → 结算
   - 摄像头模式按需从 CDN 加载 TensorFlow.js MoveNet（仅首次需要联网，之后浏览器缓存）；
     其余模式完全离线可用。所有画面只在设备本地处理，不上传任何画面或关键点。
   ============================================================ */
(function () {
  'use strict';

  /* COCO-17 关键点下标 */
  var KP = { nose: 0, lsh: 5, rsh: 6, lel: 7, rel: 8, lwr: 9, rwr: 10, lhip: 11, rhip: 12, lknee: 13, rknee: 14, lank: 15, rank: 16 };

  var GAMES = [
    { id: 'squat', name: '深蹲挑战', rule: 'squat', sec: 40, kcal: 5.5, icon: 'body', target: '蹲起次数',
      desc: '双脚与肩同宽，屈髋屈膝下蹲到大腿接近水平再站起，屏幕里的角色会跟着你一起蹲。',
      tips: ['膝盖跟着脚尖方向，不要内扣', '蹲到大腿接近水平停一拍再起身', '起身时呼气，腰背保持挺直'] },
    { id: 'jack', name: '开合跳燃脂', rule: 'jack', sec: 40, kcal: 8, icon: 'flame', target: '开合次数',
      desc: '跳起时双脚打开、双臂举过头顶，再跳回并拢；适合心肺热身与燃脂。',
      tips: ['前脚掌先着地，膝盖微屈缓冲', '手臂伸直举过头顶', '保持均匀呼吸，不要憋气'] },
    { id: 'jab', name: '拳击快打', rule: 'jab', sec: 40, kcal: 7.5, icon: 'bolt', target: '出拳次数',
      desc: '双手护在下巴两侧，左右交替向前快速出拳，练肩臂与心肺。',
      tips: ['出拳时手臂打直、收回要快', '核心收紧，身体不要大幅晃动', '左右交替，别只打一边'] },
    { id: 'highknee', name: '高抬腿冲刺', rule: 'highknee', sec: 30, kcal: 8.5, icon: 'timer', target: '抬腿次数',
      desc: '原地交替把膝盖抬到髋部高度，节奏越快越燃；角色会跟着你交替抬腿。',
      tips: ['大腿尽量抬到与地面平行', '上身保持直立，不要后仰', '前脚掌落地，保持轻快节奏'] },
    { id: 'lateral', name: '侧平举塑形', rule: 'lateral', sec: 40, kcal: 4.5, icon: 'dumbbell', target: '平举次数',
      desc: '双臂从体侧抬到与肩同高，停一拍再慢慢放下，练肩部线条与体态。',
      tips: ['手肘微屈但不要弯太多', '抬到与肩同高即可，不要耸肩', '放下时控制速度，别甩手臂'] }
  ];

  function gameById(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  /* ---------------- 几何工具 ---------------- */
  function pt(pose, i) {
    if (!pose || !pose[i]) return null;
    var p = pose[i];
    if (p.score !== undefined && p.score < 0.2) return null;
    return p;
  }
  function angle(a, b, c) {
    if (!a || !b || !c) return null;
    var v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
    var d = (v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1);
    return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
  }
  function avg(a, b) { if (a === null || a === undefined) return b === undefined ? null : b; if (b === null || b === undefined) return a; return (a + b) / 2; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ============================================================
     规则引擎：每个规则 = { init(), step(pose, st, now) }
     返回 { count?, quality?, cue?, pct?, lost? }；状态机 + 迟滞阈值 + 防抖
     ============================================================ */
  var RULES = {
    /* 深蹲：站直（膝角 > 150°）↔ 下蹲（膝角 < 122° 进入，< 104° 记「深」） */
    squat: {
      init: function () { return { phase: 'up', last: 0, deep: false }; },
      step: function (pose, st, now) {
        var l = angle(pt(pose, 11), pt(pose, 13), pt(pose, 15));
        var r = angle(pt(pose, 12), pt(pose, 14), pt(pose, 16));
        var k = avg(l, r);
        if (k === null) return { lost: true };
        var out = { pct: clamp((160 - k) / 55, 0, 1) };
        if (st.phase === 'up') {
          if (k < 122) { st.phase = 'down'; st.deep = false; }
          else if (k < 142) out.cue = '再蹲低一点，大腿接近水平';
        } else {
          if (k < 104) st.deep = true;
          if (k > 150) {
            if (now - st.last >= 260) { out.count = 1; out.quality = st.deep ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'up'; st.deep = false;
          } else if (!st.deep) out.cue = '蹲到最低点停一拍';
        }
        return out;
      }
    },
    /* 开合跳：双臂过头 + 双脚打开 = 打开；双臂放下 + 双脚并拢 = 合拢 */
    jack: {
      init: function () { return { phase: 'closed', last: 0 }; },
      step: function (pose, st, now) {
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10), la = pt(pose, 15), ra = pt(pose, 16);
        if (!lsh || !rsh) return { lost: true };
        var arm = !!(lwr && rwr && lwr.y < lsh.y + 0.02 && rwr.y < rsh.y + 0.02);
        var leg = !!(la && ra && Math.abs(la.x - ra.x) > 0.24);
        var closedArm = !!(lwr && rwr && lwr.y > lsh.y + 0.1 && rwr.y > rsh.y + 0.1);
        var closedLeg = !!(la && ra && Math.abs(la.x - ra.x) < 0.2);
        var out = { pct: st.phase === 'open' ? 1 : (arm || leg ? 0.5 : 0) };
        if (st.phase === 'closed') {
          if (arm && leg) st.phase = 'open';
          else if (arm) out.cue = '双脚一起跳开';
          else if (leg) out.cue = '双臂伸直举过头顶';
        } else {
          if (closedArm && closedLeg) {
            if (now - st.last >= 250) { out.count = 1; out.quality = 'good'; st.last = now; }
            st.phase = 'closed';
          } else if (!arm) out.cue = '手臂伸直别放下';
        }
        return out;
      }
    },
    /* 拳击快打：手臂打直且抬到肩高附近 = 出拳；屈肘收回 = 护架，左右各算一次 */
    jab: {
      init: function () { return { ext: { L: false, R: false }, last: { L: 0, R: 0 } }; },
      step: function (pose, st, now) {
        var sides = [['L', 5, 7, 9], ['R', 6, 8, 10]];
        var out = { pct: 0 }, any = false;
        for (var i = 0; i < 2; i++) {
          var k = sides[i][0], sh = pt(pose, sides[i][1]), el = pt(pose, sides[i][2]), wr = pt(pose, sides[i][3]);
          if (!sh || !el || !wr) continue;
          any = true;
          var e = angle(sh, el, wr);
          if (e === null) continue;
          var ext = e > 148 && wr.y < sh.y + 0.1;
          if (ext && !st.ext[k]) {
            if (now - st.last[k] >= 160) { out.count = (out.count || 0) + 1; out.quality = e > 162 ? 'perfect' : 'good'; st.last[k] = now; }
            st.ext[k] = true;
          } else if (!ext && e < 125) {
            st.ext[k] = false;
          }
          if (ext) out.pct = Math.max(out.pct, 1);
        }
        if (!any) return { lost: true };
        return out;
      }
    },
    /* 高抬腿：膝盖抬到髋部高度附近（膝高于髋或大腿明显抬起），左右各算一次 */
    highknee: {
      init: function () { return { up: { L: false, R: false }, last: { L: 0, R: 0 } }; },
      step: function (pose, st, now) {
        var sides = [['L', 11, 13, 15], ['R', 12, 14, 16]];
        var out = { pct: 0 }, any = false;
        for (var i = 0; i < 2; i++) {
          var k = sides[i][0], hip = pt(pose, sides[i][1]), knee = pt(pose, sides[i][2]), ank = pt(pose, sides[i][3]);
          if (!hip || !knee) continue;
          any = true;
          var a = angle(hip, knee, ank);
          var lifted = knee.y < hip.y + 0.015 || (a !== null && a < 92 && knee.y < hip.y + 0.06);
          if (lifted && !st.up[k]) {
            if (now - st.last[k] >= 170) { out.count = (out.count || 0) + 1; out.quality = a !== null && a < 80 ? 'perfect' : 'good'; st.last[k] = now; }
            st.up[k] = true;
          } else if (!lifted && knee.y > hip.y + 0.09) {
            st.up[k] = false;
          }
          if (lifted) out.pct = Math.max(out.pct, 1);
        }
        if (!any) return { lost: true };
        return out;
      }
    },
    /* 侧平举：双臂抬到与肩同高、基本伸直 = 抬起；双手放回体侧 = 放下 */
    lateral: {
      init: function () { return { phase: 'down', last: 0 }; },
      step: function (pose, st, now) {
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10);
        if (!lsh || !rsh || !lwr || !rwr) return { lost: true };
        var eL = angle(lsh, pt(pose, 7), lwr), eR = angle(rsh, pt(pose, 8), rwr);
        if (eL === null || eR === null) return { lost: true };
        var outL = lwr.x < lsh.x - 0.09, outR = rwr.x > rsh.x + 0.09;
        var level = Math.abs(lwr.y - lsh.y) < 0.09 && Math.abs(rwr.y - rsh.y) < 0.09;
        var up = outL && outR && level && eL > 140 && eR > 140;
        var down = lwr.y > lsh.y + 0.14 && rwr.y > rsh.y + 0.14;
        var out = { pct: st.phase === 'up' ? 1 : (outL || outR ? 0.5 : 0) };
        if (st.phase === 'down') {
          if (up) st.phase = 'up';
          else if (outL || outR) out.cue = '两条手臂一起抬到与肩同高';
        } else {
          if (down) {
            if (now - st.last >= 280) { out.count = 1; out.quality = (eL > 155 && eR > 155) ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'down';
          } else if (!level && (outL || outR)) {
            out.cue = '抬到与肩同高，停一拍再放下';
          }
        }
        return out;
      }
    }
  };

  /* ============================================================
     标准动作姿态：给角色演示 / 引导虚影 / 非摄像头模式渲染使用
     c: 0 = 起始位，1 = 动作顶点（蹲到底 / 打开 / 出拳 / 抬膝 / 平举到位）
     alt: 0 = 左侧，1 = 右侧（出拳、高抬腿左右交替）
     ============================================================ */
  function basePose() {
    var p = [];
    for (var i = 0; i < 17; i++) p.push({ x: 0.5, y: 0.5, score: 1 });
    p[0] = { x: 0.5, y: 0.15, score: 1 };
    p[1] = { x: 0.47, y: 0.13, score: 1 }; p[2] = { x: 0.53, y: 0.13, score: 1 };
    p[3] = { x: 0.44, y: 0.14, score: 1 }; p[4] = { x: 0.56, y: 0.14, score: 1 };
    p[5] = { x: 0.41, y: 0.31, score: 1 }; p[6] = { x: 0.59, y: 0.31, score: 1 };
    p[7] = { x: 0.37, y: 0.44, score: 1 }; p[8] = { x: 0.63, y: 0.44, score: 1 };
    p[9] = { x: 0.35, y: 0.56, score: 1 }; p[10] = { x: 0.65, y: 0.56, score: 1 };
    p[11] = { x: 0.45, y: 0.57, score: 1 }; p[12] = { x: 0.55, y: 0.57, score: 1 };
    p[13] = { x: 0.44, y: 0.75, score: 1 }; p[14] = { x: 0.56, y: 0.75, score: 1 };
    p[15] = { x: 0.43, y: 0.93, score: 1 }; p[16] = { x: 0.57, y: 0.93, score: 1 };
    return p;
  }

  function demoPose(rule, c, alt) {
    var p = basePose();
    c = clamp(Number(c) || 0, 0, 1);
    alt = alt ? 1 : 0;
    if (rule === 'squat') {
      var drop = 0.16 * c;
      p[11].y += drop; p[12].y += drop;
      p[5].y += drop * 0.94; p[6].y += drop * 0.94;
      p[7].y += drop * 0.94; p[8].y += drop * 0.94;
      p[9].y += drop * 0.85; p[10].y += drop * 0.85;
      p[9].x = 0.41 - 0.1 * c; p[10].x = 0.59 + 0.1 * c;
      p[13].y += 0.02 * c; p[14].y += 0.02 * c;
      p[13].x -= 0.07 * c; p[14].x += 0.07 * c;
    } else if (rule === 'jack') {
      p[9].x = 0.41 - (0.03 + 0.19 * c); p[9].y = 0.31 + 0.15 - 0.21 * c;
      p[10].x = 0.59 + (0.03 + 0.19 * c); p[10].y = 0.31 + 0.15 - 0.21 * c;
      p[7].x = (p[5].x + p[9].x) / 2 - 0.02 * c; p[7].y = (p[5].y + p[9].y) / 2;
      p[8].x = (p[6].x + p[10].x) / 2 + 0.02 * c; p[8].y = (p[6].y + p[10].y) / 2;
      p[15].x = 0.5 - (0.07 + 0.2 * c); p[16].x = 0.5 + (0.07 + 0.2 * c);
      p[13].x = 0.44 - 0.06 * c; p[14].x = 0.56 + 0.06 * c;
      p[13].y -= 0.02 * c; p[14].y -= 0.02 * c;
    } else if (rule === 'jab') {
      /* 左拳：护架（0）→ 打出（1）；右拳按 alt 决定是否同步打出 */
      function arm(sh, el, wr, x0, y0, x1, y1, k) {
        wr.x = lerp(x0, x1, k); wr.y = lerp(y0, y1, k);
        el.x = lerp(sh.x + (x0 - sh.x) * 0.5, (sh.x + x1) / 2, k);
        el.y = lerp(y0 + 0.03, y1 + 0.005, k);
      }
      arm(p[5], p[7], p[9], 0.46, 0.40, 0.24, 0.305, c);
      arm(p[6], p[8], p[10], 0.54, 0.40, 0.76, 0.305, alt ? c : 0);
    } else if (rule === 'highknee') {
      function knee(hip, kn, an, k) {
        kn.x = lerp(hip.x, hip.x - 0.05, k); kn.y = lerp(0.75, hip.y - 0.06, k);
        an.x = lerp(0.44, hip.x - 0.09, k); an.y = lerp(0.93, hip.y + 0.07, k);
      }
      if (alt) knee(p[12], p[14], p[16], c); else knee(p[11], p[13], p[15], c);
    } else if (rule === 'lateral') {
      p[9].x = 0.41 - (0.04 + 0.17 * c); p[9].y = 0.31 + 0.17 - 0.17 * c;
      p[10].x = 0.59 + (0.04 + 0.17 * c); p[10].y = 0.31 + 0.17 - 0.17 * c;
      p[7].x = 0.41 - (0.02 + 0.085 * c); p[7].y = 0.31 + 0.135 - 0.135 * c;
      p[8].x = 0.59 + (0.02 + 0.085 * c); p[8].y = 0.31 + 0.135 - 0.135 * c;
    }
    return p;
  }

  /* ============================================================
     画布舞台：深色背景 + 网格 + 参考虚影 + 角色（厚线条、圆关节、荧光描边）
     ============================================================ */
  function hexA(hex, a) {
    var h = String(hex || '#c9ff3d').replace('#', '');
    if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2);
    var n = parseInt(h, 16);
    if (isNaN(n)) return 'rgba(201,255,61,' + a + ')';
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function readColors() {
    var cs = { accent: '#c9ff3d', accent2: '#8ff0ff', text: '#eef2f5' };
    try {
      var st = getComputedStyle(document.documentElement);
      cs.accent = st.getPropertyValue('--accent').trim() || cs.accent;
      cs.accent2 = st.getPropertyValue('--accent-2').trim() || st.getPropertyValue('--accent-bright').trim() || cs.accent2;
      cs.text = st.getPropertyValue('--text').trim() || cs.text;
    } catch (e) { /* 取不到就用默认活力绿 */ }
    return cs;
  }
  function fitCanvas(canvas) {
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    var w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    return { w: w, h: h, dpr: dpr };
  }

  function drawFigure(ctx, W, H, pose, colors, o) {
    o = o || {};
    var padX = W * 0.15, padTop = H * 0.07, padBot = H * 0.05;
    function X(p) { return padX + p.x * (W - padX * 2); }
    function Y(p) { return padTop + p.y * (H - padTop - padBot); }
    function P(i) { var k = pose && pose[i]; return k && (k.score === undefined || k.score >= 0.2) ? k : null; }
    var segs = [[5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 13], [13, 15], [12, 14], [14, 16], [5, 6], [11, 12]];
    var ghost = !!o.ghost;
    var scale = Math.min(W, H * 1.4);

    if (ghost) {
      ctx.save();
      ctx.setLineDash([6, 7]);
      ctx.strokeStyle = 'rgba(255,255,255,.16)';
      ctx.lineWidth = Math.max(1.5, scale * 0.012);
      ctx.lineCap = 'round';
      for (var j = 0; j < segs.length; j++) {
        var a = P(segs[j][0]), b = P(segs[j][1]);
        if (!a || !b) continue;
        ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke();
      }
      var gh = P(0) || P(3) || P(4);
      if (gh) { ctx.beginPath(); ctx.arc(X(gh), Y(gh) - scale * 0.01, scale * 0.058, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
      return;
    }

    /* 躯干填充 */
    var sL = P(5), sR = P(6), hL = P(11), hR = P(12);
    if (sL && sR && hL && hR) {
      var tg = ctx.createLinearGradient(X(sL), Y(sL), X(hR), Y(hR));
      tg.addColorStop(0, hexA(colors.accent, 0.22));
      tg.addColorStop(1, hexA(colors.accent2, 0.1));
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(X(sL), Y(sL)); ctx.lineTo(X(sR), Y(sR)); ctx.lineTo(X(hR), Y(hR)); ctx.lineTo(X(hL), Y(hL)); ctx.closePath(); ctx.fill();
    }

    /* 四肢主干：粗线条 + 荧光描边 */
    var grad = null;
    try {
      grad = ctx.createLinearGradient(0, padTop, 0, H - padBot);
      grad.addColorStop(0, colors.accent2); grad.addColorStop(1, colors.accent);
    } catch (e) { grad = colors.accent; }
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = hexA(colors.accent, 0.55);
    ctx.shadowBlur = scale * 0.05;
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(5, scale * 0.042);
    for (var i = 0; i < segs.length; i++) {
      var a2 = P(segs[i][0]), b2 = P(segs[i][1]);
      if (!a2 || !b2) continue;
      ctx.beginPath(); ctx.moveTo(X(a2), Y(a2)); ctx.lineTo(X(b2), Y(b2)); ctx.stroke();
    }
    ctx.restore();

    /* 颈部 + 头 */
    var nose = P(0), shMid = (sL && sR) ? { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 } : null;
    if (nose && shMid) {
      ctx.save(); ctx.strokeStyle = grad; ctx.lineWidth = Math.max(5, scale * 0.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(X(nose), Y(nose) + scale * 0.03); ctx.lineTo(X(shMid), Y(shMid)); ctx.stroke(); ctx.restore();
    }
    var head = nose || (P(3) && P(4) ? { x: (P(3).x + P(4).x) / 2, y: (P(3).y + P(4).y) / 2 - 0.02 } : null);
    if (head) {
      var hx = X(head), hy = Y(head) - scale * 0.012, hr = scale * 0.06;
      ctx.save();
      ctx.fillStyle = '#0b1116';
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = colors.accent; ctx.lineWidth = Math.max(3, scale * 0.02);
      ctx.shadowColor = hexA(colors.accent, 0.5); ctx.shadowBlur = scale * 0.04;
      ctx.stroke();
      ctx.restore();
    }

    /* 关节高亮点 */
    var joints = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    ctx.save();
    ctx.fillStyle = '#ffffff';
    for (var m = 0; m < joints.length; m++) {
      var q = P(joints[m]);
      if (!q) continue;
      ctx.beginPath(); ctx.arc(X(q), Y(q), Math.max(2.2, scale * 0.012), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawStage(ctx, W, H, S, game, now) {
    var C = S.colors || readColors();
    /* 深色舞台（不受浅色主题影响，保证角色对比度） */
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1116'); g.addColorStop(1, '#070a0d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
    var step = Math.max(26, W / 16);
    for (var x = step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (var y = step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    var rg = ctx.createRadialGradient(W / 2, H * 0.48, 8, W / 2, H * 0.48, W * 0.52);
    rg.addColorStop(0, hexA(C.accent, 0.13)); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    /* 地面光圈 */
    ctx.save();
    ctx.strokeStyle = hexA(C.accent, 0.2); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.94, W * 0.26, H * 0.045, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();

    var live = !!(S.mode === 'camera' && S.rawPose);
    var pose;
    if (live) {
      pose = S.rawPose;
      /* 摄像头模式：在角色后面画一个半透明参考虚影（标准动作顶点） */
      var alt = Math.floor((now || 0) / 1400) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, alt), C, { ghost: true });
    } else if (S.mode === 'preview') {
      drawFigure(ctx, W, H, demoPose(game.rule, 1, 0), C, { ghost: true });
      pose = demoPose(game.rule, 0.66, 0);
    } else if (S.mode === 'demo') {
      var cDemo = (1 - Math.cos((S.cycle || 0) * Math.PI * 2)) / 2;
      var altD = Math.floor((S.cycle || 0) * 2) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, altD), C, { ghost: true });
      pose = demoPose(game.rule, cDemo, altD);
    } else {
      var cPush = clamp(S.amp || 0, 0, 1);
      var altP = (S.pulseCount || 0) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, altP), C, { ghost: true });
      pose = demoPose(game.rule, cPush, altP);
    }
    if (pose) drawFigure(ctx, W, H, pose, C, { live: live });

    /* 倒计时遮罩 */
    if (S.phase === 'countdown') {
      ctx.save();
      ctx.fillStyle = 'rgba(4,7,9,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = C.accent;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + Math.round(Math.min(W, H) * 0.34) + 'px system-ui, -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(String(Math.max(1, Math.ceil(S.cd))), W / 2, H / 2);
      ctx.restore();
    }
  }

  /* ============================================================
     摄像头 + MoveNet 姿态识别（按需加载）
     ============================================================ */
  var MODEL = { state: 'idle', detector: null, promise: null, error: '' };
  var CDNS = [
    ['https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js', 'https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js'],
    ['https://unpkg.com/@tensorflow/tfjs@4.22.0/dist/tf.min.js', 'https://unpkg.com/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js']
  ];
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); reject(new Error('script ' + src)); };
      document.head.appendChild(s);
    });
  }
  function ensureModel() {
    if (MODEL.detector) return Promise.resolve(MODEL.detector);
    if (MODEL.promise) return MODEL.promise;
    MODEL.state = 'loading';
    MODEL.promise = (function () {
      var i = 0;
      function attempt() {
        if (i >= CDNS.length) { MODEL.state = 'error'; MODEL.promise = null; MODEL.error = 'pose-model'; return Promise.reject(new Error('pose-model')); }
        var pair = CDNS[i++];
        return Promise.resolve()
          .then(function () { return window.tf ? true : loadScript(pair[0]); })
          .then(function () { return window.poseDetection ? true : loadScript(pair[1]); })
          .then(function () {
            var pd = window.poseDetection;
            if (!pd) throw new Error('pose-detection missing');
            var type = (pd.movenet && pd.movenet.modelType && pd.movenet.modelType.SINGLEPOSE_LIGHTNING) || 'SinglePose.Lightning';
            return pd.createDetector(pd.SupportedModels.MoveNet, { modelType: type, enableTracking: false, enableSmoothing: false });
          })
          .then(function (det) {
            if (!det) throw new Error('detector empty');
            MODEL.detector = det; MODEL.state = 'ready'; return det;
          })
          .catch(function () { return attempt(); });
      }
      return attempt();
    })();
    return MODEL.promise;
  }

  function normalizePose(raw, vw, vh) {
    if (!raw || !raw.length) return null;
    var out = [], valid = 0;
    for (var i = 0; i < 17; i++) {
      var k = raw[i];
      if (!k) { out.push({ x: 0.5, y: 0.5, score: 0 }); continue; }
      var sc = k.score === undefined ? 1 : k.score;
      var x = vw ? k.x / vw : k.x, y = vh ? k.y / vh : k.y;
      /* 镜像：摄像头原始画面里用户的右手在画面左侧，翻转后角色与用户同侧 */
      out.push({ x: 1 - x, y: y, score: sc });
      if (sc >= 0.2) valid++;
    }
    return valid >= 5 ? out : null;
  }
  function smoothPose(prev, next) {
    if (!prev) return next.map(function (p) { return { x: p.x, y: p.y, score: p.score }; });
    var out = [];
    for (var i = 0; i < 17; i++) {
      var a = prev[i] || { x: 0.5, y: 0.5, score: 0 }, b = next[i];
      if (b && b.score >= 0.2) {
        out.push({ x: a.score >= 0.2 ? a.x + (b.x - a.x) * 0.55 : b.x, y: a.score >= 0.2 ? a.y + (b.y - a.y) * 0.55 : b.y, score: b.score });
      } else {
        out.push({ x: a.x, y: a.y, score: 0.1 });
      }
    }
    return out;
  }

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  /* ============================================================
     一场体感训练
     opts: { game, mode: 'camera'|'sensor'|'tap'|'demo', canvas, video, weight,
             cd?, seconds?, onUpdate, onFinish, onError, onStatus }
     ============================================================ */
  function createGame(opts) {
    opts = opts || {};
    var game = gameById(opts.game) || GAMES[0];
    var mode = opts.mode || 'demo';
    var canvas = opts.canvas || null;
    var video = opts.video || null;
    var weight = Number(opts.weight) || 60;
    var total = Math.max(3, Number(opts.seconds) || game.sec);
    var cdLen = opts.cd !== undefined ? Number(opts.cd) : (FitMotion.countdown != null ? Number(FitMotion.countdown) : 3);
    var onUpdate = typeof opts.onUpdate === 'function' ? opts.onUpdate : function () {};
    var onFinish = typeof opts.onFinish === 'function' ? opts.onFinish : function () {};
    var onError = typeof opts.onError === 'function' ? opts.onError : function () {};
    var onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function () {};

    var S = {
      game: game, mode: mode, phase: 'idle', count: 0, score: 0, combo: 0, bestCombo: 0, maxMult: 1,
      left: total, cd: cdLen, startAt: 0, rule: RULES[game.rule].init(), smooth: null, rawPose: null,
      detectedAt: 0, detectAt: 0, detecting: false, detector: null, stream: null,
      cue: '', cueUntil: 0, amp: 0, cycle: 0, pulseCount: 0, demoAcc: 0, lastTick: 0, lastHud: '',
      raf: 0, running: false, colorsAt: 0, colors: null, offTap: null, offSensor: null,
      lastShake: 0, sensorBase: undefined, oriented: false
    };

    function award(q, n, now) {
      n = n || 1;
      for (var i = 0; i < n; i++) {
        S.count++; S.combo++;
        if (S.combo > S.bestCombo) S.bestCombo = S.combo;
        var mult = S.combo >= 12 ? 3 : S.combo >= 6 ? 2 : S.combo >= 3 ? 1.5 : 1;
        if (mult > S.maxMult) S.maxMult = mult;
        var pts = Math.round(100 * mult * (q === 'perfect' ? 1.25 : 1));
        S.score += pts;
        S.lastPts = pts;
      }
      S.cue = (q === 'perfect' ? '完美动作！+' : '不错 +') + (S.lastPts || 100);
      S.cueUntil = now + 650;
    }

    function pulse(now) {
      if (S.phase !== 'play') return;
      S.amp = 1; S.pulseCount++;
      award('good', 1, now);
      if (opts.onPulse) { try { opts.onPulse(); } catch (e) { /* 忽略 */ } }
    }

    function feedPose(pose, now) {
      if (!pose) return;
      S.smooth = smoothPose(S.smooth, pose);
      S.rawPose = S.smooth;
      S.detectedAt = now;
      if (S.phase !== 'play') return;
      var res = RULES[game.rule].step(S.smooth, S.rule, now);
      if (!res || res.lost) return;
      if (res.count) award(res.quality || 'good', res.count, now);
      if (res.cue && now > S.cueUntil) { S.cue = res.cue; S.cueUntil = now + 1200; }
    }

    function detectOnce(now) {
      var vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
      var p;
      try { p = S.detector.estimatePoses(video, { maxPoses: 1, flipHorizontal: false }); }
      catch (e) { S.detecting = false; return; }
      Promise.resolve(p).then(function (list) {
        S.detecting = false;
        var kp = list && list[0] && list[0].keypoints;
        var pose = kp ? normalizePose(kp, vw, vh) : null;
        if (pose) feedPose(pose, now);
      }).catch(function () { S.detecting = false; });
    }

    function emitHud(now) {
      var mult = S.combo >= 12 ? 3 : S.combo >= 6 ? 2 : S.combo >= 3 ? 1.5 : 1;
      var data = {
        phase: S.phase, game: game.id, gameName: game.name, mode: mode,
        count: S.count, score: S.score, combo: S.combo, bestCombo: S.bestCombo, mult: mult,
        left: S.left, total: total, cd: S.cd,
        cue: now < S.cueUntil ? S.cue : '',
        live: !!(S.mode === 'camera' && S.rawPose && now - S.detectedAt < 1200),
        lost: S.mode === 'camera' && S.phase === 'play' && (!S.rawPose || now - S.detectedAt > 1200)
      };
      var key = JSON.stringify(data);
      if (key === S.lastHud) return;
      S.lastHud = key;
      onUpdate(data);
    }

    function frame(ts) {
      if (!S.running) return;
      var now = ts || nowMs();
      var dt = S.lastTick ? Math.min(120, now - S.lastTick) : 16;
      S.lastTick = now;
      if (S.phase === 'countdown') {
        S.cd -= dt / 1000;
        if (S.cd <= 0) {
          S.phase = 'play'; S.startAt = now; S.left = total; S.amp = 0; S.demoAcc = 0; S.cycle = 0; S.pulseCount = 0;
          S.cue = '开始！跟着角色做动作'; S.cueUntil = now + 1000; S.detectedAt = 0; S.smooth = null; S.rawPose = null;
          S.rule = RULES[game.rule].init();
        }
      } else if (S.phase === 'play') {
        S.left -= dt / 1000;
        if (S.left <= 0) { S.left = 0; finish(now); return; }
      }
      if (mode === 'camera') {
        if (S.phase === 'play' && S.rawPose && now - S.detectedAt > 1300) { S.cue = '没看到你，请站到镜头前并让全身入镜'; S.cueUntil = now + 1200; }
        if (S.detector && video && video.readyState >= 2 && now - S.detectAt > 66 && !S.detecting) {
          S.detectAt = now; S.detecting = true; detectOnce(now);
        }
      } else if (mode === 'demo') {
        if (S.phase === 'play') {
          S.demoAcc += dt;
          if (S.demoAcc >= 760) { S.demoAcc = 0; pulse(now); }
        }
        if (S.phase === 'play') S.cycle = (S.cycle + dt / 1200) % 1;
      } else {
        S.amp = Math.max(0, S.amp - dt / 380);
      }
      if (canvas) draw(now);
      emitHud(now);
      S.raf = requestAnimationFrame(frame);
    }

    function draw(now) {
      var ctx = canvas.getContext && canvas.getContext('2d');
      if (!ctx) return;
      var box = fitCanvas(canvas);
      if (!box.w || !box.h) return;
      if (!S.colors || now - S.colorsAt > 1000) { S.colors = readColors(); S.colorsAt = now; }
      ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
      drawStage(ctx, box.w, box.h, S, game, now);
    }

    function fail(kind) {
      var msg = '体感启动失败';
      if (kind === 'permission') msg = '没有拿到摄像头权限：请在地址栏允许摄像头后重试，或改用「手机体感 / 节奏点按 / 角色示范」。';
      else if (kind === 'model') msg = '动作识别引擎加载失败（需要联网首次加载，可能被网络拦截）：可先改用「手机体感 / 节奏点按 / 角色示范」。';
      else if (kind === 'nocamera') msg = '当前环境无法使用摄像头（需要通过 HTTPS 或 localhost 在浏览器中打开，且设备有摄像头）。';
      else if (kind === 'nosensor') msg = '这台设备没有可用的运动传感器，请改用「节奏点按 / 角色示范 / 摄像头骨骼」。';
      else if (kind === 'sensor-denied') msg = '未获得运动传感器权限（iOS 需在弹窗中点允许），请改用「节奏点按 / 角色示范」。';
      stop(true);
      onError(msg);
    }

    function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fail('nocamera'); return; }
      onStatus('正在请求摄像头权限…');
      var p;
      try {
        p = navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      } catch (err) { fail('nocamera'); return; }
      p.then(function (stream) {
        if (!S.running) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} return; }
        S.stream = stream;
        if (video) {
          video.srcObject = stream;
          video.muted = true;
          video.setAttribute('playsinline', '');
          var pr = video.play();
          if (pr && pr.catch) pr.catch(function () { /* 自动播放被拦时保留预览 */ });
        }
        onStatus('正在加载体感识别引擎（首次约 3–5 MB，之后走缓存）…');
        return ensureModel();
      }).then(function (det) {
        if (!det || !S.running) return;
        S.detector = det;
        onStatus('已就绪：让全身进入画面，动作会实时映射到角色身上');
      }).catch(function (err) {
        if (!S.running) return;
        var name = (err && (err.name || err.message)) || '';
        if (/NotAllowed|Permission|SecurityError/i.test(name)) fail('permission');
        else if (/NotFound|Devices|Overconstrained/i.test(name)) fail('nocamera');
        else fail('model');
      });
    }

    function initTap() {
      if (!canvas) return;
      var h = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        if (S.phase === 'play') pulse(nowMs());
      };
      canvas.addEventListener('pointerdown', h);
      S.offTap = function () { canvas.removeEventListener('pointerdown', h); };
    }

    function initSensor() {
      if (typeof window.DeviceMotionEvent === 'undefined') { fail('nosensor'); return; }
      var attach = function () {
        var h = function (e) {
          if (S.phase !== 'play') return;
          var a = e.acceleration || e.accelerationIncludingGravity;
          if (!a) return;
          var mag = Math.sqrt((a.x || 0) * (a.x || 0) + (a.y || 0) * (a.y || 0) + (a.z || 0) * (a.z || 0));
          var dev = e.acceleration ? Math.abs(mag) : Math.abs(mag - 9.81);
          var now = nowMs();
          S.sensorBase = S.sensorBase === undefined ? dev : S.sensorBase * 0.95 + dev * 0.05;
          if (dev - S.sensorBase > 5.5 && now - S.lastShake > 260) { S.lastShake = now; pulse(now); }
        };
        window.addEventListener('devicemotion', h);
        S.offSensor = function () { window.removeEventListener('devicemotion', h); };
      };
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        DeviceMotionEvent.requestPermission().then(function (r) {
          if (r === 'granted') attach(); else fail('sensor-denied');
        }).catch(function () { fail('sensor-denied'); });
      } else {
        attach();
      }
    }

    /* 结束（到时自动 / 手动提前） */
    function finish(now) {
      now = now || nowMs();
      S.phase = 'done';
      var elapsed = Math.max(1, (now - S.startAt) / 1000);
      if (!S.startAt) elapsed = total;
      var kcal = Math.round(game.kcal * 3.5 * weight / 200 * (elapsed / 60) * 10) / 10;
      var res = {
        game: game.id, name: game.name, mode: mode, demo: mode === 'demo',
        count: S.count, score: S.score, bestCombo: S.bestCombo, mult: S.maxMult,
        duration: Math.round(elapsed), kcal: kcal, repsPerMin: Math.round(S.count / elapsed * 60)
      };
      stop(true);
      try { emitHud(now); } catch (e) { /* 忽略 */ }
      onFinish(res);
    }

    function start() {
      if (S.running) return;
      S.running = true; S.phase = 'countdown'; S.cd = cdLen; S.lastTick = 0; S.left = total;
      S.count = 0; S.score = 0; S.combo = 0; S.bestCombo = 0; S.maxMult = 1;
      S.rule = RULES[game.rule].init(); S.smooth = null; S.rawPose = null; S.detectedAt = 0;
      S.cue = ''; S.cueUntil = 0; S.amp = 0; S.cycle = 0; S.pulseCount = 0; S.demoAcc = 0;
      S.sensorBase = undefined; S.lastShake = 0; S.startAt = 0; S.lastHud = '';
      if (cdLen <= 0) { S.phase = 'play'; S.startAt = nowMs(); S.cue = '开始！跟着角色做动作'; S.cueUntil = nowMs() + 900; }
      FitMotion.active = controller;
      S.raf = requestAnimationFrame(frame);
      if (mode === 'camera') initCamera();
      else if (mode === 'sensor') initSensor();
      else if (mode === 'tap') initTap();
    }

    function stop(silent) {
      S.running = false;
      if (S.raf) { try { cancelAnimationFrame(S.raf); } catch (e) {} S.raf = 0; }
      if (S.stream) { try { S.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} S.stream = null; }
      if (S.offTap) { try { S.offTap(); } catch (e) {} S.offTap = null; }
      if (S.offSensor) { try { S.offSensor(); } catch (e) {} S.offSensor = null; }
      if (video) { try { video.srcObject = null; } catch (e) {} }
      if (S.phase !== 'done') S.phase = 'idle';
      if (FitMotion.active === controller) FitMotion.active = null;
      if (!silent) onStatus('');
    }

    var controller = {
      game: game, start: start, stop: function () { stop(false); },
      finish: function () { finish(nowMs()); },
      pulse: function () { pulse(nowMs()); },
      injectPose: function (pose) { feedPose(pose, nowMs()); },
      getState: function () { return { phase: S.phase, count: S.count, score: S.score, combo: S.combo, left: S.left, mode: mode, live: !!S.rawPose }; }
    };
    return controller;
  }

  /* 静态预览：进入体感页 / 切换项目时画一帧角色（不启动循环） */
  function preview(canvas, gameId) {
    if (!canvas) return;
    var g = gameById(gameId) || GAMES[0];
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var box = fitCanvas(canvas);
    if (!box.w || !box.h) return;
    var S = { mode: 'preview', phase: 'idle', colors: readColors(), rawPose: null, amp: 0, cycle: 0, cd: 0 };
    ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
    drawStage(ctx, box.w, box.h, S, g, 0);
  }

  function capabilities() {
    var secure = false;
    try { secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'; } catch (e) {}
    return {
      secure: secure,
      camera: !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
      motion: typeof window.DeviceMotionEvent !== 'undefined',
      modelReady: !!MODEL.detector,
      modelState: MODEL.state
    };
  }

  var FitMotion = {
    version: '4.0',
    GAMES: GAMES,
    KP: KP,
    RULES: RULES,
    gameById: gameById,
    basePose: basePose,
    demoPose: demoPose,
    normalizePose: normalizePose,
    smoothPose: smoothPose,
    createGame: createGame,
    preview: preview,
    capabilities: capabilities,
    ensureModel: ensureModel,
    countdown: 3,
    active: null
  };
  if (typeof window !== 'undefined') window.FitMotion = FitMotion;
})();
