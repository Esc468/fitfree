/* v4.15.0 教练跟练 + 拉伸按摩馆 + 专项热身 + 拓展拉力绳 端到端验证：
   A 数据：拓展拉力绳 12 个按难度 1→3 排列、字段齐全；专项热身 6 套引用全部有效；拉伸按摩馆 7 部位 19 项（12 拉伸 + 7 按摩）；6 位 AI 教练 18 套课队列都能生成且总时长符合标称分钟
   B 拉力绳页：10 个基础动作卡不变 + 拓展动作 12 张按 入门/进阶/高阶 分组 → 点开标准动作弹层 → 跟练 3 组
   C 热身页：原有 10 套热身卡不受影响 + 6 套专项热身卡 + 教练跟练 / 拉伸按摩馆 双入口 → 专项热身弹层 → 开始热身
   D 拉伸按摩馆：7 个部位标签切换、卡片数量、整套跟练进入播放器、深链 #relax/legs
   E 教练跟练：6 张教练卡、切换教练、3 套课、点开始进入播放器且语音人设切到该教练、深链 #coach/jing
   F 选择持久化：教练与部位刷新后保留
   G 移动端 390：#coach 与 #relax 不横向溢出、标签可横向滑动、截图
   H 版本号 4.15.0 / SW 缓存 v41 / 预缓存 38 项（含 js/studio.js）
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

  /* ============ A 数据 ============ */
  const data = await page.evaluate(() => {
    const S = window.FitStudio;
    if (!S) return null;
    const exIds = (typeof EXERCISES !== 'undefined' ? EXERCISES : []).map((e) => e.id);
    const band = S.BAND.map((b) => ({
      id: b.id, diff: b.diff, part: b.part, load: b.load, amp: b.amp, steps: b.steps.length,
      ok: !!(b.name && b.targets && b.rec && b.intro && b.gear && b.breath && b.steps.length >= 3 && b.cues.length >= 2 && b.mistakes.length >= 1 &&
        b.load && b.load.level && b.load.lb && b.load.kg && b.load.note && b.amp && b.amp.deg > 0 && b.amp.from && b.amp.to && b.amp.note)
    }));
    const warm = S.WARM.map((w) => {
      const q = S.warmQueue(w);
      return { id: w.id, equip: w.equip, n: w.items.length, q: q.length, sec: S.warmSec(w), mins: S.warmMins(w), diff: w.items.reduce((a, it) => a + (S.itemInfo(it.ref || it.ex) ? 0 : 1), 0), names: q.map((x) => x.name) };
    });
    const relax = S.RELAX.map((a) => ({
      key: a.key, name: a.name, tone: a.tone, n: a.items.length, mins: S.relaxMins(a),
      ok: a.items.every((it) => it.id && it.name && it.sec >= 20 && it.sub && it.steps.length >= 2 && it.cues.length >= 2 && it.feel && (it.kind === 'stretch' || it.kind === 'massage')),
      badEx: a.items.filter((it) => it.ex && exIds.indexOf(it.ex) < 0).map((it) => it.id)
    }));
    const coaches = S.COACHES.map((c) => ({
      id: c.id, name: c.name, title: c.title, persona: c.persona, tone: c.tone, theme: c.theme, rate: c.rate,
      courses: c.courses.map((co) => {
        const q = S.courseQueue(co.id);
        return { id: co.id, name: co.name, mins: co.mins, n: co.items.length, q: q.length, sec: q.reduce((a, x) => a + x.sec, 0), minSec: Math.min.apply(null, q.map((x) => x.sec)), maxSec: Math.max.apply(null, q.map((x) => x.sec)), namesOk: q.every((x) => x.name && x.sec >= 20) };
      }),
      ok: !!(c.name && c.title && c.tag && c.hello.length > 15 && c.motto && c.intro.length > 20 && c.good && ['warm', 'calm', 'lively'].indexOf(c.persona) > -1)
    }));
    const counts = S.counts();
    return { counts, band, warm, relax, coaches, badPick: S.bandById('nope'), courseById: !!S.courseById('c-lan-neck') };
  });
  check('FitStudio 数据齐全：拉力绳 12 / 专项热身 6 / 拉伸按摩 7 部位 27 项（20 拉伸 + 7 按摩）/ 教练 6 位 18 套课 + 拉伸讲堂 8 讲',
    data && data.counts.band === 12 && data.counts.warm === 6 && data.counts.relaxAreas === 7 && data.counts.relaxItems === 27 &&
      data.counts.stretch === 20 && data.counts.massage === 7 && data.counts.coaches === 6 && data.counts.courses === 18,
    data && data.counts);
  check('拓展拉力绳 12 个按难度由低到高排列：4 入门 → 4 进阶 → 4 高阶，每个都有阻力 lb/kg、幅度角、3 步以上步骤与纠错',
    data && data.band.map((b) => b.diff).join('') === '111122223333' && data.band.every((b) => b.ok) &&
      data.band[0].id === 'band-pull-apart' && data.band[11].id === 'band-push-press',
    data && data.band.map((b) => b.id + ':' + b.diff));
  check('专项热身 6 套：徒手 2 + 拉力绳 2 + 哑铃标准动作校准 1 + 拉伸热身 1，所有引用都能解析出跟练步骤',
    data && data.warm.length === 6 && data.warm.map((w) => w.equip).join(',') === 'none,none,band,band,dumbbell,none' &&
      data.warm.every((w) => w.q === w.n && w.diff === 0 && w.sec >= 150 && w.q >= 7) && /哑铃/.test(data.warm[4].names.join('')),
    data && data.warm.map((w) => [w.id, w.n, w.sec]));
  check('拉伸按摩馆 7 部位：颈 / 胸 / 腰 / 背 / 大臂 / 小臂 / 腿，每项含步骤、提示、感觉与时长，引用的动作库示范存在',
    data && data.relax.map((a) => a.name).join(',') === '颈部,胸,腰,背,大臂,小臂,腿部' &&
      data.relax.every((a) => a.n >= 2 && a.ok && a.badEx.length === 0) && data.relax[6].n === 7 && data.relax[0].n === 2 && data.relax[1].n === 3,
    data && data.relax.map((a) => a.name + ':' + a.n));
  check('6 位 AI 教练（林岚 / 周野 / 苏小满 / 陈屿 / 阿澈 / 沈静），人设 / 开场白齐全，每位 3 套课，队列步骤完整且总时长符合标称分钟',
    data && data.coaches.length === 6 && data.coaches.map((c) => c.name).join(',') === '林岚,周野,苏小满,陈屿,阿澈,沈静' &&
      data.coaches.every((c) => c.ok && c.courses.length === 3 && c.courses.every((co) => co.q === co.n && co.namesOk && Math.abs(co.sec / 60 - co.mins) <= 1.2 && co.minSec >= 20)),
    data && data.coaches.map((c) => c.name + ':' + c.courses.map((co) => co.mins + 'm/' + co.sec + 's').join(' ')));

  /* ============ B 拉力绳训练页：10 基础 + 12 拓展 ============ */
  await page.goto(BASE + '#home', { waitUntil: 'networkidle2' });
  await sleep(500);
  await page.evaluate(() => { const e = document.querySelector('.equip-card[data-equip="band"]'); if (e) e.click(); });
  await sleep(500);
  const bandPage = await page.evaluate(() => ({
    gear: document.querySelectorAll('.gear-card').length,
    sb: document.querySelectorAll('.sb-card').length,
    diffs: Array.from(document.querySelectorAll('.sb-group .sb-diff-head .sb-diff')).map((x) => x.textContent),
    first: (document.querySelector('.sb-card .sbc-name') || {}).textContent || '',
    last: Array.from(document.querySelectorAll('.sb-card .sbc-name')).pop().textContent,
    head: !!document.querySelector('#band-plus')
  }));
  check('拉力绳页：原 10 张基础动作卡不变，新增「拓展拉力绳动作 · 由易到难」12 张卡按 入门 / 进阶 / 高阶 分组',
    bandPage.gear === 10 && bandPage.sb === 12 && bandPage.head && bandPage.diffs.join(',') === '入门,进阶,高阶' && bandPage.first === '弹力带水平拉开' && bandPage.last === '弹力带借力推举',
    bandPage);
  await page.evaluate(() => document.querySelector('.sb-card').click());
  await sleep(450);
  const bandSheet = await page.evaluate(() => {
    const sh = document.querySelector('.sheet');
    return sh ? { title: (sh.querySelector('.st-title') || {}).textContent, h2: (sh.querySelector('.ex-hero h2') || {}).textContent, steps: sh.querySelectorAll('.steps li').length, cues: sh.querySelectorAll('.cues li').length, amp: (sh.querySelector('.sb-amp') || {}).textContent || '', cta: !!sh.querySelector('[data-action="studio-band-start"]') } : null;
  });
  check('点拓展动作卡打开标准动作弹层：标题、步骤、提示、幅度与 3 组跟练按钮齐全',
    bandSheet && /拓展拉力绳动作/.test(bandSheet.title) && bandSheet.h2 === '弹力带水平拉开' && bandSheet.steps >= 3 && bandSheet.cues >= 2 && /90°/.test(bandSheet.amp) && bandSheet.cta, bandSheet);
  await page.evaluate(() => document.querySelector('[data-action="studio-band-start"]').click());
  await sleep(600);
  const bandPlay = await page.evaluate(() => ({ player: !!document.querySelector('#player'), title: (document.querySelector('.pt-title b') || {}).textContent || '', name: (document.querySelector('.player-name') || {}).textContent || '' }));
  check('点「跟练 3 组」进入播放器：标题为动作名，第一步就是「弹力带水平拉开」', bandPlay.player && /弹力带水平拉开/.test(bandPlay.title) && bandPlay.name === '弹力带水平拉开', bandPlay);
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(300);

  /* ============ C 热身页：10 原热身 + 6 专项热身 + 双入口 ============ */
  await page.goto(BASE + '#warm', { waitUntil: 'networkidle2' });
  await sleep(650);
  const warmPage = await page.evaluate(() => ({
    old: document.querySelectorAll('.warm-card').length,
    sw: document.querySelectorAll('.sw-card').length,
    swNames: Array.from(document.querySelectorAll('.sw-card .swc-name')).map((x) => x.textContent),
    entries: Array.from(document.querySelectorAll('.st-entry')).map((x) => x.dataset.view),
    pt: document.querySelectorAll('.pt-entry').length
  }));
  check('热身页：原 10 套热身卡不变，新增 6 套专项热身卡与「教练跟练 / 拉伸按摩馆」两个入口（颈部舒缓入口仍在）',
    warmPage.old === 10 && warmPage.sw === 6 && warmPage.entries.join(',') === 'coach,relax' && warmPage.pt === 1 &&
      warmPage.swNames[0] === '徒手 · 关节全开' && warmPage.swNames.indexOf('拉力绳 · 肩袖预热') > -1 && warmPage.swNames.indexOf('哑铃 · 标准动作校准') > -1,
    warmPage);
  await page.evaluate(() => { const c = Array.from(document.querySelectorAll('.sw-card')).find((x) => /哑铃 · 标准动作校准/.test(x.textContent)); if (c) c.click(); });
  await sleep(450);
  const swSheet = await page.evaluate(() => {
    const sh = document.querySelector('.sheet');
    return sh ? { h2: (sh.querySelector('.sw-sheet-hero b') || {}).textContent, rows: sh.querySelectorAll('.warm-steps li').length, exLinks: sh.querySelectorAll('.warm-steps [data-action="open-ex"]').length, cta: !!sh.querySelector('[data-action="studio-warm-start"]'), text: sh.textContent } : null;
  });
  check('哑铃标准动作校准弹层：7 个动作、每行带标准检查点口令、可点开动态示范、有开始热身按钮',
    swSheet && swSheet.h2 === '哑铃 · 标准动作校准' && swSheet.rows === 7 && swSheet.exLinks === 7 && swSheet.cta && /标准：/.test(swSheet.text), swSheet && { h2: swSheet.h2, rows: swSheet.rows, links: swSheet.exLinks });
  await page.evaluate(() => document.querySelector('[data-action="studio-warm-start"]').click());
  await sleep(600);
  const swPlay = await page.evaluate(() => ({ player: !!document.querySelector('#player'), title: (document.querySelector('.pt-title b') || {}).textContent || '', name: (document.querySelector('.player-name') || {}).textContent || '' }));
  check('开始专项热身 → 播放器标题「专项热身 · 哑铃 · 标准动作校准」，第一步为哑铃高脚杯深蹲', swPlay.player && /专项热身 · 哑铃 · 标准动作校准/.test(swPlay.title) && swPlay.name === '哑铃高脚杯深蹲', swPlay);
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(300);

  /* ============ D 拉伸按摩馆 ============ */
  await page.goto(BASE + '#relax', { waitUntil: 'networkidle2' });
  await sleep(650);
  const relax0 = await page.evaluate(() => ({
    tabs: document.querySelectorAll('.rl-tab').length,
    active: (document.querySelector('.rl-tab.active b') || {}).textContent || '',
    cards: document.querySelectorAll('.rl-card').length,
    kinds: Array.from(document.querySelectorAll('.rl-card .rl-kind')).map((x) => x.textContent),
    hero: (document.querySelector('.rl-hero h2') || {}).textContent || '',
    cta: !!document.querySelector('[data-action="relax-start"]'),
    openable: document.querySelectorAll('.rl-card[data-action="open-relax"]').length,
    deck: document.querySelectorAll('.rl-deck .rl-xcard').length
  }));
  check('拉伸按摩馆默认打开颈部：7 个部位标签、2 张可点击卡（拉伸 + 自我按摩）、20 张拉伸卡片页、hero 与整套跟练按钮齐全',
    relax0.tabs === 7 && relax0.active === '颈部' && relax0.cards === 2 && relax0.kinds.join(',') === '拉伸,自我按摩' && /颈部/.test(relax0.hero) && relax0.cta && relax0.openable === 2 && relax0.deck === 20, relax0);
  await page.evaluate(() => { const t = Array.from(document.querySelectorAll('.rl-tab')).find((x) => x.dataset.val === 'arm-fore'); if (t) t.click(); });
  await sleep(450);
  const relax1 = await page.evaluate(() => ({
    active: (document.querySelector('.rl-tab.active b') || {}).textContent || '',
    cards: document.querySelectorAll('.rl-card').length,
    names: Array.from(document.querySelectorAll('.rl-card .rl-head b')).map((x) => x.textContent),
    hero: (document.querySelector('.rl-hero h2') || {}).textContent || ''
  }));
  check('切到「小臂」：3 张卡（前臂屈肌拉伸 / 前臂伸肌拉伸 / 小臂推按放松），hero 同步',
    relax1.active === '小臂' && relax1.cards === 3 && relax1.names.join('/') === '前臂屈肌拉伸/前臂伸肌拉伸/小臂推按放松' && /小臂/.test(relax1.hero), relax1);
  await page.evaluate(() => document.querySelector('[data-action="relax-start"]').click());
  await sleep(600);
  const relaxPlay = await page.evaluate(() => ({ player: !!document.querySelector('#player'), title: (document.querySelector('.pt-title b') || {}).textContent || '', name: (document.querySelector('.player-name') || {}).textContent || '' }));
  check('整套跟练进入播放器：「拉伸按摩 · 小臂全套」，第一步是前臂屈肌拉伸', relaxPlay.player && /拉伸按摩 · 小臂全套/.test(relaxPlay.title) && relaxPlay.name === '前臂屈肌拉伸', relaxPlay);
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(300);
  await page.goto(BASE + '#home', { waitUntil: 'networkidle2' });
  await sleep(200);
  await page.goto(BASE + '#relax/legs', { waitUntil: 'networkidle2' });
  await sleep(600);
  const relaxD = await page.evaluate(() => ({ active: (document.querySelector('.rl-tab.active b') || {}).textContent || '', cards: document.querySelectorAll('.rl-card').length, names: Array.from(document.querySelectorAll('.rl-card .rl-head b')).map((x) => x.textContent), openable: document.querySelectorAll('.rl-card[data-action="open-relax"]').length }));
  check('深链 #relax/legs：直接打开腿部，7 张可点击卡（大腿前侧 / 大腿后侧 / 小腿靠墙 / 小腿揉捏 + 4 字臀部 / 蝴蝶式内收肌 / 坐姿腿后侧）',
    relaxD.active === '腿部' && relaxD.cards === 7 && relaxD.openable === 7 && relaxD.names.join('/') === '大腿前侧拉伸/大腿后侧拉伸/小腿靠墙拉伸/小腿揉捏放松/仰卧「4 字」臀部拉伸/蝴蝶式内收肌拉伸/坐姿腿后侧拉伸', relaxD);

  /* ============ E 教练跟练 ============ */
  await page.goto(BASE + '#coach', { waitUntil: 'networkidle2' });
  await sleep(650);
  const coach0 = await page.evaluate(() => ({
    cards: document.querySelectorAll('.coach-card').length,
    active: (document.querySelector('.coach-card.active .cc-main b') || {}).textContent || '',
    h2: (document.querySelector('.cs-info h2') || {}).textContent || '',
    courses: document.querySelectorAll('.coach-course').length,
    names: Array.from(document.querySelectorAll('.coach-course .coc-title b')).map((x) => x.textContent),
    hello: (document.querySelector('.cs-hello') || {}).textContent || ''
  }));
  check('教练跟练页：6 张教练卡，默认选中林岚（体态修复），展示 3 套课与开场白',
    coach0.cards === 6 && coach0.active === '林岚' && coach0.h2 === '林岚' && coach0.courses === 3 && coach0.names.join('/') === '肩颈解放/久坐急救/睡前舒缓' && /我是林岚/.test(coach0.hello), coach0);
  await page.evaluate(() => { const c = document.querySelector('.coach-card[data-val="zhou"]'); if (c) c.click(); });
  await sleep(550);
  const coach1 = await page.evaluate(() => ({
    active: (document.querySelector('.coach-card.active .cc-main b') || {}).textContent || '',
    h2: (document.querySelector('.cs-info h2') || {}).textContent || '',
    names: Array.from(document.querySelectorAll('.coach-course .coc-title b')).map((x) => x.textContent),
    hello: (document.querySelector('.cs-hello') || {}).textContent || '',
    voice: (document.querySelector('.cs-tags') || {}).textContent || ''
  }));
  check('切到周野（力量增肌）：课程变为 哑铃标准动作校准 / 哑铃全身力量 / 徒手基础力量，讲解人标为沉稳男声',
    coach1.active === '周野' && coach1.h2 === '周野' && coach1.names.join('/') === '哑铃标准动作校准/哑铃全身力量/徒手基础力量' && /我是周野/.test(coach1.hello) && /沉稳男声/.test(coach1.voice), { h2: coach1.h2, names: coach1.names, voice: coach1.voice });
  await page.evaluate(() => document.querySelector('[data-action="coach-start"]').click());
  await sleep(700);
  const coachPlay = await page.evaluate(() => ({
    player: !!document.querySelector('#player'),
    title: (document.querySelector('.pt-title b') || {}).textContent || '',
    name: (document.querySelector('.player-name') || {}).textContent || '',
    persona: window.FitVoice ? window.FitVoice.persona() : '',
    demo: !!document.querySelector('.player-demo .demo-card')
  }));
  check('点「跟周野练这套」进入播放器：「周野教练 · 哑铃标准动作校准」，语音人设切到 calm，第一步带动态示范',
    coachPlay.player && coachPlay.title === '周野教练 · 哑铃标准动作校准' && coachPlay.name === '哑铃高脚杯深蹲' && coachPlay.persona === 'calm' && coachPlay.demo, coachPlay);
  await page.evaluate(() => document.querySelector('[data-action="player-exit"]').click());
  await sleep(300);
  await page.goto(BASE + '#home', { waitUntil: 'networkidle2' });
  await sleep(200);
  await page.goto(BASE + '#coach/jing', { waitUntil: 'networkidle2' });
  await sleep(600);
  const coachD = await page.evaluate(() => ({ active: (document.querySelector('.coach-card.active .cc-main b') || {}).textContent || '', names: Array.from(document.querySelectorAll('.coach-course .coc-title b')).map((x) => x.textContent), hello: (document.querySelector('.cs-hello') || {}).textContent || '' }));
  check('深链 #coach/jing：直接选中沈静（睡前冥想），课程为 睡前安神拉伸 / 呼吸放松 / 颈部按摩放松',
    coachD.active === '沈静' && coachD.names.join('/') === '睡前安神拉伸/呼吸放松/颈部按摩放松' && /我是沈静/.test(coachD.hello), coachD);

  /* ============ F 持久化 ============ */
  await page.evaluate(() => { location.hash = '#relax/back'; });
  await sleep(500);
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);
  const persisted = await page.evaluate(() => ({ active: (document.querySelector('.rl-tab.active b') || {}).textContent || '', view: location.hash }));
  check('刷新后仍停留在背部拉伸按摩（#relax/back，状态持久化）', persisted.active === '背部' || persisted.active === '背' || /背/.test(persisted.active), persisted);

  /* ============ G 移动端 390 ============ */
  const mp = await browser.newPage();
  await mp.setBypassServiceWorker(true);
  await mp.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const merrs = [];
  mp.on('pageerror', (e) => merrs.push(e.message));
  await mp.goto(BASE + '#coach', { waitUntil: 'networkidle2' });
  await sleep(700);
  const mCoach = await mp.evaluate(() => ({
    sw: document.documentElement.scrollWidth, iw: window.innerWidth,
    cards: document.querySelectorAll('.coach-card').length,
    courses: document.querySelectorAll('.coach-course').length,
    cols: getComputedStyle(document.querySelector('.coach-grid')).gridTemplateColumns.split(' ').length
  }));
  await mp.screenshot({ path: path.join(SHOTS, 'v4120-coach-mobile.png'), fullPage: false });
  check('移动端 390 教练跟练页：不横向溢出、6 张教练卡两列、3 套课单列', mCoach.sw <= mCoach.iw + 1 && mCoach.cards === 6 && mCoach.courses === 3 && mCoach.cols === 2, mCoach);
  await mp.goto(BASE + '#home', { waitUntil: 'networkidle2' });
  await sleep(200);
  await mp.goto(BASE + '#relax', { waitUntil: 'networkidle2' });
  await sleep(700);
  const mRelax = await mp.evaluate(() => {
    const tabs = document.querySelector('.rl-tabs');
    return {
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      tabs: document.querySelectorAll('.rl-tab').length, cards: document.querySelectorAll('.rl-card').length,
      tabScroll: tabs ? tabs.scrollWidth > tabs.clientWidth : false,
      overflowX: tabs ? getComputedStyle(tabs).overflowX : ''
    };
  });
  await mp.screenshot({ path: path.join(SHOTS, 'v4120-relax-mobile.png'), fullPage: false });
  check('移动端 390 拉伸按摩馆：不横向溢出、7 个部位标签可横向滑动、卡片单列', mRelax.sw <= mRelax.iw + 1 && mRelax.tabs === 7 && mRelax.cards >= 2 && mRelax.tabScroll && mRelax.overflowX === 'auto', mRelax);
  await mp.close();

  /* ============ H 版本 ============ */
  const ver = await page.evaluate(async () => {
    const r = await fetch('version.json?t=' + Date.now());
    const meta = await r.json();
    const appSrc = await (await fetch('js/app.js?t=' + Date.now())).text();
    const mm = appSrc.match(/const APP_VERSION = '([^']+)'/);
    return { meta, appVer: mm ? mm[1] : '', hash: location.hash };
  });
  const swSrc = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');
  const assets = (swSrc.match(/ASSETS\s*=\s*\[([\s\S]*?)\]/) || [])[1] || '';
  const rawList = (assets.match(/'\.[^']*'/g) || []).map((x) => x.slice(1, -1));
  const list = rawList.filter((x) => x !== './').map((x) => x.replace(/^\.\//, ''));
  const verOk = ver.meta.version === '4.15.0' && ver.meta.cache === 'fitfree-shell-v42' && /fitfree-shell-v42/.test(swSrc) && /VERSION = '4\.15\.0'/.test(swSrc) && ver.appVer === '4.15.0';
  check('版本号 4.15.0 / SW 缓存 fitfree-shell-v42 / APP_VERSION 同步', verOk, { meta: ver.meta.version, cache: ver.meta.cache, appVer: ver.appVer });
  check('更新说明 4 条：首条介绍动态指导重做（发力点热区），末条注明教练跟练 / 投屏 2.0 与睡前轻健身保持不变',
    Array.isArray(ver.meta.notes) && ver.meta.notes.length === 4 && /更新/.test(ver.meta.notes[0]) && /胶囊/.test(ver.meta.notes[0]) && /教练跟练/.test(ver.meta.notes[3]) && /投屏 2\.0/.test(ver.meta.notes[3]) && /睡前轻健身/.test(ver.meta.notes[3]), ver.meta.notes[0]);
  check('SW 预缓存 38 项（清单 37 个文件 + 根路径，含 js/studio.js），清单文件都存在',
    rawList.length === 38 && list.indexOf('js/studio.js') > -1 && list.every((f) => fs.existsSync(path.join(__dirname, '..', f))), { n: rawList.length, hasStudio: list.indexOf('js/studio.js') > -1 });
  const allErrs = errs.concat(merrs);
  check('全程无 JS 报错', allErrs.length === 0 && data && !data.badPick, allErrs.slice(0, 3));

  await browser.close();
  const passed = results.filter((r) => r.ok).length;
  console.log('\n===== v4.15.0 教练跟练 / 拉伸按摩馆 / 专项热身 / 拓展拉力绳：' + passed + '/' + results.length + ' 通过 =====');
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
