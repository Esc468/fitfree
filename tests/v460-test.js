/* v4.19.0 角色示范人体工学 + 靠近感应（远近远自动计次）+ 俯卧撑 端到端验证：
   A 引擎：9 个项目 / 俯卧撑规则 / 9 套 demoPose 人体工学检查 / 俯卧撑专用构图教练
   B PROXIMITY 纯逻辑：远近远计次 / 抖动防误计 / 校准提示
   C 页面：4 种方式 / 9 张项目卡 / 靠近感应引导与进度条 / 重新校准 / 结算文案 / 旧存档迁移
   D 模式流程：靠近感应自动计数（不点屏）/ 角色示范俯卧撑 / 手机体感峰谷迟滞
   E 移动端：390px 无横向溢出、截图、0 控制台错误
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

  /* ---------- A 引擎与人体工学 ---------- */
  const eng = await page.evaluate(() => {
    const M = window.FitMotion;
    const A = 4 / 3;
    function dist(p, q) { return Math.hypot((p.x - q.x) * A, p.y - q.y); }
    function ang(a, b, c) {
      if (!a || !b || !c) return null;
      const v1x = (a.x - b.x) * A, v1y = a.y - b.y, v2x = (c.x - b.x) * A, v2y = c.y - b.y;
      return Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / ((Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)) || 1)))) * 180 / Math.PI;
    }
    const out = { version: M.version, games: M.GAMES.map(g => g.id + '|' + g.name + '|' + g.rule), proxFlags: M.GAMES.filter(g => g.prox).map(g => g.id), poseOk: true, poseIssues: [] };
    /* 扫频每个动作的规则计数 */
    out.sweeps = {};
    M.GAMES.filter(g => g.rule !== 'freeze' && g.rule !== 'sway').forEach((g) => {
      const rule = M.RULES[g.rule], st = rule.init();
      let count = 0, perfect = 0, lost = 0, t = 0;
      for (let cyc = 0; cyc < 3; cyc++) {
        for (let i = 0; i <= 20; i++) { t += 80; const r = rule.step(M.demoPose(g.rule, i / 20, cyc % 2), st, t); if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; } }
        for (let i = 20; i >= 0; i--) { t += 80; const r = rule.step(M.demoPose(g.rule, i / 20, cyc % 2), st, t); if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; } }
      }
      out.sweeps[g.id] = { count, perfect, lost };
    });
    /* 全动作姿势合法性：17 点坐标在画面内、脚不穿地、躯干/四肢比例不断裂 */
    M.GAMES.forEach((g) => {
      for (let c = 0; c <= 1.001; c += 0.25) {
        const p = M.demoPose(g.rule, c, 0);
        if (!p || p.length !== 17 || p.some(k => !(k.x >= 0 && k.x <= 1 && k.y >= 0 && k.y <= 1))) out.poseIssues.push(g.id + ':bounds@' + c);
        if (p[15].y > 0.96 || p[16].y > 0.96) out.poseIssues.push(g.id + ':foot@' + c);
        const torso = dist(p[5], p[11]);
        const shw = Math.abs(p[6].x - p[5].x) * A;
        /* 俯卧撑是 3/4 侧前视角，左右肩在画面上重叠，改按躯干/身长比例检查 */
        const prone = g.rule === 'pushup';
        const bodyLen = dist(p[0], p[15]);
        if (prone) {
          if (torso < 0.25 || torso > 0.42 || bodyLen < 0.7 || bodyLen > 1.15) out.poseIssues.push(g.id + ':proportion@' + c);
        } else if (torso < 0.18 || torso > 0.38 || shw < 0.12 || shw > 0.32) {
          out.poseIssues.push(g.id + ':proportion@' + c);
        }
      }
    });
    out.poseOk = out.poseIssues.length === 0;
    /* 深蹲：站直膝角 / 蹲底膝角 / 髋膝高 / 双手在胸前而非体侧 */
    const sq0 = M.demoPose('squat', 0), sq1 = M.demoPose('squat', 1);
    out.squat = {
      kneeUp: ang(sq0[11], sq0[13], sq0[15], A), kneeDown: ang(sq1[11], sq1[13], sq1[15], A),
      hipKnee: sq1[11].y - sq1[13].y, wristsIn: Math.abs(sq1[9].x - 0.5) < 0.1 && Math.abs(sq1[10].x - 0.5) < 0.1
    };
    /* 俯卧撑：顶/底肘角、身体直线、肩下降、手掌撑地、头在肩前方 */
    const pu0 = M.demoPose('pushup', 0), pu1 = M.demoPose('pushup', 1);
    const mid = (p, i, j) => ({ x: (p[i].x + p[j].x) / 2, y: (p[i].y + p[j].y) / 2 });
    out.pushup = {
      elbowTop: ang(pu0[5], pu0[7], pu0[9], A), elbowBot: ang(pu1[5], pu1[7], pu1[9], A),
      lineTop: ang(mid(pu0, 5, 6), mid(pu0, 11, 12), mid(pu0, 15, 16), A),
      lineBot: ang(mid(pu1, 5, 6), mid(pu1, 11, 12), mid(pu1, 15, 16), A),
      drop: mid(pu1, 5, 6).y - mid(pu0, 5, 6).y,
      handsGround: pu0[9].y > 0.82 && pu0[10].y > 0.82 && pu1[9].y > 0.82 && pu1[10].y > 0.82,
      headAhead: pu0[0].x < pu0[5].x && pu1[0].x < pu1[5].x
    };
    /* 俯卧撑专用横向构图教练 */
    out.frame = { proneOk: M.frameCheck(pu0, 4 / 3, 'pushup'), proneNone: M.frameCheck(null, 4 / 3, 'pushup'), standOk: M.frameCheck(M.demoPose('squat', 0), 4 / 3, 'squat') };
    /* 纯逻辑：远近远 4 循环 */
    const P = M.PROXIMITY, st = P.init(); let t = 0, cnt = 0, perf = 0;
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 8; i++) { t += 80; const r = P.step(0.05, st, t); if (r.count) { cnt++; if (r.quality === 'perfect') perf++; } }
      for (let i = 0; i < 8; i++) { t += 80; const r = P.step(0.95, st, t); if (r.count) { cnt++; if (r.quality === 'perfect') perf++; } }
      for (let i = 0; i < 8; i++) { t += 80; const r = P.step(0.05, st, t); if (r.count) { cnt++; if (r.quality === 'perfect') perf++; } }
    }
    out.proxLogic = { cnt, perf, phase: st.phase, calibrated: st.calibrated };
    /* 抖动不误计 */
    const st2 = P.init(); let t2 = 0, jitter = 0;
    for (let i = 0; i < 60; i++) { t2 += 70; const r = P.step(0.5 + 0.03 * Math.sin(i), st2, t2); if (r.count) jitter++; }
    out.proxJitter = { jitter, calibrated: st2.calibrated };
    /* 校准前提示 */
    const st3 = P.init();
    out.proxCue = P.step(0.5, st3, 100).cue;
    return out;
  });
  check('A 体感引擎 v4.8：14 个项目（新增 4 款轻健身）、俯卧撑与深蹲支持靠近感应',
    eng.version === '4.8' && eng.games.length === 14 && eng.games[9] === 'freeze|定住！木头人舞|freeze' && eng.games[8] === 'pushup|俯卧撑挑战|pushup' && eng.games[10] === 'reach|伸懒腰伸展|reach' && eng.games[11] === 'balance|金鸡独立|balance' && eng.games[12] === 'swing|原地摆臂|swing' && eng.games[13] === 'sway|节拍摇摆|sway' && eng.proxFlags.join(',') === 'squat,pushup', eng.proxFlags);
  check('A 12 个动作规则扫频全部计 3 次、0 丢失（俯卧撑全完美）',
    Object.keys(eng.sweeps).length === 12 && Object.values(eng.sweeps).every(s => s.count === 3 && s.lost === 0) && eng.sweeps.pushup.perfect === 3, eng.sweeps.pushup);
  check('A 全动作 demoPose 人体工学：17 点合法、脚不穿地、躯干与肩宽比例正常', eng.poseOk, eng.poseIssues.slice(0, 4));
  check('A 深蹲姿势：站直膝角 >165°、蹲底 <105°、髋与膝接近同高、双手前平举收在胸前',
    eng.squat.kneeUp > 165 && eng.squat.kneeDown < 105 && Math.abs(eng.squat.hipKnee) < 0.03 && eng.squat.wristsIn, eng.squat);
  check('A 俯卧撑姿势：顶肘 >155°、底肘 70–110°、身体直线 >155°、肩下降 >0.12、手掌撑地、头在肩前',
    eng.pushup.elbowTop > 155 && eng.pushup.elbowBot > 70 && eng.pushup.elbowBot < 110 &&
    eng.pushup.lineTop > 155 && eng.pushup.lineBot > 155 && eng.pushup.drop > 0.12 &&
    eng.pushup.handsGround && eng.pushup.headAhead, eng.pushup);
  check('A 俯卧撑专用横向构图教练（空姿态 / 俯卧已入镜 / 站姿常规判定）',
    eng.frame.proneOk.ok && eng.frame.proneNone.status === 'none' && /俯卧撑/.test(eng.frame.proneNone.text) && eng.frame.standOk.ok, eng.frame);
  check('B PROXIMITY 远近远 4 个循环计 4 次、全完美、回到「远」',
    eng.proxLogic.cnt === 4 && eng.proxLogic.perf === 4 && eng.proxLogic.phase === 'far' && eng.proxLogic.calibrated, eng.proxLogic);
  check('B 光线小幅抖动不误计、校准前给出引导提示',
    eng.proxJitter.jitter === 0 && !eng.proxJitter.calibrated && /靠近|远离|认识远近/.test(eng.proxCue || ''), [eng.proxJitter, eng.proxCue]);

  /* ---------- C 页面 UI ---------- */
  const ui = await page.evaluate(() => ({
    modes: Array.from(document.querySelectorAll('.motion-mode')).map(b => b.dataset.val + ':' + b.textContent.trim()),
    cards: Array.from(document.querySelectorAll('.motion-card')).map(c => c.dataset.motion),
    sub: (document.querySelector('.topbar p') || {}).textContent || '',
    version: (document.querySelector('.foot-note') || {}).textContent || ''
  }));
  check('C 体感方式 4 种（节奏点按已替换为靠近感应）、14 张项目卡、版本号 4.19.0',
    ui.modes.join('|') === 'camera:摄像头骨骼|sensor:手机体感|proximity:靠近感应|demo:角色示范' &&
    ui.cards.length === 14 && ui.cards[9] === 'freeze' && ui.cards[8] === 'pushup' && ui.cards[13] === 'sway' && /4\.19\.0/.test(ui.version), ui.modes);

  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="proximity"]').click(); });
  await sleep(400);
  const proxUi = await page.evaluate(() => ({
    mode: document.getElementById('motion-root').dataset.mode,
    guide: (document.querySelector('.motion-prox-guide') || {}).textContent || '',
    calib: !!document.querySelector('[data-action="motion-calib"]'),
    meter: !!document.getElementById('mo-prox'),
    status: document.getElementById('mo-status').textContent,
    cue: document.getElementById('mo-cue').textContent,
    saved: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionMode,
    pushTag: (document.querySelector('.motion-card[data-motion="pushup"] .mc-rule') || {}).textContent || ''
  }));
  check('C 靠近感应：放好手机引导卡 + 靠近度进度条 + 重新校准按钮 + 文案「不用点屏」+ 存档',
    proxUi.mode === 'proximity' && /远 → 近 → 远/.test(proxUi.guide) && proxUi.calib && proxUi.meter &&
    /不上传|亮度/.test(proxUi.status) && /不用点屏幕|靠近/.test(proxUi.cue) && proxUi.saved === 'proximity' &&
    /靠近感应/.test(proxUi.pushTag), proxUi);

  /* 刷新持久化 */
  await page.goto(ROOT.replace(/#.*$/, '') + '#motion', { waitUntil: 'networkidle2' });
  await sleep(550);
  const reloaded = await page.evaluate(() => document.getElementById('motion-root') && document.getElementById('motion-root').dataset.mode);
  check('C 刷新后仍为靠近感应模式', reloaded === 'proximity', reloaded);

  /* 旧存档 tap 自动迁移 */
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('fitfree.v1') || '{}'); d.motionMode = 'tap'; localStorage.setItem('fitfree.v1', JSON.stringify(d)); });
  await page.goto(ROOT.replace(/#.*$/, '') + '?m=' + Date.now() + '#motion', { waitUntil: 'networkidle2' });
  await sleep(550);
  const migrated = await page.evaluate(() => ({
    mode: document.getElementById('motion-root').dataset.mode,
    saved: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionMode
  }));
  check('C 旧存档 motionMode=tap 自动迁移为 proximity', migrated.mode === 'proximity' && migrated.saved === 'proximity', migrated);

  /* ---------- D 模式流程 ---------- */
  /* stub 摄像头：近距感应只读亮度，不触发真实摄像头权限弹窗 */
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    window.FitMotion.countdown = 0.12;
    document.querySelector('.motion-card[data-motion="pushup"] [data-action="motion-start"]').click();
  });
  await sleep(450);
  const started = await page.evaluate(() => ({
    badge: document.getElementById('mo-badge').textContent,
    meterShown: getComputedStyle(document.getElementById('mo-prox')).display !== 'none',
    running: document.getElementById('motion-root').classList.contains('is-running'),
    active: !!window.FitMotion.active
  }));
  check('D 俯卧撑 + 靠近感应开练：徽标正确、靠近度进度条可见、引擎运行中',
    started.running && started.active && started.meterShown && /靠近感应 · 俯卧撑挑战/.test(started.badge), started);

  const proxFeed = async (v, n, gap) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate((x) => { if (window.FitMotion.active) window.FitMotion.active.injectProximity(x); }, v);
      await sleep(gap || 60);
    }
  };
  await proxFeed(0.05, 8, 60);
  const levels = [];
  for (let k = 0; k < 3; k++) {
    await proxFeed(0.95, 8, 60);
    levels.push(await page.evaluate(() => Number(document.getElementById('mo-prox-fill').style.width.replace('%', '')) || 0));
    await proxFeed(0.05, 8, 60);
  }
  const auto = await page.evaluate(() => ({
    reps: document.getElementById('mo-reps').textContent,
    score: Number(document.getElementById('mo-score').textContent),
    combo: document.getElementById('mo-combo').textContent,
    proxTxt: document.getElementById('mo-prox-txt').textContent,
    cue: document.getElementById('mo-cue').textContent,
    st: window.FitMotion.active && window.FitMotion.active.getState()
  }));
  check('D 远近远 3 循环自动计 3 次（无需点屏）：得分 >0、连击 ×1.5、靠近度 bar 有响应',
    auto.reps === '3' && auto.score > 0 && auto.combo === '×1.5' && auto.st.count === 3 && levels.some(v => v >= 70), { auto, levels });

  /* 点舞台不应额外计数（不再有节奏点按） */
  await page.evaluate(() => { const c = document.getElementById('motion-stage'); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 })); });
  await sleep(150);
  const afterTap = await page.evaluate(() => window.FitMotion.active && window.FitMotion.active.getState().count);
  check('D 点按舞台不再计数（已彻底去掉节奏点按逻辑）', afterTap === 3, afterTap);

  /* 重新校准按钮 */
  await page.evaluate(() => document.querySelector('[data-action="motion-calib"]').click());
  await sleep(200);
  const calib = await page.evaluate(() => ({
    status: document.getElementById('mo-status').textContent,
    txt: document.getElementById('mo-prox-txt').textContent,
    ready: window.FitMotion.active && window.FitMotion.active.getState().proxReady
  }));
  check('D 「重新校准远近」：清零标定状态并给出提示', /已重新校准/.test(calib.status) && !calib.ready && /待校准|学习/.test(calib.txt), calib);

  /* 结算文案 */
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(400);
  const done = await page.evaluate(() => ({
    tag: (document.querySelector('.mr-tag') || {}).textContent,
    hint: (document.querySelector('#mo-result .mr-hint') || {}).textContent,
    reps: (document.querySelector('#mo-result .mr-stats div:nth-child(1) b') || {}).textContent
  }));
  check('D 结算卡标注「训练完成」并说明靠近感应远近远自动计次',
    done.tag === '训练完成' && done.reps === '3' && /靠近感应/.test(done.hint) && /远离 → 靠近 → 远离/.test(done.hint), done);

  /* 角色示范俯卧撑 */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="demo"]').click(); });
  await sleep(350);
  await page.evaluate(() => { window.FitMotion.countdown = 0.1; document.querySelector('.motion-card[data-motion="pushup"] [data-action="motion-start"]').click(); });
  await sleep(2500);
  const demo = await page.evaluate(() => ({
    badge: document.getElementById('mo-badge').textContent,
    reps: Number(document.getElementById('mo-reps').textContent)
  }));
  check('D 角色示范模式：俯卧撑自动演示并计次', /角色示范 · 俯卧撑挑战/.test(demo.badge) && demo.reps >= 2, demo);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(300);

  /* 手机体感峰谷迟滞：连续三次高峰只计 1 次 */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="sensor"]').click(); });
  await sleep(300);
  await page.evaluate(() => { window.FitMotion.countdown = 0.1; document.querySelector('.motion-card[data-motion="squat"] [data-action="motion-start"]').click(); });
  await sleep(450);
  const sensor = await page.evaluate(() => {
    if (typeof window.DeviceMotionEvent === 'undefined') return { skip: true };
    const fire = (z) => { try { window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: 0, z } })); return true; } catch (e) { return false; } };
    if (!fire(0)) return { skip: true };
    for (let k = 0; k < 3; k++) fire(18);   /* 一次摇动的连续三帧高峰 */
    return { skip: false };
  });
  if (sensor.skip) {
    check('D 手机体感峰谷迟滞：当前无头浏览器不支持合成 DeviceMotion，跳过', true, 'skip');
  } else {
    await sleep(350);
    const n = await page.evaluate(() => window.FitMotion.active && window.FitMotion.active.getState().count);
    check('D 手机体感峰谷迟滞：连续三帧高峰只计 1 次（不重复触发）', n === 1, n);
  }
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(300);

  /* ---------- E 移动端与截图 ---------- */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="proximity"]').click(); });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, 'v460-motion-prox-desktop.png') });
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(500);
  const mob = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    guide: !!document.querySelector('.motion-prox-guide'),
    calib: !!document.querySelector('[data-action="motion-calib"]'),
    tabs: document.querySelectorAll('#tabbar .tab-item').length,
    href: location.href, h1: (document.querySelector('.topbar h1') || {}).textContent || ''
  }));
  check('E 移动端 390px：靠近感应引导与进度条无横向溢出、底栏 6 项',
    mob.sw <= mob.cw + 1 && mob.guide && mob.calib && mob.tabs === 6, mob);
  await page.screenshot({ path: path.join(SHOTS, 'v460-motion-prox-mobile.png') });
  /* 俯卧撑角色示范姿势截图（静态预览） */
  await page.evaluate(() => {
    document.querySelector('.motion-mode[data-val="demo"]').click();
  });
  await sleep(300);
  await page.evaluate(() => {
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="pushup"] [data-action="motion-start"]').click();
  });
  await sleep(1900);
  await page.screenshot({ path: path.join(SHOTS, 'v460-pushup-mobile.png') });
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('E 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.19.0 体感与角色示范验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
