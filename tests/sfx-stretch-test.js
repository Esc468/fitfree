/* v4.15.0 点按可爱音效 + 拉伸讲堂 / 新拉伸动作 端到端验证：
   A 点按音效：FitSfx 五声音阶短音、pointerdown 捕获、不同控件不同音色、可开关并持久化、禁用/示范区不响
   B 拉伸讲堂：8 讲（作用 / 方式 / 时机 / 力度 / 顺序 / 误区 / 禁忌 / 久坐急救），每讲 ≥4 条要点，渲染在 #relax 页
   C 新拉伸动作：拉伸 12 → 20 个（共 27 项），胸 3 / 腰 3 / 背 5 / 大臂 4 / 腿 7，新增项含步骤 / 提示 / 感觉，示范引用有效
   D 移动端 390 无横向溢出、0 报错
   运行前提：仓库根目录起静态服务（127.0.0.1:8089） */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C://Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const REPO = path.resolve(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const appSrc = fs.readFileSync(path.join(REPO, 'js/app.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO, 'css/style.css'), 'utf8');
  const studioSrc = fs.readFileSync(path.join(REPO, 'js/studio.js'), 'utf8');
  check('源码：app.js 含点按音效（SFX_NOTES / sfxPlay / sfxKind / pointerdown 捕获 / toggle-sfx）与音效卡',
    /const SFX_NOTES = \{/.test(appSrc) && /function sfxPlay/.test(appSrc) && /function sfxKind/.test(appSrc) && /addEventListener\('pointerdown', function \(e\) \{\s*const k = sfxKind/.test(appSrc) && /case 'toggle-sfx'/.test(appSrc) && /function sfxCardHTML/.test(appSrc) && /window\.FitSfx =/.test(appSrc));
  check('源码：studio.js 含拉伸讲堂 TEACH 8 讲与 8 个新拉伸动作；css 含 .rl-teach / .rt-card / .sfx-card 样式',
    /const TEACH = \[/.test(studioSrc) && (studioSrc.match(/id: 'rl-/g) || []).length === 27 && /rl-shoulder-cross/.test(studioSrc) && /rl-leg-seat-ham/.test(studioSrc) &&
    /\.rl-teach \{/.test(cssSrc) && /\.rt-card \{/.test(cssSrc) && /\.sfx-card \.btn\.on/.test(cssSrc));

  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(1100);

  /* ============ A 点按可爱音效 ============ */
  const api = await page.evaluate(() => {
    const S = window.FitSfx;
    if (!S) return { none: true };
    const n = S.notes();
    return { none: false, on: S.enabled(), kinds: Object.keys(n), lens: Object.keys(n).map((k) => [k, n[k].length, n[k][0][0], n[k][0][2]]), play: S.play('tap'), log: S.log() };
  });
  check('FitSfx 就绪：默认开启、5 种音色（tap / soft / primary / toggle / back），每音 2–3 个短音（≤0.12 秒）且音高在五声音阶区',
    !api.none && api.on === true && api.kinds.join(',') === 'tap,soft,primary,toggle,back' && api.lens.every((x) => x[1] >= 2 && x[1] <= 3 && x[3] <= 0.12 && x[2] >= 700 && x[2] <= 1800) && api.play === true,
    api.lens);
  // 点底部标签（soft）
  await page.evaluate(() => { window.FitSfx.clearLog(); const t = document.querySelector('.tabbar [data-action="nav"], .tabbar button'); if (t) { t.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); t.click(); } });
  await sleep(700);
  const k1 = await page.evaluate(() => window.FitSfx.log());
  check('点底部导航 → 捕获到音效且为标签音 soft（页面照常跳转）', k1.length === 1 && k1[0] === 'soft', k1);
  // 回首页，点主按钮（primary）
  await page.evaluate(() => { location.hash = '#home'; });
  await sleep(700);
  const k2 = await page.evaluate(() => { window.FitSfx.clearLog(); const b = document.querySelector('#view .btn-primary'); if (b) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return !!b; });
  const log2 = await page.evaluate(() => window.FitSfx.log());
  check('点主按钮（.btn-primary）→ primary 三连升调音', k2 && log2.length === 1 && log2[0] === 'primary', log2);
  // 禁用按钮 / 示范舞台不响
  const quiet = await page.evaluate(() => {
    const dis = document.createElement('button'); dis.disabled = true; dis.className = 'btn'; dis.id = 'sfx-dis'; document.body.appendChild(dis);
    const off = document.querySelector('#update-fab');
    window.FitSfx.clearLog();
    const kd = window.FitSfx.kind(dis);
    const kf = window.FitSfx.kind(off);
    const kd2 = window.FitSfx.kind(document.createElement('div'));
    dis.remove();
    return { kd, kf, kd2, log: window.FitSfx.log() };
  });
  check('禁用按钮 / 无更新胶囊（aria-disabled）/ 空白区域不发声', quiet.kd === '' && quiet.kf === '' && quiet.kd2 === '' && quiet.log.length === 0, quiet);
  // 开关：我的页关闭 → 持久化 → 点击不再发声 → 重开恢复
  await page.evaluate(() => { location.hash = '#me'; });
  await sleep(800);
  const card0 = await page.evaluate(() => ({ card: !!document.querySelector('.sfx-card'), txt: (document.querySelector('[data-action="toggle-sfx"]') || {}).textContent || '', on: (document.querySelector('[data-action="toggle-sfx"]') || {}).className || '' }));
  check('「我的」页出现「点按可爱音效」卡片，按钮显示「音效：开」高亮', card0.card && card0.txt === '音效：开' && / on/.test(card0.on), card0);
  await page.evaluate(() => document.querySelector('[data-action="toggle-sfx"]').click());
  await sleep(350);
  const off1 = await page.evaluate(() => ({ on: window.FitSfx.enabled(), ls: localStorage.getItem('fitfree.v1:sfx'), txt: document.querySelector('[data-action="toggle-sfx"]').textContent, play: (function () { window.FitSfx.clearLog(); const r = window.FitSfx.play('tap'); return { r, log: window.FitSfx.log() }; })() }));
  check('关闭音效：按钮变「音效：关」、写入 fitfree.v1:sfx=0、play() 返回 false 不发声',
    off1.on === false && off1.ls === '0' && off1.txt === '音效：关' && off1.play.r === false, off1);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const off2 = await page.evaluate(() => ({ on: window.FitSfx.enabled(), txt: (document.querySelector('[data-action="toggle-sfx"]') || {}).textContent || '' }));
  check('刷新后仍保持关闭（本地记忆）', off2.on === false && off2.txt === '音效：关', off2);
  await page.evaluate(() => document.querySelector('[data-action="toggle-sfx"]').click());
  await sleep(350);
  const on2 = await page.evaluate(() => ({ on: window.FitSfx.enabled(), ls: localStorage.getItem('fitfree.v1:sfx'), txt: document.querySelector('[data-action="toggle-sfx"]').textContent }));
  check('再次点一下恢复开启：写入 1、按钮回到「音效：开」', on2.on === true && on2.ls === '1' && on2.txt === '音效：开', on2);

  /* ============ B 拉伸讲堂 ============ */
  await page.goto(ROOT + '#relax', { waitUntil: 'networkidle2' });
  await sleep(800);
  const teach = await page.evaluate(() => {
    const S = window.FitStudio, cards = Array.from(document.querySelectorAll('.rl-teach .rt-card'));
    return {
      n: cards.length,
      data: S.TEACH ? S.TEACH.length : 0,
      byId: !!(S.teachById && S.teachById('why')),
      titles: cards.map((c) => (c.querySelector('.rt-main b') || {}).textContent || ''),
      minPts: cards.length ? Math.min.apply(null, cards.map((c) => c.querySelectorAll('li').length)) : 0,
      hasHead: /拉伸讲堂 · 先懂再拉/.test(document.querySelector('#view').textContent),
      notes: !!document.querySelector('.rl-notes')
    };
  });
  check('拉伸讲堂 8 讲渲染在拉伸按摩馆（标题齐全、每讲 ≥4 条要点、通用原则卡保留）',
    teach.n === 8 && teach.data === 8 && teach.byId && teach.hasHead && teach.minPts >= 4 && teach.notes &&
    teach.titles.join('/') === '拉伸到底有什么用/两种拉伸：动态与静态/什么时候拉、拉多久/力度与呼吸：别憋气、别硬压/拉伸的顺序怎么排/最常见的 5 个误区/这些情况先别拉/久坐族 3 分钟急救序列',
    { n: teach.n, minPts: teach.minPts, titles: teach.titles });

  /* ============ C 新拉伸动作 ============ */
  const data = await page.evaluate(() => {
    const S = window.FitStudio, c = S.counts();
    const names = {}; S.RELAX.forEach((a) => { names[a.key] = a.items.map((it) => it.name); });
    return { counts: c, names, sub: (document.querySelector('.topbar p') || {}).textContent || '', pill: (document.querySelector('.topbar .pill') || {}).textContent || '' };
  });
  check('拉伸数据：7 部位 27 项（20 拉伸 + 7 按摩），胸 3 / 腰 3 / 背 5 / 大臂 4 / 腿 7',
    data.counts.relaxAreas === 7 && data.counts.relaxItems === 27 && data.counts.stretch === 20 && data.counts.massage === 7 &&
    data.names.chest.length === 3 && data.names.waist.length === 3 && data.names.back.length === 5 && data.names['arm-upper'].length === 4 && data.names.legs.length === 7 &&
    data.names.chest[2] === '肩后侧跨胸拉伸' && data.names.waist[2] === '弓步髋前侧拉伸' && data.names.back[3] === '下犬式伸展' && data.names.back[4] === '仰卧脊柱扭转' &&
    data.names['arm-upper'][3] === '上斜方肌拉伸' && data.names.legs[4] === '仰卧「4 字」臀部拉伸' && data.names.legs[5] === '蝴蝶式内收肌拉伸' && data.names.legs[6] === '坐姿腿后侧拉伸' &&
    /20 个拉伸动作/.test(data.sub) && /27 个动作/.test(data.pill), { counts: data.counts, pill: data.pill });
  // 切到腿部验证渲染 + 示范按钮
  await page.evaluate(() => { const t = Array.from(document.querySelectorAll('.rl-tab')).find((x) => x.dataset.val === 'legs'); if (t) t.click(); });
  await sleep(500);
  const legs = await page.evaluate(() => ({
    cards: document.querySelectorAll('.rl-card').length,
    names: Array.from(document.querySelectorAll('.rl-card .rl-head b')).map((x) => x.textContent),
    openable: document.querySelectorAll('.rl-card[data-action="open-relax"]').length,
    deck: document.querySelectorAll('.rl-deck .rl-xcard').length,
    teach: document.querySelectorAll('.rl-teach .rt-card').length,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth
  }));
  const legsOk = legs.cards === 7 && legs.openable === 7 && legs.deck === 20 && legs.names[4] === '仰卧「4 字」臀部拉伸' && legs.names[5] === '蝴蝶式内收肌拉伸' && legs.names[6] === '坐姿腿后侧拉伸' && legs.teach === 8;
  await page.evaluate(() => { const c = document.querySelectorAll('.rl-card[data-action="open-relax"]'); c[c.length - 1].click(); });
  await sleep(450);
  const sheet = await page.evaluate(() => {
    const sh = document.querySelector('#sheet-root .sheet');
    return sh ? {
      title: (sh.querySelector('.sheet-top .st-title') || {}).textContent || '',
      h2: (sh.querySelector('.rls-main h2') || {}).textContent || '',
      steps: sh.querySelectorAll('.rls-steps li').length,
      cues: sh.querySelectorAll('.rls-cues li').length,
      feel: !!sh.querySelector('.rls-feel'),
      demo: sh.querySelectorAll('.sheet-cta [data-action="open-ex"]').length,
      cta: !!sh.querySelector('.sheet-cta [data-action="relax-item-start"]')
    } : null;
  });
  check('切到「腿部」：7 张可点击卡 + 20 张拉伸卡片页；点「坐姿腿后侧拉伸」弹出详情（3 步 / 提示 / 感觉 / 看示范 / 跟练这一步）',
    legsOk && sheet && sheet.title === '拉伸详情' && sheet.h2 === '坐姿腿后侧拉伸' && sheet.steps >= 3 && sheet.cues >= 2 && sheet.feel && sheet.demo === 1 && sheet.cta, { legs, sheet });
  await page.evaluate(() => document.querySelector('#sheet-root [data-action="sheet-back"]').click());
  await sleep(400);
  check('点弹层返回箭头关闭拉伸详情，回到拉伸按摩馆', await page.evaluate(() => !document.querySelector('#sheet-root .sheet')), null);
  check('移动端 390 拉伸按摩馆（含拉伸讲堂）无横向溢出', legs.sw <= legs.cw, [legs.sw, legs.cw]);
  await page.evaluate(() => document.querySelector('.rl-teach').scrollIntoView({ block: 'start' }));
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, 'v4141-m-stretch-teach.png') });
  await page.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(800);
  check('全程 0 页面异常 / 控制台错误', errs.length === 0, errs.slice(0, 4));

  const passed = results.filter((r) => r.ok).length;
  console.log('\n===== v4.15.0 音效 + 拉伸讲堂测试：' + passed + ' 通过 / ' + (results.length - passed) + ' 失败 =====');
  await browser.close();
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
