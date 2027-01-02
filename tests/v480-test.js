/* v4.20.0 新体感小游戏「定住！木头人舞」端到端验证：
   A 引擎：10 个项目 / FREEZE 4 套造型 / demoPose 人体工学与方向达标
   B FREEZE 纯逻辑：定住计次 / 晃动判失手 / 方向不足不计 / 连击清零
   C 页面：10 张项目卡 / 左右箭头与定住规则文案 / 版本号 4.20.0
   D 模式流程：角色示范自动定住 / 摄像头注入完美造型定住 / 手机体感倾斜保持定住
   E 移动端 390px 无横向溢出、截图、0 控制台错误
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
    const M = window.FitMotion, A = 4 / 3;
    const poses = [0, 1, 2, 3].map(i => M.demoPose('freeze', 1, i));
    const tiltOf = (p) => {
      const shx = (p[5].x + p[6].x) / 2, shy = (p[5].y + p[6].y) / 2;
      const hpx = (p[11].x + p[12].x) / 2, hpy = (p[11].y + p[12].y) / 2;
      return (shx - hpx) * A / Math.max(0.15, hpy - shy) * 0.5;
    };
    return {
      version: M.version,
      games: M.GAMES.map(g => g.id + '|' + g.name + '|' + g.rule),
      freezeGame: M.gameById('freeze'),
      rules: Object.keys(M.RULES).length,
      poses: M.FREEZE.poses,
      tilts: poses.map(tiltOf),
      valid: poses.every(p => p.length === 17 && p.every(k => k.x > 0 && k.x < 1 && k.y > 0 && k.y < 1)),
      armsUp: poses.map(p => p[9].y < p[5].y - 0.15 || p[10].y < p[6].y - 0.15),
      oneArmUp: poses.slice(2).map(p => Math.abs(p[9].y - p[10].y) > 0.15),
      headNearShoulder: poses.every(p => Math.abs(p[0].y - p[5].y) < 0.22),
      feetOnGround: poses.every(p => Math.abs(p[15].y - 0.925) < 0.02 && Math.abs(p[16].y - 0.925) < 0.02)
    };
  });
  check('A 体感引擎 v4.8：14 个项目（含定住！木头人舞与 4 款轻健身），14 条规则',
    eng.version === '4.8' && eng.games.length === 14 && eng.rules === 14 && eng.games[9] === 'freeze|定住！木头人舞|freeze' && eng.games[13] === 'sway|节拍摇摆|sway',
    { v: eng.version, n: eng.games.length, last: eng.games[13] });
  check('A FREEZE 4 套造型：左右双臂高举 / 左右单手过顶，方向交替',
    eng.poses.length === 4 && eng.poses.map(p => p.dir).join(',') === '-1,1,-1,1' &&
    eng.poses.map(p => p.kind).join(',') === 'reach,reach,tilt,tilt', eng.poses.map(p => p.id));
  check('A demoPose 人体工学：17 点合法、倾斜方向正确且达标、至少一手高举过头、头随躯干、双脚踩舞毯',
    eng.valid && eng.tilts.every((t, i) => t * eng.poses[i].dir > 0.032) &&
    eng.armsUp.every(Boolean) && eng.oneArmUp.every(Boolean) && eng.headNearShoulder && eng.feetOnGround,
    { tilts: eng.tilts.map(t => Math.round(t * 1000) / 1000), armsUp: eng.armsUp, oneArmUp: eng.oneArmUp });

  /* ---------- B FREEZE 纯逻辑 ---------- */
  const logic = await page.evaluate(() => {
    const F = window.FitMotion.FREEZE;
    /* 4 轮完美定住：pose 1300ms + hold 2600ms，每 60ms 一帧稳定输入 */
    const st = F.init(); let t = 1000, count = 0, perfect = 0, miss = 0;
    for (let i = 0; i < 4 * 70; i++) {
      t += 60;
      const target = F.target(st);
      const r = F.advance(st, t, target.dir * 0.18, 0.002);
      if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; }
      if (r.miss) miss++;
    }
    /* 晃动判失手：方向达标但漂移 0.16 > 0.095 */
    const st2 = F.init(); let t2 = 1000, c2 = 0, m2 = 0;
    for (let i = 0; i < 140; i++) {
      t2 += 60;
      const target = F.target(st2);
      const r = F.advance(st2, t2, target.dir * 0.18, st2.stage === 'hold' ? 0.16 : 0);
      if (r.count) c2 += r.count;
      if (r.miss) m2++;
    }
    /* 方向相反：不晃动也不计次 */
    const st3 = F.init(); let t3 = 1000, c3 = 0, m3 = 0;
    for (let i = 0; i < 140; i++) {
      t3 += 60;
      const target = F.target(st3);
      const r = F.advance(st3, t3, -target.dir * 0.18, 0.002);
      if (r.count) c3 += r.count;
      if (r.miss) m3++;
    }
    return { count, perfect, miss, c2, m2, c3, m3, poseMs: F.poseMs, holdMs: F.holdMs, driftMax: F.driftMax };
  });
  check('B 稳定摆好造型：4 轮全部定住并记完美、无失手',
    logic.count === 4 && logic.perfect === 4 && logic.miss === 0, logic);
  check('B 晃动超阈值：判失手重来且不计数', logic.c2 === 0 && logic.m2 >= 2, { c: logic.c2, m: logic.m2 });
  check('B 倾斜方向相反：不计次并提示重新摆造型', logic.c3 === 0 && logic.m3 >= 2, { c: logic.c3, m: logic.m3 });

  /* ---------- C 页面 ---------- */
  const ui = await page.evaluate(() => ({
    cards: Array.from(document.querySelectorAll('.motion-card')).map(c => c.dataset.motion),
    freezeRule: (document.querySelector('.motion-card[data-motion="freeze"] .mc-rule') || {}).textContent || '',
    freezeDesc: (document.querySelector('.motion-card[data-motion="freeze"] .mc-desc') || {}).textContent || '',
    modes: Array.from(document.querySelectorAll('.motion-mode')).map(b => b.dataset.val),
    version: window.__APP_VERSION || (document.body.textContent.match(/4\.20\.0/) || [])[0] || '',
    hasFreezeTitle: !!window.FitMotion.gameById('freeze')
  }));
  check('C 体感页 14 张项目卡（含定住！木头人舞与 4 款轻健身）、4 种体感方式、版本 4.20.0',
    ui.cards.length === 14 && ui.cards[9] === 'freeze' && ui.cards[13] === 'sway' && ui.modes.join(',') === 'camera,sensor,proximity,demo' &&
    /4\.20\.0/.test(ui.version || '') ,
    { n: ui.cards.length, last: ui.cards[9], modes: ui.modes, ver: ui.version });
  check('C 新项目卡写明左右箭头摆造型与定住规则',
    /摆造型/.test(ui.freezeRule) && /定住/.test(ui.freezeRule) && /箭头/.test(ui.freezeDesc),
    { rule: ui.freezeRule, desc: ui.freezeDesc.slice(0, 60) });

  /* ---------- D1 角色示范自动定住 ---------- */
  await page.evaluate(() => {
    document.querySelector('.motion-mode[data-val="demo"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="freeze"] [data-action="motion-start"]').click();
  });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, 'v480-freeze-desktop.png') });
  await sleep(8100);   /* 1 轮 3.9s，2 轮约 7.8s */
  const demoRes = await page.evaluate(() => {
    const s = window.FitMotion.active ? window.FitMotion.active.getState() : null;
    return { count: s ? s.count : -1, perfect: s ? s.perfect : -1, fzIdx: s ? s.fzIdx : -1 };
  });
  check('D 角色示范：自动按左右箭头摆造型并定住 ≥2 次',
    demoRes.count >= 2 && demoRes.perfect >= 2, demoRes);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  /* ---------- D2 摄像头模式：注入完美造型定住 ---------- */
  await page.evaluate(() => {
    /* 无头环境无摄像头：挂起 getUserMedia，让 session 保持活跃以注入骨骼姿态 */
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    document.querySelector('.motion-mode[data-val="camera"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="freeze"] [data-action="motion-start"]').click();
  });
  await sleep(500);
  const cam = await page.evaluate(async () => {
    const F = window.FitMotion;
    const act = F.active;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    /* 注入摄像头姿态，直接驱动 RULES.freeze.step；用状态机目标方向生成对应完美 pose */
    for (let i = 0; i < 70; i++) {
      const st = act.getState();
      const idx = st.fzIdx || 0;
      act.injectPose(F.demoPose('freeze', 1, idx));
      await sleep(60);
    }
    const s = act.getState();
    return { count: s.count, perfect: s.perfect, score: s.score, fzInfo: s.fzInfo };
  });
  check('D 摄像头骨骼：注入对应造型保持不晃，1 轮定住计 1 次',
    cam.count >= 1 && cam.perfect >= 1 && cam.score > 0,
    { count: cam.count, perfect: cam.perfect, score: cam.score, stage: cam.fzInfo && cam.fzInfo.stage });

  /* ---------- D3 手机体感：倾斜并保持 ---------- */
  await page.evaluate(() => {
    if (window.FitMotion.active) window.FitMotion.active.stop();
    document.querySelector('.motion-mode[data-val="sensor"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="freeze"] [data-action="motion-start"]').click();
  });
  await sleep(450);
  const sensor = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    for (let i = 0; i < 70; i++) {
      const s = window.FitMotion.active.getState();
      const dir = (s.fzInfo && s.fzInfo.dir) || -1;
      window.dispatchEvent(new DeviceMotionEvent('devicemotion', {
        accelerationIncludingGravity: { x: dir * 4.5, y: 0, z: 8.5 }
      }));
      await sleep(60);
    }
    const s = window.FitMotion.active.getState();
    return { count: s.count, perfect: s.perfect, score: s.score, fzIdx: s.fzIdx };
  });
  check('D 手机体感：朝箭头方向倾斜手机并保持不动，自动定住计次',
    sensor.count >= 1 && sensor.score > 0, sensor);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  /* ---------- E 移动端 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(450);
  await page.evaluate(() => {
    document.querySelector('.motion-mode[data-val="demo"]').click();
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="freeze"] [data-action="motion-start"]').click();
  });
  await sleep(2400);
  const mob = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    cards: document.querySelectorAll('.motion-card').length,
    tabs: document.querySelectorAll('#tabbar .tab-item').length,
    phase: window.FitMotion.active ? window.FitMotion.active.getState().phase : ''
  }));
  check('E 移动端 390px：14 张项目卡与定住舞台无横向溢出、底栏 6 项',
    mob.sw <= mob.cw + 1 && mob.cards === 14 && mob.tabs === 6, mob);
  await page.screenshot({ path: path.join(SHOTS, 'v480-freeze-mobile.png') });
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(250);

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('E 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.20.0 定住！木头人舞验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
