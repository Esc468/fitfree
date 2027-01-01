/* v4.19.0 轻健身体感小游戏（伸懒腰伸展 / 金鸡独立 / 原地摆臂 / 节拍摇摆）端到端验证：
   A 引擎：v4.8 / 14 个项目 / 14 条规则 / 4 款轻健身带 light 标记与图标、说明、提示
   B 纯逻辑：reach / balance / swing 扫频全完美 + 反向用例（举一半不计、晃动重置、双手同前不计）
             RHYTHM 节拍：理想 24 拍全中全完美、静止全落空、反向全落空、临界幅度记 good、flash 反馈
   C 页面：14 张卡片、后 4 张 is-light + 「轻健身」标签（字体 / 圆角 / 渐变底）、规则文案、副标题与胶囊
   D 模式流程：角色示范 4 款自动计次 + 完成状态面板 / 摄像头注入伸懒腰计次 / 手机体感左右倾斜跟拍
   E 移动端 390px：14 张卡片无横向溢出、轻健身舞台运行、截图、0 控制台错误
   运行前提：仓库根目录起静态服务，FIT_BASE 指向 index.html */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const SHOTS = path.join(__dirname, 'shots');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(400);
  await page.evaluate(() => localStorage.clear());
  await page.goto(ROOT.replace(/#.*$/, '') + '#motion', { waitUntil: 'networkidle2' });
  await sleep(600);

  /* ---------- A 引擎 ---------- */
  const eng = await page.evaluate(() => {
    const M = window.FitMotion;
    return {
      version: M.version,
      games: M.GAMES.map(g => g.id + '|' + g.name + '|' + g.rule),
      rules: Object.keys(M.RULES).length,
      light: M.GAMES.filter(g => g.light === true).map(g => g.id),
      rhythm: M.RHYTHM ? { beatMs: M.RHYTHM.beatMs, leadMs: M.RHYTHM.leadMs, tiltMin: M.RHYTHM.tiltMin, tiltPerfect: M.RHYTHM.tiltPerfect, hasAdvance: typeof M.RHYTHM.advance === 'function' } : null,
      meta: M.GAMES.filter(g => g.light === true).map(g => ({ id: g.id, name: g.name, sec: g.sec, kcal: g.kcal, icon: g.icon, desc: (g.desc || '').length, tips: (g.tips || []).length, target: g.target || '' }))
    };
  });
  check('A 体感引擎 v4.8：14 个项目（新增 4 款轻健身）、14 条规则',
    eng.version === '4.8' && eng.games.length === 14 && eng.rules === 14 &&
    eng.games[10] === 'reach|伸懒腰伸展|reach' && eng.games[11] === 'balance|金鸡独立|balance' &&
    eng.games[12] === 'swing|原地摆臂|swing' && eng.games[13] === 'sway|节拍摇摆|sway', eng.games.slice(10));
  check('A 轻健身 4 款标记齐全（reach / balance / swing / sway）且仅这 4 款带 light',
    eng.light.join(',') === 'reach,balance,swing,sway', eng.light);
  check('A 4 款轻健身均有图标 / 说明 / 3 条提示 / 强度与时长（30–35 秒、2.6–3.4 千卡）',
    eng.meta.length === 4 && eng.meta.every(m => ['leaf', 'balance', 'swing', 'music'].indexOf(m.icon) > -1 && m.desc > 20 && m.tips === 3 && m.sec >= 30 && m.sec <= 35 && m.kcal >= 2.6 && m.kcal <= 3.4 && m.target),
    eng.meta.map(m => m.id + ':' + m.icon + ':' + m.sec + 's:' + m.kcal + 'kcal'));
  check('A RHYTHM 节拍参数：800ms 一拍 / 预备 1200ms / 命中 0.028 / 完美 0.07，导出 advance',
    !!eng.rhythm && eng.rhythm.beatMs === 800 && eng.rhythm.leadMs === 1200 && eng.rhythm.tiltMin === 0.028 && eng.rhythm.tiltPerfect === 0.07 && eng.rhythm.hasAdvance, eng.rhythm);

  /* ---------- B 纯逻辑 ---------- */
  const logic = await page.evaluate(() => {
    const M = window.FitMotion;
    const out = { sweeps: {}, neg: {}, rhythm: {} };
    /* 1) 扫频：reach / balance / swing 各 3 个循环 */
    ['reach', 'balance', 'swing'].forEach((rule) => {
      const R = M.RULES[rule], st = R.init();
      let count = 0, perfect = 0, lost = 0, t = 0;
      for (let cyc = 0; cyc < 3; cyc++) {
        for (let i = 0; i <= 20; i++) { t += 80; const r = R.step(M.demoPose(rule, i / 20, cyc % 2), st, t); if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; } }
        for (let i = 20; i >= 0; i--) { t += 80; const r = R.step(M.demoPose(rule, i / 20, cyc % 2), st, t); if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; } }
      }
      out.sweeps[rule] = { count, perfect, lost };
    });

    /* 2) reach 反向：手臂始终垂在身侧 → 不计次；只举到一半 → 不计次并提示举高 */
    let st = M.RULES.reach.init(), t = 0, c = 0, cues = {};
    for (let i = 0; i < 40; i++) { t += 70; const r = M.RULES.reach.step(M.demoPose('reach', 0, 0), st, t); if (r.count) c += r.count; if (r.cue) cues[r.cue] = 1; }
    for (let k = 0; k <= 18; k++) {
      for (let j = 0; j < 2; j++) { t += 70; const r = M.RULES.reach.step(M.demoPose('reach', 0.30 + k * 0.03, 0), st, t); if (r.count) c += r.count; if (r.cue) cues[r.cue] = 1; }
    }
    out.neg.reach = { count: c, cues: Object.keys(cues) };

    /* 3) balance：单脚站稳 2 秒计 1 次完美；换脚再计 1 次；晃动超阈值判 reset 且不计次 */
    const B = M.RULES.balance;
    st = B.init(); t = 0;
    let bCount = 0, bPerf = 0, bCue = '', bQ = '';
    for (let i = 0; i < 36; i++) { t += 60; const r = B.step(M.demoPose('balance', 1, 0), st, t); if (r.count) { bCount += r.count; if (r.quality === 'perfect') bPerf++; bQ = r.quality; } if (r.cue) bCue = r.cue; }
    for (let i = 0; i < 36; i++) { t += 60; const r = B.step(M.demoPose('balance', 1, 1), st, t); if (r.count) { bCount += r.count; if (r.quality === 'perfect') bPerf++; } }
    /* 脚落地后再抬脚（不立即锁定）也能重新计数 */
    for (let i = 0; i < 6; i++) { t += 60; B.step(M.demoPose('balance', 0, 0), st, t); }
    for (let i = 0; i < 8; i++) { t += 60; B.step(M.demoPose('balance', 1, 0), st, t); }
    const wob = M.demoPose('balance', 1, 0).map(p => ({ x: p.x, y: p.y, score: p.score }));
    wob[11].x += 0.16; wob[12].x += 0.16;
    let wCount = 0, wReset = 0, wCue = '';
    for (let i = 0; i < 20; i++) { t += 60; const r = B.step(wob, st, t); if (r.count) wCount += r.count; if (r.reset) { wReset++; wCue = r.cue; } }
    out.neg.balance = { bCount, bPerf, bCue, bQ, wCount, wReset, wCue };

    /* 4) swing 反向：两只手一起向前抬 → 不计次并提示一前一后交替 */
    const S = M.RULES.swing;
    st = S.init(); t = 0;
    const both = M.demoPose('swing', 1, 0).map(p => ({ x: p.x, y: p.y, score: p.score }));
    both[10].x = 0.545; both[10].y = both[9].y;   /* 右手也抬到胸前 */
    let sCount = 0, sCue = '';
    for (let i = 0; i < 40; i++) { t += 70; const r = S.step(both, st, t); if (r.count) sCount += r.count; if (r.cue) sCue = r.cue; }
    out.neg.swing = { count: sCount, cue: sCue };

    /* 5) RHYTHM 节拍状态机：理想 / 静止 / 反向 / 临界幅度 / flash 保持 */
    const RH = M.RHYTHM;
    function runRhythm(tiltFn, beats, stepMs) {
      const st2 = RH.init(); let t2 = 1000, hits = 0, perf = 0, miss = 0, good = 0, lastFlash = '', flashAt = 0, cues = {};
      for (let i = 0; i < beats * 40; i++) {
        t2 += (stepMs || 60);
        const r = RH.advance(st2, t2, tiltFn(st2, t2));
        if (r.count) { hits += r.count; if (r.quality === 'perfect') perf++; else good++; }
        if (r.miss) miss++;
        if (r.cue) cues[r.cue] = 1;
        if (r.flash) { lastFlash = r.flash; flashAt = t2; }
        if (st2.round >= beats) break;
      }
      return { hits, perf, good, miss, lastFlash, flashAge: t2 - flashAt, cues: Object.keys(cues), round: st2.round };
    }
    out.rhythm.ideal = runRhythm((st2, t2) => (t2 > st2.nextAt - RH.earlyMs && t2 < st2.nextAt + RH.lateMs ? st2.side * 0.10 : 0), 24);
    out.rhythm.static = runRhythm(() => 0, 16);
    out.rhythm.wrong = runRhythm((st2) => st2.side * -0.10, 16);
    /* 临界幅度：窗口内只摆 0.05（≥0.028 命中但 < 0.07 完美 → good） */
    out.rhythm.edge = runRhythm((st2) => (st2.side * 0.05), 8);
    /* flash：结算后下一帧（+100ms）仍带 win，+500ms 后消失 */
    const st3 = RH.init(); let t3 = 1000, closeAt = 0, flash1 = '', flash2 = '';
    for (let i = 0; i < 60; i++) {
      t3 += 60;
      const inWin = t3 > st3.nextAt - RH.earlyMs && t3 < st3.nextAt + RH.lateMs;
      const r = RH.advance(st3, t3, inWin ? st3.side * 0.10 : 0);
      if (r.count && !closeAt) closeAt = t3;
      if (closeAt && Math.abs(t3 - (closeAt + 120)) < 30 && !flash1) flash1 = r.flash || '';
      if (closeAt && Math.abs(t3 - (closeAt + 540)) < 30 && !flash2) flash2 = r.flash || '';
    }
    out.rhythm.flash = { closeAt, flash1, flash2 };
    return out;
  });
  check('B 扫频：伸懒腰 / 金鸡独立 / 原地摆臂 各 3 个循环计 3 次、全完美、0 丢失',
    ['reach', 'balance', 'swing'].every(k => logic.sweeps[k].count === 3 && logic.sweeps[k].perfect === 3 && logic.sweeps[k].lost === 0), logic.sweeps);
  check('B 伸懒腰反向：手臂一直垂下 / 只举一半都不计次，并提示「举高」',
    logic.neg.reach.count === 0 && logic.neg.reach.cues.some(c => /举高|伸直|举过头顶/.test(c)), logic.neg.reach);
  check('B 金鸡独立：单脚站稳 2 秒计 1 次完美、换脚再计 1 次、提示「站得真稳！」；晃动超阈值判 reset 且不计次',
    logic.neg.balance.bCount === 2 && logic.neg.balance.bPerf === 2 && /站得真稳/.test(logic.neg.balance.bCue) && logic.neg.balance.wReset >= 1 && logic.neg.balance.wCount === 0 && /晃了/.test(logic.neg.balance.wCue), logic.neg.balance);
  check('B 原地摆臂反向：双手一起前抬不计次，并提示「一前一后交替摆臂」',
    logic.neg.swing.count === 0 && /一前一后/.test(logic.neg.swing.cue), logic.neg.swing);
  check('B RHYTHM 理想跟拍 24 拍全中且全完美、0 落空；提示「向左摆 / 向右摆」「踩中拍子」',
    logic.rhythm.ideal.hits === 24 && logic.rhythm.ideal.perf === 24 && logic.rhythm.ideal.miss === 0 && logic.rhythm.ideal.round === 24 &&
    logic.rhythm.ideal.cues.some(c => /向左摆/.test(c)) && logic.rhythm.ideal.cues.some(c => /向右摆/.test(c)) && logic.rhythm.ideal.cues.some(c => /踩中拍子/.test(c)), logic.rhythm.ideal);
  check('B RHYTHM 静止不动 16 拍全落空；反向摆动 16 拍全落空',
    logic.rhythm.static.hits === 0 && logic.rhythm.static.miss === 16 && logic.rhythm.wrong.hits === 0 && logic.rhythm.wrong.miss === 16,
    { static: logic.rhythm.static, wrong: logic.rhythm.wrong });
  check('B RHYTHM 临界幅度 0.05：命中但只记 good（≥0.028 且 <0.07），不记完美',
    logic.rhythm.edge.hits === 8 && logic.rhythm.edge.perf === 0 && logic.rhythm.edge.good === 8, logic.rhythm.edge);
  check('B RHYTHM 结算反馈 flash：命中后 120ms 仍显示 win，540ms 后消失',
    logic.rhythm.flash.closeAt > 0 && logic.rhythm.flash.flash1 === 'win' && logic.rhythm.flash.flash2 === '', logic.rhythm.flash);

  /* ---------- C 页面 UI ---------- */
  const ui = await page.evaluate(async () => {
    const css = await (await fetch('css/style.css?t=' + Date.now(), { cache: 'no-store' })).text();
    const cards = Array.from(document.querySelectorAll('.motion-card'));
    const info = cards.map((c) => {
      const cs = getComputedStyle(c);
      const tag = c.querySelector('.mc-light');
      const ts = tag ? getComputedStyle(tag) : null;
      const titleEl = c.querySelector('.mc-title b');
      return {
        id: c.dataset.motion, lightCls: c.classList.contains('is-light'),
        title: titleEl ? titleEl.textContent : '', tag: tag ? tag.textContent : '',
        tagStyle: ts ? ts.fontStyle : '', tagRadius: ts ? ts.borderRadius : '', tagSize: ts ? ts.fontSize : '',
        rule: (c.querySelector('.mc-rule') || {}).textContent || '',
        desc: ((c.querySelector('.mc-desc') || {}).textContent || '').length,
        tips: c.querySelectorAll('.mc-tips li').length,
        glyph: !!c.querySelector('.mc-glyph svg'),
        bg: cs.backgroundImage || ''
      };
    });
    return {
      cards: info,
      pill: (document.querySelector('.pill') || {}).textContent || '',
      sub: (() => { const hs = Array.from(document.querySelectorAll('.motion-sec-head')); const t = hs.find(h => /体感项目/.test((h.querySelector('h2') || {}).textContent || '')); return t ? (t.querySelector('.sec-sub') || {}).textContent || '' : ''; })(),
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      cssLight: /\.motion-card\.is-light\s*\{[^}]*gradient/.test(css) && /\.mc-light\s*\{/.test(css)
    };
  });
  const lightIds = ['reach', 'balance', 'swing', 'sway'];
  const last4 = ui.cards.slice(10);
  check('C 体感页 14 张项目卡：后 4 张为轻健身（顺序 reach / balance / swing / sway），前 10 张不带轻健身标记',
    ui.cards.length === 14 && last4.map(c => c.id).join(',') === lightIds.join(',') &&
    last4.every(c => c.lightCls) && ui.cards.slice(0, 10).every(c => !c.lightCls && !c.tag), ui.cards.map(c => c.id));
  check('C 4 张轻健身卡均有「轻健身」小标签（非斜体 / 圆角胶囊）、浅色渐变底、图标、说明与 3 条提示',
    last4.every(c => c.tag === '轻健身' && c.tagStyle === 'normal' && parseFloat(c.tagRadius) >= 6 && /gradient/.test(c.bg) && c.glyph && c.desc > 20 && c.tips === 3),
    last4.map(c => ({ id: c.id, tag: c.tag, style: c.tagStyle, r: c.tagRadius, bg: /gradient/.test(c.bg) })));
  check('C 轻健身卡片规则文案：举手过顶 / 单脚站稳 1.6 秒 / 一前一后交替摆臂 / 踩中一拍',
    /举.*过头顶|举手过顶/.test(last4[0].rule) && /单脚站稳/.test(last4[1].rule) && /交替摆臂/.test(last4[2].rule) && /踩中一拍/.test(last4[3].rule),
    last4.map(c => c.rule));
  check('C 顶部胶囊显示「14 个体感项目」，副标题说明「轻健身」4 款（伸展 / 平衡 / 摆臂 / 节拍）',
    /14\s*个体感项目/.test(ui.pill) && /轻健身/.test(ui.sub) && /伸展/.test(ui.sub) && /平衡/.test(ui.sub) && /摆臂/.test(ui.sub) && /节拍/.test(ui.sub),
    { pill: ui.pill.trim(), sub: ui.sub.slice(0, 60) });
  check('C 样式表包含轻健身卡片与标签规则（is-light 渐变底 + .mc-light）', ui.cssLight);
  check('C 桌面端 1440px 无横向溢出', ui.sw <= ui.cw + 1, { sw: ui.sw, cw: ui.cw });

  /* ---------- D 模式流程 ---------- */
  const runDemo = async (id, ms) => {
    await page.evaluate((gid) => {
      if (window.FitMotion.active) window.FitMotion.active.stop();
      document.querySelector('.motion-mode[data-val="demo"]').click();
      window.FitMotion.countdown = 0.1;
      document.querySelector('.motion-card[data-motion="' + gid + '"] [data-action="motion-start"]').click();
    }, id);
    await sleep(ms);
    return page.evaluate(() => {
      const act = window.FitMotion.active;
      const s = act ? act.getState() : null;
      return s ? {
        count: s.count, perfect: s.perfect, score: s.score, combo: s.combo, mult: s.mult, phase: s.phase,
        hudCount: (document.getElementById('mo-reps') || {}).textContent,
        hudScore: (document.getElementById('mo-score') || {}).textContent,
        hudCue: (document.getElementById('mo-cue') || {}).textContent,
        hudCombo: (document.getElementById('mo-combo') || {}).textContent
      } : null;
    });
  };
  const dReach = await runDemo('reach', 3600);
  await page.screenshot({ path: path.join(SHOTS, 'v490-lightfit-reach-desktop.png') });
  check('D 角色示范 · 伸懒腰伸展：自动举臂过顶再放下，≥2 次且全完美，HUD 次数 / 得分 / 连击同步',
    dReach && dReach.count >= 2 && dReach.perfect >= 2 && dReach.score > 0 && String(dReach.count) === dReach.hudCount && dReach.hudScore !== '0' && parseInt(dReach.hudScore, 10) === dReach.score && /×\d+/.test(dReach.hudCombo || ''), dReach);
  /* 完成状态：结束本局 → 结算面板（标签 / 四项数据 / 再来一次按钮 / 提示文案） */
  const resReach = await page.evaluate(async () => {
    if (window.FitMotion.active) window.FitMotion.active.finish();
    await new Promise(r => setTimeout(r, 300));
    const el = document.getElementById('mo-result');
    const card = el ? el.querySelector('.mr-card') : null;
    if (!card) return { has: false };
    return {
      has: true, text: card.textContent,
      stats: Array.from(card.querySelectorAll('.mr-stats > div')).map(d => d.querySelector('span').textContent + '=' + d.querySelector('b').textContent),
      tag: (card.querySelector('.mr-tag') || {}).textContent || '',
      again: !!card.querySelector('[data-action="motion-start"]'),
      close: !!card.querySelector('[data-action="motion-close"]')
    };
  });
  check('D 完成状态：结算面板显示 完成次数 / 得分 / 最高连击 / 消耗，带「再来一次」按钮',
    resReach.has && /伸懒腰伸展/.test(resReach.text) && /完成次数/.test(resReach.text) && /得分/.test(resReach.text) && /最高连击/.test(resReach.text) && /消耗/.test(resReach.text) && resReach.again && resReach.close,
    resReach.stats);

  const dSwing = await runDemo('swing', 2600);
  check('D 角色示范 · 原地摆臂：左右一前一后交替，≥2 次且全完美、得分 > 0',
    dSwing && dSwing.count >= 2 && dSwing.perfect >= 2 && dSwing.score > 0 && String(dSwing.count) === dSwing.hudCount, dSwing);

  const dBalance = await runDemo('balance', 4300);
  check('D 角色示范 · 金鸡独立：抬脚站稳自动计次（≥1 次完美）、HUD 同步',
    dBalance && dBalance.count >= 1 && dBalance.perfect >= 1 && dBalance.score > 0 && String(dBalance.count) === dBalance.hudCount, dBalance);

  const dSway = await runDemo('sway', 5200);
  await page.screenshot({ path: path.join(SHOTS, 'v490-lightfit-sway-desktop.png') });
  check('D 角色示范 · 节拍摇摆：按 800ms 节拍左右摆，≥2 拍踩中且记完美、连击累计',
    dSway && dSway.count >= 2 && dSway.perfect >= 2 && dSway.score > 0 && String(dSway.count) === dSway.hudCount && /×\d+/.test(dSway.hudCombo || ''), dSway);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.stop(); });
  await sleep(200);

  /* D2 摄像头模式：注入标准伸懒腰姿势 1 个循环 → 计 1 次完美 */
  await page.evaluate(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    document.querySelector('.motion-mode[data-val="camera"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="reach"] [data-action="motion-start"]').click();
  });
  await sleep(500);
  const cam = await page.evaluate(async () => {
    const F = window.FitMotion, act = F.active;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cues = {};
    const feed = async (pose) => {
      act.injectPose(pose);
      const cue = (document.getElementById('mo-cue') || {}).textContent || '';
      if (cue) cues[cue] = 1;
      await sleep(75);
    };
    for (let i = 0; i <= 20; i++) await feed(F.demoPose('reach', i / 20, 0));
    for (let i = 20; i >= 0; i--) await feed(F.demoPose('reach', i / 20, 0));
    const s = act.getState();
    return { count: s.count, perfect: s.perfect, score: s.score, cues: Object.keys(cues), hudCount: (document.getElementById('mo-reps') || {}).textContent, ruleOut: !!s.ruleOut };
  });
  check('D 摄像头骨骼：注入标准伸懒腰 1 个循环 → 计 1 次完美、得分 > 0、HUD 同步、有动作提示',
    cam.count === 1 && cam.perfect === 1 && cam.score > 0 && String(cam.count) === cam.hudCount && cam.cues.length > 0, cam);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  /* D3 手机体感：左右倾斜手机跟节拍摇摆 */
  await page.evaluate(() => {
    if (window.FitMotion.active) window.FitMotion.active.stop();
    document.querySelector('.motion-mode[data-val="sensor"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="sway"] [data-action="motion-start"]').click();
  });
  await sleep(450);
  const sensor = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const act = window.FitMotion.active;
    let sideSeen = {};
    for (let i = 0; i < 80; i++) {
      const s = act.getState();
      const dir = (s.swayState && s.swayState.side) || (s.swayInfo && s.swayInfo.dir) || -1;
      sideSeen[dir] = 1;
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        accelerationIncludingGravity: { x: dir * 4.5, y: 0, z: 8.5 }
      }));
      await sleep(70);
    }
    const s = act.getState();
    return { count: s.count, perfect: s.perfect, score: s.score, hudCount: (document.getElementById('mo-reps') || {}).textContent,
      hudCue: (document.getElementById('mo-cue') || {}).textContent, sides: Object.keys(sideSeen).map(Number).sort().join(',') };
  });
  check('D 手机体感：左右倾斜手机跟拍 → 踩中 ≥2 拍、得分 > 0、左右方向都用到',
    sensor.count >= 2 && sensor.score > 0 && sensor.sides === '-1,1' && String(sensor.count) === sensor.hudCount, sensor);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);
  const resSway = await page.evaluate(() => {
    const el = document.getElementById('mo-result');
    return { txt: el ? el.textContent : '', btn: !!(el && el.querySelector('.mr-card [data-action="motion-start"]')) };
  });
  check('D 手机体感结算：面板写明手机体感说明与节拍摇摆，保留再来一次按钮',
    /节拍摇摆/.test(resSway.txt) && /手机体感/.test(resSway.txt) && resSway.btn, resSway.txt.slice(0, 60));

  /* ---------- E 移动端 390px ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(450);
  await page.evaluate(() => {
    const cards = document.querySelectorAll('.motion-card');
    if (cards[10]) cards[10].scrollIntoView({ block: 'center' });
  });
  await sleep(250);
  await page.screenshot({ path: path.join(SHOTS, 'v490-lightfit-cards-mobile.png') });
  await page.evaluate(() => {
    document.querySelector('.motion-mode[data-val="demo"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="balance"] [data-action="motion-start"]').click();
  });
  await sleep(1900);
  const mob = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.motion-card'));
    const tag = document.querySelector('.motion-card[data-motion="reach"] .mc-light');
    const s = window.FitMotion.active ? window.FitMotion.active.getState() : null;
    return {
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      cards: cards.length,
      overflow: cards.filter(c => c.getBoundingClientRect().right > window.innerWidth + 1).length,
      lightCount: document.querySelectorAll('.motion-card.is-light').length,
      tagSize: tag ? getComputedStyle(tag).fontSize : '',
      tabs: document.querySelectorAll('#tabbar .tab-item').length,
      phase: s ? s.phase : ''
    };
  });
  check('E 移动端 390px：14 张项目卡（4 张轻健身）无横向溢出、底栏 6 项、轻健身舞台运行中',
    mob.sw <= mob.cw + 1 && mob.cards === 14 && mob.lightCount === 4 && mob.overflow === 0 && mob.tabs === 6 && mob.phase !== '' && mob.phase !== 'idle', mob);
  await page.screenshot({ path: path.join(SHOTS, 'v490-lightfit-mobile.png') });
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('E 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.19.0 轻健身体感小游戏验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
