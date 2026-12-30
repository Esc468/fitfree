/* v4.6.1 办公室轻健身（1–2 分钟独立小锻炼）+「牛马一分钟 · 工位跟练」节奏游戏 端到端验证：
   A 数据：11 个 1–2 分钟小锻炼（60 / 90 / 120 秒），动作全部来自动作库（办公室 8 个坐姿动作）；100 拍谱面（24 / 36 / 40 三段）
   B 页面：#office 视图（牛马一分钟 hero + 分类筛选 + 11 张卡片 + 看示范 + 开始跟练走播放器 + 完成写记录）
   C 游戏：DOM 结构、完美 / 漏拍判定、键盘 A / L、暂停继续、慢练 0.8×、音效开关、结算评级 + 最佳成绩 + 记录、再来一遍、关闭、深链 #office/game
   D 移动端 390：0 横向溢出、游戏布局贴底不溢出、触屏 pointerdown 判定
   E 版本号 / SW 缓存名 / 预缓存 27 项（含 office.js / office-game.js / 两张插画）
   运行前提：仓库根目录起静态服务，FIT_BASE 指向 index.html */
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

  /* ============ A 数据：1–2 分钟小锻炼 + 谱面 ============ */
  const data = await page.evaluate(() => {
    const O = window.FitOffice;
    if (!O) return null;
    const ids = (typeof EXERCISES !== 'undefined' ? EXERCISES : []).map((e) => e.id);
    const miss = [];
    const rows = O.SESSIONS.map((s) => {
      const sec = O.totalSec(s);
      O.exList(s).forEach((id) => { if (ids.indexOf(id) < 0) miss.push(s.id + ':' + id); });
      return { id: s.id, sec: sec, label: O.durLabel(s), cat: s.cat, n: s.items.length };
    });
    const C = O.chart();
    const segs = C.segments.map((s) => s.len);
    const empty = C.beats.filter((b) => !b.l && !b.r).length;
    const both = C.beats.filter((b) => b.l && b.r).length;
    const seg0Both = C.beats.slice(0, 24).every((b) => b.l && b.r);
    const seg1Alt = C.beats.slice(24, 60).every((b, i) => (i % 2 === 0 ? (b.l && !b.r) : (!b.l && b.r)));
    const seg2Both = C.beats.slice(60).filter((b) => b.l && b.r).length;
    return {
      sessions: rows.length, rows: rows, missBad: miss,
      cats: O.CATS.map((c) => c.key), catSum: O.CATS.filter((c) => c.key !== 'all').reduce((a, c) => a + O.list(c.key).length, 0),
      best: O.best(), chart: { total: C.total, segs: segs, lead: C.leadMs, beat: C.beatMs, endAt: C.endAt, empty: empty, both: both, seg0Both: seg0Both, seg1Alt: seg1Alt, seg2Both: seg2Both },
      judge: [O.judge(0), O.judge(109), O.judge(110), O.judge(111), O.judge(229), O.judge(230), O.judge(-110), O.judge(-111)],
      rating: [O.rating({ score: 100, perfect: 90 }), O.rating({ score: 95, perfect: 60 }), O.rating({ score: 80, perfect: 10 }), O.rating({ score: 60, perfect: 0 }), O.rating({ score: 10, perfect: 0 })]
    };
  });
  check('FitOffice 已加载：11 个独立小锻炼，全部 60–120 秒（1 分钟 / 1 分 30 秒 / 2 分钟）',
    data && data.sessions === 11 && data.rows.every((r) => r.sec >= 60 && r.sec <= 120 && ['1 分钟', '1 分 30 秒', '2 分钟'].indexOf(r.label) > -1),
    data ? data.rows.map((r) => r.id + '=' + r.sec + 's/' + r.label) : null);
  check('小锻炼只用动作库里的动作（8 个办公室坐姿动作），分类合计 = 11',
    data && data.missBad.length === 0 && data.catSum === 11 && data.cats.length === 5 && data.cats[0] === 'all',
    data ? { bad: data.missBad, catSum: data.catSum } : null);
  check('谱面 100 拍、三段 24 / 36 / 40、无空拍、01 全双押、02 左右交替、03 含变奏双押',
    data && data.chart.total === 100 && data.chart.segs.join('/') === '24/36/40' && data.chart.empty === 0 && data.chart.seg0Both && data.chart.seg1Alt && data.chart.seg2Both >= 10 && data.chart.endAt <= 120000 && data.chart.endAt >= 60000,
    data ? data.chart : null);
  check('判定窗口：±110ms 完美 / ±230ms 不错 / 超出不计数；评级 S/A/B/C/D',
    data && data.judge.join(',') === 'perfect,perfect,perfect,good,good,good,perfect,good' && data.rating.join('') === 'SABCD',
    data ? { judge: data.judge, rating: data.rating } : null);

  /* ============ B 首页入口 + 办公室轻健身页 ============ */
  const entry = await page.evaluate(() => {
    const a = document.querySelector('.hub-link[data-view="office"]');
    return { exists: !!a, action: a ? a.getAttribute('data-action') : '', text: a ? a.textContent : '', oldPlan: !!document.querySelector('.hub-link[data-action="open-plan"]') };
  });
  check('首页「发现」里的上班也能练 → 进入办公室轻健身页（不再是旧套餐弹层），副标题写明「1–2 分钟小锻炼」',
    entry.exists && entry.action === 'nav' && /上班也能练/.test(entry.text) && /1–2 分钟/.test(entry.text) && /工位跟练游戏/.test(entry.text) && !entry.oldPlan, entry);
  await page.evaluate(() => document.querySelector('.hub-link[data-view="office"]').click());
  await sleep(500);

  const pg = await page.evaluate(() => {
    const cards = Array.prototype.slice.call(document.querySelectorAll('.om-card'));
    return {
      cards: cards.length,
      durs: cards.map((c) => (c.querySelector('.om-dur') || {}).textContent || ''),
      starts: cards.every((c) => !!c.querySelector('[data-action="office-start"]')),
      demos: cards.every((c) => !!c.querySelector('[data-action="open-ex"]')),
      hero: !!document.querySelector('.om-hero'),
      heroTitle: (document.querySelector('.om-hero h2') || {}).textContent || '',
      heroBtn: !!document.querySelector('.om-hero [data-action="office-game-open"]'),
      heroNotes: document.querySelectorAll('.om-demo-note').length,
      chips: Array.prototype.map.call(document.querySelectorAll('.om-chips .chip'), (c) => c.textContent),
      title: (document.querySelector('#view .topbar') || {}).textContent || '',
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });
  check('办公室页：牛马一分钟 hero（示意轨道 4 个「勾」块 + 开始按钮）+ 11 张时长卡（开始 / 看示范）+ 5 个分类',
    pg.cards === 11 && pg.starts && pg.demos && pg.hero && /牛马一分钟/.test(pg.heroTitle) && pg.heroBtn && pg.heroNotes === 4 && pg.chips.join('/') === '全部/泵血循环/核心臀腿/肩背体态/拉伸放松' && pg.overflow === 0,
    { cards: pg.cards, heroNotes: pg.heroNotes, chips: pg.chips });
  check('每张卡片都标着 1 分钟 / 1 分 30 秒 / 2 分钟（不再是一整套 7 分钟套餐）',
    pg.durs.length === 11 && pg.durs.every((d) => /1 分钟|1 分 30 秒|2 分钟/.test(d)) && pg.durs.filter((d) => d === '1 分钟').length >= 7,
    pg.durs);
  check('页面标题写明「1–2 分钟，坐着就能做」', /上班也能练/.test(pg.title) && /1–2 分钟/.test(pg.title), pg.title.slice(0, 60));
  await page.screenshot({ path: path.join(SHOTS, 'v460-office.png') });

  /* 分类筛选 */
  await page.evaluate(() => document.querySelector('.om-chips .chip[data-val="pump"]').click());
  await sleep(250);
  const flt = await page.evaluate(() => ({
    n: document.querySelectorAll('.om-card').length,
    cats: Array.prototype.map.call(document.querySelectorAll('.om-card'), (c) => c.getAttribute('data-cat')),
    active: (document.querySelector('.om-chips .chip.active') || {}).textContent
  }));
  check('分类筛选「泵血循环」→ 只剩 3 张泵血小锻炼（高亮当前分类）', flt.n === 3 && flt.cats.every((c) => c === 'pump') && flt.active === '泵血循环', flt);
  await page.evaluate(() => document.querySelector('.om-chips .chip[data-val="all"]').click());
  await sleep(250);
  check('切回「全部」→ 恢复 11 张', (await page.evaluate(() => document.querySelectorAll('.om-card').length)) === 11);

  /* 看示范：打开动作详情弹层再关闭 */
  await page.evaluate(() => document.querySelector('.om-card [data-action="open-ex"]').click());
  await sleep(400);
  const sheet = await page.evaluate(() => ({ open: !!document.querySelector('.sheet'), text: (document.querySelector('.sheet') || {}).textContent || '' }));
  check('「看示范」→ 打开动作详情弹层（坐姿抬脚尖）', sheet.open && /坐姿抬脚尖/.test(sheet.text), sheet.text.slice(0, 40));
  await page.evaluate(() => document.querySelector('.sheet [data-action="close-sheet"]').click());
  await sleep(250);

  /* 开始 1 分钟小锻炼 → 播放器 → 跳过三段完成 → 写入记录 → 回首页 */
  await page.evaluate(() => document.querySelector('.om-card [data-action="office-start"]').click());
  await sleep(500);
  const pl = await page.evaluate(() => ({
    player: !!document.querySelector('.player'),
    title: (document.querySelector('.player .pt-title b') || {}).textContent || '',
    name: (document.querySelector('.player-name') || {}).textContent || '',
    sub: (document.querySelector('.player-sub') || {}).textContent || '',
    view: document.querySelectorAll('#view .om-card').length
  }));
  check('点「开始」→ 全屏跟练播放器：标题「勾脚泵血 · 1 分钟」，第一项动作「坐姿抬脚尖」',
    pl.player && /勾脚泵血 · 1 分钟/.test(pl.title) && /坐姿抬脚尖/.test(pl.name) && /胫骨前肌|小腿前侧/.test(pl.sub), pl);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(() => { const b = document.querySelector('.player [data-action="player-skip"]'); if (b) b.click(); });
    await sleep(160);
  }
  await sleep(300);
  const done = await page.evaluate(() => {
    let recs = [];
    try { recs = (JSON.parse(localStorage.getItem('fitfree.v1')) || {}).records || []; } catch (e) { /* ignore */ }
    return {
      done: !!document.querySelector('.player-done'),
      text: (document.querySelector('.player-done') || {}).textContent || '',
      recs: recs.map((r) => ({ name: r.name, min: r.minutes })),
      last: recs[recs.length - 1] || null
    };
  });
  check('小锻炼完成 → 结算页「训练完成！」并写入一条训练记录（勾脚泵血 · 1 分钟）',
    done.done && /训练完成/.test(done.text) && done.recs.length === 1 && /勾脚泵血 · 1 分钟/.test(done.recs[0].name) && done.last && done.last.minutes >= 1,
    done.recs);
  await page.screenshot({ path: path.join(SHOTS, 'v460-mini-done.png') });
  await page.evaluate(() => document.querySelector('.player-done [data-action="player-home"]').click());
  await sleep(400);
  check('结算点「返回首页」→ 回到首页总览', (await page.evaluate(() => !!document.querySelector('.hub-grid'))));
  await page.evaluate(() => document.querySelector('.hub-link[data-view="office"]').click());
  await sleep(400);

  /* ============ C 游戏：牛马一分钟 · 工位跟练 ============ */
  await page.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(700);
  await page.waitForFunction(() => {
    const a = document.querySelector('.og-art'), m = document.querySelector('.og-muscle img');
    return !!(a && a.complete && a.naturalWidth > 0 && m && m.complete && m.naturalWidth > 0);
  }, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { window.FitOfficeGame._seek(0); });   /* 图片等待可能耗掉前奏：回到起点再读初始画面 */
  await sleep(160);
  const g0 = await page.evaluate(() => {
    const st = window.FitOfficeGame ? window.FitOfficeGame.state() : null;
    const art = document.querySelector('.og-art'), cal = document.querySelector('.og-muscle img');
    return {
      root: !!document.getElementById('office-game-root'),
      st: st,
      notes: document.querySelectorAll('.og-note').length,
      dots: document.querySelectorAll('.og-dots i').length,
      steps: Array.prototype.map.call(document.querySelectorAll('.og-step .og-step-head'), (n) => n.textContent.trim().replace(/\s+/g, ' ')),
      segCur: document.querySelectorAll('.og-step.cur').length,
      lanes: document.querySelectorAll('.og-lane').length,
      pads: document.querySelectorAll('.og-pad').length,
      score: (document.getElementById('og-score') || {}).textContent,
      totalTxt: (document.querySelector('.og-score span') || {}).textContent,
      cmd: (document.getElementById('og-cmd') || {}).textContent,
      rank: (document.getElementById('og-rank') || {}).textContent,
      cue: (document.getElementById('og-cue') || {}).textContent,
      goal: (document.querySelector('.og-goal') || {}).textContent,
      artOk: !!(art && art.complete && art.naturalWidth > 0),
      calfOk: !!(cal && cal.complete && cal.naturalWidth > 0),
      bodyLock: document.body.classList.contains('og-open') && document.documentElement.classList.contains('og-open'),
      ctrl: document.querySelectorAll('.og-ctrl .og-ic').length
    };
  });
  check('点「开始牛马一分钟」→ 全屏游戏：138 个「勾」块 / 100 个进度点 / 3 段步骤 / 2 条轨道 / 2 个按键',
    g0.root && g0.st && g0.st.state === 'play' && g0.notes === 138 && g0.dots === 100 && g0.steps.length === 3 && g0.lanes === 2 && g0.pads === 2,
    { notes: g0.notes, dots: g0.dots, steps: g0.steps, lanes: g0.lanes });
  check('游戏初始画面：0 / 100、大字「准备」、当前段位「双脚开工」、提示「双脚一起勾…」、目标「工位勾脚 100 次」',
    g0.score === '0' && /100/.test(g0.totalTxt) && g0.cmd === '准备' && g0.rank === '双脚开工' && /双脚一起勾/.test(g0.cue) && /工位勾脚 100 次/.test(g0.goal) && g0.segCur === 1,
    { cmd: g0.cmd, rank: g0.rank, cue: g0.cue });
  check('插画（工位勾脚）与小腿肌肉小图均已加载，页面滚动已锁定，控制条 5 个按钮',
    g0.artOk && g0.calfOk && g0.bodyLock && g0.ctrl === 5, { art: g0.artOk, calf: g0.calfOk, lock: g0.bodyLock, ctrl: g0.ctrl });
  await page.screenshot({ path: path.join(SHOTS, 'v460-game.png') });

  /* 指令大字：到拍前显示「勾」，拍间显示「放下」 */
  await page.evaluate(() => { window.FitOfficeGame._seek(2360); });
  await sleep(50);
  const cmd1 = await page.evaluate(() => ({ txt: document.getElementById('og-cmd').textContent, act: document.getElementById('og-cmd').getAttribute('data-act') }));
  await page.evaluate(() => { window.FitOfficeGame._seek(2850); });
  await sleep(50);
  const cmd2 = await page.evaluate(() => ({ txt: document.getElementById('og-cmd').textContent, act: document.getElementById('og-cmd').getAttribute('data-act') }));
  check('大字指令跟着拍点走：拍点附近显示「勾」（黄），拍与拍之间显示「放下」（青）',
    cmd1.txt === '勾' && cmd1.act === 'hit' && cmd2.txt === '放下' && cmd2.act === 'rest', { cmd1: cmd1, cmd2: cmd2 });

  /* 判定：双押拍 完美 */
  const h1 = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    G._seek(3300);
    const a = G._hit('l');
    const mid = G.state();
    const b = G._hit('r');
    return { a: a, mid: mid, b: b, st: G.state(), judge: (document.getElementById('og-judge') || {}).textContent, judgeCls: (document.getElementById('og-judge') || {}).className, ws: (document.getElementById('og-score') || {}).textContent, wc: (document.getElementById('og-combo') || {}).textContent, dot1: document.querySelectorAll('.og-dots i')[1].className };
  });
  check('双押拍（第 2 拍 t=3300）：先按左脚只算单侧（不计分），再按右脚 → 完美 +1 分、连击 1、大数字与进度点同步',
    h1.a.ok && h1.a.grade === 'perfect' && h1.mid.score === 0 && h1.b.ok && h1.st.score === 1 && h1.st.combo === 1 && h1.st.perfect === 1 && h1.ws === '1' && h1.wc === '1' && /perfect/.test(h1.judgeCls) && /hit/.test(h1.dot1),
    { mid: h1.mid.score, st: h1.st, judge: h1.judge });
  await page.screenshot({ path: path.join(SHOTS, 'v460-game-hit.png') });

  /* 漏拍：越过第 3 拍（t=4200）判定窗口不按 → 漏拍、连击归零、进度点标红 */
  await page.evaluate(() => { window.FitOfficeGame._seek(4200 + 320); });
  await sleep(180);
  const m1 = await page.evaluate(() => {
    const G = window.FitOfficeGame; const st = G.state();
    return { st: st, judge: (document.getElementById('og-judge') || {}).textContent, judgeCls: (document.getElementById('og-judge') || {}).className, dot2: document.querySelectorAll('.og-dots i')[2].className, wc: (document.getElementById('og-combo') || {}).textContent };
  });
  check('漏拍：越过判定窗口未按 → 记 1 次漏拍、连击归零、提示「漏拍」、该拍进度点标红',
    m1.st.score === 1 && m1.st.miss === 2 && m1.st.combo === 0 && m1.wc === '0' && m1.judge === '漏拍' && /miss/.test(m1.judgeCls) && /miss/.test(m1.dot2),
    { st: { score: m1.st.score, miss: m1.st.miss, combo: m1.st.combo }, judge: m1.judge, dot2: m1.dot2 });

  /* 键盘 A / L 判定（第 4 拍 t=5100，双押） */
  const hk = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    G._seek(5100);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true, cancelable: true }));
    return G.state();
  });
  check('电脑键盘：A 打左脚、L 打右脚（第 4 拍双押）→ 再得 1 分、完美 +1、连击回到 1',
    hk.score === 2 && hk.perfect === 2 && hk.combo === 1 && hk.miss === 2, { score: hk.score, perfect: hk.perfect, combo: hk.combo });

  /* 暂停 / 继续（按钮 + 遮罩） */
  await page.evaluate(() => document.querySelector('.og-pause').click());
  await sleep(160);
  const pz = await page.evaluate(() => ({ st: window.FitOfficeGame.state().state, mask: !document.getElementById('og-mask').hidden, cls: window.FitOfficeGame.state().state }));
  await page.evaluate(() => document.querySelector('#og-mask [data-og="resume"]').click());
  await sleep(160);
  const rs = await page.evaluate(() => ({ st: window.FitOfficeGame.state().state, mask: document.getElementById('og-mask').hidden }));
  check('暂停 → 出现「已暂停」遮罩并冻结计时；点「继续跟练」→ 恢复', pz.st === 'pause' && pz.mask && rs.st === 'play' && rs.mask === true, { pz: pz, rs: rs });

  /* 慢练 0.8× + 音效开关 */
  await page.evaluate(() => document.querySelector('.og-speed').click());
  await sleep(120);
  const sp = await page.evaluate(() => ({ rate: window.FitOfficeGame.state().rate, txt: document.querySelector('.og-speed').textContent, cls: document.querySelector('.og-speed').className }));
  await page.evaluate(() => document.querySelector('.og-speed').click());
  await sleep(120);
  const sp2 = await page.evaluate(() => ({ rate: window.FitOfficeGame.state().rate, txt: document.querySelector('.og-speed').textContent }));
  check('「慢练」切换：1× → 0.8×（按钮高亮）→ 再点回 1×', sp.rate === 0.8 && sp.txt === '0.8×' && /on/.test(sp.cls) && sp2.rate === 1 && sp2.txt === '1×', { sp: sp, sp2: sp2 });
  await page.evaluate(() => document.querySelector('.og-snd').click());
  await sleep(100);
  const snd = await page.evaluate(() => ({ sound: window.FitOfficeGame.state().sound, saved: localStorage.getItem('fitfree.v1:officeGameSound'), pressed: document.querySelector('.og-snd').getAttribute('aria-pressed') }));
  await page.evaluate(() => document.querySelector('.og-snd').click());
  await sleep(100);
  const snd2 = await page.evaluate(() => ({ sound: window.FitOfficeGame.state().sound, saved: localStorage.getItem('fitfree.v1:officeGameSound') }));
  check('音效开关：关闭后写入本机偏好（0）且状态为静音，再点恢复', snd.sound === false && snd.saved === '0' && snd.pressed === 'false' && snd2.sound === true && snd2.saved === '1', { off: snd, on: snd2 });

  /* 结算：跳到曲终 → 评级 / 数据 / 最佳成绩 / 记录 */
  const recBefore = await page.evaluate(() => { try { return ((JSON.parse(localStorage.getItem('fitfree.v1')) || {}).records || []).length; } catch (e) { return -1; } });
  await page.evaluate(() => { window.FitOfficeGame._seek(window.FitOffice.chart().endAt + 60); });
  await sleep(350);
  const fin = await page.evaluate(() => {
    const G = window.FitOfficeGame;
    let recs = [];
    try { recs = (JSON.parse(localStorage.getItem('fitfree.v1')) || {}).records || []; } catch (e) { /* ignore */ }
    const res = document.getElementById('og-res');
    const card = document.querySelector('.og-res-card');
    let best = null;
    try { best = JSON.parse(localStorage.getItem('fitfree.v1:officeGameBest')); } catch (e) { /* ignore */ }
    return {
      st: G.state(), hidden: res ? res.hidden : null, text: res ? res.textContent : '', grade: card ? card.getAttribute('data-grade') : '',
      best: best, bestApi: window.FitOffice.best(), recs: recs.length, lastRec: recs[recs.length - 1] || null,
      retry: !!document.querySelector('#og-res [data-og="retry"]'), back: !!document.querySelector('#og-res [data-og="close"]')
    };
  });
  check('100 拍走完 → 结算面板：等级 / 命中拍数 / 完美拍 / 最高连击 / 用时，按钮「再来一遍 / 返回」',
    fin.st.state === 'result' && fin.hidden === false && fin.grade === 'D' && /工位跟练完成/.test(fin.text) && /命中拍数/.test(fin.text) && /完美拍/.test(fin.text) && /最高连击/.test(fin.text) && /用时/.test(fin.text) && fin.retry && fin.back,
    { state: fin.st.state, grade: fin.grade, text: fin.text.slice(0, 60) });
  check('结算成绩 = 命中 2 / 100、完美 2、用时 01:33；最佳成绩写入本机，训练记录 +1（工位跟练游戏）',
    fin.st.score === 2 && fin.st.perfect === 2 && fin.st.miss === 98 && /01:33/.test(fin.text) && fin.best && fin.best.score === 2 && fin.bestApi && fin.bestApi.score === 2 && fin.recs === recBefore + 1 && fin.lastRec && /工位跟练游戏 · 勾脚 2\/100/.test(fin.lastRec.name),
    { st: { score: fin.st.score, perfect: fin.st.perfect, miss: fin.st.miss }, best: fin.best, recs: fin.recs, last: fin.lastRec });
  await page.screenshot({ path: path.join(SHOTS, 'v460-game-result.png') });

  /* 再来一遍 → 新一局从 0 开始 */
  await page.evaluate(() => document.querySelector('#og-res [data-og="retry"]').click());
  await sleep(400);
  const again = await page.evaluate(() => ({ st: window.FitOfficeGame.state(), score: (document.getElementById('og-score') || {}).textContent, resHidden: document.getElementById('og-res').hidden, cmd: (document.getElementById('og-cmd') || {}).textContent, heroBest: '' }));
  check('「再来一遍」→ 重开新一局：0 分、结算面板收起、指令回到「准备」', again.st.state === 'play' && again.st.score === 0 && again.st.combo === 0 && again.score === '0' && again.resHidden === true && again.cmd === '准备', { st: again.st.state, score: again.st.score, cmd: again.cmd });

  /* 关闭游戏 → 回办公室页（hero 显示最佳成绩） */
  await page.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(400);
  const closed = await page.evaluate(() => ({
    root: !!document.getElementById('office-game-root'),
    open: window.FitOfficeGame.isOpen(),
    lock: document.body.classList.contains('og-open') || document.documentElement.classList.contains('og-open'),
    cards: document.querySelectorAll('.om-card').length,
    bestTxt: (document.querySelector('.om-best') || {}).textContent || '',
    scrollOk: document.documentElement.scrollHeight > window.innerHeight
  }));
  check('点 ✕ 关闭游戏 → 全屏层移除、滚动解锁、回到办公室页，hero 显示「最佳 2 / 100 · D 级」',
    !closed.root && !closed.open && !closed.lock && closed.cards === 11 && /最佳\s*2\s*\/\s*100/.test(closed.bestTxt) && closed.scrollOk, closed);

  /* 关闭后键盘不再被游戏截走：点开一个动作详情弹层，按 Escape 能关闭 */
  await page.evaluate(() => document.querySelector('.om-card [data-action="open-ex"]').click());
  await sleep(350);
  await page.keyboard.press('Escape');
  await sleep(300);
  check('游戏关闭后按键交还页面：Escape 正常关闭动作详情弹层', !(await page.evaluate(() => !!document.querySelector('.sheet'))));

  /* 深链 #office/game 直接进入游戏 */
  await page.goto(BASE + '?r=' + Date.now() + '#office/game', { waitUntil: 'networkidle2' });
  await sleep(800);
  const deep = await page.evaluate(() => ({ root: !!document.getElementById('office-game-root'), st: window.FitOfficeGame ? window.FitOfficeGame.state().state : '', cards: document.querySelectorAll('.om-card').length }));
  check('深链 #office/game → 直接打开办公室页并进入游戏（游玩中，底层 11 张卡仍在）', deep.root && deep.st === 'play' && deep.cards === 11, deep);
  await page.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(300);

  /* ============ D 移动端 390 ============ */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pm.goto(BASE + '?r=' + Date.now() + '#office', { waitUntil: 'networkidle2' });
  await sleep(900);
  const mo = await pm.evaluate(() => {
    const vw = window.innerWidth;
    const cards = Array.prototype.slice.call(document.querySelectorAll('.om-card'));
    const hero = document.querySelector('.om-hero');
    const hr = hero ? hero.getBoundingClientRect() : null;
    return {
      cards: cards.length, sw: document.documentElement.scrollWidth, iw: vw,
      maxRight: Math.max.apply(null, cards.map((c) => Math.ceil(c.getBoundingClientRect().right)).concat(hr ? [Math.ceil(hr.right)] : [0])),
      heroW: hr ? Math.round(hr.width) : 0
    };
  });
  check('移动端 390 办公室页：0 横向溢出、11 张卡单列不超出、hero 不超出视口', mo.cards === 11 && mo.sw <= mo.iw && mo.maxRight <= mo.iw && mo.heroW <= 390, mo);
  await pm.evaluate(() => window.scrollTo(0, 0));
  await pm.screenshot({ path: path.join(SHOTS, 'v460-office-mobile.png') });

  await pm.evaluate(() => document.querySelector('[data-action="office-game-open"]').click());
  await sleep(1000);
  const mg = await pm.evaluate(() => {
    const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right), b: Math.round(b.bottom) }; };
    const ctrl = r('.og-ctrl');
    return {
      wrap: r('.og-wrap'), track: r('.og-track'), stage: r('.og-stage'), pads: r('.og-pads'), ctrl: ctrl, lanes: r('.og-lanes'), cmd: r('.og-cmd'), hud: r('.og-hud'),
      sw: document.documentElement.scrollWidth, iw: window.innerWidth, ih: window.innerHeight,
      state: window.FitOfficeGame.state().state
    };
  });
  check('移动端 390 游戏：铺满 390 宽、0 横向溢出、轨道 ≥ 120 高、控制条贴底不超出 844',
    mg.state === 'play' && mg.wrap.w === 390 && mg.sw <= mg.iw && mg.track.h >= 120 && mg.stage.h >= 90 && mg.ctrl.b <= mg.ih + 1 && mg.ctrl.b >= mg.ih - 40 && mg.pads.b < mg.stage.t,
    { wrap: mg.wrap, trackH: mg.track.h, stageH: mg.stage.h, ctrl: mg.ctrl, ih: mg.ih, sw: mg.sw });
  await pm.screenshot({ path: path.join(SHOTS, 'v460-game-mobile.png') });

  /* 触屏：pointerdown 点在左右大按钮上 → 双押拍命中 */
  const touch = await pm.evaluate(() => {
    const G = window.FitOfficeGame;
    G._seek(6000);
    const fire = (sel) => { const e = document.querySelector(sel); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); };
    fire('.og-pad.l');
    fire('.og-pad.r');
    return G.state();
  });
  await sleep(120);
  check('移动端触屏：pointerdown 点「左脚 / 右脚」大按钮 → 双押拍完美命中 +1 分', touch.score === 1 && touch.perfect === 1 && touch.combo === 1, { score: touch.score, perfect: touch.perfect });

  /* 点轨道本身也能判定（中途漏掉的拍不计入得分，seek 到后面一个双押拍再打） */
  const touch2 = await pm.evaluate(() => {
    const G = window.FitOfficeGame;
    G._seek(7800);
    const fire = (sel) => { const e = document.querySelector(sel); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' })); };
    fire('.og-track[data-side="l"]');
    fire('.og-track[data-side="r"]');
    return G.state();
  });
  check('移动端触屏：直接点左右轨道同样判定（后面一个双押拍再 +1 分）', touch2.score === 2 && touch2.perfect === 2, { score: touch2.score, perfect: touch2.perfect });
  await pm.evaluate(() => document.querySelector('.og-top [data-og="close"]').click());
  await sleep(250);
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await pm.close();

  check('桌面全程 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 4));

  /* ============ E 版本 / 缓存 / 预缓存 ============ */
  const repo = process.env.FIT_REPO || path.join(__dirname, '..');
  const meta = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js', 'app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  check('版本 4.6.1 / 缓存 fitfree-shell-v31（app.js / sw.js / version.json 一致）',
    meta.version === '4.6.1' && meta.cache === 'fitfree-shell-v31' && /const CACHE = 'fitfree-shell-v31'/.test(swSrc) && /const VERSION = '4\.6\.1'/.test(swSrc) && /const APP_VERSION = '4\.6\.1'/.test(appSrc),
    { v: meta.version, c: meta.cache });
  const assets = (swSrc.match(/const ASSETS = \[([\s\S]*?)\];/) || [])[1] || '';
  const list = (assets.match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1));
  const need = ['./js/office.js', './js/office-game.js', './media/office/og-worker.webp', './media/office/og-calf.webp'];
  check('SW 预缓存 27 项，含 office.js / office-game.js / 工位插画 / 小腿肌肉小图',
    list.length === 27 && need.every((x) => list.indexOf(x) > -1) && need.every((x) => fs.existsSync(path.join(repo, x.replace(/^\.\//, '')))),
    { n: list.length, miss: need.filter((x) => list.indexOf(x) < 0) });
  check('index.html 先加载 office.js → office-game.js，再加载 app.js',
    /js\/office\.js[\s\S]*js\/office-game\.js[\s\S]*js\/app\.js/.test(htmlSrc) && !/js\/app\.js[\s\S]*js\/office\.js/.test(htmlSrc.replace(/<script src="js\/office[\s\S]*?<\/script>/g, '')));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.6.1 办公室轻健身 + 牛马一分钟游戏：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
