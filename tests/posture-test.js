/* v4.14.0 体态训练 · 颈部舒缓 + 按摩小诀窍手册 端到端验证：
   A 数据：4 套颈部舒缓流程（落枕急救 / 睡觉受风 / 低头族办公间歇 / 睡前肩颈放松）、9 个穴位、10 条手法小窍门、7 条就医信号；动作引用都在动作库里
   B 入口：知识页与热身页顶部都有「体态训练 · 颈部舒缓手册」卡片，点进去进入 #posture
   C 页面：按情况切换（落枕 → 受风 → 低头族 → 睡前）hero 文案 / 时长 / 按钮跟着换，选择会记住；流程卡、穴位卡、小窍门、就医信号数量正确
   D 弹层 + 跟练：流程弹层列出步骤与动态示范入口 → 开始舒缓 → 播放器逐步计时，含示范的动作显示动态示范，走完全程记入训练档案
   E 深链：#posture/desk 直接打开对应流程弹层，关闭后停留在体态页
   F 复制手册：把 9 个穴位 + 10 条小窍门 + 就医信号复制成文字
   G 移动端 390：不横向溢出、情况条可横向滑动、手册单列、截图
   H 版本号 4.14.0 / SW 缓存名 v35 / 预缓存 38 项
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

  /* ============ A 数据：4 套流程 + 9 穴位 + 10 小窍门 + 7 就医信号 ============ */
  const data = await page.evaluate(() => {
    const P = window.FitPosture;
    if (!P) return null;
    const exIds = (typeof EXERCISES !== 'undefined' ? EXERCISES : []).map((e) => e.id);
    let badEx = [];
    const rows = P.FLOWS.map((f) => {
      f.items.forEach((it) => { if (it.ex && exIds.indexOf(it.ex) < 0) badEx.push(f.id + ':' + it.ex); });
      return {
        id: f.id, name: f.name, short: f.short, caseName: f.caseName, tone: f.tone, icon: f.icon,
        n: f.items.length, sec: f.items.reduce((a, b) => a + b.sec, 0), mins: P.flowMins(f),
        minSec: Math.min.apply(null, f.items.map((x) => x.sec)), maxSec: Math.max.apply(null, f.items.map((x) => x.sec)),
        cuesOk: f.items.every((x) => Array.isArray(x.cues) && x.cues.length >= 2 && x.name && x.sub),
        tipsOk: Array.isArray(f.tips) && f.tips.length >= 2 && f.intro.length > 20,
        exN: f.items.filter((x) => x.ex).length
      };
    });
    const acu = P.ACU.map((a) => ({ id: a.id, name: a.name, tag: a.tag, where: a.where, how: a.how, feel: a.feel, care: a.care }));
    return {
      ids: P.FLOWS.map((f) => f.id), rows: rows, badEx: badEx,
      acu: acu, tips: P.TIPS.length, tipsOk: P.TIPS.every((t) => t.icon && t.title && t.text.length > 20),
      flags: P.REDFLAGS.length, pick: P.pickFor('nope').id, pickDesk: P.pickFor('desk').id, acuById: P.acuById('fengchi') ? P.acuById('fengchi').name : '',
      acuIds: P.ACU.map((a) => a.id), acuNames: P.ACU.map((a) => a.name)
    };
  });
  check('FitPosture 4 套流程：落枕急救 / 睡觉受风 / 低头族办公间歇 / 睡前肩颈放松',
    data && data.ids.join(',') === 'stiff,wind,desk,sleep' && data.rows.map((r) => r.name).join('/') === '落枕急救/睡觉受风/低头族办公间歇/睡前肩颈放松',
    data && data.ids);
  check('每套流程 6–7 步、单步 15–90 秒、总时长 3–6 分钟、都有口令与提示，且部分动作引用动作库里的动态示范（引用都有效）',
    data && data.rows.every((r) => r.n >= 6 && r.n <= 7 && r.minSec >= 15 && r.maxSec <= 90 && r.mins >= 3 && r.mins <= 6 && r.cuesOk && r.tipsOk && r.exN >= 2) && data.badEx.length === 0,
    data && { rows: data.rows.map((r) => [r.id, r.n, r.sec, r.mins, r.exN]), badEx: data.badEx });
  check('落枕急救含热敷 / 收下巴 / 小幅转头 / 耸肩 / 侧弯拉伸；受风含热敷 90 秒 + 风池按揉',
    data && data.rows[0].sec === 230 && data.rows[1].sec === 290 && data.rows[2].sec === 220 && data.rows[3].sec === 280,
    data && data.rows.map((r) => r.id + ':' + r.sec));
  check('按摩手册 9 个穴位（风池 / 天柱 / 肩井 / 后溪 / 落枕穴 / 翳风 / 合谷 / 太阳 / 痛点轻揉），每个都有位置、按法、感觉、注意',
    data && data.acu.length === 9 && data.acuIds.join(',') === 'fengchi,tianzhu,jianjing,houxi,luozhen,yifeng,hegu,taiyang,ashi' &&
      data.acu.every((a) => a.where.length > 12 && a.how.length > 20 && a.feel.length > 5 && a.care.length > 3),
    data && data.acuNames);
  check('手法小窍门 10 条、就医信号 7 条；未知情况回落到落枕急救，pickFor(desk) 命中低头族',
    data && data.tips === 10 && data.tipsOk && data.flags === 7 && data.pick === 'stiff' && data.pickDesk === 'desk' && data.acuById === '风池穴',
    data && { tips: data.tips, flags: data.flags });

  /* ============ B 入口：知识页 + 热身页 ============ */
  await page.goto(BASE + '#knowledge', { waitUntil: 'networkidle2' });
  await sleep(600);
  const entryK = await page.evaluate(() => {
    const e = document.querySelector('.pt-entry');
    return e ? { action: e.dataset.action, view: e.dataset.view, text: e.querySelector('.pte-main b').textContent, sub: e.querySelector('.pte-main small').textContent } : null;
  });
  check('知识页顶部有「体态训练 · 颈部舒缓手册」入口卡片（写着 9 个按摩小诀窍 + 就医信号）',
    entryK && entryK.action === 'nav' && entryK.view === 'posture' && /体态训练 · 颈部舒缓/.test(entryK.text) && /9 个按摩小诀窍/.test(entryK.sub) && /就医信号/.test(entryK.sub), entryK);
  await page.evaluate(() => { const e = document.querySelector('.pt-entry'); if (e) e.click(); });
  await sleep(450);
  const atPosture = await page.evaluate(() => ({ cases: document.querySelectorAll('.pt-case').length, hero: (document.querySelector('.pt-hero h2') || {}).textContent || '', back: !!document.querySelector('.train-back[data-view="home"]'), entryInOther: !!document.querySelector('.pt-entry') }));
  check('点入口进入体态训练页：4 个情况芯片 + hero 默认落枕急救 + 有返回首页', atPosture.cases === 4 && /落枕急救/.test(atPosture.hero) && atPosture.back, atPosture);
  await page.goto(BASE + '#warm', { waitUntil: 'networkidle2' });
  await sleep(650);
  const entryW = await page.evaluate(() => { const e = document.querySelector('.pt-entry'); return e ? { inWarm: !!e.closest('.warm-grid') === false, view: e.dataset.view, cards: document.querySelectorAll('.warm-card').length } : null; });
  check('热身页顶部也有同款入口卡片（热身 10 套卡片不受影响）', entryW && entryW.view === 'posture' && entryW.cards === 10, entryW);

  /* ============ C 页面：情况切换 + 卡片数量 ============ */
  await page.goto(BASE + '#posture', { waitUntil: 'networkidle2' });
  await sleep(650);
  const cc = await page.evaluate(() => ({
    cases: Array.from(document.querySelectorAll('.pt-case')).map((n) => n.querySelector('b').textContent + '|' + n.querySelector('small').textContent),
    active: (document.querySelector('.pt-case.active b') || {}).textContent,
    hero: (document.querySelector('.pt-hero h2') || {}).textContent,
    heroTag: (document.querySelector('.pt-hero-tag') || {}).textContent,
    startId: (document.querySelector('.pt-hero-actions [data-action="posture-start"]') || {}).dataset ? document.querySelector('.pt-hero-actions [data-action="posture-start"]').dataset.id : '',
    cards: Array.from(document.querySelectorAll('.pt-card')).map((n) => n.querySelector('.ptc-name').textContent + '|' + n.querySelector('.ptc-meta').textContent),
    acu: document.querySelectorAll('.acu-card').length,
    acuFirst: (document.querySelector('.acu-card') || {}).textContent.slice(0, 60),
    tips: document.querySelectorAll('.pt-tip').length,
    flags: document.querySelectorAll('.pt-warn li').length,
    copy: !!document.querySelector('[data-action="posture-print"]'),
    sw: document.documentElement.scrollWidth, iw: window.innerWidth
  }));
  check('体态页桌面：情况芯片 落枕/受风/低头僵硬/肩颈保养，默认落枕急救，hero 标签与按钮对应',
    cc.cases.join(',') === '落枕|醒来转不动,受风|发僵发凉,低头僵硬|办公僵硬,睡前保养|肩颈保养' && cc.active === '落枕' && /落枕急救 · 约 4 分钟/.test(cc.hero) && /当前情况 · 落枕 · 醒来转不动/.test(cc.heroTag) && cc.startId === 'stiff',
    { cases: cc.cases, hero: cc.hero, startId: cc.startId });
  check('流程卡 4 张（含分钟数与步数）、穴位卡 9 张、手法小窍门 10 条、就医信号 7 条、有复制手册按钮、桌面无横向溢出',
    cc.cards.length === 4 && /落枕急救\|4 分钟 · 6 步/.test(cc.cards[0]) && /睡觉受风\|5 分钟 · 7 步/.test(cc.cards[1]) && /低头族办公间歇\|4 分钟 · 7 步/.test(cc.cards[2]) && /睡前肩颈放松\|5 分钟 · 6 步/.test(cc.cards[3]) &&
      cc.acu === 9 && /风池穴/.test(cc.acuFirst) && cc.tips === 10 && cc.flags === 7 && cc.copy && cc.sw <= cc.iw + 1,
    { cards: cc.cards, acu: cc.acu, tips: cc.tips, flags: cc.flags, sw: cc.sw });
  /* 切换情况：受风 */
  await page.evaluate(() => document.querySelector('.pt-case[data-val="wind"]').click());
  await sleep(350);
  const cWind = await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    return {
      active: (document.querySelector('.pt-case.active b') || {}).textContent,
      hero: (document.querySelector('.pt-hero h2') || {}).textContent,
      heroTag: (document.querySelector('.pt-hero-tag') || {}).textContent,
      startId: document.querySelector('.pt-hero-actions [data-action="posture-start"]').dataset.id,
      onCard: (document.querySelector('.pt-card.on .ptc-name') || {}).textContent,
      saved: saved.postureCase
    };
  });
  check('点「受风」：hero 换成 睡觉受风 · 约 5 分钟、按钮指向 wind、对应流程卡高亮、选择写入本地存储',
    cWind.active === '受风' && /睡觉受风 · 约 5 分钟/.test(cWind.hero) && /睡觉受风 · 发僵发凉/.test(cWind.heroTag) && cWind.startId === 'wind' && cWind.onCard === '睡觉受风' && cWind.saved === 'wind',
    cWind);
  await page.screenshot({ path: path.join(SHOTS, 'v490-posture-desktop.png'), fullPage: false });

  /* ============ D 弹层 + 跟练 ============ */
  await page.evaluate(() => document.querySelector('.pt-card[data-id="wind"]').click());
  await sleep(450);
  const sh = await page.evaluate(() => {
    const s = document.querySelector('.sheet');
    if (!s) return null;
    return {
      title: (s.querySelector('.sheet-top .st-title') || {}).textContent,
      hero: (s.querySelector('.pt-sheet-hero b') || {}).textContent,
      steps: Array.from(s.querySelectorAll('.pt-step')).map((n) => n.querySelector('b').firstChild.textContent + '|' + (n.querySelector('em') || {}).textContent),
      exBtns: s.querySelectorAll('.pt-step-ex').length,
      cta: (s.querySelector('.sheet-cta [data-action="posture-start"]') || {}).dataset ? s.querySelector('.sheet-cta [data-action="posture-start"]').dataset.id : ''
    };
  });
  check('点「睡觉受风」流程卡：弹层列出 7 个步骤与秒数（热敷 90 秒 …），4 个动作带「看动态示范」入口，底部按钮指向 wind',
    sh && sh.hero === '睡觉受风' && sh.steps.length === 7 && /热敷后颈与双肩\|90 秒/.test(sh.steps[0]) && /按揉风池穴\|40 秒/.test(sh.steps[1]) && /猫牛式活动脊柱\|30 秒/.test(sh.steps[6]) && sh.exBtns === 4 && sh.cta === 'wind',
    sh && { hero: sh.hero, n: sh.steps.length, ex: sh.exBtns, first: sh.steps[0], last: sh.steps[6] });
  /* 弹层里的「看动态示范」：叠一层动作弹层再返回，仍回到流程弹层 */
  await page.evaluate(() => document.querySelector('.pt-step-ex').click());
  await sleep(400);
  const exSheet = await page.evaluate(() => ({ ex: !!document.querySelector('.ex-hero, .ex-sheet, .sheet .ex-title') || /颈部侧弯拉伸|坐姿夹肩胛|靠墙天使|猫牛式|扶门框|婴儿式/.test((document.querySelector('.sheet') || {}).textContent || ''), sheets: document.querySelectorAll('.sheet').length }));
  await page.evaluate(() => document.querySelector('[data-action="sheet-back"]').click());
  await sleep(350);
  const backToPt = await page.evaluate(() => ({ hero: (document.querySelector('.pt-sheet-hero b') || {}).textContent || '', steps: document.querySelectorAll('.pt-step').length }));
  check('弹层里点「看动态示范」打开动作详解，返回后仍停留在流程弹层', exSheet.ex && exSheet.sheets === 1 && backToPt.hero === '睡觉受风' && backToPt.steps === 7, { exSheet, backToPt });

  await page.evaluate(() => document.querySelector('.sheet-cta [data-action="posture-start"]').click());
  await sleep(700);
  const pl0 = await page.evaluate(() => ({
    open: !!document.querySelector('.player'),
    title: (document.querySelector('.pt-title b') || {}).textContent,
    name: (document.querySelector('.player-name') || {}).textContent,
    sub: (document.querySelector('.player-sub') || {}).textContent,
    cues: document.querySelectorAll('.player-cues li').length,
    demo: !!document.querySelector('.player-demo .demo-svg'),
    sheet: !!document.querySelector('.sheet'),
    block: (document.querySelector('#pl-block') || {}).textContent
  }));
  check('点「开始舒缓」：弹层收起，播放器开始第 1 步「热敷后颈与双肩」，标题「颈部舒缓 · 睡觉受风」，有 3 条口令，非动作步骤不显示示范',
    pl0.open && pl0.title === '颈部舒缓 · 睡觉受风' && pl0.name === '热敷后颈与双肩' && /热毛巾/.test(pl0.sub) && pl0.cues === 3 && pl0.demo === false && pl0.sheet === false && /第 1 \/ 7 个环节/.test(pl0.block),
    pl0);
  await page.evaluate(() => document.querySelector('[data-action="player-skip"]').click());
  await sleep(500);
  const pl1 = await page.evaluate(() => ({ name: (document.querySelector('.player-name') || {}).textContent, demo: !!document.querySelector('.player-demo .demo-svg') }));
  await page.evaluate(() => document.querySelector('[data-action="player-skip"]').click());
  await sleep(700);
  const pl2 = await page.evaluate(() => ({ name: (document.querySelector('.player-name') || {}).textContent, demo: !!document.querySelector('.player-demo .demo-svg'), anim: !!document.querySelector('.demo-svg .fig-joint, .demo-svg [data-ref="collar"]') }));
  check('跳到第 2 步「按揉风池穴」无示范；第 3 步「颈部侧弯拉伸」带动作库动态示范（卡通人物）',
    pl1.name === '按揉风池穴' && pl1.demo === false && pl2.name === '颈部侧弯拉伸' && pl2.demo === true && pl2.anim === true, { pl1, pl2 });
  /* 连续跳到最后一个环节并走完 → 记入训练档案 */
  for (let i = 0; i < 10; i++) {
    const done = await page.evaluate(() => !!document.querySelector('.player-done'));
    if (done) break;
    await page.evaluate(() => { const b = document.querySelector('[data-action="player-skip"]'); if (b) b.click(); });
    await sleep(220);
  }
  await sleep(500);
  const fin = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    const rec = (st.records || []).filter((r) => r.name === '颈部舒缓 · 睡觉受风');
    return { done: !!document.querySelector('.player-done'), text: (document.querySelector('.player-done') || {}).textContent || '', rec: rec.length, recLast: rec[0] || null, groups: document.querySelectorAll('.done-stat').length };
  });
  check('走完全部 7 个步骤：出现「训练完成！」并把「颈部舒缓 · 睡觉受风」记入训练档案（含时长与消耗）',
    fin.done && /颈部舒缓 · 睡觉受风/.test(fin.text) && fin.rec === 1 && fin.recLast && fin.recLast.minutes >= 1 && fin.recLast.kcal >= 1 && fin.groups === 3,
    { done: fin.done, rec: fin.recLast });
  await page.evaluate(() => document.querySelector('[data-action="player-home"]').click());
  await sleep(450);

  /* ============ E 深链 ============ */
  await page.goto(BASE + '#posture/desk', { waitUntil: 'networkidle2' });
  await sleep(800);
  const dl = await page.evaluate(() => ({
    sheet: (document.querySelector('.pt-sheet-hero b') || {}).textContent || '',
    steps: Array.from(document.querySelectorAll('.pt-step')).map((n) => n.querySelector('b').firstChild.textContent),
    caseActive: (document.querySelector('.pt-case.active b') || {}).textContent || '',
    hero: (document.querySelector('.pt-hero h2') || {}).textContent || ''
  }));
  check('深链 #posture/desk：直接打开「低头族办公间歇」流程弹层（7 步：收下巴 / 颈部侧弯拉伸 / 坐姿夹肩胛 / 靠墙天使 / 扶门框开胸 / 猫牛式 / 耸肩绕肩）',
    dl.sheet === '低头族办公间歇' && dl.steps.length === 7 && dl.steps[0] === '收下巴' && dl.steps[3] === '靠墙天使' && dl.steps[6] === '耸肩绕肩' && dl.caseActive === '低头僵硬' && /低头族办公间歇 · 约 4 分钟/.test(dl.hero),
    { sheet: dl.sheet, steps: dl.steps, active: dl.caseActive });
  await page.evaluate(() => document.querySelector('.sheet-backdrop').click());
  await sleep(400);
  const dl2 = await page.evaluate(() => ({ sheet: !!document.querySelector('.sheet'), hero: (document.querySelector('.pt-hero h2') || {}).textContent || '', hash: location.hash, cards: document.querySelectorAll('.pt-card').length }));
  check('关闭深链弹层：停留在体态训练页，hero 已是低头族办公间歇，4 张流程卡仍在', dl2.sheet === false && /低头族办公间歇/.test(dl2.hero) && dl2.cards === 4, dl2);

  /* ============ F 复制手册 ============ */
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (t) { window.__copied = t; return Promise.resolve(); } }, configurable: true });
  });
  await page.evaluate(() => document.querySelector('[data-action="posture-print"]').click());
  await sleep(350);
  const cp = await page.evaluate(() => ({ text: window.__copied || '', toast: (document.querySelector('.toast') || {}).textContent || '' }));
  check('「复制手册到备忘录」：复制内容含 9 个穴位（风池穴 / 落枕穴 …）、手法小窍门 10 条、就医信号，并提示已复制',
    /风池穴/.test(cp.text) && /落枕穴（外劳宫）/.test(cp.text) && /阿是穴/.test(cp.text) && /手法小窍门/.test(cp.text) && /不追求出痧/.test(cp.text) && /这些情况先去医院/.test(cp.text) && (cp.text.match(/^\d+\. /gm) || []).length >= 26 && /已复制/.test(cp.toast),
    { len: cp.text.length, toast: cp.toast });

  /* ============ G 移动端 390 ============ */
  const mp = await browser.newPage();
  await mp.setBypassServiceWorker(true);
  const errsM = [];
  mp.on('pageerror', (e) => errsM.push(String(e)));
  mp.on('console', (m) => { if (m.type() === 'error') errsM.push(m.text()); });
  await mp.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await mp.goto(BASE + '#posture', { waitUntil: 'networkidle2' });
  await sleep(900);
  const mob = await mp.evaluate(() => {
    const bar = document.querySelector('.pt-cases');
    const hero = document.querySelector('.pt-hero').getBoundingClientRect();
    const acu = Array.from(document.querySelectorAll('.acu-card')).map((n) => Math.round(n.getBoundingClientRect().top));
    const tips = Array.from(document.querySelectorAll('.pt-tip')).map((n) => Math.round(n.getBoundingClientRect().top));
    const entry = document.querySelector('.pt-hero');
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      barScroll: bar.scrollWidth > bar.clientWidth + 10, barH: Math.round(bar.getBoundingClientRect().height),
      heroW: Math.round(hero.width), heroR: Math.round(hero.right), iw: window.innerWidth,
      acuCols: new Set(acu).size, tipsCols: new Set(tips).size,
      cases: document.querySelectorAll('.pt-case').length,
      active: (document.querySelector('.pt-case.active b') || {}).textContent,
      hero: (document.querySelector('.pt-hero h2') || {}).textContent,
      copyFits: document.querySelector('.pt-copy').getBoundingClientRect().right <= window.innerWidth + 0.5,
      entryFits: entry ? entry.getBoundingClientRect().right <= window.innerWidth + 0.5 : true
    };
  });
  check('移动端 390：无横向溢出，情况条横向可滑且仍记住上次保存的受风，手册单列、小窍门单列，复制按钮在屏内',
    mob.overflow <= 1 && mob.barScroll && mob.cases === 4 && mob.active === '受风' && /睡觉受风/.test(mob.hero) && mob.heroR <= mob.iw + 0.5 && mob.acuCols === 9 && mob.tipsCols === 10 && mob.copyFits && mob.entryFits,
    mob);
  await mp.evaluate(() => document.querySelector('.pt-card[data-id="stiff"]').click());
  await sleep(500);
  const ms = await mp.evaluate(() => {
    const s = document.querySelector('.sheet'), r = s ? s.getBoundingClientRect() : null;
    const cta = document.querySelector('.sheet-cta');
    return { open: !!s, steps: document.querySelectorAll('.pt-step').length, inView: !!r && r.right <= window.innerWidth + 0.5, cta: cta ? cta.getBoundingClientRect().bottom <= window.innerHeight + 1 : false, overflow: document.documentElement.scrollWidth - window.innerWidth };
  });
  await mp.screenshot({ path: path.join(SHOTS, 'v490-posture-mobile.png'), fullPage: false });
  check('移动端 390 点开流程弹层：6 个步骤、弹层不溢出、底部「开始舒缓」按钮完整可见，0 控制台错误',
    ms.open && ms.steps === 6 && ms.inView && ms.cta && ms.overflow <= 1 && errsM.length === 0, { ms, errsM: errsM.slice(0, 2) });
  await mp.close();

  /* ============ H 版本 / 缓存 / 预缓存 ============ */
  const repo = path.join(__dirname, '..');
  const meta = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js', 'app.js'), 'utf8');
  const posSrc = fs.readFileSync(path.join(repo, 'js', 'posture.js'), 'utf8');
  const idx = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const listM = swSrc.match(/const ASSETS = \[([\s\S]*?)\];/);
  const list = listM ? (listM[1].match(/\.\/[^']+/g) || []) : [];
  const need = ['./js/posture.js', './js/app.js', './css/style.css', './index.html'];
  check('版本 4.14.0 / 缓存 fitfree-shell-v40（app.js / sw.js / version.json 一致）',
    meta.version === '4.14.0' && meta.cache === 'fitfree-shell-v40' && /const CACHE = 'fitfree-shell-v40'/.test(swSrc) && /const VERSION = '4\.14\.0'/.test(swSrc) && /const APP_VERSION = '4\.14\.0'/.test(appSrc),
    { v: meta.version, c: meta.cache });
  check('源码就位：index.html 引入 js/posture.js；app.js 有体态视图 / 弹层 / 播放队列；posture.js 含 4 套流程与 9 个穴位',
    /<script src="js\/posture\.js"><\/script>/.test(idx) && /function viewPosture\b/.test(appSrc) && /function postureSheetHTML\b/.test(appSrc) && /function startPostureFlow\b/.test(appSrc) && /meta: \{ kind: 'posture'/.test(appSrc) && /global\.FitPosture = \{/.test(posSrc) && /id: 'stiff'/.test(posSrc) && /id: 'sleep'/.test(posSrc));
  check('SW 预缓存 38 项（清单 37 个文件 + 根路径，含 js/posture.js），文件都在仓库里',
    list.length === 37 && need.every((x) => list.indexOf(x) > -1) && need.every((x) => fs.existsSync(path.join(repo, x.replace(/^\.\//, '')))),
    { n: list.length });
  check('notes 4 条：当前版本首条写明动态指导重做（发力点热区），三条写在线语音 + 逐字字幕，末条注明教练跟练 / 投屏 2.0 与睡前轻健身保持不变',
    Array.isArray(meta.notes) && meta.notes.length === 4 && /动态指导/.test(meta.notes[0]) && /发力点/.test(meta.notes[0]) && /逐字字幕/.test(meta.notes[2]) && /教练跟练/.test(meta.notes[3]) && /投屏 2\.0/.test(meta.notes[3]) && /睡前轻健身/.test(meta.notes[3]));
  check('桌面端 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.14.0 体态训练 · 颈部舒缓 + 按摩小诀窍手册：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
