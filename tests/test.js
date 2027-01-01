const puppeteer = require('puppeteer-core');
const path = require('path');

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const URL = 'file:///C:/Users/Administrator/WorkBuddy/2026-12-29-15-25-53/fitfree/index.html';
const OUT = 'C:/Users/Administrator/AppData/Local/Temp';

const results = [];
function check(name, cond, extra) {
  results.push({ name, pass: !!cond, extra: extra === undefined ? '' : String(extra) });
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  [' + extra + ']' : ''));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: true,
    args: ['--no-first-run', '--disable-gpu', '--hide-scrollbars', '--window-size=1440,900']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => errors.push('reqfail: ' + r.url()));

  const overflow = () => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  const text = (sel) => page.$eval(sel, (el) => el.textContent.replace(/\s+/g, ' ').trim());
  const count = (sel) => page.$$eval(sel, (els) => els.length);

  /* ---------- 1. 首页 ---------- */
  await page.goto(URL + '?t=' + Date.now(), { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'load' });
  check('首页加载：标题', (await page.title()).includes('自在练'));
  check('首页：4 项主菜单（热身菜单 / 初级 / 中级 / 高级）', await count('.home-menu-item') === 4);
  check('首页：只保留菜单，不再堆叠 hero / 器械胶囊 / 快捷芯片 / 饮食入口',
    await count('.home-menu') === 1 && await count('.hub-hero, .hub-grid, .hub-links, .hub-dock, .home-mode, .home-diet, .equip-choose') === 0);
  check('首页：4 张卡编号 01–04 且标题正确',
    await page.evaluate(() => Array.from(document.querySelectorAll('.home-menu-item')).map(b => (b.querySelector('.hmi-no') || {}).textContent + ':' + (b.querySelector('.hmi-main b') || {}).textContent).join(',')) === '01:热身菜单,02:初级,03:中级,04:高级');
  let o = await overflow();
  check('首页：桌面无横向溢出', o.sw <= o.iw + 1, o.sw + '/' + o.iw);
  check('首页：无巨型未约束 SVG', await page.evaluate(() => Array.from(document.querySelectorAll('svg')).every((s) => { const r = s.getBoundingClientRect(); return r.width <= 320 && r.height <= 320; })));
  /* 点 02 初级 → 跟练页自动筛选初级 7 套，再返回首页 */
  await page.click('.home-menu-item[data-level="1"]');
  await sleep(350);
  check('初级入口：进入跟练页并自动筛选初级 7 套', await count('.plans-grid .plan-card') === 7 && (await text('.chips .chip.active')) === '初级');
  await page.click('.chip[data-filter="all"]');
  await sleep(150);
  await page.click('.nav-item[data-view="home"]');
  await sleep(300);
  check('返回首页仍是 4 项主菜单', await count('.home-menu-item') === 4 && await count('.train-back') === 0);

  /* ---------- 2. 练哪里 ---------- */
  await page.click('.nav-item[data-view="body"]');
  await sleep(150);
  check('练哪里：身体地图 SVG 渲染', await count('#bm-stage svg') === 1);
  check('练哪里：默认选中胸', (await text('.pp-name')) === '胸', await text('.pp-name'));
  check('练哪里：胸部位列 12 个动作', await count('#ex-list .ex-card') === 12, await count('#ex-list .ex-card'));
  // 胸部位颜色生效
  const chestThumbBg = await page.$eval('#ex-list .ex-thumb', (el) => getComputedStyle(el).backgroundImage);
  check('练哪里：动作缩略图使用部位配色(非默认绿)', !chestThumbBg.includes('215, 255, 79') && chestThumbBg.includes('255'), chestThumbBg.slice(0, 60));
  // 切换背面并点击臀部肌群
  await page.click('.seg button[data-side="back"]');
  await sleep(150);
  await page.click('.region[data-part="glutes"]');
  await sleep(200);
  check('身体地图：点击臀部区域切换部位', (await text('.pp-name')) === '臀', await text('.pp-name'));
  check('身体地图：选中臀部后高亮 active', await count('.region.active[data-part="glutes"]') >= 2 && await count('.region.active') === await count('.region.active[data-part="glutes"]'), await count('.region.active'));
  check('练哪里：臀部动作列表 30 个', await count('#ex-list .ex-card') === 30, await count('#ex-list .ex-card'));
  // chip 切换腿部（应为正面）
  await page.click('.body-chips .chip[data-part="legs"]');
  await sleep(200);
  check('部位 chip：切到腿后正反面自动切正面', (await text('.seg button.active')) === '正面', await text('.seg button.active'));
  check('练哪里：腿部动作列表 36 个', await count('#ex-list .ex-card') === 36, await count('#ex-list .ex-card'));
  // 难度筛选
  await page.click('.diff-chip[data-diff="3"]');
  await sleep(120);
  const hardCount = await count('#ex-list .ex-card');
  check('难度筛选：高阶腿/协同动作为 6 个', hardCount === 6, hardCount);
  await page.click('.diff-chip[data-diff="0"]');
  // 搜索
  await page.type('#ex-search', '拉伸');
  await sleep(150);
  const searchCount = await count('#ex-list .ex-card');
  check('搜索：关键词「拉伸」命中动作', searchCount >= 5, searchCount);
  await page.focus('#ex-search');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.keyboard.press('Backspace');
  await sleep(150);
  check('搜索：清空后恢复当前部位列表', await count('#ex-list .ex-card') === 36, await count('#ex-list .ex-card'));

  /* ---------- 3. 动作详情 ---------- */
  await page.click('#ex-list .ex-card');
  await sleep(250);
  check('动作详情：弹层打开', await count('.sheet .ex-hero') === 1);
  const exTitle = await text('.sheet .ex-hero h2');
  check('动作详情：标题非空', exTitle.length > 1, exTitle);
  check('动作详情：四步骤以上', (await count('.demo-steps li') + await count('.steps li')) >= 3, await count('.demo-steps li'));
  check('动作详情：呼吸提示 / 要点 / 常见错误 / 进阶降阶齐全',
    (await count('.callout p')) === 1 && (await count('.cue-list li')) >= 3 && (await count('.mistake-list li')) >= 2 && (await count('.prog-card')) === 2);
  check('动作详情：错误项正确拆分纠正', (await text('.mistake-list li')).includes('→'));
  const altCount = await count('.alt-chip');
  check('动作详情：有替代动作', altCount >= 1, altCount);
  await page.click('.alt-chip');
  await sleep(250);
  const exTitle2 = await text('.sheet .ex-hero h2');
  check('动作详情：点替代动作可切换', exTitle2 !== exTitle, exTitle + ' -> ' + exTitle2);
  await page.click('.sheet-top [data-action="sheet-back"]');
  await sleep(250);
  check('动作详情：返回上一层', (await text('.sheet .ex-hero h2')) === exTitle, await text('.sheet .ex-hero h2'));
  await page.click('.sheet-top [data-action="sheet-back"]');
  await sleep(250);
  check('动作详情：栈空时弹层关闭', await count('.sheet') === 0);

  /* ---------- 4. 单词跟练（播放器） ---------- */
  await page.click('#ex-list .ex-card');
  await sleep(250);
  const exNameForPlay = await text('.sheet .ex-hero h2');
  await page.click('.sheet-cta [data-action="start-ex"]');
  await sleep(300);
  check('播放器：启动并出现', await count('#player') === 1);
  check('播放器：标题为动作名 · 单词跟练', (await text('.pt-title b')).includes('单词跟练'), await text('.pt-title b'));
  const t1 = parseInt(await text('#pr-time'), 10);
  await sleep(2100);
  const t2 = parseInt(await text('#pr-time'), 10);
  check('播放器：倒计时在走动', t2 < t1, t1 + ' -> ' + t2);
  check('播放器：主控按钮尺寸正常(非拉伸)', await page.$eval('.ctrl-btn.primary', (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.width - 74) <= 2 && Math.abs(r.height - 74) <= 2; }));
  await page.click('[data-action="player-toggle"]');
  await sleep(150);
  const p1 = parseInt(await text('#pr-time'), 10);
  await sleep(1000);
  const p2 = parseInt(await text('#pr-time'), 10);
  check('播放器：暂停后计时停止', p1 === p2, p1 + ' -> ' + p2);
  await page.click('[data-action="player-toggle"]');
  await sleep(150);
  await page.click('[data-action="player-skip"]');
  await sleep(250);
  check('播放器：跳过进入下一环节（组间休息）', (await text('#pl-block')).includes('休息'), await text('#pl-block'));
  // 一路跳完
  let guard = 0;
  while ((await count('.player-done')) === 0 && guard < 25) { await page.click('[data-action="player-skip"]'); await sleep(140); guard++; }
  check('播放器：完成全部环节出现结算页', await count('.player-done') === 1, 'skips=' + guard);
  check('播放器：结算页标题', (await text('.player-done h2')).includes('训练完成'), await text('.player-done h2'));
  await page.click('[data-action="player-home"]');
  await sleep(300);
  check('播放器：返回首页', await count('.home-menu-item') === 4);
  check('首页：本周训练次数已写入本机记录', await page.evaluate(() => (JSON.parse(localStorage.getItem('fitfree.v1') || '{}').records || []).length >= 1));
  check('首页：连续打卡变为 1 天', (await text('.topbar-right .pill')).includes('1 天'), await text('.topbar-right .pill'));

  /* ---------- 5. 跟练课程 ---------- */
  await page.click('.nav-item[data-view="plans"]');
  await sleep(200);
  check('跟练：15 套课程卡片', await count('.plans-grid .plan-card') === 15, await count('.plans-grid .plan-card'));
  await page.click('.chip[data-filter="1"]');
  await sleep(150);
  check('跟练：入门筛选 7 套', await count('.plans-grid .plan-card') === 7, await count('.plans-grid .plan-card'));
  await page.click('.chip[data-filter="3"]');
  await sleep(150);
  check('跟练：高阶筛选 2 套（HIIT + 哑铃高阶）', await count('.plans-grid .plan-card') === 2, await count('.plans-grid .plan-card'));
  await page.click('.chip[data-filter="all"]');
  await sleep(150);
  await page.click('.plans-grid .poster-card');
  await sleep(300);
  check('课程详情：弹层打开且含课程名', await count('.sheet .plan-hero') === 1 && (await text('.sheet .plan-hero .poster-name')).length > 1, await text('.sheet .plan-hero .poster-name'));
  check('课程详情：训练流程含动作与休息行', (await count('.plan-item')) >= 10 && (await count('.plan-item.rest')) >= 3, (await count('.plan-item')) + ' rows');
  check('课程详情：休息行图标尺寸正常', await page.$eval('.plan-item.rest svg', (el) => el.getBoundingClientRect().width <= 16));
  await page.click('.sheet-cta [data-action="start-plan"]');
  await sleep(300);
  check('播放器：课程跟练启动', await count('#player') === 1 && (await text('.pt-title b')).length > 1, await text('.pt-title b'));
  const totalBlocks = await page.evaluate(() => { const m = document.querySelector('#pl-block').textContent.match(/\/ (\d+)/); return m ? Number(m[1]) : 0; });
  check('播放器：课程环节数 ≥ 10', totalBlocks >= 10, totalBlocks);
  guard = 0;
  while ((await count('.player-done')) === 0 && guard < 40) { await page.click('[data-action="player-skip"]'); await sleep(120); guard++; }
  check('播放器：课程跟练完成并结算', await count('.player-done') === 1, 'skips=' + guard);
  await page.click('[data-action="player-records"]');
  await sleep(300);
  check('我的：从结算页跳转至档案', await count('.profile-card') === 1);
  check('我的：2 条训练记录', await count('.record') === 2, await count('.record'));
  check('我的：累计训练 2 次', (await text('.profile-stats .ps-item .ps-val')).startsWith('2'), await text('.profile-stats .ps-item .ps-val'));
  await page.click('.goal-box .chip[data-val="4"]');
  await sleep(200);
  check('我的：每周目标可切换为 4 次', (await text('.goal-box .chip.active')).includes('4'), await text('.goal-box .chip.active'));
  // 空状态与模态框
  await page.click('[data-action="ask-reset"]');
  await sleep(200);
  check('弹窗：清空确认出现', await count('.modal') === 1);
  await page.click('.modal-actions [data-action="modal-cancel"]');
  await sleep(150);
  check('弹窗：取消后关闭且记录仍在', await count('.modal') === 0 && await count('.record') === 2);
  await page.click('[data-action="ask-reset"]');
  await sleep(150);
  await page.click('.modal-actions [data-action="modal-confirm"]');
  await sleep(250);
  check('弹窗：确认后记录清空并显示空状态', await count('.record') === 0 && await count('.empty') === 1, await count('.record'));
  await page.click('.empty [data-view="plans"]');
  await sleep(200);
  check('我的：空状态按钮可跳转跟练', await count('.plans-grid') === 1);

  /* ---------- 6. 知识 ---------- */
  await page.click('.nav-item[data-view="knowledge"]');
  await sleep(200);
  check('知识：12 张卡片', await count('.topics-grid .topic') === 12, await count('.topics-grid .topic'));
  await page.click('.topic-head');
  await sleep(200);
  check('知识：点击卡片可展开正文与行动建议', await count('.topic.open') === 1 && await count('.topic.open .topic-action') === 1);
  await page.click('.topic-head');
  await sleep(150);
  check('知识：再次点击可收起', await count('.topic.open') === 0);
  await page.click('.subtabs [data-tab="calc"]');
  await sleep(250);
  check('算一算：默认结果已渲染', (await text('#calc-result')).includes('BMI 身体质量指数'), (await text('#calc-result .res-card .rc-val')));
  const bmiBefore = await text('#calc-result .res-card .rc-val');
  await page.focus('#calc-weight');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.type('#calc-weight', '72');
  await sleep(200);
  check('算一算：改体重后结果实时更新', (await text('#calc-result .res-card .rc-val')) !== bmiBefore, bmiBefore + ' -> ' + (await text('#calc-result .res-card .rc-val')));
  await page.click('.calc-form .seg button[data-val="m"]');
  await sleep(250);
  check('算一算：切换性别重新计算并保留输入', (await page.$eval('#calc-weight', (el) => el.value)) === '72', await page.$eval('#calc-weight', (el) => el.value));
  await page.click('.calc-form .seg button[data-val="gain"]');
  await sleep(250);
  check('算一算：切换目标为增肌展示盈余', (await text('#calc-result .res-card.hl')).includes('增肌'), await text('#calc-result .res-card.hl .rc-tag'));
  await page.focus('#calc-age');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.type('#calc-age', '200');
  await sleep(200);
  check('算一算：非法输入给校验提示', (await count('.calc-error')) === 1, await text('.calc-error'));
  await page.focus('#calc-age');
  await page.keyboard.down('Control'); await page.keyboard.press('KeyA'); await page.keyboard.up('Control');
  await page.type('#calc-age', '30');
  await sleep(200);
  check('算一算：修正后恢复结果', await count('.calc-error') === 0 && (await count('#calc-result .res-card')) === 4);
  await page.click('.subtabs [data-tab="quiz"]');
  await sleep(250);
  check('小测：5 道题', await count('.quiz-item') === 5, await count('.quiz-item'));
  // 第 1 题选正确项(B)，第 2 题选错误项
  await page.evaluate(() => document.querySelectorAll('.quiz-item')[0].querySelectorAll('.quiz-opt')[1].click());
  await sleep(200);
  check('小测：答对显示解析与分数', (await count('.quiz-explain.show')) === 1 && (await text('.quiz-score')).startsWith('1'), await text('.quiz-score'));
  await page.evaluate(() => document.querySelectorAll('.quiz-item')[1].querySelectorAll('.quiz-opt')[0].click());
  await sleep(200);
  check('小测：答错标记 wrong 且分数不变', (await count('.quiz-opt.wrong')) === 1 && (await text('.quiz-score')).startsWith('1'), await text('.quiz-score'));
  await page.click('[data-action="quiz-reset"]');
  await sleep(200);
  check('小测：重置后清空作答', await count('.quiz-explain.show') === 0 && (await text('.quiz-score')).startsWith('0'), await text('.quiz-score'));

  /* ---------- 7. localStorage 持久化 ---------- */
  const persisted = await page.evaluate(() => { try { return localStorage.getItem('fitfree.v1'); } catch (e) { return 'ERR:' + e.message; } });
  check('持久化：localStorage 可写', persisted && persisted !== 'null' && persisted.indexOf('ERR') !== 0, persisted ? persisted.slice(0, 70) : String(persisted));

  /* ---------- 8. 移动端布局（390×844） ---------- */
  const mp = await browser.newPage();
  await mp.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  mp.on('console', (m) => { if (m.type() === 'error') errors.push('mobile console: ' + m.text()); });
  mp.on('pageerror', (e) => errors.push('mobile pageerror: ' + e.message));
  const mviews = [['', 'home'], ['#body/chest', 'body'], ['#plans', 'plans'], ['#knowledge/cards', 'cards'], ['#knowledge/calc', 'calc'], ['#knowledge/quiz', 'quiz'], ['#me', 'me']];
  for (const [hash, name] of mviews) {
    await mp.goto(URL + hash + '?m=' + Date.now() + name, { waitUntil: 'load' });
    await sleep(280);
    const mo = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bodySw: document.body.scrollWidth }));
    check('移动端[' + name + ']：无横向溢出', mo.sw <= mo.iw + 1 && mo.bodySw <= mo.iw + 1, mo.sw + '/' + mo.iw + ' body=' + mo.bodySw);
  }
  await mp.goto(URL + '#body/chest&m=1', { waitUntil: 'load' });
  await sleep(200);
  await mp.goto(URL + '#me', { waitUntil: 'load' });
  await sleep(250);
  check('移动端：底部导航可见、侧边栏隐藏', await mp.$eval('#tabbar', (el) => getComputedStyle(el).display === 'grid') && await mp.$eval('#sidebar', (el) => getComputedStyle(el).display === 'none'));
  await mp.screenshot({ path: path.join(OUT, 'shot-m-home2.png') });
  await mp.goto(URL + '#body/back', { waitUntil: 'load' });
  await sleep(300);
  await mp.screenshot({ path: path.join(OUT, 'shot-m-body2.png') });
  // 移动端打开动作详情
  await mp.click('#ex-list .ex-card');
  await sleep(350);
  check('移动端：动作详情弹层不溢出', await mp.evaluate(() => { const p = document.querySelector('.sheet-panel').getBoundingClientRect(); return p.left >= -1 && p.right <= window.innerWidth + 1 && p.width <= 392; }));
  await mp.screenshot({ path: path.join(OUT, 'shot-m-ex.png') });
  // 移动端播放器
  await mp.click('.sheet-cta [data-action="start-ex"]');
  await sleep(400);
  check('移动端：播放器主控按钮 74px', await mp.$eval('.ctrl-btn.primary', (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.width - 74) <= 2; }));
  await mp.screenshot({ path: path.join(OUT, 'shot-m-player.png') });

  /* ---------- 汇总 ---------- */
  await page.screenshot({ path: path.join(OUT, 'shot-final-me.png') });
  await page.goto(URL + '#play/core', { waitUntil: 'load' });
  await sleep(600);
  await page.screenshot({ path: path.join(OUT, 'shot-player2.png') });

  const failed = results.filter((r) => !r.pass);
  console.log('\n==== SUMMARY ====');
  console.log('checks:', results.length, 'passed:', results.length - failed.length, 'failed:', failed.length);
  if (failed.length) failed.forEach((f) => console.log('  FAILED:', f.name, f.extra));
  console.log('page errors:', errors.length);
  errors.slice(0, 20).forEach((e) => console.log('  ', e));
  await browser.close();
})().catch((e) => { console.error('TEST CRASH', e); process.exit(1); });
