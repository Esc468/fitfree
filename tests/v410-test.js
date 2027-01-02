/* v4.1.0 动态指导图自选 + 动感音乐 + 动感游戏 + 排行榜（姿势标准分 / 连续训练分）端到端验证：
   A 引擎：9 个体感项目 / 3 套新规则（扩胸开合 / 侧腰拉伸 / 波比跳）扫频计数与完美判定
   B 动感音乐：新增「放克」「电音」两种风格（FitMusic 8 套风格 + 我的页风格芯片可切换并记住）
   C 动态指导图：示范卡上「原版动态 / 体感跟练」自选、持久化、镜像舞台与摄像头失败提示、injectPose 驱动镜像
   D 体感成绩：靠近感应结算算出姿势标准分并入训练记录（连续打卡）；注入标准姿态拿满分并刷新最佳
   E 排行榜：双榜切换（姿势标准分 / 连续训练分）、示范榜样、我的行高亮与名次、昵称修改、连续多天加分
   F 动感游戏：8 张项目卡、新项目可开练并结算、展示分数
   G 移动端：390px 无横向溢出、排行榜与体感页布局正常、底栏 6 项、截图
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
async function injectFrames(page, poses, gap) {
  for (const p of poses) {
    await page.evaluate((ps) => { if (window.FitMotion && window.FitMotion.active) window.FitMotion.active.injectPose(ps); }, p);
    await sleep(gap || 60);
  }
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
  await page.goto(ROOT.replace(/#.*$/, '') + '#home', { waitUntil: 'networkidle2' });
  await sleep(600);

  /* ---------- A 引擎与新规则 ---------- */
  const eng = await page.evaluate(() => {
    const M = window.FitMotion;
    const out = { version: M.version, games: M.GAMES.map(g => g.id + '|' + g.name + '|' + g.sec + '|' + g.rule), sweeps: {} };
    ['chest', 'sidebend', 'burpee', 'pushup'].forEach((rule) => {
      const st = M.RULES[rule].init();
      let count = 0, perfect = 0, lost = 0, t = 0;
      for (let rep = 0; rep < 3; rep++) {
        for (let i = 0; i <= 20; i++) {
          const r = M.RULES[rule].step(M.demoPose(rule, i / 20, 0), st, t); t += 60;
          if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; }
        }
        for (let i = 20; i >= 0; i--) {
          const r = M.RULES[rule].step(M.demoPose(rule, i / 20, 0), st, t); t += 60;
          if (r.lost) lost++; if (r.count) { count += r.count; if (r.quality === 'perfect') perfect++; }
        }
      }
      out.sweeps[rule] = { count: count, perfect: perfect, lost: lost };
    });
    out.hasMirror = typeof M.createMirror === 'function';
    out.music = window.FitMusic ? { n: window.FitMusic.styles().length, keys: window.FitMusic.styles().map(s => s.key), names: window.FitMusic.styles().map(s => s.name) } : null;
    return out;
  });
  check('A 体感引擎 v4.9：14 个项目（含俯卧撑挑战、定住！与 4 款轻健身）', ['4.9','4.8','4.7','4.6','4.2','4.1'].indexOf(eng.version) > -1 && eng.games.length === 14
    && eng.games[5].indexOf('chest|扩胸开合|40|chest') === 0 && eng.games[6].indexOf('sidebend|侧腰拉伸|40|sidebend') === 0
    && eng.games[7].indexOf('burpee|波比跳挑战|30|burpee') === 0 && eng.games[9].indexOf('freeze|定住！木头人舞|45|freeze') === 0 && eng.games[10].indexOf('reach|伸懒腰伸展|35|reach') === 0 && eng.games[11].indexOf('balance|金鸡独立|35|balance') === 0 && eng.games[12].indexOf('swing|原地摆臂|35|swing') === 0 && eng.games[13].indexOf('sway|节拍摇摆|30|sway') === 0, eng.games);
  check('A 扩胸开合规则：3 个循环计 3 次、全部满分、无丢失', eng.sweeps.chest.count === 3 && eng.sweeps.chest.perfect === 3 && eng.sweeps.chest.lost === 0, eng.sweeps.chest);
  check('A 侧腰拉伸规则：3 个循环计 3 次、全部满分、无丢失', eng.sweeps.sidebend.count === 3 && eng.sweeps.sidebend.perfect === 3 && eng.sweeps.sidebend.lost === 0, eng.sweeps.sidebend);
  check('A 波比跳规则：3 个循环计 3 次、全部满分、无丢失', eng.sweeps.burpee.count === 3 && eng.sweeps.burpee.perfect === 3 && eng.sweeps.burpee.lost === 0, eng.sweeps.burpee);
  check('A 俯卧撑规则：3 个循环计 3 次、全部满分、无丢失', eng.sweeps.pushup && eng.sweeps.pushup.count === 3 && eng.sweeps.pushup.perfect === 3 && eng.sweeps.pushup.lost === 0, eng.sweeps.pushup);
  check('A 镜像控制器已导出（FitMotion.createMirror）', eng.hasMirror);
  check('B 动感音乐：8 套风格，新增「放克」「电音」', eng.music && eng.music.n === 8 && eng.music.keys.indexOf('funk') > -1 && eng.music.keys.indexOf('electro') > -1
    && eng.music.names.indexOf('放克') > -1 && eng.music.names.indexOf('电音') > -1, eng.music);

  /* ---------- B 我的页：音乐风格芯片可切换 ---------- */
  await page.evaluate(() => { document.querySelector('[data-action="nav"][data-view="me"]').click(); });
  await sleep(500);
  const meMusic = await page.evaluate(() => ({
    card: !!document.querySelector('.music-card'),
    chips: Array.from(document.querySelectorAll('.music-card [data-action="music-style"]')).map(b => b.dataset.val + ':' + b.textContent),
    rows: document.querySelectorAll('.music-card .music-row').length
  }));
  check('B 我的页音乐卡出现「放克 / 电音」风格芯片', meMusic.card && meMusic.chips.indexOf('funk:放克') > -1 && meMusic.chips.indexOf('electro:电音') > -1 && meMusic.rows >= 2, meMusic.chips);
  await page.evaluate(() => { document.querySelector('.music-card [data-action="music-style"][data-val="electro"]').click(); });
  await sleep(500);
  const picked = await page.evaluate(() => ({
    style: localStorage.getItem('fitfree.v1:musicStyle'),
    on: (document.querySelector('.music-card [data-action="music-style"].active') || {}).dataset.val,
    txt: (document.querySelector('.music-card p') || {}).textContent || ''
  }));
  check('B 点选「电音」后保存风格并高亮，卡片说明当前为电音', picked.style === 'electro' && picked.on === 'electro' && /当前：电音/.test(picked.txt), picked);
  await page.screenshot({ path: path.join(SHOTS, 'v410-me-music.png') });

  /* ---------- C 动态指导图：原版动态 / 体感跟练 ---------- */
  /* 贴一个必然被拒绝的摄像头，验证体感跟练失败提示（先不点开启，先看切换） */
  await page.evaluate(() => { document.querySelector('[data-action="nav"][data-view="home"]').click(); });
  await sleep(400);
  /* v4.2：首页为总览页，示范卡在动作库里；先点底栏「练哪里」再开第一个动作 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="body"]'); if (b) b.click(); });
  await sleep(600);
  await page.evaluate(() => { const b = document.querySelector('[data-action="open-ex"]'); if (b) b.click(); });
  await page.waitForSelector('.sheet .demo-card-wrap[data-demo]', { timeout: 5000 });
  await sleep(400);
  const guide0 = await page.evaluate(() => {
    const c = document.querySelector('.sheet .demo-card-wrap[data-demo]');
    return {
      switchBtns: Array.from(c.querySelectorAll('.guide-switch .gs-btn')).map(b => b.dataset.val + ':' + b.textContent + ':' + (b.classList.contains('on') ? 'on' : 'off')),
      motion: c.classList.contains('guide-motion'),
      mirror: !!c.querySelector('.demo-mirror canvas'),
      svgVisible: getComputedStyle(c.querySelector('.demo-svg')).visibility
    };
  });
  check('C 示范卡顶栏出现「原版动态 / 体感跟练」切换，默认原版动态', guide0.switchBtns.length === 2 && guide0.switchBtns[0] === 'anim:原版动态:on' && guide0.switchBtns[1] === 'motion:体感跟练:off' && !guide0.motion && guide0.mirror && guide0.svgVisible === 'visible', guide0);
  /* 切到体感跟练 */
  await page.evaluate(() => { document.querySelector('.sheet .guide-switch .gs-btn[data-val="motion"]').click(); });
  await sleep(400);
  const guide1 = await page.evaluate(() => {
    const c = document.querySelector('.sheet .demo-card-wrap[data-demo]');
    const mir = c.querySelector('.demo-mirror');
    const r = mir.getBoundingClientRect();
    return {
      motion: c.classList.contains('guide-motion'),
      saved: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').guideMode,
      mirrorVisible: getComputedStyle(mir).display !== 'none',
      mirrorW: Math.round(r.width), mirrorH: Math.round(r.height),
      msg: (c.querySelector('.dm-msg') || {}).textContent,
      btn: (c.querySelector('.dm-btn') || {}).textContent,
      svgVis: getComputedStyle(c.querySelector('.demo-svg')).visibility
    };
  });
  check('C 点「体感跟练」：卡片进入镜像态并记住选择（原版 SVG 隐藏、镜像舞台铺满）', guide1.motion && guide1.saved === 'motion' && guide1.mirrorVisible && guide1.mirrorW > 200 && guide1.mirrorH > 100 && guide1.svgVis === 'hidden' && /开启摄像头/.test(guide1.btn), guide1);
  /* 开启摄像头 → 被拒 → 友好提示 */
  await page.evaluate(() => {
    window.__mg = navigator.mediaDevices;
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('Permission denied', 'NotAllowedError'));
    document.querySelector('.sheet .dm-btn').click();
  });
  await sleep(600);
  const guideFail = await page.evaluate(() => {
    const c = document.querySelector('.sheet .demo-card-wrap[data-demo]');
    return { msg: (c.querySelector('.dm-msg') || {}).textContent, btn: (c.querySelector('.dm-btn') || {}).textContent, mirrorOn: c.classList.contains('mirror-on') };
  });
  check('C 摄像头被拒：镜像舞台提示没有权限并引导切回原版动态、按钮变「重试」', /摄像头权限/.test(guideFail.msg) && /原版动态/.test(guideFail.msg) && /重试/.test(guideFail.btn) && !guideFail.mirrorOn, guideFail);
  await page.screenshot({ path: path.join(SHOTS, 'v410-guide-motion.png') });
  /* 切回原版动态 */
  await page.evaluate(() => { document.querySelector('.sheet .guide-switch .gs-btn[data-val="anim"]').click(); });
  await sleep(350);
  const guideBack = await page.evaluate(() => {
    const c = document.querySelector('.sheet .demo-card-wrap[data-demo]');
    return { motion: c.classList.contains('guide-motion'), saved: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').guideMode, svgVis: getComputedStyle(c.querySelector('.demo-svg')).visibility, on: (c.querySelector('.gs-btn.on') || {}).dataset.val };
  });
  check('C 切回「原版动态」：镜像隐藏、SVG 恢复显示并保存偏好', !guideBack.motion && guideBack.saved === 'anim' && guideBack.svgVis === 'visible' && guideBack.on === 'anim', guideBack);
  /* 偏好持久化：切到体感跟练 → 关闭弹层重新打开 → 仍是体感跟练 */
  await page.evaluate(() => { document.querySelector('.sheet .guide-switch .gs-btn[data-val="motion"]').click(); });
  await sleep(250);
  await page.evaluate(() => { const b = document.querySelector('.sheet [data-action="close-sheet"], .sheet [data-action="sheet-back"]'); if (b) b.click(); });
  await sleep(300);
  await page.evaluate(() => { const b = document.querySelector('[data-action="open-ex"]'); if (b) b.click(); });
  await page.waitForSelector('.sheet .demo-card-wrap[data-demo]', { timeout: 5000 });
  await sleep(350);
  const guidePersist = await page.evaluate(() => {
    const c = document.querySelector('.sheet .demo-card-wrap[data-demo]');
    return { motion: c.classList.contains('guide-motion'), on: (c.querySelector('.gs-btn.on') || {}).dataset.val, html: document.documentElement.getAttribute('data-guide') };
  });
  check('C 再次打开动作详解：直接以「体感跟练」显示（偏好持久化）', guidePersist.motion && guidePersist.on === 'motion' && guidePersist.html === 'motion', guidePersist);
  await page.evaluate(() => { const b = document.querySelector('.sheet [data-action="close-sheet"], .sheet [data-action="sheet-back"]'); if (b) b.click(); });
  await sleep(250);
  /* 镜像控制器的实时绘制（不依赖真实摄像头：pending 的 getUserMedia + injectPose） */
  const mirrorLive = await page.evaluate(async () => {
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:220px;opacity:0;pointer-events:none';
    document.body.appendChild(cv);
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    const ctrl = window.FitMotion.createMirror({ canvas: cv });
    ctrl.start();
    await new Promise(r => setTimeout(r, 200));
    const idle = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let idleNon = 0; for (let i = 0; i < idle.length; i += 400) if (idle[i] > 30 || idle[i + 1] > 30) idleNon++;
    ctrl.injectPose(window.FitMotion.demoPose('squat', 0.9));
    await new Promise(r => setTimeout(r, 250));
    const st = ctrl.getState();
    const live = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
    let liveNon = 0; for (let i = 0; i < live.length; i += 400) if (live[i] > 30 || live[i + 1] > 30) liveNon++;
    ctrl.stop();
    const after = window.FitMotion.mirror;
    cv.remove();
    return { idleNon: idleNon, liveNon: liveNon, live: st.live, hasPose: st.hasPose, stopped: after === null };
  });
  check('C 镜像控制器：启动即画出待机虚影，injectPose 后进入实时镜像并重绘，stop 后释放', mirrorLive.idleNon > 20 && mirrorLive.live && mirrorLive.hasPose && mirrorLive.liveNon > 20 && mirrorLive.stopped, mirrorLive);
  /* 恢复偏好为默认（后续截图与测试用） */
  await page.evaluate(() => { const b = document.querySelector('[data-action="open-ex"]'); if (b) b.click(); });
  await page.waitForSelector('.sheet .guide-switch .gs-btn[data-val="anim"]', { timeout: 5000 });
  await page.evaluate(() => { document.querySelector('.sheet .guide-switch .gs-btn[data-val="anim"]').click(); const c = document.querySelector('.sheet [data-action="close-sheet"], .sheet [data-action="sheet-back"]'); if (c) c.click(); });
  await sleep(300);

  /* ---------- D 体感成绩：姿势标准分 + 训练记录 ---------- */
  await page.goto(ROOT.replace(/#.*$/, '') + '#motion', { waitUntil: 'networkidle2' });
  await sleep(600);
  await page.evaluate(() => { document.querySelector('.motion-mode[data-val="proximity"]').click(); });
  await sleep(400);
  await page.evaluate(() => {
    window.FitMotion.countdown = 0.12;
    document.querySelector('.motion-card[data-motion="squat"] [data-action="motion-start"]').click();
  });
  await sleep(450);
  const proxFeed = async (v, n, gap) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate((x) => { if (window.FitMotion.active) window.FitMotion.active.injectProximity(x); }, v);
      await sleep(gap || 60);
    }
  };
  await proxFeed(0.05, 8, 60);
  for (let rep = 0; rep < 6; rep++) { await proxFeed(0.95, 8, 60); await proxFeed(0.05, 8, 60); }
  await sleep(150);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(450);
  const tapDone = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    return {
      reps: (document.querySelector('#mo-result .mr-stats div:nth-child(1) b') || {}).textContent,
      formCell: Array.from(document.querySelectorAll('#mo-result .mr-stats div')).map(d => d.textContent).join(' | '),
      form: st.motionForm, recs: (st.records || []).map(r => r.name), hint: (document.querySelector('#mo-result .mr-hint') || {}).textContent
    };
  });
  check('D 靠近感应 6 次结算：姿势标准分与训练记录写入', tapDone.reps === '6' && tapDone.form && tapDone.form.count === 6 && /姿势标准分/.test(tapDone.formCell) && /姿势标准分/.test(tapDone.hint), tapDone);
  check('D 体感训练计入训练记录（连续训练分 / 连续打卡）', tapDone.recs.indexOf('深蹲挑战 · 体感') > -1, tapDone.recs);

  /* 注入标准深蹲：5 次完美 → 姿势标准分 100，刷新最佳 */
  await page.evaluate(() => {
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="squat"] [data-action="motion-start"]').click();
  });
  await sleep(350);
  const poses = await page.evaluate(() => {
    const M = window.FitMotion;
    const o = { up: M.demoPose('squat', 0), mid: M.demoPose('squat', 0.55), down: M.demoPose('squat', 1) };
    return o;
  });
  for (let rep = 0; rep < 5; rep++) {
    await injectFrames(page, [poses.up, poses.up, poses.up, poses.mid, poses.mid, poses.down, poses.down, poses.down, poses.down, poses.down, poses.mid, poses.mid, poses.up, poses.up, poses.up], 60);
  }
  const beforeFinish = await page.evaluate(() => window.FitMotion.active ? window.FitMotion.active.getState() : null);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(450);
  const poseDone = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    return { form: st.motionForm, best: st.motionBest, recN: (st.records || []).length };
  });
  check('D 注入标准深蹲：完美动作 5 次以上 → 姿势标准分 100 并刷新最佳', beforeFinish && beforeFinish.count >= 5 && poseDone.form && poseDone.form.score === 100 && poseDone.form.perfect >= 5, { beforeFinish, form: poseDone.form });

  /* ---------- E 排行榜双榜 ---------- */
  await sleep(300);
  const rank0 = await page.evaluate(() => {
    const card = document.getElementById('rank-card');
    if (!card) return null;
    const rows = Array.from(card.querySelectorAll('.rank-row')).map(r => ({ name: (r.querySelector('.rk-main b') || {}).textContent, score: (r.querySelector('.rk-score') || {}).textContent, me: r.classList.contains('me') }));
    return {
      tabs: Array.from(card.querySelectorAll('.rank-tab')).map(t => t.textContent),
      onTab: (card.querySelector('.rank-tab.on') || {}).textContent,
      rule: (card.querySelector('.rank-rule') || {}).textContent,
      rows: rows, benchN: card.querySelectorAll('.rk-tag.demo').length,
      state: (card.querySelector('.rank-state') || {}).textContent,
      sum: Array.from(card.querySelectorAll('.rank-sum b')).map(b => b.textContent)
    };
  });
  check('E 体感页出现排行榜卡片：双榜页签 + 规则说明 + 示范榜样', rank0 && rank0.tabs.length === 2 && /姿势标准分/.test(rank0.tabs[0]) && /连续训练分/.test(rank0.tabs[1]) && /姿势标准分看动作质量/.test(rank0.tabs[0]) && /看坚持天数/.test(rank0.tabs[1]) && /完美动作记 100 分/.test(rank0.rule) && rank0.benchN >= 5, rank0 && { tabs: rank0.tabs, benchN: rank0.benchN, state: rank0.state });
  const meRow = rank0 && rank0.rows.filter(r => r.me)[0];
  const scores = rank0 ? rank0.rows.map(r => Number(r.score)) : [];
  const sortedDesc = scores.every((v, i) => i === 0 || scores[i - 1] >= v);
  check('E 姿势标准分榜：按分数从高到低排序，我的行高亮且 100 分排第 1', rank0 && sortedDesc && meRow && meRow.score === '100' && rank0.rows[0].me && rank0.rows[0].score === '100', rank0 && rank0.rows.slice(0, 4));
  check('E 未登录 / 本地模式：榜单提示本地模式与示范榜样说明，我的汇总显示标准分 100', rank0 && /本地模式/.test(rank0.state) && rank0.sum[0] === '100', rank0 && { state: rank0.state, sum: rank0.sum });
  /* 切到连续训练分榜 */
  await page.evaluate(() => { document.querySelector('.rank-tab[data-val="streak"]').click(); });
  await sleep(350);
  const rank1 = await page.evaluate(() => {
    const card = document.getElementById('rank-card');
    const rows = Array.from(card.querySelectorAll('.rank-row')).map(r => ({ name: (r.querySelector('.rk-main b') || {}).textContent, sub: (r.querySelector('.rk-main span') || {}).textContent, score: Number((r.querySelector('.rk-score') || {}).textContent), me: r.classList.contains('me') }));
    return { onTab: (card.querySelector('.rank-tab.on') || {}).textContent, rule: (card.querySelector('.rank-rule') || {}).textContent, rows: rows, sum: Array.from(card.querySelectorAll('.rank-sum b')).map(b => b.textContent) };
  });
  const ss = rank1.rows.map(r => r.score);
  const sorted2 = ss.every((v, i) => i === 0 || ss[i - 1] >= v);
  const me1 = rank1.rows.filter(r => r.me)[0];
  /* 今日 2 场体感（records 共 2 条）：days=1, week=2, total=2 → 100 + 40 + 10 = 150 */
  check('E 连续训练分榜：按分数降序、规则文案切换、我的行显示连续天数与得分 150', /连续训练分=连续训练天数/.test(rank1.rule.replace(/\s/g, '')) && sorted2 && me1 && me1.score === 150 && /连续 1 天 · 本周 2 次 · 累计 2 次/.test(me1.sub) && rank1.sum[1] === '150', { rule: rank1.rule.slice(0, 30), me: me1 });
  await page.evaluate(() => { const card = document.getElementById('rank-card'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, 'v410-rank.png'), fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 0));
  /* 改昵称 */
  await page.evaluate(() => { document.getElementById('rank-nick').value = '铁人小自'; document.querySelector('[data-action="rank-name"]').click(); });
  await sleep(350);
  const named = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    const me = document.querySelector('.rank-row.me .rk-main b');
    return { nick: st.nickname, txt: me ? me.textContent : '' };
  });
  check('E 修改昵称「铁人小自」：保存到本机并同步显示在「我」这一行', named.nick === '铁人小自' && /铁人小自/.test(named.txt) && /我/.test(named.txt), named);
  /* 多天连续：补昨天 / 前天的训练记录 → 连续 3 天，连续训练分按公式重算 */
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    const day = 86400000;
    const mk = (id, ts) => ({ id: id, name: '补记训练', date: ts, minutes: 10, kcal: 60, workSec: 600, elapsedSec: 600 });
    const now = new Date(new Date().setHours(12, 0, 0, 0)).getTime();
    st.records.push(mk('seed-y', now - day), mk('seed-2', now - 2 * day));
    localStorage.setItem('fitfree.v1', JSON.stringify(st));
  });
  await page.goto(ROOT.replace(/#.*$/, '') + '?r=' + Date.now() + '#motion', { waitUntil: 'networkidle2' });
  await sleep(800);
  await page.evaluate(() => { const t = document.querySelector('.rank-tab[data-val="streak"]'); if (t) t.click(); });
  await sleep(350);
  const multi = await page.evaluate(() => {
    const recs = (JSON.parse(localStorage.getItem('fitfree.v1') || '{}').records) || [];
    /* 按应用同样的口径计算：连续天数（今天起往前数）/ 本周次数（周一起）/ 累计 */
    const dayKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const set = {}; recs.forEach(r => { set[dayKey(new Date(r.date))] = true; });
    const d = new Date(); if (!set[dayKey(d)]) d.setDate(d.getDate() - 1);
    let days = 0; while (set[dayKey(d)]) { days++; d.setDate(d.getDate() - 1); }
    const now = new Date(); const off = (now.getDay() + 6) % 7; const ws = new Date(now); ws.setDate(now.getDate() - off); ws.setHours(0, 0, 0, 0);
    const week = recs.filter(r => new Date(r.date) >= ws).length;
    const total = recs.length;
    const expected = days * 100 + week * 20 + Math.min(total, 200) * 5;
    const me = Array.from(document.querySelectorAll('.rank-row.me')).map(r => ({ score: (r.querySelector('.rk-score') || {}).textContent, sub: (r.querySelector('.rk-main span') || {}).textContent }));
    const sum = Array.from(document.querySelectorAll('.rank-sum b')).map(b => b.textContent);
    return { days, week, total, expected, me: me, sum: sum };
  });
  check('E 连续训练：补记昨天 / 前天 → 连续 3 天，连续训练分按公式重算并上榜', multi.days === 3 && multi.me.length === 1 && Number(multi.me[0].score) === multi.expected && multi.sum[1] === String(multi.expected) && /连续 3 天 · 本周 4 次 · 累计 4 次/.test(multi.me[0].sub), multi);

  /* ---------- F 动感游戏：9 张项目卡 + 新项目开练 ---------- */
  const cards = await page.evaluate(() => Array.from(document.querySelectorAll('.motion-card')).map(c => c.dataset.motion + ':' + ((c.querySelector('.mc-title b') || {}).textContent)));
  check('F 体感页 14 张项目卡（含扩胸开合 / 侧腰拉伸 / 波比跳挑战 / 俯卧撑挑战 / 定住！ / 4 款轻健身）', cards.length === 14 && cards.indexOf('sway:节拍摇摆轻健身') > -1 && cards.indexOf('reach:伸懒腰伸展轻健身') > -1 && cards.indexOf('balance:金鸡独立轻健身') > -1 && cards.indexOf('swing:原地摆臂轻健身') > -1 && cards.indexOf('freeze:定住！木头人舞') > -1 && cards.indexOf('chest:扩胸开合') > -1 && cards.indexOf('sidebend:侧腰拉伸') > -1 && cards.indexOf('burpee:波比跳挑战') > -1 && cards.indexOf('pushup:俯卧撑挑战') > -1, cards);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    window.FitMotion.countdown = 0.12;
    document.querySelector('.motion-card[data-motion="burpee"] [data-action="motion-start"]').click();
  });
  await sleep(450);
  /* 靠近感应：远 → 近 → 远 5 个循环自动计 5 次，运动中无需点屏 */
  const feedProx = async (v, n) => {
    for (let i = 0; i < n; i++) {
      await page.evaluate((x) => { if (window.FitMotion.active) window.FitMotion.active.injectProximity(x); }, v);
      await sleep(60);
    }
  };
  await feedProx(0.05, 8);
  for (let k = 0; k < 5; k++) { await feedProx(0.95, 8); await feedProx(0.05, 8); }
  await sleep(150);
  await page.evaluate(() => { if (window.FitMotion.active) window.FitMotion.active.finish(); });
  await sleep(400);
  const burpee = await page.evaluate(() => ({
    name: (document.querySelector('#mo-result .mr-head b') || {}).textContent,
    reps: (document.querySelector('#mo-result .mr-stats div:nth-child(1) b') || {}).textContent,
    best: (document.querySelector('.motion-card[data-motion="burpee"] .mc-best') || {}).textContent
  }));
  check('F 新项目「波比跳挑战」可开练并结算（5 次 · 写入最佳成绩）', burpee.name === '波比跳挑战' && burpee.reps === '5' && /最佳 5 次/.test(burpee.best), burpee);

  /* ---------- G 移动端 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(500);
  const mob = await page.evaluate(() => {
    const card = document.getElementById('rank-card');
    const r = card ? card.getBoundingClientRect() : null;
    const wide = Array.from(document.querySelectorAll('#view *')).filter(el => el.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 3).map(el => el.className);
    return {
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      rankW: r ? Math.round(r.width) : 0, rankH: r ? Math.round(r.height) : 0,
      tabs: document.querySelectorAll('#tabbar .tab-item').length, wide: wide
    };
  });
  check('G 移动端 390px：无横向溢出、排行榜完整显示、底栏 6 项', mob.sw <= mob.cw + 1 && mob.rankW >= 320 && mob.rankW <= 390 && mob.rankH > 200 && mob.tabs === 6 && mob.wide.length === 0, mob);
  await page.evaluate(() => { const card = document.getElementById('rank-card'); if (card && card.scrollIntoView) card.scrollIntoView({ block: 'start' }); });
  await sleep(350);
  await page.screenshot({ path: path.join(SHOTS, 'v410-mobile-rank.png') });
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(200);
  await page.screenshot({ path: path.join(SHOTS, 'v410-mobile-motion.png') });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('G 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 4));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.1 新功能验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
