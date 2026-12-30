/* v4.10.0 牛马一分钟 · 5 个小游戏端到端验证：
   A 数据：5 个游戏（勾脚泵血 / 提踵泵血 / 坐姿收膝 / 夹肩胛 / 腿后侧拉伸），各自 100 拍谱面（24 / 36 / 40）、节奏速度、口令、目标、插画；最佳成绩按游戏分开存
   B 页面：#office hero 里 5 个游戏选择芯片（切换后标题 / 示意 / 按钮 / 最佳成绩跟着变，选择会记住）
   C 游戏：以「提踵泵血」为例，标题 / 口令 / 音块字 / 目标 / 插画 / 肌肉图切换，自动跟练计分（不用点屏幕），结算记录「工位跟练游戏 · 提踵 100/100」，最佳成绩写入独立键；关闭后 hero 显示该游戏最佳；切到「夹肩胛」不带过来
   D 深链：#office/game/tuck、#office/game/stretch 直接进入对应游戏（「收」/「伸」与「放松」口令、1 秒一拍的慢节奏）
   E 移动端 390：hero 游戏条不撑破页面、游戏布局不溢出
   F 版本号 / SW 缓存名 / 预缓存 37 项
   运行前提：仓库根目录起静态服务，FIT_BASE 可覆盖地址 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const BASE = ROOT.replace(/index\.html.*$/, '');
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
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);

  /* ============ A 数据：5 个小游戏 + 各自谱面 ============ */
  const data = await page.evaluate(() => {
    const O = window.FitOffice;
    if (!O) return null;
    const ids = ['pump', 'heel', 'tuck', 'scap', 'stretch'];
    const rows = O.GAMES.map((g) => {
      const C = O.chart(g.id);
      return {
        id: g.id, name: g.name, hit: g.hit, rest: g.rest, note: g.note, left: g.left, right: g.right,
        goal: g.goal, art: g.art, mimg: g.muscle.img, beatMs: g.beatMs,
        total: C.total, endAt: C.endAt, segs: C.segments.map((s) => s.len).join('/'), game: C.game,
        seg0Both: C.beats.slice(0, 24).every((b) => b.l && b.r),
        seg1Alt: C.beats.slice(24, 60).every((b, i) => (i % 2 === 0 ? (b.l && !b.r) : (!b.l && b.r))),
        seg2n: C.beats.slice(60).length,
        bad: C.beats.filter((b) => !b.l && !b.r).length,
        ranks: C.segments.map((s) => s.rank),
        mix: g.mix.join('')
      };
    });
    return { ids: O.GAMES.map((g) => g.id), rows: rows, gameFallback: O.game('nope').id, chartSame: O.chart('heel').endAt === O.chart('heel').endAt };
  });
  check('FitOffice.GAMES 共 5 个牛马一分钟小游戏：勾脚泵血 / 提踵泵血 / 坐姿收膝 / 夹肩胛 / 腿后侧拉伸',
    data && data.ids.join(',') === 'pump,heel,tuck,scap,stretch' && data.rows.map((r) => r.name).join('/') === '勾脚泵血/提踵泵血/坐姿收膝/夹肩胛/腿后侧拉伸' && data.gameFallback === 'pump',
    data && data.rows.map((r) => r.name));
  check('每个游戏 100 拍三段（24 全双押 + 36 左右交替 + 40 变奏）、节奏速度不同（900 / 860 / 920 / 880 / 1000ms）',
    data && data.rows.every((r) => r.total === 100 && r.segs === '24/36/40' && r.seg0Both && r.seg1Alt && r.seg2n === 40 && r.bad === 0 && r.game === r.id) &&
    data.rows.map((r) => r.beatMs).join(',') === '900,860,920,880,1000' &&
    data.rows.map((r) => r.endAt).join(',') === '92900,88900,94900,90900,102900',
    data && data.rows.map((r) => r.id + ':' + r.beatMs + '/' + r.endAt));
  check('5 个游戏口令与目标各不相同：勾·放下/工位勾脚，踮·落下/工位提踵，收·放/坐姿收膝，夹·打开/夹肩胛，伸·放松/交替前伸',
    data && data.rows.map((r) => r.hit + r.rest).join(',') === '勾放下,踮落下,收放,夹打开,伸放松' &&
    data.rows.map((r) => r.goal).join('/') === '工位勾脚 100 次/工位提踵 100 次/坐姿收膝 100 次/夹肩胛 100 次/交替前伸 100 次' &&
    data.rows.every((r) => r.left && r.right && r.left !== r.right && r.note === r.hit),
    data && data.rows.map((r) => r.hit + '/' + r.left + r.right));
  check('每个游戏都有自己的场景插画与肌肉示意小图（路径互不相同）',
    data && data.rows.every((r) => /^media\/office\/og-[\w-]+\.webp$/.test(r.art) && /^media\/office\/og-m?-?[\w-]+\.webp$/.test(r.mimg)) &&
    new Set(data.rows.map((r) => r.art)).size === 5 && new Set(data.rows.map((r) => r.mimg)).size === 5,
    data && data.rows.map((r) => r.art.split('/').pop() + ' + ' + r.mimg.split('/').pop()));

  /* 最佳成绩按游戏分开存：默认勾脚仍用老键，其余用 :id 后缀，互不影响 */
  const bk = await page.evaluate(() => {
    const O = window.FitOffice;
    const a = O.saveBest({ score: 42, perfect: 30, maxCombo: 20, grade: 'C' }, 'heel');
    const dup = O.saveBest({ score: 42, perfect: 10, maxCombo: 5, grade: 'C' }, 'heel');
    const up = O.saveBest({ score: 60, perfect: 50, maxCombo: 30, grade: 'B' }, 'heel');
    return {
      a: a, dup: dup, up: up, heel: O.best('heel'), pump: O.best('pump'), pumpDefault: O.best(),
      baseRaw: localStorage.getItem('fitfree.v1:officeGameBest'),
      heelRaw: JSON.parse(localStorage.getItem('fitfree.v1:officeGameBest:heel') || 'null'),
      all: Object.keys(O.bestAll())
    };
  });
  check('最佳成绩按游戏分开存：提踵 42 → 同分不覆盖 → 60 刷新；勾脚（老键）不受影响',
    bk.a === true && bk.dup === false && bk.up === true && bk.heel && bk.heel.score === 60 && bk.heel.grade === 'B' &&
    !bk.pump && !bk.pumpDefault && !bk.baseRaw && bk.heelRaw && bk.heelRaw.score === 60 && bk.all.join(',') === 'heel',
    bk);
  await page.evaluate(() => { try { localStorage.removeItem('fitfree.v1:officeGameBest:heel'); } catch (e) {} });

  /* ============ B 页面：hero 里的 5 个游戏选择 ============ */
  await page.goto(BASE + '?r=' + Date.now() + '#office', { waitUntil: 'networkidle2' });
  await sleep(900);
  const hero0 = await page.evaluate(() => {
    const chips = Array.prototype.slice.call(document.querySelectorAll('.om-games .om-game'));
    const active = document.querySelector('.om-game.active');
    return {
      n: chips.length,
      names: chips.map((c) => (c.querySelector('b') || {}).textContent || ''),
      active: active ? active.dataset.id : '',
      h2: (document.querySelector('.om-hero h2') || {}).textContent || '',
      cmd: (document.querySelector('.om-demo-cmd') || {}).textContent || '',
      demoNotes: Array.prototype.map.call(document.querySelectorAll('.om-demo-note'), (x) => x.textContent),
      laneL: (document.querySelector('.om-demo-lane.l b') || {}).textContent || '',
      btn: (document.querySelector('[data-action="office-game-open"]') || {}).textContent || '',
      best: (document.querySelector('.om-best') || {}).textContent || ''
    };
  });
  check('hero 底部 5 个游戏选择芯片，默认选中「勾脚泵血」（示意「放下 / 勾」、按钮「开始「勾脚泵血」」、还没玩过）',
    hero0.n === 5 && hero0.names.join('/') === '勾脚泵血/提踵泵血/坐姿收膝/夹肩胛/腿后侧拉伸' && hero0.active === 'pump' &&
    /牛马一分钟 · 勾脚泵血/.test(hero0.h2) && hero0.cmd === '放下' && hero0.demoNotes.every((t) => t === '勾') &&
    /L · 左脚/.test(hero0.laneL) && /开始「勾脚泵血」/.test(hero0.btn) && /还没玩过/.test(hero0.best),
    { active: hero0.active, h2: hero0.h2, best: hero0.best });

  /* 切换到「提踵泵血」：标题 / 示意字 / 示意口令 / 按钮跟着变，并记住选择 */
  await page.evaluate(() => document.querySelector('.om-game[data-id="heel"]').click());
  await sleep(350);
  const hero1 = await page.evaluate(() => {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem('fitfree.v1')) || {}; } catch (e) { /* ignore */ }
    return {
      active: (document.querySelector('.om-game.active') || {}).dataset.id || '',
      pressed: (document.querySelector('.om-game.active') || {}).getAttribute('aria-pressed'),
      h2: (document.querySelector('.om-hero h2') || {}).textContent || '',
      cmd: (document.querySelector('.om-demo-cmd') || {}).textContent || '',
      demoNotes: Array.prototype.map.call(document.querySelectorAll('.om-demo-note'), (x) => x.textContent),
      btn: (document.querySelector('[data-action="office-game-open"]') || {}).textContent || '',
      meta: (document.querySelector('.om-hero-meta') || {}).textContent || '',
      saved: saved.officeGame,
      cards: document.querySelectorAll('.om-card').length
    };
  });
  check('点「提踵泵血」→ 标题「牛马一分钟 · 提踵泵血」、示意「落下 / 踮」、约 1 分 29 秒、按钮「开始「提踵泵血」」，选择写入本机',
    hero1.active === 'heel' && hero1.pressed === 'true' && /牛马一分钟 · 提踵泵血/.test(hero1.h2) && hero1.cmd === '落下' &&
    hero1.demoNotes.every((t) => t === '踮') && /开始「提踵泵血」/.test(hero1.btn) && /1 分 29 秒/.test(hero1.meta) &&
    hero1.saved === 'heel' && hero1.cards === 11,
    { active: hero1.active, h2: hero1.h2, meta: hero1.meta, saved: hero1.saved });

  /* ============ C 游戏：以「提踵泵血」为例 ============ */
  await page.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(1600);
  const gm = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    const art = document.querySelector('.og-art'), mi = document.querySelector('.og-muscle img');
    const st = G.state();
    return {
      open: G.isOpen(), game: st.game, name: st.gameName, beatMs: st.beatMs, total: st.total,
      title: (document.querySelector('.og-title') || {}).textContent || '',
      pads: Array.prototype.map.call(document.querySelectorAll('.og-pad b'), (b) => b.textContent),
      notes: Array.prototype.map.call(document.querySelectorAll('.og-note'), (n) => n.textContent).every((t) => t === '踮'),
      noteN: document.querySelectorAll('.og-note').length,
      goal: (document.querySelector('.og-goal') || {}).textContent || '',
      rank: (document.querySelector('#og-rank') || {}).textContent || '',
      steps: Array.prototype.map.call(document.querySelectorAll('.og-step-head b'), (b) => b.textContent),
      muscle: (document.querySelector('.og-muscle span') || {}).textContent || '',
      artSrc: art ? art.getAttribute('src') : '', artOk: !!(art && art.complete && art.naturalWidth > 0),
      mSrc: mi ? mi.getAttribute('src') : '', mOk: !!(mi && mi.complete && mi.naturalWidth > 0),
      cmd: (document.querySelector('#og-cmd') || {}).textContent || '',
      autoTxt: (document.querySelector('.og-auto') || {}).textContent || '',
      hitBtns: document.querySelectorAll('[data-og="hit"]').length
    };
  });
  check('打开游戏 → 标题「牛马一分钟 · 提踵泵血」、按钮「左脚 / 右脚」、音块全是「踮」、目标「工位提踵 100 次」、段位「脚跟开工」',
    gm.open && gm.game === 'heel' && gm.name === '提踵泵血' && gm.beatMs === 860 && gm.total === 100 &&
    /牛马一分钟·提踵泵血/.test(gm.title.replace(/\s+/g, '')) && gm.pads.join('/') === '左脚/右脚' && gm.notes && gm.noteN > 100 &&
    gm.goal === '工位提踵 100 次' && gm.rank === '脚跟开工' && gm.steps.join('/') === '双脚同步/左右交替/变奏挑战' && gm.cmd === '准备' && /自动跟练/.test(gm.autoTxt) && gm.hitBtns === 0,
    { title: gm.title, pads: gm.pads, goal: gm.goal, rank: gm.rank, noteN: gm.noteN });
  check('提踵游戏的场景插画（og-heel.webp）与肌肉小图（og-m-heel.webp：小腿后侧 · 小腿三头肌）加载成功',
    /og-heel\.webp$/.test(gm.artSrc) && gm.artOk && /og-m-heel\.webp$/.test(gm.mSrc) && gm.mOk && /小腿后侧/.test(gm.muscle) && /小腿三头肌/.test(gm.muscle),
    { art: gm.artSrc, m: gm.mSrc, muscle: gm.muscle });

  /* 自动跟练：提踵第 1、2 拍（t = 2400 / 3260）自动到线 → 完美 2 分（不用点屏幕） */
  await page.evaluate(() => { window.FitOfficeGame._seek(window.FitOffice.chart('heel').beats[1].t); });
  await sleep(140);
  const hit1 = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    const st = G.state();
    const auto = G._hit('l');
    return { st: st, ws: (document.getElementById('og-score') || {}).textContent, wc: (document.getElementById('og-combo') || {}).textContent, cmd: (document.querySelector('#og-cmd') || {}).textContent || '', auto: auto };
  });
  check('提踵自动跟练：seek 到第 2 拍（t=3260）→ 不用点屏幕自动完美 2 分、连击 2、漏拍 0、大字变「踮」，手动 _hit 返回 auto',
    hit1.st.score === 2 && hit1.st.perfect === 2 && hit1.st.combo === 2 && hit1.st.miss === 0 && hit1.ws === '2' && hit1.wc === '2' && hit1.cmd === '踮' && hit1.auto && hit1.auto.ok === false && hit1.auto.why === 'auto',
    { score: hit1.st.score, perfect: hit1.st.perfect, combo: hit1.st.combo, cmd: hit1.cmd, auto: hit1.auto });

  /* 结算：跳到曲终 → 结算面板 / 记录名「工位跟练游戏 · 提踵 1/100」/ 独立最佳成绩键 */
  const recBefore = await page.evaluate(() => { try { return ((JSON.parse(localStorage.getItem('fitfree.v1')) || {}).records || []).length; } catch (e) { return -1; } });
  await page.evaluate(() => { window.FitOfficeGame._seek(window.FitOffice.chart('heel').endAt + 60); });
  await sleep(350);
  const fin = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    let recs = [], pumpBest = null, heelBest = null;
    try { recs = (JSON.parse(localStorage.getItem('fitfree.v1')) || {}).records || []; } catch (e) { /* ignore */ }
    try { pumpBest = localStorage.getItem('fitfree.v1:officeGameBest'); } catch (e) { /* ignore */ }
    try { heelBest = JSON.parse(localStorage.getItem('fitfree.v1:officeGameBest:heel') || 'null'); } catch (e) { /* ignore */ }
    const res = document.getElementById('og-res');
    return {
      st: G.state(), text: res ? res.textContent : '', recs: recs.length, last: recs[recs.length - 1] || null,
      pumpBest: pumpBest, heelBest: heelBest, bestApi: window.FitOffice.best('heel'), pumpApi: window.FitOffice.best('pump')
    };
  });
  check('提踵结算：「提踵泵血完成！」、自动满分 100/100、用时 01:29、S 级；记录「工位跟练游戏 · 提踵 100/100」；最佳写入独立键，勾脚键仍为空',
    fin.st.state === 'result' && fin.st.result && fin.st.result.game === 'heel' && /提踵泵血完成/.test(fin.text) && /01:29/.test(fin.text) &&
    fin.st.score === 100 && fin.st.perfect === 100 && fin.st.miss === 0 && fin.st.result.grade === 'S' && fin.recs === recBefore + 1 &&
    fin.last && fin.last.name === '工位跟练游戏 · 提踵 100/100' && fin.heelBest && fin.heelBest.score === 100 && fin.heelBest.grade === 'S' && !fin.pumpBest && !fin.pumpApi && fin.bestApi && fin.bestApi.score === 100,
    { state: fin.st.state, last: fin.last && fin.last.name, heel: fin.heelBest, pumpBest: fin.pumpBest });

  /* 关闭 → hero 显示提踵最佳；切到「夹肩胛」→ 仍是还没玩过（成绩分开）；切回提踵仍显示 1 */
  await page.evaluate(() => document.querySelector('#og-res [data-og="close"]').click());
  await sleep(450);
  const closed = await page.evaluate(() => ({
    root: !!document.getElementById('office-game-root'), lock: document.body.classList.contains('og-open') || document.documentElement.classList.contains('og-open'),
    active: (document.querySelector('.om-game.active') || {}).dataset.id || '', best: (document.querySelector('.om-best') || {}).textContent || '',
    btn: (document.querySelector('[data-action="office-game-open"]') || {}).textContent || ''
  }));
  check('关闭结算面板 → 回办公室页，hero 仍选中「提踵泵血」并显示最佳 100 / 100 · S 级',
    !closed.root && !closed.lock && closed.active === 'heel' && /最佳\s*100\s*\/\s*100/.test(closed.best) && /开始「提踵泵血」/.test(closed.btn),
    closed);
  await page.evaluate(() => document.querySelector('.om-game[data-id="scap"]').click());
  await sleep(300);
  const scapH = await page.evaluate(() => ({
    active: (document.querySelector('.om-game.active') || {}).dataset.id || '',
    h2: (document.querySelector('.om-hero h2') || {}).textContent || '',
    cmd: (document.querySelector('.om-demo-cmd') || {}).textContent || '',
    notes: Array.prototype.map.call(document.querySelectorAll('.om-demo-note'), (x) => x.textContent),
    best: (document.querySelector('.om-best') || {}).textContent || '',
    btn: (document.querySelector('[data-action="office-game-open"]') || {}).textContent || ''
  }));
  check('切到「夹肩胛」→ 标题「牛马一分钟 · 夹肩胛」、示意「打开 / 夹」、最佳成绩不串（还没玩过）',
    scapH.active === 'scap' && /牛马一分钟 · 夹肩胛/.test(scapH.h2) && scapH.cmd === '打开' && scapH.notes.every((t) => t === '夹') && /还没玩过/.test(scapH.best) && /开始「夹肩胛」/.test(scapH.btn),
    scapH);
  await page.screenshot({ path: path.join(SHOTS, 'v462-games-office.png') });
  await page.evaluate(() => document.querySelector('.om-game[data-id="heel"]').click());
  await sleep(300);
  const backHeel = await page.evaluate(() => (document.querySelector('.om-best') || {}).textContent || '');
  check('切回「提踵泵血」→ hero 最佳成绩还是 100 / 100', /最佳\s*100\s*\/\s*100/.test(backHeel), backHeel);
  await page.screenshot({ path: path.join(SHOTS, 'v462-games-office.png') });

  /* ============ D 深链：直接进入指定游戏 ============ */
  await page.goto(BASE + '?r=' + Date.now() + '#office/game/tuck', { waitUntil: 'networkidle2' });
  await sleep(1700);
  const deepTuck = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    if (!G || !G.isOpen()) return { open: false };
    const st = G.state();
    G._seek(2400 + 40);
    return {
      open: true, game: st.game, beatMs: st.beatMs, title: (document.querySelector('.og-title') || {}).textContent || '',
      cmdHit: (document.querySelector('#og-cmd') || {}).textContent || '', act: (document.querySelector('#og-cmd') || {}).getAttribute('data-act'),
      pads: Array.prototype.map.call(document.querySelectorAll('.og-pad b'), (b) => b.textContent),
      notes: Array.prototype.map.call(document.querySelectorAll('.og-note'), (n) => n.textContent).every((t) => t === '收'),
      goal: (document.querySelector('.og-goal') || {}).textContent || '',
      muscle: (document.querySelector('.og-muscle span') || {}).textContent || '',
      art: (document.querySelector('.og-art') || {}).getAttribute('src') || ''
    };
  });
  await sleep(80);
  check('深链 #office/game/tuck → 直接进入「坐姿收膝」：按钮「左膝 / 右膝」、音块「收」、口令「收」、目标「坐姿收膝 100 次」、og-tuck 插画',
    deepTuck.open && deepTuck.game === 'tuck' && deepTuck.beatMs === 920 && /坐姿收膝/.test(deepTuck.title) && deepTuck.cmdHit === '收' && deepTuck.act === 'hit' &&
    deepTuck.pads.join('/') === '左膝/右膝' && deepTuck.notes && deepTuck.goal === '坐姿收膝 100 次' && /og-tuck\.webp$/.test(deepTuck.art) && /og-m-tuck\.webp$/.test(JSON.stringify(deepTuck)) === false && /下腹|髂腰肌/.test(deepTuck.muscle),
    deepTuck);
  await page.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(350);

  await page.goto(BASE + '?r=' + Date.now() + '#office/game/stretch', { waitUntil: 'networkidle2' });
  await sleep(1700);
  const deepStretch = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    if (!G || !G.isOpen()) return { open: false };
    const st = G.state();
    G._seek(2400 + 60);
    return { open: true, game: st.game, beatMs: st.beatMs };
  });
  await sleep(90);
  const deepS2 = await page.evaluate(() => ({ hit: document.getElementById('og-cmd').textContent, act: document.getElementById('og-cmd').getAttribute('data-act'), pads: Array.prototype.map.call(document.querySelectorAll('.og-pad b'), (b) => b.textContent), goal: (document.querySelector('.og-goal') || {}).textContent || '', muscle: (document.querySelector('.og-muscle span') || {}).textContent || '', art: (document.querySelector('.og-art') || {}).getAttribute('src') || '' }));
  await page.evaluate(() => { window.FitOfficeGame._seek(2400 + 1500); });
  await sleep(70);
  const deepS3 = await page.evaluate(() => ({ rest: document.getElementById('og-cmd').textContent, act: document.getElementById('og-cmd').getAttribute('data-act') }));
  check('深链 #office/game/stretch → 「腿后侧拉伸」1 秒一拍慢节奏：口令「伸」↔「放松」、按钮「左腿 / 右腿」、目标「交替前伸 100 次」、og-stretch 插画',
    deepS2 && deepStretch.open && deepStretch.game === 'stretch' && deepStretch.beatMs === 1000 && deepS2.hit === '伸' && deepS2.act === 'hit' &&
    deepS2.pads.join('/') === '左腿/右腿' && deepS2.goal === '交替前伸 100 次' && /og-stretch\.webp$/.test(deepS2.art) && /大腿后侧|腘绳肌/.test(deepS2.muscle) &&
    deepS3.rest === '放松' && deepS3.act === 'rest',
    { hit: deepS2 && deepS2.hit, rest: deepS3.rest, act: deepS3.act, beatMs: deepStretch.beatMs });
  await page.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(350);
  const afterClose = await page.evaluate(() => ({ hash: location.hash, view: !!document.querySelector('.om-hero'), active: (document.querySelector('.om-game.active') || {}).dataset.id || '', cards: document.querySelectorAll('.om-card').length }));
  check('从深链游戏关闭 → 回到办公室页（地址回到 #office，仍选中「腿后侧拉伸」，11 张卡都在）', afterClose.hash === '#office' && afterClose.view && afterClose.active === 'stretch' && afterClose.cards === 11, afterClose);

  check('桌面全程 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 4));

  /* ============ E 移动端 390 ============ */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pm.goto(BASE + '?r=' + Date.now() + '#office', { waitUntil: 'networkidle2' });
  await sleep(1000);
  const mob = await pm.evaluate(() => {
    const vw = window.innerWidth;
    const bar = document.querySelector('.om-games');
    const hero = document.querySelector('.om-hero');
    const br = bar ? bar.getBoundingClientRect() : null, hr = hero ? hero.getBoundingClientRect() : null;
    return {
      chips: document.querySelectorAll('.om-game').length, sw: document.documentElement.scrollWidth, iw: vw,
      barW: br ? Math.round(br.width) : 0, barScroll: bar ? bar.scrollWidth : 0, heroR: hr ? Math.ceil(hr.right) : 0, heroW: hr ? Math.round(hr.width) : 0,
      active: (document.querySelector('.om-game.active') || {}).dataset.id || ''
    };
  });
  check('移动端 390 办公室页：5 个游戏芯片横向可滑（不撑破页面，0 横向溢出、左右 10px 呼吸边），仍记住上次玩的「腿后侧拉伸」',
    mob.chips === 5 && mob.sw <= mob.iw && mob.barW <= 390 && mob.heroR <= 390 && mob.heroW <= mob.iw - 16 && mob.barScroll > mob.barW && mob.active === 'stretch',
    mob);
  await pm.screenshot({ path: path.join(SHOTS, 'v462-games-mobile.png') });
  await pm.evaluate(() => document.querySelector('.om-game[data-id="tuck"]').click());
  await sleep(300);
  await pm.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(1300);
  const mg = await pm.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { w: Math.round(b.width), t: Math.round(b.top), b: Math.round(b.bottom) }; };
    const ctrl = r('.og-ctrl');
    return { game: window.FitOfficeGame.state().game, wrap: r('.og-wrap'), track: r('.og-track'), stage: r('.og-stage'), pads: r('.og-pads'), ctrl: ctrl, sw: document.documentElement.scrollWidth, iw: window.innerWidth, ih: window.innerHeight };
  });
  check('移动端 390 打开「坐姿收膝」游戏：铺满 390 宽、0 横向溢出、控制条贴底、按钮在舞台上方',
    mg.game === 'tuck' && mg.wrap.w === 390 && mg.sw <= mg.iw && mg.track.t > 0 && mg.stage && mg.ctrl.b <= mg.ih + 1 && mg.ctrl.b >= mg.ih - 40 && mg.pads.b < mg.stage.t,
    { game: mg.game, wrap: mg.wrap, track: mg.track, stage: mg.stage, ctrl: mg.ctrl, ih: mg.ih, sw: mg.sw });
  await pm.screenshot({ path: path.join(SHOTS, 'v462-games-game-mobile.png') });
  await pm.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(250);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await pm.close();

  /* ============ F 版本 / 缓存 / 预缓存 ============ */
  const repo = process.env.FIT_REPO || path.join(__dirname, '..');
  const meta = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js', 'app.js'), 'utf8');
  check('版本 4.10.0 / 缓存 fitfree-shell-v36（app.js / sw.js / version.json 一致）',
    meta.version === '4.10.0' && meta.cache === 'fitfree-shell-v36' && /const CACHE = 'fitfree-shell-v36'/.test(swSrc) && /const VERSION = '4\.10\.0'/.test(swSrc) && /const APP_VERSION = '4\.10\.0'/.test(appSrc),
    { v: meta.version, c: meta.cache });
  const assets = (swSrc.match(/const ASSETS = \[([\s\S]*?)\];/) || [])[1] || '';
  const list = (assets.match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1));
  const need = ['./js/office.js', './js/office-game.js', './media/office/og-worker.webp', './media/office/og-heel.webp', './media/office/og-tuck.webp', './media/office/og-scap.webp', './media/office/og-stretch.webp', './media/office/og-m-heel.webp', './media/office/og-m-tuck.webp', './media/office/og-m-scap.webp', './media/office/og-m-stretch.webp'];
  check('SW 预缓存 37 项，含 5 个游戏的场景插画与 5 张肌肉示意小图（文件都在仓库里）',
    list.length === 37 && need.every((x) => list.indexOf(x) > -1 && fs.existsSync(path.join(repo, x.replace(/^\.\//, '')))),
    { n: list.length, miss: need.filter((x) => list.indexOf(x) < 0) });

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.10.0 牛马一分钟 · 5 个小游戏：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
