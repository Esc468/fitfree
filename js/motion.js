/* ============================================================
   自在练 FitFree · 体感健身引擎（v4.9）
   - FitMotion.GAMES      体感项目：深蹲 / 开合跳 / 拳击快打 / 高抬腿 / 侧平举 /
                          扩胸开合 / 侧腰拉伸 / 波比跳挑战 / 俯卧撑挑战 / 定住！木头人舞 /
                          伸懒腰伸展 / 金鸡独立 / 原地摆臂 / 节拍摇摆（共 14 个，后 4 个为轻健身系列）
   - FitMotion.FIGURE_STYLES 角色方案：讲解骨架（当前，与动态讲解方案同款）/ Q 版小骷髅（备用，可切回）
   - FitMotion.createMirror 动态指导图「体感跟练」：摄像头骨骼实时驱动角色镜像（不计数）
   - FitMotion.Rules      纯逻辑动作判定：COCO-17 关键点 → 次数 / 质量 / 提示
   - FitMotion.FREEZE     定住！木头人舞：看左右箭头摆造型，定住倒计时内保持方向达标且不晃动算 1 次
   - FitMotion.RHYTHM     节拍摇摆：每 800ms 一拍左右交替，在拍点窗口把肩膀摆到目标侧算踩中
   - FitMotion.PROXIMITY  靠近自动触发：远近远一个循环计 1 次，无需点屏（俯卧撑 / 蹲起）
   - FitMotion.createGame 一场体感训练：倒计时 → 计时 → 姿态来源（摄像头 AI 骨骼 / 手机加速度 /
                          靠近感应 / 角色示范）→ 画布角色实时镜像 → 结算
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
      tips: ['膝盖跟着脚尖方向，不要内扣', '蹲到大腿接近水平停一拍再起身', '起身时呼气，腰背保持挺直'],
      prox: true },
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
      tips: ['下蹲时膝盖跟着脚尖，不要内扣', '站起时双臂伸直举过头顶', '节奏量力而行，累了先放慢'] },
    { id: 'pushup', name: '俯卧撑挑战', rule: 'pushup', sec: 40, kcal: 7.2, icon: 'body', target: '俯卧撑次数',
      desc: '双手撑地略宽于肩，头、肩、髋、踝成一条直线；屈肘下放到胸口接近地面，再推起至手臂伸直算一次。',
      tips: ['收紧核心，别塌腰也别撅屁股', '大臂与身体约成 45°，不要完全向两侧摊平', '手机屏幕朝上放在身前地面，靠近再远离即可自动计次'],
      prox: true },
    { id: 'freeze', name: '定住！木头人舞', rule: 'freeze', sec: 45, kcal: 5.0, icon: 'sparkle', target: '定住次数',
      desc: '跟着左 / 右箭头摆出侧倾举臂造型，音乐一停「定住！」：保持方向且不晃动，撑满黄色进度条算 1 次，晃了要重来。',
      tips: ['按箭头方向把肩带到髋的同一侧，摆出侧倾造型', '双臂举过头顶，定住时保持呼吸、别晃手腕', '顶部进度条走满就是一次完美定格，连定有加分'] },
    /* ---------- 轻健身系列（v4.8）：低强度、慢节奏，适合久坐间隙与日常放松 ---------- */
    { id: 'reach', name: '伸懒腰伸展', rule: 'reach', sec: 35, kcal: 2.6, icon: 'leaf', light: true, target: '伸展次数', demoMs: 1500, demoCycle: 1500,
      desc: '双臂从体侧向上伸直举过头顶，像刚睡醒伸个懒腰，停一拍再慢慢放下；久坐后放松肩背、唤醒身体。',
      tips: ['手臂伸直向上，举过头顶再停一拍', '肩膀放松不要耸，呼吸自然', '放下时慢慢控制，别甩手臂'] },
    { id: 'balance', name: '金鸡独立', rule: 'balance', sec: 35, kcal: 3.0, icon: 'balance', light: true, target: '站稳次数', demoMs: 1700, demoCycle: 1700,
      desc: '单脚站立，另一只脚抬起屈膝，双手向两侧打开保持平衡；稳住 1.6 秒算 1 次，左右脚都能练。',
      tips: ['眼睛看前方一个固定点更容易稳', '抬起的膝盖朝外打开，支撑脚踩实', '晃了没关系，站稳再计时'] },
    { id: 'swing', name: '原地摆臂', rule: 'swing', sec: 35, kcal: 3.4, icon: 'swing', light: true, target: '摆臂次数', demoMs: 700, demoCycle: 700,
      desc: '像轻松散步一样原地左右交替摆臂：一只手臂向前抬到胸口，另一只向后摆到体侧，肩颈跟着放松。',
      tips: ['手臂自然摆动，别耸肩', '一前一后交替，幅度不用太大', '膝盖微屈，身体放松'] },
    { id: 'sway', name: '节拍摇摆', rule: 'sway', sec: 30, kcal: 3.0, icon: 'music', light: true, target: '踩中拍子',
      desc: '跟着「啪嗒」节拍轻轻左右摇摆肩膀：拍子亮起时向箭头一侧摆过去，踩中拍点得 1 分，像随音乐晃着放松。',
      tips: ['看到 / 听到拍点再摆，别抢拍', '肩膀带着上身侧摆，骨盆稳住', '左右交替，轻松跟着节奏就好'] }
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
  function frameCheck(pose, ar, rule) {
    var A = arOf(ar);
    var prone = rule === 'pushup';
    var noneTxt = prone ? '把手机放低，让俯卧撑的头到脚都进画面' : '站到镜头前，让全身进入画面';
    if (!pose || !pose.length) return { status: 'none', ok: false, text: noneTxt, height: 0, cx: 0.5 };
    var nose = pt(pose, 0) || pt(pose, 3) || pt(pose, 4);
    var lsh = pt(pose, 5), rsh = pt(pose, 6), lhip = pt(pose, 11), rhip = pt(pose, 12);
    var lank = pt(pose, 15), rank = pt(pose, 16), lk = pt(pose, 13), rk = pt(pose, 14);
    if (!nose || !lsh || !rsh || !lhip || !rhip) return { status: 'none', ok: false, text: noneTxt, height: 0, cx: 0.5 };
    /* 俯卧撑身体横向铺开：改用水平跨度与关键点完整度判断构图，避免把「躺平」误判成「离太远」 */
    if (prone) {
      var pts = [nose, lsh, rsh, lhip, rhip, lk, rk, lank, rank].filter(Boolean);
      var minX = 1, maxX = 0, minY = 1, maxY = 0;
      for (var pi = 0; pi < pts.length; pi++) {
        if (pts[pi].x < minX) minX = pts[pi].x;
        if (pts[pi].x > maxX) maxX = pts[pi].x;
        if (pts[pi].y < minY) minY = pts[pi].y;
        if (pts[pi].y > maxY) maxY = pts[pi].y;
      }
      var span = Math.max(maxX - minX, maxY - minY);
      var pcx = (minX + maxX) / 2;
      var pout = { status: 'ok', ok: true, text: '俯卧撑已入镜，动作识别中', height: Math.round((maxY - minY) * 100) / 100, cx: Math.round(pcx * 100) / 100 };
      if (pts.length < 6 || span < 0.36) { pout.status = 'far'; pout.ok = false; pout.text = '把镜头放低一些，让头到脚都进画面'; }
      else if (minX < 0.03 || maxX > 0.97 || minY < 0.03 || maxY > 0.97) { pout.status = 'close'; pout.ok = false; pout.text = '镜头稍微后退一点，手脚别出画'; }
      else if (pcx < 0.3 || pcx > 0.7) { pout.status = pcx < 0.3 ? 'left' : 'right'; pout.ok = false; pout.text = '把手机摆在身体正前方'; }
      return pout;
    }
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
    },
    /* 俯卧撑：肘角伸直（>150°）且头-髋-踝成直线为顶点；屈肘到 <118°（<98° 记深）为底部；
       推回伸直 + 身体仍成直线才计一次，塌腰 / 撅屁股给提示而不算 */
    pushup: {
      init: function () { return { phase: 'up', last: 0, deep: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lel = pt(pose, 7), rel = pt(pose, 8);
        var lwr = pt(pose, 9), rwr = pt(pose, 10), lh = pt(pose, 11), rh = pt(pose, 12);
        var la = pt(pose, 15), ra = pt(pose, 16);
        if (!lsh || !rsh || !lel || !rel || !lwr || !rwr) return { lost: true };
        var eL = angleA(lsh, lel, lwr, A), eR = angleA(rsh, rel, rwr, A);
        var e = avg(eL, eR);
        if (e === null) return { lost: true };
        var shMid = { x: (lsh.x + rsh.x) / 2, y: (lsh.y + rsh.y) / 2 };
        var hipMid = (lh && rh) ? { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 } : null;
        var ankMid = (la && ra) ? { x: (la.x + ra.x) / 2, y: (la.y + ra.y) / 2 } : null;
        var bodyLine = (hipMid && ankMid) ? angleA(shMid, hipMid, ankMid, A) : null;
        var straightBody = bodyLine === null || bodyLine > 152;
        var out = { pct: clamp((168 - e) / 76, 0, 1) };
        if (straightBody === false && out.cue === undefined) out.cue = '收紧核心：头、髋、脚踝保持一条直线';
        if (st.phase === 'up') {
          if (e < 118 && straightBody) { st.phase = 'down'; st.deep = false; }
          else if (e < 140 && straightBody) out.cue = '再屈肘下放一点，胸口靠近地面';
          else if (straightBody === false) out.cue = '收紧核心：身体别塌腰、别撅屁股';
        } else {
          if (e < 98) st.deep = true;
          if (e > 150 && straightBody) {
            if (now - st.last >= 280) { out.count = 1; out.quality = st.deep ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'up'; st.deep = false;
          } else if (e > 150 && !straightBody) {
            out.cue = '推起时身体仍要成一条直线';
          } else if (!st.deep) {
            out.cue = '屈肘下放到胸口接近地面再推起';
          } else if (!straightBody) {
            out.cue = '别塌腰：收紧腹部，髋部跟着肩一起升降';
          }
        }
        return out;
      }
    },
    /* 伸懒腰伸展：双手伸直举过头顶（双腕高过鼻尖、双肘伸直）→ 慢慢放回肩部以下计 1 次；
       手腕举过头顶一个头高且肘完全伸直记「完美」，久坐后舒展肩背 */
    reach: {
      init: function () { return { phase: 'down', last: 0, tall: false, high: false }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lel = pt(pose, 7), rel = pt(pose, 8), lwr = pt(pose, 9), rwr = pt(pose, 10);
        if (!lsh || !rsh || !lwr || !rwr) return { lost: true };
        var eL = angleA(lsh, lel, lwr, A), eR = angleA(rsh, rel, rwr, A);
        var straight = (eL === null || eL > 142) && (eR === null || eR > 142);
        var head = pt(pose, 0) || pt(pose, 3) || pt(pose, 4);
        var headY = head ? head.y : Math.min(lsh.y, rsh.y) - 0.13;
        var shY = Math.min(lsh.y, rsh.y);
        var top = Math.min(lwr.y, rwr.y);
        var upL = lwr.y < headY - 0.02 && rwr.y < headY - 0.02;
        var up = upL && straight;
        var down = lwr.y > lsh.y + 0.14 && rwr.y > rsh.y + 0.14;
        var out = { pct: clamp((shY - top) / Math.max(0.08, shY - (headY - 0.08)), 0, 1) };
        if (st.phase === 'down') {
          if (up) {
            st.phase = 'up'; st.high = false;
            if (top < headY - 0.10 && eL > 156 && eR > 156) st.high = true;
          } else if (upL && !straight) {
            out.cue = '手臂伸直向上举，别弯肘';
          } else if (lwr.y < headY + 0.06 && rwr.y < headY + 0.06 && !up) {
            out.cue = '再举高一点，双手举过头顶';
          }
        } else {
          if (top < headY - 0.10 && eL > 156 && eR > 156) st.high = true;
          if (down) {
            if (now - st.last >= 320) { out.count = 1; out.quality = st.high ? 'perfect' : 'good'; st.last = now; }
            st.phase = 'down'; st.high = false;
          } else if (!straight) {
            out.cue = '手臂伸直，慢慢放下';
          } else if (now - st.last > 320) {
            out.cue = '停一拍，再慢慢放下手臂';
          }
        }
        return out;
      }
    },
    /* 金鸡独立：一只脚离地抬起（两踝高度差 > 0.075，> 0.12 记高）并稳定保持 1.6 秒计 1 次；
       期间髋部漂移过大判「晃了」重新计时；脚落地后才可开始下一次，左右脚都能练 */
    balance: {
      init: function () { return { side: '', hold: 0, last: 0, base: null, sway: 0, locked: false, high: 0 }; },
      step: function (pose, st, now, ar) {
        var A = arOf(ar);
        var lank = pt(pose, 15), rank = pt(pose, 16), lh = pt(pose, 11), rh = pt(pose, 12);
        if (!lank || !rank) return { lost: true };
        var diff = rank.y - lank.y;
        var lift = diff > 0.075 ? 'L' : (diff < -0.075 ? 'R' : '');
        var dt = st.last ? Math.min(150, Math.max(0, now - st.last)) : 0;
        st.last = now;
        var out = { pct: 0, side: lift, hold: st.hold || 0 };
        if (!lift) {
          if (st.side || st.hold) out.cue = st.side ? '好，换只脚再来一次' : '抬起一只脚，站稳 1.6 秒';
          st.side = ''; st.hold = 0; st.base = null; st.sway = 0; st.locked = false; st.high = 0;
          return out;
        }
        var hip = (lh && rh) ? { x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2 } : null;
        if (st.side !== lift) { st.side = lift; st.hold = 0; st.locked = false; st.sway = 0; st.base = hip; st.high = 0; }
        if (Math.abs(diff) > st.high) st.high = Math.abs(diff);
        if (st.locked) { out.pct = 1; out.side = lift; return out; }
        if (hip && st.base) {
          var drift = Math.hypot((hip.x - st.base.x) * A, hip.y - st.base.y);
          st.sway = st.sway * 0.82 + drift * 0.18;
          if (st.sway > 0.11) {
            st.hold = 0; st.sway = 0; st.base = hip;
            out.cue = '晃了！站稳再试一次'; out.reset = true;
            return out;
          }
        } else if (hip) st.base = hip;
        st.hold += dt;
        out.hold = st.hold;
        out.pct = clamp(st.hold / 1600, 0, 1);
        if (st.hold >= 1600) {
          st.locked = true;
          out.pct = 1; out.count = 1;
          out.quality = st.high > 0.12 ? 'perfect' : 'good';
          out.cue = '站得真稳！';
        } else {
          out.cue = '稳住，保持 ' + Math.max(1, Math.ceil((1600 - st.hold) / 1000)) + ' 秒';
        }
        return out;
      }
    },
    /* 原地摆臂：左右交替 —— 一侧手腕抬到胸口附近、另一侧手腕摆到髋后下方算 1 次；
       两手一起前抬不算，需要一前一后交替 */
    swing: {
      init: function () { return { last: '', at: 0, pend: '', pendAt: 0, peak: false }; },
      step: function (pose, st, now, ar) {
        var lsh = pt(pose, 5), rsh = pt(pose, 6), lwr = pt(pose, 9), rwr = pt(pose, 10), lhp = pt(pose, 11), rhp = pt(pose, 12);
        if (!lsh || !rsh || !lwr || !rwr) return { lost: true };
        var hipL = lhp ? lhp.y : lsh.y + 0.25, hipR = rhp ? rhp.y : rsh.y + 0.25;
        var fwdL = lwr.y < lsh.y + 0.075, backL = lwr.y > hipL + 0.045;
        var fwdR = rwr.y < rsh.y + 0.075, backR = rwr.y > hipR + 0.045;
        var leadL = fwdL && backR, leadR = fwdR && backL;
        var side = leadL ? 'L' : (leadR ? 'R' : '');
        var out = { pct: side ? 0.65 : 0, side: side };
        /* 摆到位（前摆腕到肩高附近且后摆腕过髋）：本轮记满幅度，结算时给「完美」 */
        if (side === 'L' && lwr.y < lsh.y + 0.03 && rwr.y > hipR + 0.07) st.peak = true;
        if (side === 'R' && rwr.y < rsh.y + 0.03 && lwr.y > hipL + 0.07) st.peak = true;
        if (st.pend && st.pend === side) {
          /* 保持前摆：等手臂回落或停满 520ms 再结算这一下，给足幅度到位时间 */
          if (now - st.pendAt >= 520) {
            out.count = 1; out.pct = 1; out.quality = st.peak ? 'perfect' : 'good';
            st.last = st.pend; st.at = now; st.pend = ''; st.peak = false;
          }
          return out;
        }
        if (st.pend && st.pend !== side) {
          /* 前摆结束，正式记一次（按保持期间的最大幅度评完美） */
          out.count = 1; out.pct = 1; out.quality = st.peak ? 'perfect' : 'good';
          st.last = st.pend; st.at = now; st.pend = ''; st.peak = false;
          if (side === st.last) return out;
        }
        if (side && side !== st.last && (!st.at || now - st.at >= 140)) {
          st.pend = side; st.pendAt = now; st.peak = false;
          if (side === 'L' && lwr.y < lsh.y + 0.03 && rwr.y > hipR + 0.07) st.peak = true;
          if (side === 'R' && rwr.y < rsh.y + 0.03 && lwr.y > hipL + 0.07) st.peak = true;
        } else if (!side && fwdL && fwdR) {
          out.cue = '一前一后交替摆臂，不要两只手一起前摆';
        } else if (st.last && now - st.at > 420) {
          out.cue = st.last === 'L' ? '换右臂向前摆' : '换左臂向前摆';
        }
        return out;
      }
    },
    /* 节拍摇摆：由 RHYTHM 状态机驱动（看拍点 → 向目标侧摆 → 踩中计次 / 没跟上重来） */
    sway: {
      init: function () { return RHYTHM.init(); },
      step: function (pose, st, now, ar) { return RHYTHM.step(pose, st, now, ar); }
    },
    /* 定住！木头人舞：由 FREEZE 状态机驱动（摆造型 → 定住保持 → 计次 / 判晃） */
    freeze: {
      init: function () { return FREEZE.init(); },
      step: function (pose, st, now, ar) { return FREEZE.step(pose, st, now, ar); }
    }
  };

  /* ============================================================
     靠近自动触发（远近远 = 1 次，v4.6）：
     输入靠近度 closeness ∈ 0~1（越大表示人离手机越近）。
     自动学习「最远 / 最近」包络，带迟滞阈值与最短周期，防止光线抖动误计；
     用于俯卧撑、深蹲这类不用手点屏幕的简单重复动作。
     ============================================================ */
  var PROXIMITY = {
    version: '1.0',
    init: function () {
      return { phase: 'far', lo: 0, hi: 1, min: 1, max: 0, peak: 0, nearAt: 0, last: 0, frames: 0, calibrated: false, range: 0 };
    },
    step: function (cl, st, now, cfg) {
      cfg = cfg || {};
      cl = clamp(Number(cl) || 0, 0, 1);
      if (st.frames === 0) { st.min = cl; st.max = cl; }
      else {
        /* 极值缓慢回落，环境光变化时能跟着重新标定 */
        st.max = Math.max(cl, st.max - 0.0006);
        st.min = Math.min(cl, st.min + 0.0006);
      }
      st.frames++;
      var range = Math.max(0, st.max - st.min);
      st.range = Math.round(range * 1000) / 1000;
      var nearT = st.min + range * (cfg.near !== undefined ? cfg.near : 0.56);
      var farT = st.min + range * (cfg.far !== undefined ? cfg.far : 0.26);
      var denom = Math.max(0.06, nearT - farT);
      var pct = clamp((cl - farT) / denom, 0, 1);
      var out = { phase: st.phase, pct: pct, level: Math.round(cl * 100), range: st.range, calibrated: st.calibrated, nearT: nearT, farT: farT };
      if (!st.calibrated && (st.frames < 6 || range < (cfg.minRange || 0.20))) {
        out.cue = '先做一次「靠近手机 → 远离」，系统正在认识远近';
        return out;
      }
      st.calibrated = true;
      out.calibrated = true;
      if (st.phase === 'far') {
        if (cl >= nearT && now - st.last >= (cfg.cooldown || 360)) {
          st.phase = 'near'; st.peak = cl; st.nearAt = now;
          out.phase = 'near'; out.cue = '靠近了！再拉开距离完成 1 次';
        } else if (cl > farT + range * 0.12) {
          out.cue = '再靠近手机一点';
        }
      } else {
        if (cl > st.peak) st.peak = cl;
        if (cl <= farT && now - st.last >= (cfg.minCycle || 320)) {
          var dur = now - st.nearAt;
          var deep = st.peak >= st.min + range * 0.80;
          st.phase = 'far'; st.peak = 0; st.last = now;
          out.phase = 'far';
          if (dur < 180) out.cue = '太快啦，稳稳地靠近再拉开';
          else { out.count = 1; out.quality = (deep && dur <= 7000) ? 'perfect' : 'good'; }
        } else if (cl > farT + range * 0.10) {
          out.cue = '拉开距离，回到「远」完成这一次';
        }
      }
      return out;
    }
  };

  /* ============================================================
     定住！木头人舞（v4.7）：
     每轮先按左 / 右箭头提示摆造型（pose），再进入「定住！」（hold）。
     hold 期间要求：1) 肩中线相对髋中线朝指定方向倾斜 ≥ 0.032（按身高归一化）
                    2) 肩 / 髋 / 双腕相对定格基准漂移 < 0.095（呼吸与轻微抖动容忍）
     撑满 holdMs 记 1 次，晃动或方向不足判 miss 并重来；摄像头、手机体感、
     角色示范共用同一状态机，纯逻辑可离线运行。
     ============================================================ */
  var FREEZE = {
    version: '1.0',
    poses: [
      { id: 'reachL', dir: -1, kind: 'reach', name: '向左倾 · 双臂高举' },
      { id: 'reachR', dir: 1, kind: 'reach', name: '向右倾 · 双臂高举' },
      { id: 'tiltL', dir: -1, kind: 'tilt', name: '向左倾 · 单手过顶' },
      { id: 'tiltR', dir: 1, kind: 'tilt', name: '向右倾 · 单手过顶' }
    ],
    poseMs: 1300, holdMs: 2600, driftMax: 0.095,
    init: function () {
      return { idx: -1, stage: 'pose', at: 0, base: null, tilt: 0, drift: 0, round: 0, miss: 0 };
    },
    target: function (st) {
      return FREEZE.poses[((st.idx < 0 ? 0 : st.idx) % FREEZE.poses.length)];
    },
    advance: function (st, now, tilt, drift) {
      var out = { pct: 0, tilt: tilt || 0, drift: drift || 0, dir: 0, stage: st.stage, target: '', targetName: '', cue: '' };
      if (st.idx < 0) {
        st.idx = st.round % FREEZE.poses.length;
        st.stage = 'pose'; st.at = now; st.base = null; st.drift = 0; st.tilt = 0;
      }
      var t = FREEZE.target(st);
      out.dir = t.dir; out.target = t.id; out.targetName = t.name; out.stage = st.stage;
      if (st.stage === 'pose') {
        out.pct = clamp((now - st.at) / FREEZE.poseMs, 0, 1);
        if (now - st.at >= FREEZE.poseMs) {
          st.stage = 'hold'; st.at = now; st.base = null; st.drift = 0; st.tilt = 0;
          out.stage = 'hold'; out.pct = 0; out.cue = '定住！保持别晃';
        } else {
          out.cue = '看箭头，摆出「' + t.name + '」';
        }
        return out;
      }
      var dirOk = tilt !== null && tilt !== undefined && (t.dir * tilt >= 0.032);
      var d = (drift === null || drift === undefined) ? 0 : drift;
      st.tilt = tilt || 0; st.drift = d;
      out.pct = clamp((now - st.at) / FREEZE.holdMs, 0, 1);
      if (d > FREEZE.driftMax) {
        st.miss++; st.round++; st.idx = -1; st.stage = 'pose'; st.at = now; st.base = null;
        out.miss = true; out.stage = 'miss'; out.cue = '晃了！稳住，再来一次';
        return out;
      }
      if (now - st.at >= FREEZE.holdMs) {
        if (!dirOk) {
          st.miss++; st.round++; st.idx = -1; st.stage = 'pose'; st.at = now; st.base = null;
          out.miss = true; out.stage = 'miss';
          out.cue = t.dir < 0 ? '再向左倾一点，让肩越过髋' : '再向右倾一点，让肩越过髋';
          return out;
        }
        var q = d < 0.035 ? 'perfect' : 'good';
        st.round++; st.idx = -1; st.stage = 'pose'; st.at = now; st.base = null;
        out.count = 1; out.quality = q; out.stage = 'win'; out.cue = '定住了！';
        return out;
      }
      if (!dirOk && now - st.at > 900) out.cue = t.dir < 0 ? '往左倾，肩带到髋的左边' : '往右倾，肩带到髋的右边';
      else if (d > 0.06) out.cue = '别晃，稳住这个造型';
      else out.cue = '定住！保持 ' + Math.max(1, Math.ceil((FREEZE.holdMs - (now - st.at)) / 1000)) + ' 秒';
      return out;
    },
    step: function (pose, st, now, ar) {
      var A = arOf(ar);
      var lsh = pt(pose, 5), rsh = pt(pose, 6), lhp = pt(pose, 11), rhp = pt(pose, 12);
      var sh = (lsh && rsh) ? { x: (lsh.x + rsh.x) / 2, y: (lsh.y + rsh.y) / 2 } : null;
      var hp = (lhp && rhp) ? { x: (lhp.x + rhp.x) / 2, y: (lhp.y + rhp.y) / 2 } : null;
      if (!sh || !hp) return FREEZE.advance(st, now, null, null);
      var bodyH = Math.max(0.15, hp.y - sh.y);
      /* 肩中点相对髋中点的水平偏移（以画面高度为单位）：正 = 向右倾 */
      var tilt = (sh.x - hp.x) * A / bodyH * 0.5;
      var snap = function () { return [sh, hp, pt(pose, 9), pt(pose, 10)].map(function (p) { return p ? { x: p.x * A, y: p.y } : null; }); };
      var cur = snap(), drift = 0;
      if (st.stage === 'hold') {
        if (!st.base) st.base = snap();
        else {
          var mx = 0;
          for (var i = 0; i < cur.length; i++) {
            var b = st.base[i], c = cur[i];
            if (!b || !c) continue;
            mx = Math.max(mx, Math.hypot(c.x - b.x, c.y - b.y));
          }
          drift = st.drift * 0.6 + mx * 0.4;
        }
      } else {
        st.base = null;
      }
      return FREEZE.advance(st, now, tilt, drift);
    },
    stepTilt: function (tilt, steady, now, st) {
      return FREEZE.advance(st, now, tilt, steady ? 0 : 0.14);
    }
  };

  /* 肩中点相对髋中点的侧移（按躯干高度归一化，正 = 向右）：定住 / 节拍摇摆共用 */
  function tiltAt(pose, ar) {
    var A = arOf(ar);
    var lsh = pt(pose, 5), rsh = pt(pose, 6), lhp = pt(pose, 11), rhp = pt(pose, 12);
    if (!lsh || !rsh || !lhp || !rhp) return null;
    var sh = { x: (lsh.x + rsh.x) / 2, y: (lsh.y + rsh.y) / 2 };
    var hp = { x: (lhp.x + rhp.x) / 2, y: (lhp.y + rhp.y) / 2 };
    var bodyH = Math.max(0.15, hp.y - sh.y);
    return (sh.x - hp.x) * A / bodyH * 0.5;
  }

  /* ============================================================
     节拍摇摆（v4.8 · 轻健身系列）：
     每 800ms 一拍，左右交替为目标方向；在拍点前后窗口内把肩膀带到该侧
     （肩中点相对髋中点侧移 ≥ 0.028 记命中，≥ 0.07 记完美），踩中计 1 次；
     没跟上该拍不计分并断连击，下一拍继续。摄像头、手机体感（左右倾斜手机）、
     角色示范共用同一状态机，纯逻辑可离线运行。
     ============================================================ */
  var RHYTHM = {
    version: '1.0',
    beatMs: 800, leadMs: 1200, earlyMs: 160, lateMs: 280,
    tiltMin: 0.028, tiltPerfect: 0.07,
    init: function () {
      return { side: -1, nextAt: 0, started: false, best: 0, hits: 0, misses: 0, round: 0, announced: false, flash: '', flashAt: 0 };
    },
    advance: function (st, now, tilt) {
      var out = { dir: st.side, tilt: tilt || 0, pct: 0, stage: 'wait', hit: false, miss: false,
        cue: '', announce: false, flash: '', idx: st.round, hits: st.hits, misses: st.misses };
      if (!st.started) { st.started = true; st.nextAt = now + RHYTHM.leadMs; st.side = -1; st.best = 0; st.round = 0; }
      /* 跟丢太久（例如离开镜头一会儿）：对齐到下一拍重新开始，不连续判失误 */
      if (now > st.nextAt + RHYTHM.lateMs + RHYTHM.beatMs) {
        st.nextAt = now + 500; st.best = 0; st.announced = false;
      }
      var openAt = st.nextAt - RHYTHM.earlyMs;
      var closeAt = st.nextAt + RHYTHM.lateMs;
      var prevAt = st.nextAt - RHYTHM.beatMs;
      out.pct = clamp((now - prevAt) / RHYTHM.beatMs, 0, 1);
      if (now >= openAt && now < closeAt) {
        var toward = (tilt || 0) * st.side;
        if (toward > st.best) st.best = toward;
        out.stage = 'window';
        if (!st.announced) {
          st.announced = true; out.announce = true;
          out.cue = st.side < 0 ? '向左摆！跟上拍子' : '向右摆！跟上拍子';
        }
      }
      if (now >= closeAt) {
        var ok = st.best >= RHYTHM.tiltMin;
        out.hit = ok; out.miss = !ok; out.stage = ok ? 'win' : 'miss';
        if (ok) {
          st.hits++; out.count = 1;
          out.quality = st.best >= RHYTHM.tiltPerfect ? 'perfect' : 'good';
          out.cue = '踩中拍子！';
        } else {
          st.misses++; out.cue = st.side < 0 ? '没跟上：向左侧摆一点' : '没跟上：向右侧摆一点';
        }
        st.flash = ok ? 'win' : 'miss'; st.flashAt = now;
        st.round++;
        st.side = -st.side; st.best = 0; st.announced = false;
        st.nextAt += RHYTHM.beatMs;
        if (st.nextAt < now + 80) st.nextAt = now + RHYTHM.beatMs;
        out.dir = st.side; out.idx = st.round; out.hits = st.hits; out.misses = st.misses;
        out.flash = st.flash;
      } else if (out.stage !== 'window' && st.flash && now - st.flashAt < 430) {
        out.flash = st.flash;
      }
      return out;
    },
    step: function (pose, st, now, ar) {
      return RHYTHM.advance(st, now, tiltAt(pose, ar));
    },
    stepTilt: function (tilt, now, st) {
      return RHYTHM.advance(st, now, tilt);
    }
  };

  /* ============================================================
     标准动作姿态：给角色演示 / 引导虚影 / 非摄像头模式渲染使用
     c: 0 = 起始位，1 = 动作顶点（蹲到底 / 打开 / 出拳 / 抬膝 / 平举到位）
     alt: 0 = 左侧，1 = 右侧（出拳、高抬腿左右交替）
     ============================================================ */
  /* v4.6 人体工学基准比例（以画面高度为单位）：
     头+颈 0.12 / 躯干 0.26 / 大腿 0.18 / 小腿 0.175；肩宽 0.17、髋宽 0.09，
     肘腕自然垂于体侧，脚踝落在脚跟上而非脚尖，躯干与四肢保持连贯关节链 */
  function basePose() {
    var p = [];
    for (var i = 0; i < 17; i++) p.push({ x: 0.5, y: 0.5, score: 1 });
    p[0]  = { x: 0.500, y: 0.195, score: 1 };                       /* 鼻 */
    p[1]  = { x: 0.478, y: 0.176, score: 1 }; p[2]  = { x: 0.522, y: 0.176, score: 1 };
    p[3]  = { x: 0.448, y: 0.186, score: 1 }; p[4]  = { x: 0.552, y: 0.186, score: 1 };
    p[5]  = { x: 0.415, y: 0.315, score: 1 }; p[6]  = { x: 0.585, y: 0.315, score: 1 }; /* 肩 */
    p[7]  = { x: 0.385, y: 0.455, score: 1 }; p[8]  = { x: 0.615, y: 0.455, score: 1 }; /* 肘 */
    p[9]  = { x: 0.375, y: 0.575, score: 1 }; p[10] = { x: 0.625, y: 0.575, score: 1 }; /* 腕 */
    p[11] = { x: 0.455, y: 0.575, score: 1 }; p[12] = { x: 0.545, y: 0.575, score: 1 }; /* 髋 */
    p[13] = { x: 0.445, y: 0.755, score: 1 }; p[14] = { x: 0.555, y: 0.755, score: 1 }; /* 膝 */
    p[15] = { x: 0.435, y: 0.930, score: 1 }; p[16] = { x: 0.565, y: 0.930, score: 1 }; /* 踝 */
    return p;
  }

  function demoPose(rule, c, alt) {
    var p = basePose();
    c = clamp(Number(c) || 0, 0, 1);
    alt = rule === 'freeze' ? (Math.floor(Number(alt) || 0) % 4) : (alt ? 1 : 0);
    function set(i, x, y) { p[i].x = clamp(x, 0.01, 0.99); p[i].y = clamp(y, 0.01, 0.99); }
    function move(i, dx, dy) { set(i, p[i].x + dx, p[i].y + dy); }
    function shiftHead(dx, dy) { for (var i = 0; i < 5; i++) move(i, dx, dy); }

    if (rule === 'squat') {
      /* 髋后坐下沉到大腿接近水平；头随躯干前倾、双臂前平举平衡、脚跟踩实、膝朝脚尖 */
      var d = 0.185 * c, sh = 0.96 * d;
      shiftHead(0, 0.98 * d);
      move(5, 0, sh); move(6, 0, sh); move(11, 0, d); move(12, 0, d);
      set(13, 0.445 - 0.05 * c, 0.755 + 0.01 * c);
      set(14, 0.555 + 0.05 * c, 0.755 + 0.01 * c);
      set(7, 0.385 - 0.02 * c, 0.455 + 0.85 * d);
      set(8, 0.615 + 0.02 * c, 0.455 + 0.85 * d);
      set(9, lerp(0.375, 0.435, c), lerp(0.575, 0.485, c));
      set(10, lerp(0.625, 0.565, c), lerp(0.575, 0.485, c));
    } else if (rule === 'jack') {
      /* 开合跳：腾空轻微抬躯干，双臂伸直过头、双脚打开到肩宽 2.4 倍以上 */
      var arc = Math.sin(Math.PI * c);
      shiftHead(0, -0.015 * arc);
      move(5, 0, -0.015 * arc); move(6, 0, -0.015 * arc);
      set(7, lerp(0.385, 0.382, c), lerp(0.455, 0.185, c));
      set(8, lerp(0.615, 0.618, c), lerp(0.455, 0.185, c));
      set(9, lerp(0.375, 0.350, c), lerp(0.575, 0.060, c));
      set(10, lerp(0.625, 0.650, c), lerp(0.575, 0.060, c));
      set(13, lerp(0.445, 0.320, c), lerp(0.755, 0.730, c) - 0.03 * arc);
      set(14, lerp(0.555, 0.680, c), lerp(0.755, 0.730, c) - 0.03 * arc);
      set(15, lerp(0.435, 0.220, c), lerp(0.930, 0.900, c) - 0.03 * arc);
      set(16, lerp(0.565, 0.780, c), lerp(0.930, 0.900, c) - 0.03 * arc);
    } else if (rule === 'jab') {
      /* 护架（肘贴肋、拳收下巴）↔ 直拳（打直、与肩同高），左右交替，另一手始终护架 */
      var lc = alt ? 0 : c, rc = alt ? c : 0;
      set(7, lerp(0.385, 0.320, lc), lerp(0.435, 0.325, lc) + 0.015 * Math.sin(Math.PI * lc));
      set(9, lerp(0.470, 0.210, lc), lerp(0.285, 0.335, lc));
      set(8, lerp(0.615, 0.680, rc), lerp(0.435, 0.325, rc) + 0.015 * Math.sin(Math.PI * rc));
      set(10, lerp(0.530, 0.790, rc), lerp(0.285, 0.335, rc));
      move(5, 0.012 * lc, 0); move(6, -0.012 * rc, 0);
    } else if (rule === 'highknee') {
      /* 抬膝侧大腿抬过髋、小腿折叠，支撑腿伸直，双臂反向摆动，躯干保持直立 */
      var left = !alt, hipI = left ? 11 : 12, knI = left ? 13 : 14, anI = left ? 15 : 16;
      var sw = Math.sin(Math.PI * c);
      set(knI, lerp(p[knI].x, left ? 0.415 : 0.585, c), lerp(p[knI].y, 0.530, c));
      set(anI, lerp(p[anI].x, left ? 0.420 : 0.580, c), lerp(p[anI].y, 0.645, c));
      var eUp = left ? 8 : 7, wUp = left ? 10 : 9, eDn = left ? 7 : 8, wDn = left ? 9 : 10;
      set(eUp, lerp(p[eUp].x, left ? 0.635 : 0.365, c), lerp(p[eUp].y, 0.435, c));
      set(wUp, lerp(p[wUp].x, left ? 0.560 : 0.440, c), lerp(p[wUp].y, 0.330, c));
      set(eDn, lerp(p[eDn].x, left ? 0.370 : 0.630, c), lerp(p[eDn].y, 0.470, c));
      set(wDn, lerp(p[wDn].x, left ? 0.360 : 0.640, c), lerp(p[wDn].y, 0.590, c));
      move(5, 0, -0.012 * sw); move(6, 0, -0.012 * sw);
    } else if (rule === 'lateral') {
      /* 侧平举：膝盖微屈、肩不耸，双臂微屈肘抬到与肩同高即停 */
      var d2 = 0.012 * c;
      move(11, 0, d2); move(12, 0, d2); move(13, 0, d2); move(14, 0, d2);
      set(7, lerp(0.385, 0.320, c), lerp(0.455, 0.325, c));
      set(8, lerp(0.615, 0.680, c), lerp(0.455, 0.325, c));
      set(9, lerp(0.375, 0.225, c), lerp(0.575, 0.310, c));
      set(10, lerp(0.625, 0.775, c), lerp(0.575, 0.310, c));
    } else if (rule === 'chest') {
      /* 扩胸：屈肘双手在胸前合拢 → 肩胛后收、双臂水平展开与肩同高 */
      shiftHead(0, -0.008 * c);
      move(5, -0.008 * c, -0.008 * c); move(6, 0.008 * c, -0.008 * c);
      set(7, lerp(0.385, 0.305, c), lerp(0.455, 0.320, c));
      set(8, lerp(0.615, 0.695, c), lerp(0.455, 0.320, c));
      set(9, lerp(0.470, 0.180, c), lerp(0.400, 0.312, c));
      set(10, lerp(0.530, 0.820, c), lerp(0.400, 0.312, c));
    } else if (rule === 'sidebend') {
      /* 侧腰：骨盆稳住，肩线倾斜 ≥24°；上方手臂过顶画弧，下方手叉在髋上 */
      var sg = alt ? -1 : 1;
      move(5, 0.015 * c * sg, -0.075 * c * sg);
      move(6, 0.015 * c * sg, 0.075 * c * sg);
      shiftHead(0.088 * c * sg, 0.010 * c);
      var upE = sg > 0 ? 7 : 8, upW = sg > 0 ? 9 : 10;
      var loE = sg > 0 ? 8 : 7, loW = sg > 0 ? 10 : 9;
      set(upE, lerp(p[upE].x, 0.5 + sg * 0.05, c), lerp(p[upE].y, 0.160, c));
      set(upW, lerp(p[upW].x, 0.5 + sg * 0.19, c), lerp(p[upW].y, 0.075, c));
      set(loE, lerp(p[loE].x, 0.5 + sg * 0.14, c), lerp(p[loE].y, 0.470, c));
      set(loW, lerp(p[loW].x, 0.5 + sg * 0.055, c), lerp(p[loW].y, 0.575, c));
    } else if (rule === 'burpee') {
      /* 简化波比：站立双臂上举 ↔ 深蹲双臂前下撑地，起身还原并上举算一次 */
      var d3 = 0.185 * c;
      shiftHead(0, 0.98 * d3);
      move(5, 0, 0.96 * d3); move(6, 0, 0.96 * d3); move(11, 0, d3); move(12, 0, d3);
      set(13, 0.445 - 0.05 * c, 0.755 + 0.01 * c);
      set(14, 0.555 + 0.05 * c, 0.755 + 0.01 * c);
      set(7, lerp(0.392, 0.400, c), lerp(0.180, 0.650, c));
      set(8, lerp(0.608, 0.600, c), lerp(0.180, 0.650, c));
      set(9, lerp(0.368, 0.440, c), lerp(0.060, 0.830, c));
      set(10, lerp(0.632, 0.560, c), lerp(0.060, 0.830, c));
    } else if (rule === 'pushup') {
      /* 俯卧撑（3/4 侧前视角）：以脚踝为轴下放上半身，头-肩-髋-膝-踝成一条直线；
         手掌固定撑地，肘由伸直（约 175°）屈到约 90° 再推直 */
      var top = {
        0: [0.180, 0.440], 1: [0.195, 0.420], 2: [0.195, 0.460], 3: [0.185, 0.428], 4: [0.185, 0.452],
        5: [0.320, 0.470], 6: [0.340, 0.490], 11: [0.580, 0.540], 12: [0.600, 0.560],
        13: [0.740, 0.570], 14: [0.780, 0.600], 15: [0.860, 0.600], 16: [0.920, 0.630]
      };
      var px = 0.890, py = 0.615, ang = -0.28 * c, ca = Math.cos(ang), sa = Math.sin(ang);
      for (var k in top) {
        if (!Object.prototype.hasOwnProperty.call(top, k)) continue;
        var dx = top[k][0] - px, dy = top[k][1] - py;
        set(Number(k), px + dx * ca - dy * sa, py + dx * sa + dy * ca);
      }
      set(9, 0.300, 0.860); set(10, 0.360, 0.880);
      set(7, lerp(0.310, 0.390, c), lerp(0.670, 0.770, c));
      set(8, lerp(0.360, 0.430, c), lerp(0.690, 0.790, c));
    } else if (rule === 'freeze') {
      /* 定住！木头人舞：按左右箭头侧倾，头随躯干带走、骨盆反向稳住成 S 曲线；
         alt 0/1 = 双臂高举左/右，2/3 = 单手过顶左/右（另一手叉髋） */
      var tIdx = Math.floor(alt) % 4;
      var sg = (tIdx % 2 === 1) ? 1 : -1;
      var oneArm = tIdx >= 2;
      var lean = 0.085 * c * sg;
      shiftHead(lean + 0.012 * sg * c, -0.024 * c);
      move(5, lean, -0.024 * c); move(6, lean, -0.024 * c);
      move(11, -0.018 * sg * c, 0.010 * c); move(12, -0.018 * sg * c, 0.010 * c);
      var upE = sg > 0 ? 8 : 7, upW = sg > 0 ? 10 : 9;
      var othE = sg > 0 ? 7 : 8, othW = sg > 0 ? 9 : 10;
      set(upE, lerp(p[upE].x, 0.5 + lean + sg * 0.115, c), lerp(p[upE].y, 0.195, c));
      set(upW, lerp(p[upW].x, 0.5 + lean + sg * 0.155, c), lerp(p[upW].y, 0.060, c));
      if (oneArm) {
        set(othE, lerp(p[othE].x, 0.5 + lean - sg * 0.105, c), lerp(p[othE].y, 0.470, c));
        set(othW, lerp(p[othW].x, 0.5 - 0.018 * sg - sg * 0.065, c), lerp(p[othW].y, 0.575, c));
      } else {
        set(othE, lerp(p[othE].x, 0.5 + lean - sg * 0.115, c), lerp(p[othE].y, 0.195, c));
        set(othW, lerp(p[othW].x, 0.5 + lean - sg * 0.155, c), lerp(p[othW].y, 0.060, c));
      }
      set(13, lerp(0.445, 0.445 + 0.045 * sg, c), lerp(0.755, 0.735, c));
      set(14, lerp(0.555, 0.555 + 0.045 * sg, c), lerp(0.755, 0.765, c));
      set(15, lerp(0.435, 0.415 + 0.020 * sg, c), lerp(0.930, 0.925, c));
      set(16, lerp(0.565, 0.585 + 0.020 * sg, c), lerp(0.930, 0.925, c));
    } else if (rule === 'reach') {
      /* 伸懒腰伸展：双臂伸直从体侧举过头顶、身体向上拔长，再慢慢放下（肘角约 161°） */
      var upR = c;
      shiftHead(0, -0.014 * upR);
      move(5, 0, -0.014 * upR); move(6, 0, -0.014 * upR);
      move(11, 0, -0.006 * upR); move(12, 0, -0.006 * upR);
      set(7, lerp(0.385, 0.382, upR), lerp(0.455, 0.170, upR));
      set(8, lerp(0.615, 0.618, upR), lerp(0.455, 0.170, upR));
      set(9, lerp(0.375, 0.350, upR), lerp(0.575, 0.035, upR));
      set(10, lerp(0.625, 0.650, upR), lerp(0.575, 0.035, upR));
      move(13, 0, -0.004 * upR); move(14, 0, -0.004 * upR);
      move(15, 0, -0.008 * upR); move(16, 0, -0.008 * upR);
    } else if (rule === 'balance') {
      /* 金鸡独立：单脚踩实支撑，另一脚屈膝抬起朝外打开、脚收在支撑腿内侧；
         双臂向两侧打开略低于肩保持平衡，头与躯干立直 */
      var sgB = alt ? 1 : -1;
      var knB = alt ? 14 : 13, anB = alt ? 16 : 15;
      shiftHead(0, -0.006 * c);
      set(knB, lerp(p[knB].x, 0.5 + sgB * 0.115, c), lerp(p[knB].y, 0.665, c));
      set(anB, lerp(p[anB].x, 0.5 + sgB * 0.012, c), lerp(p[anB].y, 0.775, c));
      set(7, lerp(0.385, 0.305, c), lerp(0.455, 0.355, c));
      set(8, lerp(0.615, 0.695, c), lerp(0.455, 0.355, c));
      set(9, lerp(0.375, 0.175, c), lerp(0.575, 0.385, c));
      set(10, lerp(0.625, 0.825, c), lerp(0.575, 0.385, c));
    } else if (rule === 'swing') {
      /* 原地摆臂：一臂向前抬到胸口、另一臂向后摆到体侧后方，左右交替；膝盖微屈像轻松散步 */
      if (alt) {
        set(7, lerp(0.385, 0.358, c), lerp(0.455, 0.480, c));
        set(9, lerp(0.375, 0.322, c), lerp(0.575, 0.658, c));
        set(8, lerp(0.615, 0.628, c), lerp(0.455, 0.438, c));
        set(10, lerp(0.625, 0.545, c), lerp(0.575, 0.330, c));
        move(5, -0.008 * c, 0); move(6, 0.008 * c, 0);
      } else {
        set(7, lerp(0.385, 0.372, c), lerp(0.455, 0.438, c));
        set(9, lerp(0.375, 0.455, c), lerp(0.575, 0.330, c));
        set(8, lerp(0.615, 0.642, c), lerp(0.455, 0.480, c));
        set(10, lerp(0.625, 0.678, c), lerp(0.575, 0.658, c));
        move(5, 0.008 * c, 0); move(6, -0.008 * c, 0);
      }
      var bounceS = 0.006 * Math.sin(Math.PI * c);
      move(11, 0, bounceS); move(12, 0, bounceS);
      move(13, 0, bounceS * 0.5); move(14, 0, bounceS * 0.5);
    } else if (rule === 'sway') {
      /* 节拍摇摆：肩膀带着上身轻轻倒向左侧（alt 0）/ 右侧（alt 1），骨盆反向稳住，手臂自然垂摆 */
      var sgS = alt ? 1 : -1;
      var leanS = 0.078 * c * sgS;
      shiftHead(leanS + 0.012 * c * sgS, 0.008 * c);
      move(5, leanS, 0.010 * c); move(6, leanS, 0.010 * c);
      move(11, -0.014 * sgS * c, 0.004 * c); move(12, -0.014 * sgS * c, 0.004 * c);
      set(7, 0.385 + leanS - 0.012 * sgS * c, lerp(0.455, 0.462, c));
      set(8, 0.615 + leanS + 0.012 * sgS * c, lerp(0.455, 0.462, c));
      set(9, 0.375 + leanS - 0.028 * sgS * c, lerp(0.575, 0.585, c));
      set(10, 0.625 + leanS + 0.028 * sgS * c, lerp(0.575, 0.585, c));
      move(13, 0, 0.004 * c); move(14, 0, 0.004 * c);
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

  /* ---------- v4.9 角色方案：讲解骨架（当前）/ Q 版小骷髅（备用） ----------
     讲解骨架沿用「人物动态讲解方案」(js/presenter.js) 的视觉语言：等长骨节 + 发光关节点 +
     简洁圆头 + 重心垂线，由同一组 COCO-17 关键点驱动，角度空间插值、不做 2D 拉伸；
     原 Q 版小骷髅完整保留为 classic 备用方案，随时可切回。 */
  var FIG_STYLE = 'guide';
  var FIGURE_STYLES = [
    { key: 'guide', name: '讲解骨架', desc: '动态讲解方案同款等长骨架 · 当前使用' },
    { key: 'classic', name: 'Q 版骷髅', desc: '骨节火柴人 · 备用方案' }
  ];
  function setFigureStyle(k) { if (k === 'guide' || k === 'classic') FIG_STYLE = k; return FIG_STYLE; }
  function figureStyle() { return FIG_STYLE; }

  function drawGuideFigure(ctx, W, H, pose, colors, o) {
    o = o || {};
    var padX = W * 0.15, padTop = o.top !== undefined ? o.top : H * 0.07, padBot = o.bot !== undefined ? o.bot : H * 0.05;
    function X(p) { return padX + p.x * (W - padX * 2); }
    function Y(p) { return padTop + p.y * (H - padTop - padBot); }
    function P(i) { var k = pose && pose[i]; return k && (k.score === undefined || k.score >= 0.2) ? k : null; }
    var scale = Math.min(W, H * 1.4);
    var C = colors || { accent: '#c9ff3d', accent2: '#8ff0ff' };
    var alpha = o.alpha === undefined ? 1 : o.alpha;
    var ghost = !!o.ghost;
    var w = Math.max(2.6, scale * 0.026);
    function line(pts, col, lw, a) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha = alpha * (a === undefined ? 1 : a);
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (ghost) ctx.setLineDash([6, 7]);
      else { ctx.shadowColor = hexA(C.accent2, .32); ctx.shadowBlur = scale * .022; }
      ctx.beginPath(); ctx.moveTo(X(pts[0]), Y(pts[0]));
      for (var i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i]), Y(pts[i]));
      ctx.stroke(); ctx.restore();
    }
    function joint(p, r, col) {
      if (!p) return;
      ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(X(p), Y(p), r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    var near = ghost ? 'rgba(255,255,255,.20)' : C.accent;
    var far = ghost ? 'rgba(255,255,255,.13)' : C.accent2;
    var jc = ghost ? 'rgba(255,255,255,.26)' : C.accent2;
    var sL = P(5), sR = P(6), eL = P(7), eR = P(8), wL = P(9), wR = P(10);
    var hL = P(11), hR = P(12), kL = P(13), kR = P(14), aL = P(15), aR = P(16);
    var nose = P(0);
    var sh = (sL && sR) ? { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 } : null;
    var hp = (hL && hR) ? { x: (hL.x + hR.x) / 2, y: (hL.y + hR.y) / 2 } : null;

    /* 重心垂线：髋中点竖直落到支撑面，与动态讲解方案的重心规则一致 */
    if (!ghost && hp) {
      ctx.save(); ctx.globalAlpha = .26; ctx.setLineDash([4, 6]);
      ctx.strokeStyle = C.accent2; ctx.lineWidth = Math.max(1, scale * .006);
      ctx.beginPath(); ctx.moveTo(X(hp), Y(hp)); ctx.lineTo(X(hp), H - padBot * .4); ctx.stroke(); ctx.restore();
    }
    /* 四段等长骨节：远侧先画（细 / 淡），近侧后画（粗 / 亮） */
    var limbs = [[sR, eR, wR], [hR, kR, aR], [sL, eL, wL], [hL, kL, aL]];
    for (var i = 0; i < limbs.length; i++) {
      var pts = limbs[i].filter(Boolean);
      if (pts.length < 2) continue;
      var isNear = i >= 2;
      line(pts, isNear ? near : far, w * (isNear ? 1 : .82), isNear ? 1 : .68);
      pts.forEach(function (q) { joint(q, w * (isNear ? .46 : .38), isNear ? jc : far); });
    }
    /* 肩桥 / 髋桥 / 脊柱：三段骨架，不做贴图 */
    if (sL && sR) line([sL, sR], near, w * 1.1, .9);
    if (hL && hR) line([hL, hR], near, w * 1.1, .9);
    if (sh && hp) {
      line([sh, hp], near, w * 1.3, 1);
      joint(sh, w * .5, jc); joint(hp, w * .5, jc);
    }
    /* 脖子 + 简洁圆头（无眼窝 / 下颌，与讲解方案同款） */
    var head = nose || (P(3) && P(4) ? { x: (P(3).x + P(4).x) / 2, y: (P(3).y + P(4).y) / 2 - 0.02 } : null);
    if (head) {
      var hx = X(head), hy = Y(head) - scale * .008;
      var hr = Math.max(7, scale * .048);
      if (sh) line([sh, { x: head.x, y: head.y + hr / (H - padTop - padBot) * .55 }], near, w * .85, .9);
      ctx.save(); ctx.globalAlpha = alpha;
      ctx.fillStyle = ghost ? 'rgba(255,255,255,.12)' : C.accent;
      ctx.strokeStyle = ghost ? 'rgba(255,255,255,.24)' : C.accent2;
      ctx.lineWidth = Math.max(1.4, w * .34);
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  /* 牛马一分钟同款卡通人物（坐班小哥：深色短发 + 蓝头带 + 白衬衫蓝马甲 + 深色长裤 + 白球鞋）
     直接由 17 个关键点驱动，替换原来的火柴人；体感主舞台与镜像跟练共用 */
  function drawFigure(ctx, W, H, pose, colors, o) {
    o = o || {};
    /* 角色方案：默认讲解骨架；'classic' / o.style='classic' 走下方 Q 版小骷髅备用方案 */
    if ((o.style || FIG_STYLE) !== 'classic') { drawGuideFigure(ctx, W, H, pose, colors, o); return; }
    var padX = W * 0.15, padTop = o.top !== undefined ? o.top : H * 0.07, padBot = o.bot !== undefined ? o.bot : H * 0.05;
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
    var bone = '#f7f2de', boneDim = '#a9acb6', boneFar = '#8d8f99', ink = '#0b1016';
    var limbW = Math.max(5.2, scale * 0.058);
    var armW = Math.max(4.2, scale * 0.048);
    var edge = Math.max(1.6, scale * 0.011);

    /* Q 版小骷髅 · 骨节火柴人：骨头白 + 深色描边 + 圆骨节，头是圆润小骷髅（眼窝高光用主题强调色） */
    function boneLimb(pts, width, fill, far) {
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (!far) { ctx.shadowColor = hexA(C.accent, 0.3); ctx.shadowBlur = scale * 0.028; }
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
    function knob(p, r, far) {
      if (!p) return;
      ctx.save();
      ctx.beginPath(); ctx.arc(X(p), Y(p), r, 0, Math.PI * 2);
      ctx.fillStyle = far ? boneDim : '#fffdf0'; ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, edge); ctx.stroke();
      ctx.restore();
    }
    function footAt(ankle, knee, farSide, prone) {
      if (!ankle) return;
      var cx = X(ankle), cy = Y(ankle);
      var dx = knee ? ankle.x - knee.x : 0.02;
      var dirX = dx >= 0 ? 1 : -1;
      var len = Math.max(12, scale * 0.078);
      var fw = Math.max(4, scale * 0.036);
      /* 俯卧撑脚尖点地：脚掌沿斜面踩在地面线上；站姿脚掌水平向前 */
      var tx = prone ? cx + dirX * len * 0.34 : cx + dirX * len;
      var ty = prone ? cy + len * 0.72 : cy + len * 0.16;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = fw + edge * 1.6;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.strokeStyle = farSide ? boneFar : bone; ctx.lineWidth = fw;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(tx, ty); ctx.stroke();
      ctx.restore();
    }
    /* 手掌：顺前臂方向补一小截掌骨，俯卧撑撑地时贴在地面线上 */
    function handAt(wrist, elbow, farSide, prone) {
      if (!wrist) return;
      var cx = X(wrist), cy = Y(wrist);
      var dx = elbow ? wrist.x - elbow.x : 0, dy = elbow ? wrist.y - elbow.y : 1;
      var a = Math.atan2(dy * (H - padTop - padBot), dx * (W - padX * 2));
      if (prone) a = Math.atan2(0.22, 0.98) * (dx >= 0 ? 1 : -1) + Math.PI / 2 * (dx >= 0 ? -1 : 1);
      var len = Math.max(7, scale * 0.045), fw = Math.max(3.5, scale * 0.03);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = '#0d1520'; ctx.lineWidth = fw + edge * 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
      ctx.strokeStyle = farSide ? boneFar : bone; ctx.lineWidth = fw;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
      ctx.restore();
    }

    var shMid = (sL && sR) ? { x: (sL.x + sR.x) / 2, y: (sL.y + sR.y) / 2 } : null;
    var hipMid = (hL && hR) ? { x: (hL.x + hR.x) / 2, y: (hL.y + hR.y) / 2 } : null;
    var prone = !!o.prone;
    /* 躯干倾角：站立 = 0，俯卧 / 前倾时头骨随脊柱转动，避免「躺着的身体顶着直立脑袋」 */
    var torsoAng = (shMid && hipMid)
      ? clamp(Math.atan2((hipMid.x - shMid.x) * (W - padX * 2), (hipMid.y - shMid.y) * (H - padTop - padBot)), -0.92, 0.92)
      : 0;

    /* 远侧腿 / 远侧手臂（灰骨色 + 略细，区分前后） */
    if (hR && kR && aR) boneLimb([hR, kR, aR], limbW * 0.92, boneFar, true);
    footAt(aR, kR, true, prone);
    knob(kR, Math.max(2.2, limbW * 0.34), true);
    knob(aR, Math.max(2.2, limbW * 0.34), true);
    if (sR && eR && wR) boneLimb([sR, eR, wR], armW * 0.92, boneFar, true);
    else if (sR && wR) boneLimb([sR, wR], armW * 0.92, boneFar, true);
    handAt(wR, eR, true, prone);
    knob(eR, Math.max(2, armW * 0.38), true);
    knob(wR, Math.max(2.2, armW * 0.42), true);

    /* 近侧腿 + 脚骨 */
    if (hL && kL && aL) boneLimb([hL, kL, aL], limbW, bone, false);
    footAt(aL, kL, false, prone);
    knob(kL, Math.max(2.4, limbW * 0.36), false);
    knob(aL, Math.max(2.4, limbW * 0.36), false);

    /* 脊柱 + 肋骨（三根弧形肋骨随躯干朝向摆动） */
    if (shMid && hipMid) {
      boneLimb([shMid, hipMid], Math.max(6, scale * 0.064), bone, false);
      var sx = X(shMid), sy = Y(shMid), tx = X(hipMid), ty = Y(hipMid);
      var vx = tx - sx, vy = ty - sy;
      var tl = Math.hypot(vx, vy) || 1;
      var ux = vx / tl, uy = vy / tl;
      var nx = -uy, ny = ux;
      var half = 0;
      if (sL && sR) half = Math.hypot(X(sL) - X(sR), Y(sL) - Y(sR)) * 0.5;
      if (!(half > 1)) half = tl * 0.3;
      ctx.save();
      ctx.strokeStyle = 'rgba(247,242,222,.56)'; ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.6, scale * 0.02);
      var ts = [0.2, 0.4, 0.6];
      for (var ri = 0; ri < ts.length; ri++) {
        var tt = ts[ri];
        var bx = sx + vx * tt, by = sy + vy * tt;
        var w = half * (1 - ri * 0.12);
        ctx.beginPath();
        ctx.moveTo(bx - nx * w, by - ny * w);
        ctx.quadraticCurveTo(bx + ux * w * 0.5, by + uy * w * 0.5, bx + nx * w, by + ny * w);
        ctx.stroke();
      }
      ctx.restore();
    } else if (sL && hL) {
      boneLimb([sL, hL], Math.max(6, scale * 0.064), bone, false);
    } else if (sR && hR) {
      boneLimb([sR, hR], Math.max(6, scale * 0.064), boneFar, true);
    }

    /* 肩 / 髋骨节 + 近侧手臂（骨白）+ 肘腕骨节 */
    knob(sR, Math.max(2.6, limbW * 0.38), true);
    knob(hR, Math.max(2.6, limbW * 0.38), true);
    if (sL && eL && wL) boneLimb([sL, eL, wL], armW, bone, false);
    else if (sL && wL) boneLimb([sL, wL], armW, bone, false);
    handAt(wL, eL, false, prone);
    knob(eL, Math.max(2.2, armW * 0.4), false);
    knob(wL, Math.max(2.4, armW * 0.42), false);
    knob(sL, Math.max(2.8, limbW * 0.4), false);
    knob(hL, Math.max(2.8, limbW * 0.4), false);
    /* 骨盆骨桥：把左右髋连成一体，躯干和双腿不再像散开的线条 */
    if (hL && hR) {
      boneLimb([hL, hipMid, hR], Math.max(4, scale * 0.042), bone, false);
    }

    /* 脖子 + Q 版骷髅头（颅骨 + 下颌 + 大眼窝 + 鼻孔 + 小牙），随躯干倾角自然转动 */
    var head = nose || (P(3) && P(4) ? { x: (P(3).x + P(4).x) / 2, y: (P(3).y + P(4).y) / 2 - 0.02 } : null);
    var hr = Math.max(11, scale * 0.058);
    if (head) {
      var hx = X(head), hy = Y(head) - scale * 0.008;
      if (shMid) {
        var shX = X(shMid), shY = Y(shMid);
        if (!prone && Math.abs(torsoAng) < 0.45) {
          var topLimit = shY - hr * 1.12;
          if (hy > topLimit) hy = topLimit;
          hy = hy + (topLimit - hy) * 0.62;
        }
        ctx.save();
        ctx.strokeStyle = '#0d1520'; ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(5, scale * 0.032) + edge * 2;
        ctx.beginPath(); ctx.moveTo(hx, hy + hr * 0.55); ctx.lineTo(shX, shY); ctx.stroke();
        ctx.strokeStyle = bone; ctx.lineWidth = Math.max(5, scale * 0.032);
        ctx.beginPath(); ctx.moveTo(hx, hy + hr * 0.55); ctx.lineTo(shX, shY); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(-torsoAng);
      hx = 0; hy = 0;
      var olw = Math.max(2, edge * 1.15);
      ctx.lineJoin = 'round';
      ctx.fillStyle = bone; ctx.strokeStyle = ink; ctx.lineWidth = olw;
      /* 下颌 */
      ctx.beginPath();
      ctx.moveTo(hx - hr * 0.6, hy + hr * 0.3);
      ctx.quadraticCurveTo(hx - hr * 0.6, hy + hr * 1.02, hx, hy + hr * 1.02);
      ctx.quadraticCurveTo(hx + hr * 0.6, hy + hr * 1.02, hx + hr * 0.6, hy + hr * 0.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      /* 颅骨 */
      ctx.beginPath(); ctx.ellipse(hx, hy - hr * 0.1, hr, hr * 0.96, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      /* 大眼窝 + 主题色高光 */
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(hx - hr * 0.4, hy - hr * 0.08, hr * 0.3, hr * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(hx + hr * 0.4, hy - hr * 0.08, hr * 0.3, hr * 0.36, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.accent;
      ctx.beginPath(); ctx.arc(hx - hr * 0.32, hy - hr * 0.02, Math.max(1.2, hr * 0.1), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx + hr * 0.48, hy - hr * 0.02, Math.max(1.2, hr * 0.1), 0, Math.PI * 2); ctx.fill();
      /* 鼻孔 */
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(hx, hy + hr * 0.2);
      ctx.lineTo(hx - hr * 0.17, hy + hr * 0.46);
      ctx.quadraticCurveTo(hx, hy + hr * 0.54, hx + hr * 0.17, hy + hr * 0.46);
      ctx.closePath(); ctx.fill();
      /* 牙 */
      ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.4, hr * 0.09); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - hr * 0.34, hy + hr * 0.68); ctx.lineTo(hx + hr * 0.34, hy + hr * 0.68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - hr * 0.17, hy + hr * 0.68); ctx.lineTo(hx - hr * 0.17, hy + hr * 0.86); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx, hy + hr * 0.68); ctx.lineTo(hx, hy + hr * 0.88); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx + hr * 0.17, hy + hr * 0.68); ctx.lineTo(hx + hr * 0.17, hy + hr * 0.86); ctx.stroke();
      ctx.restore();
    }
  }

  function drawStage(ctx, W, H, S, game, now) {
    var C = S.colors || readColors();
    var freeze = game.rule === 'freeze';
    /* 深色舞台（不受浅色主题影响，保证角色对比度）；「定住！」用紫色舞会灯光 */
    var g = ctx.createLinearGradient(0, 0, 0, H);
    if (freeze) { g.addColorStop(0, '#1b1233'); g.addColorStop(0.62, '#2a1847'); g.addColorStop(1, '#120c22'); }
    else { g.addColorStop(0, '#0b1116'); g.addColorStop(1, '#070a0d'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    if (freeze) {
      /* 舞会星点 + 柔和射灯（确定性坐标，不闪烁） */
      for (var si = 0; si < 26; si++) {
        var sx = ((si * 73 + 29) % 97) / 97 * W, sy = ((si * 41 + 13) % 89) / 89 * H * 0.86;
        var sr = si % 5 === 0 ? 2 : 1.1;
        ctx.fillStyle = 'rgba(255,240,190,' + (0.25 + (si % 4) * 0.12) + ')';
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      var spot = ctx.createRadialGradient(W * 0.78, H * 0.34, 6, W * 0.78, H * 0.34, W * 0.46);
      spot.addColorStop(0, 'rgba(255,224,140,.22)'); spot.addColorStop(1, 'rgba(255,224,140,0)');
      ctx.fillStyle = spot; ctx.fillRect(0, 0, W, H);
    }
    ctx.strokeStyle = freeze ? 'rgba(255,255,255,.035)' : 'rgba(255,255,255,.045)'; ctx.lineWidth = 1;
    var step = Math.max(26, W / 16);
    for (var x = step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (var y = step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    var rg = ctx.createRadialGradient(W / 2, H * 0.48, 8, W / 2, H * 0.48, W * 0.52);
    rg.addColorStop(0, freeze ? 'rgba(255,126,206,.16)' : hexA(C.accent, 0.13)); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    /* 地面：站姿画光圈；俯卧撑用透视斜线；「定住！」画粉色舞毯 */
    var prone = game.rule === 'pushup';
    ctx.save();
    if (freeze) {
      var rug = ctx.createRadialGradient(W / 2, H * 0.93, 6, W / 2, H * 0.93, W * 0.44);
      rug.addColorStop(0, 'rgba(235,84,152,.62)'); rug.addColorStop(0.72, 'rgba(169,42,112,.40)'); rug.addColorStop(1, 'rgba(169,42,112,0)');
      ctx.fillStyle = rug;
      ctx.beginPath(); ctx.ellipse(W / 2, H * 0.93, W * 0.44, H * 0.088, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,160,212,.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(W / 2, H * 0.93, W * 0.43, H * 0.075, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (prone) {
      ctx.strokeStyle = hexA(C.accent, 0.26); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(W * 0.16, H * 0.90); ctx.lineTo(W * 0.94, H * 0.67); ctx.stroke();
      ctx.strokeStyle = hexA(C.accent, 0.10); ctx.lineWidth = 1;
      for (var fl = 0; fl < 3; fl++) {
        var fy = H * (0.945 + fl * 0.024);
        ctx.beginPath(); ctx.moveTo(W * 0.12, fy); ctx.lineTo(W * 0.96, fy - H * (0.23 - fl * 0.02)); ctx.stroke();
      }
    } else {
      ctx.strokeStyle = hexA(C.accent, 0.2); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(W / 2, H * 0.94, W * 0.26, H * 0.045, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
    /* 轻健身系列（伸展 / 平衡 / 摆臂 / 节拍）：统一在顶部留出引导区，角色下移，双手过顶也不挡字幕 */
    var light = game.rule === 'reach' || game.rule === 'balance' || game.rule === 'swing' || game.rule === 'sway';
    var figTop = freeze ? H * 0.24 : light ? H * 0.235 : undefined;
    var figBot = freeze ? H * 0.01 : light ? H * 0.015 : undefined;
    var fOpt = freeze ? { top: H * 0.24, bot: H * 0.01 } : (light ? { top: figTop, bot: figBot } : { prone: prone });
    var fGhost = freeze ? { ghost: true, top: H * 0.24, bot: H * 0.01 } : (light ? { ghost: true, top: figTop, bot: figBot } : { ghost: true, prone: prone });

    var fzIdx = clamp(S.fzIdx || 0, 0, 3);
    var fzStage = (S.freeze && S.freeze.stage) || 'pose';
    var fzPct = clamp((S.freeze && S.freeze.pct) || 0, 0, 1);
    var fzC = fzStage === 'pose' ? 0.45 + 0.5 * fzPct : 1;
    var live = !!(S.mode === 'camera' && S.rawPose);
    var pose;
    if (freeze) {
      /* 角色按当前箭头指向摆造型；摄像头模式仍实时镜像你的骨骼 */
      if (live) {
        pose = S.rawPose;
        drawFigure(ctx, W, H, demoPose('freeze', 1, fzIdx), C, fGhost);
        if (S.trailPose) drawFigure(ctx, W, H, S.trailPose, C, { ghost: true, alpha: 0.35, top: H * 0.24, bot: H * 0.01 });
      } else if (S.mode === 'preview') {
        drawFigure(ctx, W, H, demoPose('freeze', 1, fzIdx), C, fGhost);
        pose = demoPose('freeze', 0.78, fzIdx);
      } else {
        drawFigure(ctx, W, H, demoPose('freeze', 1, fzIdx), C, fGhost);
        pose = demoPose('freeze', fzC, fzIdx);
      }
    } else if (light) {
      /* 轻健身系列：摄像头模式仍实时镜像你的骨骼；其余模式用统一引导姿态 */
      var guideL = S.ruleOut || null;
      if (game.rule === 'sway') {
        var swInfoL = S.swayInfo || null;
        var swAlt = (swInfoL && swInfoL.dir > 0) ? 1 : 0;
        var swC = 0.85;
        if (swInfoL) {
          var swPct = clamp(swInfoL.pct || 0, 0, 1);
          swC = swInfoL.stage === 'window' ? 0.74 + 0.26 * swPct : (swInfoL.stage === 'wait' ? 0.25 : 0.7);
        }
        if (S.mode === 'preview') swC = 0.85;
        if (live) {
          pose = S.rawPose;
          drawFigure(ctx, W, H, demoPose('sway', 1, swAlt), C, fGhost);
          if (S.trailPose) drawFigure(ctx, W, H, S.trailPose, C, { ghost: true, alpha: 0.35, top: figTop, bot: figBot });
        } else {
          drawFigure(ctx, W, H, demoPose('sway', 1, swAlt), C, fGhost);
          pose = demoPose('sway', swC, swAlt);
        }
      } else {
        var gAlt = 0;
        if (game.rule === 'balance') {
          gAlt = (S.pulseCount || 0) % 2;
          if (live && S.rule && S.rule.side) gAlt = S.rule.side === 'L' ? 0 : 1;
        } else if (game.rule === 'swing') {
          gAlt = (S.pulseCount || 0) % 2;
          if (guideL && guideL.side && S.mode !== 'demo') gAlt = guideL.side === 'L' ? 0 : 1;
        }
        if (live) {
          pose = S.rawPose;
          drawFigure(ctx, W, H, demoPose(game.rule, 1, gAlt), C, fGhost);
          if (S.trailPose) drawFigure(ctx, W, H, S.trailPose, C, { ghost: true, alpha: 0.35, top: figTop, bot: figBot });
        } else if (S.mode === 'preview') {
          drawFigure(ctx, W, H, demoPose(game.rule, 1, gAlt), C, fGhost);
          pose = demoPose(game.rule, 0.72, gAlt);
        } else if (S.mode === 'demo') {
          var cDL = (1 - Math.cos((S.cycle || 0) * Math.PI * 2)) / 2;
          drawFigure(ctx, W, H, demoPose(game.rule, 1, gAlt), C, fGhost);
          pose = demoPose(game.rule, cDL, gAlt);
        } else {
          var cPL = S.mode === 'proximity' ? clamp(S.proxC || 0, 0, 1) : clamp(S.amp || 0, 0, 1);
          drawFigure(ctx, W, H, demoPose(game.rule, 1, gAlt), C, fGhost);
          pose = demoPose(game.rule, cPL, gAlt);
        }
      }
    } else if (live) {
      pose = S.rawPose;
      /* 摄像头模式：在角色后面画一个半透明参考虚影（标准动作顶点，左右交替提示下一个动作） */
      var alt = Math.floor((now || 0) / 1400) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, alt), C, fGhost);
      /* 动作残影：上一帧姿态淡淡拖在后面，动态感更强 */
      if (S.trailPose) drawFigure(ctx, W, H, S.trailPose, C, { ghost: true, alpha: 0.45, prone: prone });
    } else if (S.mode === 'preview') {
      drawFigure(ctx, W, H, demoPose(game.rule, 1, 0), C, fGhost);
      pose = demoPose(game.rule, 0.66, 0);
    } else if (S.mode === 'demo') {
      var cDemo = (1 - Math.cos((S.cycle || 0) * Math.PI * 2)) / 2;
      var altD = Math.floor((S.cycle || 0) * 2) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, altD), C, fGhost);
      pose = demoPose(game.rule, cDemo, altD);
    } else {
      /* 靠近感应 / 手机体感：靠近度直接驱动角色幅度，远→近→远对应一次完整动作 */
      var cPush = S.mode === 'proximity' ? clamp(S.proxC || 0, 0, 1) : clamp(S.amp || 0, 0, 1);
      var altP = (S.pulseCount || 0) % 2;
      drawFigure(ctx, W, H, demoPose(game.rule, 1, altP), C, fGhost);
      pose = demoPose(game.rule, cPush, altP);
    }
    if (pose) drawFigure(ctx, W, H, pose, C, fOpt);

    /* 「定住！」舞会界面：顶部大字 + 黄色保持条 + 左右大箭头 + 右侧节奏箭头列 */
    if (freeze) {
      var dir = (S.freeze && S.freeze.dir) || (fzIdx % 2 === 0 ? -1 : 1);
      var holding = fzStage === 'hold';
      ctx.save();
      /* 顶部标题与进度条 */
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(Math.min(W, H) * 0.095) + 'px system-ui, -apple-system, "PingFang SC", sans-serif';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, W * 0.012); ctx.strokeStyle = 'rgba(18,10,34,.92)';
      ctx.fillStyle = holding ? '#ffe678' : '#fff2cf';
      var title = holding ? '定住！' : '摆造型！';
      ctx.strokeText(title, W / 2, H * 0.172); ctx.fillText(title, W / 2, H * 0.172);
      var bw = W * 0.64, bx = (W - bw) / 2, by = H * 0.225;
      ctx.strokeStyle = 'rgba(255,226,120,.42)'; ctx.lineWidth = Math.max(2, H * 0.004);
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bw, by); ctx.stroke();
      if (holding) {
        ctx.strokeStyle = '#ffe678'; ctx.lineWidth = Math.max(3, H * 0.006);
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + bw * fzPct, by); ctx.stroke();
        var starX = bx + bw * fzPct;
        ctx.fillStyle = '#fff9d6';
        ctx.beginPath(); ctx.arc(starX, by, Math.max(2.5, H * 0.005), 0, Math.PI * 2); ctx.fill();
      }
      /* 左右方向键：目标方向高亮，呼应舞会节奏游戏 */
      function arrowBtn(ax, ay, aw, ah, right, on) {
        ctx.save();
        ctx.globalAlpha = on ? 1 : 0.45;
        var bg = ctx.createLinearGradient(ax, ay - ah / 2, ax + aw, ay + ah / 2);
        if (on) { bg.addColorStop(0, '#3aefd0'); bg.addColorStop(1, '#28c9b4'); }
        else { bg.addColorStop(0, '#b64f89'); bg.addColorStop(1, '#7e3364'); }
        ctx.fillStyle = bg; ctx.strokeStyle = on ? '#d6fff7' : 'rgba(255,180,220,.7)';
        ctx.lineWidth = on ? 3 : 2;
        var rr = Math.min(aw, ah) * 0.22;
        ctx.beginPath();
        ctx.moveTo(ax + rr, ay - ah / 2); ctx.lineTo(ax + aw - rr, ay - ah / 2);
        ctx.quadraticCurveTo(ax + aw, ay - ah / 2, ax + aw, ay - ah / 2 + rr);
        ctx.lineTo(ax + aw, ay + ah / 2 - rr); ctx.quadraticCurveTo(ax + aw, ay + ah / 2, ax + aw - rr, ay + ah / 2);
        ctx.lineTo(ax + rr, ay + ah / 2); ctx.quadraticCurveTo(ax, ay + ah / 2, ax, ay + ah / 2 - rr);
        ctx.lineTo(ax, ay - ah / 2 + rr); ctx.quadraticCurveTo(ax, ay - ah / 2, ax + rr, ay - ah / 2);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = on ? '#083b36' : '#ffe3f2'; ctx.lineWidth = Math.max(3, aw * 0.09); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        var cx = ax + aw / 2, cy = ay, s = aw * 0.24;
        ctx.beginPath();
        ctx.moveTo(cx + (right ? -s : s), cy - s * 0.72);
        ctx.lineTo(cx + (right ? s : -s), cy);
        ctx.lineTo(cx + (right ? -s : s), cy + s * 0.72);
        ctx.stroke(); ctx.restore();
      }
      var abW = Math.max(42, W * 0.155), abH = Math.max(42, W * 0.155), abY = H * 0.62;
      arrowBtn(W * 0.045, abY, abW, abH, false, dir < 0);
      arrowBtn(W - W * 0.045 - abW, abY, abW, abH, true, dir > 0);
      /* 右侧青色节奏箭头列：随定住进度逐格点亮 */
      var colX = W * 0.855, colW = Math.max(22, W * 0.075), colTop = H * 0.36, cheatH = Math.max(15, H * 0.028);
      for (var ci = 0; ci < 5; ci++) {
        var cy2 = colTop + ci * (cheatH + 6);
        ctx.fillStyle = (holding && fzPct >= ci / 5) ? 'rgba(58,239,208,.82)' : 'rgba(58,239,208,.24)';
        ctx.strokeStyle = ci === 0 ? '#ddfff8' : 'rgba(120,255,232,.5)'; ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(colX, cy2); ctx.lineTo(colX + colW / 2, cy2 + cheatH * 0.55); ctx.lineTo(colX + colW, cy2);
        ctx.stroke();
      }
      ctx.restore();
    }

    /* 轻健身系列引导层：顶部标题 + 进度条 / 节拍点 + 左右方向箭头（与「定住！」舞会层同一套排版语言） */
    if (light) {
      ctx.save();
      var lightW = Math.min(W, H);
      var gInfo = S.ruleOut || null;
      var swI = S.swayInfo || null;
      var cG = (1 - Math.cos((S.cycle || 0) * Math.PI * 2)) / 2;
      var title = '', pctG = 0, noBar = false, sStage = 'wait', sPct = 0.6;
      if (game.rule === 'reach') {
        pctG = S.mode === 'demo' ? cG : S.mode === 'preview' ? 0.9 : clamp((gInfo && gInfo.pct) || 0, 0, 1);
        title = pctG > 0.96 ? '举到最高，停一拍' : '向上伸展 · 双手举过头顶';
      } else if (game.rule === 'balance') {
        pctG = S.mode === 'demo' ? cG : S.mode === 'preview' ? 0.6 : clamp((gInfo && gInfo.pct) || 0, 0, 1);
        var sideB = (gInfo && gInfo.side) || '';
        title = pctG >= 1 ? '站得真稳！' : sideB === 'L' ? '左脚抬起 · 稳住' : sideB === 'R' ? '右脚抬起 · 稳住' : '单脚站稳 1.6 秒';
      } else if (game.rule === 'swing') {
        var sideSw = (gInfo && gInfo.side) || (S.mode === 'demo' ? ((S.pulseCount || 0) % 2 ? 'R' : 'L') : (S.mode === 'preview' ? 'L' : ''));
        pctG = sideSw ? 1 : 0;
        title = sideSw === 'L' ? '左臂向前 · 右臂向后' : sideSw === 'R' ? '右臂向前 · 左臂向后' : '左右交替摆臂';
      } else if (game.rule === 'sway') {
        var sDir = swI ? swI.dir : -1;
        sStage = swI ? swI.stage : 'wait';
        sPct = swI ? clamp(swI.pct || 0, 0, 1) : 0.62;
        noBar = true;
        var sFlash = swI ? (swI.flash || '') : '';
        if (sStage === 'window') title = sDir < 0 ? '向左摆！' : '向右摆！';
        else if (sFlash === 'win') title = '踩中拍子！';
        else if (sFlash === 'miss') title = '没跟上 · 下一拍继续';
        else title = '跟着节拍左右摇摆';
      }
      /* 顶部标题：居中大字 + 深色描边，保证在角色与虚影上方都清晰 */
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.max(15, Math.round(lightW * 0.064)) + 'px system-ui, -apple-system, "PingFang SC", sans-serif';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, lightW * 0.012);
      ctx.strokeStyle = 'rgba(6,10,8,.8)';
      ctx.fillStyle = '#f3f8ee';
      var ty = H * 0.15;
      ctx.strokeText(title, W / 2, ty); ctx.fillText(title, W / 2, ty);
      var barY = H * 0.205;
      if (!noBar) {
        /* 进度条：伸展高度 / 站稳计时 / 摆臂到位 */
        var bwL = W * 0.46, bxL = (W - bwL) / 2, bhL = Math.max(4, H * 0.011);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = bhL;
        ctx.beginPath(); ctx.moveTo(bxL, barY); ctx.lineTo(bxL + bwL, barY); ctx.stroke();
        if (pctG > 0.004) {
          var lg = ctx.createLinearGradient(bxL, 0, bxL + bwL, 0);
          lg.addColorStop(0, C.accent2); lg.addColorStop(1, C.accent);
          ctx.strokeStyle = lg; ctx.lineWidth = bhL;
          ctx.beginPath(); ctx.moveTo(bxL, barY); ctx.lineTo(bxL + bwL * pctG, barY); ctx.stroke();
          ctx.fillStyle = '#f4ffd6';
          ctx.beginPath(); ctx.arc(bxL + bwL * pctG, barY, Math.max(3, bhL * 0.95), 0, Math.PI * 2); ctx.fill();
        }
      } else {
        /* 节拍摇摆：4 拍节奏点（当前拍高亮）+ 细拍点进度条 */
        var idxS = swI ? (swI.idx || 0) : 0;
        var dotR = Math.max(3.6, lightW * 0.012), gapD = Math.max(16, W * 0.03);
        for (var di = 0; di < 4; di++) {
          var dx2 = W / 2 + (di - 1.5) * gapD;
          var curD = (idxS % 4) === di, doneD = di < (idxS % 4);
          ctx.beginPath();
          ctx.arc(dx2, barY, curD ? dotR * 1.45 : dotR, 0, Math.PI * 2);
          ctx.fillStyle = curD ? ((sStage === 'win' || sFlash === 'win') ? '#fff7c2' : C.accent) : (doneD ? hexA(C.accent2, 0.85) : 'rgba(255,255,255,.2)');
          ctx.fill();
          if (curD) { ctx.strokeStyle = hexA(C.accent, 0.5); ctx.lineWidth = 2; ctx.stroke(); }
        }
        var bwS = W * 0.38, bxS = (W - bwS) / 2, byS = barY + Math.max(13, H * 0.026), bhS = Math.max(3, H * 0.008);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = bhS;
        ctx.beginPath(); ctx.moveTo(bxS, byS); ctx.lineTo(bxS + bwS, byS); ctx.stroke();
        ctx.strokeStyle = sStage === 'window' ? C.accent : hexA(C.accent, 0.6); ctx.lineWidth = bhS;
        ctx.beginPath(); ctx.moveTo(bxS, byS); ctx.lineTo(bxS + bwS * sPct, byS); ctx.stroke();
      }
      /* 左右方向箭头：摆臂 / 节拍摇摆的当前目标侧亮起主题强调色，另一侧半透明待命 */
      if (game.rule === 'swing' || game.rule === 'sway') {
        var dirChip = game.rule === 'swing'
          ? ((gInfo && gInfo.side) === 'L' ? -1 : (gInfo && gInfo.side) === 'R' ? 1 : (S.mode === 'demo' ? ((S.pulseCount || 0) % 2 ? 1 : -1) : 0))
          : (swI ? swI.dir : -1);
        var chipSize = Math.max(42, Math.min(W * 0.14, H * 0.19));
        var chipY = H * 0.60, chipPad = W * 0.045;
        var pulseS = (game.rule === 'sway' && swI && swI.stage === 'window') ? 1 + 0.06 * Math.abs(Math.sin((now || 0) / 110)) : 1;
        var lightArrow = function (x, y, w, h, right, on, scale) {
          ctx.save();
          var cxA = x + w / 2, cyA = y;
          ctx.translate(cxA, cyA); ctx.scale(scale, scale); ctx.translate(-cxA, -cyA);
          var rr = w * 0.26;
          ctx.beginPath();
          ctx.moveTo(x + rr, y - h / 2);
          ctx.lineTo(x + w - rr, y - h / 2); ctx.quadraticCurveTo(x + w, y - h / 2, x + w, y - h / 2 + rr);
          ctx.lineTo(x + w, y + h / 2 - rr); ctx.quadraticCurveTo(x + w, y + h / 2, x + w - rr, y + h / 2);
          ctx.lineTo(x + rr, y + h / 2); ctx.quadraticCurveTo(x, y + h / 2, x, y + h / 2 - rr);
          ctx.lineTo(x, y - h / 2 + rr); ctx.quadraticCurveTo(x, y - h / 2, x + rr, y - h / 2);
          ctx.closePath();
          if (on) {
            var bgA = ctx.createLinearGradient(x, y - h / 2, x + w, y + h / 2);
            bgA.addColorStop(0, C.accent); bgA.addColorStop(1, C.accent2);
            ctx.globalAlpha = 0.96; ctx.fillStyle = bgA; ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.stroke();
          } else {
            ctx.globalAlpha = 1;
            ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1.5; ctx.stroke();
          }
          ctx.strokeStyle = on ? '#0c1400' : 'rgba(238,242,245,.5)';
          ctx.lineWidth = Math.max(3, w * 0.1); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          var mx = x + w / 2, my = y, ss = w * 0.21;
          ctx.beginPath();
          ctx.moveTo(mx + (right ? -ss : ss), my - ss * 0.75);
          ctx.lineTo(mx + (right ? ss : -ss), my);
          ctx.lineTo(mx + (right ? -ss : ss), my + ss * 0.75);
          ctx.stroke();
          ctx.restore();
        };
        lightArrow(chipPad, chipY, chipSize, chipSize, false, dirChip < 0, dirChip < 0 ? pulseS : 1);
        lightArrow(W - chipPad - chipSize, chipY, chipSize, chipSize, true, dirChip > 0, dirChip > 0 ? pulseS : 1);
      }
      ctx.restore();
    }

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
     opts: { game, mode: 'camera'|'sensor'|'proximity'|'demo', canvas, video, weight,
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
      lastShake: 0, sensorBase: undefined, sensorArmed: true, oriented: false,
      aspect: 4 / 3, frameInfo: null, dark: false, lumaAt: 0, lumaCv: null, burstAt: 0, burstQ: 'good',
      prox: PROXIMITY.init(), proxAt: 0, proxC: 0, proxLevel: 0, proxPhase: 'far', proxReady: false,
      freeze: FREEZE.init(), fzInfo: null, fzIdx: 0,
      sway: RHYTHM.init(), swayInfo: null, ruleOut: null,
      lumaMin: undefined, lumaMax: undefined, lightVal: null, lightMin: undefined, lightMax: undefined, offLight: null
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

    function pulse(now, q) {
      if (S.phase !== 'play') return;
      S.amp = 1; S.pulseCount++;
      award(q || 'good', 1, now);
      if (opts.onPulse) { try { opts.onPulse(); } catch (e) { /* 忽略 */ } }
    }

    /* 「定住！」结果统一处理：计数 / 失手断连击 / 提示 / 舞台当前目标 */
    function freezeFeed(res, now) {
      if (!res) return;
      S.freeze = S.rule;
      S.fzInfo = res;
      if (S.rule && S.rule.idx >= 0) S.fzIdx = S.rule.idx;
      if (S.phase !== 'play') return;
      if (res.miss) S.combo = 0;
      if (res.count) award(res.quality || 'good', res.count, now);
      var urgent = res.stage === 'miss' || res.stage === 'pose';
      if (res.cue && ((urgent && now > S.cueUntil - 300) || now > S.cueUntil)) {
        S.cue = res.cue; S.cueUntil = now + (urgent ? 1100 : 650);
      }
    }

    /* 「节拍摇摆」结果统一处理：踩中计次 / 没跟上断连击 / 提示 */
    function swayFeed(res, now) {
      if (!res) return;
      S.swayInfo = res;
      if (S.phase !== 'play') return;
      if (res.miss) S.combo = 0;
      if (res.hit && res.count) award(res.quality || 'good', res.count, now);
      if (res.miss && res.cue) { S.cue = res.cue; S.cueUntil = now + 900; }
      else if (res.announce && res.cue && now > S.cueUntil - 120) { S.cue = res.cue; S.cueUntil = now + 600; }
    }

    function feedPose(pose, now) {
      if (!pose) return;
      S.trailPose = S.rawPose;
      S.smooth = smoothPose(S.smooth, pose);
      S.rawPose = S.smooth;
      S.detectedAt = now;
      S.frameInfo = frameCheck(S.smooth, S.aspect, game.rule);
      if (S.phase !== 'play') return;
      var res = RULES[game.rule].step(S.smooth, S.rule, now, S.aspect);
      if (!res || res.lost) return;
      if (game.rule === 'freeze') { freezeFeed(res, now); return; }
      if (game.rule === 'sway') { swayFeed(res, now); return; }
      S.ruleOut = res;
      if (res.reset) S.combo = 0;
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
        live: !!(S.mode === 'camera' && S.rawPose && now - S.detectedAt < 1200) || (S.mode === 'proximity' && S.proxReady),
        lost: S.mode === 'camera' && S.phase === 'play' && (!S.rawPose || now - S.detectedAt > 1200),
        frame: S.mode === 'camera' ? hudFrame() : null,
        prox: S.mode === 'proximity' ? { level: S.proxLevel, phase: S.proxPhase, ready: S.proxReady, range: S.prox.range } : null,
        freeze: game.rule === 'freeze' && S.fzInfo ? {
          dir: S.fzInfo.dir, stage: S.fzInfo.stage, pct: S.fzInfo.pct,
          tilt: Math.round((S.fzInfo.tilt || 0) * 1000) / 1000,
          drift: Math.round((S.fzInfo.drift || 0) * 1000) / 1000,
          target: S.fzInfo.target, targetName: S.fzInfo.targetName
        } : null,
        sway: game.rule === 'sway' && S.swayInfo ? {
          dir: S.swayInfo.dir, stage: S.swayInfo.stage,
          pct: Math.round((S.swayInfo.pct || 0) * 1000) / 1000,
          idx: S.swayInfo.idx || 0, hits: S.swayInfo.hits || 0, misses: S.swayInfo.misses || 0,
          hit: !!S.swayInfo.hit, cue: S.swayInfo.cue || ''
        } : null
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

    /* 把「靠近度」送进远近远状态机：远 → 近 → 远 才记 1 次 */
    function proximityFeed(cl, now) {
      if (cl === null || cl === undefined || isNaN(cl)) return null;
      var res = PROXIMITY.step(cl, S.prox, now);
      S.proxLevel = res.level;
      S.proxPhase = res.phase;
      S.proxReady = res.calibrated;
      S.proxC = res.phase === 'near' ? Math.max(0.72, res.pct) : res.pct;
      if (S.phase === 'play') {
        if (res.count) {
          award(res.quality || 'good', res.count, now);
          S.amp = 1; S.pulseCount++;
          if (opts.onPulse) { try { opts.onPulse(); } catch (e) { /* 忽略 */ } }
        }
        if (res.cue && now > S.cueUntil) { S.cue = res.cue; S.cueUntil = now + 750; }
      }
      return res;
    }
    /* 每 ~66ms 读一次摄像头画面亮度 / 环境光：身体靠近手机会挡光，亮度下降即「靠近」 */
    function sampleProximity(now) {
      if (now - S.proxAt < 66) return;
      S.proxAt = now;
      var cl = null;
      var lum = sampleLuma();
      if (lum !== null) {
        S.lumaMax = S.lumaMax === undefined ? lum : Math.max(lum, S.lumaMax - 0.12);
        S.lumaMin = S.lumaMin === undefined ? lum : Math.min(lum, S.lumaMin + 0.05);
        var span = S.lumaMax - S.lumaMin;
        if (span > 6) cl = clamp((S.lumaMax - lum) / span, 0, 1);
      }
      if (typeof S.lightVal === 'number') {
        S.lightMax = S.lightMax === undefined ? S.lightVal : Math.max(S.lightVal, S.lightMax - 0.08);
        S.lightMin = S.lightMin === undefined ? S.lightVal : Math.min(S.lightVal, S.lightMin + 0.04);
        var lspan = S.lightMax - S.lightMin;
        if (lspan > 8) {
          var lc = clamp((S.lightMax - S.lightVal) / lspan, 0, 1);
          cl = cl === null ? lc : Math.max(cl, lc);
        }
      }
      if (cl !== null) proximityFeed(cl, now);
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
          S.cue = game.rule === 'freeze' ? '看左右箭头摆造型，音乐停时定住！' :
            game.rule === 'sway' ? '跟着节拍左右摇摆，拍点亮时向那一侧摆' : '开始！跟着角色做动作';
          S.cueUntil = now + 1000; S.detectedAt = 0; S.smooth = null; S.rawPose = null;
          S.rule = RULES[game.rule].init(); S.freeze = S.rule; S.fzInfo = null; S.fzIdx = 0;
          S.sway = S.rule; S.swayInfo = null; S.ruleOut = null;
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
        if (S.phase === 'play' && game.rule === 'freeze') {
          /* 角色示范：按左右箭头自动摆好完美定格并保持到计时结束，同一状态机计次 */
          var ideal = demoPose('freeze', 1, S.fzIdx);
          freezeFeed(FREEZE.step(ideal, S.rule, now, 4 / 3), now);
        } else if (S.phase === 'play' && game.rule === 'sway') {
          /* 角色示范：按当前拍点方向自动摆到目标侧，每拍都踩中 */
          var idealS = demoPose('sway', 1, S.rule.side < 0 ? 0 : 1);
          swayFeed(RULES.sway.step(idealS, S.rule, now, 4 / 3), now);
        } else if (S.phase === 'play') {
          S.demoAcc += dt;
          if (S.demoAcc >= (game.demoMs || 760)) { S.demoAcc = 0; pulse(now, game.light ? 'perfect' : null); }
        }
        if (S.phase === 'play') S.cycle = (S.cycle + dt / (game.demoCycle || 1200)) % 1;
      } else if (mode === 'proximity') {
        sampleProximity(now);
        S.amp = Math.max(0, S.amp - dt / 380);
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
      if (kind === 'permission') msg = '没有拿到摄像头权限：请在地址栏允许摄像头后重试，或改用「靠近感应 / 手机体感 / 角色示范」。';
      else if (kind === 'model') msg = '动作识别引擎加载失败（需要联网首次加载，可能被网络拦截）：可先改用「靠近感应 / 手机体感 / 角色示范」。';
      else if (kind === 'nocamera') msg = '当前环境无法使用摄像头（需要通过 HTTPS 或 localhost 在浏览器中打开，且设备有摄像头）。';
      else if (kind === 'nosensor') msg = '这台设备没有可用的运动传感器，请改用「靠近感应 / 角色示范 / 摄像头骨骼」。';
      else if (kind === 'sensor-denied') msg = '未获得运动传感器权限（iOS 需在弹窗中点允许），请改用「靠近感应 / 角色示范」。';
      else if (kind === 'noprox') msg = '这台设备既打不开摄像头，也没有光线传感器，无法自动感应远近：可改用「角色示范」先看动作，或「手机体感」摇动计数。';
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

    /* 靠近感应：优先背向摄像头读画面亮度（屏幕朝上放地面时，人越近画面越暗），
       没有摄像头时退回环境光传感器；全程只在本地读亮度数值，不保存、不上传任何画面 */
    function initProximity() {
      var lightOnly = function () {
        if (typeof window.DeviceLightEvent !== 'undefined') {
          var lh = function (e) {
            if (!e || typeof e.value !== 'number') return;
            S.lightVal = e.value;
            sampleProximity(nowMs());
          };
          window.addEventListener('devicelight', lh);
          S.offLight = function () { window.removeEventListener('devicelight', lh); };
          onStatus('已启用光线感应：手机屏幕朝上放在亮处，靠近遮挡光线即可自动计次');
        } else {
          fail('noprox');
        }
      };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { lightOnly(); return; }
      onStatus('正在开启近距感应（只读画面亮度变化判断远近，不上传画面）…');
      var opt = { video: { facingMode: { ideal: 'environment' }, width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 15 } }, audio: false };
      var p;
      try { p = navigator.mediaDevices.getUserMedia(opt); } catch (e) { lightOnly(); return; }
      p.then(function (stream) {
        if (!S.running) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} return; }
        S.stream = stream;
        if (video) {
          video.srcObject = stream; video.muted = true; video.setAttribute('playsinline', '');
          var pr = video.play(); if (pr && pr.catch) pr.catch(function () {});
        }
        onStatus('近距感应已就绪：手机屏幕朝上放身前地面，俯卧撑 / 蹲起靠近再拉开即自动计 1 次');
      }).catch(function () { lightOnly(); });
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
          if (game.rule === 'freeze') {
            /* 定住！手机体感：朝箭头方向把手机倾斜并保持不动（不摇动） */
            var gx = Number(a.x) || 0;
            S.sensorGX = S.sensorGX === undefined ? gx : S.sensorGX * 0.88 + gx * 0.12;
            var tilt = clamp(gx / 5.5, -1, 1) * 0.24;
            var steady = Math.abs(gx - S.sensorGX) < 1.5 && Math.abs(mag - 9.81) < 3.2;
            freezeFeed(FREEZE.stepTilt(tilt, steady, now, S.rule), now);
            return;
          }
          if (game.rule === 'sway') {
            /* 节拍摇摆：手机体感 —— 跟着拍点左右倾斜手机（轻摆，不用摇） */
            var gxS = Number(a.x) || 0;
            S.sensorGX = S.sensorGX === undefined ? gxS : S.sensorGX * 0.72 + gxS * 0.28;
            var tiltS = clamp(S.sensorGX / 5.5, -1, 1) * 0.12;
            swayFeed(RHYTHM.stepTilt(tiltS, now, S.rule), now);
            return;
          }
          S.sensorBase = S.sensorBase === undefined ? dev : S.sensorBase * 0.97 + dev * 0.03;
          var over = dev - S.sensorBase;
          /* 峰谷迟滞：一次摇动回到基线后才能触发下一次，避免余震重复计数 */
          if (over < 1.8) S.sensorArmed = true;
          if (S.sensorArmed && over > 6.5 && now - S.lastShake > 300) {
            S.sensorArmed = false; S.lastShake = now; pulse(now);
          }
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
      S.freeze = S.rule; S.fzInfo = null; S.fzIdx = 0; S.sway = S.rule; S.swayInfo = null; S.ruleOut = null;
      S.cue = ''; S.cueUntil = 0; S.amp = 0; S.cycle = 0; S.pulseCount = 0; S.demoAcc = 0;
      S.sensorBase = undefined; S.sensorGX = undefined; S.sensorArmed = true; S.lastShake = 0; S.startAt = 0; S.lastHud = '';
      S.frameInfo = null; S.dark = false; S.lumaAt = 0; S.burstAt = 0; S.burstQ = 'good';
      S.prox = PROXIMITY.init(); S.proxAt = 0; S.proxC = 0; S.proxLevel = 0; S.proxPhase = 'far'; S.proxReady = false;
      S.lumaMin = undefined; S.lumaMax = undefined; S.lightVal = null; S.lightMin = undefined; S.lightMax = undefined;
      if (cdLen <= 0) { S.phase = 'play'; S.startAt = nowMs(); S.cue = game.rule === 'sway' ? '跟着节拍左右摇摆，拍点亮时向那一侧摆' : '开始！跟着角色做动作'; S.cueUntil = nowMs() + 900; }
      FitMotion.active = controller;
      S.raf = requestAnimationFrame(frame);
      if (mode === 'camera') initCamera();
      else if (mode === 'sensor') initSensor();
      else if (mode === 'proximity') initProximity();
    }

    function stop(silent) {
      S.running = false;
      if (S.raf) { try { cancelAnimationFrame(S.raf); } catch (e) {} S.raf = 0; }
      if (S.stream) { try { S.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} S.stream = null; }
      if (S.offSensor) { try { S.offSensor(); } catch (e) {} S.offSensor = null; }
      if (S.offLight) { try { S.offLight(); } catch (e) {} S.offLight = null; }
      if (video) { try { video.srcObject = null; } catch (e) {} }
      if (pip) { try { var pc = pip.getContext && pip.getContext('2d'); if (pc) pc.clearRect(0, 0, pip.width, pip.height); } catch (e) {} }
      if (S.phase !== 'done') S.phase = 'idle';
      if (FitMotion.active === controller) FitMotion.active = null;
      if (!silent) onStatus('');
    }

    function calibrate() {
      S.prox = PROXIMITY.init(); S.proxAt = 0; S.proxC = 0; S.proxLevel = 0; S.proxPhase = 'far'; S.proxReady = false;
      S.lumaMin = undefined; S.lumaMax = undefined; S.lightMin = undefined; S.lightMax = undefined;
      S.cue = '已重新校准：靠近手机一次、再拉开即可开始计次'; S.cueUntil = nowMs() + 1800;
      onStatus('已重新校准远近：做一次「靠近 → 远离」让系统重新学习');
    }

    var controller = {
      game: game, start: start, stop: function () { stop(false); },
      finish: function () { finish(nowMs()); },
      pulse: function () { pulse(nowMs()); },
      injectPose: function (pose) { feedPose(pose, nowMs()); },
      injectProximity: function (cl) { return proximityFeed(cl, nowMs()); },
      calibrate: calibrate,
      getState: function () {
        return { phase: S.phase, count: S.count, perfect: S.perfect, score: S.score, combo: S.combo, left: S.left,
          mode: mode, live: !!S.rawPose, proxC: S.proxC, proxLevel: S.proxLevel, proxPhase: S.proxPhase, proxReady: S.proxReady,
          fzIdx: S.fzIdx, fzInfo: S.fzInfo, swayInfo: S.swayInfo, swayState: S.rule, ruleOut: S.ruleOut };
      }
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
    version: '4.9',
    GAMES: GAMES,
    KP: KP,
    RULES: RULES,
    FREEZE: FREEZE,
    RHYTHM: RHYTHM,
    PROXIMITY: PROXIMITY,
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
    setFigureStyle: setFigureStyle, figureStyle: figureStyle, FIGURE_STYLES: FIGURE_STYLES,
    countdown: 3,
    active: null,
    mirror: null
  };
  if (typeof window !== 'undefined') window.FitMotion = FitMotion;
})();
