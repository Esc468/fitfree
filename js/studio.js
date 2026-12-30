/* ============================================================
   自在练 FitFree · 拉伸按摩馆 / 专项热身 / 拓展拉力绳 / AI 教练跟练（window.FitStudio）
   ------------------------------------------------------------
   1) BAND    12 个拓展拉力绳动作，按难度 入门 → 进阶 → 高阶 排列（带阻力 lb/kg 与幅度角）
   2) WARM     6 套专项热身：徒手完善 ×2 / 拉力绳热身 ×2 / 哑铃标准动作校准 / 拉伸热身
   3) RELAX    7 个部位（颈 · 胸 · 腰 · 背 · 大臂 · 小臂 · 腿）拉伸 + 自我按摩
   4) COACHES  6 位 AI 教练 × 3 套跟练课（走现有跟练播放器，语音人设随之切换）
   纯本地数据，不发网络请求；动作名称 / 步骤 / 口令全部中文。
   ============================================================ */
(function (global) {
  'use strict';

  const PART_NAME = { chest: '胸', back: '背', shoulders: '肩颈', arms: '手臂', core: '核心', glutes: '臀', legs: '腿', full: '全身' };
  const DIFF_NAME = { 1: '入门', 2: '进阶', 3: '高阶' };
  const EQUIP_NAME = { none: '徒手', band: '拉力绳', dumbbell: '哑铃' };

  function exList() { return (typeof EXERCISES !== 'undefined' && EXERCISES) ? EXERCISES : []; }
  function exById(id) { const L = exList(); for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }

  /* ============================================================
     1) 拓展拉力绳动作（难度由低到高：4 入门 + 4 进阶 + 4 高阶）
     ============================================================ */
  const BAND = [
    {
      id: 'band-pull-apart', name: '弹力带水平拉开', part: 'shoulders', diff: 1,
      targets: '肩后束 · 菱形肌 · 中斜方', rec: '3 组 × 12–15 次', perSet: 40, kcal: 3.5,
      gear: '一条弹力带 / 拉力绳（双手与肩同宽握住）',
      load: { level: '轻', lb: '8–15', kg: '4–7', note: '双手握得越窄越吃力；肩后束是小肌群，宁轻勿重' },
      amp: { deg: 90, from: '双臂前伸与肩同宽、手在胸前', to: '向两侧水平拉开到带子贴住胸口', note: '拉开约 90°：肘微屈固定，只让肩关节带动，顶端夹一下背' },
      intro: '最安全的拉力绳入门动作：不用固定点、不用踩带子，站着就能把圆肩和驼背「拉开」，也是练前最好的肩袖预热。',
      steps: [
        '站直，双手与肩同宽握住弹力带，掌心朝下或相对，手臂向前平举与肩同高。',
        '沉肩、微收腹，肘关节保持微屈固定不动。',
        '呼气，双手向两侧水平拉开，直到带子贴近胸口、肩胛骨向中间夹紧，停 1 秒。',
        '吸气，用 2 秒慢慢放回起始位，带子始终保持一点张力。'
      ],
      cues: ['肘只微屈、角度不变，别变成屈肘划船', '肩膀往下沉，别耸到耳朵边', '夹背的感觉比拉得多开更重要'],
      mistakes: ['耸肩、脖子前探借力 → 先沉肩再拉', '用腰前后晃 → 收腹站稳，只让手臂在动'],
      breath: '拉开呼气，回放吸气。'
    },
    {
      id: 'band-lateral-walk', name: '弹力带侧向行走', part: 'glutes', diff: 1,
      targets: '臀中肌 · 臀小肌 · 髋外展', rec: '左右各 8–10 步 × 3 组', perSet: 40, kcal: 4.5,
      gear: '一条环状弹力带（套在膝盖上方或脚踝）',
      load: { level: '轻–中', lb: '10–18', kg: '5–8', note: '套脚踝比套膝盖更难；先用轻带子把膝盖撑开' },
      amp: { deg: 45, from: '半蹲、双脚与肩同宽，带子绷紧', to: '向一侧横移一步、膝盖始终向外顶住带子', note: '髋外展约 45°：小步横移，双脚不要并拢' },
      intro: '练臀中肌和髋稳定的第一动作，久坐屁股「睡着」、走路膝内扣的人最该练。',
      steps: [
        '把环状带套在膝盖上方（或脚踝），双脚与肩同宽、屈髋半蹲成运动准备姿势。',
        '保持半蹲，一只脚向侧面迈出一小步，另一只脚跟上来但不要并拢，带子全程绷紧。',
        '连续向同一侧走 8–10 步，再反向走回来。'
      ],
      cues: ['膝盖始终向外顶住带子，绝不让膝盖内扣', '重心压低、上身保持稳定不左右晃', '脚尖朝前，别用脚尖「踮着走」'],
      mistakes: ['站得太直、带子松掉 → 蹲低一点让带子一直绷着', '膝盖内扣 → 减小步幅、放慢速度'],
      breath: '迈步呼气，跟步吸气，全程别憋气。'
    },
    {
      id: 'band-glute-kickback', name: '弹力带后踢腿', part: 'glutes', diff: 1,
      targets: '臀大肌 · 腘绳肌 · 核心稳定', rec: '每侧 12–15 次 × 2–3 组', perSet: 40, kcal: 4,
      gear: '一条弹力带 / 拉力绳（套在脚踝或踩住一端）',
      load: { level: '轻', lb: '8–15', kg: '4–7', note: '带子套脚踝阻力还嫌小，可以换中阻力或站得离固定点远一点' },
      amp: { deg: 55, from: '支撑腿站稳、踢腿向后下方', to: '腿向后上方蹬起、脚跟朝天花板', note: '髋伸约 55°：腿不用抬太高，顶端夹臀停 1 秒' },
      intro: '比深蹲更直接地「叫醒」臀部：站姿扶墙或四点跪姿都好做，腰不酸、屁股先酸就对了。',
      steps: [
        '站姿扶墙（或四点跪姿），把弹力带套在脚踝处，支撑腿微屈站稳、收腹。',
        '呼气，工作腿保持伸直向后上方踢起，脚跟朝天花板，顶端夹臀停 1 秒。',
        '吸气，用 2 秒控制着慢慢放回，踢 12–15 次后换边。'
      ],
      cues: ['腰不塌、肚子收紧，发力在臀部不是甩腰', '踢起高度不用大，膝盖别锁死', '支撑脚全掌踩实，身体不前后晃'],
      mistakes: ['塌腰翘屁股把腿甩高 → 收腹夹臀，宁可踢低一点', '踢腿时脚尖外翻 → 脚尖朝正后方'],
      breath: '蹬起呼气，回放吸气。'
    },
    {
      id: 'band-chest-fly', name: '弹力带夹胸飞鸟', part: 'chest', diff: 1,
      targets: '胸大肌 · 前三角肌 · 前锯肌', rec: '3 组 × 12–15 次', perSet: 40, kcal: 4,
      gear: '一条弹力带 / 拉力绳（固定在身后与胸同高）',
      load: { level: '轻', lb: '8–15', kg: '4–7', note: '站得离固定点越远阻力越大；新手先离门把半步' },
      amp: { deg: 100, from: '双手向两侧打开、大臂接近与躯干平齐', to: '双臂在胸前合拢、两手隔一拳', note: '约 100°：像抱一棵大树合拢，肘微屈角度固定、打开用 2 秒' },
      intro: '拉力绳版的「飞鸟」：站着就能把胸口拉开再夹紧，比俯卧撑更孤立胸肌，还不压手腕。',
      steps: [
        '把带子固定在身后与胸同高的门把或立柱上，双手各握一端，前后脚站定、挺胸沉肩。',
        '双臂向两侧打开、肘微屈固定，感受胸口被轻轻拉开。',
        '呼气，像抱大树一样把双手向胸前合拢，两手在胸口前方隔一拳，停 1 秒。',
        '吸气，用 2 秒慢慢打开回到起始位。'
      ],
      cues: ['肘的角度全程不变，只让肩关节像合页一样开合', '胸口往前顶、肩胛微微后收，别含胸', '合拢时想象把两手「挤」到一起'],
      mistakes: ['变成屈肘推胸 → 肘只微屈别弯下去', '打开时手超过身体太多 → 与躯干平齐即可，避免拉伤肩前侧'],
      breath: '合拢呼气，打开吸气。'
    },
    /* ---------- 进阶（diff 2） ---------- */
    {
      id: 'band-woodchop', name: '弹力带转体砍伐', part: 'core', diff: 2,
      targets: '腹斜肌 · 核心旋转 · 肩带', rec: '每侧 10–12 次 × 3 组', perSet: 45, kcal: 5.5,
      gear: '一条弹力带 / 拉力绳（固定在身体一侧高处）',
      load: { level: '中', lb: '15–25', kg: '7–11', note: '固定点越高越练腹部下侧；站得越远阻力越大' },
      amp: { deg: 110, from: '双手握柄在身体一侧上方、躯干微侧屈', to: '转体带动双臂向对侧下方斜砍、髋部跟着转', note: '旋转约 110°：脚不动，靠躯干和髋把手臂「甩」出去' },
      intro: '练腹斜肌和旋转爆发力：一拉一放之间把腰腹两侧都激活，也是打球、跑步前的专项热身。',
      steps: [
        '侧对固定点站立，双脚与肩同宽、膝盖微屈，双手交叠握住带子一端举到固定点同侧上方。',
        '呼气，转体带动双臂向对侧下方斜砍，髋部跟着转，手臂保持微屈。',
        '吸气，用 2 秒控制着慢慢回到起始位，做 10–12 次后换边。'
      ],
      cues: ['先转髋和躯干，手臂只是「传力」的，别只甩手臂', '双脚踩稳不抬脚，膝盖微屈防腰代偿', '回落要慢，别被带子拽回去'],
      mistakes: ['只用手臂甩 → 把注意力放在「肚子两侧」拧转', '下背部弓起 → 挺胸收腹，动作幅度小一点'],
      breath: '斜砍呼气，还原吸气。'
    },
    {
      id: 'band-thruster', name: '弹力带深蹲推举', part: 'full', diff: 2,
      targets: '臀腿 · 肩 · 核心（全身协同）', rec: '3 组 × 10–12 次', perSet: 45, kcal: 7,
      gear: '一条弹力带 / 拉力绳（双脚踩住中段，双手托在肩前）',
      load: { level: '中', lb: '15–25', kg: '7–11', note: '站得越宽阻力越小；站直时才最紧，正好在顶端加阻力' },
      amp: { deg: 150, from: '深蹲底部、带子托在肩前', to: '蹬起同时把双手推过头顶、手臂接近伸直', note: '约 150°：下蹲约 90° + 过顶推举约 60°，一气呵成' },
      intro: '一个动作练全身：下蹲练臀腿、推举练肩，还能把心率拉起来，是拉力绳里燃脂效率最高的一类。',
      steps: [
        '双脚与肩同宽踩住带子中段，双手各握一端托在肩前、掌心朝前，带子压在掌根。',
        '吸气，屈髋屈膝下蹲到大腿接近与地面平行，胸口挺起、脚跟踩实。',
        '呼气，全掌蹬地起身，同时把双手向头顶推起，手臂接近伸直不锁肘。',
        '吸气，双手放回肩前并顺势下蹲，连续完成 10–12 次。'
      ],
      cues: ['起身和推举要同时发生，像一根弹簧弹起来', '腰不后仰，肋骨下沉、收腹', '带子压在肩前手掌里，别滑到脖子上'],
      mistakes: ['先站起来再推举 → 放慢速度练「同步」', '蹲得太浅 → 先用轻带子蹲到大腿接近水平'],
      breath: '下蹲吸气，蹬起推举呼气。'
    },
    {
      id: 'band-overhead-squat', name: '弹力带过顶深蹲', part: 'legs', diff: 2,
      targets: '股四头肌 · 臀大肌 · 肩袖 · 上背', rec: '3 组 × 10–12 次', perSet: 45, kcal: 6,
      gear: '一条弹力带 / 拉力绳（双脚踩住中段，双手推过头顶）',
      load: { level: '中', lb: '15–25', kg: '7–11', note: '手臂在头顶撑着，肩背也会累；先能稳稳举住再蹲' },
      amp: { deg: 140, from: '站直、双臂推过头顶带子绷紧', to: '全蹲到大腿接近水平、手臂仍在头顶', note: '膝屈约 110° + 肩屈约 180°：全程胸口挺起、手臂不往前掉' },
      intro: '给深蹲「加难度」：手臂一直在头顶撑住带子，核心和肩背必须一直工作，蹲得稳说明全身协同变好了。',
      steps: [
        '双脚踩住带子中段，双手向上推过头顶、手臂接近伸直，带子被拉紧。',
        '吸气，保持手臂在头顶，屈髋屈膝下蹲到大腿接近水平，胸口挺起、膝盖对脚尖。',
        '呼气，全掌蹬地起身回到站直，全程手臂不掉下来。'
      ],
      cues: ['手臂一直在耳朵两侧，别越蹲手越往前掉', '蹲不稳先换宽站距或减阻力，不要硬撑', '脚跟不离地，重心在全脚掌'],
      mistakes: ['腰后仰、肚子前顶 → 收腹肋骨下沉', '手肘完全锁死耸肩 → 肘微屈、肩膀往下压'],
      breath: '下蹲吸气，起身呼气。'
    },
    {
      id: 'band-single-leg-rdl', name: '弹力带单腿硬拉', part: 'glutes', diff: 2,
      targets: '臀大肌 · 腘绳肌 · 单腿稳定', rec: '每侧 10–12 次 × 3 组', perSet: 45, kcal: 5,
      gear: '一条弹力带 / 拉力绳（单脚踩住中段，同侧手握两端）',
      load: { level: '中', lb: '15–25', kg: '7–11', note: '站得越高越省力；先徒手站稳，再踩带子加阻力' },
      amp: { deg: 85, from: '单腿站直、手握带子垂在支撑腿前', to: '上身向前折叠、后腿向后伸成一条斜线', note: '髋折叠约 85°：骨盆不翻开，支撑脚全掌踩实' },
      intro: '拉力绳里最练平衡的臀腿动作：单腿承重 + 单侧阻力，能同时发现左右腿力量差。',
      steps: [
        '单脚踩住带子中段，同侧手握住带子两端，支撑腿微屈、另一只脚轻点地找平衡。',
        '吸气，以髋为轴向前折叠上身，后腿顺势向后伸展，直到上身接近与地面平行，带子被拉长。',
        '呼气，支撑脚脚跟发力、夹臀伸髋起身回到站直，做 10–12 次后换边。'
      ],
      cues: ['骨盆始终朝下不翻开，两侧髋对齐', '支撑脚全掌踩实，脚趾抓地稳踝', '起身靠夹臀，不是用腰把身体「拉」起来'],
      mistakes: ['弓背去够带子 → 背挺直，幅度小一点', '身体左右歪 → 先徒手扶墙练，再离开支撑物'],
      breath: '前折吸气，起身呼气。'
    },
    /* ---------- 高阶（diff 3） ---------- */
    {
      id: 'band-split-squat', name: '弹力带保加利亚分腿蹲', part: 'legs', diff: 3,
      targets: '股四头肌 · 臀大肌 · 单腿平衡', rec: '每侧 8–12 次 × 3 组', perSet: 45, kcal: 6.5,
      gear: '一条弹力带 / 拉力绳 + 一把稳固的椅子或沙发（前脚踩住带子中段）',
      load: { level: '重', lb: '25–40', kg: '11–18', note: '单腿承重力量大，阻力可以比双腿深蹲加一档；后脚只保持平衡' },
      amp: { deg: 110, from: '前脚踩住带子站直、后脚脚背搭椅、双手托带在肩前', to: '垂直下蹲到前腿屈膝约 90°、后膝接近地面', note: '前膝屈约 110°：重心压在前脚，起身靠前脚脚跟发力' },
      intro: '拉力绳里强度最高的臀腿动作：单腿完成「深蹲 + 负重」，练完站都站不稳才说明练到位了。',
      steps: [
        '前脚踩住带子中段，后脚脚背搭在身后的椅子或沙发上，双手握住带子两端托在肩前。',
        '吸气，身体垂直下蹲，前腿屈膝到约 90°、后膝接近地面，躯干保持直立略前倾。',
        '呼气，前脚脚跟发力蹬起站直，顶端夹臀，做 8–12 次后换边。'
      ],
      cues: ['重心始终压在前脚，后脚只是「搭着」不出力', '前膝顺着脚尖方向、不内扣', '站不稳先扶墙或减少下蹲深度'],
      mistakes: ['靠后脚猛蹬起身 → 减轻阻力，把重心移到前脚', '上半身前趴 → 胸口挺起，眼睛看前方'],
      breath: '下蹲吸气，蹬起呼气。'
    },
    {
      id: 'band-lunge-press', name: '弹力带弓步推举', part: 'full', diff: 3,
      targets: '臀腿 · 肩 · 核心抗旋转', rec: '每侧 8–10 次 × 3 组', perSet: 45, kcal: 7.5,
      gear: '一条弹力带 / 拉力绳（前脚踩住中段，双手托在肩前）',
      load: { level: '重', lb: '25–40', kg: '11–18', note: '前脚离固定点越远阻力越大；先能单腿稳定再加阻力' },
      amp: { deg: 150, from: '弓步下蹲到底、带子托在肩前', to: '蹬起同时把带子向头顶推起、手臂接近伸直', note: '下蹲约 100° + 推举约 60°：躯干保持竖直不晃，每侧做完再换边' },
      intro: '下半身弓步 + 上半身推举的组合：腿在蹬、肩在推、核心还得抗旋转，是拉力绳高阶课的「王牌动作」。',
      steps: [
        '前脚踩住带子中段，后脚向后迈一大步成弓步，双手握带托在肩前，前后脚站距要够大。',
        '吸气，垂直下蹲到后膝接近地面、前腿屈膝约 90°，躯干保持竖直。',
        '呼气，前脚蹬地起身，同时把双手向头顶推起，带子被拉到最紧。',
        '吸气，双手放回肩前并下蹲，连续 8–10 次后换边。'
      ],
      cues: ['推举时躯干不晃、不侧倾，核心收紧', '前后脚站距够大，前膝不前冲过多', '先求稳，再求流畅和次数'],
      mistakes: ['腰后仰借力推举 → 肋骨下沉、减小阻力', '弓步太窄 → 加大前后站距'],
      breath: '下蹲吸气，蹬起推举呼气。'
    },
    {
      id: 'band-good-morning', name: '弹力带早安式', part: 'back', diff: 3,
      targets: '竖脊肌 · 臀大肌 · 腘绳肌', rec: '3 组 × 10–12 次', perSet: 45, kcal: 5.5,
      gear: '一条弹力带 / 拉力绳（双脚踩住中段，带子托在颈后肩前）',
      load: { level: '重', lb: '25–40', kg: '11–18', note: '带子在颈后像杠铃一样托住；先徒手或轻带子学会屈髋' },
      amp: { deg: 95, from: '站直、带子托在颈后肩前', to: '屈髋向前折叠到上身接近与地面平行、背挺直', note: '髋折叠约 95°：膝盖微屈固定，靠夹臀伸髋起身，不是用腰抬' },
      intro: '练下背和臀部「后侧链」的经典动作：拉力绳阻力越往下越小、越起身越大，正好符合发力曲线。',
      steps: [
        '双脚与肩同宽踩住带子中段，双手各握一端绕过颈后托在肩前，挺胸收腹。',
        '吸气，膝盖微屈固定，以髋为轴向前折叠上身，直到接近与地面平行，背始终挺直。',
        '呼气，夹臀伸髋把身体拉直回到站直，带子被拉到最紧。'
      ],
      cues: ['全程背挺直，像一块木板一样折叠', '感到大腿后侧被拉长就对了，起身靠夹臀', '带子压在肩前颈后，别卡住脖子'],
      mistakes: ['弓背圆腰 → 减小幅度、降低阻力', '膝盖越弯越低变成深蹲 → 膝盖角度固定只微屈'],
      breath: '前折吸气，起身呼气。'
    },
    {
      id: 'band-push-press', name: '弹力带借力推举', part: 'shoulders', diff: 3,
      targets: '三角肌 · 肱三头肌 · 臀腿协同', rec: '3 组 × 8–10 次', perSet: 45, kcal: 6.5,
      gear: '一条弹力带 / 拉力绳（双脚踩住中段，双手托在肩前）',
      load: { level: '重', lb: '25–40', kg: '11–18', note: '阻力重才需要借腿；先用中阻力把节奏练顺再加重' },
      amp: { deg: 170, from: '微屈膝下蹲、带子托在肩前', to: '蹬腿同时把带子快速推过头顶、手臂伸直', note: '约 170°：下蹲约 20° + 过顶推举约 170°，力量来自蹬腿' },
      intro: '肩部推举的高阶玩法：先用腿蹬地把带子「送」上去，再靠肩完成锁定，比单纯推举能举起更大阻力。',
      steps: [
        '双脚踩住带子中段，双手各握一端托在肩前、掌心朝前，先微屈膝下蹲一点。',
        '呼气，快速蹬腿伸髋，同时把带子向头顶推起，脚跟可以微微离地。',
        '手臂在头顶接近伸直锁定，停 1 秒，然后吸气慢慢放回肩前并微屈膝。'
      ],
      cues: ['力量来自蹬腿，不是只靠肩膀硬推', '顶端肋骨下沉、腰不后仰', '放回要慢，别让带子砸下来'],
      mistakes: ['腰过度后仰 → 减轻阻力，收腹肋骨下沉', '蹬腿和推举脱节 → 先空手或轻带子练「一蹬一推」节奏'],
      breath: '蹬起推举呼气，放回吸气。'
    }
  ];

  /* ============================================================
     2) 专项热身（徒手完善 / 拉力绳热身 / 哑铃标准动作校准 / 拉伸热身）
     ============================================================ */
  const WARM = [
    {
      id: 'sw-bw-joint', name: '徒手 · 关节全开', sub: '颈肩腰髋踝一次热透，训练前 6 分钟通用', equip: 'none', icon: 'body', tone: 'lime',
      areas: ['neck', 'back', 'hip', 'leg', 'core'],
      intro: '在原有徒手热身基础上的「补全版」：从颈到踝把每个关节都走一遍，关节滑液分泌后再开练，动作幅度更大、更不容易拉伤。',
      tips: ['按「颈 → 肩 → 脊柱 → 髋 → 膝踝」从上到下做', '幅度由小到大，全程自然呼吸不憋气'],
      items: [
        { ex: 'neck-stretch', sec: 25, cue: '左右侧屈各 10 秒，动作慢、不用手压' },
        { ex: 'wall-angel', sec: 30, cue: '背贴墙、手臂像画彩虹一样上下滑动' },
        { ex: 'cat-cow', sec: 30, cue: '跟呼吸一节一节活动脊柱，别只动腰' },
        { ex: 'squat-bw', sec: 30, cue: '慢蹲慢起，蹲到大腿接近水平即可' },
        { ex: 'bird-dog', sec: 30, cue: '对侧手脚伸直，腰不塌、左右交替' },
        { ex: 'reverse-lunge', sec: 30, cue: '向后撤步下沉，前膝对脚尖' },
        { ex: 'hip-flexor-stretch', sec: 25, cue: '后腿髋前侧拉开，收紧臀部' },
        { ex: 'calf-raise', sec: 25, cue: '慢慢踮到最高，停 1 秒再落下' }
      ]
    },
    {
      id: 'sw-bw-dynamic', name: '徒手 · 动态拉伸热身', sub: '提升体温与心率，跑步 / 跳绳 / HIIT 前首选', equip: 'none', icon: 'flame', tone: 'amber',
      areas: ['cardio', 'hip', 'leg', 'back'],
      intro: '静态拉伸放在练前反而会让肌肉「变钝」，这套全是动态动作：把心率提起来、下肢和髋打开，再去练才有力。',
      tips: ['动作连贯不静止，每个动作做到微微喘气', '跳绳、跑步前重点把踝和髋活动开'],
      items: [
        { ex: 'jumping-jack', sec: 30, cue: '开合跳，落地轻、膝盖微屈' },
        { ex: 'high-knees', sec: 25, cue: '原地高抬膝，手臂跟着摆' },
        { ex: 'reverse-lunge', sec: 30, cue: '左右交替后撤弓步，加上半身轻微后仰打开髋' },
        { ex: 'squat-bw', sec: 30, cue: '匀速深蹲，把髋和膝热起来' },
        { ex: 'bird-dog', sec: 25, cue: '对侧手脚伸展，唤醒核心与背部' },
        { ex: 'downdog', sec: 25, cue: '下犬式，脚跟尽量向下踩，拉长腿后侧' },
        { ex: 'child-pose', sec: 25, cue: '婴儿式放松，深呼吸把背打开' }
      ]
    },
    {
      id: 'sw-band-shoulder', name: '拉力绳 · 肩袖预热', sub: '练拉力绳前先做：肩后束与肩袖 5 分钟唤醒', equip: 'band', icon: 'band', tone: 'blue',
      areas: ['neck', 'back', 'shoulders'],
      intro: '拉力绳训练前一定要先让肩袖「上线」：用轻阻力把肩后束、肩胛周围叫醒，再拉正式组，肩才不晃、背才更好发力。',
      tips: ['选最轻的一条带子，全程只做七成力', '动作慢、幅度小，感到肩胛周围发热即可'],
      items: [
        { ref: 'band-pull-apart', sec: 30, cue: '双手与肩同宽向两侧拉开，夹一下背再回' },
        { ex: 'band-face-pull', sec: 30, cue: '拉向额头两侧，肘高于手，顶端外旋' },
        { ref: 'band-chest-fly', sec: 30, cue: '像抱大树一样合拢，胸口往前顶' },
        { ex: 'band-row', sec: 30, cue: '先夹肩胛再屈肘，肘贴住身体' },
        { ex: 'band-overhead-press', sec: 25, cue: '轻阻力推举过头，腰不后仰' },
        { ex: 'band-upright-row', sec: 25, cue: '肘领着手向上提，抬到肩高即停' },
        { ex: 'cat-cow', sec: 25, cue: '四点跪姿活动脊柱，配合呼吸' }
      ]
    },
    {
      id: 'sw-band-full', name: '拉力绳 · 全身激活', sub: '下肢到核心一次唤醒，拉力绳训练前 6 分钟', equip: 'band', icon: 'bolt', tone: 'amber',
      areas: ['hip', 'leg', 'core', 'cardio'],
      intro: '正式练拉力绳前的全身版热身：从肩到腿把动作模式和阻力感都找回来，尤其适合做拉力绳塑形 / 燃脂课前。',
      tips: ['每个动作都用轻阻力、只做 10 次左右', '先做单侧动作再做双侧，注意左右对称'],
      items: [
        { ref: 'band-pull-apart', sec: 25, cue: '轻阻力水平拉开，沉肩夹背' },
        { ex: 'band-squat', sec: 30, cue: '踩带深蹲，膝盖对脚尖，慢蹲慢起' },
        { ex: 'band-row', sec: 30, cue: '站姿划船，肘向后拉、肩胛夹紧' },
        { ex: 'band-overhead-press', sec: 30, cue: '踩带推举过头，顶端双手靠近' },
        { ref: 'band-lateral-walk', sec: 30, cue: '半蹲小步横移，膝盖向外顶住带子' },
        { ex: 'band-deadlift', sec: 30, cue: '屈髋起身，靠夹臀把带子拉直' },
        { ref: 'band-woodchop', sec: 30, cue: '转体斜砍，左右交替，脚不抬' },
        { ex: 'child-pose', sec: 25, cue: '婴儿式收尾，深呼吸放松肩背' }
      ]
    },
    {
      id: 'sw-db-form', name: '哑铃 · 标准动作校准', sub: '7 个经典哑铃动作的标准姿势与常见错误，练前必看', equip: 'dumbbell', icon: 'dumbbell', tone: 'coral',
      areas: ['leg', 'back', 'core', 'shoulders'],
      intro: '哑铃练不出效果，八成是动作走了形。这套把 7 个最常用的哑铃动作逐个「校准」：每个动作都写明标准姿势的检查点，拿轻重量跟着做一遍，再去正式训练。',
      tips: ['用平时一半的重量做校准，专注动作轨迹', '每个动作先看检查点，再对照自己的姿势'],
      items: [
        { ex: 'dumbbell-goblet-squat', sec: 35, cue: '标准：哑铃贴胸、肘朝下；蹲到大腿平行、脚跟不离地、膝盖对脚尖' },
        { ex: 'dumbbell-rdl', sec: 35, cue: '标准：哑铃贴腿下滑、背挺直；感到腿后侧拉长就夹臀起身' },
        { ex: 'dumbbell-row', sec: 35, cue: '标准：先沉肩夹肩胛再屈肘，哑铃拉到腰侧，顶峰停 1 秒' },
        { ex: 'dumbbell-shoulder-press', sec: 35, cue: '标准：推到头顶正上方、腰不后仰；下放到耳侧即可' },
        { ex: 'dumbbell-floor-press', sec: 35, cue: '标准：大臂后侧轻碰地面就推起，手腕在肘的正上方' },
        { ex: 'dumbbell-curl', sec: 30, cue: '标准：大臂夹紧身体两侧不动，下放 2 秒、不借惯性甩' },
        { ex: 'dumbbell-swing', sec: 30, cue: '标准：髋部折叠发力，哑铃荡到胸口高；不是用手臂抬' }
      ]
    },
    {
      id: 'sw-stretch-warm', name: '拉伸热身 · 动态拉伸 5 分钟', sub: '全身主要肌群走一遍，适合任何训练前', equip: 'none', icon: 'heart', tone: 'teal',
      areas: ['neck', 'chest', 'back', 'leg'],
      intro: '把拉伸动作做成「动态版热身」：每个部位停留 20–25 秒，力度到有拉伸感就够，把肩、胸、腰背、腿一次打开。',
      tips: ['不弹震、不硬压，保持深呼吸', '两侧时间对称，各做 20–25 秒'],
      items: [
        { ref: 'rl-neck-side', sec: 25, cue: '头向一侧慢慢倒，手只轻扶不硬压' },
        { ref: 'rl-chest-door', sec: 30, cue: '前臂贴门框、身体前倾，打开胸口' },
        { ref: 'rl-back-cat', sec: 30, cue: '猫牛式跟呼吸拱背塌腰，逐节活动脊柱' },
        { ref: 'rl-waist-side', sec: 25, cue: '一手过顶向对侧侧屈，骨盆不晃' },
        { ref: 'rl-arm-tri', sec: 25, cue: '手搭后颈，另一手轻扶肘向头后拉' },
        { ref: 'rl-fore-flex', sec: 25, cue: '手臂前伸掌心朝外，轻拉手背' },
        { ref: 'rl-leg-quad', sec: 30, cue: '单脚站立握脚背拉向臀部，双膝并拢' },
        { ref: 'rl-leg-ham', sec: 30, cue: '前脚跟着地勾起，从髋折叠上身前倾' }
      ]
    }
  ];

  /* ============================================================
     3) 拉伸按摩馆：7 个部位 × 拉伸 / 按摩
     ============================================================ */

  /* ============================================================
     3.5) 拉伸讲堂：把「怎么拉、什么时候拉、拉多久、哪些情况别拉」讲清楚
     ============================================================ */
  const TEACH = [
    { id: 'why', icon: 'heart', tone: 'lime', title: '拉伸到底有什么用', sub: '不是越痛越有效，而是让肌肉「松开」',
      points: ['放松紧张僵硬的肌肉，缓解久坐、久站带来的酸胀；', '改善关节活动度，下蹲、抬手、转身更顺；', '训练后做静态拉伸，帮助身体从兴奋慢慢平静下来；', '拉伸感以 5–6 分（满分 10）的「拉长、微酸」为准，刺痛就是过头了。'] },
    { id: 'types', icon: 'motion', tone: 'teal', title: '两种拉伸：动态与静态', sub: '练前动态激活，练后静态放松',
      points: ['动态拉伸：摆腿、绕肩、弓步转体这类「边动边拉」，放在训练前热身，每个方向 8–10 次；', '静态拉伸：保持一个姿势 20–30 秒不动，放在训练后或单独放松时做；', '弹震式（一上一下猛压）容易拉伤，普通人不要用；', '进阶可用「收缩—放松」：先轻轻绷紧被拉的肌肉 5 秒，再呼气放松加深一点。'] },
    { id: 'when', icon: 'timer', tone: 'amber', title: '什么时候拉、拉多久', sub: '20–30 秒 × 2–3 轮，总时长 5–10 分钟就够',
      points: ['每个部位静态保持 20–30 秒，重复 2–3 轮，两侧时间对称；', '久坐族每 1–2 小时起来做 2–3 分钟「颈—胸—髋—小腿」小循环；', '训练后重点拉刚练过的肌群，5–10 分钟即可，不必全身拉遍；', '睡前拉伸放慢呼吸、力度更轻，帮助入睡。'] },
    { id: 'force', icon: 'bolt', tone: 'coral', title: '力度与呼吸：别憋气、别硬压', sub: '呼气时加深一点点，吸气时稳住',
      points: ['缓慢深呼吸，呼气时让拉伸感再深一点，吸气时保持不动；', '不屏气、不咬牙、不追求「疼才有效」；', '用手引导的部位（颈、头）只做轻微辅助，绝不猛压；', '出现麻木、放射到手脚的刺痛、关节内部的痛，立刻停止。'] },
    { id: 'order', icon: 'body', tone: 'blue', title: '拉伸的顺序怎么排', sub: '从上到下、先大肌群后小肌群、先拉伸再按摩',
      points: ['推荐顺序：颈肩 → 胸背 → 腰髋 → 大腿前后 → 小腿；', '先拉大肌群（臀、腿、背），再处理小肌群（前臂、颈部）；', '同一部位先拉伸把肌肉拉长，再按摩放松，效果更好；', '左右交替做，别忘了不痛的那一侧也要拉。'] },
    { id: 'myth', icon: 'check', tone: 'violet', title: '最常见的 5 个误区', sub: '避开这些，拉伸才不白做',
      points: ['误区 1：拉得越疼越有效 —— 疼说明可能拉伤；', '误区 2：只拉 5 秒就换边 —— 时间太短，肌肉还没放松；', '误区 3：冷身直接硬拉 —— 先活动一下让身体热起来；', '误区 4：憋气硬压 —— 肌肉越紧越拉不开；', '误区 5：只拉酸痛的一侧 —— 两侧都要拉，保持平衡。'] },
    { id: 'avoid', icon: 'shield', tone: 'amber', title: '这些情况先别拉', sub: '安全第一，不确定就问医生',
      points: ['急性扭伤、拉伤 48 小时内红肿发热：先冷敷休息，不要拉伸和重按；', '关节活动时出现卡住、明显疼痛或肿胀：先就医；', '骨折未愈、皮肤破损、发热或酒后：暂停拉伸；', '孕期、骨质疏松、静脉曲张、正在服抗凝药：先咨询医生再练。'] },
    { id: 'office', icon: 'sparkle', tone: 'lime', title: '久坐族 3 分钟急救序列', sub: '照着顺序做，肩颈腰腿一次松开',
      points: ['① 颈部侧屈拉伸 左右各 20 秒（颈部标签）；', '② 门框扩胸拉伸 左右各 20 秒（胸标签）；', '③ 猫牛式 8–10 次（背标签）；', '④ 弓步髋前侧拉伸 左右各 20 秒（腰标签）；', '⑤ 小腿靠墙拉伸 左右各 20 秒（腿部标签）。'] }
  ];

  const RELAX = [
    {
      key: 'neck', name: '颈部', en: 'NECK', tone: 'lime', icon: 'heart',
      intro: '低头看手机、久坐盯屏幕，脖子最先僵。先轻柔拉伸颈侧，再拿捏颈后和风池穴，让后颈发热、头脑变清亮。',
      tips: ['动作放慢，出现手麻、头晕、放射痛立刻停止', '按摩力度以「酸胀但不痛」为准，不压颈椎骨头'],
      items: [
        { id: 'rl-neck-side', kind: 'stretch', name: '颈部侧屈拉伸', sec: 30, ex: 'neck-stretch', sub: '颈侧 · 斜角肌（左右各 20 秒）',
          steps: ['坐直或站直，肩膀下沉远离耳朵，一手轻搭在头顶另一侧。', '头向同侧慢慢倒，另一只手向下伸远，感受对侧颈肩被拉长。', '保持 20–30 秒，慢慢回正换边。'],
          cues: ['手只做轻微引导，绝不硬压或弹震', '若出现放射到手臂的麻痛，立即停止'], feel: '颈侧到肩上有温热拉伸感' },
        { id: 'rl-neck-massage', kind: 'massage', name: '颈后拿捏 + 风池按压', sec: 45, sub: '后颈斜方肌 · 风池穴（自我按摩）',
          steps: ['双手四指并拢放在后颈两侧，由上往下轻轻拿捏颈后肌肉约 10 次。', '双手拇指按在风池穴（后脑勺下方、两条大筋外侧凹陷处），按揉 20 秒。', '最后用掌心搓热后颈 10 下收尾。'],
          cues: ['力度以酸胀不痛为准，不要直接按压颈椎骨头', '按的时候保持自然呼吸，不要屏气'], feel: '后颈发热、眼睛变清亮、头变轻' }
      ]
    },
    {
      key: 'chest', name: '胸', en: 'CHEST', tone: 'coral', icon: 'target',
      intro: '圆肩、含胸会让胸肌越缩越紧。门框拉伸把胸口打开，再顺着胸肌推揉，呼吸都会变深。',
      tips: ['拉伸时沉肩挺胸，不要含胸躲开拉伸感', '推揉避开乳头与锁骨，力度轻缓'],
      items: [
        { id: 'rl-chest-door', kind: 'stretch', name: '门框扩胸拉伸', sec: 30, ex: 'doorway-chest-stretch', sub: '胸大肌 · 胸小肌（左右各 20 秒）',
          steps: ['站在门框中间，一侧前臂贴住门框，肘与肩同高。', '同侧脚向前一步，身体慢慢前倾，直到胸口与肩前侧有拉伸感。', '保持 20–30 秒，换另一侧。'],
          cues: ['沉肩、挺胸，别耸肩含胸', '感受应在胸口和肩前，不应是肩膀刺痛'], feel: '胸口被打开、吸气更顺畅' },
        { id: 'rl-chest-massage', kind: 'massage', name: '胸肌推揉放松', sec: 40, sub: '胸大肌（自我按摩）',
          steps: ['四指并拢，从胸口正中（胸骨旁）向外上方推揉胸大肌，一直推到肩前，约 10 次。', '遇到酸胀点停住，用指腹画圈轻揉 10 秒。', '每侧做 3 遍，力度以轻微酸胀为宜。'],
          cues: ['力度轻缓，避开乳头与锁骨', '保持呼吸放松，不要憋气'], feel: '胸口柔软打开、呼吸变深' },
        { id: 'rl-shoulder-cross', kind: 'stretch', name: '肩后侧跨胸拉伸', sec: 25, sub: '三角肌后束 · 冈下肌（左右各 20 秒）',
          steps: ['站直或坐直，右臂伸直横过胸前，掌心朝下。', '左手托住右肘上方，轻轻把手臂带向身体，肩膀保持下沉。', '保持 20 秒，换另一侧，感受在肩后侧与肩胛骨外侧。'],
          cues: ['别耸肩、别转腰代偿，手臂与地面保持平行', '肩前有夹痛或手指发麻时减小力度或停止'], feel: '肩后侧到肩胛骨外侧被拉长' }
      ]
    },
    {
      key: 'waist', name: '腰', en: 'WAIST', tone: 'amber', icon: 'bolt',
      intro: '久坐腰两侧像绑了绳子。侧腰拉伸把腰方肌拉长，再搓热腰眼按揉，腰会松很多。',
      tips: ['侧屈时身体在同一平面内，不前后晃', '急性扭伤红肿期先冷敷，不要重按'],
      items: [
        { id: 'rl-waist-side', kind: 'stretch', name: '侧腰拉伸', sec: 30, sub: '腰方肌 · 腹斜肌（左右各 20 秒）',
          steps: ['双脚与肩同宽，一手举过头顶，另一手自然下垂。', '身体向悬挂手一侧缓慢侧屈，手下沿大腿下滑，感受对侧腰被拉长。', '保持 20 秒，慢慢回正换边。'],
          cues: ['骨盆不前后晃，身体在一个平面内', '不要憋气，侧屈到有拉伸感就停'], feel: '腰侧到肋骨下方被拉长' },
        { id: 'rl-waist-massage', kind: 'massage', name: '腰部搓热揉按', sec: 40, sub: '腰眼 · 竖脊肌下段（自我按摩）',
          steps: ['双手掌心对搓至发热，掌根贴在腰部两侧。', '上下搓擦腰眼（脊柱两旁约两指宽）20 次，直到腰部发热。', '拇指按揉两侧腰眼各 15 秒，力度由轻到重。'],
          cues: ['以温热舒适为度，不猛压脊柱骨头', '急性扭伤、红肿发热时先冷敷不按'], feel: '腰部发热、变松、弯腰更顺' },
        { id: 'rl-hip-flexor', kind: 'stretch', name: '弓步髋前侧拉伸', sec: 30, ex: 'hip-flexor-stretch', sub: '髂腰肌 · 股直肌（左右各 20–30 秒）',
          steps: ['前后弓步跪姿，后膝下垫软垫，前腿屈膝约 90 度。', '先收紧臀部、骨盆微微后倾，再把重心慢慢前移，感受后腿髋前侧被拉长。', '保持 20–30 秒，换边。'],
          cues: ['先收臀再前移，避免塌腰把力压到腰椎', '后膝不适可垫毛巾，前膝不要超过脚尖太多'], feel: '后腿髋前侧（大腿根）被拉开' }
      ]
    },
    {
      key: 'back', name: '背', en: 'BACK', tone: 'blue', icon: 'body',
      intro: '背上肌肉厚、自己够不着，靠猫牛式和婴儿式活动脊柱，再用掌根或筋膜球沿脊柱两侧推按，把僵硬的背「滚动」开。',
      tips: ['只按脊柱两侧的肌肉，不压脊柱骨头', '可以把网球 / 筋膜球夹在背与墙之间滚动'],
      items: [
        { id: 'rl-back-cat', kind: 'stretch', name: '猫牛式伸展', sec: 40, ex: 'cat-cow', sub: '整条脊柱 · 竖脊肌',
          steps: ['四点跪姿，手在肩正下方、膝在髋正下方。', '吸气，塌腰抬头、尾骨上翘；呼气，拱背低头、肚脐向内收。', '跟着呼吸来回 8–10 次，一节一节活动脊柱。'],
          cues: ['动作跟着呼吸走，别图快', '手腕不舒服可垫毛巾，或改坐姿抱胸拱背'], feel: '脊柱一节节松开、背部发热' },
        { id: 'rl-back-child', kind: 'stretch', name: '婴儿式放松', sec: 30, ex: 'child-pose', sub: '下背 · 背阔肌 · 肩',
          steps: ['跪坐，双膝略分开，臀部坐到脚跟上，双手向前伸远。', '额头轻贴地面，感受背部与肩被拉长，保持 30 秒以上。', '配合缓慢深呼吸，慢慢起身。'],
          cues: ['臀部尽量坐到脚跟，做不到可在臀下垫枕头', '呼吸沉到后背，感受每一次吸气背在扩张'], feel: '下背和肩背一整片放松下来' },
        { id: 'rl-back-massage', kind: 'massage', name: '背部掌根推按', sec: 45, sub: '上背 · 腰背两侧（自我按摩 / 靠墙滚动）',
          steps: ['双手握空拳或掌根放在上背两侧，从上往下沿脊柱两旁推按到腰部，约 10 次。', '遇到酸点用指腹画圈轻揉 10 秒。', '够不到的位置：把网球或筋膜球夹在背与墙之间，上下滚动 30 秒。'],
          cues: ['只按脊柱两侧的肌肉，不压脊柱骨头', '滚动时膝盖微屈，避开骨头和腰部正中'], feel: '上背发热、酸点松开、转身更轻' },
        { id: 'rl-back-dog', kind: 'stretch', name: '下犬式伸展', sec: 35, ex: 'downdog', sub: '背阔肌 · 大腿后侧 · 小腿',
          steps: ['四点跪姿，双手撑地、脚趾踩地，呼气把臀部推向天花板，身体成倒 V 字。', '脚跟慢慢向下找地面，手臂伸直、肩膀远离耳朵，背部拉长。', '保持 30 秒并配合深呼吸；腿后侧紧可以微微屈膝。'],
          cues: ['背部保持长，不弓背不耸肩', '生理期、血压偏高或容易头晕时改做婴儿式'], feel: '背阔肌、大腿后侧到小腿一整条被拉长' },
        { id: 'rl-back-twist', kind: 'stretch', name: '仰卧脊柱扭转', sec: 35, sub: '腰背 · 臀外侧 · 腹斜肌（左右各 20 秒）',
          steps: ['仰卧屈膝，双手放在身体两侧，深吸一口气。', '双膝并拢慢慢倒向右侧，头转向左侧，右肩尽量贴地。', '保持 20 秒、随呼吸放松，慢慢回正换另一侧。'],
          cues: ['肩膀尽量不离地，膝盖悬空也没关系', '腰部有尖锐痛或刚做完腰椎手术不要做'], feel: '腰背与臀外侧像拧毛巾一样松开' }
      ]
    },
    {
      key: 'arm-upper', name: '大臂', en: 'UPPER ARM', tone: 'violet', icon: 'dumbbell',
      intro: '推、拉、抱孩子、打字都在用大臂。先拉伸肱三头肌和肱二头肌，再拿捏上臂，松开的不仅是肌肉还有肩。',
      tips: ['拉伸时沉肩，别用头去顶手臂', '拿捏力度由轻到重，避开腋窝'],
      items: [
        { id: 'rl-arm-tri', kind: 'stretch', name: '肱三头肌拉伸', sec: 30, sub: '大臂后侧（左右各 20 秒）',
          steps: ['一手高举过头，屈肘让手掌搭到后颈或肩胛骨上方。', '另一只手轻扶肘部，向头后方轻轻拉动。', '保持 20 秒，换边。'],
          cues: ['沉肩、头不往前顶，肘朝天花板', '感受在大臂后侧，不应是肩或脖子疼'], feel: '大臂后侧被拉长、酸酸的开' },
        { id: 'rl-arm-biceps', kind: 'stretch', name: '肱二头肌拉伸', sec: 25, sub: '大臂前侧（左右各 20 秒）',
          steps: ['侧对墙站立，手臂向后伸直、掌心贴墙，与肩同高。', '身体慢慢向对侧转动，直到大臂前侧有拉伸感。', '保持 20 秒，换边。'],
          cues: ['手臂与肩同高，肩膀下沉不耸', '转体要慢，有拉伸感就停住'], feel: '大臂前侧到肩前被拉开' },
        { id: 'rl-arm-massage', kind: 'massage', name: '上臂拿捏放松', sec: 40, sub: '肱三头肌 · 肱二头肌（自我按摩）',
          steps: ['对侧手四指与拇指相对，从肘上方沿上臂外侧一路拿捏到腋下，约 10 次。', '再用掌根揉按上臂后侧 10 次。', '换边，全程保持肩膀放松。'],
          cues: ['力度由轻到重，每个酸点按住 3–5 秒再松开', '避开腋窝，手臂自然下垂不要用力'], feel: '上臂变软、发热、抬手臂更轻松' },
        { id: 'rl-arm-trap', kind: 'stretch', name: '上斜方肌拉伸', sec: 25, sub: '颈肩 · 上斜方肌（左右各 20 秒）',
          steps: ['坐直，右手背在身后或抓住椅子边缘，固定右肩向下。', '头慢慢向左侧屈，左手轻搭头侧，感受右侧颈肩被拉长。', '保持 20 秒，换边。'],
          cues: ['手只做轻微引导，不要用力扳头', '出现手臂麻木、头晕立即停止'], feel: '颈侧到肩膀上方一条线被拉长' }
      ]
    },
    {
      key: 'arm-fore', name: '小臂', en: 'FOREARM', tone: 'pink', icon: 'check',
      intro: '刷手机、用鼠标、抱娃，小臂和手腕最容易劳损。两个方向的拉伸 + 推按，能明显缓解手腕酸胀。',
      tips: ['拉伸时肘不弯、肩膀下沉', '力度轻柔，有拉伸感不追求疼'],
      items: [
        { id: 'rl-fore-flex', kind: 'stretch', name: '前臂屈肌拉伸', sec: 25, sub: '小臂内侧 · 手腕屈肌（左右各 20 秒）',
          steps: ['手臂向前伸直、掌心朝外，指尖朝下。', '另一只手轻拉手背，向身体方向带，感受小臂内侧被拉长。', '保持 20 秒，换边。'],
          cues: ['肘关节保持伸直，肩膀下沉', '只拉到手背与小臂内侧有拉伸感就够'], feel: '小臂内侧到手腕被拉长' },
        { id: 'rl-fore-ext', kind: 'stretch', name: '前臂伸肌拉伸', sec: 25, sub: '小臂外侧 · 手腕伸肌（左右各 20 秒）',
          steps: ['手臂向前伸直、掌心朝上，指尖朝下。', '另一只手轻拉手指向身体方向，感受小臂外侧被拉长。', '保持 20 秒，换边。'],
          cues: ['不要耸肩，手腕只是被轻轻带住', '常打字的「鼠标手」这一侧要多拉'], feel: '小臂外侧（靠近手背一侧）有拉伸感' },
        { id: 'rl-fore-massage', kind: 'massage', name: '小臂推按放松', sec: 40, sub: '小臂屈肌 · 伸肌群（自我按摩）',
          steps: ['对侧拇指从小臂内侧腕横纹处向上推按到肘窝，约 10 次。', '小臂外侧同样由腕向肘推按 10 次。', '最后握住手腕轻轻抖动放松 10 秒，换边。'],
          cues: ['常刷手机的人外侧会很酸，力度轻柔即可', '不要直接用力按压手腕骨突处'], feel: '小臂发热、手腕变松、手指更灵活' }
      ]
    },
    {
      key: 'legs', name: '腿部', en: 'LEGS', tone: 'teal', icon: 'motion',
      intro: '久坐、久站、走路多，大腿前后侧和小腿都会紧。前侧、后侧、小腿三段拉伸，再揉捏小腿帮助回流，腿会轻松很多。',
      tips: ['拉伸不要弹震，保持 20–30 秒配合呼吸', '小腿有静脉曲张或肿胀时只轻抚不重按'],
      items: [
        { id: 'rl-leg-quad', kind: 'stretch', name: '大腿前侧拉伸', sec: 30, sub: '股四头肌（左右各 20–30 秒）',
          steps: ['单脚站立一手扶墙，另一手握住同侧脚背拉向臀部。', '双膝并拢、髋部微微前送，感受大腿前侧被拉长。', '保持 20–30 秒，换边。'],
          cues: ['双膝并拢、不塌腰，站不稳扶稳椅子', '膝盖朝下，不要向外翻开'], feel: '大腿前侧到髋前被拉开' },
        { id: 'rl-leg-ham', kind: 'stretch', name: '大腿后侧拉伸', sec: 30, sub: '腘绳肌（左右各 20–30 秒）',
          steps: ['一脚向前伸直、脚跟点地、脚尖勾起，后腿膝盖微屈。', '背部挺直，从髋部折叠上身前倾，双手沿前腿下滑。', '保持 20–30 秒，换边。'],
          cues: ['从髋部折叠，不要弓背去够脚尖', '感受在大腿后侧，不是膝盖后面疼'], feel: '大腿后侧被拉长' },
        { id: 'rl-leg-calf', kind: 'stretch', name: '小腿靠墙拉伸', sec: 30, sub: '小腿三头肌 · 跟腱（左右各 20–30 秒）',
          steps: ['面对墙前后脚站立，双手扶墙。', '后腿伸直、脚跟踩实、脚尖朝前，身体慢慢向前倾。', '保持 20–30 秒，换边。'],
          cues: ['后脚脚尖不内八，脚跟始终不离开地面', '后腿膝盖伸直才能拉到小腿肚'], feel: '小腿肚到跟腱被拉长' },
        { id: 'rl-leg-massage', kind: 'massage', name: '小腿揉捏放松', sec: 40, sub: '小腿肚 · 腓肠肌（自我按摩）',
          steps: ['坐姿屈膝，双手环抱小腿肚。', '从脚踝向膝盖方向揉捏、提拉，约 10 次。', '再用拳面轻轻叩击小腿后侧 10 下，换边。'],
          cues: ['方向由下往上，帮助血液回流', '有静脉曲张或明显肿胀时只轻抚不重按'], feel: '小腿变软、发热、脚步变轻' },
        { id: 'rl-leg-glute', kind: 'stretch', name: '仰卧「4 字」臀部拉伸', sec: 30, sub: '臀大肌 · 梨状肌（左右各 20–30 秒）',
          steps: ['仰卧屈膝，右脚踝搭在左膝上方，双腿呈「4」字。', '双手抱住左大腿后侧，轻轻把左腿拉向胸口。', '保持 20–30 秒，换边，感受臀部外侧被拉开。'],
          cues: ['头、肩、腰放松贴地，不要抬头用力', '膝盖有不适就减小幅度，或改做坐姿 4 字拉伸'], feel: '臀部外侧到髋后侧被拉开' },
        { id: 'rl-leg-adductor', kind: 'stretch', name: '蝴蝶式内收肌拉伸', sec: 30, sub: '大腿内侧 · 内收肌群',
          steps: ['坐姿屈膝，双脚脚掌相对，双手握住脚背。', '背部挺直，双膝慢慢向地面方向放松下沉。', '保持 30 秒，配合深呼吸，膝盖不要上下弹震。'],
          cues: ['从髋部折叠、背挺直不弓背', '膝盖下可垫瑜伽砖或枕头，不要用手硬压膝盖'], feel: '大腿内侧被拉长' },
        { id: 'rl-leg-seat-ham', kind: 'stretch', name: '坐姿腿后侧拉伸', sec: 30, ex: 'seated-hamstring-stretch', sub: '腘绳肌 · 小腿后侧（左右各 20–30 秒）',
          steps: ['坐姿一腿伸直、脚尖勾起，另一腿屈膝、脚掌贴在大腿内侧。', '背部挺直，从髋部折叠上身前倾，双手沿伸直腿慢慢下滑。', '保持 20–30 秒，换边。'],
          cues: ['从髋部折叠，不弓背去够脚尖', '坐不直可在臀部垫一条毛巾'], feel: '大腿后侧到膝后整条被拉长' }
      ]
    }
  ];

  /* ============================================================
     4) AI 教练（6 位，每位 3 套跟练课）
     课程 items = [[ref, 秒], ...]；ref 可指向动作库 ex / 拓展拉力绳 / 拉伸按摩馆条目
     ============================================================ */
  const COACHES = [
    {
      id: 'lan', name: '林岚', title: '体态修复教练', tag: '温柔细致', tone: 'lime', icon: 'heart',
      persona: 'warm', theme: 'lime', rate: 3.2,
      hello: '我是林岚。今天不赶时间，先陪你把肩颈和腰背一点点松开，跟着呼吸做就好。',
      motto: '慢下来，身体才愿意松开。',
      intro: '擅长用温和的节奏处理肩颈僵硬、圆肩驼背和久坐不适。每个动作都会告诉你在什么位置应该有感觉、出现什么信号要停下来。',
      good: '肩颈僵硬 · 圆肩驼背 · 久坐族 · 办公室人群',
      courses: [
        { id: 'c-lan-neck', name: '肩颈解放', mins: 12, level: '入门', desc: '从颈部拉伸、风池按揉到肩胛激活，再打开胸口、放松下背——低头族一轮做完，脖子和肩膀明显变轻。',
          items: [['neck-stretch', 30], ['rl-neck-massage', 45], ['rl-neck-side', 30], ['doorway-chest-stretch', 30], ['wall-angel', 30], ['ytw-lift', 35], ['seated-scap-squeeze', 30], ['cat-cow', 35], ['rl-back-child', 30]] },
        { id: 'c-lan-desk', name: '久坐急救', mins: 15, level: '入门', desc: '坐了一整天腰背发紧？这套不用垫子、起身就能做：打开胸口、活动髋部、唤醒臀部和脊柱。',
          items: [['chair-squat', 35], ['seated-scap-squeeze', 30], ['rl-chest-door', 30], ['rl-waist-side', 30], ['bird-dog', 35], ['glute-bridge', 35], ['rl-back-cat', 40], ['rl-neck-side', 30]] },
        { id: 'c-lan-sleep', name: '睡前舒缓', mins: 12, level: '入门', desc: '睡前把一天的紧绷卸掉：颈部按摩开头，打开胸、侧腰、髋和大腿后侧，最后用婴儿式收尾。',
          items: [['rl-neck-massage', 45], ['doorway-chest-stretch', 30], ['rl-waist-side', 30], ['child-pose', 40], ['hip-flexor-stretch', 30], ['rl-leg-ham', 30], ['rl-leg-calf', 30], ['cat-cow', 35]] }
      ]
    },
    {
      id: 'zhou', name: '周野', title: '力量增肌教练', tag: '沉稳硬核', tone: 'coral', icon: 'dumbbell',
      persona: 'calm', theme: 'flame', rate: 5.2,
      hello: '我是周野。力量训练先把动作做标准，重量是后面的事。今天每一组都盯住姿势和发力点。',
      motto: '动作标准了，重量才有意义。',
      intro: '专注哑铃与徒手基础力量：从标准动作校准开始，告诉你每个动作的检查点、呼吸节奏和该停的信号，适合想稳步加重量的人。',
      good: '增肌塑形 · 哑铃训练 · 动作校准 · 想变强壮',
      courses: [
        { id: 'c-zhou-db', name: '哑铃标准动作校准', mins: 10, level: '入门', desc: '7 个经典哑铃动作逐个校准：用平时一半的重量，把深蹲、硬拉、划船、卧推、推举、弯举、摆荡的轨迹做对。',
          items: [['dumbbell-goblet-squat', 40], ['dumbbell-rdl', 40], ['dumbbell-row', 40], ['dumbbell-floor-press', 40], ['dumbbell-shoulder-press', 35], ['dumbbell-curl', 35], ['dumbbell-swing', 30]] },
        { id: 'c-zhou-full', name: '哑铃全身力量', mins: 18, level: '进阶', desc: '腿、推、拉、肩、臀、手臂全覆盖的全身力量课，一节课把大肌群都练到，最后用农夫行走练核心与握力。',
          items: [['dumbbell-goblet-squat', 45], ['dumbbell-floor-press', 45], ['dumbbell-row', 45], ['dumbbell-rdl', 45], ['dumbbell-shoulder-press', 40], ['dumbbell-lunge', 40], ['dumbbell-curl', 35], ['dumbbell-hip-thrust', 40], ['dumbbell-farmers-carry', 40], ['child-pose', 30]] },
        { id: 'c-zhou-bw', name: '徒手基础力量', mins: 15, level: '入门', desc: '没有器械也能练力量：推、蹲、臀桥、核心稳定一条龙，最后用门框扩胸和大腿前侧拉伸收尾。',
          items: [['pushup-knee', 40], ['squat-bw', 45], ['glute-bridge', 40], ['bird-dog', 35], ['plank', 35], ['reverse-lunge', 40], ['superman', 35], ['rl-chest-door', 30], ['rl-leg-quad', 30]] }
      ]
    },
    {
      id: 'man', name: '苏小满', title: '燃脂活力教练', tag: '元气带练', tone: 'pink', icon: 'flame',
      persona: 'lively', theme: 'pink', rate: 7.0,
      hello: '嗨，我是小满！跟上节奏，别想太多，先动起来——爆汗之后你会感谢现在的自己！',
      motto: '先动起来，状态自然来。',
      intro: '节奏快、口令干脆的燃脂带练：HIIT 心肺、拉力绳全身燃脂、晨间唤醒，适合想出汗、想提精神、时间紧的人。',
      good: '燃脂减重 · 心肺提升 · 晨间唤醒 · 喜欢热闹节奏',
      courses: [
        { id: 'c-man-hiit', name: '心肺燃脂', mins: 15, level: '进阶', desc: '开合跳、高抬膝、登山跑、波比轮番上阵，把心率拉起来，最后用腿后侧拉伸缓缓收尾。',
          items: [['jumping-jack', 35], ['high-knees', 30], ['mountain-climber', 30], ['squat-bw', 35], ['burpee', 25], ['reverse-lunge', 30], ['plank', 30], ['rl-leg-ham', 30]] },
        { id: 'c-man-band', name: '拉力绳全身燃脂', mins: 18, level: '进阶', desc: '一条拉力绳从头练到脚：拉开、深蹲、划船、深蹲推举、横向行走、砍伐、硬拉、推举，燃烧感十足。',
          items: [['band-pull-apart', 35], ['band-squat', 40], ['band-row', 40], ['band-thruster', 40], ['band-lateral-walk', 35], ['band-woodchop', 40], ['band-deadlift', 40], ['band-overhead-press', 35], ['rl-leg-quad', 30], ['rl-back-child', 30]] },
        { id: 'c-man-morning', name: '晨间唤醒', mins: 10, level: '入门', desc: '起床后 10 分钟，从颈部和猫牛式开始，把心肺和全身关节一点点叫醒，带着好状态开始一天。',
          items: [['neck-stretch', 25], ['cat-cow', 30], ['jumping-jack', 35], ['squat-bw', 35], ['wall-angel', 30], ['high-knees', 30], ['downdog', 30], ['rl-waist-side', 30]] }
      ]
    },
    {
      id: 'yu', name: '陈屿', title: '康复拉伸教练', tag: '安静舒缓', tone: 'teal', icon: 'body',
      persona: 'calm', theme: 'teal', rate: 2.8,
      hello: '我是陈屿。跟着我把呼吸放慢，拉伸到有感觉就停住，不要和身体较劲。',
      motto: '拉伸不是较劲，是和解。',
      intro: '专注拉伸与放松：全身拉伸、腰背放松、腿部拉伸，每个部位都给足时间，适合训练后放松或久坐后的修复。',
      good: '训练后放松 · 腰背酸痛 · 腿部紧绷 · 睡眠不好',
      courses: [
        { id: 'c-yu-full', name: '全身拉伸放松', mins: 15, level: '入门', desc: '从颈到腿把全身主要肌群过一遍：颈侧、胸、大臂、小臂、侧腰、脊柱、大腿前后侧和小腿，一套做完浑身松。',
          items: [['rl-neck-side', 30], ['rl-chest-door', 30], ['rl-arm-tri', 30], ['rl-fore-flex', 25], ['rl-waist-side', 30], ['rl-back-cat', 40], ['rl-leg-quad', 30], ['rl-leg-ham', 30], ['rl-leg-calf', 30], ['child-pose', 35]] },
        { id: 'c-yu-back', name: '腰背放松', mins: 12, level: '入门', desc: '久坐腰背僵硬的修复课：猫牛式、婴儿式、鸟狗式活动脊柱，再配合腰部搓热和背部推按。',
          items: [['cat-cow', 40], ['child-pose', 40], ['bird-dog', 35], ['superman', 30], ['rl-back-massage', 45], ['rl-waist-massage', 40], ['rl-waist-side', 30], ['hip-flexor-stretch', 30]] },
        { id: 'c-yu-leg', name: '腿部拉伸', mins: 12, level: '入门', desc: '走路多、久站、运动后腿沉？大腿前侧、后侧、小腿三段拉伸，再揉捏小腿、活动髋部。',
          items: [['rl-leg-quad', 30], ['rl-leg-ham', 30], ['rl-leg-calf', 30], ['rl-leg-massage', 40], ['hip-flexor-stretch', 30], ['glute-bridge', 35], ['squat-bw', 35], ['calf-raise', 30]] }
      ]
    },
    {
      id: 'che', name: '阿澈', title: '拉力绳塑形教练', tag: '干脆利落', tone: 'blue', icon: 'band',
      persona: 'lively', theme: 'blue', rate: 5.6,
      hello: '我是阿澈。一条带子就够了——从最轻的阻力开始，我带你一级一级往上加。',
      motto: '一条带子，也能把全身练一遍。',
      intro: '专注拉力绳：从入门 12 分钟到高阶挑战 20 分钟，动作按难度由低到高排好，阻力标注清清楚楚，跟着加档就行。',
      good: '拉力绳训练 · 居家塑形 · 想从入门练到高阶',
      courses: [
        { id: 'c-che-intro', name: '拉力绳入门', mins: 12, level: '入门', desc: '先学最容易上手的 7 个拉力绳动作：水平拉开、夹胸、划船、深蹲、后踢腿、推举、弯举，全是轻阻力。',
          items: [['band-pull-apart', 35], ['band-chest-fly', 35], ['band-row', 40], ['band-squat', 40], ['band-glute-kickback', 35], ['band-overhead-press', 35], ['band-biceps-curl', 35], ['rl-chest-door', 30]] },
        { id: 'c-che-tone', name: '拉力绳全身塑形', mins: 18, level: '进阶', desc: '覆盖胸、背、肩、臀腿、手臂的全身塑形课：深蹲、推胸、划船、硬拉、推举、直立划船、臂屈伸、后踢腿、砍伐。',
          items: [['band-squat', 40], ['band-chest-press', 40], ['band-row', 40], ['band-deadlift', 40], ['band-overhead-press', 40], ['band-upright-row', 35], ['band-triceps-kickback', 35], ['band-glute-kickback', 35], ['band-woodchop', 35], ['rl-back-child', 30]] },
        { id: 'c-che-hard', name: '拉力绳高阶挑战', mins: 20, level: '高阶', desc: '4 个高阶拓展动作全上场：深蹲推举、过顶深蹲、单腿硬拉、保加利亚分腿蹲、弓步推举、早安式、借力推举 + 砍伐。',
          items: [['band-thruster', 40], ['band-overhead-squat', 40], ['band-single-leg-rdl', 40], ['band-split-squat', 40], ['band-lunge-press', 40], ['band-good-morning', 40], ['band-push-press', 40], ['band-woodchop', 40], ['rl-leg-quad', 30], ['rl-leg-ham', 30]] }
      ]
    },
    {
      id: 'jing', name: '沈静', title: '睡前冥想教练', tag: '轻声安神', tone: 'violet', icon: 'wind',
      persona: 'warm', theme: 'violet', rate: 2.4,
      hello: '我是沈静。把灯调暗一点，声音放轻，跟着呼吸，把今天慢慢放下。',
      motto: '把呼吸放慢，一天就结束了。',
      intro: '专为睡前设计：安神拉伸、呼吸放松、颈部按摩放松，节奏很慢、时长更短，帮你从「停不下来」过渡到想睡。',
      good: '睡前放松 · 入睡困难 · 焦虑紧绷 · 想要慢节奏',
      courses: [
        { id: 'c-jing-sleep', name: '睡前安神拉伸', mins: 12, level: '入门', desc: '先用颈后拿捏和颈部拉伸卸下紧绷，再打开胸口、髋和大腿后侧，最后婴儿式配合深呼吸进入放松状态。',
          items: [['rl-neck-massage', 45], ['rl-neck-side', 30], ['rl-chest-door', 30], ['rl-back-child', 40], ['hip-flexor-stretch', 30], ['rl-leg-ham', 30], ['rl-leg-massage', 40], ['child-pose', 40]] },
        { id: 'c-jing-breath', name: '呼吸放松', mins: 8, level: '入门', desc: '8 分钟慢节奏：颈部、猫牛式、婴儿式、侧腰、大臂和小臂，每个动作都提醒你把呼吸放慢。',
          items: [['neck-stretch', 25], ['cat-cow', 40], ['child-pose', 45], ['rl-waist-side', 30], ['rl-back-cat', 40], ['rl-arm-tri', 30], ['rl-fore-flex', 25]] },
        { id: 'c-jing-neck', name: '颈部按摩放松', mins: 10, level: '入门', desc: '从颈后拿捏和风池按压开始，配合颈侧拉伸、上臂拿捏、肩胛激活和扩胸，最后用婴儿式收尾，适合睡前或午休。',
          items: [['rl-neck-massage', 45], ['rl-neck-side', 30], ['rl-arm-massage', 40], ['seated-scap-squeeze', 30], ['wall-angel', 30], ['doorway-chest-stretch', 30], ['rl-back-child', 35]] }
      ]
    }
  ];

  /* ---------- 查询与解析 ---------- */
  function bandById(id) { for (let i = 0; i < BAND.length; i++) if (BAND[i].id === id) return BAND[i]; return null; }
  function warmById(id) { for (let i = 0; i < WARM.length; i++) if (WARM[i].id === id) return WARM[i]; return null; }
  function relaxArea(key) { for (let i = 0; i < RELAX.length; i++) if (RELAX[i].key === key) return RELAX[i]; return null; }
  function relaxItem(id) {
    for (let i = 0; i < RELAX.length; i++) {
      const a = RELAX[i];
      for (let j = 0; j < a.items.length; j++) if (a.items[j].id === id) return Object.assign({ area: a.key, areaName: a.name }, a.items[j]);
    }
    return null;
  }
  /** 全部动作（带所属部位信息）；kind 传 'stretch' 得到 20 个拉伸，'massage' 得到 7 个按摩，省略为全部 27 项 */
  function relaxAll(kind) {
    const out = [];
    RELAX.forEach(function (a) {
      a.items.forEach(function (it) {
        if (kind && it.kind !== kind) return;
        out.push(Object.assign({ area: a.key, areaName: a.name, areaEn: a.en, areaTone: a.tone, areaIcon: a.icon }, it));
      });
    });
    return out;
  }
  function coachById(id) { for (let i = 0; i < COACHES.length; i++) if (COACHES[i].id === id) return COACHES[i]; return null; }
  function courseById(id) {
    for (let i = 0; i < COACHES.length; i++) {
      const c = COACHES[i];
      for (let j = 0; j < c.courses.length; j++) if (c.courses[j].id === id) return { coach: c, course: c.courses[j] };
    }
    return null;
  }
  /** 把任意引用解析成「可跟练步骤」：{ name, sub, cues[], exId? } */
  function itemInfo(ref) {
    const b = bandById(ref);
    if (b) return { name: b.name, sub: PART_NAME[b.part] + ' · ' + b.targets + ' · 阻力' + b.load.level, cues: (b.cues || []).slice(0, 2) };
    const r = relaxItem(ref);
    if (r) {
      const ex = r.ex ? exById(r.ex) : null;
      const o = { name: r.name, sub: r.sub || '', cues: (r.cues || []).slice(0, 2) };
      if (ex) o.exId = ex.id;
      return o;
    }
    const ex = exById(ref);
    if (ex) return { name: ex.name, sub: ex.targets || '', cues: (ex.cues || []).slice(0, 2), exId: ex.id };
    return null;
  }
  function secOfRaw(it) { return Math.max(15, Number(it && it.sec) || 30); }
  /** 专项热身 → 跟练队列 */
  function warmQueue(w) {
    const q = [];
    if (!w) return q;
    (w.items || []).forEach(function (it) {
      const info = itemInfo(it.ref || it.ex);
      if (!info) return;
      const cue = it.cue || info.cues[0] || info.sub || '';
      const step = { type: 'ex', sec: secOfRaw(it), name: info.name, sub: cue, cues: [cue] };
      if (info.exId) step.exId = info.exId;
      q.push(step);
    });
    return q;
  }
  function warmSec(w) { return (w && w.items ? w.items : []).reduce(function (a, it) { return a + secOfRaw(it); }, 0); }
  function warmMins(w) { return Math.max(1, Math.round(warmSec(w) / 60)); }
  /** 教练课程 → 跟练队列 */
  /* 课程标了目标时长（mins），队里每步秒数按比例放大到该总时长（取整到 5 秒、最少 20 秒），
     这样 12 分钟的课每一步大约 60–80 秒，和真实带练节奏一致 */
  function courseScale(course) {
    const raw = (course && course.items ? course.items : []).reduce(function (a, p) { return a + Math.max(15, Number(p[1]) || 30); }, 0);
    const target = (course && Number(course.mins) > 0) ? Number(course.mins) * 60 : raw;
    return raw > 0 ? target / raw : 1;
  }
  function courseQueue(id) {
    const f = courseById(id);
    const q = [];
    if (!f) return q;
    const k = courseScale(f.course);
    (f.course.items || []).forEach(function (pair) {
      const info = itemInfo(pair[0]);
      if (!info) return;
      const sec = Math.max(20, Math.round((Number(pair[1]) || 30) * k / 5) * 5);
      const step = { type: 'ex', sec: sec, name: info.name, sub: info.sub || '', cues: info.cues || [] };
      if (info.exId) step.exId = info.exId;
      q.push(step);
    });
    return q;
  }
  function courseSec(course) {
    const k = courseScale(course);
    return (course && course.items ? course.items : []).reduce(function (a, p) { return a + Math.max(20, Math.round((Number(p[1]) || 30) * k / 5) * 5); }, 0);
  }
  function courseMins(course) { return Math.max(1, Math.round(courseSec(course) / 60)); }
  function coursesOf(coach) { return coach && coach.courses ? coach.courses : []; }
  function relaxQueue(key) {
    const a = relaxArea(key);
    const q = [];
    if (!a) return q;
    a.items.forEach(function (it) {
      const step = { type: 'ex', sec: Math.max(15, Number(it.sec) || 30), name: it.name, sub: it.sub || '', cues: (it.cues || []).slice(0, 2) };
      if (it.ex && exById(it.ex)) step.exId = it.ex;
      q.push(step);
    });
    return q;
  }
  function relaxItemQueue(id) {
    const it = relaxItem(id);
    if (!it) return [];
    const step = { type: 'ex', sec: Math.max(15, Number(it.sec) || 30), name: it.name, sub: it.sub || '', cues: (it.cues || []).slice(0, 2) };
    if (it.ex && exById(it.ex)) step.exId = it.ex;
    return [step];
  }
  function relaxSec(area) { return (area && area.items ? area.items : []).reduce(function (a, it) { return a + Math.max(15, Number(it.sec) || 30); }, 0); }
  function relaxMins(area) { return Math.max(1, Math.round(relaxSec(area) / 60)); }
  function itemsOfArea(kind) { return (kind === 'massage' || kind === 'stretch') ? RELAX.reduce(function (n, a) { return n + a.items.filter(function (it) { return it.kind === kind; }).length; }, 0) : 0; }

  global.FitStudio = {
    version: '4.12',
    PART_NAME: PART_NAME, DIFF_NAME: DIFF_NAME, EQUIP_NAME: EQUIP_NAME,
    BAND: BAND, WARM: WARM, RELAX: RELAX, COACHES: COACHES, TEACH: TEACH,
    teachById: function (id) { return TEACH.filter(function (t) { return t.id === id; })[0] || null; },
    bandById: bandById, warmById: warmById, relaxArea: relaxArea, relaxItem: relaxItem, relaxAll: relaxAll,
    coachById: coachById, courseById: courseById, coursesOf: coursesOf,
    itemInfo: itemInfo, warmQueue: warmQueue, warmSec: warmSec, warmMins: warmMins,
    courseQueue: courseQueue, courseSec: courseSec, courseMins: courseMins,
    relaxQueue: relaxQueue, relaxItemQueue: relaxItemQueue, relaxSec: relaxSec, relaxMins: relaxMins,
    counts: function () {
      return {
        band: BAND.length, warm: WARM.length, relaxAreas: RELAX.length,
        relaxItems: RELAX.reduce(function (n, a) { return n + a.items.length; }, 0),
        stretch: itemsOfArea('stretch'), massage: itemsOfArea('massage'),
        coaches: COACHES.length, courses: COACHES.reduce(function (n, c) { return n + c.courses.length; }, 0)
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
