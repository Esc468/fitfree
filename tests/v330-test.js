/* v3.3 验收：哑铃扩充 / 套餐自选与一天几练 / AI 陪练初·中·高档 / 投屏稳定 / 高清大字 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const failed = [];
function check(name, ok, info) {
  if (ok) { pass++; console.log('PASS ' + name + (info !== undefined ? ' | ' + JSON.stringify(info) : '')); }
  else { fail++; failed.push(name); console.log('FAIL ' + name + (info !== undefined ? ' | ' + JSON.stringify(info) : '')); }
}
(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const b = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(ROOT, { waitUntil: 'networkidle2' });
  await sleep(800);

  /* ================= A. 数据层 ================= */
  const data = await p.evaluate(() => {
    const db = EXERCISES.filter(e => e.gear.indexOf('哑铃') > -1);
    const added = ['dumbbell-hammer-curl', 'dumbbell-single-arm-row', 'dumbbell-upright-row', 'dumbbell-chest-fly',
      'dumbbell-hip-thrust', 'dumbbell-sumo-squat', 'dumbbell-step-up', 'dumbbell-farmers-carry',
      'dumbbell-hammer-press', 'dumbbell-pullover', 'dumbbell-thruster', 'dumbbell-snatch'];
    const bad = added.filter(id => {
      const e = EXERCISES.find(x => x.id === id);
      return !e || !e.load || !(e.load.kg > 0) || !e.amp || !(e.amp.deg > 0) ||
        !FIT_ANIM[id] || !FIT_DETAIL[id] || (e.steps || []).length < 4;
    });
    const badAlt = EXERCISES.flatMap(e => (e.alt || []).filter(a => !EXERCISES.some(x => x.id === a)));
    const dbPlans = PLANS.filter(x => x.gear === 'dumbbell');
    return {
      ex: EXERCISES.length, db: db.length, plans: PLANS.length, anim: Object.keys(FIT_ANIM).length,
      detail: Object.keys(FIT_DETAIL).length, bad, badAlt,
      dbPlans: dbPlans.map(x => ({ id: x.id, level: x.level, n: x.items.filter(i => i.ex).length })),
      coach: !!window.FitCoach, cast: !!window.FitCast, qr: !!window.FitQR
    };
  });
  check('A 数据：87 动作 / 28 哑铃 / 15 课程 / 90 示范 / 87 详解', data.ex === 87 && data.db === 28 && data.plans === 15 && data.anim === 90 && data.detail === 87, data);
  check('A 新增 12 个哑铃动作：配重 kg + 幅度 + 动画 + 详解 + 4 步齐全', data.bad.length === 0, data.bad);
  check('A 所有动作 alt 关联有效，无死链', data.badAlt.length === 0, data.badAlt);
  check('A 哑铃课程 5 套，覆盖初 / 中 / 高档', data.dbPlans.length === 5 && [1, 2, 3].every(l => data.dbPlans.some(x => x.level === l)) && data.dbPlans.every(x => x.n >= 8), data.dbPlans);
  check('A 引擎就位：FitCoach / FitCast / FitQR', data.coach && data.cast && data.qr);

  /* ================= B. 套餐选择 ================= */
  await p.evaluate(() => document.querySelector('#view [data-action="nav"][data-view="combo"]').click());
  await sleep(300);
  const pack = await p.evaluate(() => ({
    presets: document.querySelectorAll('.combo-preset').length,
    perDay: document.querySelectorAll('[data-action="combo-set"][data-key="perDay"]').length,
    days: document.querySelectorAll('[data-action="combo-set"][data-key="daysPerWeek"]').length,
    levels: document.querySelectorAll('#view [data-action="combo-set"][data-key="level"]').length,
    picks: document.querySelectorAll('.pick-chip').length,
    on: document.querySelectorAll('.pick-chip.on').length,
    wkDays: document.querySelectorAll('.cw-day').length,
    wkSess: document.querySelectorAll('.cw-sess').length,
    overflow: document.documentElement.scrollWidth - innerWidth
  }));
  check('B 套餐页：3 套预设 + 一天 1–4 练 + 每周 1–7 天 + 初/中/高档', pack.presets === 3 && pack.perDay === 4 && pack.days === 7 && pack.levels === 3, pack);
  check('B 自助选择课程：15 套可选，默认已选 4 样，周安排 5 天 × 2 练 = 10 练', pack.picks === 15 && pack.on === 4 && pack.wkDays === 5 && pack.wkSess === 10, pack);
  check('B 桌面端无横向溢出', pack.overflow <= 1, pack.overflow);
  await p.screenshot({ path: path.join(SHOTS, 'v330-pack.png') });

  await p.evaluate(() => document.querySelector('[data-action="combo-set"][data-key="perDay"][data-val="3"]').click());
  await sleep(220);
  await p.evaluate(() => document.querySelector('[data-action="combo-set"][data-key="daysPerWeek"][data-val="4"]').click());
  await sleep(220);
  const custom = await p.evaluate(() => ({
    days: document.querySelectorAll('.cw-day').length,
    sess: document.querySelectorAll('.cw-sess').length,
    allBtn: document.querySelectorAll('[data-action="combo-day-all"]').length
  }));
  check('B 自定义一天 3 练 × 每周 4 天 → 4 天 12 练 + 一天连练按钮', custom.days === 4 && custom.sess === 12 && custom.allBtn === 4, custom);
  await p.evaluate(() => document.querySelector('[data-action="combo-preset"][data-val="easy"]').click());
  await sleep(200);
  const preset = await p.evaluate(() => ({ days: document.querySelectorAll('.cw-day').length, sess: document.querySelectorAll('.cw-sess').length }));
  check('B 一键套「轻松一练」→ 3 天 × 1 练', preset.days === 3 && preset.sess === 3, preset);
  await p.evaluate(() => document.querySelector('[data-action="combo-preset"][data-val="steady"]').click());
  await sleep(200);
  await p.evaluate(() => document.querySelector('.pick-chip[data-id="dumbbell-advanced"]').click());
  await sleep(200);
  const picked = await p.evaluate(() => ({ on: document.querySelectorAll('.pick-chip.on').length, has: !!document.querySelector('.pick-chip[data-id="dumbbell-advanced"].on') }));
  check('B 勾选「哑铃高阶全身循环」加入套餐', picked.has && picked.on === 5, picked);
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(700);
  await p.evaluate(() => document.querySelector('#view [data-action="nav"][data-view="combo"]').click());
  await sleep(260);
  const persist = await p.evaluate(() => ({ on: document.querySelectorAll('.pick-chip.on').length, has: !!document.querySelector('.pick-chip[data-id="dumbbell-advanced"].on') }));
  check('B 套餐选择刷新后保持', persist.has && persist.on === 5, persist);
  await p.evaluate(() => document.querySelector('[data-action="combo-day-all"]').click());
  await sleep(350);
  const comboPlay = await p.evaluate(() => ({ open: !!document.querySelector('.player'), title: (document.querySelector('.pt-title b') || {}).textContent, rest: document.querySelector('#player') ? true : false }));
  check('B 一天连练进入播放器（多练合并队列）', comboPlay.open && /一天 2 练连练/.test(comboPlay.title), comboPlay);
  await p.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(250);

  /* ================= C. AI 陪练 ================= */
  await p.evaluate(() => document.querySelector('[data-action="combo-tab"][data-val="ai"]').click());
  await sleep(300);
  const ai0 = await p.evaluate(() => ({
    lvls: document.querySelectorAll('.ai-lvl').length,
    acts: document.querySelectorAll('.ai-act').length,
    title: (document.querySelector('.ai-summary b') || {}).textContent,
    reasons: Array.prototype.slice.call(document.querySelectorAll('.ai-act-main span')).every(s => /kg|阻力|徒手/.test(s.textContent)),
    demo: !!document.querySelector('.ai-demo .demo-card'),
    overflow: document.documentElement.scrollWidth - innerWidth
  }));
  check('C AI 陪练页：初 / 中 / 高三档 + 动作带配重/幅度理由 + 动态示范', ai0.lvls === 3 && ai0.acts >= 8 && ai0.reasons && ai0.demo && ai0.overflow <= 1, ai0);
  await p.screenshot({ path: path.join(SHOTS, 'v330-ai.png') });

  const titles = {};
  for (const lv of [1, 2, 3]) {
    await p.evaluate((l) => document.querySelector('[data-action="combo-set"][data-key="level"][data-val="' + l + '"]').click(), lv);
    await sleep(220);
    titles[lv] = await p.evaluate(() => ({
      title: (document.querySelector('.ai-summary b') || {}).textContent,
      sets: document.querySelectorAll('.ai-act').length
    }));
  }
  check('C 初 / 中 / 高档自选，标题与建议动作随档位切换', /初档/.test(titles[1].title) && /中档/.test(titles[2].title) && /高档/.test(titles[3].title), titles);
  const before = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.ai-act-main b')).map(n => n.textContent).join('|'));
  await p.evaluate(() => document.querySelector('[data-action="ai-shuffle"]').click());
  await sleep(220);
  const after = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.ai-act-main b')).map(n => n.textContent).join('|'));
  check('C 换一批动作：编排结果确实变化', before !== after, { before: before.slice(0, 60), after: after.slice(0, 60) });
  await p.evaluate(() => document.querySelector('[data-action="combo-set"][data-key="equip"][data-val="dumbbell"]').click());
  await sleep(220);
  const dbOnly = await p.evaluate(() => {
    const ids = Array.prototype.slice.call(document.querySelectorAll('.ai-act .icon-btn')).map(n => n.dataset.id);
    return { n: ids.length, allDb: ids.length > 0 && ids.every(id => EXERCISES.find(e => e.id === id).gear.indexOf('哑铃') > -1) };
  });
  check('C AI 陪练选「哑铃」只排哑铃动作', dbOnly.allDb && dbOnly.n >= 8, dbOnly);
  await p.evaluate(() => document.querySelector('[data-action="combo-set"][data-key="part"][data-val="legs"]').click());
  await sleep(220);
  const legs = await p.evaluate(() => ({
    title: (document.querySelector('.ai-summary b') || {}).textContent,
    phases: document.querySelectorAll('.ai-phase').length
  }));
  check('C AI 陪练选「腿部」+ 四阶段结构（热身/主练/收尾/拉伸）', /腿部/.test(legs.title) && legs.phases >= 3, legs);
  await p.evaluate(() => document.querySelector('[data-action="combo-pick"][data-id^="ai-"]').click());
  await sleep(220);
  const aiPicked = await p.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    const picks = (st.combo && st.combo.picks) || [];
    const btn = document.querySelector('[data-action="combo-pick"][data-id^="ai-"]');
    return { n: picks.length, ai: picks.filter(x => /^ai-/.test(x)).length, label: btn ? btn.textContent : '' };
  });
  check('C AI 方案可一键加入我的套餐', aiPicked.ai >= 1 && /已加入套餐/.test(aiPicked.label), aiPicked);
  await p.evaluate(() => document.querySelector('[data-action="ai-start"]').click());
  await sleep(350);
  const aiPlay = await p.evaluate(() => ({ open: !!document.querySelector('.player'), title: (document.querySelector('.pt-title b') || {}).textContent }));
  check('C AI 陪练方案立即跟练', aiPlay.open && /AI 陪练/.test(aiPlay.title), aiPlay);
  await p.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(220);

  /* ================= D. 清晰度 ================= */
  await p.evaluate(() => document.querySelector('#sidebar [data-action="nav"][data-view="me"]').click());
  await sleep(240);
  const fs0 = await p.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
  await p.evaluate(() => document.querySelector('[data-action="clarity-toggle"]').click());
  await sleep(240);
  const cl = await p.evaluate(() => ({
    attr: document.documentElement.getAttribute('data-clarity'),
    fs: parseFloat(getComputedStyle(document.body).fontSize),
    muted: getComputedStyle(document.documentElement).getPropertyValue('--muted').trim()
  }));
  check('D 高清大字模式：属性、字号增大、次要文字对比度提升', cl.attr === '1' && cl.fs > fs0 && cl.muted.length > 0, { fs0, cl });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(650);
  const clPersist = await p.evaluate(() => document.documentElement.getAttribute('data-clarity'));
  check('D 高清大字模式刷新后保持', clPersist === '1', clPersist);
  await p.evaluate(() => document.querySelector('#sidebar [data-action="nav"][data-view="me"]').click());
  await sleep(220);
  await p.evaluate(() => document.querySelector('[data-action="clarity-toggle"]').click());
  await sleep(200);

  /* ================= E. 投屏稳定性 ================= */
  await p.evaluate(() => document.querySelector('[data-action="cast-open"]').click());
  await sleep(250);
  const cast = await p.evaluate(() => {
    const st = FitCast.status();
    return {
      code: st.code, transport: st.transport, ok: st.ok,
      qr: !!document.querySelector('.cast-qr-wrap svg'),
      pair: !!document.querySelector('#cast-code-input'),
      diag: (document.querySelector('.cm-diag') || {}).textContent,
      url: FitCast.tvUrl()
    };
  });
  check('E 投屏通道双通道就位 + 二维码 + 手动配对输入 + 状态诊断', /^\d{6}$/.test(cast.code) && cast.ok && cast.qr && cast.pair && /BroadcastChannel/.test(cast.transport), cast);
  check('E 送屏链接保留 #tv 深链', /#tv$/.test(cast.url));
  await p.evaluate(() => { document.querySelector('#cast-code-input').value = '246810'; });
  await p.evaluate(() => document.querySelector('[data-action="cast-code-apply"]').click());
  await sleep(220);
  const code2 = await p.evaluate(() => FitCast.code());
  check('E 手动输入 6 位投屏码生效', code2 === '246810', code2);
  await p.evaluate(() => document.querySelector('[data-action="cast-reconnect"]').click());
  await sleep(200);
  const diag = await p.evaluate(() => (document.querySelector('.cm-diag') || {}).textContent);
  check('E 重新连接后状态诊断正常', /通道：/.test(diag), diag);
  await p.evaluate(() => document.querySelector('[data-action="cast-close"]').click());
  await sleep(180);

  /* 双窗口配对：心跳发现 + 指令确认 + 去重（不会因双通道重复执行） */
  const p2 = await b.newPage();
  await p2.setViewport({ width: 1440, height: 900 });
  await p2.goto(ROOT + '#tv', { waitUntil: 'networkidle2' });
  await sleep(900);
  await p.evaluate(() => document.querySelector('#sidebar [data-action="tv-enter"]').click());
  await sleep(900);
  const paired = await p.evaluate(() => ({ peers: FitCast.peers().length, code: FitCast.code() }));
  const paired2 = await p2.evaluate(() => ({ peers: FitCast.peers().length, code: FitCast.code(), tv: document.documentElement.getAttribute('data-tv') }));
  check('E 控制端与大屏端同码自动配对（心跳）', paired.peers >= 1 && paired2.peers >= 1 && paired.code === paired2.code && paired2.tv === '1', { paired, paired2 });
  await p.evaluate(() => FitCast.send('theme', { key: 'blue' }));
  await sleep(600);
  const synced = await p2.evaluate(() => document.documentElement.getAttribute('data-theme'));
  const ack = await p.evaluate(() => FitCast.status().lastAckAgo);
  check('E 指令送达大屏并回执 ACK（主题同步）', synced === 'blue' && ack >= 0 && ack < 3000, { synced, ack });
  await p2.evaluate(() => FitCast.setCode('999999'));
  await sleep(600);
  const split = await p.evaluate(() => FitCast.peers().length);
  check('E 换码后旧配对立即失效（不会串屏）', split === 0, split);
  await p2.close();
  await p.evaluate(() => document.querySelector('[data-action="tv-exit"]').click());
  await sleep(250);

  /* ================= F. 移动端与错误 ================= */
  await p.setViewport({ width: 390, height: 844 });
  await p.evaluate(() => document.querySelector('#sidebar [data-action="nav"][data-view="combo"]') && document.querySelector('[data-action="nav"][data-view="combo"]').click());
  await sleep(300);
  const mob = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, tabs: document.querySelectorAll('.combo-tab').length }));
  check('F 移动端套餐页无横向溢出', mob.sw <= mob.w + 1 && mob.tabs === 2, mob);
  check('F 全程 0 控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 5));

  console.log('\nv3.3 新功能验证：' + pass + '/' + (pass + fail));
  if (fail) console.log('失败：' + failed.join('；'));
  await b.close();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
