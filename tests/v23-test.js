/* v2.3.0 新功能端到端验证（v3.0.0 已更新语音断言）：7 视角（正面/仰视/特写/对侧）+ 特写推近跟随 + 语音讲解（stub TTS，讲解人 / 逐句朗读 / 字幕跟读）+ 音乐自选 + 办公室久坐轻练 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const SHOTS = path.join(__dirname, 'shots');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
const OFFICE_IDS = ['seated-toe-raise', 'seated-heel-raise', 'seated-hip-lift', 'seated-leg-raise', 'seated-knee-tuck', 'seated-scap-squeeze', 'chair-squat', 'seated-hamstring-stretch'];

/* 注入到页面：可控的语音合成桩，便于断言朗读内容、语速、音色、闪避与逐段高亮 */
function stubTTS() {
  window.__fitForceSystemVoice = true;   /* v4.14：测试走系统语音分支，断言 window.__tts 记录 */
  const log = { spoken: [], cancels: 0, pauses: 0, resumes: 0 };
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
    speaking: false, paused: false, pending: false, _cur: null,
    getVoices() { return voices.slice(); },
    addEventListener() {}, removeEventListener() {},
    speak(u) {
      log.spoken.push({ text: u.text, voice: u.voice ? u.voice.name : '', rate: u.rate, lang: u.lang });
      synth._cur = u;
      setTimeout(() => { if (synth._cur === u && u.onstart) u.onstart({}); }, 10);
    },
    cancel() { log.cancels++; synth._cur = null; },
    pause() { log.pauses++; },
    resume() { log.resumes++; }
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); }
  catch (e) { try { window.speechSynthesis = synth; } catch (e2) { log.error = String(e2); } }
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
  const browser = await puppeteer.launch({
    executablePath: EDGE, headless: 'new',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
  });

  /* ================= A. 数据 + 首页办公室区块 ================= */
  const ctx = await browser.createBrowserContext();
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.setBypassServiceWorker(true);
  await p.setViewport({ width: 1280, height: 920 });
  await p.evaluateOnNewDocument(stubTTS);
  await p.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(900);

  const data = await p.evaluate((OFFICE_IDS) => {
    const D = window.FIT_DETAIL || {}, A = window.FIT_ANIM || {};
    const exMap = {};
    EXERCISES.forEach((e) => { exMap[e.id] = e; });
    const plan = PLANS.filter((x) => x.id === 'office')[0] || null;
    const bad = [];
    const office = OFFICE_IDS.map((id) => {
      const e = exMap[id], sp = A[id], d = D[id];
      if (!e) { bad.push(id + ':no-ex'); return null; }
      const steps = (sp && sp.frames || []).map((f) => f.step).filter((s) => s != null);
      const stepOk = [0, 1, 2, 3].every((s) => steps.indexOf(s) > -1);
      if (!sp || !stepOk) bad.push(id + ':anim');
      if (!d || !d.views || !d.views.side || !d.views.front || !d.views.iso || !d.views.low || !d.views.mirror) bad.push(id + ':detail');
      const scene = sp && sp.scene ? JSON.stringify(sp.scene) : '';
      if (scene.indexOf('office-chair') < 0) bad.push(id + ':scene');
      return { id, name: e.name, part: e.part, steps: e.steps.length, scene: scene.indexOf('office-chair') > -1, focus: sp && sp.focus };
    });
    const topOk = Object.keys(A).filter((id) => window.FitAnim.allowsTop(window.FitAnim.specs()[id]));
    const topBad = topOk.filter((id) => !(D[id] && D[id].views && D[id].views.top));
    const exMinusAnim = EXERCISES.filter((e) => !A[e.id]).map((e) => e.id);
    const planEx = plan ? plan.items.filter((it) => it.ex).length : 0;
    const planRest = plan ? plan.items.filter((it) => it.rest).length : 0;
    const planSec = plan ? plan.items.reduce((n, it) => n + (it.ex ? (it.sec || 0) : (it.rest || 0)), 0) : 0;
    return {
      ex: EXERCISES.length, plans: PLANS.length, anim: Object.keys(A).length, detail: Object.keys(D).length,
      office, bad, topCount: topOk.length, topBad, exMinusAnim,
      plan: plan && { name: plan.name, items: plan.items.length, planEx, planRest, planSec, level: plan.level },
      viewOrder: window.FitAnim.viewOrder.slice()
    };
  }, OFFICE_IDS);
  check('数据：87 个动作 / 15 套课程 / 90 条示范（含 3 条使用教学）/ 87 条发力详解', data.ex === 87 && data.plans === 15 && data.anim === 90 && data.detail === 87 && data.exMinusAnim.length === 0, { ex: data.ex, plans: data.plans, anim: data.anim, detail: data.detail, missing: data.exMinusAnim });
  check('办公室 8 个动作全部有示范（4 段步骤）+ 办公椅场景 + 详解', data.office.every(Boolean) && data.bad.length === 0, { bad: data.bad, names: data.office.map((o) => o && o.name) });
  check('俯视视角只给贴地动作，且全部有俯视讲解', data.topCount >= 16 && data.topCount < 87 && data.topBad.length === 0, { topCount: data.topCount, topBad: data.topBad });
  check('办公室课程：8 动作 + 7 次休息 / 合计约 6–7 分钟', data.plan && data.plan.planEx === 8 && data.plan.planRest === 7 && data.plan.planSec >= 300 && data.plan.planSec <= 420, data.plan);
  check('视角顺序常量：侧/正/后/斜/仰/斜俯/俯/特写/对侧', data.viewOrder.join() === 'side,front,back,iso,low,high,top,close,mirror', data.viewOrder);

  await p.evaluate(() => { const c = document.querySelector('#equip-choose .equip-card[data-equip="none"]'); if (c) c.click(); });
  await sleep(600);
  const home = await p.evaluate(() => {
    const box = document.querySelector('.home-office');
    const chips = Array.prototype.slice.call(document.querySelectorAll('.home-office .ho-chip'));
    return {
      office: !!box, chips: chips.length, chipIds: chips.map((c) => c.getAttribute('data-id')),
      go: !!document.querySelector('.home-office [data-action="start-plan"][data-id="office"]'),
      parts: document.querySelectorAll('.part-tile').length,
      posters: document.querySelectorAll('.poster-row .poster-card').length,
      hero: !!document.querySelector('.hero'),
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('首页：新增「上班也能练」区块（4 个快捷动作 + 开始轻练），其余板块不变', home.office && home.chips === 4 && home.go && home.parts === 8 && home.posters === 5 && home.hero && home.sw <= home.iw + 1, home);

  /* ================= B. 详情页 7 视角 / 特写跟随 ================= */
  async function openSheet(hash) {
    await p.evaluate((h) => { location.hash = h; }, hash);
    await sleep(900);
  }
  await openSheet('#ex/pushup-standard');
  const panel = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const angles = Array.prototype.slice.call(root.querySelectorAll('.dd-angle'));
    return {
      card: !!root.querySelector('.demo-card[data-demo="pushup-standard"]'),
      views: Array.prototype.slice.call(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view),
      angles: angles.map((b) => b.dataset.view),
      angleTexts: angles.map((b) => b.querySelector('.da-text') ? b.querySelector('.da-text').textContent : b.textContent),
      voiceBtn: !!root.querySelector('.demo-voice'),
      audio: !!root.querySelector('.ds-audio [data-action="speak-detail"]'),
      audioText: (root.querySelector('.ds-audio [data-action="speak-detail"]') || {}).textContent || '',
      vb: (root.querySelector('.demo-svg') || {}).getAttribute ? root.querySelector('.demo-svg').getAttribute('viewBox') : ''
    };
  });
  check('详情页：示范与讲解均为 9 视角（新增后侧/斜俯）', panel.card && panel.views.join() === 'side,front,back,iso,low,high,top,close,mirror' && panel.angles.join() === 'side,front,back,iso,low,high,top,close,mirror', { views: panel.views, angles: panel.angles });
  check('每个视角都有讲解文字，特写按主动肌 + 峰值自动生成', panel.angleTexts.every((t) => t && t.length >= 8) && panel.angleTexts.some((t) => /特写盯住 胸大肌/.test(t)), panel.angleTexts.map((t) => t.slice(0, 16)));
  check('详情页：有语音讲解按钮与示范卡朗读开关', panel.audio && /听语音讲解/.test(panel.audioText) && panel.voiceBtn, { audioText: panel.audioText });

  async function clickAngleOn(view) {
    await p.evaluate((v) => {
      const b = document.querySelector('#sheet-root .dd-angle[data-view="' + v + '"]');
      if (b) b.click();
    }, view);
    await sleep(420);
    return p.evaluate(() => {
      const root = document.querySelector('#sheet-root');
      const svg = root.querySelector('.demo-svg');
      const vb = svg.getAttribute('viewBox').split(' ').map(Number);
      return {
        stage: root.querySelector('.demo-stage').getAttribute('data-view'),
        vb: svg.getAttribute('viewBox'), vw: vb[2], vh: vb[3], zoom: svg.getAttribute('data-zoom') || '',
        world: root.querySelector('g.demo-world').getAttribute('transform') || '',
        viewOn: root.querySelector('.demo-view.on') ? root.querySelector('.demo-view.on').dataset.view : '',
        angleOn: root.querySelector('.dd-angle.on') ? root.querySelector('.dd-angle.on').dataset.view : '',
        tip: (root.querySelector('.demo-viewtip') || {}).textContent || ''
      };
    });
  }
  const vFront = await clickAngleOn('front');
  check('切「正面」：舞台 data-view=front，全舞台 viewBox，按钮与讲解同步高亮', vFront.stage === 'front' && vFront.vb === '0 0 320 220' && vFront.zoom === '' && vFront.viewOn === 'front' && vFront.angleOn === 'front' && vFront.tip.length >= 6, vFront);
  const vLow = await clickAngleOn('low');
  check('切「仰视」：舞台 data-view=low，viewBox 复位，提示讲解同步', vLow.stage === 'low' && vLow.vb === '0 0 320 220' && vLow.angleOn === 'low' && /仰视|下往上/.test(vLow.tip), vLow);
  const vClose = await clickAngleOn('close');
  check('切「特写」：镜头推近约 1.9×（viewBox 宽 168.4 / 高 115.8）并带 data-zoom', vClose.stage === 'close' && Math.abs(vClose.vw - 168.42) < 0.6 && Math.abs(vClose.vh - 115.79) < 0.6 && vClose.zoom === '1' && vClose.angleOn === 'close', vClose);
  const camA = await p.evaluate(() => document.querySelector('#sheet-root .demo-svg').getAttribute('viewBox'));
  await sleep(600);
  const camB = await p.evaluate(() => document.querySelector('#sheet-root .demo-svg').getAttribute('viewBox'));
  const camN = camB.split(' ').map(Number);
  check('特写镜头随发力区平滑移动（viewBox 变化）且始终在画布内', camA !== camB && camN[0] >= -0.5 && camN[1] >= -0.5 && camN[0] + camN[2] <= 320.6 && camN[1] + camN[3] <= 220.6, { camA, camB });
  await p.screenshot({ path: path.join(SHOTS, 'v23-d-close.png') });
  const vMirror = await clickAngleOn('mirror');
  check('切「对侧」：世界组镜像，特写 viewBox 复位', vMirror.stage === 'mirror' && /scale\(-1 1\)/.test(vMirror.world) && vMirror.vb === '0 0 320 220' && vMirror.zoom === '', vMirror);

  /* 示范卡自带按钮切视角 → 讲解列表高亮同步 */
  await p.evaluate(() => { document.querySelector('#sheet-root .demo-view[data-view="front"]').click(); });
  await sleep(350);
  const sync1 = await p.evaluate(() => ({
    stage: document.querySelector('#sheet-root .demo-stage').getAttribute('data-view'),
    angleOn: document.querySelector('#sheet-root .dd-angle.on') ? document.querySelector('#sheet-root .dd-angle.on').dataset.view : ''
  }));
  check('示范卡视角按钮切换 → 讲解列表高亮跟随（正面）', sync1.stage === 'front' && sync1.angleOn === 'front', sync1);

  /* 站姿动作：6 视角（无俯视） */
  await openSheet('#ex/squat-bw');
  const sq = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return {
      id: (root.querySelector('.demo-card') || {}).getAttribute ? root.querySelector('.demo-card').getAttribute('data-demo') : '',
      views: Array.prototype.slice.call(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view).join(','),
      angles: Array.prototype.slice.call(root.querySelectorAll('.dd-angle')).map((b) => b.dataset.view).join(',')
    };
  });
  check('站姿动作（深蹲）：8 视角（无俯视），讲解同步 8 视角', sq.id === 'squat-bw' && sq.views === 'side,front,back,iso,low,high,close,mirror' && sq.angles === 'side,front,back,iso,low,high,close,mirror', sq);

  /* 办公室动作：办公椅场景渲染 */
  await openSheet('#ex/seated-toe-raise');
  const seat = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return {
      id: (root.querySelector('.demo-card') || {}).getAttribute ? root.querySelector('.demo-card').getAttribute('data-demo') : '',
      sceneProps: root.querySelectorAll('.demo-scene .sc-props').length,
      focus: (root.querySelector('.demo-focus-tag') || {}).textContent || '',
      views: Array.prototype.slice.call(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view).join(','),
      angles: Array.prototype.slice.call(root.querySelectorAll('.dd-angle')).map((b) => b.dataset.view).join(','),
      label: (root.querySelector('.demo-text b') || {}).textContent || ''
    };
  });
  check('办公室动作（坐姿抬脚尖）：办公椅场景 + 发力点标签 + 字幕正常', seat.id === 'seated-toe-raise' && seat.sceneProps >= 1 && /发力点 · 胫骨前肌|发力点 · /.test(seat.focus) && seat.label.length >= 2, seat);
  check('坐姿动作：8 视角（无俯视），讲解同步 8 视角', seat.views === 'side,front,back,iso,low,high,close,mirror' && seat.angles === 'side,front,back,iso,low,high,close,mirror', { views: seat.views, angles: seat.angles });

  /* ================= C. 语音讲解（stub TTS）：按讲解稿逐句朗读 + 逐段高亮 ================= */
  await openSheet('#ex/pushup-standard');
  const vst = await p.evaluate(() => ({
    has: !!window.FitVoice, avail: window.FitVoice.available(), names: window.FitVoice.voices().map((v) => v.short + (v.natural ? '*' : '')),
    persona: window.FitVoice.persona(), read: window.FitVoice.read(), rate: window.FitVoice.rate()
  }));
  check('语音模块：可用、只留普通话音色（英语被排除）、默认讲解人温柔女声', vst.has && vst.avail && vst.names.join() === 'Xiaoxiao*,Huihui,Yunxi' && vst.persona === 'warm' && vst.read === false && vst.rate === 1, vst);

  /* 先把视角切到特写，再点「听语音讲解」：按教练版讲解稿一句一句读，逐段高亮，音乐闪避 */
  await clickAngleOn('close');
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#sheet-root [data-action="speak-detail"]').click(); });
  await sleep(240);
  const s0 = await p.evaluate(() => ({
    n: window.__tts.spoken.length, first: window.__tts.spoken[0],
    speaking: window.FitVoice.speaking(), duck: window.FitMusic.state().duck,
    marks: Array.prototype.slice.call(document.querySelectorAll('#sheet-root .lec-script li.speaking')).map((n) => n.getAttribute('data-spk')),
    btn: document.querySelector('#sheet-root [data-action="speak-detail"]').textContent,
    btnOn: document.querySelector('#sheet-root [data-action="speak-detail"]').classList.contains('on')
  }));
  check('点「听语音讲解」：从教练版第 1 段读起（先读「标准俯卧撑。」），「练什么」高亮，按钮变停止', s0.n === 1 && s0.first.text === '标准俯卧撑。' && s0.first.lang === 'zh-CN' && /Xiaoxiao/.test(s0.first.voice) && s0.speaking && s0.marks.join() === 'mus' && /停止讲解/.test(s0.btn) && s0.btnOn, s0);
  check('朗读时自动压低背景音乐（人声闪避 duck=true）', s0.duck === true, { duck: s0.duck });

  /* 一句一句往下读：记录段落高亮切换顺序与全部朗读文本 */
  const seen = [];
  let last = s0;
  for (let i = 0; i < 90; i++) {
    last = await p.evaluate(() => ({
      n: window.__tts.spoken.length, marks: Array.prototype.slice.call(document.querySelectorAll('#sheet-root .lec-script li.speaking')).map((n) => n.getAttribute('data-spk')),
      speaking: window.FitVoice.speaking(), duck: window.FitMusic.state().duck,
      btn: document.querySelector('#sheet-root [data-action="speak-detail"]').textContent
    }));
    if (last.marks.length && seen[seen.length - 1] !== last.marks[0]) seen.push(last.marks[0]);
    if (!last.speaking && !/停止讲解/.test(last.btn)) break;
    await p.evaluate(() => window.__ttsEnd());
    await sleep(420);
  }
  const texts = await p.evaluate(() => window.__tts.spoken.map((x) => x.text));
  const joined = texts.join('');
  check('整段讲解按 练什么 → 发力顺序 → 发力峰值 → 该有的感觉 → 别让这里代偿 → 当前视角 逐段推进', seen.join() === 'mus,order,peak,feel,avoid,angle', seen);
  check('讲解拆成多口短句逐句朗读（每句 ≤20 字、全是中文普通话）', texts.length >= 12 && texts.every((t) => t.length <= 20 && !/[A-Za-z]/.test(t)) && /主要练胸大肌/.test(joined) && /发力顺序/.test(joined) && /上半程/.test(joined), { n: texts.length, head: texts.slice(0, 5) });
  check('最后一段按当前「特写」视角朗读', /现在是特写视角/.test(joined) && /特写/.test(joined) && /胸大肌/.test(joined), joined.slice(-60));
  check('读完自动复位：无高亮、按钮恢复「听语音讲解」、音乐恢复音量（duck=false）', last.marks.length === 0 && last.speaking === false && last.duck === false && /听语音讲解/.test(last.btn), last);

  /* 再点一次开始 → 朗读中再点一次 = 立即停止 */
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#sheet-root [data-action="speak-detail"]').click(); });
  await sleep(240);
  const beforeStop = await p.evaluate(() => ({ n: window.__tts.spoken.length, speaking: window.FitVoice.speaking(), duck: window.FitMusic.state().duck, cancels: window.__tts.cancels }));
  await p.evaluate(() => { document.querySelector('#sheet-root [data-action="speak-detail"]').click(); });
  await sleep(300);
  const afterStop = await p.evaluate(() => ({
    n: window.__tts.spoken.length, speaking: window.FitVoice.speaking(), duck: window.FitMusic.state().duck,
    marks: document.querySelectorAll('#sheet-root .speaking').length, btn: document.querySelector('#sheet-root [data-action="speak-detail"]').textContent
  }));
  check('朗读中再点一次 → 立即停止：不再新增朗读、清高亮、恢复音乐', beforeStop.speaking && beforeStop.n >= 1 && afterStop.n === beforeStop.n && !afterStop.speaking && !afterStop.duck && afterStop.marks === 0 && /听语音讲解/.test(afterStop.btn), { beforeStop, afterStop });

  /* 字幕跟读开关：示范卡上的朗读按钮 */
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#sheet-root .demo-voice').click(); });
  await sleep(280);
  const readOn = await p.evaluate(() => ({
    read: window.FitVoice.read(), ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}'),
    btnOn: document.querySelector('#sheet-root .demo-voice').classList.contains('on'),
    pressed: document.querySelector('#sheet-root .demo-voice').getAttribute('aria-pressed'),
    toast: document.querySelector('#toast') ? document.querySelector('#toast').textContent : '',
    said: window.__tts.spoken.map((x) => x.text).join(''), n: window.__tts.spoken.length
  }));
  check('示范卡语音按钮 → 开启字幕跟读、持久化、按钮点亮并语音提示', readOn.read === true && readOn.ls.read === true && readOn.btnOn && readOn.pressed === 'true' && readOn.n >= 1 && /语音跟读已开启/.test(readOn.toast) && /字幕跟读打开了/.test(readOn.said) && !/[A-Za-z]/.test(readOn.said), readOn);
  for (let i = 0; i < 4; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(420); }

  await p.evaluate(() => { window.__tts.spoken.length = 0; window.FitAnim.seekStep('pushup-standard', 2); });
  /* 短句排队：先读阶段名，读完后隔一小段停顿再读细分讲解——桩需要逐句「读完」才会推进 */
  for (let i = 0; i < 16; i++) {
    await sleep(180);
    if (await p.evaluate(() => window.__tts.spoken.length >= 2)) break;
    await p.evaluate(() => window.__ttsEnd());
  }
  const cap = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const sp = window.__tts.spoken.map((x) => x.text);
    return {
      n: sp.length, said: sp.join(''), first: sp[0] || '',
      label: (root.querySelector('.demo-text b') || {}).textContent || '', sub: (root.querySelector('.demo-text span') || {}).textContent || '',
      labelSay: (window.FitVoice.speakable || window.FitVoice.spoken)((root.querySelector('.demo-text b') || {}).textContent || ''),
      subSay: (window.FitVoice.speakable || window.FitVoice.spoken)((root.querySelector('.demo-text span') || {}).textContent || ''),
      duck: window.FitMusic.state().duck
    };
  });
  check('字幕跟读：示范切到下一步时把「阶段 + 细分讲解」拆成短句读出，并压低音乐', cap.n >= 2 && /^[\u4e00-\u9fa5，。、；：\s0-9\-—°]+$/.test(cap.said) && cap.said.replace(/[，。、；：\s]/g, '').indexOf(cap.labelSay.replace(/[，。、；：\s]/g, '').slice(0, 4)) === 0 && cap.said.replace(/[，。、；：\s]/g, '').indexOf(cap.subSay.replace(/[，。、；：\s]/g, '').slice(0, 6)) > -1 && cap.label.length > 0 && cap.sub.length > 0 && cap.duck === true, cap);

  await p.evaluate(() => { document.querySelector('#sheet-root .demo-voice').click(); });
  await sleep(260);
  for (let i = 0; i < 8; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(380); }
  const nOff = await p.evaluate(() => { window.__tts.spoken.length = 0; return window.FitVoice.read(); });
  await p.evaluate(() => { window.FitAnim.seekStep('pushup-standard', 3); });
  await sleep(300);
  const capOff = await p.evaluate(() => ({ read: window.FitVoice.read(), n: window.__tts.spoken.length, btnOn: document.querySelector('#sheet-root .demo-voice').classList.contains('on'), duck: window.FitMusic.state().duck }));
  check('关闭字幕跟读后：换步不再朗读，按钮与音乐恢复', nOff === false && capOff.read === false && capOff.n === 0 && !capOff.btnOn && capOff.duck === false, capOff);

  /* ================= C2. 「我的」：讲解人 / 语速 / 字幕跟读 + 音乐风格自选 ================= */
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(700);
  const me = await p.evaluate(() => {
    const v = document.querySelector('#view');
    const vc = v.querySelector('.voice-card'), mc = v.querySelector('.music-card');
    return {
      vc: !!vc, mc: !!mc,
      personas: vc ? Array.prototype.slice.call(vc.querySelectorAll('.persona-card')).map((n) => n.querySelector('b').textContent + '/' + n.querySelector('i').textContent) : [],
      activePersona: vc && vc.querySelector('.persona-card.active') ? vc.querySelector('.persona-card.active b').textContent : '',
      rates: vc ? Array.prototype.slice.call(vc.querySelectorAll('[data-action="voice-rate"]')).map((n) => n.textContent) : [],
      rateVals: vc ? Array.prototype.slice.call(vc.querySelectorAll('[data-action="voice-rate"]')).map((n) => n.getAttribute('data-val')) : [],
      activeRate: vc && vc.querySelector('[data-action="voice-rate"].active') ? vc.querySelector('[data-action="voice-rate"].active').textContent : '',
      oldPicks: vc ? vc.querySelectorAll('[data-action="voice-pick"]').length : -1,
      readBtn: vc ? vc.querySelector('[data-action="voice-read"]').textContent : '',
      testBtn: !!(vc && vc.querySelector('[data-action="voice-test"]')),
      styles: mc ? Array.prototype.slice.call(mc.querySelectorAll('[data-action="music-style"]')).map((n) => n.textContent + (n.classList.contains('active') ? '*' : '')) : [],
      musicText: mc ? mc.querySelector('.ic-main p').textContent : ''
    };
  });
  check('「我的」：语音卡改为三张中文讲解人卡 + 语速 / 字幕跟读 / 试听（旧音色列表已移除）', me.vc && me.personas.join() === '温柔女声/正在用,沉稳男声/切换,元气助教/切换' && me.activePersona === '温柔女声' && me.rates.join() === '慢,适中,快' && me.rateVals.join() === '0.92,1,1.12' && me.activeRate === '适中' && me.oldPicks === 0 && me.testBtn && /已关闭/.test(me.readBtn), me);
  check('「我的」：音乐卡新增风格自选（自动/律动/电子/燃脂/力量/清冷/舒缓/放克/电音）', me.mc && me.styles.join() === '自动*,律动,电子,燃脂,力量,清冷,舒缓,放克,电音' && /当前：自动（随课程主题）/.test(me.musicText), { styles: me.styles });

  /* 换讲解人 → 沉稳男声（偏好 Yunxi），播报切换提示 */
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card .persona-card[data-val="calm"]').click(); });
  await sleep(320);
  const pick = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}'), who: window.FitVoice.persona(),
      active: vc.querySelector('.persona-card.active b').textContent, pick: window.FitVoice.voiceName(),
      last: window.__tts.spoken[window.__tts.spoken.length - 1],
      toast: document.querySelector('#toast') ? document.querySelector('#toast').textContent : ''
    };
  });
  check('选「沉稳男声」→ 持久化 + 高亮切换 + 换用偏好音色 Yunxi 播报（只讲中文，不念英文名）', pick.ls.persona === 'calm' && pick.who === 'calm' && pick.active === '沉稳男声' && /Yunxi/.test(pick.pick) && pick.last && /Yunxi/.test(pick.last.voice) && /沉稳男声/.test(pick.last.text) && /讲解人：沉稳男声/.test(pick.toast) && !/[A-Za-z]/.test(pick.last.text), pick);
  for (let i = 0; i < 5; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(420); }

  /* 选语速 → 快 1.12 */
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card [data-action="voice-rate"][data-val="1.12"]').click(); });
  await sleep(320);
  const rate = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}'), r: window.FitVoice.rate(), label: window.FitVoice.rateLabel(),
      active: vc.querySelector('[data-action="voice-rate"].active') ? vc.querySelector('[data-action="voice-rate"].active').textContent : '',
      last: window.__tts.spoken[window.__tts.spoken.length - 1],
      toast: document.querySelector('#toast') ? document.querySelector('#toast').textContent : ''
    };
  });
  check('选语速「快」→ 持久化 + 高亮 + 朗读语速按 1.12 × 讲解人基准（沉稳 0.95）放大', rate.ls.rate === 1.12 && rate.r === 1.12 && rate.label === '快' && rate.active === '快' && rate.last && rate.last.rate > 1.0 && rate.last.rate < 1.09 && /语速调快了/.test(rate.last.text) && /语速：快/.test(rate.toast), rate);
  for (let i = 0; i < 5; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(420); }

  /* 试听 */
  await p.evaluate(() => { window.__tts.spoken.length = 0; document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(220);
  const testSay = await p.evaluate(() => window.__tts.spoken[0]);
  check('点「试听」用所选讲解人 + 语速朗读纯中文示例句', testSay && /Yunxi/.test(testSay.voice) && testSay.rate > 1.0 && testSay.rate < 1.09 && /你好，我是你的讲解员/.test(testSay.text) && !/[A-Za-z]/.test(testSay.text), testSay);
  for (let i = 0; i < 6; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(420); }

  /* 语音卡开启字幕跟读 + 刷新后保持 */
  await p.evaluate(() => { document.querySelector('#view .voice-card [data-action="voice-read"]').click(); });
  await sleep(300);
  const readCard = await p.evaluate(() => ({
    read: window.FitVoice.read(), btn: document.querySelector('#view .voice-card [data-action="voice-read"]').textContent,
    ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}')
  }));
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(800);
  const persist = await p.evaluate(() => ({
    read: window.FitVoice.read(), rate: window.FitVoice.rate(), who: window.FitVoice.persona(), hash: location.hash,
    cardRead: document.querySelector('#view .voice-card [data-action="voice-read"]') ? document.querySelector('#view .voice-card [data-action="voice-read"]').textContent : '',
    activePersona: document.querySelector('#view .voice-card .persona-card.active b') ? document.querySelector('#view .voice-card .persona-card.active b').textContent : '',
    activeRate: document.querySelector('#view .voice-card [data-action="voice-rate"].active') ? document.querySelector('#view .voice-card [data-action="voice-rate"].active').textContent : ''
  }));
  check('语音设置持久化：刷新后仍为 沉稳男声 / 快语速 / 开跟读', readCard.read === true && /已开启/.test(readCard.btn) && readCard.ls.read === true && persist.read === true && persist.rate === 1.12 && persist.who === 'calm' && /已开启/.test(persist.cardRead) && persist.activePersona === '沉稳男声' && persist.activeRate === '快', { readCard, persist });

  /* 音乐风格切换 */
  await p.evaluate(() => { document.querySelector('#view .music-card [data-action="music-style"][data-val="chill"]').click(); });
  await sleep(250);
  const ms1 = await p.evaluate(() => {
    const mc = document.querySelector('#view .music-card');
    return {
      ls: localStorage.getItem('fitfree.v1:musicStyle'), active: mc.querySelector('[data-action="music-style"].active') ? mc.querySelector('[data-action="music-style"].active').textContent : '',
      text: mc.querySelector('.ic-main p').textContent, has: window.FitMusic.hasStyle('chill'), name: window.FitMusic.styleName('chill'),
      styles: window.FitMusic.styles().map((s) => s.key).join(',')
    };
  });
  check('音乐风格选「舒缓」→ 持久化 + 当前风格显示 + 引擎支持 8 种风格', ms1.ls === 'chill' && ms1.active === '舒缓' && /当前：舒缓/.test(ms1.text) && ms1.has && ms1.name === '舒缓' && ms1.styles === 'pulse,drive,burn,power,cool,chill,funk,electro', ms1);
  await p.screenshot({ path: path.join(SHOTS, 'v23-me-voice-music.png') });

  /* ================= D. 办公室课程跟练 + 音乐风格生效 + 休息语音 ================= */
  await p.evaluate(() => { location.hash = '#home'; });
  await sleep(500);
  await p.evaluate(() => { const c = document.querySelector('#equip-choose .equip-card[data-equip="none"]'); if (c) c.click(); });
  await sleep(700);
  await p.click('.home-office [data-action="start-plan"][data-id="office"]');
  await sleep(900);
  const pl1 = await p.evaluate(() => {
    const pr = document.querySelector('#player-root');
    const st = window.FitMusic.state();
    return {
      player: !!pr.querySelector('.player'), title: (pr.querySelector('.pt-title b') || {}).textContent || '',
      demo: (pr.querySelector('.demo-card') || {}).getAttribute ? pr.querySelector('.demo-card').getAttribute('data-demo') : '',
      style: st.style, on: st.on, phase: st.phase, ctx: st.ctx, bpm: st.bpm,
      voiceBtn: !!pr.querySelector('.voice-btn'), voiceOn: pr.querySelector('.voice-btn').classList.contains('on'),
      musicBtn: !!pr.querySelector('.music-btn'), block: (pr.querySelector('#pl-block') || {}).textContent || ''
    };
  });
  check('首页「开始轻练」→ 进入办公室课程播放器，首个动作坐姿抬脚尖', pl1.player && /办公室久坐轻练/.test(pl1.title) && pl1.demo === 'seated-toe-raise' && pl1.voiceBtn && pl1.musicBtn, pl1);
  check('跟练音乐按自选风格「舒缓」(chill) 播放，语音跟读按钮点亮', pl1.on && pl1.style === 'chill' && pl1.phase === 'work' && pl1.voiceOn === true, { on: pl1.on, style: pl1.style, phase: pl1.phase, voiceOn: pl1.voiceOn, ctx: pl1.ctx, bpm: pl1.bpm });

  /* 跳到休息：播报休息秒数 + 音乐切休息层 + 暂停语音时闪避 */
  await p.evaluate(() => { document.querySelector('#player-root [data-action="player-skip"]').click(); });
  await sleep(420);
  const rest = await p.evaluate(() => {
    const st = window.FitMusic.state();
    const last = window.__tts.spoken[window.__tts.spoken.length - 1];
    return {
      phase: st.phase, bpm: st.bpm, duck: st.duck, speaking: window.FitVoice.speaking(),
      last: last && last.text, n: window.__tts.spoken.length,
      block: (document.querySelector('#player-root #pl-block') || {}).textContent || ''
    };
  });
  check('跳过到组间休息：音乐切休息层（更慢），朗读「休息 N 秒」', rest.phase === 'rest' && rest.bpm < pl1.bpm && /^休息 8 秒，调整呼吸/.test(rest.last || ''), { phase: rest.phase, bpm: rest.bpm, last: rest.last });
  check('休息播报期间音乐被压低（duck=true，正在朗读）', rest.speaking === true && rest.duck === true, { speaking: rest.speaking, duck: rest.duck });
  for (let i = 0; i < 8; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(260); if (!(await p.evaluate(() => window.FitVoice.speaking()))) break; }
  await sleep(120);
  const rest2 = await p.evaluate(() => ({ duck: window.FitMusic.state().duck, speaking: window.FitVoice.speaking() }));
  check('播报结束 → 音乐恢复原音量（duck=false）', rest2.duck === false && rest2.speaking === false, rest2);

  /* 暂停训练 → 朗读暂停；继续 → 恢复 */
  await p.evaluate(() => { document.querySelector('#player-root [data-action="player-toggle"]').click(); });
  await sleep(250);
  const pauseSt = await p.evaluate(() => ({ playing: window.FitMusic.state().paused, pauses: window.__tts.pauses }));
  await p.evaluate(() => { document.querySelector('#player-root [data-action="player-toggle"]').click(); });
  await sleep(250);

  /* 播放器顶栏语音按钮可开关跟读 */
  await p.evaluate(() => { document.querySelector('#player-root .voice-btn').click(); });
  await sleep(200);
  const topOff = await p.evaluate(() => ({ read: window.FitVoice.read(), on: document.querySelector('#player-root .voice-btn').classList.contains('on') }));
  await p.evaluate(() => { document.querySelector('#player-root .voice-btn').click(); });
  await sleep(200);
  const topOn = await p.evaluate(() => ({ read: window.FitVoice.read(), on: document.querySelector('#player-root .voice-btn').classList.contains('on'), pressed: document.querySelector('#player-root .voice-btn').getAttribute('aria-pressed') }));
  check('播放器顶栏语音按钮：一键关闭 / 重新开启字幕跟读，图标状态同步', topOff.read === false && !topOff.on && topOn.read === true && topOn.on && topOn.pressed === 'true', { topOff, topOn, pausedMusic: pauseSt });

  /* 退出训练 → 音乐停止、语音停止 */
  await p.evaluate(() => { document.querySelector('#player-root [data-action="player-exit"]').click(); });
  await sleep(600);
  const exited = await p.evaluate(() => ({
    player: !!document.querySelector('#player-root .player'), on: window.FitMusic.state().on, speaking: window.FitVoice.speaking()
  }));
  if (exited.player) { /* 可能弹出确认框 */
    await p.evaluate(() => {
      const c = document.querySelector('.modal-actions [data-action="modal-confirm"], .modal-actions [data-action="confirm"], .modal-actions .btn-primary');
      if (c) c.click();
    });
    await sleep(500);
  }
  const exited2 = await p.evaluate(() => ({ player: !!document.querySelector('#player-root .player'), on: window.FitMusic.state().on, speaking: window.FitVoice.speaking() }));
  check('退出训练 → 播放器关闭，音乐与语音停止', !exited2.player && !exited2.on && !exited2.speaking, exited2);

  check('桌面端主流程 0 控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 5));
  await ctx.close();

  /* ================= E. 移动端 390（真实系统语音，不注入桩） ================= */
  const ctxM = await browser.createBrowserContext();
  const pm = await ctxM.newPage();
  const errM = [];
  pm.on('pageerror', (e) => errM.push('pageerror: ' + e.message));
  pm.on('console', (m) => { if (m.type() === 'error') errM.push('console: ' + m.text()); });
  await pm.setBypassServiceWorker(true);
  await pm.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await pm.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(900);
  await pm.evaluate(() => { const c = document.querySelector('#equip-choose .equip-card[data-equip="none"]'); if (c) c.click(); });
  await sleep(800);
  const mHome = await pm.evaluate(() => {
    const box = document.querySelector('.home-office');
    const r = box.getBoundingClientRect();
    const chips = Array.prototype.slice.call(box.querySelectorAll('.ho-chip')).map((n) => n.getBoundingClientRect().right);
    return {
      office: !!box, w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), chips: chips.length, maxChip: Math.max.apply(null, chips.concat([0])),
      sw: document.documentElement.scrollWidth, iw: window.innerWidth,
      overflowEls: Array.prototype.slice.call(document.querySelectorAll('#view *')).filter((n) => !n.closest('.poster-row') && n.getBoundingClientRect().right > window.innerWidth + 1).length
    };
  });
  check('移动端 390：首页办公室区块不溢出，4 个快捷动作换行排列', mHome.office && mHome.chips === 4 && mHome.right <= 391 && mHome.maxChip <= 391 && mHome.sw <= mHome.iw && mHome.overflowEls === 0, mHome);
  await pm.evaluate(() => { document.querySelector('.home-office').scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await pm.screenshot({ path: path.join(SHOTS, 'v23-m-home-office.png') });

  await pm.evaluate(() => { location.hash = '#ex/seated-toe-raise'; });
  await sleep(900);
  const mEx = await pm.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return {
      card: !!root.querySelector('.demo-card[data-demo="seated-toe-raise"]'),
      views: Array.prototype.slice.call(root.querySelectorAll('.demo-view')).map((b) => b.dataset.view).join(','),
      angles: root.querySelectorAll('.dd-angle').length,
      audio: !!root.querySelector('[data-action="speak-detail"]'),
      doc: document.documentElement.scrollWidth, win: window.innerWidth,
      overflowEls: Array.prototype.slice.call(root.querySelectorAll('*')).filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1).length
    };
  });
  check('移动端 390：办公室动作详情（8 视角 + 语音讲解按钮）不溢出', mEx.card && mEx.views === 'side,front,back,iso,low,high,close,mirror' && mEx.angles === 8 && mEx.audio && mEx.doc <= mEx.win && mEx.overflowEls === 0, mEx);
  await pm.screenshot({ path: path.join(SHOTS, 'v23-m-seat-sheet.png') });
  await pm.evaluate(() => { document.querySelector('#sheet-root .dd-angle[data-view="close"]').click(); });
  await sleep(500);
  const mClose = await pm.evaluate(() => {
    const svg = document.querySelector('#sheet-root .demo-svg');
    const vb = svg.getAttribute('viewBox').split(' ').map(Number);
    return { stage: document.querySelector('#sheet-root .demo-stage').getAttribute('data-view'), vw: vb[2], vh: vb[3], zoom: svg.getAttribute('data-zoom'), doc: document.documentElement.scrollWidth, win: window.innerWidth };
  });
  check('移动端 390：切特写镜头推近跟随，不产生横向滚动', mClose.stage === 'close' && Math.abs(mClose.vw - 168.42) < 0.6 && mClose.zoom === '1' && mClose.doc <= mClose.win, mClose);
  await pm.screenshot({ path: path.join(SHOTS, 'v23-m-close.png') });

  await pm.evaluate(() => { location.hash = '#me'; });
  await sleep(800);
  const mMe = await pm.evaluate(() => {
    const v = document.querySelector('#view');
    const vc = v.querySelector('.voice-card'), mc = v.querySelector('.music-card');
    const vcR = vc ? vc.getBoundingClientRect() : null;
    const rows = vc ? Array.prototype.slice.call(vc.querySelectorAll('.chip, .btn, .music-row')).map((n) => Math.round(n.getBoundingClientRect().right)) : [];
    const mrows = mc ? Array.prototype.slice.call(mc.querySelectorAll('.chip, .btn, .music-row')).map((n) => Math.round(n.getBoundingClientRect().right)) : [];
    return {
      vc: !!vc, mc: !!mc, vcRight: vcR ? Math.round(vcR.right) : 0, vcW: vcR ? Math.round(vcR.width) : 0,
      max: Math.max.apply(null, rows.concat(mrows).concat([0])),
      picks: vc ? vc.querySelectorAll('[data-action="voice-pick"]').length : 0,
      rates: vc ? vc.querySelectorAll('[data-action="voice-rate"]').length : 0,
      styles: mc ? mc.querySelectorAll('[data-action="music-style"]').length : 0,
      supNote: vc ? /系统语音/.test(vc.textContent) || vc.querySelectorAll('[data-action="voice-pick"]').length >= 0 : false,
      sw: document.documentElement.scrollWidth, iw: window.innerWidth
    };
  });
  check('移动端 390：「我的」语音卡 + 音乐风格卡不溢出', mMe.vc && mMe.mc && mMe.vcRight <= 391 && mMe.max <= 391 && mMe.sw <= mMe.iw && mMe.rates === 3 && mMe.styles === 9, mMe);
  await pm.evaluate(() => { document.querySelector('#view .voice-card').scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await pm.screenshot({ path: path.join(SHOTS, 'v23-m-me-voice.png') });
  await pm.evaluate(() => { document.querySelector('#view .music-card').scrollIntoView({ block: 'center' }); });
  await sleep(300);
  await pm.screenshot({ path: path.join(SHOTS, 'v23-m-me-music.png') });

  check('移动端 390：0 控制台错误 / 未捕获异常', errM.length === 0, errM.slice(0, 5));
  await ctxM.close();

  await browser.close();
  const pass = results.filter((r) => r.ok).length;
  console.log('\n=== 合计 ' + pass + '/' + results.length + ' 通过 ===');
  const fails = results.filter((r) => !r.ok).map((r) => r.name);
  if (fails.length) console.log('失败项:\n - ' + fails.join('\n - '));
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
