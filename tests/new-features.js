/* 新功能端到端验证：
   A 数据：67 动作发力详解 + 多角度讲解
   B 详情页：肌群条 / 发力顺序 / 多角度切换联动
   C 音乐：开关 / 音量 / 跟练起拍 / 暂停恢复 / 休息变速 / 退出停止
   D 热更新：发现新版浮条 / 稍后提醒 / 一键更新（拦截 version.json 模拟新版本）
   E 真实 SW 热更新：拷贝站点 → 部署 v4.14.1 → 检查更新 → 一键更新 → 自动刷新为新版 + 缓存 v27
   F 移动端：390 宽无横向溢出（详情页 / 我的 / 更新浮条） */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const SRC = 'C:/Users/Administrator/WorkBuddy/2026-12-29-15-25-53/fitfree';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
function waitPort(url, tries) {
  return new Promise((resolve) => {
    let n = 0;
    const tick = () => {
      n++;
      const req = http.get(url, (res) => { res.resume(); resolve(true); });
      req.on('error', () => { if (n >= tries) resolve(false); else setTimeout(tick, 200); });
      req.setTimeout(1000, () => { req.destroy(); if (n >= tries) resolve(false); else setTimeout(tick, 200); });
    };
    tick();
  });
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
  });

  /* ============ A + B + C：主页面 ============ */
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(ROOT, { waitUntil: 'networkidle2' });
  await sleep(500);

  /* ---- A 数据完整性 ---- */
  const data = await page.evaluate(() => {
    const D = window.FIT_DETAIL || {};
    const _sp = window.FitAnim.specs();
    // 使用教学（guide）是动态讲解示范，不算动作库条目
    const ids = Object.keys(window.FIT_ANIM || {}).filter((id) => !(_sp[id] && _sp[id].guide === true));
    const bad = [];
    const topOk = [];
    ids.forEach((id) => {
      const d = D[id];
      const sp = window.FitAnim.specs()[id];
      if (!d) { bad.push(id + ':missing'); return; }
      if (!d.main || !d.order || !d.peak || !d.feel || !d.avoid) bad.push(id + ':text');
      if (!Array.isArray(d.muscles) || d.muscles.length < 3) bad.push(id + ':muscles');
      if (!d.muscles.some((m) => m.role === '主动肌')) bad.push(id + ':main-muscle');
      if (!d.views || !d.views.side || !d.views.front || !d.views.iso || !d.views.low || !d.views.mirror) bad.push(id + ':views');
      const allowTop = window.FitAnim.allowsTop(sp);
      if (allowTop) { topOk.push(id); if (!d.views.top) bad.push(id + ':top'); }
      if (!allowTop && d.views.top) bad.push(id + ':top-should-not');
    });
    const sample = D['pushup-standard'];
    const titles = ids.map((id) => _sp[id].name);
    const music = window.FitMusic ? window.FitMusic.matchBpm(116, '下放 2 秒 · 推起 1 秒', false, '力量') : 0;
    return { total: ids.length, detailCount: Object.keys(D).length, bad, topCount: topOk.length, sample: sample && { main: sample.main, n: sample.muscles.length, top: !!sample.views.top }, music, hasMusic: !!window.FitMusic, names: titles.length };
  });
  check('87 个动作全部有发力详解（肌群 / 顺序 / 峰值 / 感觉 / 代偿 / 视角）', data.detailCount === 87 && data.total === 87 && data.bad.length === 0, data);
  check('俯视视角只对贴地动作开放', data.topCount >= 10 && data.topCount < 87, { topCount: data.topCount });
  check('音乐引擎已加载且 BPM 对齐动作节奏（3 秒一次 → 120）', data.hasMusic && data.music === 120, { music: data.music });

  /* ---- B 详情页：详解面板 + 多角度联动 ---- */
  await page.goto(ROOT + '#ex/pushup-standard', { waitUntil: 'networkidle2' });
  await sleep(700);
  const panel = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return {
      sec: !!root.querySelector('.detail-sec'),
      rows: root.querySelectorAll('.dm-row').length,
      mainRole: (root.querySelector('.dm-row.main .dm-role') || {}).textContent,
      mainName: (root.querySelector('.dm-row.main .dm-name') || {}).textContent,
      cells: root.querySelectorAll('.detail-cell').length,
      hotCell: !!root.querySelector('.detail-cell.hot'),
      warnCell: !!root.querySelector('.detail-cell.warn'),
      angles: Array.from(root.querySelectorAll('.dd-angle')).map((b) => b.dataset.view),
      cardViews: Array.from(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view),
      focus: (root.querySelector('.demo-focus-tag') || {}).textContent,
      firstAngleOn: (root.querySelector('.dd-angle.on') || {}).dataset ? root.querySelector('.dd-angle.on').dataset.view : ''
    };
  });
  check('详情页有「练什么 · 哪里发力」面板（肌群条 + 四格 + 多角度）', panel.sec && panel.rows >= 3 && panel.cells === 4 && panel.hotCell && panel.warnCell, panel);
  check('主动肌 = 胸大肌，示范舞台显示发力区标签', /胸大肌/.test(panel.mainName || '') && /发力点 · 胸大肌/.test(panel.focus || ''), { mainName: panel.mainName, focus: panel.focus });
  check('多角度列表 9 视角 + 示范卡 9 视角按钮（含后侧/斜俯），默认侧视高亮', panel.angles.join(',') === 'side,front,back,iso,low,high,top,close,mirror' && panel.cardViews.join(',') === 'side,front,back,iso,low,high,top,close,mirror' && panel.firstAngleOn === 'side', panel);

  /* 点讲解列表切到斜侧 */
  await page.evaluate(() => document.querySelector('#sheet-root .dd-angle[data-view="iso"]').click());
  await sleep(350);
  const v1 = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const stage = root.querySelector('.demo-stage');
    return {
      stageView: stage.getAttribute('data-view'),
      btnOn: Array.from(root.querySelectorAll('.demo-view.on')).map((b) => b.dataset.view),
      angleOn: Array.from(root.querySelectorAll('.dd-angle.on')).map((b) => b.dataset.view),
      tip: (root.querySelector('.demo-viewtip') || {}).textContent || '',
      world: root.querySelector('g.demo-world').getAttribute('transform') || '',
      d: root.querySelector('[data-ref="torso"]').getAttribute('d')
    };
  });
  check('点「斜侧」讲解 → 示范切到 iso，按钮与列表同步高亮 + 视角说明', v1.stageView === 'iso' && v1.btnOn.join() === 'iso' && v1.angleOn.join() === 'iso' && v1.tip.length >= 6 && v1.world === '', v1);

  /* 切到对侧：世界组镜像 */
  await page.evaluate(() => document.querySelector('#sheet-root .dd-angle[data-view="mirror"]').click());
  await sleep(350);
  const v2 = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { stageView: root.querySelector('.demo-stage').getAttribute('data-view'), world: root.querySelector('g.demo-world').getAttribute('transform') || '', d: root.querySelector('[data-ref="torso"]').getAttribute('d') };
  });
  check('点「对侧」→ 世界组水平镜像（对侧视角）', v2.stageView === 'mirror' && /scale\(-1 1\)/.test(v2.world) && v2.d !== v1.d, v2);

  /* 切到俯视 */
  await page.evaluate(() => document.querySelector('#sheet-root .dd-angle[data-view="top"]').click());
  await sleep(350);
  const v3 = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { stageView: root.querySelector('.demo-stage').getAttribute('data-view'), world: root.querySelector('g.demo-world').getAttribute('transform') || '', d: root.querySelector('[data-ref="torso"]').getAttribute('d'), label: root.querySelector('.demo-viewtip').textContent };
  });
  check('点「俯视」→ 舞台切到 top 视角并给出俯视说明', v3.stageView === 'top' && v3.world === '' && /俯看|俯视/.test(v3.label), v3);

  /* 用示范卡自带按钮切回侧视：讲解列表高亮跟随 */
  await page.evaluate(() => document.querySelector('#sheet-root .demo-view[data-view="side"]').click());
  await sleep(300);
  const v4 = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { stageView: root.querySelector('.demo-stage').getAttribute('data-view'), angleOn: Array.from(root.querySelectorAll('.dd-angle.on')).map((b) => b.dataset.view) };
  });
  check('用示范卡视角按钮切换 → 讲解列表高亮同步', v4.stageView === 'side' && v4.angleOn.join() === 'side', v4);

  /* 发力区标签随呼吸 / 保持点亮 */
  let hot = false;
  for (let i = 0; i < 45 && !hot; i++) {
    hot = await page.evaluate(() => !!document.querySelector('#sheet-root .demo-focus-tag.hot'));
    if (!hot) await sleep(120);
  }
  check('发力区标签在呼气 / 保持阶段点亮（.hot）', hot);

  /* 非贴地动作：没有俯视 */
  await page.evaluate(() => { location.hash = '#ex/squat-bw'; });
  await sleep(650);
  const sq = await page.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return {
      id: root.querySelector('.demo-card').getAttribute('data-demo'),
      angles: Array.from(root.querySelectorAll('.dd-angle')).map((b) => b.dataset.view).join(','),
      views: Array.from(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view).join(','),
      on: (root.querySelector('.dd-angle.on') || {}).dataset ? root.querySelector('.dd-angle.on').dataset.view : ''
    };
  });
  check('站姿动作不提供俯视视角，8 个视角且选中态有效', sq.id === 'squat-bw' && sq.angles === 'side,front,back,iso,low,high,close,mirror' && sq.views === 'side,front,back,iso,low,high,close,mirror' && ['side', 'front', 'back', 'iso', 'low', 'high', 'close', 'mirror'].indexOf(sq.on) >= 0, sq);
  await page.evaluate(() => window.FitAnim.setViewIn(document, 'side'));

  /* ---- 我的：音乐卡 + 版本卡 ---- */
  await page.evaluate(() => { location.hash = '#me'; });
  await sleep(500);
  const me = await page.evaluate(() => {
    const v = document.querySelector('#view');
    const mc = v.querySelector('.music-card');
    const uc = v.querySelector('.update-card');
    return {
      music: !!mc, musicRows: mc ? mc.querySelectorAll('[data-action="music-vol"]').length : 0,
      musicBtn: mc ? mc.querySelector('[data-action="music-toggle"]').textContent : '',
      update: !!uc, updateText: uc ? uc.textContent.slice(0, 60) : '',
      checkBtn: !!v.querySelector('[data-action="check-update"]')
    };
  });
  check('「我的」有训练音乐设置卡与版本热更新卡', me.music && me.musicRows === 3 && me.musicBtn.length > 0 && me.update && /版本与热更新 · v4\.14\.0/.test(me.updateText) && me.checkBtn, me);

  /* 音量切换 */
  await page.evaluate(() => document.querySelector('#view .music-card [data-action="music-vol"][data-val="0"]').click());
  await sleep(200);
  const vol = await page.evaluate(() => ({
    ls: localStorage.getItem('fitfree.v1:musicVol'),
    on: (document.querySelector('#view .music-card [data-action="music-vol"].chip.active') || {}).textContent,
    vol: window.FitMusic.state().vol
  }));
  check('音乐音量切到「轻」→ 持久化并同步到引擎 (0.45)', vol.ls === '0' && vol.on === '轻' && Math.abs(vol.vol - 0.45) < 0.01, vol);

  /* 开关切换 */
  await page.evaluate(() => document.querySelector('#view .music-card [data-action="music-toggle"]').click());
  await sleep(200);
  const off = await page.evaluate(() => ({ ls: localStorage.getItem('fitfree.v1:music'), text: document.querySelector('#view .music-card [data-action="music-toggle"]').textContent }));
  await page.evaluate(() => document.querySelector('#view .music-card [data-action="music-toggle"]').click());
  await sleep(200);
  const on = await page.evaluate(() => ({ ls: localStorage.getItem('fitfree.v1:music'), text: document.querySelector('#view .music-card [data-action="music-toggle"]').textContent }));
  check('音乐开关可切换并持久化（关 → 开）', off.ls === '0' && /开启/.test(off.text) && on.ls === '1' && /关闭/.test(on.text), { off, on });
  /* 恢复音量「中」 */
  await page.evaluate(() => document.querySelector('#view .music-card [data-action="music-vol"][data-val="1"]').click());
  await sleep(150);

  /* ---- C 跟练 + 音乐联动 ---- */
  await page.goto(ROOT + '#ex/squat-bw', { waitUntil: 'networkidle2' });
  await sleep(650);
  await page.click('#sheet-root [data-action="start-ex"]');   /* 真实点击 = 用户手势，允许 AudioContext 启动 */
  await sleep(700);
  const m1 = await page.evaluate(() => {
    const st = window.FitMusic.state();
    return { on: st.on, paused: st.paused, bpm: st.bpm, phase: st.phase, style: st.style, ctx: st.ctx, steps: st.steps, btn: !!document.querySelector('#player-root .music-btn.on'), player: !!document.querySelector('#player-root .player') };
  });
  check('开始跟练 → 音乐自动起拍（on / 未暂停 / 有 BPM / 播放器音乐按钮点亮）', m1.player && m1.on && !m1.paused && m1.bpm >= 70 && m1.bpm <= 155 && m1.phase === 'work' && m1.btn && m1.ctx !== 'none', m1);
  await sleep(900);
  const m1b = await page.evaluate(() => window.FitMusic.state());
  check('音乐调度器在持续出拍（steps 递增）', m1b.steps > m1.steps, { before: m1.steps, after: m1b.steps, ctx: m1b.ctx });

  /* 暂停 → 音乐暂停；继续 → 恢复 */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-toggle"]').click());
  await sleep(250);
  const m2 = await page.evaluate(() => window.FitMusic.state());
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-toggle"]').click());
  await sleep(300);
  const m3 = await page.evaluate(() => window.FitMusic.state());
  check('训练暂停 → 音乐暂停；继续 → 音乐恢复', m2.paused && !m3.paused && m3.on, { paused: m2.paused, resumed: !m3.paused });

  /* 跳过到组间休息 → 休息层（更慢 + phase rest） */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-skip"]').click());
  await sleep(350);
  const m4 = await page.evaluate(() => {
    const st = window.FitMusic.state();
    return { phase: st.phase, bpm: st.bpm, name: (document.querySelector('#player-root .player-name') || {}).textContent };
  });
  check('跳到组间休息 → 音乐切到休息层（phase=rest 且 BPM 变慢）', m4.phase === 'rest' && m4.bpm < m1.bpm && /休息/.test(m4.name || ''), { rest: m4, workBpm: m1.bpm });

  /* 再次跳过回到动作 → 回到 work 层 */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-skip"]').click());
  await sleep(350);
  const m5 = await page.evaluate(() => window.FitMusic.state());
  check('再跳回动作 → 音乐恢复 work 层与动作 BPM', m5.phase === 'work' && m5.bpm === m1.bpm, { bpm: m5.bpm, phase: m5.phase });

  /* 播放器里关音乐 / 再开 */
  await page.evaluate(() => document.querySelector('#player-root .music-btn').click());
  await sleep(250);
  const m6 = await page.evaluate(() => ({ st: window.FitMusic.state(), btn: document.querySelector('#player-root .music-btn').classList.contains('on'), ls: localStorage.getItem('fitfree.v1:music') }));
  await page.evaluate(() => document.querySelector('#player-root .music-btn').click());
  await sleep(300);
  const m7 = await page.evaluate(() => ({ st: window.FitMusic.state(), btn: document.querySelector('#player-root .music-btn').classList.contains('on') }));
  check('播放器右上角音乐按钮可一键开关音乐', !m6.st.on && !m6.btn && m6.ls === '0' && m7.st.on && m7.btn, { off: m6.st.on, on: m7.st.on });

  /* 退出训练 → 音乐停止 */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-exit"]').click());
  await sleep(400);
  const m8 = await page.evaluate(() => ({ st: window.FitMusic.state(), player: !!document.querySelector('#player-root .player') }));
  check('退出训练 → 音乐停止并淡出', !m8.st.on && !m8.player, m8);

  check('主流程无控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 4));

  /* ============ D 热更新（拦截 version.json 模拟新版本） ============ */
  const ctxD = await browser.createBrowserContext();
  const pd = await ctxD.newPage();
  const errD = [];
  pd.on('pageerror', (e) => errD.push(e.message));
  pd.on('console', (m) => { if (m.type() === 'error') errD.push(m.text()); });
  await pd.setBypassServiceWorker(true);
  await pd.setViewport({ width: 1280, height: 900 });
  await pd.setRequestInterception(true);
  let intercept = true;
  let verHits = 0;
  pd.on('request', (req) => {
    if (intercept && req.url().indexOf('version.json') >= 0) {
      verHits++;
      req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store' }, body: JSON.stringify({ version: '9.9.9', build: 'test', notes: ['测试热更新：新增发力详解', '第二行更新说明'] }) });
    } else req.continue();
  });
  let navCount = 0;
  pd.on('framenavigated', (f) => { if (f === pd.mainFrame()) navCount++; });
  await pd.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  /* 启动 1.2s 后自动检查 → 发现 9.9.9 → 启动窗口内自动应用并重载一次 */
  for (let i = 0; i < 40 && navCount < 2; i++) await sleep(150);
  /* 重载后等新页面的启动检查（1.2s 后）重新发现新版本 → 显示浮条，但 60s 内不再自动重载 */
  let auto = { bar: false, barText: '', hash: '', alive: false, tried: null };
  for (let i = 0; i < 40; i++) {
    await sleep(200);
    auto = await pd.evaluate(() => ({
      bar: !!document.querySelector('#update-bar-root .update-bar'),
      barText: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '',
      hash: location.hash,
      alive: !!document.querySelector('#view .topbar, #view .hero'),
      tried: sessionStorage.getItem('fitfree.autoUpdate')
    })).catch(() => auto);
    if (auto.bar) break;
  }
  await sleep(700);
  console.log('D 启动自动更新后:', JSON.stringify({ navCount, verHits, auto }));
  check('启动检测到新版本 → 自动热更新并重载，页面正常（不无限刷新）', navCount >= 2 && navCount <= 3 && !!auto.tried && auto.alive, { navCount, verHits });
  check('自动更新后仍停留在原路由，且给出新版本提示浮条', auto.hash === '#home' && auto.bar && /发现新版本 v9\.9\.9/.test(auto.barText), auto);
  /* 稍后提醒 */
  await pd.evaluate(() => document.querySelector('#update-bar-root [data-action="dismiss-update"]').click());
  await sleep(250);
  const afterDismiss = await pd.evaluate(() => ({ bar: !!document.querySelector('#update-bar-root .update-bar') }));
  check('点浮条关闭按钮 → 本次稍后提醒，浮条收起', !afterDismiss.bar, afterDismiss);
  /* 我的页手动检查 + 一键更新 */
  await pd.evaluate(() => { location.hash = '#me'; });
  await sleep(500);
  await pd.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  await sleep(600);
  const meD1 = await pd.evaluate(() => {
    const c = document.querySelector('#view .update-card');
    return { text: c ? c.textContent : '', apply: !!document.querySelector('#view .update-card [data-action="apply-update"]'), notes: c ? c.querySelectorAll('.up-notes li').length : 0 };
  });
  check('「我的」版本卡显示新版本说明与「一键更新」按钮', meD1.apply && meD1.notes === 2 && /发现新版本 v9\.9\.9/.test(meD1.text), meD1);
  const navBefore = navCount;
  await pd.evaluate(() => document.querySelector('#view .update-card [data-action="apply-update"]').click());
  for (let i = 0; i < 30 && navCount === navBefore; i++) await sleep(150);
  await sleep(2600);
  const navAfter = navCount;
  const afterApply = await pd.evaluate(() => ({
    alive: !!document.querySelector('#view .update-card'),
    bar: !!document.querySelector('#update-bar-root .update-bar'),
    text: (document.querySelector('#view .update-card') || {}).textContent || '',
    tried: sessionStorage.getItem('fitfree.autoUpdate')
  }));
  console.log('D 手动一键更新后:', JSON.stringify({ navBefore, navAfter, bar: afterApply.bar }));
  check('一键更新 → 重载一次（含清理 _u 的历史记录替换）后恢复可用页面，不会反复刷新', (navAfter === navBefore + 1 || navAfter === navBefore + 2) && afterApply.alive, { navBefore, navAfter });
  check('D 流程无控制台错误', errD.length === 0, errD.slice(0, 3));
  await ctxD.close();

  /* ============ E 真实 Service Worker 热更新（拷贝站点 + 二次部署 v4.14.1） ============ */
  const tmpSite = path.join(os.tmpdir(), 'fitfree-update-site');
  try { fs.rmSync(tmpSite, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  fs.cpSync(SRC, tmpSite, { recursive: true });
  const srv = spawn('python', ['-m', 'http.server', '8091'], { cwd: tmpSite, stdio: 'ignore' });
  const up = await waitPort('http://127.0.0.1:8091/index.html', 30);
  check('临时更新站点已启动 (8091)', up);
  const ctxE = await browser.createBrowserContext();
  const pe = await ctxE.newPage();
  const errE = [];
  pe.on('pageerror', (e) => errE.push(e.message));
  pe.on('console', (m) => { if (m.type() === 'error') errE.push(m.text()); });
  await pe.setViewport({ width: 1100, height: 860 });
  await pe.goto('http://127.0.0.1:8091/index.html', { waitUntil: 'networkidle2' });
  let swReady = false;
  for (let i = 0; i < 30 && !swReady; i++) {
    swReady = await pe.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const keys = await caches.keys();
      return !!(reg && reg.active && navigator.serviceWorker.controller && keys.indexOf('fitfree-shell-v40') >= 0);
    });
    if (!swReady) await sleep(200);
  }
  const e0 = await pe.evaluate(async () => ({ keys: await caches.keys(), ctrl: !!navigator.serviceWorker.controller }));
  check('首次打开：SW v27 激活并接管，预缓存 fitfree-shell-v40', swReady && e0.keys.join() === 'fitfree-shell-v40' && e0.ctrl, e0);
  const cachedN = await pe.evaluate(async () => {
    const c = await caches.open('fitfree-shell-v40');
    const ks = await c.keys();
    const names = ks.map((r) => r.url.split('/').pop().split('?')[0] || '/');
    return { n: ks.length, hasDetail: names.indexOf('anim-detail.js') >= 0, hasMusic: names.indexOf('music.js') >= 0, hasVoice: names.indexOf('voice.js') >= 0, hasVer: names.indexOf('version.json') >= 0 };
  });
  check('预缓存包含新资源（anim-detail.js / music.js / voice.js / version.json）', cachedN.n >= 17 && cachedN.hasDetail && cachedN.hasMusic && cachedN.hasVoice && cachedN.hasVer, cachedN);

  /* 模拟线上二次部署：升到 4.14.1 / sw v27 */
  const bump = (file, from, to) => {
    const p = path.join(tmpSite, file);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split(from).join(to));
  };
  bump('sw.js', "fitfree-shell-v40", "fitfree-shell-v41");
  bump('sw.js', "const VERSION = '4.14.0'", "const VERSION = '4.14.1'");
  fs.writeFileSync(path.join(tmpSite, 'version.json'), JSON.stringify({ version: '4.14.1', build: '2026-12-30', cache: 'fitfree-shell-v41', notes: ['热更新实测：v4.14.1 已发布'] }, null, 2));
  bump('js/app.js', "const APP_VERSION = '4.14.0'", "const APP_VERSION = '4.14.1'");

  await pe.evaluate(() => { try { sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())); } catch (e) {} location.hash = '#me'; });
  await sleep(500);
  await pe.evaluate(() => document.querySelector('#view .update-card [data-action="check-update"]').click());
  let e1 = { bar: '', waiting: false, card: '' };
  for (let i = 0; i < 50; i++) {
    await sleep(200);
    e1 = await pe.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      return { bar: (document.querySelector('#update-bar-root .update-bar') || {}).textContent || '', waiting: !!(reg && reg.waiting), card: (document.querySelector('#view .update-card') || {}).textContent || '' };
    }).catch(() => e1);
    if (/4\.14\.1/.test(e1.bar) && e1.waiting) break;
  }
  check('检查更新 → 发现 v4.14.1：浮条 + 版本卡 + SW 进入 waiting', /发现新版本 v4\.14\.1/.test(e1.bar) && /热更新实测/.test(e1.bar) && e1.waiting && /一键更新/.test(e1.card), { bar: e1.bar, waiting: e1.waiting });

  /* 一键更新：SKIP_WAITING → controllerchange → 自动刷新 */
  let navE = 0;
  pe.on('framenavigated', (f) => { if (f === pe.mainFrame()) navE++; });
  await pe.evaluate(() => document.querySelector('#update-bar-root [data-action="apply-update"]').click());
  let updated = false;
  for (let i = 0; i < 60 && !updated; i++) {
    await sleep(200);
    updated = await pe.evaluate(() => {
      const c = document.querySelector('#view .update-card');
      return !!(c && /v4\.14\.1/.test(c.textContent) && window.FitAnim && window.FitMusic && window.FIT_DETAIL && document.querySelectorAll('.dd-angle').length >= 0);
    }).catch(() => false);
  }
  await sleep(600);
  const e2 = await pe.evaluate(async () => ({
    keys: await caches.keys(),
    ctrl: !!navigator.serviceWorker.controller,
    card: (document.querySelector('#view .update-card') || {}).textContent.slice(0, 30),
    bar: !!document.querySelector('#update-bar-root .update-bar'),
    foot: (document.querySelector('.foot-note') || {}).textContent || '',
    detail: Object.keys(window.FIT_DETAIL || {}).length,
    music: !!window.FitMusic
  })).catch((e) => ({ err: e.message }));
  check('一键更新 → 自动刷新为新版 v4.14.1（旧缓存清掉，只剩 fitfree-shell-v41）', updated && e2.keys && e2.keys.join() === 'fitfree-shell-v41' && e2.ctrl && /v4\.14\.1/.test(e2.card || '') && /v4\.14\.1/.test(e2.foot || '') && e2.detail === 87 && e2.music, { updated, navE, e2 });
  check('更新完成后不再提示新版本（浮条收起）', e2.bar === false, { bar: e2.bar });
  /* 更新后新资源完整可用：重新打开动作详情有多角度 */
  await pe.evaluate(() => { location.hash = '#ex/pushup-standard'; });
  await sleep(700);
  const e3 = await pe.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { card: !!root.querySelector('.demo-card'), angles: root.querySelectorAll('.dd-angle').length, views: root.querySelectorAll('.demo-view').length };
  });
  check('更新后新功能完整（详情页多角度讲解 9 视角）', e3.card && e3.angles === 9 && e3.views === 9, e3);
  check('E 流程无控制台错误', errE.length === 0, errE.slice(0, 3));
  await ctxE.close();

  /* ============ F 移动端适配（390 宽） ============ */
  const ctxM = await browser.createBrowserContext();
  const pm = await ctxM.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push(e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push(m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  /* 抑制启动自动重载，只观察浮条与布局 */
  await pm.evaluateOnNewDocument(() => { try { sessionStorage.setItem('fitfree.autoUpdate', String(Date.now())); } catch (e) { /* ignore */ } });
  await pm.setRequestInterception(true);
  pm.on('request', (req) => {
    if (req.url().indexOf('version.json') >= 0) req.respond({ status: 200, contentType: 'application/json', headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ version: '9.9.9', notes: ['移动端浮条样式验证'] }) });
    else req.continue();
  });
  await pm.goto(ROOT + '#ex/pushup-standard', { waitUntil: 'networkidle2' });
  await sleep(700);
  const mEx = await pm.evaluate(() => {
    const de = document.documentElement;
    const card = document.querySelector('#sheet-root .demo-card');
    const dd = document.querySelector('#sheet-root .da-grid');
    const r = dd.getBoundingClientRect();
    return { doc: de.scrollWidth, win: window.innerWidth, cardW: Math.round(card.getBoundingClientRect().width), ddRight: Math.round(r.right), ddLeft: Math.round(r.left), overflowEls: Array.from(document.querySelectorAll('#sheet-root *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).length };
  });
  check('移动端 390：详情页多角度面板不横向溢出', mEx.doc <= mEx.win && mEx.overflowEls === 0 && mEx.cardW <= 390, mEx);
  await pm.evaluate(() => { location.hash = '#me'; });
  await sleep(2100);
  const mM = await pm.evaluate(() => {
    const de = document.documentElement;
    const bars = document.querySelector('#update-bar-root .update-bar');
    const mc = document.querySelector('#view .music-card');
    const rows = mc ? Array.from(mc.querySelectorAll('.dm-row, .chip, .btn')).map((n) => Math.round(n.getBoundingClientRect().right)) : [];
    return { doc: de.scrollWidth, win: window.innerWidth, bar: bars ? Math.round(bars.getBoundingClientRect().width) : 0, barRight: bars ? Math.round(bars.getBoundingClientRect().right) : 0, musicW: mc ? Math.round(mc.getBoundingClientRect().right) : 0, maxRow: rows.length ? Math.max.apply(null, rows) : 0 };
  });
  check('移动端 390：热更新浮条不超出屏幕，「我的」音乐卡不溢出', mM.doc <= mM.win && mM.bar > 300 && mM.barRight <= 390 && mM.musicW <= 390 && mM.maxRow <= 390, mM);
  await pm.screenshot({ path: 'C:/Users/Administrator/AppData/Local/Temp/fit-test/shots/m-update-bar.png' });
  await pm.evaluate(() => { location.hash = '#ex/pushup-standard'; });
  await sleep(700);
  await pm.screenshot({ path: 'C:/Users/Administrator/AppData/Local/Temp/fit-test/shots/m-detail.png', fullPage: false });
  await pm.evaluate(() => { document.querySelector('#sheet-root .sheet-scroll').scrollTop = 520; });
  await sleep(300);
  await pm.screenshot({ path: 'C:/Users/Administrator/AppData/Local/Temp/fit-test/shots/m-detail-2.png' });
  check('F 移动端无控制台错误', errM.length === 0, errM.slice(0, 3));
  await ctxM.close();

  /* 清理临时站点 */
  try { srv.kill(); } catch (e) { /* ignore */ }
  await sleep(300);
  try { fs.rmSync(tmpSite, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { console.log('清理临时站点失败（忽略）:', e.message); }

  await browser.close();
  const pass = results.filter((r) => r.ok).length;
  console.log('\n=== 合计 ' + pass + '/' + results.length + ' 通过 ===');
  const fails = results.filter((r) => !r.ok).map((r) => r.name);
  if (fails.length) console.log('失败项:\n - ' + fails.join('\n - '));
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('测试脚本异常:', e); process.exit(2); });
