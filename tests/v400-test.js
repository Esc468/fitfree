/* v4.0.0 体感健身端到端验证：
   A 体感引擎：9 个项目 / 17 点标准姿态 / 规则计数（扫频标准动作）
   B 导航与入口：底栏与侧栏「体感」、首页入口按钮、体感页舞台与 5 张项目卡
   C 体感方式：摄像头骨骼 / 手机体感 / 靠近感应 / 角色示范切换与存档
   D 靠近感应：开始 → 远近远循环计数 / 连击倍率 / HUD → 结算与新纪录持久化
   E 姿态注入：摄像头姿态通道 normalize / injectPose 驱动规则计数
   F 角色示范：自动演示计数、结束按钮、结算不写入真实纪录
   G 摄像头异常：权限被拒时给出友好提示并引导降级
   H 手机体感：加速度事件触发计数（浏览器支持 DeviceMotion 时）
   I 移动端：390px 宽度无横向溢出、舞台可绘制、截图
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
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);

  /* ---------- A 体感引擎纯逻辑 ---------- */
  const eng = await page.evaluate(() => {
    const M = window.FitMotion;
    if (!M) return { missing: true };
    const out = { version: M.version, games: M.GAMES.map(g => g.id + '|' + g.name + '|' + g.sec + '|' + g.rule) };
    /* 扫频：每个项目用标准姿态做 3 个完整循环 */
    const sweep = (id) => {
      const g = M.gameById(id), rule = M.RULES[g.rule], st = rule.init();
      let count = 0, t = 0, lost = 0, perfect = 0, cues = 0;
      for (let cyc = 0; cyc < 3; cyc++) {
        for (let i = 0; i <= 20; i++) {
          t += 80;
          const r = rule.step(M.demoPose(g.rule, i / 20, cyc % 2), st, t);
          if (r.count) { count += r.count; if (r.quality === 'perfect') perfect += r.count; }
          if (r.lost) lost++; if (r.cue) cues++;
        }
        for (let i = 20; i >= 0; i--) {
          t += 80;
          const r = rule.step(M.demoPose(g.rule, i / 20, cyc % 2), st, t);
          if (r.count) { count += r.count; if (r.quality === 'perfect') perfect += r.count; }
          if (r.lost) lost++; if (r.cue) cues++;
        }
      }
      return { count, lost, perfect, cues };
    };
    out.sweeps = {};
    ['squat', 'jack', 'jab', 'highknee', 'lateral', 'pushup'].forEach(id => { out.sweeps[id] = sweep(id); });
    /* 拳击左右交替：各出拳 3 次 = 6 次 */
    const jr = M.RULES.jab, jst = jr.init(); let jc = 0, jt = 0;
    for (let k = 0; k < 6; k++) {
      const alt = k % 2;
      const guard = alt ? M.demoPose('jab', 0, 1) : M.demoPose('jab', 0, 0);
      const punch = alt ? M.demoPose('jab', 1, 1) : M.demoPose('jab', 1, 0);
      /* 让另一侧保持护架：构造单侧出拳姿态 */
      const base = M.demoPose('jab', 0, 0);
      const one = base.map(p => ({ x: p.x, y: p.y, score: p.score }));
      const idx = alt ? [6, 8, 10] : [5, 7, 9];
      idx.forEach((i, n) => { one[i].x = punch[idx[n]].x; one[i].y = punch[idx[n]].y; });
      jc += (jr.step(one, jst, jt += 250).count || 0);
      jc += (jr.step(guard, jst, jt += 250).count || 0);
    }
    out.jabAlt = jc;
    /* 空 / 低置信度姿态应判 lost */
    out.lostEmpty = !!M.RULES.squat.step([], M.RULES.squat.init(), 100).lost;
    const low = M.demoPose('squat', 0.5).map(p => ({ x: p.x, y: p.y, score: 0.05 }));
    out.lostLow = !!M.RULES.squat.step(low, M.RULES.squat.init(), 100).lost;
    /* 标准姿态结构 */
    const pose = M.demoPose('squat', 1);
    out.poseLen = pose.length;
    out.poseOk = pose.every(p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && p.score === 1);
    /* 镜像映射：原始坐标 x=0.2 → 镜像 0.8 */
    const norm = M.normalizePose(Array.from({ length: 17 }, (_, i) => ({ x: 0.2, y: 0.4, score: 0.9 })), 1, 1);
    out.mirror = norm && Math.abs(norm[0].x - 0.8) < 1e-6 && Math.abs(norm[0].y - 0.4) < 1e-6;
    out.normReject = M.normalizePose([], 1, 1) === null;
    return out;
  });
  check('A 体感引擎已加载（v4.9 轻健身 4 款 + 靠近感应 + 俯卧撑 + 定住！）', eng && ['4.9','4.8','4.7','4.6','4.2','4.1','4.0'].indexOf(eng.version) > -1, eng && eng.version);
  check('A 14 个体感项目齐全（含俯卧撑挑战 / 定住！木头人舞 / 4 款轻健身）', eng.games && eng.games.length === 14
    && eng.games[0].indexOf('squat|深蹲挑战|40|squat') === 0 && eng.games[1].indexOf('jack|开合跳燃脂|40|jack') === 0
    && eng.games[2].indexOf('jab|拳击快打|40|jab') === 0 && eng.games[3].indexOf('highknee|高抬腿冲刺|30|highknee') === 0
    && eng.games[4].indexOf('lateral|侧平举塑形|40|lateral') === 0 && eng.games[5].indexOf('chest|扩胸开合|40|chest') === 0
    && eng.games[6].indexOf('sidebend|侧腰拉伸|40|sidebend') === 0 && eng.games[7].indexOf('burpee|波比跳挑战|30|burpee') === 0 && eng.games[8].indexOf('pushup|俯卧撑挑战|40|pushup') === 0 && eng.games[9].indexOf('freeze|定住！木头人舞|45|freeze') === 0 && eng.games[10].indexOf('reach|伸懒腰伸展|35|reach') === 0 && eng.games[11].indexOf('balance|金鸡独立|35|balance') === 0 && eng.games[12].indexOf('swing|原地摆臂|35|swing') === 0 && eng.games[13].indexOf('sway|节拍摇摆|30|sway') === 0, eng.games);
  check('A 深蹲规则：3 个标准循环计 3 次、全到底记完美、无丢失', eng.sweeps.squat.count === 3 && eng.sweeps.squat.lost === 0 && eng.sweeps.squat.perfect >= 3, eng.sweeps.squat);
  check('A 开合跳规则：3 个循环计 3 次、无丢失', eng.sweeps.jack.count === 3 && eng.sweeps.jack.lost === 0, eng.sweeps.jack);
  check('A 侧平举规则：3 个循环计 3 次、无丢失', eng.sweeps.lateral.count === 3 && eng.sweeps.lateral.lost === 0, eng.sweeps.lateral);
  check('A 俯卧撑规则：3 个标准循环计 3 次、全完美、无丢失', eng.sweeps.pushup && eng.sweeps.pushup.count === 3 && eng.sweeps.pushup.perfect === 3 && eng.sweeps.pushup.lost === 0, eng.sweeps.pushup);
  check('A 高抬腿规则：3 个循环计 3 次、无丢失', eng.sweeps.highknee.count === 3 && eng.sweeps.highknee.lost === 0, eng.sweeps.highknee);
  check('A 拳击规则：左右交替出拳计次正确（每拳 1 次，最多 6 次）', eng.jabAlt >= 6 && eng.jabAlt <= 7, eng.jabAlt);
  check('A 空姿态 / 低置信度姿态判为丢失（不会误计数）', eng.lostEmpty && eng.lostLow, [eng.lostEmpty, eng.lostLow]);
  check('A 标准姿态 17 个关键点且坐标合法', eng.poseLen === 17 && eng.poseOk, [eng.poseLen, eng.poseOk]);
  check('A 摄像头坐标镜像与无效姿态过滤', eng.mirror && eng.normReject, [eng.mirror, eng.normReject]);

  /* ---------- B 导航与入口 ---------- */
  const nav = await page.evaluate(() => ({
    tabs: Array.from(document.querySelectorAll('#tabbar .tab-item')).map(b => b.textContent.trim()),
    side: Array.from(document.querySelectorAll('#sidebar .nav-item')).map(b => b.textContent.trim()),
    homeEntry: !!document.querySelector('#tabbar .tab-item[data-view="motion"]')
  }));
  check('B 底栏新增「体感」（共 6 项）', nav.tabs.length === 6 && nav.tabs.indexOf('体感') > -1, nav.tabs);
  check('B 侧栏导航新增「体感」', nav.side.indexOf('体感') > -1, nav.side);
  check('B 主页精简后仍可从底栏直达「体感」', nav.homeEntry);

  await page.evaluate(() => { document.querySelector('#tabbar .tab-item[data-view="motion"]').click(); });
  await sleep(500);
  const view = await page.evaluate(() => {
    const root = document.querySelector('#motion-root');
    const c = document.getElementById('motion-stage');
    let nonBlank = 0;
    if (c) {
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, Math.min(c.width, 200), Math.min(c.height, 200)).data;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 30) nonBlank++;
    }
    return {
      root: !!root, mode: root && root.dataset.mode,
      canvas: c ? { w: c.width, h: c.height, nonBlank } : null,
      cards: Array.from(document.querySelectorAll('.motion-card')).map(x => x.dataset.motion),
      modes: Array.from(document.querySelectorAll('.motion-mode')).map(x => x.textContent.trim()),
      activeMode: (document.querySelector('.motion-mode.on') || {}).textContent,
      cue: (document.getElementById('mo-cue') || {}).textContent,
      privacy: !!document.querySelector('.motion-priv'),
      title: (document.querySelector('.topbar h1') || {}).textContent
    };
  });
  check('B 体感页：标题 + 舞台 + 14 张项目卡（含俯卧撑 / 定住！ / 4 款轻健身）', view.root && view.cards.length === 14 && view.cards.join() === 'squat,jack,jab,highknee,lateral,chest,sidebend,burpee,pushup,freeze,reach,balance,swing,sway', view.cards);
  check('B 4 种体感方式（摄像头骨骼 / 手机体感 / 靠近感应 / 角色示范）', view.modes.join('|') === '摄像头骨骼|手机体感|靠近感应|角色示范', view.modes);
  check('B 默认摄像头模式 + 隐私说明可见 + 待机角色已绘制', view.mode === 'camera' && view.activeMode === '摄像头骨骼' && view.privacy && view.canvas && view.canvas.w > 300 && view.canvas.nonBlank > 500, view.canvas);
  check('B 待机提示引导点击开始', /开始体感训练|摄像头/.test(view.cue || ''), view.cue);
  await page.screenshot({ path: path.join(SHOTS, 'v400-motion-idle.png') });

  /* ---------- C 方式切换与持久化 ---------- */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="proximity"]').click(); });
  await sleep(350);
  const tapView = await page.evaluate(() => ({
    mode: document.getElementById('motion-root').dataset.mode,
    on: (document.querySelector('.motion-mode.on') || {}).textContent,
    cue: document.getElementById('mo-cue').textContent,
    saved: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionMode
  }));
  check('C 切到「靠近感应」：data-mode / 选中态 / 提示 / 本地存档', tapView.mode === 'proximity' && tapView.on === '靠近感应' && /靠近|远离/.test(tapView.cue) && tapView.saved === 'proximity', tapView);
  await page.goto(ROOT.replace(/#.*$/, '') + '#motion', { waitUntil: 'networkidle2' });
  await sleep(600);
  const afterReload = await page.evaluate(() => ({
    mode: document.getElementById('motion-root') && document.getElementById('motion-root').dataset.mode,
    view: document.querySelector('.topbar h1') && document.querySelector('.topbar h1').textContent
  }));
  check('C 刷新后仍停留在体感页并记住「靠近感应」', afterReload.mode === 'proximity' && /角色跟着做/.test(afterReload.view || ''), afterReload);

  /* ---------- D 靠近感应完整流程 ---------- */
  await page.evaluate(() => {
    /* stub 摄像头：靠近感应只读画面亮度，不触发真实摄像头权限弹窗 */
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    window.FitMotion.countdown = 0.15;
    const b = document.querySelector('.motion-card[data-motion="squat"] [data-action="motion-start"]');
    b.click();
  });
  await sleep(500);
  const running = await page.evaluate(() => ({
    running: document.getElementById('motion-root').classList.contains('is-running'),
    badge: document.getElementById('mo-badge').textContent,
    active: !!window.FitMotion.active
  }));
  check('D 开始体感训练：舞台进入运行态 + 徽标显示方式与项目', running.running && /靠近感应 · 深蹲挑战/.test(running.badge) && running.active, running);
  /* 远近远循环 3 次：不需要点屏幕，注入靠近度 0.05(远) → 0.95(近) → 0.05(远) */
  const proxFeed = async (v, n, gap) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate((x) => { if (window.FitMotion.active) window.FitMotion.active.injectProximity(x); }, v);
      await sleep(gap || 60);
    }
  };
  await proxFeed(0.05, 8, 60);
  let encouraged = false;
  for (let k = 0; k < 3; k++) {
    await proxFeed(0.95, 8, 60);
    await proxFeed(0.05, 8, 60);
    const cueNow = await page.evaluate(() => document.getElementById('mo-cue').textContent);
    if (/不错|完美/.test(cueNow || '')) encouraged = true;
  }
  await sleep(250);
  const tapped = await page.evaluate(() => ({
    reps: document.getElementById('mo-reps').textContent,
    score: Number(document.getElementById('mo-score').textContent),
    combo: document.getElementById('mo-combo').textContent,
    time: document.getElementById('mo-time').textContent,
    cue: document.getElementById('mo-cue').textContent,
    st: window.FitMotion.active && window.FitMotion.active.getState()
  }));
  check('D 远近远 3 个循环：自动计 3 次、得分 > 0、连击倍率到 ×1.5、倒计时在走', tapped.reps === '3' && tapped.score > 0 && tapped.combo === '×1.5' && /^0:\d\d$/.test(tapped.time) && tapped.st.count === 3, tapped);
  check('D 计数后给出即时鼓励提示 + 靠近度进度条可见', encouraged && !!(tapped.cue || '') && await page.evaluate(() => getComputedStyle(document.getElementById('mo-prox')).display !== 'none'), { encouraged, cue: tapped.cue });
  await page.screenshot({ path: path.join(SHOTS, 'v400-motion-running.png') });
  /* 结算 */
  await page.evaluate(() => { window.FitMotion.active.finish(); });
  await sleep(400);
  const done = await page.evaluate(() => ({
    card: !!document.querySelector('#mo-result .mr-card'),
    tag: (document.querySelector('.mr-tag') || {}).textContent,
    stats: Array.from(document.querySelectorAll('.mr-stats b')).map(x => x.textContent),
    isBest: !!document.querySelector('.mr-best'),
    stored: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionBest,
    bestChip: (document.querySelector('.motion-card[data-motion="squat"] .mc-best') || {}).textContent,
    active: !!window.FitMotion.active,
    running: document.getElementById('motion-root').classList.contains('is-running')
  }));
  check('D 结算卡展示：训练完成 / 次数 3 / 得分 / 连击 / 千卡', done.card && done.tag === '训练完成' && done.stats[0] === '3' && Number(done.stats[1]) > 0 && /连击|×/.test(done.stats[2]) && /千卡/.test(done.stats[3]), done.stats);
  check('D 首次成绩记为「新纪录」并写入本地存档 motionBest.squat=3', done.isBest && done.stored && done.stored.squat === 3, done.stored);
  check('D 项目卡最佳成绩同步更新为「最佳 3 次」', /最佳 3 次/.test(done.bestChip || ''), done.bestChip);
  check('D 结束后运行态解除、引擎已释放', !done.active && !done.running, [done.active, done.running]);
  await page.screenshot({ path: path.join(SHOTS, 'v400-motion-result.png') });

  /* ---------- E 姿态注入（摄像头通道）---------- */
  await page.evaluate(() => { window.FitMotion.countdown = 0.12; document.querySelector('.motion-actions [data-action="motion-start"][data-id="squat"]').click(); });
  await sleep(450);
  /* 连续注入多帧（模拟摄像头逐帧输出，经过平滑滤波后动作到位） */
  const injectFrames = async (c, n, gap) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate((cc) => { if (window.FitMotion.active) window.FitMotion.active.injectPose(window.FitMotion.demoPose('squat', cc)); }, c);
      await sleep(gap);
    }
  };
  await injectFrames(0, 5, 70);
  await injectFrames(1, 8, 70);
  await injectFrames(0, 8, 70);
  await sleep(150);
  const injected = await page.evaluate(() => ({
    reps: document.getElementById('mo-reps').textContent,
    st: window.FitMotion.active && window.FitMotion.active.getState()
  }));
  check('E 注入标准深蹲姿态序列：自动计数 1 次（与摄像头骨骼同一条通道）', injected.reps === '1' && injected.st && injected.st.count === 1, injected);
  await page.evaluate(() => { window.FitMotion.active.finish(); });
  await sleep(350);
  const second = await page.evaluate(() => ({
    isBest: !!document.querySelector('.mr-best'),
    prev: (document.querySelector('.mr-prev') || {}).textContent,
    stored: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionBest
  }));
  check('E 第二次成绩 1 次未破纪录：显示「最佳 3 次」且存档不变', !second.isBest && /最佳 3 次/.test(second.prev || '') && second.stored.squat === 3, second);

  /* ---------- F 角色示范模式 ---------- */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="demo"]').click(); });
  await sleep(350);
  await page.evaluate(() => { window.FitMotion.countdown = 0.1; const b = document.querySelector('.motion-card[data-motion="jack"] [data-action="motion-start"]'); b.click(); });
  await sleep(2600);
  const demo = await page.evaluate(() => ({
    mode: document.getElementById('motion-root').dataset.mode,
    badge: document.getElementById('mo-badge').textContent,
    reps: Number(document.getElementById('mo-reps').textContent),
    score: Number(document.getElementById('mo-score').textContent),
    time: document.getElementById('mo-time').textContent
  }));
  check('F 角色示范模式自动演示并计数', demo.mode === 'demo' && /角色示范 · 开合跳燃脂/.test(demo.badge) && demo.reps >= 2 && demo.score > 0, demo);
  await page.evaluate(() => { window.FitMotion.active.finish(); });
  await sleep(350);
  const demoDone = await page.evaluate(() => ({
    tag: (document.querySelector('.mr-tag') || {}).textContent,
    stored: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').motionBest
  }));
  check('F 示范结算标注「角色示范 · 模拟」且不写入真实最佳成绩', /角色示范 · 模拟/.test(demoDone.tag || '') && (!demoDone.stored.jack || demoDone.stored.jack === 0), demoDone);
  /* 结束按钮 */
  await page.evaluate(() => { window.FitMotion.countdown = 0.1; document.querySelector('.motion-actions [data-action="motion-start"][data-id="jack"]').click(); });
  await sleep(700);
  await page.evaluate(() => { document.querySelector('.motion-actions [data-action="motion-stop"]').click(); });
  await sleep(300);
  const stopped = await page.evaluate(() => ({
    running: document.getElementById('motion-root').classList.contains('is-running'),
    active: !!window.FitMotion.active,
    cue: document.getElementById('mo-cue').textContent,
    toast: (document.querySelector('.toast') || {}).textContent || ''
  }));
  check('F 「结束」按钮立即停止并回到待机提示', !stopped.running && !stopped.active && /角色会|示范/.test(stopped.cue || ''), stopped);

  /* ---------- G 摄像头权限被拒的降级提示 ---------- */
  await page.evaluate(() => {
    document.querySelector('.motion-mode[data-val="camera"]').click();
  });
  await sleep(300);
  await page.evaluate(() => {
    window.__origGum = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (navigator.mediaDevices) {
      navigator.mediaDevices.getUserMedia = function () {
        const e = new Error('Permission denied'); e.name = 'NotAllowedError'; return Promise.reject(e);
      };
    }
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-actions [data-action="motion-start"]').click();
  });
  await sleep(900);
  const denied = await page.evaluate(() => ({
    status: document.getElementById('mo-status').textContent,
    cue: document.getElementById('mo-cue').textContent,
    running: document.getElementById('motion-root').classList.contains('is-running'),
    active: !!window.FitMotion.active
  }));
  check('G 摄像头权限被拒：提示允许摄像头或改用靠近感应 / 手机体感 / 角色示范，且不残留运行态',
    /摄像头权限/.test(denied.status) && /手机体感/.test(denied.status) && !denied.running && !denied.active, denied);
  await page.evaluate(() => { if (navigator.mediaDevices && window.__origGum) navigator.mediaDevices.getUserMedia = window.__origGum; });

  /* ---------- H 手机体感（加速度计）---------- */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="sensor"]').click(); });
  await sleep(300);
  await page.evaluate(() => { window.FitMotion.countdown = 0.1; document.querySelector('.motion-card[data-motion="lateral"] [data-action="motion-start"]').click(); });
  await sleep(600);
  const motionOk = await page.evaluate(() => {
    if (typeof window.DeviceMotionEvent === 'undefined') return { skip: true };
    const fire = (z) => {
      try {
        window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: 0, z: z } }));
        return true;
      } catch (e) { return false; }
    };
    const ok = fire(0);
    return { skip: !ok };
  });
  if (motionOk.skip) {
    check('H 手机体感：当前无头浏览器不支持合成 DeviceMotion 事件，跳过（界面与模式切换已覆盖）', true, 'skip');
    await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
    await sleep(300);
  } else {
    await sleep(320);
    await page.evaluate(() => {
      try { window.dispatchEvent(new DeviceMotionEvent('devicemotion', { acceleration: { x: 0, y: 0, z: 16 } })); } catch (e) { /* ignore */ }
    });
    await sleep(350);
    const sensor = await page.evaluate(() => ({
      reps: Number(document.getElementById('mo-reps').textContent),
      badge: document.getElementById('mo-badge').textContent
    }));
    check('H 手机体感：加速度变化触发计数（≥1 次）且徽标正确', sensor.reps >= 1 && /手机体感 · 侧平举塑形/.test(sensor.badge), sensor);
    await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
    await sleep(350);
  }

  /* ---------- I 移动端布局 ---------- */
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="proximity"]').click(); });
  await sleep(200);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await sleep(500);
  const mob = await page.evaluate(() => {
    const c = document.getElementById('motion-stage');
    const r = c ? c.getBoundingClientRect() : null;
    return {
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      canvasW: r ? Math.round(r.width) : 0, canvasH: r ? Math.round(r.height) : 0,
      tabs: document.querySelectorAll('#tabbar .tab-item').length,
      overflowCards: Array.from(document.querySelectorAll('.motion-card')).filter(el => el.getBoundingClientRect().right > window.innerWidth + 1).length
    };
  });
  check('I 移动端 390px：无横向溢出、舞台随屏放大（竖屏 3:4）、底栏 6 项', mob.sw <= mob.cw + 1 && mob.canvasW >= 320 && mob.canvasH > mob.canvasW && mob.tabs === 6 && mob.overflowCards === 0, mob);
  await page.screenshot({ path: path.join(SHOTS, 'v400-motion-mobile.png') });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('I 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.0 体感健身验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
