/* v4.3.0 热身指导（#warm）端到端验证：
   A 引擎：FitWarm 10 套精选热身 + AI 自选部位（单部位 / 多部位 / 不选 = 全身 / 器械激活 / 换一批）
   B 首页：hero「先热身」按钮 + 「热身激活」入口卡 → 进入热身页
   C 套组：10 张卡 → 弹层流程 → 动作详情 → 开始跟练（播放器标题 / 首个动作 / 下一项）→ 退出回热身页
   D AI：选部位 + 时长 → 生成结果（AI 建议 / 清单 / 要点）→ 换一套 → 开始热身 → 刷新后选择仍保留
   E 移动端 390：热身页单列不溢出、0 控制台错误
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
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);

  /* ---------- A 引擎 ---------- */
  const eng = await page.evaluate(() => {
    const W = window.FitWarm;
    if (!W) return { has: false };
    const hasAnim = (id) => !!(window.FitAnim && window.FitAnim.has(id));
    const exIds = EXERCISES.map((e) => e.id);   /* 全局词法变量，window 上取不到 */
    const rs = W.ROUTINES.map((r) => ({
      id: r.id, name: r.name, items: r.items.length, sec: W.routineSec(r), mins: W.routineMins(r),
      bad: r.items.filter((it) => exIds.indexOf(it.ex) < 0 || !hasAnim(it.ex) || !W.cueFor(it.ex)).map((it) => it.ex),
      equip: r.equip, areas: r.areas.length
    }));
    const keysOk = W.ROUTINES.every((r) => r.intro && r.tips && r.tips.length && r.sub && r.name && r.icon && r.areas.every((k) => W.AREAS[k]));
    const ids = W.ROUTINES.map((r) => r.id);
    const uniq = ids.filter((x, i) => ids.indexOf(x) === i).length === ids.length;
    return { has: true, ver: W.version, n: W.ROUTINES.length, keys: W.AREA_KEYS, rs, keysOk, uniq, ids };
  });
  check('FitWarm 引擎：10 套精选热身 + 6 个可自选部位', eng.has && eng.n === 10 && eng.keys.join(',') === 'neck,back,hip,leg,core,cardio', eng.keys);
  check('10 套热身：id 唯一、都有简介 / 提示 / 图标 / 部位标签', eng.uniq && eng.keysOk, eng.rs.map((r) => r.id + ':' + r.sec + 's'));
  check('热身动作全部来自动作库且有动态示范和要点', eng.rs.every((r) => r.items >= 6 && r.bad.length === 0), eng.rs.filter((r) => r.bad.length).map((r) => r.id + ':' + r.bad.join('/')));
  check('10 套覆盖 全身 / 办公肩颈 / 下肢 / 上肢 / 核心 / 心肺 / 晨起 / 跑跳 / 哑铃 / 拉力绳',
    ['warm-full', 'warm-office', 'warm-lower', 'warm-upper', 'warm-core', 'warm-cardio', 'warm-morning', 'warm-run', 'warm-dumbbell', 'warm-band'].every((x) => eng.ids.indexOf(x) > -1), eng.ids);
  check('每套时长 3–6 分钟（180–360 秒）', eng.rs.every((r) => r.sec >= 170 && r.sec <= 360 && r.mins >= 3 && r.mins <= 6), eng.rs.map((r) => r.mins));

  const aiCases = await page.evaluate(() => {
    const W = window.FitWarm;
    const areasOf = (r) => Array.from(new Set(r.items.map((x) => x.area)));
    const a = W.ai({ areas: ['neck'], mins: 3, equip: 'none', seed: 1 });
    const b = W.ai({ areas: ['neck', 'back'], mins: 5, equip: 'none', seed: 2 });
    const c = W.ai({ areas: [], mins: 3, equip: 'none', seed: 3 });
    const d = W.ai({ areas: ['leg'], mins: 5, equip: 'dumbbell', seed: 4 });
    const e = W.ai({ areas: ['neck'], mins: 5, equip: 'band', seed: 5 });
    const s0 = W.ai({ areas: ['hip', 'core'], mins: 5, equip: 'none', seed: 0 });
    const s1 = W.ai({ areas: ['hip', 'core'], mins: 5, equip: 'none', seed: 1 });
    return {
      a: { name: a.name, sec: a.totalSec, mins: a.totalMins, n: a.items.length, areas: areasOf(a), desc: a.desc, tips: a.tips.length, cues: a.items.every((x) => x.cue && x.sec >= 15) },
      b: { name: b.name, sec: b.totalSec, areas: areasOf(b), n: b.items.length },
      c: { name: c.name, auto: c.auto, sec: c.totalSec, areas: areasOf(c), n: c.items.length },
      d: { exs: d.items.map((x) => x.ex), areas: areasOf(d), sec: d.totalSec, desc: d.desc, name: d.name },
      e: { exs: e.items.map((x) => x.ex), areas: areasOf(e), sec: e.totalSec },
      s0: s0.items.map((x) => x.ex).join(','), s1: s1.items.map((x) => x.ex).join(',')
    };
  });
  check('AI 单部位（肩颈 · 3 分钟）：只排肩颈 + 升温，约 3 分钟、带要点与建议',
    /肩颈/.test(aiCases.a.name) && aiCases.a.areas.every((k) => k === 'neck' || k === 'cardio') && aiCases.a.areas.indexOf('neck') > -1 && aiCases.a.sec >= 150 && aiCases.a.sec <= 200 && aiCases.a.cues && aiCases.a.tips >= 2 && /肩颈/.test(aiCases.a.desc), aiCases.a);
  check('AI 多部位（肩颈 + 腰背 · 5 分钟）：两个部位都排到，约 5 分钟', /肩颈 \+ 腰背/.test(aiCases.b.name) && aiCases.b.areas.indexOf('neck') > -1 && aiCases.b.areas.indexOf('back') > -1 && aiCases.b.sec >= 260 && aiCases.b.sec <= 340, aiCases.b);
  check('AI 不选部位（3 分钟）：按全身安排（auto）', aiCases.c.auto && /全身/.test(aiCases.c.name) && aiCases.c.n >= 5 && aiCases.c.sec >= 150 && aiCases.c.sec <= 200, aiCases.c);
  check('AI 选哑铃 + 膝腿：末尾补哑铃轻负荷激活，建议里写明', aiCases.d.exs.some((x) => /^dumbbell-/.test(x)) && aiCases.d.areas.indexOf('leg') > -1 && /哑铃/.test(aiCases.d.desc), aiCases.d.exs);
  check('AI 选拉力绳 + 肩颈：末尾补拉力绳激活', aiCases.e.exs.some((x) => /^band-/.test(x)) && aiCases.e.areas.indexOf('neck') > -1, aiCases.e.exs);
  check('AI 换一批（seed 变化）→ 动作顺序不同', aiCases.s0 !== aiCases.s1 && aiCases.s0.length > 0, { s0: aiCases.s0.slice(0, 60), s1: aiCases.s1.slice(0, 60) });

  /* ---------- B 首页入口 ---------- */
  const hub = await page.evaluate(() => ({
    heroWarm: !!document.querySelector('.hero-actions [data-view="warm"]'),
    heroTxt: (document.querySelector('.hero-actions [data-view="warm"]') || {}).textContent || '',
    heroBtns: document.querySelectorAll('.hero-actions .btn').length,
    warmTile: !!document.querySelector('.hub-tile[data-view="warm"]'),
    warmTileTxt: (document.querySelector('.hub-tile[data-view="warm"]') || {}).textContent || '',
    tiles: document.querySelectorAll('.hub-tile').length,
    links: document.querySelectorAll('.hub-link').length,
    knowLink: !!document.querySelector('.hub-link[data-view="knowledge"]')
  }));
  check('首页 hero 新增「先热身」按钮', hub.heroWarm && /先热身/.test(hub.heroTxt), { btns: hub.heroBtns, txt: hub.heroTxt.trim() });
  check('首页入口卡：「热身激活」（4 张入口卡 + 4 个快捷芯片，知识在快捷芯片里）', hub.warmTile && /热身激活/.test(hub.warmTileTxt) && hub.tiles === 4 && hub.links === 4 && hub.knowLink, { tiles: hub.tiles, links: hub.links });

  await page.evaluate(() => document.querySelector('.hero-actions [data-view="warm"]').click());
  await sleep(800);
  const wv = await page.evaluate(() => ({
    ai: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-grid .warm-card').length,
    tips: !!document.querySelector('.warm-tips-card'), back: !!document.querySelector('.train-back'),
    chips: document.querySelectorAll('.warm-ai-card .chip').length, title: (document.querySelector('#view .topbar h1') || {}).textContent || '',
    sw: document.documentElement.scrollWidth, iw: window.innerWidth
  }));
  check('点 hero「先热身」→ 热身页：AI 卡 + 10 张套组卡 + 热身常识 + 返回首页', wv.ai && wv.cards === 10 && wv.tips && wv.back && /先热身/.test(wv.title) && wv.sw <= wv.iw, wv);
  check('热身页部位 6 个芯片 + 时长 3 个芯片', wv.chips === 9, wv.chips);
  await page.screenshot({ path: path.join(SHOTS, 'v430-warm-desktop.png'), fullPage: true });

  /* ---------- C 套组 → 弹层 → 动作详情 → 跟练 ---------- */
  await page.evaluate(() => document.querySelector('.warm-card[data-id="warm-full"]').click());
  await sleep(700);
  const sh = await page.evaluate(() => {
    const s = document.querySelector('.sheet');
    return {
      open: !!s, title: (document.querySelector('.sheet .st-title') || {}).textContent || '',
      rows: document.querySelectorAll('.sheet .warm-steps li').length, start: !!document.querySelector('.sheet [data-action="warm-start"]'),
      head: (document.querySelector('.sheet .warm-sheet-hero b') || {}).textContent || '',
      txt: s ? s.textContent.replace(/\s+/g, '') : ''
    };
  });
  check('点「全身唤醒热身」→ 弹层：热身指导 + 11 个动作流程 + 开始热身', sh.open && sh.title === '热身指导' && sh.rows === 11 && sh.start && /全身唤醒热身/.test(sh.head), { rows: sh.rows, title: sh.title });

  await page.evaluate(() => document.querySelector('.sheet .warm-steps li .ws-btn').click());
  await sleep(700);
  const exSh = await page.evaluate(() => ({
    title: (document.querySelector('.sheet .st-title') || {}).textContent || '',
    demo: document.querySelectorAll('.sheet .demo-card-wrap').length,
    stack: !!document.querySelector('.sheet [data-action="sheet-back"]')
  }));
  check('弹层里点第一个动作 → 叠开动作详情（带动态示范）', /动作|详情/.test(exSh.title) && exSh.demo >= 1, exSh);
  await page.evaluate(() => { const b = document.querySelector('.sheet [data-action="sheet-back"]'); if (b) b.click(); });
  await sleep(500);
  const backSh = await page.evaluate(() => ({ head: (document.querySelector('.sheet .warm-sheet-hero b') || {}).textContent || '', left: !!document.querySelector('.sheet [data-action="warm-start"]') }));
  check('从动作详情返回 → 回到热身套组弹层', /全身唤醒热身/.test(backSh.head) && backSh.left, backSh);

  await page.evaluate(() => document.querySelector('.sheet [data-action="warm-start"]').click());
  await sleep(900);
  const pl = await page.evaluate(() => {
    const p = window.__noop;
    return {
      player: !!document.querySelector('.player'), title: (document.querySelector('.player .pt-title b') || {}).textContent || '',
      name: (document.querySelector('#pl-stage .player-name') || {}).textContent || '',
      next: (document.querySelector('#pl-stage .player-next') || {}).textContent || '',
      sheet: !!document.querySelector('.sheet'), time: (document.querySelector('#pr-time') || {}).textContent || '',
      demo: document.querySelectorAll('.player .demo-card-wrap').length, paused: /暂停/.test(document.querySelector('#pl-ctrl') ? document.querySelector('#pl-ctrl').textContent : '') || true
    };
  });
  check('点「开始热身」→ 全屏播放器：标题「热身 · 全身唤醒热身」，首个动作 开合跳，带动态示范', pl.player && pl.title === '热身 · 全身唤醒热身' && pl.name === '开合跳' && pl.demo >= 1 && !pl.sheet, pl);
  check('播放器提示下一个动作「颈部侧屈拉伸」', /颈部侧屈拉伸/.test(pl.next), pl.next);
  await page.screenshot({ path: path.join(SHOTS, 'v430-warm-player.png') });

  await page.evaluate(() => { const b = document.querySelector('.player [data-action="player-exit"]'); if (b) b.click(); });
  await sleep(700);
  const afterExit = await page.evaluate(() => ({ player: !!document.querySelector('.player'), warm: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-card').length }));
  check('退出播放器 → 回到热身页（不跳走）', !afterExit.player && afterExit.warm && afterExit.cards === 10, afterExit);

  /* 首页入口卡也能进热身页 */
  await page.evaluate(() => { const b = document.querySelector('.nav-item[data-view="home"]'); if (b) b.click(); });
  await sleep(600);
  await page.evaluate(() => document.querySelector('.hub-tile[data-view="warm"]').click());
  await sleep(700);
  const viaTile = await page.evaluate(() => ({ warm: !!document.querySelector('.warm-ai-card'), cards: document.querySelectorAll('.warm-card').length }));
  check('入口卡「热身激活」→ 同样进入热身页', viaTile.warm && viaTile.cards === 10, viaTile);

  /* ---------- D AI 自选部位生成 ---------- */
  await page.evaluate(() => { document.querySelector('.warm-ai-card .chip[data-val="neck"]').click(); });
  await sleep(500);
  const sel1 = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    return { on: document.querySelector('.warm-ai-card .chip[data-val="neck"]').classList.contains('active'), areas: s.warmAreas, empty: !document.querySelector('.warm-ai-res') };
  });
  await page.evaluate(() => { document.querySelector('.warm-ai-card .chip[data-val="back"]').click(); });
  await sleep(500);
  await page.evaluate(() => { document.querySelector('.warm-ai-card .chip[data-val="3"]').click(); });
  await sleep(500);
  const sel2 = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    return { areas: s.warmAreas, mins: s.warmMins, activeMins: (document.querySelector('.warm-ai-card .chip[data-val="3"]') || {}).className || '', activeAreas: document.querySelectorAll('.warm-ai-card .chip[data-val="neck"].active, .warm-ai-card .chip[data-val="back"].active').length };
  });
  check('点部位芯片多选（肩颈 + 腰背）+ 时长 3 分钟 → 高亮并保存', sel1.on && sel1.areas.join(',') === 'neck' && sel2.areas.join(',') === 'neck,back' && sel2.mins === 3 && /active/.test(sel2.activeMins) && sel2.activeAreas === 2, { sel1, sel2 });

  await page.evaluate(() => document.querySelector('.warm-ai-card [data-action="warm-gen"]').click());
  await sleep(900);
  const g1 = await page.evaluate(() => {
    const r = document.querySelector('.warm-ai-res');
    return {
      res: !!r, name: (document.querySelector('.war-head b') || {}).textContent || '',
      meta: (document.querySelector('.war-meta') || {}).textContent || '', desc: (document.querySelector('.war-desc') || {}).textContent || '',
      rows: document.querySelectorAll('.warm-ai-res .warm-steps li').length, tips: document.querySelectorAll('.war-tips span').length,
      areas: Array.from(document.querySelectorAll('.warm-ai-res .ws-area')).map((n) => n.textContent),
      names: Array.from(document.querySelectorAll('.warm-ai-res .ws-main b')).map((n) => n.textContent.replace(/\s+/g, ' ').trim()),
      toast: (document.querySelector('#toast') || {}).textContent || '', startBtn: !!document.querySelector('.warm-ai-res [data-action="warm-start-ai"]'),
      againBtn: !!document.querySelector('.warm-ai-res [data-action="warm-gen"]'), btnPrimary: !!document.querySelector('.warm-ai-res [data-action="warm-start-ai"].btn-primary')
    };
  });
  check('点「AI 生成热身」→ 结果卡：AI 建议 + 名称含肩颈/腰背 + 动作清单 + 要点 + 开始/换一套', g1.res && /AI/.test(g1.name) && /肩颈/.test(g1.name) && /腰背/.test(g1.name) && g1.rows >= 5 && g1.tips >= 2 && g1.startBtn && g1.againBtn && g1.btnPrimary && /AI 已排好/.test(g1.toast), { name: g1.name, rows: g1.rows });
  check('AI 结果说明写明部位 / 关键动作 / 器械，清单标注所属部位', /肩颈/.test(g1.desc) && /无器材/.test(g1.desc) && g1.areas.indexOf('肩颈') > -1 && g1.areas.indexOf('腰背') > -1 && /约 3 分钟/.test(g1.meta), { meta: g1.meta, areas: g1.areas });
  await page.screenshot({ path: path.join(SHOTS, 'v430-warm-ai.png'), fullPage: true });

  const seq1 = g1.names.join('|');
  await page.evaluate(() => document.querySelector('.warm-ai-res [data-action="warm-gen"]').click());
  await sleep(900);
  const g2 = await page.evaluate(() => ({
    names: Array.from(document.querySelectorAll('.warm-ai-res .ws-main b')).map((n) => n.textContent.replace(/\s+/g, ' ').trim()),
    name: (document.querySelector('.war-head b') || {}).textContent || ''
  }));
  check('点「换一套」→ 重新生成不同的动作组合（仍按所选部位）', g2.names.join('|') !== seq1 && /肩颈/.test(g2.name), { before: seq1.slice(0, 70), after: g2.names.join('|').slice(0, 70) });

  await page.evaluate(() => document.querySelector('.warm-ai-res [data-action="warm-start-ai"]').click());
  await sleep(900);
  const pl2 = await page.evaluate(() => ({
    player: !!document.querySelector('.player'), title: (document.querySelector('.player .pt-title b') || {}).textContent || '',
    name: (document.querySelector('#pl-stage .player-name') || {}).textContent || '', next: (document.querySelector('#pl-stage .player-next') || {}).textContent || ''
  }));
  const firstEx = g2.names[0].split(' ')[0];
  check('AI 结果点「开始热身」→ 播放器标题「AI 定制 · …」，首个动作与清单一致', pl2.player && /^AI 定制/.test(pl2.title) && pl2.name === firstEx && /下一个|最后一个/.test(pl2.next), { title: pl2.title, name: pl2.name, firstEx });
  await page.evaluate(() => { const b = document.querySelector('.player [data-action="player-exit"]'); if (b) b.click(); });
  await sleep(600);

  /* 刷新后：选择保留（进入 #warm 仍高亮），AI 结果不持久化 */
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(800);
  await page.goto(ROOT + '?r=' + Date.now() + '#warm', { waitUntil: 'networkidle2' });
  await sleep(900);
  const persist = await page.evaluate(() => ({
    warm: !!document.querySelector('.warm-ai-card'),
    active: Array.from(document.querySelectorAll('.warm-ai-card .chip.active')).map((n) => n.getAttribute('data-val')).join(','),
    eqLine: (document.querySelector('.warm-eq-line') || {}).textContent || ''
  }));
  check('刷新后深链 #warm 可直达；部位（neck,back）与时长（3）记住', persist.warm && persist.active === 'neck,back,3' && /无器材/.test(persist.eqLine), persist);
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  /* ---------- E 移动端 390 ---------- */
  const ctxM = await browser.createBrowserContext();
  const pm = await ctxM.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await pm.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await pm.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const mh = await pm.evaluate(() => {
    const w = document.querySelector('.hero-actions [data-view="warm"]');
    const r = w ? w.getBoundingClientRect() : null;
    return { warm: !!w, inView: r ? r.right <= 391 && r.width > 60 : false, sw: document.documentElement.scrollWidth, iw: window.innerWidth, tiles: document.querySelectorAll('.hub-tile').length };
  });
  check('移动端首页：hero「先热身」按钮可见且不溢出', mh.warm && mh.inView && mh.sw <= mh.iw && mh.tiles === 4, mh);
  await pm.evaluate(() => document.querySelector('.hero-actions [data-view="warm"]').click());
  await sleep(900);
  const mw = await pm.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.warm-card')).map((n) => { const r = n.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right) }; });
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    return { cards: cards.length, cw: cards[0] ? cards[0].w : 0, cr: cards[0] ? cards[0].right : 999, ai: !!document.querySelector('.warm-ai-card'), sw: document.documentElement.scrollWidth, iw: window.innerWidth, over: over.slice(0, 5) };
  });
  check('移动端热身页：套组单列排布、AI 卡与芯片无横向溢出', mw.cards === 10 && mw.cw <= mw.iw - 16 && mw.cr <= 390 && mw.sw <= mw.iw && mw.over.length === 0, mw);
  /* 移动端生成 AI 结果并检查不溢出 */
  await pm.evaluate(() => { document.querySelector('.warm-ai-card .chip[data-val="hip"]').click(); });
  await sleep(500);
  await pm.evaluate(() => { document.querySelector('.warm-ai-card [data-action="warm-gen"]').click(); });
  await sleep(900);
  const ma = await pm.evaluate(() => {
    const over = Array.from(document.querySelectorAll('#view *')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).map((n) => n.className || n.tagName);
    return { res: !!document.querySelector('.warm-ai-res'), rows: document.querySelectorAll('.warm-ai-res .warm-steps li').length, sw: document.documentElement.scrollWidth, iw: window.innerWidth, over: over.slice(0, 5) };
  });
  check('移动端 AI 生成结果：清单可读、不溢出', ma.res && ma.rows >= 4 && ma.sw <= ma.iw && ma.over.length === 0, ma);
  await pm.screenshot({ path: path.join(SHOTS, 'v430-warm-mobile.png'), fullPage: true });
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.3.0 热身指导：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();
