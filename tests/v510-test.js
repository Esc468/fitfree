/* v4.21.0 体感页精简 + 角色方案切换端到端验证：
   A 引擎：FitMotion v4.9 / FIGURE_STYLES 两档（讲解骨架当前 / Q 版骷髅备用）/ setFigureStyle / 默认 guide
   B 页面：5 套动态讲解方案直达 chip、角色方案切换、快速找筛选、紧凑卡、折叠说明、14 张项目卡 DOM 完整
   C 交互：角色切到备用再切回、4 档筛选、展开详情、展开玩法说明、方案 chip 直达对应 presenter 方案
   D 舞台：切换角色后 preview 正常绘制、开始项目后注入姿势无异常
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
  await page.goto(ROOT + '#motion', { waitUntil: 'networkidle2' });
  await sleep(400);
  await page.evaluate(() => localStorage.clear());
  await page.goto(ROOT + '#motion', { waitUntil: 'networkidle2' });
  await sleep(450);

  /* ---------- A 引擎：角色方案 ---------- */
  const eng = await page.evaluate(async () => {
    const M = window.FitMotion, P = window.FitPresenter;
    const css = await (await fetch('css/style.css?t=' + Date.now(), { cache: 'no-store' })).text();
    return {
      ver: M && M.version,
      styles: M && M.FIGURE_STYLES ? M.FIGURE_STYLES.map(x => x.key + ':' + x.name) : [],
      style: M && M.figureStyle ? M.figureStyle() : '',
      hasSet: !!(M && M.setFigureStyle),
      schemes: P ? P.SCHEMES.map(x => x.id + ':' + x.key + ':' + x.name) : [],
      cssCompact: /\.motion-root\[data-compact="1"\]\s+\.motion-grid/.test(css),
      cssFilter: /\.motion-root\[data-filter="light"\]/.test(css),
      cssPresenter: /\.mo-presenter\s*\{/.test(css),
      cssFig: /\.fig-switch button\.on/.test(css),
      cssNote: /\.motion-note\.open p/.test(css)
    };
  });
  check('A FitMotion v4.9：FIGURE_STYLES 两档（讲解骨架当前 / Q 版骷髅备用）、setFigureStyle 可用、默认 guide',
    eng.ver === '4.9' && eng.styles.length === 2 && eng.styles[0].indexOf('guide:讲解骨架') === 0 &&
    eng.styles[1].indexOf('classic:Q 版骷髅') === 0 && eng.style === 'guide' && eng.hasSet, eng);
  check('A FitPresenter 5 套方案仍在，CSS 含精简页 / 筛选 / 方案直达 / 角色切换 / 折叠说明规则',
    eng.schemes.length === 5 && eng.cssCompact && eng.cssFilter && eng.cssPresenter && eng.cssFig && eng.cssNote, eng);

  /* ---------- B 页面结构 ---------- */
  const ui = await page.evaluate(() => {
    const root = document.getElementById('motion-root');
    const cards = Array.from(document.querySelectorAll('.motion-card'));
    const note = document.querySelector('.motion-note');
    const grid = document.querySelector('.motion-grid');
    const vis = (e) => getComputedStyle(e).display !== 'none';
    return {
      rootAttrs: root ? { figure: root.dataset.figure, filter: root.dataset.filter, compact: root.dataset.compact, mode: root.dataset.mode } : null,
      chips: Array.from(document.querySelectorAll('.mop-chip')).map(c => c.dataset.id + ':' + c.textContent.trim()),
      figBtns: Array.from(document.querySelectorAll('.fig-switch button')).map(b => b.dataset.val + ':' + (b.classList.contains('on') ? 'on' : 'off') + ':' + b.textContent.trim()),
      filters: Array.from(document.querySelectorAll('.motion-filter .mf-chip')).map(b => b.dataset.val + ':' + b.textContent.trim()),
      more: (document.querySelector('.mf-more') || {}).textContent || '',
      cards: cards.length,
      cardAttrs: cards.map(c => c.dataset.motion + '/' + c.dataset.filter + '/' + c.dataset.prox),
      visibleCards: cards.filter(vis).length,
      descVisible: vis(document.querySelector('.mc-desc')),
      tipsVisible: vis(document.querySelector('.mc-tips')),
      ruleVisible: vis(document.querySelector('.mc-rule')),
      startVisible: vis(document.querySelector('.motion-card [data-action="motion-start"]')),
      notePHeight: note ? note.querySelector('p').getBoundingClientRect().height : -1,
      noteToggle: (document.querySelector('.mn-toggle') || {}).textContent || '',
      noteText: note ? note.textContent.slice(0, 60) : '',
      gridH: grid ? Math.round(grid.getBoundingClientRect().height) : 0,
      docH: Math.round(document.documentElement.scrollHeight),
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      presenterNote: (document.querySelector('.mop-note') || {}).textContent || '',
      allBtn: (document.querySelector('.mop-foot .btn') || {}).textContent || ''
    };
  });
  check('B 体感页根属性：data-figure=guide / data-filter=all / data-compact=1，桌面无横向溢出',
    ui.rootAttrs && ui.rootAttrs.figure === 'guide' && ui.rootAttrs.filter === 'all' && ui.rootAttrs.compact === '1' && ui.sw <= ui.cw + 1, ui.rootAttrs);
  check('B 动态讲解 5 套方案直达 chip 齐全（A–E 名称），并有「全部方案详情」与备用方案说明',
    ui.chips.length === 5 && /mirror:.*镜面小骨教练/.test(ui.chips[0]) && /tempo:.*剪影节拍带练/.test(ui.chips[1]) &&
    /compare:.*双影对比纠错/.test(ui.chips[2]) && /storyboard:.*分镜运镜教学/.test(ui.chips[3]) && /coach:.*口令驱动教练带练/.test(ui.chips[4]) &&
    /方案详情/.test(ui.allBtn) && /备用方案/.test(ui.presenterNote), ui.chips);
  check('B 角色方案切换两档：讲解骨架 · 当前 on、Q 版骷髅 · 备用 off',
    ui.figBtns.length === 2 && /^guide:on:/.test(ui.figBtns[0]) && /^classic:off:/.test(ui.figBtns[1]), ui.figBtns);
  check('B 快速找 4 档筛选（全部 / 常规 / 轻健身 / 靠近感应）+ 展开卡片详情',
    ui.filters.length === 4 && /^all:/.test(ui.filters[0]) && /^normal:/.test(ui.filters[1]) && /^light:/.test(ui.filters[2]) && /^prox:/.test(ui.filters[3]) && /展开卡片详情/.test(ui.more), ui.filters);
  check('B 14 张项目卡 DOM 完整（含 data-filter / data-prox 标记），紧凑模式下开始按钮仍可见',
    ui.cards === 14 && ui.cardAttrs.filter(x => /\/light\//.test(x)).length === 4 && ui.cardAttrs.filter(x => /\/1$/.test(x)).length === 2 &&
    ui.visibleCards === 14 && ui.startVisible, { n: ui.cards, vis: ui.visibleCards });
  check('B 精简生效：说明 / 3 条提示 / 规则文案默认收起，玩法说明折叠但文本保留',
    !ui.descVisible && !ui.tipsVisible && !ui.ruleVisible && ui.notePHeight === 0 && /怎么玩得准/.test(ui.noteText) && /展开玩法说明/.test(ui.noteToggle) && ui.gridH < 700,
    { desc: ui.descVisible, tips: ui.tipsVisible, rule: ui.ruleVisible, noteP: ui.notePHeight, gridH: ui.gridH });

  /* ---------- C 交互 ---------- */
  const classic = await page.evaluate(() => {
    document.querySelector('.fig-switch button[data-val="classic"]').click();
    let st = {};
    try { st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}'); } catch (e) { }
    return {
      style: window.FitMotion.figureStyle(),
      root: document.getElementById('motion-root').dataset.figure,
      on: Array.from(document.querySelectorAll('.fig-switch button')).map(b => b.dataset.val + ':' + b.classList.contains('on')),
      saved: st.figureStyle
    };
  });
  check('C 切到「Q 版骷髅 · 备用」：引擎 / 根属性 / 按钮高亮 / localStorage 四处同步',
    classic.style === 'classic' && classic.root === 'classic' && classic.on.join(',') === 'guide:false,classic:true' && classic.saved === 'classic', classic);
  const back = await page.evaluate(() => {
    document.querySelector('.fig-switch button[data-val="guide"]').click();
    return { style: window.FitMotion.figureStyle(), root: document.getElementById('motion-root').dataset.figure };
  });
  check('C 切回「讲解骨架 · 当前」', back.style === 'guide' && back.root === 'guide', back);

  async function filter(key) {
    return page.evaluate((k) => {
      document.querySelector('.motion-filter .mf-chip[data-val="' + k + '"]').click();
      const cards = Array.from(document.querySelectorAll('.motion-card'));
      return { attr: document.getElementById('motion-root').dataset.filter,
        visible: cards.filter(c => getComputedStyle(c).display !== 'none').map(c => c.dataset.motion),
        on: (document.querySelector('.motion-filter .mf-chip.on') || {}).dataset.val };
    }, key);
  }
  const fLight = await filter('light');
  check('C 筛选「轻健身 4」：只剩 reach / balance / swing / sway 可见',
    fLight.attr === 'light' && fLight.on === 'light' && fLight.visible.join(',') === 'reach,balance,swing,sway', fLight);
  const fProx = await filter('prox');
  check('C 筛选「靠近感应」：只剩 squat / pushup 可见',
    fProx.attr === 'prox' && fProx.visible.length === 2 && fProx.visible.indexOf('squat') > -1 && fProx.visible.indexOf('pushup') > -1, fProx);
  const fNormal = await filter('normal');
  check('C 筛选「常规 10」：10 张卡且不含 4 款轻健身',
    fNormal.attr === 'normal' && fNormal.visible.length === 10 && ['reach','balance','swing','sway'].every(x => fNormal.visible.indexOf(x) === -1), fNormal);
  const fAll = await filter('all');
  check('C 回到「全部 14」：14 张卡全部可见', fAll.attr === 'all' && fAll.visible.length === 14, fAll);

  const expand = await page.evaluate(() => {
    document.querySelector('.mf-more').click();
    return { compact: document.getElementById('motion-root').dataset.compact,
      desc: getComputedStyle(document.querySelector('.mc-desc')).display,
      tips: getComputedStyle(document.querySelector('.mc-tips')).display,
      text: document.querySelector('.mf-more').textContent };
  });
  check('C 展开卡片详情：说明与 3 条提示恢复、按钮改「收起」',
    expand.compact === '0' && expand.desc !== 'none' && expand.tips !== 'none' && /收起卡片详情/.test(expand.text), expand);
  await page.evaluate(() => document.querySelector('.mn-toggle').click());
  await sleep(420);
  const noteOpen = await page.evaluate(() => {
    return { h: document.querySelector('.motion-note p').getBoundingClientRect().height,
      text: document.querySelector('.mn-toggle').textContent };
  });
  check('C 展开玩法说明：正文出现、按钮改「收起」', noteOpen.h > 10 && /收起玩法说明/.test(noteOpen.text), noteOpen);

  await page.evaluate(() => document.querySelector('.mop-chip[data-id="storyboard"]').click());
  await sleep(600);
  const go = await page.evaluate(() => ({
    hash: location.hash,
    view: (document.querySelector('#presenter-root') || {}).id ? 'presenter' : '',
    state: window.FitPresenter ? window.FitPresenter.state() : null
  }));
  check('C 点方案 chip 直达 #presenter/storyboard 且引擎切到方案 D',
    /#presenter\/storyboard/.test(go.hash) && go.view === 'presenter' && !!go.state && go.state.scheme === 'storyboard', go);
  await page.screenshot({ path: path.join(SHOTS, 'v510-presenter-direct.png') });

  /* ---------- D 舞台绘制 ---------- */
  await page.goto(ROOT + '#motion', { waitUntil: 'networkidle2' });
  await sleep(450);
  const stage = await page.evaluate(() => {
    const c = document.getElementById('motion-stage');
    const ctx = c.getContext('2d');
    const before = ctx.getImageData(0, 0, c.width, c.height).data;
    let nonEmpty = 0;
    for (let i = 3; i < before.length; i += 4000) if (before[i] > 0) nonEmpty++;
    return { w: c.width, h: c.height, nonEmpty, style: window.FitMotion.figureStyle() };
  });
  check('D 讲解骨架默认绘制到体感舞台（canvas 有像素、引擎 guide）',
    stage.w > 100 && stage.h > 100 && stage.nonEmpty > 0 && stage.style === 'guide', stage);
  await page.evaluate(() => document.querySelector('.motion-mode[data-val="demo"]').click());
  await sleep(350);
  const started = await page.evaluate(async () => {
    window.FitMotion.countdown = 0.1;
    document.querySelector('.motion-card[data-motion="reach"] [data-action="motion-start"]').click();
    await new Promise(r => setTimeout(r, 2900));
    const s = window.FitMotion.active ? window.FitMotion.active.getState() : null;
    return { active: !!window.FitMotion.active, phase: s ? s.phase : '', count: s ? s.count : 0, style: window.FitMotion.figureStyle() };
  });
  check('D 讲解骨架下开始轻健身项目无异常，角色示范训练会话可进入并计次',
    started.active && started.style === 'guide' && started.count >= 1, started);
  const swapLive = await page.evaluate(async () => {
    document.querySelector('.fig-switch button[data-val="classic"]').click();
    await new Promise(r => setTimeout(r, 350));
    document.querySelector('.fig-switch button[data-val="guide"]').click();
    return { style: window.FitMotion.figureStyle(), active: !!window.FitMotion.active };
  });
  check('D 训练中切换备用 / 当前角色方案不打断会话', swapLive.style === 'guide' && swapLive.active, swapLive);

  /* ---------- E 移动端 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await sleep(450);
  const mob = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    chips: document.querySelectorAll('.mop-chip').length,
    cards: document.querySelectorAll('.motion-card').length,
    overflow: Array.from(document.querySelectorAll('.mo-presenter, .motion-filter, .motion-card')).filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).length,
    compact: document.getElementById('motion-root').dataset.compact
  }));
  check('E 移动端 390px：方案 chip / 筛选栏 / 14 张紧凑卡无横向溢出',
    mob.sw <= mob.cw + 1 && mob.chips === 5 && mob.cards === 14 && mob.overflow === 0, mob);
  await page.screenshot({ path: path.join(SHOTS, 'v510-motion-compact-mobile.png') });

  const realErrs = errs.filter(e => !/Failed to load resource.*(favicon|manifest)/.test(e));
  check('E 全程 0 控制台错误 / 未捕获异常', realErrs.length === 0, realErrs.slice(0, 3));
  await browser.close();
  const passed = results.filter(r => r.ok).length;
  console.log('\nv4.21.0 体感页精简与角色方案验证：' + passed + '/' + results.length);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
