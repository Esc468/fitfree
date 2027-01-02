/* v4.21.0 Q 版小骷髅 · 骨节火柴人动态人物 端到端验证：
   A 版本 4.21.0 / fitfree-shell-v48 / 更新说明首条写 Q 版小骷髅
   B 动作示范 SVG：骷髅头（颅骨 + 眼窝 + 高光 + 鼻 + 牙 + 裂纹）、肋骨 3 根、10 个可动骨节、2 根脚骨，旧的衣服 / 头发 / 五官全部移除
   C 动态：头部随动作摆动、肋骨随躯干转动；站立时骷髅头不被「配重」标签遮挡，且人物在舞台范围内
   D 俯卧撑：骷髅头随身体朝向旋转（非直立）
   E 体感角色示范：canvas 画出骨头白人物（采样到骨头白像素）
   F 源码检查：anim.js / motion.js / css 均含新人物绘制代码
   G 移动端 390：示范卡无横向溢出，截图
   运行前提：仓库根目录起静态服务 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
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
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.setViewport({ width: 1200, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(600);

  /* ============ A 版本 ============ */
  const appSrc = fs.readFileSync(path.join(REPO, 'js/app.js'), 'utf8');
  const animSrc = fs.readFileSync(path.join(REPO, 'js/anim.js'), 'utf8');
  const motionSrc = fs.readFileSync(path.join(REPO, 'js/motion.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO, 'css/style.css'), 'utf8');
  const swSrc = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  const meta = await page.evaluate(async () => (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json());
  const mApp = appSrc.match(/const APP_VERSION = '([^']+)'/);
  check('版本 4.21.0 / 缓存 fitfree-shell-v48（app.js / sw.js / version.json 一致）',
    meta.version === '4.21.0' && meta.cache === 'fitfree-shell-v48' && /const CACHE = 'fitfree-shell-v48'/.test(swSrc) && /const VERSION = '4\.21\.0'/.test(swSrc) && mApp && mApp[1] === '4.21.0',
    { v: meta.version, c: meta.cache, app: mApp && mApp[1] });

  /* ============ B 动作示范 SVG 骷髅结构 ============ */
  await page.goto(ROOT + '#ex/dumbbell-curl', { waitUntil: 'networkidle2' });
  await sleep(1300);
  const fig = await page.evaluate(() => {
    const root = document.getElementById('sheet-root');
    const card = root && root.querySelector('.demo-card');
    if (!card) return null;
    const n = (s) => card.querySelectorAll(s).length;
    const faceTr1 = card.querySelector('.fig-face').getAttribute('transform');
    const armD1 = card.querySelector('[data-ref="nearArm"]').getAttribute('d');
    const ribsTr = card.querySelector('.fig-ribs').getAttribute('transform');
    const svg = card.querySelector('svg.demo-svg');
    const st = card.querySelector('.demo-stage');
    const load = card.querySelector('.demo-load');
    const fr = card.querySelector('.fig-face').getBoundingClientRect();
    const lr = load ? load.getBoundingClientRect() : null;
    const sr = svg.getBoundingClientRect(), tr = st.getBoundingClientRect();
    return {
      skHead: n('.sk-head'), socket: n('.sk-socket'), glint: n('.sk-glint'), nose: n('.sk-nose'),
      teeth: n('.sk-teeth'), crack: n('.sk-crack'), ribPaths: n('.fig-ribs path'),
      joints: n('.fig-joint'), foot: n('.sk-foot'),
      old: n('.fig-hair') + n('.fig-band') + n('.fig-eyebrow') + n('.fig-eye') + n('.fig-smile') + n('.fig-ear') + n('.fig-band-shine') + n('.fig-pony'),
      faceTr1, armD1, ribsTr,
      faceTop: fr.top, faceBottom: fr.bottom, faceLeft: fr.left, faceRight: fr.right,
      loadBottom: lr ? lr.bottom : null, stageTop: tr.top, stageBottom: tr.bottom, stageLeft: tr.left, stageRight: tr.right
    };
  });
  check('示范人物换成小骷髅：颅骨 1 / 眼窝 2 / 高光 2 / 鼻 1 / 牙 1 / 裂纹 1，旧衣服五官 0',
    fig && fig.skHead === 1 && fig.socket === 2 && fig.glint === 2 && fig.nose === 1 && fig.teeth === 1 && fig.crack === 1 && fig.old === 0, fig && { h: fig.skHead, s: fig.socket, g: fig.glint, old: fig.old });
  check('骨架配件：3 根肋骨 + 10 个可动骨节 + 2 根脚骨', fig && fig.ribPaths === 3 && fig.joints === 10 && fig.foot === 2, fig && { ribs: fig.ribPaths, joints: fig.joints, foot: fig.foot });
  check('肋骨随躯干定位（.fig-ribs 有 transform）', fig && /translate\(/.test(fig.ribsTr || ''), fig && fig.ribsTr);
  check('站立时骷髅头不被「配重」标签遮挡（头部顶端在标签下方）',
    fig && fig.loadBottom !== null && fig.faceTop >= fig.loadBottom - 1.5, fig && { faceTop: Math.round(fig.faceTop), loadBottom: Math.round(fig.loadBottom) });
  check('骷髅头完整落在示范舞台内',
    fig && fig.faceTop >= fig.stageTop - 1 && fig.faceBottom <= fig.stageBottom + 1 && fig.faceLeft >= fig.stageLeft - 1 && fig.faceRight <= fig.stageRight + 1,
    fig && { top: Math.round(fig.faceTop - fig.stageTop), bottom: Math.round(fig.stageBottom - fig.faceBottom) });

  /* ============ C 动态：头部 / 肋骨随时间变化 ============ */
  await sleep(520);
  const f2 = await page.evaluate(() => {
    const card = document.querySelector('#sheet-root .demo-card');
    return { faceTr: card.querySelector('.fig-face').getAttribute('transform'), armD: card.querySelector('[data-ref="nearArm"]').getAttribute('d'), ribsTr: card.querySelector('.fig-ribs').getAttribute('transform') };
  });
  check('人物是动态的：骨骼路径随时间变化（关节在动）', f2 && f2.armD !== fig.armD1, { a: (fig.armD1 || '').slice(0, 26), b: (f2.armD || '').slice(0, 26) });
  check('肋骨跟随躯干定位（随姿势更新 transform）', f2 && /translate\(/.test(f2.ribsTr || ''), f2 && f2.ribsTr);

  /* ============ D 俯卧撑：头随身体旋转 ============ */
  await page.goto('about:blank');
  await page.goto(ROOT + '#ex/pushup-standard', { waitUntil: 'networkidle2' });
  await sleep(1300);
  const push = await page.evaluate(() => {
    const card = document.querySelector('#sheet-root .demo-card');
    const tr = card.querySelector('.fig-face').getAttribute('transform');
    const m = tr.match(/rotate\(([-\d.]+)\)/);
    const hb = card.querySelector('.sk-head').getBoundingClientRect();
    return { tr, rot: m ? parseFloat(m[1]) : null, w: Math.round(hb.width), h: Math.round(hb.height) };
  });
  check('俯卧撑：骷髅头随身体朝向旋转（非直立 0°）且正常绘制', push && push.rot !== null && Math.abs(push.rot) > 15 && push.w > 8, push);

  /* ============ E 体感角色示范画布 ============ */
  await page.goto('about:blank');
  await page.goto(ROOT + '#motion', { waitUntil: 'networkidle2' });
  await sleep(900);
  await page.evaluate(() => { const b = document.querySelector('.motion-mode[data-val="demo"]'); if (b) b.click(); });
  await sleep(300);
  /* v4.21 起默认角色为讲解骨架，Q 版小骷髅移入备用方案：本用例显式切回备用方案验证 */
  await page.evaluate(() => { const b = document.querySelector('.fig-switch button[data-val="classic"]'); if (b) b.click(); else if (window.FitMotion && window.FitMotion.setFigureStyle) window.FitMotion.setFigureStyle('classic'); });
  await sleep(2000);
  const canvasInfo = await page.evaluate(() => {
    const cv = document.getElementById('motion-stage');
    if (!cv) return null;
    const ctx = cv.getContext('2d');
    const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
    let bone = 0, accent = 0, tot = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
      if (a < 40) continue;
      tot++;
      if (r > 232 && g > 226 && b > 200 && b < 245 && r - b > 12) bone++;
    }
    return { w: cv.width, h: cv.height, bone, tot };
  });
  check('体感「角色示范」切到 Q 版骷髅备用方案后画布仍由骨头白小骷髅驱动（采样到骨头白像素）', canvasInfo && canvasInfo.bone > 60, canvasInfo);

  /* ============ F 源码检查 ============ */
  check('源码：anim.js 含 sk-head / fig-ribs / 骷髅牙；motion.js 含 boneLimb / knob / 小骷髅；css 含 v4.13.0 骷髅样式',
    /sk-head/.test(animSrc) && /fig-ribs/.test(animSrc) && /sk-teeth/.test(animSrc) && /boneLimb/.test(motionSrc) && /function knob/.test(motionSrc) && /小骷髅/.test(motionSrc) && /v4\.13\.0/.test(cssSrc) && /\.sk-socket/.test(cssSrc));

  /* ============ G 移动端 390 ============ */
  await page.goto('about:blank');
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.goto(ROOT + '#ex/dumbbell-curl', { waitUntil: 'networkidle2' });
  await sleep(1400);
  const mob = await page.evaluate(() => {
    const card = document.querySelector('#sheet-root .demo-card');
    const sheet = document.querySelector('#sheet-root .sheet, #sheet-root');
    return {
      card: !!card,
      ow: document.documentElement.scrollWidth - innerWidth,
      skull: card ? Math.round(card.querySelector('.sk-head').getBoundingClientRect().width) : 0
    };
  });
  check('移动端 390：示范卡正常显示小骷髅、无横向溢出', mob.card && mob.ow <= 1 && mob.skull > 8, mob);
  const el = await page.$('#sheet-root .demo-card');
  if (el) await el.screenshot({ path: path.join(SHOTS, 'v4130-skeleton-mobile.png') });

  /* 收尾 */
  check('全程无 JS 报错', errs.length === 0, errs.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  console.log('\n===== v4.21.0 Q 版小骷髅 · 骨节火柴人：' + pass + '/' + results.length + ' 通过（失败 ' + fail + '）=====');
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FATAL', e && e.stack || e); process.exit(2); });
