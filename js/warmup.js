/* ============================================================
   自在练 FitFree · 热身指导引擎（window.FitWarm）
   - 10 套现成热身：全身 / 办公肩颈 / 下肢膝髋 / 上肢肩背 / 核心腰背 / 心肺升温 /
     晨起唤醒 / 跑跳前动态热身 / 哑铃训练前 / 拉力绳训练前
   - AI 自选部位：按部位（可多选，最多 6 个）+ 时长（3 / 5 / 8 分钟）+ 当前器械
     现场编排一套热身：先升温 → 轮流活动所选部位 → 轻负荷专项激活
   - 只用规则与动作库数据，离线可用；动作全部来自 EXERCISES，带动态示范
   ============================================================ */
(function (global) {
  'use strict';

  /* 六个可自选部位；pool 里是动态热身动作与一句话要点，cue 同时用于 AI 结果和动作提示 */
  const AREAS = {
    neck: {
      name: '肩颈', desc: '肩颈 · 上背 · 胸椎',
      tip: '肩颈动作放慢，不要猛甩头；有头晕就停下来。',
      pool: [
        { ex: 'neck-stretch', sec: 25, cue: '头慢慢侧倒，耳朵找肩膀，肩膀放松下沉，左右各停一会儿' },
        { ex: 'wall-angel', sec: 30, cue: '背贴墙，手臂像画彩虹一样上下滑动，把胸肩打开' },
        { ex: 'seated-scap-squeeze', sec: 25, cue: '坐直，肩胛骨向后夹紧停一秒再放松，唤醒上背' },
        { ex: 'doorway-chest-stretch', sec: 25, cue: '手扶门框，身体慢慢前移，打开胸口与前肩' },
        { ex: 'ytw-lift', sec: 30, cue: '手臂依次摆出 Y、T、W 三个形状，唤醒肩胛周边小肌群' },
        { ex: 'towel-row', sec: 25, cue: '双手拉紧毛巾向后划船，肩胛先动、手肘后拉' }
      ]
    },
    back: {
      name: '腰背', desc: '腰背 · 脊柱灵活',
      tip: '腰背以活动度为主，动作慢、幅度由小到大，不要弹震。',
      pool: [
        { ex: 'cat-cow', sec: 30, cue: '四点跪姿，吸气塌腰抬头，呼气拱背低头，一节一节活动脊柱' },
        { ex: 'bird-dog', sec: 30, cue: '四点跪姿，对侧手脚慢慢伸直，腰背保持稳定不塌' },
        { ex: 'child-pose', sec: 25, cue: '臀部坐向脚跟，手臂向前伸，把整个腰背舒展开' },
        { ex: 'superman', sec: 25, cue: '俯卧，手臂和腿轻轻抬离地面，唤醒背部伸展肌' },
        { ex: 'dead-bug', sec: 30, cue: '仰卧，对侧手脚缓慢伸出，腰背贴紧地面' },
        { ex: 'glute-bridge', sec: 30, cue: '仰卧屈膝，臀部抬起夹紧再慢慢落下，唤醒臀背链' }
      ]
    },
    hip: {
      name: '髋臀', desc: '髋关节 · 臀部激活',
      tip: '髋部动作注意骨盆稳定，不要用腰去代偿。',
      pool: [
        { ex: 'glute-bridge', sec: 30, cue: '仰卧屈膝，臀部发力抬起再慢慢落下，顶端夹紧一下' },
        { ex: 'clamshell', sec: 25, cue: '侧卧屈膝，上方膝盖像贝壳一样打开，臀部外侧发力' },
        { ex: 'hip-flexor-stretch', sec: 30, cue: '弓步跪姿，骨盆向前送，感受髋前侧拉伸，左右各停一会儿' },
        { ex: 'reverse-lunge', sec: 30, cue: '后撤一步下蹲再站起，前脚掌踩实，左右交替活动髋部' },
        { ex: 'single-leg-deadlift', sec: 25, cue: '单腿站立、身体前倾同时后腿伸直，练髋部稳定，左右各做几次' },
        { ex: 'donkey-kick', sec: 25, cue: '四点跪姿，单腿向后上方蹬起再收回，唤醒臀大肌' }
      ]
    },
    leg: {
      name: '膝腿', desc: '膝 · 大腿 · 小腿脚踝',
      tip: '下蹲时膝盖对脚尖，脚跟踩实，先求动作稳再求快。',
      pool: [
        { ex: 'squat-bw', sec: 30, cue: '双脚与肩同宽，慢慢下蹲再站起，膝盖始终对脚尖' },
        { ex: 'sumo-squat', sec: 25, cue: '双脚宽站、脚尖外展，下蹲时膝盖向外推开' },
        { ex: 'calf-raise', sec: 25, cue: '踮起脚尖到最高再慢慢落下，唤醒小腿和脚踝' },
        { ex: 'chair-squat', sec: 25, cue: '坐在椅子边反复起立，激活大腿前侧' },
        { ex: 'seated-toe-raise', sec: 20, cue: '坐姿，脚尖反复抬起落下，把脚踝活动开' },
        { ex: 'seated-leg-raise', sec: 25, cue: '坐姿，交替伸直小腿，唤醒大腿前侧' }
      ]
    },
    core: {
      name: '核心', desc: '腰腹 · 深层核心',
      tip: '核心动作全程别憋气，发力时呼气；腰部不适就换更轻的动作。',
      pool: [
        { ex: 'dead-bug', sec: 30, cue: '仰卧，对侧手脚缓慢伸出，腰背贴地不拱起' },
        { ex: 'bird-dog', sec: 30, cue: '四点跪姿，对侧手脚伸直停一秒再收回，身体不晃' },
        { ex: 'plank', sec: 20, cue: '手肘撑地，头肩髋踝一条直线，收紧腹部不塌腰' },
        { ex: 'mountain-climber', sec: 25, cue: '俯撑交替提膝，核心收紧，慢慢加快节奏' },
        { ex: 'cat-cow', sec: 25, cue: '四点跪姿交替塌腰拱背，先让腰背活动开' },
        { ex: 'glute-bridge', sec: 25, cue: '仰卧屈膝抬臀，腹部收紧不顶腰' }
      ]
    },
    cardio: {
      name: '心肺', desc: '全身升温 · 心率',
      tip: '心肺升温从慢到快，能说短句的强度就够了，不用冲到很喘。',
      pool: [
        { ex: 'jumping-jack', sec: 30, cue: '开合跳，脚掌轻落，让心率慢慢升起来' },
        { ex: 'high-knees', sec: 25, cue: '原地高抬腿，手臂配合摆动，膝盖抬到腰高' },
        { ex: 'mountain-climber', sec: 25, cue: '俯撑交替提膝，身体保持一条直线' },
        { ex: 'squat-bw', sec: 25, cue: '徒手深蹲，蹲到大腿接近水平再站起' },
        { ex: 'burpee', sec: 20, cue: '波比跳，量力而行：累了就改成不跳的版本' }
      ]
    }
  };
  const AREA_KEYS = ['neck', 'back', 'hip', 'leg', 'core', 'cardio'];

  /* 选了哑铃 / 拉力绳时，最后补 1–2 个轻负荷专项激活 */
  const EQUIP_ACT = {
    dumbbell: {
      neck: { ex: 'dumbbell-lateral-raise', sec: 30, cue: '双手轻哑铃（或水瓶）侧平举到肩高，慢慢放下，肩部预热' },
      back: { ex: 'dumbbell-row', sec: 30, cue: '轻重量俯身划船，感受背部先收紧再放下' },
      hip: { ex: 'dumbbell-rdl', sec: 30, cue: '轻重量罗马尼亚硬拉，臀部向后坐、背保持平直' },
      leg: { ex: 'dumbbell-sumo-squat', sec: 30, cue: '轻哑铃相扑深蹲，把髋和膝盖热开' },
      core: { ex: 'dumbbell-swing', sec: 25, cue: '轻哑铃摆荡，用髋部发力带动，先做慢一点' },
      cardio: { ex: 'dumbbell-farmers-carry', sec: 25, cue: '双手提哑铃原地走一走，核心收紧、肩膀放松' }
    },
    band: {
      neck: { ex: 'band-face-pull', sec: 30, cue: '拉绳拉向额头两侧，肩胛向后收，唤醒肩后侧' },
      back: { ex: 'band-row', sec: 30, cue: '坐姿或站姿划船，手肘贴近身体向后拉' },
      hip: { ex: 'band-deadlift', sec: 30, cue: '脚踩拉力绳，髋部折叠起身，臀部发力' },
      leg: { ex: 'band-squat', sec: 30, cue: '脚踩拉力绳深蹲站起，膝盖对脚尖' },
      core: { ex: 'band-upright-row', sec: 30, cue: '脚踩拉力绳，手肘向两侧领起，上身保持稳定' },
      cardio: { ex: 'band-overhead-press', sec: 25, cue: '脚踩拉力绳，双手推举过头，慢慢上下' }
    }
  };

  /* 动作要点索引：套组里的动作不用重复写 cue */
  const CUE = {};
  function indexCue(cue) {
    if (cue && cue.ex && !CUE[cue.ex]) CUE[cue.ex] = cue.cue || '';
  }
  AREA_KEYS.forEach(function (k) { AREAS[k].pool.forEach(indexCue); });
  Object.keys(EQUIP_ACT).forEach(function (eq) {
    Object.keys(EQUIP_ACT[eq]).forEach(function (k) { indexCue(EQUIP_ACT[eq][k]); });
  });
  /* 个别套组专用动作（不在任何部位池里）补上要点 */
  CUE['downdog'] = CUE['downdog'] || '下犬式：手脚撑地、臀部向上推，把大腿后侧和肩背一起拉长';
  CUE['pushup-incline'] = CUE['pushup-incline'] || '上斜俯卧撑：手撑桌面或沙发边，身体一条直线慢慢推起';
  function cueFor(id) { return CUE[id] || ''; }

  /* data.js 里 const EXERCISES 是全局词法变量，不在 window 上，直接用标识符取 */
  function exList() { return (typeof EXERCISES !== 'undefined' && EXERCISES) ? EXERCISES : []; }
  function exName(id) {
    const list = exList();
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
    return id;
  }
  function exExists(id) {
    const list = exList();
    for (let i = 0; i < list.length; i++) if (list[i].id === id) return true;
    return false;
  }

  /* ---------- 10 套精选热身 ---------- */
  /* items 只写动作与秒数；要点来自 CUE 索引，跟练时逐条显示 */
  const ROUTINES = [
    {
      id: 'warm-full', name: '全身唤醒热身', sub: '从头到脚都叫醒 · 正式训练前的万能开场',
      icon: 'flame', areas: ['cardio', 'neck', 'back', 'hip', 'leg'], equip: 'none',
      intro: '一套覆盖肩颈、腰背、髋腿和心肺的通用热身：先用开合跳把心率提起来，再依次活动肩颈、脊柱、髋和腿，最后用高抬腿和下犬式收尾，适合任何正式训练之前。',
      tips: ['动作由慢到快，幅度由小到大。', '做到微微出汗、关节发热就可以开始正式训练了。'],
      items: [
        { ex: 'jumping-jack', sec: 30 }, { ex: 'neck-stretch', sec: 25 }, { ex: 'cat-cow', sec: 30 },
        { ex: 'squat-bw', sec: 30 }, { ex: 'wall-angel', sec: 25 }, { ex: 'bird-dog', sec: 30 },
        { ex: 'reverse-lunge', sec: 30 }, { ex: 'glute-bridge', sec: 30 }, { ex: 'high-knees', sec: 25 },
        { ex: 'hip-flexor-stretch', sec: 30 }, { ex: 'downdog', sec: 25 }
      ]
    },
    {
      id: 'warm-office', name: '办公族肩颈唤醒', sub: '久坐低头后 · 3 分钟把肩颈和上背松开',
      icon: 'user', areas: ['neck', 'back'], equip: 'none',
      intro: '给整天对着电脑、低头看手机的人：坐着或站着都能做，重点是颈部、肩胛和胸椎的活动，再配两下坐下起立把全身带动起来。',
      tips: ['颈部动作缓慢进行，不要快速转圈或猛甩。', '做的时候肩膀刻意下沉，别耸肩。'],
      items: [
        { ex: 'neck-stretch', sec: 30 }, { ex: 'seated-scap-squeeze', sec: 30 }, { ex: 'wall-angel', sec: 30 },
        { ex: 'doorway-chest-stretch', sec: 30 }, { ex: 'cat-cow', sec: 30 }, { ex: 'seated-toe-raise', sec: 20 },
        { ex: 'chair-squat', sec: 30 }, { ex: 'ytw-lift', sec: 30 }
      ]
    },
    {
      id: 'warm-lower', name: '下肢 · 膝髋激活', sub: '练腿练臀之前 · 把髋、膝、踝都打开',
      icon: 'body', areas: ['hip', 'leg'], equip: 'none',
      intro: '下肢训练前最该热的是髋关节和臀部：臀桥、蚌式把臀唤醒，徒手深蹲、反向弓步活动髋膝，再拉一下髋前侧，蹲起会顺很多。',
      tips: ['下蹲时膝盖对脚尖，脚跟不要离地。', '单侧动作左右各做一半时间。'],
      items: [
        { ex: 'squat-bw', sec: 35 }, { ex: 'glute-bridge', sec: 30 }, { ex: 'clamshell', sec: 30 },
        { ex: 'reverse-lunge', sec: 35 }, { ex: 'calf-raise', sec: 25 }, { ex: 'sumo-squat', sec: 30 },
        { ex: 'hip-flexor-stretch', sec: 30 }
      ]
    },
    {
      id: 'warm-upper', name: '上肢 · 肩背打开', sub: '练胸练背练肩之前 · 先把肩胛和胸口热开',
      icon: 'dumbbell', areas: ['neck', 'back'], equip: 'none',
      intro: '推、拉、举之前，肩关节和肩胛要先「上线」：墙壁天使和门框拉伸打开胸肩，Y-T-W 和毛巾划船唤醒上背，再配上斜俯卧撑找找推的发力感。',
      tips: ['肩前侧有拉扯感是正常的，刺痛就停。', '全程沉肩，不要耸肩借力。'],
      items: [
        { ex: 'wall-angel', sec: 30 }, { ex: 'doorway-chest-stretch', sec: 30 }, { ex: 'ytw-lift', sec: 30 },
        { ex: 'towel-row', sec: 30 }, { ex: 'pushup-incline', sec: 30 }, { ex: 'cat-cow', sec: 30 },
        { ex: 'superman', sec: 25 }, { ex: 'neck-stretch', sec: 25 }
      ]
    },
    {
      id: 'warm-core', name: '核心 · 腰背激活', sub: '练腹练背之前 · 先让腰背和深层核心醒过来',
      icon: 'target', areas: ['core', 'back'], equip: 'none',
      intro: '核心训练不是一上来就卷腹：先用猫牛式活动脊柱，鸟狗式、死虫式叫醒深层核心，再做一小段平板支撑和俯卧超人，腰部更稳也更安全。',
      tips: ['腰背始终贴地或保持中立，不要用腰硬顶。', '发力时呼气，还原时吸气。'],
      items: [
        { ex: 'cat-cow', sec: 30 }, { ex: 'bird-dog', sec: 35 }, { ex: 'dead-bug', sec: 35 },
        { ex: 'glute-bridge', sec: 30 }, { ex: 'plank', sec: 25 }, { ex: 'superman', sec: 25 },
        { ex: 'child-pose', sec: 30 }
      ]
    },
    {
      id: 'warm-cardio', name: '心肺升温 · 燃脂预热', sub: '有氧 / HIIT / 跳绳前的 3 分钟',
      icon: 'bolt', areas: ['cardio'], equip: 'none',
      intro: '给要开始跑步、跳绳、HIIT 或体感游戏的人：开合跳、高抬腿、登山跑、深蹲、波比跳交替，把心率平缓拉起来，再进入高强度就不容易喘不上气。',
      tips: ['从慢速开始，每一轮稍微快一点。', '脚掌轻落，膝盖微屈缓冲；膝踝不舒服就换成不跳的版本。'],
      items: [
        { ex: 'jumping-jack', sec: 35 }, { ex: 'high-knees', sec: 30 }, { ex: 'mountain-climber', sec: 30 },
        { ex: 'squat-bw', sec: 30 }, { ex: 'jumping-jack', sec: 30 }, { ex: 'high-knees', sec: 25 },
        { ex: 'burpee', sec: 20 }
      ]
    },
    {
      id: 'warm-morning', name: '晨起唤醒 · 打开一天', sub: '刚从床上起来 · 轻轻把身体叫醒',
      icon: 'clock', areas: ['cardio', 'neck', 'back'], equip: 'none',
      intro: '早上起床身体还「僵着」，这套动作强度低、幅度温和：先活动颈部和脊柱，再慢慢做深蹲、下犬式，最后用开合跳和高抬腿把精神提起来。',
      tips: ['刚起床先喝几口温水，动作放慢。', '起床后头晕、心慌就先坐一会儿再练。'],
      items: [
        { ex: 'neck-stretch', sec: 20 }, { ex: 'cat-cow', sec: 30 }, { ex: 'wall-angel', sec: 25 },
        { ex: 'squat-bw', sec: 30 }, { ex: 'downdog', sec: 25 }, { ex: 'jumping-jack', sec: 30 },
        { ex: 'high-knees', sec: 25 }, { ex: 'child-pose', sec: 25 }
      ]
    },
    {
      id: 'warm-run', name: '跑步 · 跳绳前动态热身', sub: '下肢动态为主 · 跑起来更轻快',
      icon: 'wind', areas: ['cardio', 'hip', 'leg'], equip: 'none',
      intro: '跑步、快走、跳绳之前的标准动态热身：从开合跳、高抬腿升温，到弓步、深蹲、登山跑激活髋腿和核心，再拉髋前侧、练单腿稳定和小腿，减少拉伤和膝盖不适。',
      tips: ['动态拉伸即可，跑前不做长时间静态压腿。', '单腿动作左右各做一半时间，站稳再动。'],
      items: [
        { ex: 'jumping-jack', sec: 35 }, { ex: 'high-knees', sec: 30 }, { ex: 'reverse-lunge', sec: 35 },
        { ex: 'squat-bw', sec: 35 }, { ex: 'mountain-climber', sec: 30 }, { ex: 'hip-flexor-stretch', sec: 30 },
        { ex: 'calf-raise', sec: 25 }, { ex: 'single-leg-deadlift', sec: 30 }, { ex: 'sumo-squat', sec: 30 }
      ]
    },
    {
      id: 'warm-dumbbell', name: '哑铃训练前 · 关节预热', sub: '空手 + 轻重量 · 肩髋膝一次热开',
      icon: 'dumbbell', areas: ['neck', 'hip', 'leg'], equip: 'dumbbell',
      intro: '哑铃训练前先用空手动作把肩、髋、膝活动开，再拿轻重量做侧平举、相扑深蹲、罗马尼亚硬拉和划船，让关节和肌肉先熟悉轨迹，正式组再上重量。',
      tips: ['激活组只用轻重量（约正式组的一半以下），别急着上强度。', '动作全程控制速度，感受目标肌肉在工作。'],
      items: [
        { ex: 'wall-angel', sec: 30 }, { ex: 'cat-cow', sec: 30 }, { ex: 'glute-bridge', sec: 30 },
        { ex: 'dumbbell-lateral-raise', sec: 30 }, { ex: 'dumbbell-sumo-squat', sec: 30 }, { ex: 'dumbbell-rdl', sec: 30 },
        { ex: 'dumbbell-row', sec: 30 }, { ex: 'dumbbell-swing', sec: 25 }
      ]
    },
    {
      id: 'warm-band', name: '拉力绳训练前 · 肩袖预热', sub: '轻阻力 · 先把肩胛和髋部叫醒',
      icon: 'band', areas: ['neck', 'back', 'hip'], equip: 'band',
      intro: '拉力绳训练前重点预热肩袖和上背：面拉、划船、直立划船按顺序唤醒肩后侧，再用深蹲、硬拉和过顶推举把髋部与全身带动起来。',
      tips: ['用最轻的阻力或缩短握距换轻负荷，先找发力感。', '肩部有弹响但不痛可以继续；刺痛就停下。'],
      items: [
        { ex: 'band-face-pull', sec: 30 }, { ex: 'band-row', sec: 30 }, { ex: 'band-squat', sec: 30 },
        { ex: 'band-deadlift', sec: 30 }, { ex: 'wall-angel', sec: 25 }, { ex: 'cat-cow', sec: 30 },
        { ex: 'band-overhead-press', sec: 30 }, { ex: 'band-upright-row', sec: 30 }
      ]
    }
  ];

  function routineSec(r) {
    return (r.items || []).reduce(function (s, it) { return s + (Number(it.sec) || 0); }, 0);
  }
  function routineMins(r) { return Math.max(1, Math.round(routineSec(r) / 60)); }
  function byId(id) {
    for (let i = 0; i < ROUTINES.length; i++) if (ROUTINES[i].id === id) return ROUTINES[i];
    return null;
  }

  const TIPS = [
    '热身顺序：先全身升温（开合跳 / 高抬腿）→ 再活动关节和目标部位 → 最后轻负荷专项激活。',
    '热身以动态动作为主：每个动作慢慢做、幅度由小到大，不要一上来就长时间静态拉伸。',
    '做到微微出汗、关节发热、呼吸略快就够了，一般 3–8 分钟，别把热身做成正式训练。',
    '关节刺痛、头晕、心慌立刻停下；肌肉酸胀、轻微牵拉感是正常的。',
    '天冷或早上起床时多热身 1–2 分钟；正式训练结束后再做静态拉伸放松。'
  ];

  /* ---------- AI 自选部位：按部位 + 时长 + 器械现场编排 ---------- */
  function ai(opts) {
    opts = opts || {};
    const equip = (opts.equip === 'dumbbell' || opts.equip === 'band') ? opts.equip : 'none';
    const mins = Math.max(3, Math.min(10, Math.round(Number(opts.mins) || 5)));
    const seed = Math.abs(Math.round(Number(opts.seed) || 0));
    let areas = (Array.isArray(opts.areas) ? opts.areas : []).filter(function (k, i, a) { return AREAS[k] && a.indexOf(k) === i; });
    const auto = !areas.length;
    if (auto) areas = ['neck', 'back', 'hip', 'leg', 'core'];
    const budget = mins * 60;
    const items = [];
    const used = {};
    let total = 0;
    let actCount = 0;

    function push(it, area, round) {
      if (!it || !exExists(it.ex)) return false;
      if (it.sec + total > budget + 25 && items.length >= 3) return false;
      used[it.ex] = true;
      items.push({ ex: it.ex, sec: it.sec, cue: it.cue, area: area, round: round || 1 });
      total += it.sec;
      return true;
    }

    /* ① 升温：先用低强度全身动作把心率带起来（波比跳留给后面） */
    const cardioPool = AREAS.cardio.pool.filter(function (p) { return p.ex !== 'burpee'; });
    const opener = cardioPool[seed % cardioPool.length];
    push({ ex: opener.ex, sec: budget <= 180 ? 25 : 30, cue: opener.cue }, 'cardio', 1);

    /* ② 轮流活动所选部位：每个部位按自己的池子循环取，seed 决定起点与顺序 */
    /* 带了哑铃 / 拉力绳时给专项激活预留 30 秒，避免排满后塞不进去 */
    const fillLimit = budget - (equip !== 'none' ? 30 : 12);
    const lists = {}, idx = {};
    areas.forEach(function (k, i) {
      const pool = AREAS[k].pool.filter(function (p) { return p.ex !== opener.ex && p.ex !== 'burpee'; });
      lists[k] = pool;
      idx[k] = (seed + i * 2) % Math.max(1, pool.length);
    });
    let guard = 0;
    while (total < fillLimit && guard < 40) {
      guard++;
      let progressed = false;
      for (let i = 0; i < areas.length; i++) {
        const k = areas[i], pool = lists[k];
        if (!pool || !pool.length) continue;
        if (total >= fillLimit) break;
        for (let t = 0; t < pool.length; t++) {
          const p = pool[(idx[k] + t) % pool.length];
          if (used[p.ex]) continue;
          if (total + p.sec > fillLimit + 20) continue;
          if (push(p, k, 1)) { idx[k] = (idx[k] + t + 1) % pool.length; progressed = true; }
          break;
        }
      }
      /* 所选部位的动作都用过一轮还没到时长：允许第二轮循环（同一动作再做一个短组） */
      if (!progressed) {
        let again = false;
        for (let i = 0; i < areas.length; i++) {
          const k = areas[i], pool = lists[k];
          if (!pool || !pool.length) continue;
          if (total >= fillLimit) break;
          for (let t = 0; t < pool.length; t++) {
            const p = pool[(idx[k] + t) % pool.length];
            if (total + p.sec > fillLimit + 20) continue;
            if (push(p, k, 2)) { idx[k] = (idx[k] + t + 1) % pool.length; again = true; }
            break;
          }
        }
        if (!again) break;
      }
    }

    /* ③ 专项激活：当前器械是哑铃 / 拉力绳时，补最多 2 个轻负荷动作 */
    if (equip !== 'none' && EQUIP_ACT[equip]) {
      for (let i = 0; i < areas.length && actCount < 2; i++) {
        const act = EQUIP_ACT[equip][areas[i]];
        if (!act || used[act.ex] || !exExists(act.ex)) continue;
        if (total + act.sec > budget + 25 && items.length >= 3) break;
        if (push(act, areas[i], 1)) actCount++;
      }
    }

    const areaNames = areas.map(function (k) { return AREAS[k].name; });
    const eqName = equip === 'dumbbell' ? '哑铃' : equip === 'band' ? '拉力绳' : '无器材';
    const totalMins = Math.max(1, Math.round(total / 60));
    const names = items.map(function (it) { return exName(it.ex); });
    const actNames = items.filter(function (it) { return EQUIP_ACT[equip] && EQUIP_ACT[equip][it.area] && EQUIP_ACT[equip][it.area].ex === it.ex; }).map(function (it) { return exName(it.ex); });
    const desc = '按你选的「' + (auto ? '全身' : areaNames.join(' + ')) + '」' + totalMins + ' 分钟、当前器械「' + eqName + '」编排：' +
      '先用 ' + names[0] + ' 把心率带起来，再' + (auto ? '按肩颈 → 腰背 → 髋臀 → 膝腿 → 核心' : '轮流活动' + areaNames.join('、')) + '：' +
      names.slice(1, Math.min(names.length, 6)).join(' → ') + (names.length > 6 ? ' 等' : '') + '，每个动作 20–35 秒' +
      (actNames.length ? '；最后用 ' + actNames.join('、') + ' 做轻负荷专项激活。' : '；最后以 ' + names[names.length - 1] + ' 收尾。') +
      '幅度以不痛为准，做完微微出汗就可以开始正式训练。';
    const tips = [];
    areas.forEach(function (k) { if (AREAS[k].tip) tips.push(AREAS[k].tip); });
    tips.push('每个动作之间不休息或只歇几秒；觉得累就把动作放慢，不要憋气。');
    tips.push('有旧伤或关节不适的部位，先跳过或只做小幅度。');

    return {
      id: 'ai', ai: true, auto: auto, name: 'AI 定制 · ' + (auto ? '全身' : areaNames.join(' + ')) + ' 热身',
      areas: areas.slice(), mins: mins, equip: equip, seed: seed,
      totalSec: total, totalMins: totalMins, items: items,
      desc: desc, tips: tips.slice(0, 4)
    };
  }

  global.FitWarm = {
    version: '1.0',
    AREAS: AREAS,
    AREA_KEYS: AREA_KEYS,
    EQUIP_ACT: EQUIP_ACT,
    ROUTINES: ROUTINES,
    TIPS: TIPS,
    routineSec: routineSec,
    routineMins: routineMins,
    byId: byId,
    cueFor: cueFor,
    ai: ai
  };
})(window);
