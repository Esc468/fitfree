/* ============================================================
   自在练 FitFree · AI 陪练智能编排引擎（零依赖，离线可用）
   1) 按初 / 中 / 高档 + 器械 + 部位 + 目标 + 时长，从完整动作库组织
      「热身 → 主练 → 强化 → 拉伸」整套训练，并附每个动作的入选理由与配重 / 幅度
   2) 与「套餐选择」打通：按每周几天、一天几练生成一周安排，可自选课程替换
   3) 纯本地算法，不上传身体数据、不发网络请求；同一档位换一批可通过 seed 实现
   ============================================================ */
(function (global) {
  'use strict';

  const LEVELS = [
    { k: 1, name: '初档', short: '初', tag: '入门友好', work: 40, rest: 15, desc: '以 diff 1 基础动作为主，40 秒练 / 15 秒歇，先学动作轨迹与幅度' },
    { k: 2, name: '中档', short: '中', tag: '稳步进阶', work: 45, rest: 12, desc: 'diff 1–2 组合，45 秒练 / 12 秒歇，加配重、加控制' },
    { k: 3, name: '高档', short: '高', tag: '进阶突破', work: 50, rest: 10, desc: 'diff 2–3 复合动作与短间歇，50 秒练 / 10 秒歇，强度与燃脂一起上' }
  ];
  const PARTS = [
    { k: 'full', name: '全身' }, { k: 'chest', name: '胸部' }, { k: 'back', name: '背部' },
    { k: 'shoulders', name: '肩部' }, { k: 'arms', name: '手臂' }, { k: 'core', name: '核心' },
    { k: 'glutes', name: '臀部' }, { k: 'legs', name: '腿部' }
  ];
  const GOALS = [
    { k: 'tone', name: '塑形线条', rate: 6.5, theme: 'lime' },
    { k: 'burn', name: '燃脂心肺', rate: 9.5, theme: 'flame' },
    { k: 'strength', name: '力量增肌', rate: 7.5, theme: 'amber' },
    { k: 'posture', name: '体态放松', rate: 4.5, theme: 'teal' }
  ];
  const EQUIPS = [
    { k: 'all', name: '全部器械' }, { k: 'none', name: '无器材' },
    { k: 'dumbbell', name: '哑铃' }, { k: 'band', name: '拉力绳' }
  ];
  const WEEK = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const DAY_SLOTS = ['第 1 练', '第 2 练', '第 3 练', '第 4 练'];

  function levelMeta(k) {
    for (let i = 0; i < LEVELS.length; i++) if (LEVELS[i].k === Number(k)) return LEVELS[i];
    return LEVELS[0];
  }
  function partName(k) {
    for (let i = 0; i < PARTS.length; i++) if (PARTS[i].k === k) return PARTS[i].name;
    return '全身';
  }
  function goalMeta(k) {
    for (let i = 0; i < GOALS.length; i++) if (GOALS[i].k === k) return GOALS[i];
    return GOALS[0];
  }
  function equipName(k) {
    for (let i = 0; i < EQUIPS.length; i++) if (EQUIPS[i].k === k) return EQUIPS[i].name;
    return '全部器械';
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) / 4294967295;
  }
  function gearMatch(ex, equip) {
    const g = String(ex.gear || '');
    const isDb = g.indexOf('哑铃') > -1;
    const isBand = g.indexOf('拉力绳') > -1 || g.indexOf('弹力带') > -1;
    if (equip === 'dumbbell') return isDb;
    if (equip === 'band') return isBand;
    if (equip === 'none') return !isDb && !isBand;
    return true;
  }
  function isStretch(ex) { return String(ex.type || '').indexOf('拉伸') > -1 || String(ex.type || '').indexOf('放松') > -1; }
  function isCardio(ex) { return String(ex.type || '').indexOf('有氧') > -1 || String(ex.type || '').indexOf('燃脂') > -1; }
  function isCompound(ex) { return ex.part === 'full' || (ex.also && ex.also.length >= 2); }

  function partScore(ex, part) {
    if (!part || part === 'full') return ex.part === 'full' ? 8 : 4;
    if (ex.part === part) return 12;
    if (ex.also && ex.also.indexOf(part) > -1) return 7;
    return 0;
  }
  function diffScore(ex, level) {
    const d = Number(ex.diff || 1);
    if (level === 1) return d === 1 ? 10 : d === 2 ? 2 : -8;
    if (level === 2) return d === 2 ? 10 : d === 1 ? 6 : d === 3 ? 2 : -8;
    return d === 3 ? 10 : d === 2 ? 7 : d === 1 ? 1 : -8;
  }
  function allowedDiff(ex, level) {
    const d = Number(ex.diff || 1);
    if (level === 1) return d <= 2;
    if (level === 2) return d <= 3;
    return true;
  }
  function loadHint(ex) {
    const ld = ex.load || {};
    if (ld.level) return '阻力 ' + ld.level + '（约 ' + (ld.lb || '?') + ' 磅 / ' + (ld.kg || '?') + ' kg）';
    if (ld.kg != null) return '建议每只 ' + ld.kg + ' kg';
    return '徒手自重';
  }
  function ampHint(ex) {
    const a = ex.amp || {};
    return a.deg ? '幅度约 ' + a.deg + '°' : '按动作标准幅度';
  }

  /** 依据约束挑选不重复动作：分数 = 部位匹配 + 档位匹配 + 目标偏移 + 种子扰动 */
  function pick(list, count, opts, exclude, phase) {
    const out = [];
    const used = Object.create(null);
    (exclude || []).forEach(function (id) { used[id] = true; });
    const pool = list.filter(function (ex) {
      if (used[ex.id]) return false;
      if (!allowedDiff(ex, opts.level)) return false;
      if (phase === 'warm' && isStretch(ex) && opts.goal !== 'posture') return false;
      if (phase === 'cool' && !isStretch(ex)) return false;
      if (phase === 'main' && isStretch(ex)) return false;
      return true;
    });
    while (out.length < count && pool.length) {
      let best = -1, bestScore = -1e9;
      for (let i = 0; i < pool.length; i++) {
        const ex = pool[i];
        let sc = partScore(ex, opts.part) * 1.3 + diffScore(ex, opts.level) * 0.9;
        sc += hashStr(ex.id + '|' + opts.seed + '|' + phase + '|' + out.length) * 7;
        if (opts.goal === 'burn' && (isCardio(ex) || isCompound(ex))) sc += 5;
        if (opts.goal === 'strength' && isCompound(ex)) sc += 4;
        if (opts.goal === 'posture' && (String(ex.type || '').indexOf('体态') > -1 || isStretch(ex))) sc += 4;
        if (phase === 'warm' && Number(ex.diff) === 1) sc += 6;
        if (phase === 'fin' && (isCompound(ex) || Number(ex.diff) >= opts.level)) sc += 6;
        if (phase === 'cool' && isStretch(ex)) sc += 4;
        if (sc > bestScore) { bestScore = sc; best = i; }
      }
      if (best < 0) break;
      const chosen = pool.splice(best, 1)[0];
      used[chosen.id] = true;
      out.push(chosen);
    }
    return out;
  }

  function reasonOf(ex, phase, level) {
    const role = { warm: '热身激活', main: '主训练', fin: '强度收尾', cool: '拉伸恢复' }[phase] || '训练';
    const ps = partName(ex.part);
    const lv = levelMeta(level).name;
    return lv + ' · ' + role + '：' + ps + '主力，' + loadHint(ex) + '，' + ampHint(ex);
  }

  /** 生成一套 AI 陪练课程（结构可直接交给播放器，也可存进自定义课程） */
  function makeSession(opts) {
    const o = Object.assign({
      level: 1, equip: 'all', part: 'full', goal: 'tone', minutes: 15, seed: 1,
      exList: [], name: ''
    }, opts || {});
    o.level = Number(o.level) || 1;
    o.minutes = Math.max(8, Math.min(45, Number(o.minutes) || 15));
    const lv = levelMeta(o.level);
    const gm = goalMeta(o.goal);
    const list = (o.exList && o.exList.length ? o.exList : (global.EXERCISES || [])).filter(function (ex) {
      return gearMatch(ex, o.equip);
    });
    if (!list.length) return null;

    const sec = lv.work, rest = lv.rest;
    const cycle = sec + rest;
    const perRound = Math.max(6, Math.min(18, Math.round(o.minutes * 60 / cycle)));
    const rounds = o.minutes >= 25 ? 2 : 1;
    const nWarm = 2, nCool = 2, nFin = o.level >= 2 ? 2 : 1;
    const nMain = Math.max(2, perRound - nWarm - nCool - nFin);

    const warm = pick(list, nWarm, o, [], 'warm');
    const main = pick(list, nMain, o, warm.map(function (e) { return e.id; }), 'main');
    const fin = pick(list, nFin, o, warm.concat(main).map(function (e) { return e.id; }), 'fin');
    const cool = pick(list, nCool, o, warm.concat(main, fin).map(function (e) { return e.id; }), 'cool');
    const core = main.concat(fin);
    const all = warm.slice();
    for (let r = 0; r < rounds; r++) all.push.apply(all, core);
    all.push.apply(all, cool);
    const items = [];
    const actions = [];
    warm.concat(core, cool).forEach(function (ex, i) {
      const phase = i < warm.length ? 'warm' : i < warm.length + core.length ? (i < warm.length + main.length ? 'main' : 'fin') : 'cool';
      actions.push({
        id: ex.id, name: ex.name, phase: phase, part: ex.part, diff: ex.diff,
        reason: reasonOf(ex, phase, o.level), load: loadHint(ex), amp: ampHint(ex)
      });
    });
    all.forEach(function (ex, i) {
      let phase = 'main';
      if (i < warm.length) phase = 'warm';
      else if (i >= all.length - cool.length) phase = 'cool';
      else if ((i - warm.length) % core.length >= main.length) phase = 'fin';
      const s = phase === 'warm' || phase === 'cool' ? Math.max(30, sec - 10) : sec;
      items.push({ ex: ex.id, sec: s });
      if (i < all.length - 1) {
        const roundEnd = (i - warm.length) % core.length === core.length - 1;
        const r = roundEnd ? 40 : (phase === 'fin' ? rest + 5 : rest);
        items.push({ rest: r });
      }
    });
    let work = 0, restSum = 0;
    items.forEach(function (it) { if (it.rest != null) restSum += it.rest; else work += it.sec; });
    const minutes = Math.max(1, Math.round((work + restSum) / 60));
    const kcal = Math.max(1, Math.round((work / 60) * gm.rate));
    const title = o.name || ('AI 陪练 · ' + lv.name + partName(o.part) + ' · ' + gm.name);
    return {
      id: 'ai-' + o.level + '-' + o.equip + '-' + o.part + '-' + o.goal + '-' + o.seed,
      name: title, sub: lv.name + ' · ' + equipName(o.equip) + ' · ' + partName(o.part) + ' · ' + gm.name,
      level: o.level, theme: gm.theme, rate: gm.rate, focus: [partName(o.part), gm.name, lv.name],
      gear: o.equip === 'all' ? 'none' : o.equip,
      desc: '由 AI 陪练按「' + lv.name + ' + ' + equipName(o.equip) + ' + ' + partName(o.part) + ' + ' + gm.name + '」从 ' + (global.EXERCISES || []).length + ' 个动作中自动组织：热身 ' + warm.length + ' 个、主练 ' + main.length + ' 个、强化 ' + fin.length + ' 个、拉伸 ' + cool.length + ' 个。每个动作都带建议配重与训练幅度，先做满幅度再谈加重量。',
      suitable: lv.desc,
      items: items, actions: actions, sets: all.length, minutes: minutes, kcal: kcal,
      reason: '按' + lv.name + '档位从动作库筛出 ' + actions.length + ' 个动作' + (rounds > 1 ? '，主练循环 ' + rounds + ' 轮' : '') + '：热身 ' + warm.length + ' → 主练 ' + main.length + ' → 强化 ' + fin.length + ' → 拉伸 ' + cool.length + '，' + sec + ' 秒练 / ' + rest + ' 秒歇。'
    };
  }

  /** 本地教练点评：结合档位、时长、器械给出可执行的建议，不依赖网络 */
  function explain(session) {
    if (!session) return '';
    const lv = levelMeta(session.level);
    const gear = session.gear || 'none';
    const gearTip = gear === 'dumbbell' ? '哑铃动作先看卡上 kg 配重，最后 2 次略吃力、动作不变形就对了。'
      : gear === 'band' ? '拉力绳先看轻 / 中 / 重阻力档，站得越远阻力越大，回程 2 秒别让带子弹回去。'
      : '徒手动作靠节奏和幅度加码：下放慢一点，幅度做满，比抢次数更有效。';
    return lv.name + '建议：' + lv.desc + '。' + gearTip +
      ' 全程先热身再主练，腰背不适就降一档动作；练完把拉伸做完，明天再逐步加次数或加重量。';
  }

  /** 依套餐设置生成一周安排：daysPerWeek 天练、每天 perDay 练；picks 为自选课程 id 列表 */
  function makeWeek(opts) {
    const o = Object.assign({ daysPerWeek: 3, perDay: 1, picks: [], level: 1, equip: 'all', part: 'full', goal: 'tone', seed: 1 }, opts || {});
    const days = Math.max(1, Math.min(7, Number(o.daysPerWeek) || 3));
    const perDay = Math.max(1, Math.min(4, Number(o.perDay) || 1));
    const picks = Array.isArray(o.picks) ? o.picks.filter(Boolean) : [];
    /* 优先均匀铺开一周，避免连续 3 天以上全休 */
    const step = 7 / days;
    const dayIdx = [];
    for (let i = 0; i < days; i++) dayIdx.push(Math.min(6, Math.floor(i * step)));
    const planMap = {};
    (global.PLANS || []).forEach(function (p) { planMap[p.id] = p; });
    return dayIdx.map(function (d, di) {
      const sessions = [];
      for (let s = 0; s < perDay; s++) {
        const autoId = 'ai-' + o.level + '-' + o.equip + '-' + o.part + '-' + o.goal + '-' + (o.seed + di * 7 + s * 3);
        if (picks.length) {
          const pid = picks[(di * perDay + s) % picks.length];
          const p = planMap[pid];
          if (p) {
            let work = 0, restS = 0, sets = 0;
            p.items.forEach(function (it) { if (it.rest != null) restS += it.rest; else { work += it.sec; sets++; } });
            sessions.push({ kind: 'plan', id: p.id, name: p.name, slot: DAY_SLOTS[s], minutes: Math.max(1, Math.round((work + restS) / 60)), sets: sets, level: p.level });
            continue;
          }
        }
        const se = makeSession(Object.assign({}, o, { seed: o.seed + di * 7 + s * 3, minutes: s === 0 ? 15 : 12 }));
        if (se) sessions.push({ kind: 'ai', id: se.id, name: se.name, slot: DAY_SLOTS[s], minutes: se.minutes, sets: se.sets, level: se.level, session: se });
      }
      return { day: d, label: WEEK[d], sessions: sessions };
    });
  }

  /** 把一天里的多练拼成一条连续队列（课程之间加 40 秒补水休息） */
  function mergeQueue(queues) {
    const out = [];
    queues.forEach(function (q, qi) {
      if (qi > 0) out.push({ type: 'rest', sec: 40, name: '课程间休息', sub: '补水、擦汗，调整呼吸准备下一练', cues: [] });
      (q || []).forEach(function (it) { out.push(it); });
    });
    return out;
  }

  global.FitCoach = {
    LEVELS: LEVELS, PARTS: PARTS, GOALS: GOALS, EQUIPS: EQUIPS, WEEK: WEEK, DAY_SLOTS: DAY_SLOTS,
    levelMeta: levelMeta, partName: partName, goalMeta: goalMeta, equipName: equipName,
    gearMatch: gearMatch, loadHint: loadHint, ampHint: ampHint,
    makeSession: makeSession, explain: explain, makeWeek: makeWeek, mergeQueue: mergeQueue
  };
})(typeof window !== 'undefined' ? window : globalThis);
