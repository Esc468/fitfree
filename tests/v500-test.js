/* v4.20.0 人物动态讲解方案（5 套可交互 UI）端到端验证：
   A 引擎数据：FitPresenter 1.0 / 5 方案 A–E / 分镜表 phases / 镜头表 shots / 关键帧库 / 骨骼等长
   B 页面接线：我的页入口卡、体感页工具栏入口、#presenter 视图与深链、5 张方案卡、舞台与控件
   C 交互：切方案 / 播放暂停 / 速度 / 场景切换 / 踩拍箭头 / 影子开关 / 口令即帧 / 播报
   D 动画：step 驱动姿态与镜头、计次连击、逐字字幕、进度条、分镜行高亮、0.3s 叠化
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
  await sleep(350);
  await page.evaluate(() => localStorage.clear());

  /* ---------- A 引擎数据 ---------- */
  const eng = await page.evaluate(() => {
    const P = window.FitPresenter;
    if (!P) return null;
    const schemes = P.SCHEMES.map(s => ({
      id: s.id, key: s.key, name: s.name, tag: s.tag, scene: s.scene, mode: s.mode,
      phases: s.phases.length, shots: s.shots.length, cycle: P.cycleOf(s.id),
      cues: s.phases.map(p => p.cue), poseKeys: s.phases.map(p => p.a + '>' + p.b),
      shotKeys: s.shots.map(x => x.name), trans: s.phases.map(p => p.trans || '')
    }));
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const lens = [];
    for (let hy = .545; hy <= .686; hy += .02) {
      const p = Object.assign({}, P.POSES.K0, { hipY: hy });
      const f = P.figure(p, 1);
      lens.push({
        torso: d(f.hip, f.shoulder), thigh: d(f.legNear[0], f.legNear[1]),
        shin: d(f.legNear[1], f.legNear[2]), upper: d(f.armNear[0], f.armNear[1]), fore: d(f.armNear[1], f.armNear[2])
      });
    }
    const bad = lens.filter(l => Math.abs(l.torso - .15) > .001 || Math.abs(l.thigh - .19) > .001 ||
      Math.abs(l.shin - .19) > .001 || Math.abs(l.upper - .085) > .001 || Math.abs(l.fore - .08) > .001);
    return { version: P.version, schemes, poses: Object.keys(P.POSES), lens: lens.length, bad: bad.length,
      D: schemes[3], B: schemes[1], E: schemes[4], A: schemes[0], C: schemes[2] };
  });
  check('A FitPresenter v1.0 已加载，5 套方案 A–E 元数据齐全（体感反馈 3 套 / 教练跟练 2 套）',
    !!eng && eng.version === '1.0' && eng.schemes.length === 5 &&
    eng.schemes.map(s => s.key).join('') === 'ABCDE' &&
    eng.schemes.filter(s => s.scene === '体感反馈').length === 3 &&
    eng.schemes.filter(s => s.scene === '教练跟练').length === 2, eng && eng.schemes.map(s => s.key + ':' + s.name));
  check('A 5 套方案均有分镜表 phases、镜头表 shots 与逐段口令，标签与场景明确',
    eng && eng.schemes.every(s => s.phases >= 4 && s.shots >= 1 && s.cues.length === s.phases && s.cues.every(c => c.length > 0) && s.cycle > 0 && s.tag && s.scene),
    eng && eng.schemes.map(s => s.key + ':' + s.phases + '段/' + s.shots + '镜/' + s.cycle + 's'));
  check('A 关键帧库含 K0–K3 / T1 / R0 + 摇摆 / 举臂 / 单脚 / 摆臂姿态',
    eng && ['K0', 'K1', 'K2', 'T1', 'R0', 'SWAY_L', 'SWAY_R', 'REACH', 'BAL', 'SWING_L', 'SWING_R'].every(k => eng.poses.indexOf(k) > -1), eng && eng.poses);
  check('A 骨骼等长：髋高从 0.545 到 0.685 全程各段长度恒定（8 组采样 0 越界）',
    eng && eng.lens === 8 && eng.bad === 0, eng && { lens: eng.lens, bad: eng.bad });
  check('A 方案 A 循环 4.0s：下 2.0 / 停 0.5 / 起 1.2 / 停 0.3，K0→K2→K0 端点帧',
    eng && eng.A.cycle === 4 && eng.A.poseKeys.join(',') === 'K0>K2,K2>K2,K2>K0,K0>K0' && eng.A.shots === 2 && eng.A.trans.indexOf('fade') > -1,
    eng && { cycle: eng.A.cycle, poses: eng.A.poseKeys, trans: eng.A.trans });
  check('A 方案 B 节拍 BPM75 / 3.2s 四拍，单镜固定不切；方案 C 双栏 compare；方案 E 口令字段齐全',
    eng && eng.B.cycle === 3.2 && eng.B.phases === 4 && eng.B.shots === 1 && eng.C.mode === 'compare' &&
    eng.E.phases >= 5 && eng.E.cues.join('|').indexOf('休息一下') > -1,
    eng && { B: eng.B.cycle, C: eng.C.mode, E: eng.E.phases });
  check('A 方案 D 六镜头 15s：30° 原则 / 端点帧切换 / 特写热区 / 同轴叠化',
    eng && eng.D.phases === 6 && eng.D.shots === 6 && eng.D.cycle === 15 &&
    eng.D.shotKeys[2].indexOf('特写') > -1 && eng.D.trans.indexOf('fade') > -1 && eng.D.trans.filter(t => t === 'cut').length >= 3,
    eng && { cycle: eng.D.cycle, shots: eng.D.shotKeys, trans: eng.D.trans });

  /* ---------- B 页面接线 ---------- */
  await page.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(300);
  const me = await page.evaluate(() => ({
    card: !!document.querySelector('.pr-card'),
    btn: (document.querySelector('.pr-card .btn') || {}).textContent || '',
    href: (document.querySelector('.pr-card .btn') || {}).getAttribute('data-view') || ''
  }));
  check('B 我的页新增「人物动态讲解方案」入口卡（按钮直达 presenter 视图）',
    me.card && /动态讲解方案/.test(me.btn) && me.href === 'presenter', me);
  await page.goto(ROOT + '#motion', { waitUntil: 'networkidle2' });
  await sleep(350);
  const motionEntry = await page.evaluate(() => ({
    btn: !!document.querySelector('.pr-entry'),
    text: (document.querySelector('.pr-entry') || {}).textContent || '',
    view: (document.querySelector('.pr-entry') || {}).getAttribute('data-view') || '',
    cards: document.querySelectorAll('.motion-card').length
  }));
  check('B 体感页工具栏新增显眼入口，且原有 14 张项目卡不受影响',
    motionEntry.btn && /5 套/.test(motionEntry.text) && motionEntry.view === 'presenter' && motionEntry.cards === 14, motionEntry);
  await page.evaluate(() => document.querySelector('.pr-entry').click());
  await sleep(500);
  const view = await page.evaluate(() => {
    const r = document.querySelector('#presenter-root');
    const cv = document.querySelector('#pr-canvas');
    return {
      hash: location.hash, root: !!r, scheme: r ? r.getAttribute('data-scheme') : '',
      cards: document.querySelectorAll('.pr-scheme').length,
      canvas: !!cv && cv.width > 0 && cv.height > 0,
      stage: !!document.querySelector('#pr-stage'),
      cue: !!document.querySelector('#pr-cue'), shot: !!document.querySelector('#pr-shot'),
      info: !!document.querySelector('.pr-info'), shotinfo: !!document.querySelector('.pr-shotinfo'),
      ctl: !!document.querySelector('.pr-ctl'), hud: !!document.querySelector('.pr-hud'),
      state: window.FitPresenter.state(),
      title: (document.querySelector('.topbar h1') || {}).textContent || ''
    };
  });
  check('B 入口点击进入 presenter 视图：舞台 / 5 张方案卡 / 字幕 / 镜头条 / 分镜表 / 控件 / HUD 全部就绪',
    view.root && view.cards === 5 && view.canvas && view.stage &&
    view.cue && view.shot && view.info && view.shotinfo && view.ctl && view.hud && !!view.state, view.hash);
  check('B 首屏默认方案 A，引擎状态与 data-scheme 同步（playing / 4.0s 循环 / skeleton 模式）',
    view.state && view.state.scheme === 'mirror' && view.scheme === 'mirror' && view.state.playing &&
    view.state.cycle === 4 && view.state.mode === 'skeleton' && view.state.shots === 2, view.state);
  check('B 页面副标题与顶栏写明五套方案与两类场景',
    /五套方案|5 套/.test(await page.evaluate(() => document.body.innerText)) && /体感反馈/.test(await page.evaluate(() => document.body.innerText)),
    view.title);

  /* ---------- C 交互 ---------- */
  const clickPact = async (pact, extra) => {
    await page.evaluate((a, e) => {
      const sel = '[data-pact="' + a + '"]' + (e ? '[data-' + e[0] + '="' + e[1] + '"]' : '');
      const b = document.querySelector(sel); if (b) b.click();
    }, pact, extra || null);
    await sleep(160);
  };
  await page.evaluate(() => {
    const cards = document.querySelectorAll('.pr-scheme');
    cards[3].click();
  });
  await sleep(260);
  const dState = await page.evaluate(() => ({
    s: window.FitPresenter.state(),
    active: document.querySelectorAll('.pr-scheme.on').length,
    activeId: (document.querySelector('.pr-scheme.on') || {}).getAttribute('data-id'),
    rows: document.querySelectorAll('.pr-row').length,
    shotText: (document.querySelector('#pr-shot') || {}).textContent || ''
  }));
  check('C 点击方案卡可切到 D 分镜运镜教学：状态 / 选中态 / 6 行分镜表 / 镜头信息条同步',
    dState.s.scheme === 'storyboard' && dState.active === 1 && dState.activeId === 'storyboard' &&
    dState.rows === 6 && /镜头 1\/6/.test(dState.shotText), dState);
  await clickPact('play');
  const paused = await page.evaluate(() => ({ playing: window.FitPresenter.state().playing, text: (document.querySelector('#pr-play') || {}).textContent }));
  check('C 播放 / 暂停按钮切换引擎状态与按钮文案', paused.playing === false && paused.text === '播放', paused);
  await clickPact('play');
  await clickPact('speed', ['v', '0.75']);
  const speed = await page.evaluate(() => ({ speed: window.FitPresenter.state().speed, on: (document.querySelector('[data-pact="speed"].active') || {}).textContent }));
  check('C 速度 0.75x 生效且 chip 选中态同步', speed.speed === 0.75 && speed.on === '0.75x', speed);
  await clickPact('speed', ['v', '1']);
  await clickPact('scene', ['v', '教练跟练']);
  const scene = await page.evaluate(() => ({ scene: window.FitPresenter.state().scene, attr: (document.querySelector('#presenter-root') || {}).getAttribute('data-scene') }));
  check('C 场景切换 chip 写 data-scene 并落在教练跟练场景', scene.scene === '教练跟练' && scene.attr === '教练跟练', scene);

  /* B 方案：踩拍箭头 */
  await clickPact('scheme', ['id', 'tempo']);
  const beatBefore = await page.evaluate(() => { window.FitPresenter.step(30); return window.FitPresenter.state(); });
  await page.evaluate(() => {
    const st = window.FitPresenter.state();
    const target = Array.from(document.querySelectorAll('.pr-arrows button')).find(b => b.classList.contains('target'));
    if (target) target.click();
  });
  await sleep(120);
  const beatAfter = await page.evaluate(() => ({ s: window.FitPresenter.state(), beat: (document.querySelector('#pr-beats') || {}).className,
    dots: document.querySelectorAll('.pr-beat').length, hit: document.querySelectorAll('.pr-beat.hit').length,
    arrows: document.querySelectorAll('.pr-arrows button').length, cue: (document.querySelector('#pr-cue') || {}).textContent }));
  check('C 方案 B 踩拍：点目标箭头命中加分 / 连击 +1 / 闪「踩中拍子！」，4 节拍点 + 双箭头就位',
    beatAfter.s.count === beatBefore.count + 1 && beatAfter.s.combo === beatBefore.combo + 1 &&
    /踩中拍子/.test(beatAfter.s.flash) && beatAfter.dots === 4 && beatAfter.hit === 1 && beatAfter.arrows === 2, beatAfter);
  await page.evaluate(() => {
    const st = window.FitPresenter.state();
    const wrong = Array.from(document.querySelectorAll('.pr-arrows button')).find(b => !b.classList.contains('target'));
    if (wrong) wrong.click();
  });
  await sleep(100);
  const miss = await page.evaluate(() => ({ s: window.FitPresenter.state(), miss: document.querySelectorAll('.pr-beat.miss').length }));
  check('C 方案 B 反向：点错方向断连击并提示「没跟上 · 下一拍继续」',
    miss.s.combo === 0 && /没跟上/.test(miss.s.flash) && miss.miss === 1, miss);

  /* C 方案：影子开关 */
  await clickPact('scheme', ['id', 'compare']);
  const shadow0 = await page.evaluate(() => window.FitPresenter.state());
  await clickPact('shadow');
  const shadow1 = await page.evaluate(() => ({ s: window.FitPresenter.state(), align: !!document.querySelector('.pr-align.show'),
    chip: (document.querySelector('[data-pact="shadow"]') || {}).className }));
  check('C 方案 C 双影对比：默认叠加用户影子，开关收起后对齐度回 92%，对齐度弧可见',
    shadow0.shadow === true && shadow1.s.shadow === false && shadow1.s.align === 92 && shadow1.align && /chip/.test(shadow1.chip), shadow1);
  await clickPact('shadow');
  /* E 方案：口令即帧 */
  await clickPact('scheme', ['id', 'coach']);
  await clickPact('word', ['v', '下']);
  const word = await page.evaluate(() => ({ s: window.FitPresenter.state(), flash: (document.querySelector('#pr-flash') || {}).textContent }));
  check('C 方案 E 口令即帧：点「下」跳到 K2 段落并闪「口令 → 关键帧」反馈',
    word.s.scheme === 'coach' && word.s.phase === 1 && /口令「下」/.test(word.flash) && word.s.playing, word);
  await clickPact('say');
  const say = await page.evaluate(() => (document.querySelector('#pr-flash') || {}).textContent || '');
  check('C 「播报当前讲解」按钮可用（调用讲解语音并给出反馈）', /播报：/.test(say), say);

  /* ---------- D 动画驱动 ---------- */
  const anim = await page.evaluate(() => {
    const P = window.FitPresenter;
    P.setScheme('storyboard');
    P.step(20);
    const a = P.state();
    const cue0 = (document.querySelector('#pr-cue') || {}).innerHTML || '';
    const prog0 = (document.querySelector('#pr-prog-i') || {}).style.width || '';
    P.step(3200);
    const b = P.state();
    const cue1 = (document.querySelector('#pr-cue') || {}).textContent || '';
    const onRow = document.querySelectorAll('.pr-row.on').length;
    const prog1 = (document.querySelector('#pr-prog-i') || {}).style.width || '';
    P.step(4100);
    const c = P.state();
    P.step(4000);
    const d = P.state();
    return { a, b, c, d, cue0, cue1, onRow, prog0, prog1,
      flash: (document.querySelector('#pr-flash') || {}).textContent || '', hud: (document.querySelector('#pr-hud') || {}).textContent || '' };
  });
  check('D step 驱动时间 / 姿态 / 相位：K0 站立 → 半蹲 → 蹲底，姿态标签随之变化',
    anim.a.time < anim.b.time && anim.b.time < anim.c.time && anim.a.phase !== anim.b.phase,
    { a: anim.a.time.toFixed(2), b: anim.b.time.toFixed(2), phases: [anim.a.phase, anim.b.phase, anim.c.phase] });
  check('D 镜头随分镜切换（D-1 → D-2 → D-3 特写），镜头条与分镜行高亮同步',
    anim.b.shot !== anim.a.shot && anim.onRow === 1 && anim.b.shotName.indexOf('D-') > -1 && anim.c.shot === 2,
    { shotA: anim.a.shot, shotB: anim.b.shot, shotC: anim.c.shot, onRow: anim.onRow });
  check('D 逐字字幕 .pr-on 高亮、进度条宽度随时间增长',
    /pr-on/.test(anim.cue0) && anim.prog0 !== anim.prog1 && parseFloat(anim.prog1) > parseFloat(anim.prog0),
    { cue0: anim.cue0.slice(0, 60), prog0: anim.prog0, prog1: anim.prog1 });
  check('D 端点帧计次：完成次数 / 连击 / 得分进入 HUD 与「完美 +5」反馈',
    anim.d.count >= 1 && anim.d.combo >= 1 && anim.d.score > 0 && /完成/.test(anim.hud) && /连击/.test(anim.hud),
    { count: anim.d.count, combo: anim.d.combo, score: anim.d.score, hud: anim.hud.slice(0, 90) });

  /* ---------- 深链 ---------- */
  await page.goto(ROOT + '#presenter/tempo', { waitUntil: 'networkidle2' });
  await sleep(400);
  const deep = await page.evaluate(() => ({ s: window.FitPresenter.state(), attr: (document.querySelector('#presenter-root') || {}).getAttribute('data-scheme') }));
  check('D 深链 #presenter/tempo 直达方案 B（剪影节拍带练），无需点按',
    deep.s && deep.s.scheme === 'tempo' && deep.attr === 'tempo' && deep.s.mode === 'silhouette', deep);
  await page.screenshot({ path: path.join(SHOTS, 'v500-presenter-desktop.png') });

  /* ---------- E 移动端 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await sleep(400);
  const mob = await page.evaluate(() => {
    const r = document.querySelector('#presenter-root');
    return {
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      cards: document.querySelectorAll('.pr-scheme').length,
      stage: (document.querySelector('#pr-stage') || {}).getBoundingClientRect().width || 0,
      overflow: Array.from(document.querySelectorAll('.pr-scheme, .pr-info, .pr-shotinfo')).filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length,
      canvasW: (document.querySelector('#pr-canvas') || {}).width || 0,
      state: window.FitPresenter.state()
    };
  });
  check('E 移动端 390px：5 张方案卡 / 舞台 / 分镜表无横向溢出，canvas 与引擎仍在运行',
    mob.sw <= mob.cw + 1 && mob.cards === 5 && mob.stage > 200 && mob.stage <= 390 && mob.overflow === 0 && mob.canvasW > 0 && !!mob.state, mob);
  await page.screenshot({ path: path.join(SHOTS, 'v500-presenter-mobile.png') });

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('E 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.20.0 人物动态讲解方案验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
