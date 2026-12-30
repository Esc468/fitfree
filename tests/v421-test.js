/* v4.2.1 伴奏试听 + 讲解试听修复 端到端验证：
   A 伴奏试听：我的页音乐卡「试听伴奏」→ 立即出声（FitMusic 开始调度、步骤递增）→ 按钮变「停止试听」；
     试听中换风格立刻换着听；再点停止；8 秒自动停；切走页面即停；试听音量跟随设置
   B 讲解试听：点「试听讲解」按当前讲解人读中文示例句（cancel 后延后一拍再 speak，避免被浏览器吞掉）；
     朗读中按钮变「停止试听」再点即停；读完自动复位；语速 / 讲解人切换后生效
   C 移动端 390：音乐卡试听行不溢出，截图
   运行前提：仓库根目录起静态服务，FIT_BASE 指向 index.html */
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

/* 可控语音合成桩：记录 cancel 与 speak 的时间戳，用来验证「cancel 之后延后一拍再读」 */
function stubTTS() {
  window.__fitForceSystemVoice = true;   /* v4.14：测试走系统语音分支，断言 window.__tts 记录 */
  const log = { spoken: [], cancels: 0, lastCancelAt: 0 };
  window.__tts = log;
  const voices = [
    { name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)', lang: 'zh-CN', localService: false, default: false },
    { name: 'Microsoft Huihui Desktop - Chinese (Simplified)', lang: 'zh-CN', localService: true, default: true },
    { name: 'Microsoft Yunxi - Chinese (Simplified)', lang: 'zh-CN', localService: true, default: false },
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true, default: false }
  ];
  function Utt(text) {
    this.text = String(text); this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
    this.onstart = null; this.onend = null; this.onerror = null;
  }
  const synth = {
    speaking: false, paused: false,
    getVoices() { return voices.slice(); },
    addEventListener() {}, removeEventListener() {},
    speak(u) {
      log.spoken.push({ text: u.text, voice: u.voice ? u.voice.name : '', rate: u.rate, pitch: u.pitch, lang: u.lang, at: performance.now(), gap: log.lastCancelAt ? performance.now() - log.lastCancelAt : -1 });
      synth._cur = u;
      setTimeout(() => { if (synth._cur === u && u.onstart) u.onstart({}); }, 10);
    },
    cancel() { log.cancels++; log.lastCancelAt = performance.now(); synth._cur = null; },
    pause() {}, resume() {}
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); }
  catch (e) { try { window.speechSynthesis = synth; } catch (e2) {} }
  window.SpeechSynthesisUtterance = Utt;
  window.__ttsEnd = function () {
    const u = synth._cur;
    if (!u) return false;
    synth._cur = null;
    if (u.onend) u.onend({});
    return true;
  };
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(stubTTS);
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(400);
  await page.evaluate(() => localStorage.clear());
  await page.goto(ROOT.replace(/#.*$/, '') + '?r=' + Date.now() + '#me', { waitUntil: 'networkidle2' });
  await sleep(800);

  /* ---------- A 伴奏试听 ---------- */
  const init = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const btn = mc && mc.querySelector('[data-action="music-preview"]');
    return { card: !!mc, btn: !!btn, text: btn ? btn.textContent.trim() : '', pressed: btn ? btn.getAttribute('aria-pressed') : '', cls: mc ? mc.classList.contains('previewing') : false };
  });
  check('A 音乐卡新增「试听伴奏」按钮（默认未在试听）', init.card && init.btn && /试听伴奏/.test(init.text) && init.pressed === 'false' && !init.cls, init);

  /* 选「电音」→ 试听 */
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-style"][data-val="electro"]').click(); });
  await sleep(350);
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-preview"]').click(); });
  await sleep(450);
  const p1 = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const btn = mc.querySelector('[data-action="music-preview"]');
    const F = window.FitMusic.state();
    return { on: F.on, style: F.style, steps: F.steps, ctx: F.ctx, cls: mc.classList.contains('previewing'), text: btn.textContent.trim(), pressed: btn.getAttribute('aria-pressed'), tip: (mc.querySelector('.mp-tip') || {}).textContent || '', toast: (document.querySelector('.toast') || {}).textContent || '' };
  });
  await sleep(900);
  const p1b = await page.evaluate(() => window.FitMusic.state());
  check('A 点「试听伴奏」立即出声：引擎按所选风格启动并持续出拍（步骤递增）', p1.on && p1.style === 'electro' && p1.steps >= 1 && p1b.steps > p1.steps && p1.ctx !== 'none', { p1, steps2: p1b.steps });
  check('A 试听中按钮变「停止试听」+ 卡片高亮 + 提示正在播放与 8 秒自动停', /停止试听/.test(p1.text) && p1.pressed === 'true' && p1.cls && /正在播放「电音」/.test(p1.tip) && /8 秒/.test(p1.tip) && /试听伴奏：电音/.test(p1.toast), { text: p1.text, tip: p1.tip, toast: p1.toast });

  /* 试听中换风格 → 立刻换成新风格接着听 */
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-style"][data-val="funk"]').click(); });
  await sleep(550);
  const p2 = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const btn = mc.querySelector('[data-action="music-preview"]');
    const F = window.FitMusic.state();
    return { on: F.on, style: F.style, cls: mc.classList.contains('previewing'), text: btn.textContent.trim(), tip: (mc.querySelector('.mp-tip') || {}).textContent || '', ls: localStorage.getItem('fitfree.v1:musicStyle'), active: (mc.querySelector('[data-action="music-style"].active') || {}).dataset.val };
  });
  check('A 试听中点其它风格：立刻换成新风格接着听（电音 → 放克）', p2.on && p2.style === 'funk' && p2.cls && /停止试听/.test(p2.text) && /正在播放「放克」/.test(p2.tip) && p2.ls === 'funk' && p2.active === 'funk', p2);

  /* 点「停止试听」→ 停 */
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-preview"]').click(); });
  await sleep(450);
  const p3 = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const btn = mc.querySelector('[data-action="music-preview"]');
    const F = window.FitMusic.state();
    return { on: F.on, cls: mc.classList.contains('previewing'), text: btn.textContent.trim(), pressed: btn.getAttribute('aria-pressed'), toast: (document.querySelector('.toast') || {}).textContent || '' };
  });
  check('A 再点「停止试听」：伴奏立即停、按钮复位并提示已停止', !p3.on && !p3.cls && /试听伴奏/.test(p3.text) && p3.pressed === 'false' && /已停止试听/.test(p3.toast), p3);

  /* 音量跟随设置：先调「轻」再试听 */
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-vol"][data-val="0"]').click(); });
  await sleep(300);
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-preview"]').click(); });
  await sleep(400);
  const p4 = await page.evaluate(() => window.FitMusic.state());
  check('A 试听音量跟随音量设置（「轻」= 0.45）', Math.abs(p4.vol - 0.45) < 0.01 && p4.on, p4);
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-vol"][data-val="1"]').click(); });
  await sleep(250);

  /* 离开「我的」页自动停止试听 */
  await page.evaluate(() => { document.querySelector('[data-action="nav"][data-view="motion"]').click(); });
  await sleep(450);
  const p5 = await page.evaluate(() => window.FitMusic.state());
  check('A 试听中切到别页（体感）：伴奏自动停止，不会带进下一页', !p5.on, p5);

  /* 8 秒自动停 */
  await page.evaluate(() => { document.querySelector('[data-action="nav"][data-view="me"]').click(); });
  await sleep(500);
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-preview"]').click(); });
  await sleep(500);
  const p6a = await page.evaluate(() => window.FitMusic.state().on);
  await sleep(8300);
  const p6b = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const btn = mc.querySelector('[data-action="music-preview"]');
    return { state: window.FitMusic.state(), cls: mc.classList.contains('previewing'), text: btn.textContent.trim(), toast: (document.querySelector('.toast') || {}).textContent || '' };
  });
  check('A 试听 8 秒后自动停止并复位', p6a && !p6b.state.on && !p6b.cls && /试听伴奏/.test(p6b.text) && /试听结束/.test(p6b.toast), { p6b });

  /* ---------- B 讲解试听 ---------- */
  const vInit = await page.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    const btn = vc && vc.querySelector('[data-action="voice-test"]');
    return { card: !!vc, btn: !!btn, text: btn ? btn.textContent.trim() : '', pressed: btn ? btn.getAttribute('aria-pressed') : '' };
  });
  check('B 语音卡「试听讲解」按钮就绪', vInit.card && vInit.btn && /试听讲解/.test(vInit.text), vInit);

  await page.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(260);
  const v1 = await page.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    const btn = vc.querySelector('[data-action="voice-test"]');
    const first = window.__tts.spoken[0] || null;
    return { first, btnText: btn.textContent.trim(), cls: btn.className, pressed: btn.getAttribute('aria-pressed'), toast: (document.querySelector('.toast') || {}).textContent || '', cancels: window.__tts.cancels, speaking: window.FitVoice.speaking(), active: window.FitVoice.active() };
  });
  check('B 点「试听讲解」读出中文示例句（普通话 voice、zh-CN、无英文）', v1.first && /你好，我是你的讲解员/.test(v1.first.text) && v1.first.lang === 'zh-CN' && /Chinese/.test(v1.first.voice) && !/[A-Za-z]/.test(v1.first.text) && /正在试听讲解/.test(v1.toast), v1.first);
  check('B 试听中按钮变「停止试听」（可再点停止）+ 正在朗读状态', /停止试听/.test(v1.btnText) && v1.pressed === 'true' && /btn-primary/.test(v1.cls) && v1.speaking && v1.active, { btnText: v1.btnText, speaking: v1.speaking, active: v1.active });
  check('B 打断后先 cancel 再延后一拍 speak（≥50ms），避免浏览器把刚开口的朗读吞掉', v1.cancels >= 1 && v1.first.gap >= 50 && v1.first.gap < 400, { cancels: v1.cancels, gap: Math.round(v1.first.gap) });

  /* 朗读中再点 → 立即停止并复位 */
  await sleep(100);
  await page.evaluate(() => { document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(350);
  const v2 = await page.evaluate(() => {
    const btn = document.querySelector('#view .voice-card [data-action="voice-test"]');
    return { btnText: btn.textContent.trim(), pressed: btn.getAttribute('aria-pressed'), cls: btn.className, speaking: window.FitVoice.speaking(), active: window.FitVoice.active(), cancels: window.__tts.cancels, toast: (document.querySelector('.toast') || {}).textContent || '', spoken: window.__tts.spoken.length };
  });
  await sleep(500);
  const v2b = await page.evaluate(() => window.__tts.spoken.length);
  check('B 朗读中再点一次立即停止：按钮复位「试听讲解」、不再继续往下读', /试听讲解/.test(v2.btnText) && v2.pressed === 'false' && /btn-ghost/.test(v2.cls) && !v2.speaking && !v2.active && /已停止试听/.test(v2.toast) && v2b === v2.spoken, { v2, v2b });

  /* 完整听完一遍：逐句推进直到结束，按钮自动复位 */
  await page.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(200);
  for (let i = 0; i < 14; i++) { await page.evaluate(() => window.__ttsEnd()); await sleep(460); }
  const v3 = await page.evaluate(() => {
    const btn = document.querySelector('#view .voice-card [data-action="voice-test"]');
    return { btnText: btn.textContent.trim(), pressed: btn.getAttribute('aria-pressed'), active: window.FitVoice.active(), spoken: window.__tts.spoken.map((x) => x.text).join('') };
  });
  check('B 读完自动复位：分句朗读完示例句后按钮回到「试听讲解」', /试听讲解/.test(v3.btnText) && v3.pressed === 'false' && !v3.active && v3.spoken.length >= 2 && /发力峰值/.test(v3.spoken), { btnText: v3.btnText, spoken: v3.spoken });

  /* 切「沉稳男声」后试听改用男声普通话 */
  await page.evaluate(() => { document.querySelector('#view .voice-card .persona-card[data-val="calm"]').click(); });
  await sleep(500);
  for (let i = 0; i < 6; i++) { await page.evaluate(() => window.__ttsEnd()); await sleep(420); }
  await page.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(260);
  const v4 = await page.evaluate(() => window.__tts.spoken[0] || null);
  check('B 换「沉稳男声」后试听改用男声音色（Yunxi）', v4 && /Yunxi/.test(v4.voice) && /你好，我是你的讲解员/.test(v4.text), v4);
  await page.evaluate(() => { document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(200);

  /* ---------- C 移动端 390 ---------- */
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(ROOT.replace(/#.*$/, '') + '?r=' + Date.now() + '#me', { waitUntil: 'networkidle2' });
  await sleep(900);
  const m = await page.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    const vc = document.querySelector('#view .voice-card');
    const rects = [mc, vc].filter(Boolean).map((n) => n.getBoundingClientRect());
    const btn = mc.querySelector('[data-action="music-preview"]');
    const br = btn.getBoundingClientRect();
    return { mc: !!mc, right: Math.max.apply(null, rects.map((r) => Math.round(r.right))), btnRight: Math.round(br.right), sw: document.documentElement.scrollWidth, iw: window.innerWidth, h: Math.round(mc.getBoundingClientRect().height) };
  });
  check('C 移动端 390：音乐卡 / 语音卡与试听按钮不溢出', m.mc && m.right <= 391 && m.btnRight <= 391 && m.sw <= m.iw, m);
  await page.evaluate(() => { document.querySelector('#view .music-card').scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await page.evaluate(() => { document.querySelector('#view .music-card [data-action="music-preview"]').click(); });
  await sleep(500);
  await page.screenshot({ path: path.join(SHOTS, 'v421-m-music-preview.png') });
  await page.evaluate(() => { document.querySelector('#view .voice-card').scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, 'v421-m-voice-preview.png') });
  await page.evaluate(() => { const b = document.querySelector('#view .music-card [data-action="music-preview"]'); if (b) b.click(); });

  check('全程无控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 4));
  const pass = results.filter((r) => r.ok).length;
  console.log('===== 合计 ' + pass + '/' + results.length + ' 通过 =====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})().catch((e) => { console.error('FATAL', e); process.exit(2); });
