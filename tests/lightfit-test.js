/* v4.21.0 睡前轻健身 · 爬楼（体感小游戏）端到端验证：
   A 数据：3 款游戏（睡前臀桥 50 次 / 睡前抬腿 40 次 / 睡前卷腹 40 次），各 5 层爬楼（1F 全程热身 → 2F 悬空脉冲 → 3F 持续泵感 → 4F 高位冲刺 → 5F 顶层精神）
         每层 beat 递减（越爬越快）、full / pulse 交替、cue / banner / note 齐全；拍点覆盖全部次数；连击倍率 ×1→×4；星级 1/2/3 星；评级 S/A/B/C/D
   B 入口：体感页有「轻健身小游戏 · 爬楼」区块，3 张卡（最佳成绩 / 时长 / 5 层），原 8 个体感项目不受影响
   C 开始游戏：点「开始爬楼」全屏游戏打开，初始 1F / 0% / 热身定格 / 5 层爬楼条 / 角色 canvas 有画面
   D 控制：暂停 ↔ 继续、0.8× 慢练、+5 秒 / -5 秒 跳转（完成次数 / 分数 / 楼层跟着重算）、音效开关
   E 跟到 2F：hero 切「悬空脉冲」、大字口令「高位弹顶」、悬空定格、2F 层高亮、横幅含「屁股不落床」
   F 结算：快进到结束 → 结算卡（评级 S、50/50、总分带千分位、新纪录）、最佳成绩落盘、训练档案新增一条、体感页卡片显示最佳
   G 深链 #light/legraise 直接打开抬腿游戏；退出后仍在体感页
   H 移动端 390×844：不横向溢出、开始/暂停/±5 按钮在首屏内、截图
   I 版本号 4.21.0 / SW 缓存名 v36 / 预缓存 39 项（清单 38 个文件 + 根路径，含 js/lightfit.js）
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

  /* ============ A 数据：3 款游戏 × 5 层爬楼 ============ */
  const data = await page.evaluate(() => {
    const L = window.FitLight;
    if (!L) return null;
    const rows = L.GAMES.map((g) => {
      const C = L.chart(g.id);
      return {
        id: g.id, name: g.name, short: g.short, move: g.move, total: g.total,
        nFl: C.floors.length,
        floors: C.floors.map((f) => f.no + ' ' + f.name), modes: C.floors.map((f) => f.mode).join(','),
        beats: C.floors.map((f) => f.beat), cmds: C.floors.map((f) => f.cmd), stages: C.floors.map((f) => f.stage),
        fromToOk: C.floors[0].from === 0 && C.floors[4].to === g.total && C.floors.every((f, i) => f.to > f.from && (i === 0 || f.from === C.floors[i - 1].to)),
        lens: C.floors.reduce((a, f) => a + f.len, 0), nBeats: C.beats.length,
        cueOk: C.floors.every((f) => f.cue && f.cue.length > 8 && f.banner && f.banner.length > 6 && f.note && f.note.length > 6),
        cmdOk: C.floors.every((f) => f.cmd && f.cmd.length >= 4) && C.floors[1].cmd === C.floors[3].cmd && /悬空|高位/.test(C.floors[1].cmd),
        banner2: C.floors[1].banner, banner3: C.floors[2].banner,
        star: [C.starsAt(0), C.starsAt(C.floors[0].to), C.starsAt(C.floors[1].to), C.starsAt(C.floors[2].to), C.starsAt(g.total)].join(''),
        maxScore: C.maxScore, endSec: Math.round(C.endAt / 1000), lead: C.leadMs,
        tips: g.tips.length, desc: g.desc.length, note: g.note,
        beatT: C.beats.map((b) => b.t)
      };
    });
    return {
      n: L.GAMES.length, ids: L.GAMES.map((g) => g.id), rows: rows,
      m50: [1, 9, 10, 24, 25, 39, 40, 50].map((c) => L.multOf(c, 50)).join(''),
      m40: [7, 8, 19, 20, 31, 32].map((c) => L.multOf(c, 40)).join(''),
      tier50: L.multTiers(50), tier40: L.multTiers(40),
      rS: L.rating({ score: 1000, maxScore: 1000 }), rA: L.rating({ score: 850, maxScore: 1000 }),
      rB: L.rating({ score: 600, maxScore: 1000 }), rC: L.rating({ score: 350, maxScore: 1000 }), rD: L.rating({ score: 100, maxScore: 1000 }),
      fallback: L.game('nope').id, sound: L.soundOn()
    };
  });
  check('FitLight 3 款睡前轻健身游戏：睡前臀桥 50 次 / 睡前抬腿 40 次 / 睡前卷腹 40 次',
    data && data.n === 3 && data.ids.join(',') === 'bridge,legraise,crunch' && data.rows.map((r) => r.name).join('/') === '睡前臀桥 50 次/睡前抬腿 40 次/睡前卷腹 40 次' &&
      data.rows.map((r) => r.total).join(',') === '50,40,40' && data.rows.map((r) => r.move).join(',') === 'bridge,legraise,crunch',
    data && data.ids);
  check('每款 5 层爬楼：1F 全程热身 / 2F 悬空脉冲 / 3F 持续泵感 / 4F 高位冲刺 / 5F 顶层精神，楼层区间首尾相接覆盖全部次数、拍点数 = 总次数',
    data && data.rows.every((r) => r.nFl === 5 && r.floors.join('|') === '1F 全程热身|2F 悬空脉冲|3F 持续泵感|4F 高位冲刺|5F 顶层精神' && r.fromToOk && r.lens === r.total && r.nBeats === r.total && r.beatT[0] > r.lead),
    data && data.rows.map((r) => [r.total, r.lens, r.nBeats, r.beatT[0]]));
  check('节奏越爬越快：每层 beat 严格递减，模式按 全幅→悬空脉冲→全幅→悬空脉冲→全幅 交替，脉冲层大字口令为「高位弹顶 / 悬空快抬 / 悬空卷腹」且横幅提示不落床',
    data && data.rows.every((r) => r.modes === 'full,pulse,full,pulse,full' && r.beats.every((b, i) => i === 0 || b < r.beats[i - 1]) && r.cmdOk && r.cueOk &&
      /不落床|不落地|不躺平/.test(r.banner2) && /3 STARS/.test(r.banner3)),
    data && data.rows.map((r) => [r.beats.join('/'), r.cmds.join('/')]));
  check('层名文案：3F = 三星定格、2F/4F = 悬空定格/高位定格、5F = 皇冠定格；每款 3 条要点与说明',
    data && data.rows.every((r) => r.stages.join('/') === '热身定格/悬空定格/三星定格/高位定格/皇冠定格' && r.tips === 3 && r.desc > 30),
    data && data.rows[0].stages);
  check('连击倍率 ×1→×4（50 次：10/25/40 触发；40 次：8/20/32 触发），星级 0→1→2→3 随完成 1F/2F/3F 点亮',
    data && data.m50 === '11223344' && data.m40 === '122334' && JSON.stringify(data.tier50) === JSON.stringify({ x2: 10, x3: 25, x4: 40 }) && JSON.stringify(data.tier40) === JSON.stringify({ x2: 8, x3: 20, x4: 32 }) &&
      data.rows.every((r) => r.star === '01233'),
    data && { m50: data.m50, m40: data.m40, tier50: data.tier50, star: data.rows.map((r) => r.star) });
  check('每局 45–80 秒、满分约 1–2 万分；评级 S/A/B/C/D 分档正常；未知游戏回落到臀桥',
    data && data.rows.every((r) => r.endSec >= 45 && r.endSec <= 80 && r.maxScore >= 10000 && r.maxScore <= 30000) &&
      data.rS === 'S' && data.rA === 'A' && data.rB === 'B' && data.rC === 'C' && data.rD === 'D' && data.fallback === 'bridge',
    data && data.rows.map((r) => [r.endSec, r.maxScore]));

  /* ============ B 入口：体感页 ============ */
  await page.goto(BASE + '#motion', { waitUntil: 'networkidle2' });
  await sleep(800);
  const entry = await page.evaluate(() => {
    const sec = document.querySelector('.lg-sec-head');
    return {
      sec: sec ? sec.querySelector('h2').textContent : '',
      sub: sec ? sec.querySelector('.sec-sub').textContent : '',
      cards: Array.from(document.querySelectorAll('.lg-hcard')).map((c) => ({
        id: c.dataset.light, name: c.querySelector('h3').textContent,
        tag: c.querySelector('.lgh-tag').textContent, best: c.querySelector('.lgh-best').textContent,
        floors: Array.from(c.querySelectorAll('.lgh-ladder span')).map((s) => s.textContent).join(''),
        meta: c.querySelector('.lgh-meta').textContent,
        btn: (c.querySelector('[data-action="light-open"]') || {}).dataset ? c.querySelector('[data-action="light-open"]').dataset.id : ''
      })),
      motionCards: document.querySelectorAll('.motion-card').length,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('体感页有「轻健身小游戏 · 爬楼」区块：3 张卡（标签 / 5 层爬楼条 / 约 1 分钟 / 自动跟练 / 开始爬楼按钮），未爬过显示「还没爬过」',
    /轻健身小游戏 · 爬楼/.test(entry.sec) && /臀桥 \/ 抬腿 \/ 卷腹/.test(entry.sub) && entry.cards.length === 3 &&
      entry.cards.map((c) => c.id).join(',') === 'bridge,legraise,crunch' && entry.cards.every((c) => c.floors === '1F2F3F4F5F' && /自动跟练/.test(c.meta) && /约 \d 分/.test(c.meta) && c.btn === c.id && c.best === '还没爬过') &&
      /睡前轻健身/.test(entry.cards[0].tag) && entry.cards[0].name === '睡前臀桥 50 次',
    entry.cards.map((c) => [c.id, c.floors, c.btn]));
  check('体感项目卡片（原有 10 个 + 4 款轻健身 = 14 张）不受影响、页面不横向溢出', entry.motionCards === 14 && entry.sw <= entry.iw + 1, { n: entry.motionCards, sw: entry.sw });
  await page.evaluate(() => { const s = document.querySelector('.lg-sec-head'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
  await sleep(350);
  await page.screenshot({ path: path.join(SHOTS, 'v4100-motion-entry.png'), fullPage: false });

  /* ============ C 开始游戏 ============ */
  await page.evaluate(() => document.querySelector('.lg-hcard[data-light="bridge"] [data-action="light-open"]').click());
  await sleep(800);
  const g0 = await page.evaluate(() => {
    const root = document.querySelector('#light-game-root');
    if (!root) return null;
    const lg = root.querySelector('.lg');
    const cv = root.querySelector('#lg-canvas');
    let pixels = 0;
    try {
      const ctx = cv.getContext('2d');
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 30) pixels++;
    } catch (e) { pixels = -1; }
    return {
      game: lg.dataset.game, state: lg.dataset.state, floor: lg.dataset.floor, mode: lg.dataset.mode,
      title: root.querySelector('.lg-name b').textContent,
      pct: root.querySelector('#lg-pct').textContent, clock: root.querySelector('#lg-clock').textContent,
      stage: root.querySelector('#lg-stage').textContent, cmd: root.querySelector('#lg-cmd').textContent,
      tip: root.querySelector('#lg-tip').textContent, banner: root.querySelector('#lg-banner').textContent,
      floors: Array.from(root.querySelectorAll('.lg-floor')).map((li) => li.querySelector('.lgf-no').textContent + (li.classList.contains('cur') ? '*' : li.classList.contains('done') ? '✓' : '')),
      ladder: root.querySelector('.lg-ladder-head').textContent,
      ctrl: Array.from(root.querySelectorAll('.lg-ctrl [data-lg]')).map((b) => b.dataset.lg).join(','),
      cvPixels: pixels, cvW: cv.width, cvH: cv.height,
      open: window.FitLightGame.isOpen(), st: window.FitLightGame.state().state, bodyCls: document.body.classList.contains('lg-open')
    };
  });
  check('点「开始爬楼」：全屏游戏打开（#light-game-root），标题「睡前臀桥 50 次」、初始 1F 热身定格 / 全幅口令「顶起 · 落下」/ 0% / 时钟约 01:00、body 加 lg-open 锁滚动',
    g0 && g0.game === 'bridge' && g0.state === 'play' && g0.floor === '0' && g0.mode === 'full' && g0.title === '睡前臀桥 50 次' &&
      g0.stage === '热身定格' && g0.cmd === '顶起 · 落下' && g0.pct === '0%' && /^(00:[4-5]\d|01:0\d)$/.test(g0.clock) && g0.open && g0.st === 'play' && g0.bodyCls,
    g0);
  check('爬楼条 5 层（5F 顶层精神 … 1F 全程热身），当前层 1F 高亮；顶部「电梯爬楼 · 1F」；控制栏含 关闭/后退 5 秒/暂停/前进 5 秒/速度/音效',
    g0 && g0.floors.join(',') === '5F,4F,3F,2F,1F*' && /电梯爬楼 · 1F/.test(g0.ladder) && /超越 0%/.test(g0.ladder) && g0.ctrl === 'close,back,pause,fwd,speed,sound', g0 && { floors: g0.floors, ctrl: g0.ctrl });
  check('角色 canvas 有画面（卡通人物已绘制），横幅提示 1F 热身文案',
    g0 && g0.cvPixels > 150 && g0.cvW > 100 && /1F 全程热身/.test(g0.banner) && /全幅起落/.test(g0.tip), g0 && { px: g0.cvPixels, cv: [g0.cvW, g0.cvH], banner: g0.banner });

  /* ============ D 控制：暂停 / 速度 / ±5 秒 / 音效 ============ */
  await sleep(1200);
  const t1 = await page.evaluate(() => ({ st: window.FitLightGame.state().state, song: window.FitLightGame.state().song }));
  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="pause"]').click());
  await sleep(350);
  const p1 = await page.evaluate(() => {
    const s = window.FitLightGame.state();
    const mask = document.querySelector('#lg-mask');
    return { st: s.state, maskShown: mask && !mask.hidden, dataState: document.querySelector('.lg').dataset.state, s1: s.song };
  });
  await sleep(450);
  const p2 = await page.evaluate(() => ({ song: window.FitLightGame.state().song, st: window.FitLightGame.state().state }));
  check('暂停：状态切 pause、显示「已暂停」遮罩、歌曲时间停住不走', p1.st === 'pause' && p1.maskShown && p1.dataState === 'pause' && Math.abs(p2.song - p1.s1) < 60 && p2.st === 'pause' && t1.st === 'play', { p1, p2 });
  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="resume"]').click());
  await sleep(400);
  const rs = await page.evaluate(() => ({ st: window.FitLightGame.state().state, maskShown: !document.querySelector('#lg-mask').hidden, song: window.FitLightGame.state().song }));
  check('点「继续跟练」：回到 play、遮罩收起、时间继续走', rs.st === 'play' && !rs.maskShown && rs.song > p2.song, rs);

  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="speed"]').click());
  const sp1 = await page.evaluate(() => ({ rate: window.FitLightGame.state().rate, txt: document.querySelector('#light-game-root .lg-speed').textContent, pressed: document.querySelector('#light-game-root .lg-speed').getAttribute('aria-pressed'), on: document.querySelector('#light-game-root .lg-speed').classList.contains('on') }));
  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="speed"]').click());
  const sp2 = await page.evaluate(() => ({ rate: window.FitLightGame.state().rate, txt: document.querySelector('#light-game-root .lg-speed').textContent }));
  check('速度按钮：1× → 0.8× 慢练（按钮显示 0.8× 且高亮）→ 再点回 1×', sp1.rate === 0.8 && sp1.txt === '0.8×' && sp1.pressed === 'true' && sp1.on && sp2.rate === 1 && sp2.txt === '1×', { sp1, sp2 });

  await page.evaluate(() => window.FitLightGame.seek(16000));
  await sleep(200);
  const f0 = await page.evaluate(() => { const s = window.FitLightGame.state(); return { done: s.done, score: s.score, combo: s.combo, floor: s.floorNo, song: s.song, pct: s.pct }; });
  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="fwd"]').click());
  await sleep(200);
  const f1 = await page.evaluate(() => { const s = window.FitLightGame.state(); return { done: s.done, score: s.score, floor: s.floorNo, song: s.song, pct: s.pct }; });
  await page.evaluate(() => document.querySelector('#light-game-root [data-lg="back"]').click());
  await sleep(200);
  const f2 = await page.evaluate(() => { const s = window.FitLightGame.state(); return { done: s.done, score: s.score, floor: s.floorNo, song: s.song }; });
  check('±5 秒跳转：+5 秒后完成次数 / 分数 / 进度跟着前进，-5 秒后回退到之前的时间与次数',
    f0.done >= 8 && f1.song - f0.song >= 4600 && f1.done > f0.done && f1.score > f0.score && f2.song < f1.song - 4300 && f2.done <= f0.done + 1 && f2.score <= f0.score + 200,
    { f0, f1, f2 });

  const sd = await page.evaluate(() => {
    const b = document.querySelector('#light-game-root [data-lg="sound"]');
    const before = window.FitLightGame.state().sound;
    b.click();
    const after = window.FitLightGame.state().sound;
    const ls = localStorage.getItem('fitfree.v1:officeGameSound');
    b.click();
    return { before, after, ls, back: window.FitLightGame.state().sound };
  });
  check('音效开关：点击可关闭并记忆（与牛马一分钟共用音效记忆），再点恢复', sd.before === true && sd.after === false && sd.ls === '0' && sd.back === true, sd);

  /* ============ E 跟到 2F 悬空脉冲（17 秒处落在 2F） ============ */
  await page.evaluate(() => { const C = window.FitLight.chart('bridge'); window.FitLightGame.seek(C.floors[1].t0 + 200); });
  await sleep(220);
  const g2 = await page.evaluate(() => {
    const root = document.querySelector('#light-game-root');
    const s = window.FitLightGame.state();
    return {
      floor: s.floorNo, name: s.floorName, mode: s.mode, cmd: s.cmd, stage: s.stage, done: s.done, stars: s.stars,
      title: root.querySelector('#lg-stage').textContent, cmdTxt: root.querySelector('#lg-cmd').textContent, cmdMode: root.querySelector('#lg-cmd').dataset.mode,
      tag: root.querySelector('#lg-card-tag').textContent, note: root.querySelector('#lg-note').textContent, tip: root.querySelector('#lg-tip').textContent,
      banner: root.querySelector('#lg-btext').textContent, dataMode: root.querySelector('.lg').dataset.mode, dataStars: root.querySelector('.lg').dataset.stars,
      curFloor: (root.querySelector('.lg-floor.cur .lgf-no') || {}).textContent,
      doneFloors: root.querySelectorAll('.lg-floor.done').length, combo: s.combo, mult: s.mult, scoreTxt: root.querySelector('#lg-score').textContent, multTxt: root.querySelector('#lg-mult').textContent
    };
  });
  check('爬到 2F：标题「悬空定格」、大字口令「高位弹顶」（脉冲态）、说明「屁股悬空不落床 · 高位小幅弹顶」、横幅「2F 切换悬空脉冲！屁股不落床…」、2F 高亮 1F 打勾',
    g2.floor === '2F' && g2.mode === 'pulse' && g2.cmd === '高位弹顶' && g2.title === '悬空定格' && g2.cmdTxt === '高位弹顶' && g2.cmdMode === 'pulse' && g2.tag === '悬空定格' &&
      /屁股悬空不落床/.test(g2.note) && /屁股不落床/.test(g2.banner) && /不落床/.test(g2.tip) && g2.curFloor === '2F' && g2.doneFloors === 1 && g2.dataMode === 'pulse' && g2.done >= 8 && g2.done <= 10,
    { g2 });
  check('1 星已点亮（完成 1F）、连击与得分同步显示：COMBO = 已完成次数，1F 全部 ×1 倍率（每下 100 分）',
    g2.stars === 1 && g2.dataStars === '1' && g2.combo === g2.done && g2.done < 10 && g2.mult === 1 && g2.scoreTxt === String(g2.done * 100) && g2.multTxt === '×1',
    { stars: g2.stars, combo: g2.combo, done: g2.done, score: g2.scoreTxt, mult: g2.multTxt });
  await page.screenshot({ path: path.join(SHOTS, 'v4100-light-desktop.png'), fullPage: false });

  /* ============ F 结算 ============ */
  const meta = await page.evaluate(() => {
    const C = window.FitLight.chart('bridge');
    window.FitLightGame.seek(C.endAt - 400);
    return { max: C.maxScore, total: C.total };
  });
  await sleep(1300);
  const fin = await page.evaluate(() => {
    const s = window.FitLightGame.state();
    const r = s.result || {};
    const root = document.querySelector('#light-game-root');
    const card = root.querySelector('.lg-res-card');
    const best = window.FitLight.best('bridge');
    const st = JSON.parse(localStorage.getItem('fitfree.v1') || '{}');
    const recs = (st.records || []).filter((x) => /睡前轻健身/.test(x.name || ''));
    return {
      st: s.state, dataState: root.querySelector('.lg').dataset.state, done: r.done, total: r.total, score: r.score, maxScore: r.maxScore, stars: r.stars, grade: r.grade, maxCombo: r.maxCombo, newBest: r.newBest,
      resShown: !root.querySelector('#lg-res').hidden,
      cardTxt: card ? card.textContent : '', gradeAttr: card ? card.dataset.grade : '',
      scoreTxt: root.querySelector('#lg-score').textContent, pct: root.querySelector('#lg-pct').textContent,
      best: best, recs: recs.map((x) => x.name), recMin: recs.length ? recs[recs.length - 1].minutes : 0
    };
  });
  check('走到结束自动结算：state=result、结算卡显示评级 S / 50/50 次 / 总分带千分位 / 新纪录、底部 100%',
    fin.st === 'result' && fin.dataState === 'result' && fin.resShown && fin.done === meta.total && fin.score === meta.max && fin.grade === 'S' && fin.stars === 3 && fin.newBest === true &&
      fin.gradeAttr === 'S' && /睡前臀桥 50 次 完成/.test(fin.cardTxt) && /新纪录/.test(fin.cardTxt) && /50/.test(fin.cardTxt) && fin.scoreTxt === meta.max.toLocaleString('en-US') && fin.pct === '100%',
    { st: fin.st, done: fin.done, score: fin.score, grade: fin.grade, stars: fin.stars, max: meta.max, scoreTxt: fin.scoreTxt, newBest: fin.newBest, pct: fin.pct, resShown: fin.resShown, card: fin.cardTxt.slice(0, 70) });
  check('最佳成绩写入本机（fitfree.v1:lightGameBest:bridge），训练档案新增「睡前轻健身 · 臀桥 50/50」',
    fin.best && fin.best.score === meta.max && fin.best.grade === 'S' && fin.best.stars === 3 && fin.recs.length === 1 && fin.recs[0] === '睡前轻健身 · 臀桥 50/50' && fin.recMin === 1,
    { best: fin.best, recs: fin.recs, recMin: fin.recMin });

  /* 再爬一遍 → 返回体感页 */
  await page.evaluate(() => document.querySelector('#light-game-root .lg-res [data-lg="retry"]').click());
  await sleep(600);
  const again = await page.evaluate(() => { const s = window.FitLightGame.state(); return { open: s.open, st: s.state, done: s.done, floor: s.floorNo, resHidden: document.querySelector('#lg-res').hidden }; });
  check('结算卡点「再爬一遍」：重新从 1F / 0 次开始，结算卡收起', again.open && again.st === 'play' && again.done === 0 && again.floor === '1F' && again.resHidden, again);
  await page.evaluate(() => document.querySelector('#light-game-root .lg-ctrl [data-lg="close"]').click());
  await sleep(600);
  const closed = await page.evaluate(() => {
    const card = document.querySelector('.lg-hcard[data-light="bridge"]');
    return {
      root: !!document.querySelector('#light-game-root'), open: window.FitLightGame.isOpen(), view: (document.querySelector('.nav-item.active, .tab-item.active') || {}).textContent || '',
      best: card ? card.querySelector('.lgh-best').textContent : '', motion: !!document.querySelector('#motion-root'), bodyCls: document.body.classList.contains('lg-open')
    };
  });
  check('关闭游戏：回到体感页（#motion-root 在位），臀桥卡片显示最佳成绩与 S 级，body 解锁滚动',
    !closed.root && !closed.open && closed.motion && /最佳 \d+ 分 · S 级/.test(closed.best) && !closed.bodyCls, closed);

  /* ============ G 深链 #light/legraise ============ */
  await page.goto(BASE + '#light/legraise', { waitUntil: 'networkidle2' });
  await sleep(900);
  const dl = await page.evaluate(() => {
    const root = document.querySelector('#light-game-root');
    const s = window.FitLightGame.state();
    return root ? { game: root.querySelector('.lg').dataset.game, name: root.querySelector('.lg-name b').textContent, st: s.state, total: s.total, floor: s.floorNo, canvas: !!root.querySelector('#lg-canvas') } : null;
  });
  check('深链 #light/legraise：直接打开「睡前抬腿 40 次」游戏（play 状态、1F、canvas 在位）', dl && dl.game === 'legraise' && dl.name === '睡前抬腿 40 次' && dl.st === 'play' && dl.total === 40 && dl.floor === '1F' && dl.canvas, dl);
  await page.keyboard.press('Escape');
  await sleep(600);
  const dl2 = await page.evaluate(() => ({ open: window.FitLightGame.isOpen(), motion: !!document.querySelector('#motion-root'), hash: location.hash, cards: document.querySelectorAll('.lg-hcard').length }));
  check('Escape 退出游戏：回到体感页、地址栏回到 #motion', !dl2.open && dl2.motion && dl2.hash === '#motion' && dl2.cards === 3, dl2);

  /* ============ H 移动端 390×844 ============ */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await pm.goto(BASE + '#motion', { waitUntil: 'networkidle2' });
  await sleep(800);
  const mEntry = await pm.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('.lg-hcard'));
    return {
      n: cards.length, sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      overflow: cards.filter((c) => c.getBoundingClientRect().right > window.innerWidth + 1).length,
      oneCol: cards.length === 3 && Math.abs(cards[0].getBoundingClientRect().left - cards[1].getBoundingClientRect().left) < 2
    };
  });
  check('移动端 390：入口卡单列 3 张、不横向溢出', mEntry.n === 3 && mEntry.oneCol && mEntry.overflow === 0 && mEntry.sw <= mEntry.iw + 1, mEntry);
  await pm.evaluate(() => document.querySelector('.lg-hcard[data-light="bridge"] [data-action="light-open"]').click());
  await sleep(1300);
  const mg = await pm.evaluate(() => {
    const root = document.querySelector('#light-game-root');
    const lg = root.querySelector('.lg');
    const r = (sel) => { const e = root.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
    const wrap = root.querySelector('.lg-wrap');
    return {
      iw: window.innerWidth, ih: window.innerHeight, sw: lg.scrollWidth, lgW: Math.round(lg.getBoundingClientRect().width),
      ctrl: r('.lg-ctrl'), card: r('.lg-card'), cv: r('#lg-canvas'), ladder: r('.lg-ladder'), panel: r('.lg-panel'), title: r('.lg-title'),
      wrapScroll: wrap.scrollHeight, wrapClient: wrap.clientHeight,
      floors: Array.from(root.querySelectorAll('.lg-floor')).map((li) => Math.round(li.getBoundingClientRect().width)),
      ctrlBtns: Array.from(root.querySelectorAll('.lg-ctrl [data-lg]')).map((b) => Math.round(b.getBoundingClientRect().width))
    };
  });
  check('移动端全景游戏 390×844：不横向溢出、控制栏完整落在首屏内且 6 个按钮都 ≥36px、大卡片与角色画布可见、页面无需滚动',
    mg.sw <= mg.iw + 1 && mg.lgW <= mg.iw + 1 && mg.ctrl.b <= mg.ih + 1 && mg.ctrl.l >= 0 && mg.ctrl.r <= mg.iw + 1 && mg.ctrlBtns.every((w) => w >= 36) &&
      mg.card.w > 150 && mg.cv.h >= 80 && mg.panel.r <= mg.iw + 1 && mg.wrapScroll <= mg.wrapClient + 2,
    { ctrl: mg.ctrl, card: mg.card, cv: mg.cv, wrap: [mg.wrapScroll, mg.wrapClient], btns: mg.ctrlBtns });
  await pm.screenshot({ path: path.join(SHOTS, 'v4100-light-mobile.png'), fullPage: false });
  await pm.evaluate(() => window.FitLightGame.seek(window.FitLight.chart('bridge').leadMs + 1150 * 8 + 800));
  await sleep(500);
  await pm.screenshot({ path: path.join(SHOTS, 'v4100-light-mobile-2f.png'), fullPage: false });
  const m2 = await pm.evaluate(() => ({
    floor: window.FitLightGame.state().floorNo, title: document.querySelector('#lg-stage').textContent,
    sw: document.querySelector('.lg').scrollWidth, iw: window.innerWidth,
    cv: (() => { const c = document.querySelector('#lg-canvas'); const ctx = c.getContext('2d'); const d = ctx.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 24) if (d[i] > 30) n++; return n; })()
  }));
  check('移动端 2F 悬空脉冲：画面不溢出、角色仍在绘制（脉冲动作）', m2.floor === '2F' && m2.title === '悬空定格' && m2.sw <= m2.iw + 1 && m2.cv > 150, m2);
  await pm.close();

  /* ============ I 版本 / 预缓存 ============ */
  const repo = path.resolve(__dirname, '..');
  const meta2 = JSON.parse(fs.readFileSync(path.join(repo, 'version.json'), 'utf8'));
  const swSrc = fs.readFileSync(path.join(repo, 'sw.js'), 'utf8');
  const appSrc = fs.readFileSync(path.join(repo, 'js/app.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(repo, 'index.html'), 'utf8');
  const assets = (swSrc.match(/const ASSETS = \[([\s\S]*?)\];/) || ['', ''])[1].match(/'\.\/[^']+'/g) || [];
  const list = assets.map((x) => x.slice(1, -1).replace(/^\.\//, '')).filter(Boolean);
  const need = ['js/lightfit.js'];
  check('版本 4.21.0 / 缓存 fitfree-shell-v48（app.js / sw.js / version.json 一致）',
    meta2.version === '4.21.0' && meta2.cache === 'fitfree-shell-v48' && /const CACHE = 'fitfree-shell-v48'/.test(swSrc) && /const VERSION = '4\.21\.0'/.test(swSrc) && /const APP_VERSION = '4\.21\.0'/.test(appSrc),
    { v: meta2.version, c: meta2.cache });
  check('更新说明 4 条：首条介绍动态指导重做，次条写自动视角，三条写在线语音 + 逐字字幕，末条注明教练跟练 / 投屏 2.0 与睡前轻健身保持不变',
    Array.isArray(meta2.notes) && meta2.notes.length === 4 && /更新/.test(meta2.notes[0]) && /胶囊/.test(meta2.notes[0]) && /自动轮换/.test(meta2.notes[2]) && /在线/.test(meta2.notes[2]) && /逐字字幕/.test(meta2.notes[2]) && /教练跟练/.test(meta2.notes[3]) && /投屏 2\.0/.test(meta2.notes[3]) && /睡前轻健身/.test(meta2.notes[3]),
    meta2.notes[0]);
  check('SW 预缓存 39 项（清单 38 个文件 + 根路径，含 js/lightfit.js），文件都在仓库里；index.html 引入 js/lightfit.js',
    list.length === 38 && need.every((x) => list.indexOf(x) > -1 && fs.existsSync(path.join(repo, x))) && /<script src="js\/lightfit\.js"><\/script>/.test(htmlSrc),
    { n: list.length + 1, has: list.indexOf('js/lightfit.js') });
  check('源码检查：FitLight / FitLightGame 导出、app.js 接入入口与深链、全局手势可关闭轻健身游戏',
    /window\.FitLight = \{/.test(fs.readFileSync(path.join(repo, 'js/lightfit.js'), 'utf8')) && /window\.FitLightGame = \{/.test(fs.readFileSync(path.join(repo, 'js/lightfit.js'), 'utf8')) &&
      /case 'light-open':/.test(appSrc) && /m\.kind === 'light'/.test(appSrc) && /v === 'light'/.test(appSrc) && /light\.isOpen\(\)\) \{ light\.close\(\)/.test(appSrc) && /FitLightGame\.isOpen\(\)\) window\.FitLightGame\.close\(\)/.test(appSrc),
    'ok');
  check('无页面报错（pageerror / console.error）', errs.length === 0, errs.slice(0, 3));

  console.log('\n===== v4.21.0 睡前轻健身 · 爬楼（体感小游戏）：' + results.filter((r) => r.ok).length + ' passed, ' + (results.length - results.filter((r) => r.ok).length) + ' failed =====');
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
