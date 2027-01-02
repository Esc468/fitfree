/* 动态示范端到端验证（桌面 + 移动端），并输出截图 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const OUT = 'C:/Users/Administrator/AppData/Local/Temp/fit-test/shots';
const fs = require('fs');
if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://127.0.0.1:8089/index.html';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const results = [];
function check(name, ok, extra) { results.push({ name, ok: !!ok, extra: extra || '' }); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' | ' + extra : '')); }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.setBypassServiceWorker(true);
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
  await page.goto(BASE, { waitUntil: 'networkidle2' });
  await sleep(400);

  const base = await page.evaluate(() => ({
    anim: !!window.FitAnim,
    count: Object.keys(window.FIT_ANIM || {}).length,
    has: window.FitAnim && window.FitAnim.has('pushup-standard'),
    sw: !!navigator.serviceWorker
  }));
  check('引擎与 90 条示范数据已加载（87 动作 + 3 条拉力绳使用教学）', base.anim && base.count === 90 && base.has, JSON.stringify(base));

  /* ---- 动作详情弹层 ---- */
  await page.goto(BASE + '#ex/pushup-standard', { waitUntil: 'networkidle2' });
  await sleep(700);
  const sheet = await page.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    const svg = c && c.querySelector('svg.demo-svg');
    return {
      card: !!c, id: c && c.getAttribute('data-demo'),
      topbar: !!c && !!c.querySelector('.demo-topbar'),
      tempo: c && c.querySelector('.demo-tempo') && c.querySelector('.demo-tempo').textContent,
      paths: svg ? svg.querySelectorAll('path[d]').length : 0,
      label: c && c.querySelector('[data-ref="label"]') && c.querySelector('[data-ref="label"]').textContent,
      sub: c && c.querySelector('[data-ref="sub"]') && c.querySelector('[data-ref="sub"]').textContent,
      breath: c && c.querySelector('[data-ref="breath"]') && c.querySelector('[data-ref="breath"]').textContent,
      phase: c && c.querySelector('[data-ref="phase"]') && c.querySelector('[data-ref="phase"]').textContent,
      count: c && c.querySelector('[data-ref="count"]') && c.querySelector('[data-ref="count"]').textContent,
      tips: c ? c.querySelectorAll('.demo-tips li').length : 0,
      steps: document.querySelectorAll('#sheet-root .demo-steps li[data-step]').length,
      stepNames: Array.from(document.querySelectorAll('#sheet-root .demo-steps .ds-body b')).map(n => n.textContent),
      torsoD: svg && svg.querySelector('[data-ref="torso"]').getAttribute('d')
    };
  });
  check('动作详情含动态示范卡', sheet.card && sheet.id === 'pushup-standard' && sheet.paths > 3, JSON.stringify({ id: sheet.id, paths: sheet.paths }));
  check('逐帧字幕 / 呼吸 / 阶段 / 次数 / 教练提示', !!(sheet.label && sheet.sub && sheet.phase && sheet.count) && sheet.tips >= 2,
    JSON.stringify({ label: sheet.label, sub: (sheet.sub || '').slice(0, 22), breath: sheet.breath, phase: sheet.phase, count: sheet.count, tips: sheet.tips, tempo: sheet.tempo }));
  check('骨骼确实被绘制（path d 非空）', !!(sheet.torsoD && sheet.torsoD.length > 5), sheet.torsoD);
  check('分步讲解 4 步且与示范阶段联动', sheet.steps === 4 && sheet.stepNames[1] && sheet.stepNames[1] !== '第 2 步', sheet.stepNames.join(' / '));

  /* 动画在跑：等 600ms 后 path d 应变化 */
  const d1 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  await sleep(600);
  const d2 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  check('动画循环播放中（姿势随时间变化）', d1 !== d2, d1 + ' -> ' + d2);

  /* 点第 3 步定格 */
  await page.evaluate(() => document.querySelectorAll('#sheet-root .demo-steps li[data-step]')[2].click());
  await sleep(350);
  const frozen = await page.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    return {
      on: Array.from(document.querySelectorAll('#sheet-root .demo-steps li.on')).map(n => n.getAttribute('data-step')),
      paused: c.querySelector('[data-demo-act="toggle"]').classList.contains('paused'),
      label: c.querySelector('[data-ref="label"]').textContent
    };
  });
  const d3 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  await sleep(500);
  const d4 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  check('点步骤定格 + 高亮对应步', frozen.on.join() === '2' && frozen.paused && d3 === d4, JSON.stringify(frozen));

  /* 倍速、复位、播放 */
  await page.evaluate(() => document.querySelector('#sheet-root [data-demo-act="speed"]').click());
  const speed = await page.evaluate(() => document.querySelector('#sheet-root [data-demo-act="speed"]').textContent);
  await page.evaluate(() => document.querySelector('#sheet-root [data-demo-act="reset"]').click());
  await sleep(200);
  const afterReset = await page.evaluate(() => ({
    paused: document.querySelector('#sheet-root [data-demo-act="toggle"]').classList.contains('paused'),
    on: document.querySelectorAll('#sheet-root .demo-steps li.on').length,
    panel: (() => { const r = document.querySelector('#sheet-root .demo-panel').getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })()
  }));
  const d5 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  await sleep(400);
  const d6 = await page.evaluate(() => document.querySelector('#sheet-root [data-ref="torso"]').getAttribute('d'));
  check('0.5× 慢放与 ↺ 复位可用', speed === '0.5×' && !afterReset.paused && d5 !== d6, JSON.stringify({ speed, afterReset }));
  check('弹层首屏能同时看到画面与讲解字幕', afterReset.panel.bottom < 800 && afterReset.panel.top > 0, JSON.stringify(afterReset.panel));
  await page.screenshot({ path: path.join(OUT, 'desktop-sheet.png') });

  /* 切动作 */
  await page.evaluate(() => location.hash = '#ex/squat-bw');
  await sleep(600);
  const id2 = await page.evaluate(() => { const c = document.querySelector('#sheet-root .demo-card'); return c && c.getAttribute('data-demo'); });
  check('切换动作后示范随之切换', id2 === 'squat-bw', id2);

  /* ---- 练哪里：部位动态示范 ---- */
  await page.evaluate(() => location.hash = '#body/legs');
  await sleep(700);
  const body = await page.evaluate(() => ({
    demo: !!document.querySelector('#view .part-demo .demo-card'),
    id: document.querySelector('#view .part-demo .demo-card') && document.querySelector('#view .part-demo .demo-card').getAttribute('data-demo'),
    chips: document.querySelectorAll('#view .pd-chip').length,
    more: !!document.querySelector('#view .pd-more')
  }));
  check('练哪里页有部位动态示范与切换控件', body.demo && body.chips > 1 && body.more, JSON.stringify(body));
  await page.evaluate(() => document.querySelectorAll('#view .pd-chip')[1].click());
  await sleep(500);
  const body2 = await page.evaluate(() => document.querySelector('#view .part-demo .demo-card').getAttribute('data-demo'));
  check('切换部位示范动作生效', body2 && body2 !== body.id, body.id + ' -> ' + body2);
  await page.screenshot({ path: path.join(OUT, 'desktop-body.png') });

  /* ---- 跟练播放器 ---- */
  await page.evaluate(() => location.hash = '#play/beginner');
  await sleep(800);
  const pl = await page.evaluate(() => {
    const c = document.querySelector('#player-root .player-demo .demo-card');
    return { card: !!c, id: c && c.getAttribute('data-demo'), mode: c && c.classList.contains('is-player'),
      stage: !!document.querySelector('#player-root .player-stage.has-demo'),
      ring: document.querySelector('#player-root .player-ring') && getComputedStyle(document.querySelector('#player-root .player-ring')).width };
  });
  check('跟练播放器同步显示当前动作示范', pl.card && pl.mode && pl.stage, JSON.stringify(pl));
  const pd1 = await page.evaluate(() => document.querySelector('#player-root [data-ref="torso"]') && document.querySelector('#player-root [data-ref="torso"]').getAttribute('d'));
  await sleep(500);
  const pd2 = await page.evaluate(() => document.querySelector('#player-root [data-ref="torso"]') && document.querySelector('#player-root [data-ref="torso"]').getAttribute('d'));
  check('播放器示范动画在跑', pd1 && pd2 && pd1 !== pd2, (pd1 || '').slice(0, 28) + ' -> ' + (pd2 || '').slice(0, 28));
  /* 暂停训练 -> 示范同步暂停 */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-toggle"]').click());
  await sleep(120);
  const pd3 = await page.evaluate(() => document.querySelector('#player-root [data-ref="torso"]').getAttribute('d'));
  await sleep(450);
  const pd4 = await page.evaluate(() => document.querySelector('#player-root [data-ref="torso"]').getAttribute('d'));
  check('训练暂停时示范同步暂停', pd3 === pd4, pd3 === pd4 ? '静止' : '仍在动');
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-toggle"]').click());
  await sleep(300);
  await page.screenshot({ path: path.join(OUT, 'desktop-player.png') });

  /* 退出播放器 -> 无残留实例 */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-exit"]').click());
  await sleep(300);
  const leftovers = await page.evaluate(() => document.querySelectorAll('.demo-card').length);
  check('退出播放器后无残留示范实例', leftovers <= 1, '剩余 ' + leftovers);

  /* ---- 移动端 390px ---- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const views = ['#ex/burpee', '#body/core', '#play/hiit', ''];
  for (const h of views) {
    await page.goto(BASE + h, { waitUntil: 'networkidle2' });
    await sleep(600);
    const ov = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
      win: window.innerWidth,
      card: !!document.querySelector('.demo-card')
    }));
    check('移动端无横向溢出 ' + (h || 'home'), ov.doc <= ov.win + 1 && ov.body <= ov.win + 1, JSON.stringify(ov));
    if (h === '#ex/burpee') await page.screenshot({ path: path.join(OUT, 'mobile-sheet.png'), fullPage: false });
    if (h === '#body/core') await page.screenshot({ path: path.join(OUT, 'mobile-body.png'), fullPage: false });
    if (h === '#play/hiit') await page.screenshot({ path: path.join(OUT, 'mobile-player.png'), fullPage: false });
  }

  check('全程无控制台错误 / 未捕获异常', errors.length === 0, errors.slice(0, 6).join(' | '));
  console.log('\n=== 合计 ' + results.filter(r => r.ok).length + '/' + results.length + ' 通过 ===');
  const failed = results.filter(r => !r.ok);
  if (failed.length) console.log('失败项: ' + failed.map(f => f.name).join(' ; '));
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(2); });
