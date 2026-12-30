/* ============================================================
   自在练 FitFree · 体感健身引擎（v4.5）
   - FitMotion.GAMES      体感项目：深蹲 / 开合跳 / 拳击快打 / 高抬腿 / 侧平举 /
                          扩胸开合 / 侧腰拉伸 / 波比跳挑战（共 8 个）
   - FitMotion.createMirror 动态指导图「体感跟练」：摄像头骨骼实时驱动角色镜像（不计数）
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
      tips: ['手肘微屈但不要弯太多', '抬到与肩同高即可，不要耸肩', '放下时控制速度，别甩手臂'] },
    { id: 'chest', name: '扩胸开合', rule: 'chest', sec: 40, kcal: 4.2, icon: 'heart', target: '开合次数',
      desc: '双臂在胸前合拢再向两侧水平打开到与肩同高，像做扩胸运动，打开时肩背发力。',
      tips: ['打开时手臂与肩同高，不要耸肩', '合拢时双手在胸前靠近', '打开呼气、合拢吸气，节奏均匀'] },
    { id: 'sidebend', name: '侧腰拉伸', rule: 'sidebend', sec: 40, kcal: 3.2, icon: 'stretch', target: '侧弯次数',
      desc: '一只手叉腰、另一只手举过头顶，身体向一侧弯下去再回到中间，左右交替拉伸侧腰。',
      tips: ['骨盆保持稳定，不要跟着歪', '侧弯时身体不要前倾或后仰', '回到中间再换另一侧，动作放慢'] },
    { id: 'burpee', name: '波比跳挑战', rule: 'burpee', sec: 30, kcal: 9.5, icon: 'flame', target: '蹲起次数',
      desc: '原地简化波比跳：下蹲到底，再站起并双臂举过头顶算一次，全身燃脂的高效动作。',
      tips: ['下蹲时膝盖跟着脚尖，不要内扣', '站起时双臂伸直举过头顶', '节奏量力而行，累了先放慢'] }
  ];

  function gameById(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  /* ---------------- 几何工具 ----------------
     v4.5：关键点 x / y 都是按画面宽高各自归一化的（x ∈ 0~1 表示宽度比例、y ∈ 0~1 表示高度比例），
     两者单位不同。直接拿 x、y 算角度会被画幅比例拉歪（4:3 时竖直方向被拉长 33%，16:9 拉长 78%），
     所以计算距离 / 角度前统一把 x 乘上画幅比 ar（宽/高），换算成「以画面高度为单位」的真实比例。 */
  function pt(pose, i) {
    if (!pose || !pose[i]) return null;
    var p = pose[i];
    if (p.score !== undefined && p.score < 0.2) return null;
    return p;
  }
  function arOf(ar) { return (ar && ar > 0.45 && ar < 3.2) ? ar : 4 / 3; }
  function angleA(a, b, c, ar) {
    if (!a || !b || !c) return null;
    var A = arOf(ar);
    var v1x = (a.x - b.x) * A, v1y = a.y - b.y, v2x = (c.x - b.x) * A, v2y = c.y - b.y;
    var d = (v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1);
    return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
  }
  function angle(a, b, c) { return angleA(a, b, c, 1); }
  function avg(a, b) { if (a === null || a === undefined) return b === undefined ? null : b; if (b === null || b === undefined) return a; return (a + b) / 2; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /* 以肩宽作为「人体尺度」：距离阈值都按肩宽倍数来定，离镜头远近都稳定 */
  function bodyScale(pose, ar) {
    var A = arOf(ar);
    var lsh = pt(pose, 5), rsh = pt(pose, 6);
    var shw = (lsh && rsh) ? Math.abs((rsh.x - lsh.x) * A) : 0;
    if (shw >= 0.06) return shw;
    var lh = pt(pose, 11), rh = pt(pose, 12);
    var hw = (lh && rh) ? Math.abs((rh.x - lh.x) * A) : 0;
    if (hw >= 0.06) return hw * 1.35;
    return 0.22;
  }

  /* ============================================================
     镜头构图教练（纯逻辑）：根据关键点判断人离镜头远近 / 是否偏中 / 有没有出画
     返回 { status: ok|far|close|left|right|none, ok, text, height, cx }
     ============================================================ */
  function frameCheck(pose, ar) {
    var A = arOf(ar);
    if (!pose || !pose.length) return { status: 'none', ok: false, text: '站到镜头前，让全身进入画面', height: 0, cx: 0.5 };
    var nose = pt(pose, 0) || pt(pose, 3) || pt(pose, 4);
    var lsh = pt(pose, 5), rsh = pt(pose, 6), lhip = pt(pose, 11), rhip = pt(pose, 12);
    var lank = pt(pose, 15), rank = pt(pose, 16), lk = pt(pose, 13), rk = pt(pose, 14);
    if (!nose || !lsh || !rsh || !lhip || !rhip) return { status: 'none', ok: false, text: '站到镜头前，让全身进入画面', height: 0, cx: 0.5 };
    var top = nose.y - 0.07;
    var bottom;
    if (lank && rank) bottom = Math.max(lank.y, rank.y);
    else bottom = Math.max(lk ? lk.y : 0, rk ? rk.y : 0) + 0.13;
    var height = bottom - top;
    var cx = (lsh.x * A + rsh.x * A + lhip.x * A + rhip.x * A) / (4 * A);
    var out = { status: 'ok', ok: true, text: '全身已入镜，动作识别中', height: Math.round(height * 100) / 100, cx: Math.round(cx * 100) / 100 };
    if (height < 0.5) { out.status = 'far'; out.ok = false; out.text = '离镜头近一点，让身体占画面大部分'; }
    else if (nose.y < 0.055 || bottom > 0.975 || height > 0.94) { out.status = 'close'; out.ok = false; out.text = '往后退半步，头顶和脚都要留在画面里'; }
    else if (cx < 0.34) { out.status = 'left'; out.ok = false; out.text = '往画面右边挪一点，站到正中间'; }
    else if (cx > 0.66) { out.status = 'right'; out.ok = false; out.text = '往画面左边挪一点，站到正中间'; }
    return out;
  }

  /* ============================================================
     规则引擎：每个规则 = { init(), step(pose, st, now, ar) }
     返回 { count?, quality?, cue?, pct?, lost? }；状态机 + 迟滞阈值 + 防抖
     判定依据按人体运动学来：
       · 角度在「等比例坐标」里算（x 乘画幅比），不再被 4:3 / 16:9 拉歪
       · 横向幅度一律以肩宽为基准（肩宽倍数），不写死画面百分比
       · 深蹲 / 波比：膝角 + 髋是否降到膝水平 + 站直复位；下蹲时膝盖内扣给出提示
       · 开合跳：双臂过头要「伸直」（肘角 > 145°），双脚开合按肩宽 1.15× / 1.75× 判定
       · 拳击：出拳手伸直且拳在肩高附近，另一只手必须收在护架（屈肘），避免把侧平举误算出拳
       · 高抬腿：膝盖抬到髋水平附近（或髋膝踝明显折叠），且另一条腿支撑（双脚同时离地不算）
       · 侧平举：手腕外展超过 0.72 倍肩宽且与肩同高、手臂基本伸直；举过头顶提醒别耸肩
       · 扩胸：双手打开幅度按肩宽倍数（1.9 开 / 2.4 宽），要求手臂伸展
       · 侧腰：双肩连线（等比例坐标）相对水平面倾斜 ≥15° 进入、≥24° 完美，髋保持水平
     ============================================================ */
  var RULES = {
    /* 深蹲：站直（膝角 > 152°）↔ 下蹲（膝角 < 124° 进入，< 103° 或髋降到膝水平记「深」） */
    squat: {
      init: function () { return { phase: 'up', last: 0, deep: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var l = angleA(pt(pose, 11), pt(pose, 13), pt(pose, 15), A);
        var r = angleA(pt(pose, 12), pt(pose, 14), pt(pose, 16), A);
        var k = avg(l, r);
        if (k === null) return { lost: true };
        var lh = pt(pose, 11), rh = pt(pose, 12), lk = pt(pose, 13), rk = pt(pose, 14), la = pt(pose, 15), ra = pt(pose, 16);
        var hipY = avg(lh ? lh.y : null, rh ? rh.y : null);
        var kneeY = avg(lk ? lk.y : null, rk ? rk.y : null);
        var hipsAtKnee = hipY !== null && kneeY !== null && hipY >= kneeY - 0.015;
        var out = { pct: clamp((168 - k) / 72, 0, 1) };
        if (st.phase === 'up') {
          if (k < 124) { st.phase = 'down'; st.deep = false; }
          else if (k < 146) out.cue = '再蹲低一点，大腿接近水平';
        } else {
          if (k < 103 || (hipsAtKnee && k < 124)) st.deep = true;
          if (k > 152) {
            if (now - st.last >= 260) { out.count = 1; out.quality = st.deep ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'up'; st.deep = false;
          } else if (!st.deep) out.cue = '蹲到最低点停一拍，大腿接近水平';
          /* 膝盖内扣提醒：膝关节点比「髋-踝中点」更靠近身体中线（左右都看） */
          if (!out.cue && lh && rh && lk && rk && la && ra) {
            var shw = bodyScale(pose, A);
            var midL = (lh.x + la.x) / 2, midR = (rh.x + ra.x) / 2;
            if ((lk.x - midL) * A > 0.13 * shw || (midR - rk.x) * A > 0.13 * shw) out.cue = '膝盖对准脚尖方向，别往里扣';
          }
        }
        return out;
      }
    },
    /* 开合跳：双臂伸直过头 + 双脚打开到 1.75 倍肩宽 = 打开；双臂放下 + 双脚收回到 1.15 倍肩宽内 = 合拢 */
    jack: {
      init: function () { return { phase: 'closed', last: 0, wide: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lel = pt(pose, 7), rel = pt(pose, 8);
        var lwr = pt(pose, 9), rwr = pt(pose, 10), la = pt(pose, 15), ra = pt(pose, 16);
        if (!lsh || !rsh) return { lost: true };
        var shw = bodyScale(pose, A);
        var eL = angleA(lsh, lel, lwr, A), eR = angleA(rsh, rel, rwr, A);
        var lwrOk = !!(lwr && rwr);
        var armUp = !!(lwrOk && lwr.y < lsh.y - 0.04 && rwr.y < rsh.y - 0.04 && (eL === null || eL > 145) && (eR === null || eR > 145));
        var armDown = !!(lwrOk && lwr.y > lsh.y + 0.1 && rwr.y > rsh.y + 0.1);
        var sep = (la && ra) ? Math.abs((la.x - ra.x) * A) : null;
        var legOpen = sep !== null && sep > 1.75 * shw;
        var legClosed = sep !== null && sep < 1.15 * shw;
        var wide = sep !== null && sep > 2.35 * shw;
        var out = { pct: st.phase === 'open' ? 1 : (armUp || legOpen ? 0.5 : 0) };
        if (st.phase === 'closed') {
          if (armUp && legOpen) { st.phase = 'open'; st.wide = wide; }
          else if (armUp) out.cue = '双脚一起跳开，宽过肩';
          else if (legOpen) out.cue = '双臂伸直举过头顶';
          else if (lwrOk && lwr.y < lsh.y - 0.04 && rwr.y < rsh.y - 0.04) out.cue = '手臂伸直，别弯肘';
        } else {
          if (wide) st.wide = true;
          if (armDown && legClosed) {
            if (now - st.last >= 250) { out.count = 1; out.quality = st.wide ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'closed'; st.wide = false;
          } else if (!armUp && lwrOk && lwr.y < lsh.y + 0.06) out.cue = '手臂伸直别放下';
        }
        return out;
      }
    },
    /* 拳击快打：一侧手臂伸直、拳在肩高附近，另一侧屈肘护在下巴 = 出拳；左右各算一次 */
    jab: {
      init: function () { return { ext: { L: false, R: false }, last: { L: 0, R: 0 } }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var sides = [['L', 5, 7, 9], ['R', 6, 8, 10]];
        var info = {};
        for (var i = 0; i < 2; i++) {
          var k = sides[i][0], sh = pt(pose, sides[i][1]), el = pt(pose, sides[i][2]), wr = pt(pose, sides[i][3]);
          if (!sh || !el || !wr) { info[k] = null; continue; }
          var e = angleA(sh, el, wr, A);
          var dy = wr.y - sh.y;
          info[k] = { e: e, straight: e !== null && e > 150 && dy < 0.1 && dy > -0.2 };
        }
        if (!info.L && !info.R) return { lost: true };
        var out = { pct: 0 };
        for (var j = 0; j < 2; j++) {
          var kk = sides[j][0], me = info[kk], other = info[kk === 'L' ? 'R' : 'L'];
          if (!me) continue;
          /* 另一只手要在护架（屈肘 < 132°）；两只手同时伸直是侧平举 / 扩胸，不算出拳 */
          var guard = !other || other.e === null || other.e < 132;
          var ext = !!(me.straight && guard);
          if (ext && !st.ext[kk]) {
            if (now - st.last[kk] >= 150) { out.count = (out.count || 0) + 1; out.quality = me.e > 165 ? 'perfect' : 'good'; st.last[kk] = now; }
            st.ext[kk] = true;
          } else if (!ext && (me.e === null || me.e < 124)) {
            st.ext[kk] = false;
          }
          if (ext) out.pct = Math.max(out.pct, 1);
          if (!ext && me.straight && other && other.straight && !out.cue) out.cue = '另一只手收回下巴护架，左右交替出拳';
        }
        return out;
      }
    },
    /* 高抬腿：膝盖抬到髋水平附近（或髋膝踝折叠 < 96°），且另一条腿在支撑（双脚同时腾空不算） */
    highknee: {
      init: function () { return { up: { L: false, R: false }, last: { L: 0, R: 0 } }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var sides = [['L', 11, 13, 15], ['R', 12, 14, 16]];
        var data = {};
        for (var i = 0; i < 2; i++) {
          var k = sides[i][0], hip = pt(pose, sides[i][1]), knee = pt(pose, sides[i][2]), ank = pt(pose, sides[i][3]);
          if (!hip || !knee) { data[k] = null; continue; }
          var a = angleA(hip, knee, ank, A);
          var lifted = knee.y < hip.y + 0.015 || (a !== null && a < 96 && knee.y < hip.y + 0.07);
          data[k] = { lifted: lifted, a: a, hip: hip, knee: knee };
        }
        if (!data.L && !data.R) return { lost: true };
        var out = { pct: 0 };
        for (var j = 0; j < 2; j++) {
          var kk = sides[j][0], me = data[kk], other = data[kk === 'L' ? 'R' : 'L'];
          if (!me) continue;
          /* 另一条腿要在下方支撑：对侧膝盖明显低于同侧髋（或对侧没识别到） */
          var support = !other || (other.knee.y > other.hip.y + 0.03);
          var up = !!(me.lifted && support);
          if (up && !st.up[kk]) {
            if (now - st.last[kk] >= 160) { out.count = (out.count || 0) + 1; out.quality = (me.a !== null && me.a < 82) || me.knee.y < me.hip.y - 0.03 ? 'perfect' : 'good'; st.last[kk] = now; }
            st.up[kk] = true;
          } else if (!up && me.knee.y > me.hip.y + 0.09) {
            st.up[kk] = false;
          }
          if (up) out.pct = Math.max(out.pct, 1);
          if (me.lifted && !support && !out.cue) out.cue = '左右交替抬腿，另一条腿踩稳支撑';
        }
        return out;
      }
    },
    /* 侧平举：双臂向两侧抬到与肩同高（外展 > 0.72 倍肩宽）且基本伸直 = 抬起；双手放回体侧 = 放下 */
    lateral: {
      init: function () { return { phase: 'down', last: 0 }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10);
        if (!lsh || !rsh || !lwr || !rwr) return { lost: true };
        var shw = bodyScale(pose, A);
        var eL = angleA(lsh, pt(pose, 7), lwr, A), eR = angleA(rsh, pt(pose, 8), rwr, A);
        if (eL === null || eR === null) return { lost: true };
        var outL = (lsh.x - lwr.x) * A > 0.72 * shw, outR = (rwr.x - rsh.x) * A > 0.72 * shw;
        var level = Math.abs(lwr.y - lsh.y) < 0.085 && Math.abs(rwr.y - rsh.y) < 0.085;
        var up = outL && outR && level && eL > 140 && eR > 140;
        var down = lwr.y > lsh.y + 0.12 && rwr.y > rsh.y + 0.12;
        var out = { pct: st.phase === 'up' ? 1 : (outL || outR ? 0.5 : 0) };
        if (st.phase === 'down') {
          if (up) st.phase = 'up';
          else if (outL || outR) out.cue = '两条手臂一起抬到与肩同高';
          else if (lwr.y < lsh.y - 0.1 || rwr.y < rsh.y - 0.1) out.cue = '抬到与肩同高就行，别耸肩';
        } else {
          if (down) {
            if (now - st.last >= 280) { out.count = 1; out.quality = (eL > 155 && eR > 155) ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'down';
          } else if (!level && (outL || outR)) {
            out.cue = '抬到与肩同高，停一拍再放下';
          } else if (lwr.y < lsh.y - 0.1 || rwr.y < rsh.y - 0.1) {
            out.cue = '别举过头顶，与肩同高即可';
          }
        }
        return out;
      }
    },
    /* 扩胸开合：双臂在胸前合拢 ↔ 向两侧水平打开到与肩同高（展开宽度按肩宽倍数 1.9 开 / 2.4 宽，手臂要伸直） */
    chest: {
      init: function () { return { phase: 'close', last: 0, wide: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10);
        if (!lsh || !rsh || !lwr || !rwr) return { lost: true };
        var shw = Math.abs((rsh.x - lsh.x) * A);
        if (shw < 0.05) return { lost: true };
        var spread = Math.abs((rwr.x - lwr.x) * A) / shw;
        var eL = angleA(lsh, pt(pose, 7), lwr, A), eR = angleA(rsh, pt(pose, 8), rwr, A);
        var straight = (eL === null || eL > 138) && (eR === null || eR > 138);
        var level = Math.abs(lwr.y - lsh.y) < 0.11 && Math.abs(rwr.y - rsh.y) < 0.11;
        var open = level && spread > 1.9 && straight;
        var wide = level && spread > 2.4 && straight;
        var close = spread < 0.92 && lwr.y > lsh.y - 0.04 && rwr.y > rsh.y - 0.04;
        var out = { pct: open ? 1 : Math.max(0, Math.min(1, (spread - 0.9) / 1)) };
        if (st.phase === 'close') {
          if (open) { st.phase = 'open'; st.wide = wide; }
          else if (spread > 1.3 && !level) out.cue = '双臂抬到与肩同高再打开';
          else if (spread > 1.3 && !straight) out.cue = '打开时手臂伸直，别弯肘';
        } else {
          if (wide) st.wide = true;
          if (close) {
            if (now - st.last >= 260) { out.count = 1; out.quality = st.wide ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'close'; st.wide = false;
          } else if (!open && !straight && spread > 1.3) out.cue = '手臂伸直，向两侧打开到与肩同高';
          else if (!open) out.cue = '向两侧打开到与肩同高，再慢慢合拢';
        }
        return out;
      }
    },
    /* 侧腰拉伸：双肩连线（等比例坐标）相对水平面倾斜 ≥15° 进入、≥24° 完美，髋保持水平才能计 */
    sidebend: {
      init: function () { return { phase: 'up', last: 0, peak: 0 }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lhp = pt(pose, 11), rhp = pt(pose, 12);
        if (!lsh || !rsh) return { lost: true };
        var dx = (rsh.x - lsh.x) * A, dy = rsh.y - lsh.y;
        if (Math.abs(dx) < 0.05) return { lost: true };
        var tilt = Math.atan2(dy, dx) * 180 / Math.PI;   /* 右肩下沉为正：向右侧弯 */
        var levelHip = !lhp || !rhp || Math.abs(rhp.y - lhp.y) < 0.085;
        var at = Math.abs(tilt);
        var out = { pct: Math.min(1, at / 28) };
        if (st.phase === 'up') {
          if (at >= 15 && levelHip) { st.phase = 'bent'; st.peak = at; }
          else if (at >= 15 && !levelHip) out.cue = '骨盆稳住，别跟着身体一起歪';
          else if (at >= 7) out.cue = '再往侧面弯一点，感受侧腰拉伸';
        } else {
          if (at > st.peak) st.peak = at;
          if (!levelHip) out.cue = '骨盆稳住，不要跟着身体歪';
          if (at <= 6) {
            if (now - st.last >= 300) { out.count = 1; out.quality = st.peak >= 24 ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'up'; st.peak = 0;
          } else if (at < 12) {
            out.cue = '慢慢回到中间，再换另一侧';
          }
        }
        return out;
      }
    },
    /* 波比跳（原地简化）：下蹲到底（膝角 < 120° 进入，< 103° 记深）→ 站直并把双臂伸直举过头顶算一次 */
    burpee: {
      init: function () { return { phase: 'up', last: 0, deep: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var l = angleA(pt(pose, 11), pt(pose, 13), pt(pose, 15), A);
        var r = angleA(pt(pose, 12), pt(pose, 14), pt(pose, 16), A);
        var k = avg(l, r);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10);
        if (k === null || !lsh || !rsh || !lwr || !rwr) return { lost: true };
        var eL = angleA(lsh, pt(pose, 7), lwr, A), eR = angleA(rsh, pt(pose, 8), rwr, A);
        var armsStraight = (eL === null || eL > 148) && (eR === null || eR > 148);
        var up = k > 152;
        var armsUp = armsStraight && lwr.y < lsh.y - 0.03 && rwr.y < rsh.y - 0.03;
        var out = { pct: Math.min(1, Math.max(0, (168 - k) / 72)) };
        if (st.phase === 'up') {
          if (k < 120) { st.phase = 'down'; st.deep = false; }
          else if (k < 142) out.cue = '再蹲低一点，蹲到大腿接近水平';
        } else {
          if (k < 103) st.deep = true;
          if (up && armsUp) {
            if (now - st.last >= 320) { out.count = 1; out.quality = st.deep ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'up'; st.deep = false;
          } else if (up && !armsUp) {
            out.cue = '站起同时双臂伸直举过头顶才算一次';
          } else if (!up && !st.deep) {
            out.cue = '蹲到底再起身，别只弯一点';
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
    } else if (rule === 'chest') {
      /* 合拢（0）：双手在胸前靠近；打开（1）：双臂向两侧平举到与肩同高（展开约为肩宽 2.6 倍） */
      var lx = lerp(0.465, 0.22, c), rx = lerp(0.535, 0.78, c);
      var wy = lerp(0.37, 0.305, c);
      p[9].x = lx; p[9].y = wy; p[10].x = rx; p[10].y = wy;
      p[7].x = lerp(0.435, 0.33, c); p[7].y = lerp(0.42, 0.335, c);
      p[8].x = lerp(0.565, 0.67, c); p[8].y = lerp(0.42, 0.335, c);
    } else if (rule === 'sidebend') {
      /* 侧弯：s = +1 向右弯（右肩下沉），alt 为 1 时向左弯 */
      var sg = alt ? -1 : 1;
      p[6].y += 0.06 * c * sg; p[6].x += 0.025 * c * sg;
      p[5].y -= 0.06 * c * sg; p[5].x += 0.025 * c * sg;
      p[0].x += 0.075 * c * sg; p[0].y += 0.012 * c;
      p[3].x += 0.06 * c * sg; p[4].x += 0.06 * c * sg;
      /* 上方手臂举过头顶画弧，下方手臂沿体侧下滑 */
      var upW = sg > 0 ? 9 : 10, loW = sg > 0 ? 10 : 9, upE = sg > 0 ? 7 : 8, loE = sg > 0 ? 8 : 7;
      p[upW].x = 0.5 + sg * 0.02 + sg * 0.21 * c; p[upW].y = 0.56 - 0.47 * c;
      p[upE].x = 0.5 + sg * 0.05 * c; p[upE].y = 0.40 - 0.12 * c;
      p[loW].x = 0.65 + sg * 0.115 * c; p[loW].y = 0.56 + 0.15 * c;
      p[loE].x = 0.64 + sg * 0.06 * c; p[loE].y = 0.44 + 0.07 * c;
    } else if (rule === 'burpee') {
      /* 站立举臂（0）↔ 深蹲（1）：下蹲时重心下降、双臂放低，起身还原并双臂举过头顶 */
      var down = c, drop2 = 0.202 * down;
      p[11].y += drop2; p[12].y += drop2;
      p[5].y += drop2 * 0.92; p[6].y += drop2 * 0.92;
      p[7].y += drop2 * 0.92; p[8].y += drop2 * 0.92;
      p[9].y += drop2 * 0.92; p[10].y += drop2 * 0.92;
      p[0].y += 0.03 * down; p[3].y += 0.03 * down; p[4].y += 0.03 * down;
      p[13].y += 0.01 * down; p[14].y += 0.01 * down;
      p[13].x = 0.44 - 0.045 * down; p[14].x = 0.56 + 0.045 * down;
      /* 手臂：站立时竖直上举，蹲下时向前下方放下 */
      p[9].x = lerp(0.345, 0.36, down); p[9].y = lerp(0.075, 0.555, down);
      p[10].x = lerp(0.655, 0.64, down); p[10].y = lerp(0.075, 0.555, down);
      p[7].x = lerp(0.375, 0.375, down); p[7].y = lerp(0.19, 0.43, down);
      p[8].x = lerp(0.625, 0.625, down); p[8].y = lerp(0.19, 0.43, down);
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

  /* 牛马一分钟同款卡通人物（坐班小哥：深色短发 + 蓝头带 + 白衬衫蓝马甲 + 深色长裤 + 白球鞋）
     直接由 17 个关键点驱动，替换原来的火柴人；体感主舞台与镜像跟练共用 */
  function drawFigure(ctx, W, H, pose, colors, o) {
    o = o || {};
    var padX = W * 0.15, padTop = H * 0.07, padBot = H * 0.05;
    function X(p) { return padX + p.x * (W - padX * 2); }
    function Y(p) { return padTop + p.y * (H - padTop - padBot); }
    function P(i) { var k = pose && pose[i]; return k && (k.score === undefined || k.score >= 0.2) ? k : null; }
    var segs = [[5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 13], [13, 15], [12, 14], [14, 16], [5, 6], [11, 12]];
    var ghost = !!o.ghost;
    var scale = Math.min(W, H * 1.4);
    var C = colors || { accent: '#c9ff3d', accent2: '#8ff0ff' };

    if (ghost) {
      ctx.save();
      if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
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

    var sL = P(5), sR = P(6), eL = P(7), eR = P(8), wL = P(9), wR = P(10);
    var hL = P(11), hR = P(12), kL = P(13), kR = P(14), aL = P(15), aR = P(16), nose = P(0);
    var skin = '#f3c49d', skinD = '#d9a378', hair = '#1b2330', band = '#3f86d8', bandHi = '#8ec2f6';
    var shirt = '#f3f6fa', shirtFar = '#c9d4e2', vest = '#3b7ed6', vestFar = '#2f66b3';
    var pants = '#2b3544', pantsFar = '#222936', shoe = '#f7f9fc', shoeFar = '#cfd8e4', sole = '#3b7ed6';
    var limbW = Math.max(5, scale * 0.058);
    var armW = Math.max(4, scale * 0.05);
    var edge = Math.max(1.6, scale * 0.011);

    function strokeLimb(pts, width, fill, far) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (!far) { ctx.shadowColor = hexA(C.accent, 0.32); ctx.shadowBlur = scale * 0.03; }
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = width + edge * 2;
      ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
      for (var i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i]), Y(pts[i]));
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = fill; ctx.lineWidth = width;
      ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
      for (var i2 = 1; i2 < pts.length; i2++) ctx.lineTo(X(pts[i2]), Y(pts[i2]));
      ctx.stroke();
      ctx.restore();
    }
    function hand(p, far) {
      if (!p) return;
      ctx.save();
      ctx.beginPath(); ctx.arc(X(p), Y(p), Math.max(2.8, armW * 0.46), 0, Math.PI * 2);
      ctx.fillStyle = far ? skinD : skin; ctx.fill();
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = edge; ctx.stroke();
      ctx.restore();
    }
    function shoeAt(ankle, knee, hip, farSide) {
      if (!ankle) return;
      var cx = X(ankle), cy = Y(ankle);
      var dirX = (knee ? (ankle.x - knee.x) : 0) + (knee ? (ankle.x - knee.x) : 0.02);
      dirX = dirX >= 0 ? 1 : -1;
      var w = Math.max(10, scale * 0.072), h = Math.max(7, scale * 0.044);
      ctx.save();
      ctx.translate(cx + dirX * w * 0.18, cy + h * 0.18);
      ctx.beginPath(); ctx.ellipse(0, 0, w * 0.62, h * 0.52, 0, 0, Math.PI * 2);
      ctx.fillStyle = farSide ? shoeFar : shoe; ctx.fill();
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = edge; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-w * 0.42, h * 0.2); ctx.lineTo(w * 0.46, h * 0.2);
      ctx.strokeStyle = sole; ctx.lineWidth = Math.max(2, h * 0.24); ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
    }

    /* 远侧腿 / 远侧手臂（颜色压暗，区分前后） */
    if (hR && kR && aR) strokeLimb([hR, kR, aR], limbW, pantsFar, true);
    shoeAt(aR, kR, hR, true);
    if (sR && eR && wR) strokeLimb([sR, eR, wR], armW, shirtFar, true);
    hand(wR, true);

    /* 近侧腿 + 白球鞋 */
    if (hL && kL && aL) strokeLimb([hL, kL, aL], limbW, pants, false);
    shoeAt(aL, kL, hL, false);

    /* 躯干：蓝马甲 + 白衬衫领口 */
    if (sL && sR && hL && hR) {
      var sx1 = X(sL), sy1 = Y(sL), sx2 = X(sR), sy2 = Y(sR), hx1 = X(hL), hy1 = Y(hL), hx2 = X(hR), hy2 = Y(hR);
      var mx = (sx1 + sx2) / 2, my = (sy1 + sy2) / 2, hmy = (hy1 + hy2) / 2;
      var dxs = sx2 - sx1, dys = sy2 - sy1, sw = Math.hypot(dxs, dys) || 1;
      var px = -dys / sw, py = dxs / sw;           /* 肩线法向：用来加宽肩膀 */
      var padS = Math.max(3, scale * 0.02), padH = Math.max(2.5, scale * 0.016);
      var tx = hx2 - hx1, ty = hy2 - hy1, tw = Math.hypot(tx, ty) || 1;
      var qx = -ty / tw, qy = tx / tw;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx1 + px * padS, sy1 + py * padS);
      ctx.quadraticCurveTo(mx + px * (padS + 3), my + py * (padS + 3), sx2 - px * padS, sy2 - py * padS);
      ctx.lineTo(hx2 - qx * padH, hy2 - qy * padH);
      ctx.lineTo(hx1 + qx * padH, hy1 + qy * padH);
      ctx.closePath();
      ctx.fillStyle = vest; ctx.fill();
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = edge; ctx.lineJoin = 'round'; ctx.stroke();
      /* 马甲受光面 + 白色衬衫 V 领 */
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(mx, my); ctx.lineTo(hx1, hy1); ctx.lineTo(hx1 - padH, hy1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.moveTo(mx, my - edge);
      ctx.lineTo(mx + Math.max(4, sw * 0.2), my + Math.max(6, scale * 0.035));
      ctx.lineTo(mx, my + Math.max(12, scale * 0.09));
      ctx.lineTo(mx - Math.max(4, sw * 0.2), my + Math.max(6, scale * 0.035));
      ctx.closePath(); ctx.fill();
      ctx.restore();
      /* 马甲中线拉链 */
      ctx.save();
      ctx.strokeStyle = 'rgba(13,21,32,.38)'; ctx.lineWidth = Math.max(1.2, edge * 0.8); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mx, my + Math.max(12, scale * 0.09)); ctx.lineTo(mx, hmy); ctx.stroke();
      ctx.restore();
    } else if (sL && hL) {
      strokeLimb([sL, hL], Math.max(8, scale * 0.085), vest, false);
    } else if (sR && hR) {
      strokeLimb([sR, hR], Math.max(8, scale * 0.085), vestFar, true);
    }

    /* 近侧手臂（白衬衫袖子）+ 手 */
    if (sL && eL && wL) strokeLimb([sL, eL, wL], armW, shirt, false);
    else if (sL && wL) strokeLimb([sL, wL], armW, shirt, false);
    hand(wL, false);

    /* 脖子 + 头（短发 + 蓝头带 + 卡通五官）：头往肩膀方向收一点，避免长脖子 */
    var head = nose || (P(3) && P(4) ? { x: (P(3).x + P(4).x) / 2, y: (P(3).y + P(4).y) / 2 - 0.02 } : null);
    var shMid2 = (sL && sR) ? { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 } : null;
    var hr = Math.max(10, scale * 0.056);
    if (head) {
      var hx = X(head), hy = Y(head) - scale * 0.01;
      if (shMid2) {
        var shX = X(shMid2), shY = Y(shMid2);
        var topLimit = shY - hr * 1.02;
        if (hy > topLimit) hy = topLimit;
        hy = hy + (topLimit - hy) * 0.62;
        ctx.save();
        ctx.strokeStyle = '#0d1520'; ctx.lineWidth = Math.max(6, scale * 0.042) + edge * 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy + hr * 0.55); ctx.lineTo(shX, shY); ctx.stroke();
        ctx.strokeStyle = skinD; ctx.lineWidth = Math.max(5, scale * 0.036);
        ctx.beginPath(); ctx.moveTo(hx, hy + hr * 0.55); ctx.lineTo(shX, shY); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      /* 头轮廓 + 皮肤 */
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fillStyle = skin; ctx.fill();
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = Math.max(1.8, edge); ctx.stroke();
      /* 头发：顶部深色 + 刘海 */
      ctx.save();
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.moveTo(hx - hr, hy - hr * 0.12);
      ctx.quadraticCurveTo(hx - hr * 0.9, hy - hr * 1.25, hx + hr * 0.1, hy - hr * 1.18);
      ctx.quadraticCurveTo(hx + hr * 1.02, hy - hr * 1.12, hx + hr, hy - hr * 0.08);
      ctx.lineTo(hx + hr * 0.72, hy - hr * 0.36);
      ctx.lineTo(hx + hr * 0.42, hy - hr * 0.16);
      ctx.lineTo(hx + hr * 0.05, hy - hr * 0.44);
      ctx.lineTo(hx - hr * 0.4, hy - hr * 0.18);
      ctx.closePath(); ctx.fill();
      /* 蓝色头带 */
      ctx.fillStyle = band;
      ctx.beginPath();
      ctx.moveTo(hx - hr * 1.02, hy - hr * 0.5);
      ctx.quadraticCurveTo(hx, hy - hr * 0.78, hx + hr * 1.02, hy - hr * 0.5);
      ctx.lineTo(hx + hr * 1.0, hy - hr * 0.18);
      ctx.quadraticCurveTo(hx, hy - hr * 0.42, hx - hr * 1.0, hy - hr * 0.18);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = bandHi; ctx.lineWidth = Math.max(1, hr * 0.08); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - hr * 0.62, hy - hr * 0.55); ctx.quadraticCurveTo(hx - hr * 0.1, hy - hr * 0.68, hx + hr * 0.32, hy - hr * 0.6); ctx.stroke();
      ctx.restore();
      /* 耳朵 */
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.arc(hx - hr * 0.96, hy + hr * 0.08, hr * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = Math.max(1.2, edge * 0.8); ctx.stroke();
      /* 眼睛 / 眉毛 / 微笑 */
      ctx.fillStyle = '#1b2330';
      ctx.beginPath(); ctx.arc(hx + hr * 0.3, hy + hr * 0.08, Math.max(1.3, hr * 0.11), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + hr * 0.68, hy + hr * 0.08, Math.max(1.2, hr * 0.1), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hair; ctx.lineWidth = Math.max(1.2, hr * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx + hr * 0.2, hy - hr * 0.12); ctx.lineTo(hx + hr * 0.4, hy - hr * 0.16); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + hr * 0.58, hy - hr * 0.16); ctx.lineTo(hx + hr * 0.78, hy - hr * 0.1); ctx.stroke();
      ctx.strokeStyle = '#9a4a3a'; ctx.lineWidth = Math.max(1.2, hr * 0.09);
      ctx.beginPath(); ctx.arc(hx + hr * 0.36, hy + hr * 0.26, hr * 0.34, 0.15, Math.PI - 0.55); ctx.stroke();
      ctx.restore();
    }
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
      /* 摄像头模式：在角色后面画一个半透明参考虚影（标准动作顶点，左右交替提示下一个动作） */
      var alt = Math.floor((now || 0) / 1400) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, alt), C, { ghost: true });
      /* 动作残影：上一帧姿态淡淡拖在后面，动态感更强 */
      if (S.trailPose) drawFigure(ctx, W, H, S.trailPose, C, { ghost: true, alpha: 0.45 });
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

    /* 计次爆点：光圈扩散 + 「完美」字样上浮，给到即时爽感 */
    if (S.burstAt && now !== undefined && now - S.burstAt < 560 && now >= S.burstAt) {
      var bk = (now - S.burstAt) / 560;
      ctx.save();
      ctx.globalAlpha = (1 - bk) * 0.75;
      ctx.strokeStyle = S.burstQ === 'perfect' ? C.accent : C.accent2;
      ctx.lineWidth = 3;
      var cy = H * 0.5;
      var R = Math.min(W, H) * (0.26 + 0.3 * bk);
      ctx.beginPath(); ctx.ellipse(W / 2, cy, R, R * 0.86, 0, 0, Math.PI * 2); ctx.stroke();
      if (S.burstQ === 'perfect') {
        ctx.globalAlpha = 1 - bk;
        ctx.fillStyle = C.accent;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = '800 ' + Math.round(Math.min(W, H) * 0.085) + 'px system-ui, -apple-system, "PingFang SC", sans-serif';
        ctx.fillText('完美', W / 2, H * 0.17 - bk * 16);
      }
      ctx.restore();
    }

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

  /* 高清摄像头：优先 1280×720 @30fps（让 2~3 米外的全身更清晰、关键点更稳），
     设备不支持时自动退回 640×480，不会因此报「打不开摄像头」 */
  function openCameraStream() {
    var HD = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, aspectRatio: { ideal: 16 / 9 }, frameRate: { ideal: 30 } };
    var SD = { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } };
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return Promise.reject(new Error('nocamera'));
    return md.getUserMedia({ video: HD, audio: false }).catch(function (err) {
      var name = (err && (err.name || err.message)) || '';
      if (/Overconstrained|NotFound|TypeError|NotReadable/i.test(name)) return md.getUserMedia({ video: SD, audio: false });
      throw err;
    });
  }

  /* 摄像头小窗上的骨架描点：把关键点按「视频等比裁切（object-fit: cover）」映射到画布上，
     与 CSS 镜像后的视频画面对齐，让用户一眼看到系统识别到了自己 */
  function drawSkeleton(canvas, pose, colors, ar) {
    var ctx = canvas && canvas.getContext && canvas.getContext('2d');
    if (!ctx) return;
    var box = fitCanvas(canvas);
    if (!box.w || !box.h) return;
    ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
    ctx.clearRect(0, 0, box.w, box.h);
    if (!pose) return;
    var A = arOf(ar);
    var sc = Math.max(box.w / A, box.h);
    var ox = (box.w - A * sc) / 2, oy = (box.h - sc) / 2;
    function P(i) { var k = pose[i]; return (k && (k.score === undefined || k.score >= 0.2)) ? k : null; }
    function X(k) { return ox + k.x * A * sc; }
    function Y(k) { return oy + k.y * sc; }
    var C = colors || { accent: '#c9ff3d', accent2: '#8ff0ff' };
    var sL = P(5), sR = P(6), eL = P(7), eR = P(8), wL = P(9), wR = P(10);
    var hL = P(11), hR = P(12), kL = P(13), kR = P(14), aL = P(15), aR = P(16), nose = P(0);
    var lw = Math.max(2.4, box.w * 0.032);
    function limb(pts, color, w) {
      if (pts.length < 2) return;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(7,12,18,.85)'; ctx.lineWidth = w + 2;
      ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
      for (var i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i]), Y(pts[i]));
      ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
      for (var j = 1; j < pts.length; j++) ctx.lineTo(X(pts[j]), Y(pts[j]));
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    if (hR && kR && aR) limb([hR, kR, aR], '#232b38', lw);
    if (sR && eR && wR) limb([sR, eR, wR], '#c9d4e2', lw * 0.85);
    if (hL && kL && aL) limb([hL, kL, aL], '#2f3948', lw);
    if (sL && sR && hL && hR) {
      ctx.beginPath(); ctx.moveTo(X(sL), Y(sL)); ctx.lineTo(X(sR), Y(sR)); ctx.lineTo(X(hR), Y(hR)); ctx.lineTo(X(hL), Y(hL)); ctx.closePath();
      ctx.fillStyle = '#3b7ed6'; ctx.fill();
      ctx.strokeStyle = 'rgba(7,12,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (sL && eL && wL) limb([sL, eL, wL], '#f3f6fa', lw * 0.9);
    /* 头：皮肤 + 短发 + 蓝头带 */
    var head = nose || (P(3) && P(4) ? { x: (P(3).x + P(4).x) / 2, y: (P(3).y + P(4).y) / 2 } : null);
    if (head) {
      var hx = X(head), hy = Y(head), hr = Math.max(5, box.w * 0.062);
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fillStyle = '#f3c49d'; ctx.fill();
      ctx.strokeStyle = 'rgba(7,12,18,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#1b2330'; ctx.beginPath(); ctx.arc(hx, hy - hr * 0.55, hr * 1.02, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f86d8'; ctx.fillRect(hx - hr, hy - hr * 0.46, hr * 2, hr * 0.36);
      ctx.restore();
    }
    ctx.restore();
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
    var pip = opts.pip || null;            /* 摄像头小窗上的骨架叠加画布（可选） */
    var weight = Number(opts.weight) || 60;
    var total = Math.max(3, Number(opts.seconds) || game.sec);
    var cdLen = opts.cd !== undefined ? Number(opts.cd) : (FitMotion.countdown != null ? Number(FitMotion.countdown) : 3);
    var onUpdate = typeof opts.onUpdate === 'function' ? opts.onUpdate : function () {};
    var onFinish = typeof opts.onFinish === 'function' ? opts.onFinish : function () {};
    var onError = typeof opts.onError === 'function' ? opts.onError : function () {};
    var onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function () {};

    var S = {
      game: game, mode: mode, phase: 'idle', count: 0, perfect: 0, score: 0, combo: 0, bestCombo: 0, maxMult: 1,
      left: total, cd: cdLen, startAt: 0, rule: RULES[game.rule].init(), smooth: null, rawPose: null, trailPose: null,
      detectedAt: 0, detectAt: 0, detecting: false, detector: null, stream: null,
      cue: '', cueUntil: 0, amp: 0, cycle: 0, pulseCount: 0, demoAcc: 0, lastTick: 0, lastHud: '',
      raf: 0, running: false, colorsAt: 0, colors: null, offTap: null, offSensor: null,
      lastShake: 0, sensorBase: undefined, oriented: false,
      aspect: 4 / 3, frameInfo: null, dark: false, lumaAt: 0, lumaCv: null, burstAt: 0, burstQ: 'good'
    };
    function hudFrame() {
      var f = S.frameInfo || frameCheck(null);
      if (S.dark && f.ok) return { status: 'dark', ok: false, text: '环境偏暗，到亮一点的地方识别更准', height: f.height, cx: f.cx };
      return f;
    }

    function award(q, n, now) {
      n = n || 1;
      for (var i = 0; i < n; i++) {
        S.count++; if (q === 'perfect') S.perfect++; S.combo++;
        if (S.combo > S.bestCombo) S.bestCombo = S.combo;
        var mult = S.combo >= 12 ? 3 : S.combo >= 6 ? 2 : S.combo >= 3 ? 1.5 : 1;
        if (mult > S.maxMult) S.maxMult = mult;
        var pts = Math.round(100 * mult * (q === 'perfect' ? 1.25 : 1));
        S.score += pts;
        S.lastPts = pts;
      }
      S.cue = (q === 'perfect' ? '完美动作！+' : '不错 +') + (S.lastPts || 100);
      S.cueUntil = now + 650;
      S.burstAt = now; S.burstQ = q;
    }

    function pulse(now) {
      if (S.phase !== 'play') return;
      S.amp = 1; S.pulseCount++;
      award('good', 1, now);
      if (opts.onPulse) { try { opts.onPulse(); } catch (e) { /* 忽略 */ } }
    }

    function feedPose(pose, now) {
      if (!pose) return;
      S.trailPose = S.rawPose;
      S.smooth = smoothPose(S.smooth, pose);
      S.rawPose = S.smooth;
      S.detectedAt = now;
      S.frameInfo = frameCheck(S.smooth, S.aspect);
      if (S.phase !== 'play') return;
      var res = RULES[game.rule].step(S.smooth, S.rule, now, S.aspect);
      if (!res || res.lost) return;
      if (res.count) award(res.quality || 'good', res.count, now);
      if (res.cue && now > S.cueUntil) { S.cue = res.cue; S.cueUntil = now + 1200; }
    }

    function detectOnce(now) {
      var vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
      if (video && video.videoWidth && video.videoHeight) S.aspect = video.videoWidth / video.videoHeight;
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
        lost: S.mode === 'camera' && S.phase === 'play' && (!S.rawPose || now - S.detectedAt > 1200),
        frame: S.mode === 'camera' ? hudFrame() : null
      };
      var key = JSON.stringify(data);
      if (key === S.lastHud) return;
      S.lastHud = key;
      onUpdate(data);
    }

    function sampleLuma() {
      try {
        if (!video || !video.videoWidth) return null;
        if (!S.lumaCv) { S.lumaCv = document.createElement('canvas'); S.lumaCv.width = 16; S.lumaCv.height = 12; }
        var lc = S.lumaCv.getContext('2d', { willReadFrequently: true });
        if (!lc) return null;
        lc.drawImage(video, 0, 0, 16, 12);
        var d = lc.getImageData(0, 0, 16, 12).data, sum = 0;
        for (var i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
        return sum / (d.length / 4);
      } catch (e) { return null; }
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
        /* 每 2 秒采一次画面平均亮度：太暗就提示换到亮处（只读本地小采样，不保存画面） */
        if (video && video.readyState >= 2 && now - S.lumaAt > 2000) {
          S.lumaAt = now;
          var lv = sampleLuma();
          if (lv !== null) S.dark = lv < 46;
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
      if (pip) drawSkeleton(pip, S.mode === 'camera' && now - S.detectedAt < 900 ? S.rawPose : null, S.colors, S.aspect);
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
        p = openCameraStream();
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
        count: S.count, perfect: S.perfect, score: S.score, bestCombo: S.bestCombo, mult: S.maxMult,
        duration: Math.round(elapsed), kcal: kcal, repsPerMin: Math.round(S.count / elapsed * 60)
      };
      stop(true);
      try { emitHud(now); } catch (e) { /* 忽略 */ }
      onFinish(res);
    }

    function start() {
      if (S.running) return;
      S.running = true; S.phase = 'countdown'; S.cd = cdLen; S.lastTick = 0; S.left = total;
      S.count = 0; S.perfect = 0; S.score = 0; S.combo = 0; S.bestCombo = 0; S.maxMult = 1;
      S.rule = RULES[game.rule].init(); S.smooth = null; S.rawPose = null; S.trailPose = null; S.detectedAt = 0;
      S.cue = ''; S.cueUntil = 0; S.amp = 0; S.cycle = 0; S.pulseCount = 0; S.demoAcc = 0;
      S.sensorBase = undefined; S.lastShake = 0; S.startAt = 0; S.lastHud = '';
      S.frameInfo = null; S.dark = false; S.lumaAt = 0; S.burstAt = 0; S.burstQ = 'good';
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
      if (pip) { try { var pc = pip.getContext && pip.getContext('2d'); if (pc) pc.clearRect(0, 0, pip.width, pip.height); } catch (e) {} }
      if (S.phase !== 'done') S.phase = 'idle';
      if (FitMotion.active === controller) FitMotion.active = null;
      if (!silent) onStatus('');
    }

    var controller = {
      game: game, start: start, stop: function () { stop(false); },
      finish: function () { finish(nowMs()); },
      pulse: function () { pulse(nowMs()); },
      injectPose: function (pose) { feedPose(pose, nowMs()); },
      getState: function () { return { phase: S.phase, count: S.count, perfect: S.perfect, score: S.score, combo: S.combo, left: S.left, mode: mode, live: !!S.rawPose }; }
    };
    return controller;
  }

  /* ============================================================
     体感跟练镜像（动态指导图的「体感跟练」）：摄像头骨骼实时驱动角色，不计数
     opts: { canvas, video, onStatus, onError, onLive }
     ============================================================ */
  function drawMirrorFrame(ctx, W, H, M, now) {
    var C = M.colors || readColors();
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
    ctx.save();
    ctx.strokeStyle = hexA(C.accent, 0.2); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.94, W * 0.26, H * 0.045, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    var live = !!(M.rawPose && now - M.detectedAt < 1300);
    if (live) {
      drawFigure(ctx, W, H, M.rawPose, C, {});
    } else {
      /* 待机：角色轻轻呼吸起伏（轻微下蹲），提示等待摄像头里的你 */
      var br = 0.05 + 0.07 * (1 + Math.sin((now || 0) / 620)) / 2;
      drawFigure(ctx, W, H, demoPose('squat', 1, 0), C, { ghost: true });
      drawFigure(ctx, W, H, demoPose('squat', 0.1 + br, 0), C, {});
    }
  }

  function createMirror(opts) {
    opts = opts || {};
    var canvas = opts.canvas || null, video = opts.video || null;
    var onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function () {};
    var onError = typeof opts.onError === 'function' ? opts.onError : function () {};
    var onLive = typeof opts.onLive === 'function' ? opts.onLive : function () {};
    var M = {
      running: false, phase: 'idle', rawPose: null, smooth: null, detectedAt: 0, detectAt: 0,
      detecting: false, detector: null, stream: null, colors: null, colorsAt: 0, raf: 0, live: false,
      aspect: 4 / 3
    };
    function paint(now) {
      var ctx = canvas && canvas.getContext && canvas.getContext('2d');
      if (!ctx) return;
      var box = fitCanvas(canvas);
      if (!box.w || !box.h) return;
      if (!M.colors || now - M.colorsAt > 1000) { M.colors = readColors(); M.colorsAt = now; }
      ctx.setTransform(box.dpr, 0, 0, box.dpr, 0, 0);
      drawMirrorFrame(ctx, box.w, box.h, M, now);
    }
    function feed(pose, now) {
      if (!pose) return;
      M.smooth = smoothPose(M.smooth, pose);
      M.rawPose = M.smooth;
      M.detectedAt = now;
      if (!M.live) { M.live = true; onLive(true); onStatus('已识别到你的动作：角色正在实时镜像'); }
    }
    function detectOnce(now) {
      var vw = (video && video.videoWidth) || 640, vh = (video && video.videoHeight) || 480;
      if (video && video.videoWidth && video.videoHeight) M.aspect = video.videoWidth / video.videoHeight;
      var p;
      try { p = M.detector.estimatePoses(video, { maxPoses: 1, flipHorizontal: false }); }
      catch (e) { M.detecting = false; return; }
      Promise.resolve(p).then(function (list) {
        M.detecting = false;
        var kp = list && list[0] && list[0].keypoints;
        var pose = kp ? normalizePose(kp, vw, vh) : null;
        if (pose) feed(pose, now);
      }).catch(function () { M.detecting = false; });
    }
    function frame(ts) {
      if (!M.running) return;
      var now = ts || nowMs();
      if (M.detector && video && video.readyState >= 2 && now - M.detectAt > 66 && !M.detecting) {
        M.detectAt = now; M.detecting = true; detectOnce(now);
      }
      if (canvas) paint(now);
      if (M.live && M.rawPose && now - M.detectedAt > 1400) { M.live = false; onLive(false); onStatus('没看到你：请站到镜头前，让全身入镜'); }
      M.raf = requestAnimationFrame(frame);
    }
    function fail(kind) {
      var msg = '摄像头启动失败';
      if (kind === 'permission') msg = '没有拿到摄像头权限：请在地址栏允许摄像头后重试，或切回「原版动态」。';
      else if (kind === 'model') msg = '动作识别引擎加载失败（首次需要联网加载）：可以先切回「原版动态」。';
      else if (kind === 'nocamera') msg = '当前环境无法使用摄像头（需要通过 HTTPS 或 localhost 打开，且设备有摄像头），可切回「原版动态」。';
      stop();
      try { paint(nowMs()); } catch (e) { /* 保留一帧待机角色 */ }
      onError(msg);
    }
    function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { fail('nocamera'); return; }
      onStatus('正在请求摄像头权限…');
      var p;
      try { p = openCameraStream(); }
      catch (e) { fail('nocamera'); return; }
      p.then(function (stream) {
        if (!M.running) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} return; }
        M.stream = stream;
        if (video) {
          video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', '');
          var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
        }
        onStatus('正在加载动作识别引擎（首次约 3–5 MB，之后走缓存）…');
        return ensureModel();
      }).then(function (det) {
        if (!det || !M.running) return;
        M.detector = det;
        onStatus('已就绪：让全身进入画面，角色会跟着你的动作动');
      }).catch(function (err) {
        if (!M.running) return;
        var name = (err && (err.name || err.message)) || '';
        if (/NotAllowed|Permission|SecurityError/i.test(name)) fail('permission');
        else if (/NotFound|Devices|Overconstrained/i.test(name)) fail('nocamera');
        else fail('model');
      });
    }
    function start() {
      if (M.running) return;
      M.running = true; M.phase = 'waiting'; M.live = false; M.rawPose = null; M.smooth = null; M.detectedAt = 0;
      FitMotion.mirror = controller;
      paint(nowMs());
      M.raf = requestAnimationFrame(frame);
      initCamera();
    }
    function stop() {
      M.running = false;
      if (M.raf) { try { cancelAnimationFrame(M.raf); } catch (e) {} M.raf = 0; }
      if (M.stream) { try { M.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} M.stream = null; }
      if (video) { try { video.srcObject = null; } catch (e) {} }
      if (FitMotion.mirror === controller) FitMotion.mirror = null;
    }
    var controller = {
      start: start, stop: stop,
      injectPose: function (pose) { feed(pose, nowMs()); },
      getState: function () { return { running: M.running, live: M.live, hasPose: !!M.rawPose }; }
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
    version: '4.2',
    GAMES: GAMES,
    KP: KP,
    RULES: RULES,
    frameCheck: frameCheck,
    openCameraStream: openCameraStream,
    gameById: gameById,
    basePose: basePose,
    demoPose: demoPose,
    normalizePose: normalizePose,
    smoothPose: smoothPose,
    createGame: createGame,
    createMirror: createMirror,
    preview: preview,
    capabilities: capabilities,
    ensureModel: ensureModel,
    countdown: 3,
    active: null,
    mirror: null
  };
  if (typeof window !== 'undefined') window.FitMotion = FitMotion;
})();
