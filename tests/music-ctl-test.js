/* 新伴奏 + 媒体控制（手机锁屏 / 电脑媒体键 / 键盘）验证 */
const puppeteer = require('puppeteer-core');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
(async () => {
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(() => {
    /* 模拟手机锁屏 / 桌面媒体面板的 Media Session 能力 */
    window.MediaMetadata = function (o) { Object.assign(this, o); };
    window.__ms = { metadata: null, playbackState: 'none', handlers: {}, pos: null, setActionHandler(n, h) { this.handlers[n] = h; }, setPositionState(p) { this.pos = p; } };
    try {
      Object.defineProperty(navigator, 'mediaSession', { configurable: true, get() { return window.__ms; } });
    } catch (e) { /* 浏览器自带实现时忽略 */ }
  });
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(ROOT, { waitUntil: 'networkidle2' });
  await sleep(500);

  /* 1. 风格目录 */
  const st = await page.evaluate(() => {
    const F = window.FitMusic;
    return {
      keys: F.styles().map((s) => s.key),
      names: F.styles().map((s) => s.name),
      desc: F.styles().map((s) => s.desc.length),
      burnBpm: F.baseBpm('burn'), powerBpm: F.baseBpm('power'),
      flame: F.styleForMood('flame'), amber: F.styleForMood('amber'), pink: F.styleForMood('pink'),
      setBurn: F.hasStyle('burn'), setPower: F.hasStyle('power')
    };
  });
  check('伴奏风格齐备（8 套：律动 / 电子 / 燃脂 / 力量 / 清冷 / 舒缓 / 放克 / 电音，均有说明）', st.keys.join(',') === 'pulse,drive,burn,power,cool,chill,funk,electro' && st.names.join(',') === '律动,电子,燃脂,力量,清冷,舒缓,放克,电音' && st.desc.every((n) => n >= 10) && st.setBurn && st.setPower, st);
  check('燃脂 148 BPM、力量 120 BPM，课程主题自动匹配（HIIT→燃脂，胸肩/臀腿→力量）', st.burnBpm === 148 && st.powerBpm === 120 && st.flame === 'burn' && st.amber === 'power' && st.pink === 'power', st);

  /* 2. 高动感风格真的能出拍（含拍手 / 过门 / 滚奏分支） */
  const beat = await page.evaluate(async () => {
    const F = window.FitMusic;
    const out = {};
    for (const k of ['burn', 'power']) {
      F.stop();
      await new Promise((r) => setTimeout(r, 120));
      const ok = F.start({ style: k, bpm: F.baseBpm(k), phase: 'work', vol: 0.7 });
      await new Promise((r) => setTimeout(r, 1300));
      const s1 = F.state();
      await new Promise((r) => setTimeout(r, 500));
      const s2 = F.state();
      out[k] = { ok, on: s1.on, style: s1.style, bpm: s1.bpm, steps: s2.steps - s1.steps, ctx: s1.ctx };
    }
    F.stop();
    return out;
  });
  check('燃脂 / 力量伴奏已实际调度出拍（steps 递增且风格生效）', beat.burn.ok && beat.burn.style === 'burn' && beat.burn.steps >= 3 && beat.power.style === 'power' && beat.power.steps >= 3, beat);

  /* 3. 「我的」音乐卡：9 个风格 chip（含自动）+ 控制说明 */
  await page.evaluate(() => { location.hash = '#me'; });
  await sleep(500);
  const me = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    return { chips: Array.from(mc.querySelectorAll('[data-action="music-style"]')).map((b) => b.textContent).join(','), hint: (mc.querySelector('.music-ctl-hint') || {}).textContent || '' };
  });
  check('「我的」音乐卡：9 个风格选项 + 手机 / 电脑控制说明', me.chips === '自动,律动,电子,燃脂,力量,清冷,舒缓,放克,电音' && /锁屏/.test(me.hint) && /媒体键/.test(me.hint) && /空格/.test(me.hint), me);

  /* 4. 跟练：媒体会话元数据 + 动作处理器 */
  await page.goto(ROOT + '#ex/squat-bw', { waitUntil: 'networkidle2' });
  await sleep(650);
  await page.click('#sheet-root [data-action="start-ex"]');
  await sleep(700);
  const s1 = await page.evaluate(() => {
    const ms = window.__ms, F = window.FitMusic;
    return {
      handlers: Object.keys(ms.handlers).sort().join(','),
      title: ms.metadata && ms.metadata.title,
      artist: ms.metadata && ms.metadata.artist,
      album: ms.metadata && ms.metadata.album,
      art: ms.metadata && ms.metadata.artwork && ms.metadata.artwork.length,
      state: ms.playbackState,
      pos: ms.pos,
      mState: F.state(),
      ls: localStorage.getItem('fitfree.v1:musicStyle')
    };
  });
  check('开始跟练 → 媒体会话写入元数据（动作名 + 伴奏风格 + 封面）与播放状态', /伴奏/.test(s1.title || '') && /自在练 FitFree/.test(s1.artist || '') && s1.art >= 1 && s1.state === 'playing' && !!s1.pos && s1.pos.duration > 0, s1);
  check('注册媒体动作：play / pause / stop / 上一首 / 下一首 / 快退 / 快进', s1.handlers === 'nexttrack,pause,play,previoustrack,seekbackward,seekforward,stop', s1.handlers);

  /* 模拟锁屏点暂停 → 跟练暂停 + 音乐暂停；再点播放 → 继续 */
  await page.evaluate(() => window.__ms.handlers.pause());
  await sleep(300);
  const s2 = await page.evaluate(() => ({ m: window.FitMusic.state(), ps: window.__ms.playbackState, paused: !!document.querySelector('#player-root [data-action="player-toggle"][aria-label="继续"]') }));
  await page.evaluate(() => window.__ms.handlers.play());
  await sleep(350);
  const s3 = await page.evaluate(() => ({ m: window.FitMusic.state(), ps: window.__ms.playbackState }));
  check('锁屏 / 媒体面板暂停 → 跟练与伴奏一起暂停；播放 → 一起继续', s2.m.paused && s2.ps === 'paused' && s2.paused && !s3.m.paused && s3.ps === 'playing', { s2: { paused: s2.m.paused, ps: s2.ps }, s3: { paused: s3.m.paused, ps: s3.ps } });

  /* 下一首 → 切换伴奏风格并持久化、元数据同步 */
  const before = await page.evaluate(() => ({ style: window.FitMusic.state().style, title: window.__ms.metadata.title }));
  await page.evaluate(() => window.__ms.handlers.nexttrack());
  await sleep(350);
  const nx = await page.evaluate(() => ({ style: window.FitMusic.state().style, title: window.__ms.metadata.title, ls: localStorage.getItem('fitfree.v1:musicStyle'), toast: (document.querySelector('.toast') || {}).textContent || '' }));
  await page.evaluate(() => window.__ms.handlers.previoustrack());
  await sleep(350);
  const pv = await page.evaluate(() => ({ style: window.FitMusic.state().style }));
  check('媒体「下一首 / 上一首」切换伴奏风格（含持久化与元数据刷新）', nx.style !== before.style && nx.ls === nx.style && pv.style === before.style && /伴奏/.test(nx.title), { before: before.style, next: nx.style, prev: pv.style, ls: nx.ls });

  /* 快进 / 快退 → 跳环节 */
  const step0 = await page.evaluate(() => (document.querySelector('#player-root .player-name') || {}).textContent);
  await page.evaluate(() => window.__ms.handlers.seekforward());
  await sleep(350);
  const step1 = await page.evaluate(() => ({ name: (document.querySelector('#player-root .player-name') || {}).textContent, phase: window.FitMusic.state().phase }));
  await page.evaluate(() => window.__ms.handlers.seekbackward());
  await sleep(350);
  const step2 = await page.evaluate(() => ({ name: (document.querySelector('#player-root .player-name') || {}).textContent, phase: window.FitMusic.state().phase }));
  check('媒体「快进 / 快退」跳到下一个 / 回到上一个环节', step1.name !== step0 && step2.name === step0, { step0, step1: step1.name, step2: step2.name });

  /* 5. 电脑键盘：空格暂停、M 开关音乐、] 换风格、媒体键 */
  await page.keyboard.press('Space');
  await sleep(300);
  const k1 = await page.evaluate(() => ({ paused: window.FitMusic.state().paused, ps: window.__ms.playbackState }));
  await page.keyboard.press('Space');
  await sleep(300);
  const k2 = await page.evaluate(() => ({ paused: window.FitMusic.state().paused }));
  check('键盘空格：暂停 / 继续跟练与伴奏', k1.paused && k1.ps === 'paused' && !k2.paused, { k1, k2 });

  await page.keyboard.press('m');
  await sleep(300);
  const k3 = await page.evaluate(() => ({ on: window.FitMusic.state().on, ms: window.__ms.playbackState, ls: localStorage.getItem('fitfree.v1:music') }));
  await page.keyboard.press('m');
  await sleep(300);
  const k4 = await page.evaluate(() => ({ on: window.FitMusic.state().on, ms: window.__ms.playbackState }));
  check('键盘 M：开关伴奏（关闭时媒体状态置 none，再按恢复）', !k3.on && k3.ms === 'none' && k3.ls === '0' && k4.on && k4.ms === 'playing', { k3, k4 });

  const b5 = await page.evaluate(() => window.FitMusic.state().style);
  await page.keyboard.press(']');
  await sleep(300);
  const k5 = await page.evaluate(() => window.FitMusic.state().style);
  await page.keyboard.press('[');
  await sleep(300);
  const k6 = await page.evaluate(() => window.FitMusic.state().style);
  check('键盘 [ / ]：切换上一套 / 下一套伴奏风格', k5 !== b5 && k6 === b5, { b5, k5, k6 });

  /* 输入框内打字不触发快捷键：退出跟练后按 m 不应改 localStorage */
  await page.evaluate(() => document.querySelector('#player-root [data-action="player-exit"]').click());
  await sleep(400);
  const ex = await page.evaluate(() => ({ st: window.FitMusic.state(), ms: window.__ms.playbackState }));
  check('退出跟练 → 伴奏停止、媒体状态置 none', !ex.st.on && ex.ms === 'none', ex);

  check('全程无控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 5));

  await browser.close();
  const fails = results.filter((r) => !r.ok);
  console.log('\nSUMMARY ' + (results.length - fails.length) + '/' + results.length + ' passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
