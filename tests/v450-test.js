/* v4.5.0 语音无声修复 + 伴奏/讲解音量开关 + 体感人体化与镜头教练 端到端验证：
   A 语音引擎：原生 TTS 桥（安卓 WebView）、看门狗（引擎吞句不再卡死整段队列）、暂停/继续不调用 synth.pause、音色与音量
   B 音量 UI：我的页语音卡 4 档 + 音乐卡 3 档、播放器顶栏音量浮层（伴奏/讲解两根滑杆，实时生效 + 持久化）
   C 体感：引擎版本 4.2、frameCheck 构图教练（ok/far/close/left/right/none，画幅无关）、页面小窗骨架叠加 + 构图标签 + 样式
   D 移动端 390：无横向溢出、小窗宽度合理
   E 版本号 / SW 缓存名 / 预缓存 27 项（含 js/voice.js / js/office.js）
   运行前提：仓库根目录起静态服务，FIT_BASE 指向 index.html */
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

/* 可调速、带计数的 speechSynthesis 桩：endMs 可调（fast=30 / slow=500 / hang=永不回调） */
function ttsStub(opts) {
  window.__fitForceSystemVoice = true;   /* v4.14：测试走系统语音分支，断言 window.__tts 记录 */
  const o = opts || {};
  window.__tts = { spoken: [], vols: [], cancels: 0, pauseCalls: 0, resumeCalls: 0 };
  function U(text) { this.text = String(text); this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null; }
  window.SpeechSynthesisUtterance = U;
  const list = [{ name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN', localService: true, default: false, voiceURI: 'huihui' }];
  const synth = {
    speaking: false, paused: false, pending: false,
    getVoices() { return list.slice(); },
    cancel() { window.__tts.cancels++; },
    pause() { window.__tts.pauseCalls++; },
    resume() { window.__tts.resumeCalls++; },
    speak(u) {
      window.__tts.spoken.push(u.text);
      window.__tts.vols.push(u.volume);
      if (o.hang) return;                       /* 模拟被内核吞掉：永不回调 */
      setTimeout(() => { try { u.onstart && u.onstart(); } catch (e) {} }, 5);
      setTimeout(() => { try { u.onend && u.onend(); } catch (e) {} }, o.endMs || 30);
    },
    addEventListener() {}
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); }
  catch (e) { window.speechSynthesis = synth; }
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('dialog', (d) => d.accept().catch(() => {}));
  await page.evaluateOnNewDocument(ttsStub, { endMs: 30 });
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(900);

  /* ---------- E 版本 / 缓存 / 预缓存 ---------- */
  const meta = await page.evaluate(async () => {
    const vj = await (await fetch('version.json', { cache: 'no-store' })).json();
    const sw = await (await fetch('sw.js', { cache: 'no-store' })).text();
    const cache = (sw.match(/const CACHE\s*=\s*['"]([^'"]+)['"]/) || [])[1] || '';
    const ver = (sw.match(/const VERSION\s*=\s*['"]([^'"]+)['"]/) || [])[1] || '';
    const arr = (sw.match(/ASSETS\s*=\s*\[([\s\S]*?)\]/) || [])[1] || '';
    const items = (arr.match(/['"][^'"]+['"]/g) || []).map((s) => s.slice(1, -1).replace(/^\.\//, ''));
    return { v: vj.version, cache: cache, swVer: ver, items: items, voice: items.indexOf('js/voice.js'), app: (window.FitApp && window.FitApp.version) || '' };
  });
  check('版本 4.14.0 / SW 缓存名 fitfree-shell-v40', meta.v === '4.14.0' && meta.cache === 'fitfree-shell-v40', { v: meta.v, cache: meta.cache, swVer: meta.swVer });
  check('SW 预缓存 38 项且包含 js/voice.js / js/motion.js', meta.items.length === 38 && meta.voice > -1 && meta.items.indexOf('js/motion.js') > -1, { n: meta.items.length, voice: meta.voice });

  /* ---------- A 语音引擎 API / 音量 / 队列 ---------- */
  const a = await page.evaluate(() => {
    const F = window.FitVoice;
    const st0 = F.state();
    F.setVolume(0.45);
    const v1 = F.volume();
    const saved = JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}');
    F.setVolume(3); const hi = F.volume();
    F.setVolume(-2); const lo = F.volume();
    F.setVolume(1);
    return { st: st0, v1: v1, saved: saved.volume, hi: hi, lo: lo, api: ['setVolume', 'volume', 'native', 'active', 'personaById'].every((k) => typeof F[k] === 'function') };
  });
  check('FitVoice.state() 带 volume / native / stalled，导出音量与原生桥接口', a.st.volume === 1 && a.st.native === false && typeof a.st.stalled === 'number' && a.api === true, a);
  check('讲解音量 setVolume：写入 0.45 并持久化，越界夹到 0～1', a.v1 === 0.45 && a.saved === 0.45 && a.hi === 1 && a.lo === 0, a);

  const b = await page.evaluate(async () => {
    const F = window.FitVoice;
    window.__tts.spoken.length = 0; window.__tts.vols.length = 0;
    F.setVolume(0.6);
    const ok = F.say('深蹲时膝盖对准脚尖。发力时呼气，下放时吸气。');
    await new Promise((r) => setTimeout(r, 1300));
    return { ok: ok, spoken: window.__tts.spoken.slice(), vols: window.__tts.vols.slice(), active: F.active(), stalled: F.state().stalled };
  });
  check('讲解队列正常逐句读完全部短句（不卡死），并带上讲解音量 0.6', b.ok && b.spoken.length >= 2 && b.vols.every((v) => Math.abs(v - 0.6) < 0.001) && b.active === false && b.stalled === 0, b);
  await page.evaluate(() => { window.FitVoice.setVolume(1); });

  /* 看门狗：引擎吞句 → 2.4s 判定卡住并重试一次，队列最终退出 */
  const pW = await browser.newPage();
  await pW.setBypassServiceWorker(true);
  await pW.evaluateOnNewDocument(ttsStub, { hang: true });
  await pW.goto(ROOT, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await pW.evaluate(() => { window.FitVoice.setVolume(1); window.FitVoice.say('看门狗测试句。'); });
  await sleep(2750);
  const w1 = await pW.evaluate(() => ({ stalled: window.FitVoice.state().stalled, spoken: window.__tts.spoken.length }));
  check('看门狗：引擎 2.4s 不回调 → 记 stalled 并重试一次', w1.stalled >= 1 && w1.spoken >= 2, w1);
  await sleep(3000);
  const w2 = await pW.evaluate(() => ({ active: window.FitVoice.active(), stalled: window.FitVoice.state().stalled, spoken: window.__tts.spoken.length }));
  check('看门狗：重试仍失败 → 跳过该句、整段结束（active=false，不永久卡住）', w2.active === false && w2.stalled >= 2 && w2.spoken >= 2, w2);
  await pW.close();

  /* 暂停 / 继续：不调用 speechSynthesis.pause()，从被停的那句重新读起 */
  const pP = await browser.newPage();
  await pP.setBypassServiceWorker(true);
  const errsP = [];
  pP.on('pageerror', (e) => errsP.push('pageerror: ' + e.message));
  await pP.evaluateOnNewDocument(ttsStub, { endMs: 450 });
  await pP.goto(ROOT, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  await pP.evaluate(() => { window.FitVoice.setVolume(1); window.FitVoice.say('第一句。第二句。第三句。'); });
  await sleep(160);
  const q1 = await pP.evaluate(() => { const F = window.FitVoice; const n = window.__tts.spoken.length; const first = window.__tts.spoken[0]; F.pause(); return { n: n, first: first, active: F.active() }; });
  await sleep(220);
  const q2 = await pP.evaluate(() => ({ n: window.__tts.spoken.length, pauseCalls: window.__tts.pauseCalls }));
  await pP.evaluate(() => { window.FitVoice.resume(); });
  await sleep(3000);
  const q3 = await pP.evaluate(() => ({ spoken: window.__tts.spoken.slice(), pauseCalls: window.__tts.pauseCalls, active: window.FitVoice.active() }));
  check('暂停讲解：停掉当前句、期间不再出声，且不调用 speechSynthesis.pause()', q1.n === 1 && q2.n === 1 && q2.pauseCalls === 0 && q1.active === false, { q1, q2 });
  check('继续讲解：从被停的那句重新读起并读完全部三句', q3.spoken.length >= 4 && q3.spoken[1] === q1.first && new Set(q3.spoken).size === 3 && q3.pauseCalls === 0 && q3.active === false, { q3 });
  check('暂停/继续页面 0 异常', errsP.length === 0, errsP.slice(0, 2));
  await pP.close();

  /* 原生 TTS 桥（模拟安卓 APK WebView：没有 speechSynthesis，只有 FitTTS） */
  const pN = await browser.newPage();
  await pN.setBypassServiceWorker(true);
  await pN.evaluateOnNewDocument(() => {
    window.__fitForceSystemVoice = true;   /* v4.14：本页专测原生 TTS 桥，直达系统语音分支 */
    window.__nt = { speaks: [], stops: 0 };
    try { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); } catch (e) {}
    window.FitTTS = {
      ready: function () { return true; },
      speak: function (id, text, rate, pitch, volume) {
        window.__nt.speaks.push({ id: id, text: text, rate: rate, pitch: pitch, volume: volume });
        setTimeout(function () { window.FitTTSNative.ev(id, 'start'); }, 10);
        setTimeout(function () { window.FitTTSNative.ev(id, 'end'); }, 40);
      },
      stop: function () { window.__nt.stops++; }
    };
  });
  await pN.goto(ROOT, { waitUntil: 'domcontentloaded' });
  await sleep(900);
  const n1 = await pN.evaluate(async () => {
    const F = window.FitVoice;
    const st0 = F.state();
    F.setVolume(0.3);
    const ok = F.say('发力时呼气，下放时吸气。');
    await new Promise((r) => setTimeout(r, 500));
    return { st0: st0, ok: ok, speaks: window.__nt.speaks.slice(), stops: window.__nt.stops, active: F.active(), stalled: F.state().stalled };
  });
  check('安卓 WebView（无 speechSynthesis）识别原生 TTS 桥：available / native 为真', n1.st0.native === true && n1.st0.supported === true, n1.st0);
  check('原生桥：讲解逐句走 FitTTS.speak，带上语速/音高/音量 0.3 并正常读到结束', n1.ok && n1.speaks.length >= 1 && n1.speaks.every((s) => Math.abs(s.volume - 0.3) < 0.001 && s.rate > 0.5 && typeof s.text === 'string' && s.text.length > 0) && n1.active === false && n1.stalled === 0, { n: n1.speaks.length, s: n1.speaks.slice(0, 2), active: n1.active });
  await pN.close();

  /* ---------- B 音量 UI：我的页 ---------- */
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="me"]').click());
  await sleep(600);
  const me0 = await page.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    const row = vc ? vc.querySelector('.voice-vol-row') : null;
    const mc = document.querySelector('#view .music-card');
    return {
      row: !!row,
      chips: row ? Array.from(row.querySelectorAll('.chip')).map((c) => c.textContent.trim()) : [],
      acts: row ? Array.from(row.querySelectorAll('.chip')).map((c) => c.getAttribute('data-action') + ':' + c.getAttribute('data-val')) : [],
      now: row ? (row.querySelector('.vol-now') || {}).textContent : '',
      musicChips: mc ? Array.from(mc.querySelectorAll('[data-action="music-vol"]')).map((c) => c.textContent.trim()) : [],
      icon: !!document.querySelector('svg')
    };
  });
  check('我的页语音卡新增「音量」4 档（静音 / 轻 / 中 / 强）并显示百分比', me0.row && me0.chips.join('|') === '静音|轻|中|强' && me0.acts.join('|') === 'voice-vol:0|voice-vol:1|voice-vol:2|voice-vol:3' && me0.now === '100%', me0);
  check('音乐卡仍为 3 档（轻 / 中 / 强）', me0.musicChips.join('|') === '轻|中|强', me0.musicChips);

  await page.evaluate(() => document.querySelector('#view .voice-card [data-action="voice-vol"][data-val="1"]').click());
  await sleep(450);
  const me1 = await page.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return { vol: window.FitVoice.volume(), now: (vc.querySelector('.vol-now') || {}).textContent, act: (vc.querySelector('[data-action="voice-vol"].active') || {}).textContent, ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}').volume };
  });
  check('点「轻」：讲解音量 0.45、显示 45%、档位高亮并持久化', Math.abs(me1.vol - 0.45) < 0.001 && me1.now === '45%' && me1.act === '轻' && Math.abs(me1.ls - 0.45) < 0.001, me1);
  await page.evaluate(() => document.querySelector('#view .music-card [data-action="music-vol"][data-val="0"]').click());
  await sleep(300);
  const me2 = await page.evaluate(() => ({ vol: window.FitMusic.state().vol, pct: localStorage.getItem('fitfree.v1:musicPct'), chip: (document.querySelector('#view .music-card [data-action="music-vol"].active') || {}).textContent }));
  check('点音乐「轻」：伴奏音量 0.45、记录 musicPct=45、档位高亮', Math.abs(me2.vol - 0.45) < 0.01 && me2.pct === '45' && me2.chip === '轻', me2);

  /* ---------- B 播放器音量浮层 ---------- */
  await page.evaluate(() => document.querySelector('[data-action="nav"][data-view="home"]').click());
  await sleep(600);
  await page.evaluate(() => { const c = document.querySelector('#equip-choose .equip-card[data-equip="none"]'); if (c) c.click(); });
  await sleep(550);
  await page.evaluate(() => { const c = document.querySelector('.poster-card'); if (c) c.click(); });
  await sleep(450);
  await page.evaluate(() => { const b = document.querySelector('.sheet-cta [data-action="start-plan"]'); if (b) b.click(); });
  await sleep(600);
  const pl0 = await page.evaluate(() => {
    const btn = document.querySelector('.vol-btn');
    const pan = document.getElementById('pl-vol');
    return { player: !!document.querySelector('#player'), btn: !!btn, hidden: pan ? pan.hasAttribute('hidden') : null, pan: !!pan, inputs: pan ? pan.querySelectorAll('input[type="range"]').length : 0 };
  });
  check('播放器顶栏新增音量按钮，浮层默认收起（含伴奏 / 讲解两根滑杆）', pl0.player && pl0.btn && pl0.pan && pl0.hidden === true && pl0.inputs === 2, pl0);
  await page.click('.vol-btn');
  await sleep(250);
  const pl1 = await page.evaluate(() => {
    const pan = document.getElementById('pl-vol');
    const btn = document.querySelector('.vol-btn');
    const ms = pan.querySelector('input[data-vol="music"]'), vs = pan.querySelector('input[data-vol="voice"]');
    const r = pan.getBoundingClientRect();
    return {
      hidden: pan.hasAttribute('hidden'), on: btn.classList.contains('on'), pressed: btn.getAttribute('aria-pressed'),
      mv: ms.value, vv: vs.value, ml: pan.querySelector('[data-vol-val="music"]').textContent, vl: pan.querySelector('[data-vol-val="voice"]').textContent,
      rect: { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }, iw: window.innerWidth, ih: window.innerHeight
    };
  });
  check('点音量按钮：浮层展开、按钮高亮，滑杆同步当前值（伴奏 45% / 讲解 45%）', pl1.hidden === false && pl1.on && pl1.pressed === 'true' && pl1.mv === '45' && pl1.vv === '45' && pl1.ml === '45%' && pl1.vl === '45%', pl1);
  check('音量浮层在视口内（右对齐顶栏下方、不溢出）', pl1.rect.l >= 0 && pl1.rect.r <= pl1.iw && pl1.rect.t >= 0 && pl1.rect.b <= pl1.ih && pl1.rect.r > pl1.iw - 80, pl1.rect);

  const pl2 = await page.evaluate(() => {
    const pan = document.getElementById('pl-vol');
    const vs = pan.querySelector('input[data-vol="voice"]');
    const ms = pan.querySelector('input[data-vol="music"]');
    vs.value = '70'; vs.dispatchEvent(new Event('input', { bubbles: true }));
    ms.value = '0'; ms.dispatchEvent(new Event('input', { bubbles: true }));
    return {
      vol: window.FitVoice.volume(), vLabel: pan.querySelector('[data-vol-val="voice"]').textContent,
      music: window.FitMusic.state().vol, mLabel: pan.querySelector('[data-vol-val="music"]').textContent,
      lsVoice: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}').volume, lsPct: localStorage.getItem('fitfree.v1:musicPct')
    };
  });
  check('拖动讲解滑杆到 70：讲解音量立即变 0.7 并显示 70%', Math.abs(pl2.vol - 0.7) < 0.001 && pl2.vLabel === '70%' && Math.abs(pl2.lsVoice - 0.7) < 0.001, pl2);
  check('拖动伴奏滑杆到 0：伴奏静音（0）并显示 0%', pl2.music === 0 && pl2.mLabel === '0%' && pl2.lsPct === '0', pl2);
  await page.screenshot({ path: path.join(SHOTS, 'v450-player-vol.png') });
  await page.click('.vol-btn');
  await sleep(200);
  const pl3 = await page.evaluate(() => { const pan = document.getElementById('pl-vol'); const btn = document.querySelector('.vol-btn'); return { hidden: pan.hasAttribute('hidden'), on: btn.classList.contains('on'), pressed: btn.getAttribute('aria-pressed') }; });
  check('再点音量按钮：浮层收起、按钮复位', pl3.hidden === true && pl3.on === false && pl3.pressed === 'false', pl3);
  /* 关掉播放器：把音量恢复默认，避免影响后面 */
  await page.evaluate(() => { const b = document.querySelector('[data-action="player-exit"]'); if (b) b.click(); });
  await sleep(450);
  let still = await page.$('#player');
  if (still) { const b = await page.$('[data-action="player-exit"]'); if (b) { await b.click(); await sleep(350); } }
  still = await page.$('#player');
  if (still) { const c = await page.$('.sheet-cta [data-action="confirm-yes"], [data-action="confirm-ok"], .confirm-ok, .modal-cta [data-action="confirm"]'); if (c) { await c.click(); await sleep(400); } }
  still = await page.$('#player');
  if (still) { await page.keyboard.press('Escape'); await sleep(350); }
  check('结束训练后退出播放器', (await page.$('#player')) === null);
  await page.evaluate(() => { try { localStorage.removeItem('fitfree.v1:musicPct'); localStorage.setItem('fitfree.v1:musicVol', '1'); } catch (e) {} });

  /* ---------- C 体感：引擎 API + 构图教练 ---------- */
  const m0 = await page.evaluate(() => {
    const M = window.FitMotion;
    const pose = M.demoPose('squat', 0);
    const fx = (fn) => pose.map((p) => ({ x: fn.x ? fn.x(p.x) : p.x, y: fn.y ? fn.y(p.y) : p.y, score: p.score, name: p.name }));
    const ok = M.frameCheck(pose, 16 / 9);
    const ok43 = M.frameCheck(pose, 4 / 3);
    const far = M.frameCheck(fx({ y: (y) => 0.56 + (y - 0.5) * 0.38 }), 16 / 9);
    const close = M.frameCheck(fx({ y: (y) => 0.45 + (y - 0.5) * 1.3 }), 16 / 9);
    const left = M.frameCheck(fx({ x: (x) => x - 0.3 }), 16 / 9);
    const right = M.frameCheck(fx({ x: (x) => x + 0.3 }), 16 / 9);
    const none = M.frameCheck([], 16 / 9);
    const tiny = pose.map((p) => ({ x: p.x, y: p.y, score: 0.05 }));
    return {
      ver: M.version, fns: typeof M.frameCheck === 'function' && typeof M.openCameraStream === 'function',
      ok: ok, ok43: ok43, far: far, close: close, left: left, right: right, none: none, zero: M.frameCheck(tiny, 16 / 9),
      rules: Object.keys(M.RULES)
    };
  });
  check('体感引擎版本 4.2，导出 frameCheck / openCameraStream', m0.ver === '4.2' && m0.fns, m0.ver);
  check('构图教练：站中且全身入镜 → ok（16:9 与 4:3 判定一致）', m0.ok.status === 'ok' && m0.ok.ok === true && m0.ok43.status === 'ok' && /全身/.test(m0.ok.text), m0.ok);
  check('构图教练：离太远 → far / 太近 → close / 偏左 → left / 偏右 → right / 无关键点 → none', m0.far.status === 'far' && m0.close.status === 'close' && m0.left.status === 'left' && m0.right.status === 'right' && m0.none.status === 'none' && m0.zero.status === 'none' && m0.far.ok === false, { far: m0.far, close: m0.close, left: m0.left, right: m0.right });
  check('8 条人体化规则齐全（squat/jack/jab/highknee/lateral/chest/sidebend/burpee）', ['squat', 'jack', 'jab', 'highknee', 'lateral', 'chest', 'sidebend', 'burpee'].every((k) => m0.rules.indexOf(k) > -1), m0.rules);

  await page.goto(ROOT.replace(/index\.html.*$/, '') + '?r=' + Date.now() + '#motion', { waitUntil: 'networkidle2' });
  await sleep(800);
  const m1 = await page.evaluate(() => {
    const root = document.querySelector('#motion-root');
    const pip = root ? root.querySelector('.motion-pip') : null;
    const vid = root ? root.querySelector('.motion-video') : null;
    const skel = root ? root.querySelector('#motion-pip.motion-pip-skel') : null;
    const tag = root ? root.querySelector('#mo-frame.motion-frame-tag') : null;
    const st = (el) => el ? getComputedStyle(el) : null;
    const rr = pip ? pip.getBoundingClientRect() : null;
    return {
      root: !!root, pip: !!pip, vid: !!vid, skel: !!skel, tag: !!tag,
      mode: root ? root.getAttribute('data-mode') : '',
      pipPos: st(pip) ? st(pip).position : '', pipOpacity: st(pip) ? st(pip).opacity : '',
      skelPos: st(skel) ? st(skel).position : '', skelPE: st(skel) ? st(skel).pointerEvents : '',
      tagPos: st(tag) ? st(tag).position : '',
      vidPos: st(vid) ? st(vid).position : '', vidInPip: vid && pip ? Math.abs(vid.getBoundingClientRect().width - rr.width) < 2 && Math.abs(vid.getBoundingClientRect().height - rr.height) < 2 : false,
      pipArea: rr ? (rr.width * rr.height) / (window.innerWidth * window.innerHeight) : 0,
      note: (root.querySelector('.motion-note') || {}).textContent || '',
      pipCanvas: !!(pip && pip.querySelector('canvas#motion-pip'))
    };
  });
  check('体感页小窗结构：.motion-pip 包裹 video + 骨架 canvas + 构图标签', m1.root && m1.pip && m1.vid && m1.skel && m1.tag && m1.pipCanvas, { pip: m1.pip, vid: m1.vid, skel: m1.skel, tag: m1.tag });
  check('小窗默认隐藏（仅摄像头模式运行中显示），骨架层绝对铺满小窗且不挡点击，视频填满小窗', m1.pipOpacity === '0' && m1.pipPos === 'absolute' && m1.skelPos === 'absolute' && m1.skelPE === 'none' && m1.vidPos === 'absolute' && m1.vidInPip && m1.tagPos === 'absolute', m1);
  check('体感说明已更新（720P / 肩宽基准 / 构图提示）', /720P|肩宽|构图/.test(m1.note), m1.note.slice(0, 80));
  await page.screenshot({ path: path.join(SHOTS, 'v450-motion.png') });

  /* 收起浮层的样式：构图标签 ok / warn 配色存在 */
  const m2 = await page.evaluate(() => {
    const el = document.getElementById('mo-frame');
    el.className = 'motion-frame-tag ok'; el.style.display = '';
    const cOk = getComputedStyle(el).color;
    el.className = 'motion-frame-tag warn';
    const cWarn = getComputedStyle(el).color;
    el.className = 'motion-frame-tag';
    return { cOk: cOk, cWarn: cWarn };
  });
  check('构图标签 ok / warn 两种配色可区分', m2.cOk !== m2.cWarn && m2.cOk && m2.cWarn, m2);

  /* ---------- D 移动端 390 ---------- */
  const pm = await browser.newPage();
  await pm.setBypassServiceWorker(true);
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await pm.goto(ROOT.replace(/index\.html.*$/, '') + '?r=' + Date.now() + '#motion', { waitUntil: 'networkidle2' });
  await sleep(900);
  const mob = await pm.evaluate(() => {
    const pip = document.querySelector('.motion-pip');
    const stage = document.querySelector('.motion-stage');
    const r = pip ? pip.getBoundingClientRect() : null, s = stage ? stage.getBoundingClientRect() : null;
    return {
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      pipW: r ? Math.round(r.width / s.width * 100) : 0, inStage: r && s ? r.right <= s.right + 1 && r.bottom <= s.bottom + 1 : false
    };
  });
  check('移动端 390：体感页 0 横向溢出，小窗约占舞台宽 24% 且落在舞台内', mob.sw <= mob.iw && mob.pipW >= 20 && mob.pipW <= 28 && mob.inStage, mob);
  await pm.evaluate(() => { window.scrollTo(0, 0); });
  await pm.screenshot({ path: path.join(SHOTS, 'v450-motion-mobile.png') });
  check('移动端 0 控制台错误 / 0 页面异常', errM.length === 0, errM.slice(0, 3));
  await pm.close();

  check('桌面全程 0 控制台错误 / 0 页面异常', errs.length === 0, errs.slice(0, 4));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.5.0 语音修复 + 音量 + 体感人体化：' + pass + ' passed, ' + (results.length - pass) + ' failed =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error(e.stack || e); process.exit(1); });
