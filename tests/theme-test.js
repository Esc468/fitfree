/* v4.2.1 配色模板端到端验证：
   A 默认模板为活力绿，且 :root 令牌没被破坏
   B 「我的」页出现「配色模板 · 六套换着用」选择卡：六套（活力绿 / 动力蓝 / 护眼色 / 少女粉 / 日光色 / 夜光色），当前项高亮
   C 逐套点击：data-theme、--accent、--bg、meta theme-color、localStorage、toast、active 标记全部对应
   D 刷新后保持上次选择；切回活力绿后去掉 data-theme
   E 浅色模板下：示范卡（训练舞台）与跟练播放器仍是深色，提示条文字可读（颜色取 --bg）
   运行前提：仓库根目录起静态服务（python -m http.server 8089），NODE_PATH 指向装有 puppeteer-core 的目录 */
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

const THEMES = [
  { key: 'vitality', name: '活力绿', accent: '#c9ff3d', bg: '#090b0e', dark: true },
  { key: 'blue', name: '动力蓝', accent: '#3fa2ff', bg: '#070b15', dark: true },
  { key: 'eye', name: '护眼色', accent: '#2f8a58', bg: '#cfe6d2', dark: false },
  { key: 'pink', name: '少女粉', accent: '#ff4f8f', bg: '#fff4f8', dark: false },
  { key: 'day', name: '日光色', accent: '#e88500', bg: '#f7f3ea', dark: false },
  { key: 'night', name: '夜光色', accent: '#c084fc', bg: '#000000', dark: true }
];

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(500);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);

  /* A 默认活力绿 */
  const def = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-theme'),
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
    stored: localStorage.getItem('fitfree.v1:theme')
  }));
  check('A 默认无 data-theme（活力绿）', def.attr === null, def.attr);
  check('A 默认 --accent 为荧光绿 #c9ff3d', def.accent === '#c9ff3d', def.accent);
  check('A 默认 theme-color 为 #090b0e', def.meta === '#090b0e', def.meta);

  /* B 我的页主题卡 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="me"]'); if (b) b.click(); });
  await page.waitForSelector('#view .theme-card', { timeout: 10000 });
  await sleep(400);
  const card = await page.evaluate(() => {
    const card = document.querySelector('#view .theme-card');
    const opts = Array.from(card.querySelectorAll('.theme-opt'));
    return {
      title: (card.querySelector('.ic-main > b') || {}).textContent || '',
      names: opts.map((o) => (o.querySelector('.to-name') || {}).textContent),
      keys: opts.map((o) => o.getAttribute('data-theme-key')),
      swatches: opts.map((o) => o.querySelectorAll('.to-swatch i').length),
      active: (card.querySelector('.theme-opt.active .to-name') || {}).textContent || '',
      activeCount: card.querySelectorAll('.theme-opt.active').length,
      btn: !!opts[0] && opts[0].tagName
    };
  });
  check('B 主题卡标题为「配色模板 · 六套换着用」', /配色模板 · 六套换着用/.test(card.title), card.title);
  check('B 六套模板齐全且顺序正确', card.names.join(',') === '活力绿,动力蓝,护眼色,少女粉,日光色,夜光色', card.names.join(','));
  check('B 六个按钮 data-theme-key 对应', card.keys.join(',') === 'vitality,blue,eye,pink,day,night', card.keys.join(','));
  check('B 每张卡都有 4 格色板（背景/卡片/主色/墨色）', card.swatches.length === 6 && card.swatches.every((n) => n === 4), card.swatches.join(','));
  check('B 默认高亮活力绿（唯一 active 且是 <button>）', card.active === '活力绿' && card.activeCount === 1 && card.btn === 'BUTTON', card.active);

  /* C 逐套点击 */
  for (const t of THEMES) {
    await page.evaluate((k) => { const b = document.querySelector('.theme-opt[data-theme-key="' + k + '"]'); if (b) b.click(); }, t.key);
    await sleep(450);
    const st = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      const card = document.querySelector('#view .theme-card');
      return {
        attr: document.documentElement.getAttribute('data-theme'),
        accent: cs.getPropertyValue('--accent').trim(),
        bg: cs.getPropertyValue('--bg').trim(),
        meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
        stored: localStorage.getItem('fitfree.v1:theme'),
        active: (card && card.querySelector('.theme-opt.active .to-name') || {}).textContent || '',
        cur: (card && card.querySelector('.to-cur') || {}).textContent || '',
        hint: (card && card.querySelector('.mv-hint') || {}).textContent || '',
        toast: (document.querySelector('#toast') || {}).textContent || ''
      };
    });
    const wantAttr = t.key === 'vitality' ? null : t.key;
    check('C ' + t.name + '：data-theme = ' + (wantAttr === null ? '(空)' : wantAttr), st.attr === wantAttr, st.attr);
    check('C ' + t.name + '：--accent = ' + t.accent + ' / --bg = ' + t.bg, st.accent === t.accent && st.bg === t.bg, st.accent + ' / ' + st.bg);
    check('C ' + t.name + '：meta theme-color、localStorage、高亮、提示语同步',
      st.meta === t.bg && st.stored === t.key && st.active === t.name && /当前模板：/.test(st.hint) && st.hint.indexOf(t.name) > -1 && st.toast.indexOf('已切换配色：' + t.name) > -1,
      st.meta + ' | ' + st.stored + ' | ' + st.active + ' | ' + st.toast.slice(0, 26));
  }

  /* D 刷新保持 + 切回活力绿 */
  await page.evaluate(() => { const b = document.querySelector('.theme-opt[data-theme-key="day"]'); if (b) b.click(); });
  await sleep(400);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);
  const persisted = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-theme'),
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    meta: (document.querySelector('meta[name="theme-color"]') || {}).content
  }));
  check('D 刷新后仍是日光色（data-theme=day、--accent 橙色、地址栏色同步）', persisted.attr === 'day' && persisted.accent === '#e88500' && persisted.meta === '#f7f3ea', JSON.stringify(persisted));
  await page.evaluate(() => { const b = document.querySelector('[data-action="nav"][data-view="me"]'); if (b) b.click(); });
  await page.waitForSelector('#view .theme-card', { timeout: 10000 });
  await sleep(350);
  const activeAfterReload = await page.evaluate(() => (document.querySelector('.theme-opt.active .to-name') || {}).textContent || '');
  check('D 刷新后主题卡高亮仍在日光色', activeAfterReload === '日光色', activeAfterReload);

  /* E 浅色模板：示范卡 / 播放器保持深色舞台；提示条可读 */
  await page.evaluate(() => { const b = document.querySelector('.theme-opt[data-theme-key="day"]'); if (b) b.click(); });
  await sleep(350);
  await page.evaluate(() => { location.hash = '#ex/dumbbell-crunch'; });
  await page.waitForSelector('#sheet-root .demo-card', { timeout: 10000 });
  await sleep(900);
  const demoBg = await page.evaluate(() => {
    const el = document.querySelector('#sheet-root .demo-card');
    return { img: getComputedStyle(el).backgroundImage, txt: getComputedStyle(el).color };
  });
  check('E 日光色下示范卡仍是深色舞台（背景含深色 rgb(25, 33, 43) → rgb(13, 16, 21)）', /rgb\(25, 33, 43\)/.test(demoBg.img) && /rgb\(13, 16, 21\)/.test(demoBg.img), demoBg.img.slice(0, 90));
  check('E 日光色下示范卡文字保持浅色', /rgb\(223, 232, 240\)/.test(demoBg.txt), demoBg.txt);
  await page.evaluate(() => { document.querySelector('#sheet-root .sheet-close, #sheet-root [data-action="close-sheet"]')?.click(); });
  await sleep(300);
  const toastStyle = await page.evaluate(() => {
    const t = document.querySelector('#toast');
    const cs = getComputedStyle(t);
    return { bg: cs.backgroundColor, color: cs.color };
  });
  check('E 提示条：深底浅字（底 = 日光色文字色 #241f14，字 = 底色 #f7f3ea）', toastStyle.bg === 'rgb(36, 31, 20)' && toastStyle.color === 'rgb(247, 243, 234)', toastStyle.bg + ' / ' + toastStyle.color);
  await page.evaluate(() => { location.hash = '#home'; });
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, 'theme-day-home.png') });

  /* 切回活力绿收尾 */
  await page.evaluate(() => {
    const nav = document.querySelector('[data-action="nav"][data-view="me"]'); if (nav) nav.click();
  });
  await page.waitForSelector('#view .theme-card', { timeout: 10000 });
  await page.evaluate(() => { const b = document.querySelector('.theme-opt[data-theme-key="vitality"]'); if (b) b.click(); });
  await sleep(400);
  const back = await page.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-theme'),
    stored: localStorage.getItem('fitfree.v1:theme'),
    accent: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()
  }));
  check('F 切回活力绿：移除 data-theme、存储为 vitality、主色复原', back.attr === null && back.stored === 'vitality' && back.accent === '#c9ff3d', JSON.stringify(back));

  check('无控制台 / 页面错误', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close();

  const fail = results.filter((r) => !r.ok);
  console.log('\n=== ' + (results.length - fail.length) + ' / ' + results.length + ' 通过' + (fail.length ? ' · 失败：' + fail.map((f) => f.name).join('；') : '') + ' ===');
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
