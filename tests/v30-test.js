/* v3.0.0 新功能端到端验证：
   A 数据：87 动作（28 哑铃 / 10 拉力绳 / 49 徒手居家）/ 15 课程；每个器械动作都有配重 load 与幅度 amp
   B 练哪里：器械筛选（全部 / 徒手·居家 / 哑铃 / 拉力绳）
   C 跟练：15 套课程 + 「哑铃 · 拉力绳」筛选
   D 多种讲解：5 种讲解方式、讲解稿面板（教练版含「配重与幅度」）、持久化、切视角刷新
   E 语音：三位讲解人、只留普通话、短句停顿 + 语调微扰、朗读队列
   F 器械示范：拉力绳弹力带 / 锚点 / 立柱、哑铃
   G 主页选择：无器材（原版画面）/ 哑铃页面 / 拉力绳页面、训练幅度、配重与阻力标识、拉力绳使用动态讲解
   H 只用非普通话音色的设备：宁可不读
   运行前提：仓库根目录起静态服务（python -m http.server 8089），NODE_PATH 指向装有 puppeteer-core 的目录 */
const puppeteer = require('puppeteer-core');
const path = require('path');
const fs = require('fs');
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

/* 可控的语音合成桩：voices 由 window.__seedVoices 决定（默认 3 个普通话 + 1 个英语），记录每次朗读的 text / rate / pitch / voice */
function stubTTS(seed) {
  window.__fitForceSystemVoice = true;   /* v4.14：测试走系统语音分支，断言 window.__tts 记录 */
  const log = [];
  window.__tts = log;
  const voices = seed || [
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
      log.push({ text: u.text, voice: u.voice ? u.voice.name : '', rate: u.rate, pitch: u.pitch, lang: u.lang });
      synth._cur = u;
      setTimeout(() => { if (synth._cur === u && u.onstart) u.onstart({}); }, 10);
    },
    cancel() { synth._cur = null; },
    pause() {}, resume() {}
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); }
  catch (e) { try { window.speechSynthesis = synth; } catch (e2) { /* ignore */ } }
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
  const p = await browser.newPage();
  await p.setViewport({ width: 1366, height: 900, deviceScaleFactor: 1 });
  await p.evaluateOnNewDocument(stubTTS);
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

  /* ================= A. 数据 ================= */
  await p.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await p.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const data = await p.evaluate(() => {
    const db = EXERCISES.filter((e) => e.id.indexOf('dumbbell-') === 0), bd = EXERCISES.filter((e) => e.id.indexOf('band-') === 0);
    const need = ['id', 'name', 'part', 'type', 'diff', 'gear', 'targets', 'rec', 'perSet', 'intro', 'steps', 'breath', 'cues', 'mistakes', 'progress', 'regress', 'alt'];
    const bad = EXERCISES.filter((e) => need.some((k) => e[k] === undefined || e[k] === '' || (Array.isArray(e[k]) && !e[k].length))).map((e) => e.id);
    const plans = PLANS.map((x) => ({ id: x.id, n: x.items.filter((it) => it.ex).length, focus: x.focus }));
    const gearBad = db.filter((e) => !e.load || !(e.load.kg > 0) || !e.amp || !(e.amp.deg > 0) || !e.amp.from || !e.amp.to).map((e) => e.id)
      .concat(bd.filter((e) => !e.load || ['轻', '中', '重'].indexOf(e.load.level) < 0 || !e.load.lb || !e.load.kg || !e.amp || !(e.amp.deg > 0) || !e.amp.from || !e.amp.to).map((e) => e.id));
    return {
      ex: EXERCISES.length, db: db.length, bd: bd.length, bad, plans: PLANS.length, gearBad,
      dbIds: db.map((e) => e.id), bdIds: bd.map((e) => e.id),
      anim: Object.keys(window.FitAnim && (window.FitAnim.specs ? window.FitAnim.specs() : {}) || {}).length,
      dup: EXERCISES.length - new Set(EXERCISES.map((e) => e.id)).size,
      db2: plans.filter((x) => x.id === 'dumbbell-full')[0], bt: plans.filter((x) => x.id === 'band-tone')[0]
    };
  });
  check('数据：87 个动作（哑铃 28 / 拉力绳 10）、无重复 id、字段完整', data.ex === 87 && data.db === 28 && data.bd === 10 && data.dup === 0 && data.bad.length === 0, { ex: data.ex, db: data.db, bd: data.bd, dup: data.dup, bad: data.bad });
  check('新增 6 + 4 个哑铃动作、6 + 4 个拉力绳动作 id 就位', ['dumbbell-floor-press', 'dumbbell-triceps-extension', 'dumbbell-lunge', 'dumbbell-calf-raise', 'dumbbell-swing', 'dumbbell-single-leg-rdl', 'dumbbell-lateral-raise', 'dumbbell-crunch', 'dumbbell-bulgarian-split-squat', 'dumbbell-reverse-fly'].every((i) => data.dbIds.indexOf(i) > -1) &&
    ['band-chest-press', 'band-row', 'band-face-pull', 'band-biceps-curl', 'band-squat', 'band-overhead-press', 'band-straight-arm-pulldown', 'band-triceps-kickback', 'band-deadlift', 'band-upright-row'].every((i) => data.bdIds.indexOf(i) > -1), data.bdIds);
  check('每个哑铃动作带 kg 配重、每个拉力绳动作带 轻/中/重 阻力与磅数，全部带训练幅度（角度 + 起始 / 到位）', data.gearBad.length === 0, data.gearBad);
  check('课程 15 套：哑铃全身塑形与拉力绳弹力塑形各 12 个动作', data.plans === 15 && data.db2 && data.db2.n === 12 && data.bt && data.bt.n === 12, { plans: data.plans, db2: data.db2, bt: data.bt });

  /* ================= B. 练哪里：器械筛选 ================= */
  await p.goto(ROOT + '#body/chest', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1000);
  const gear0 = await p.evaluate(() => ({
    chips: Array.prototype.slice.call(document.querySelectorAll('.gear-chips .gear-chip')).map((n) => n.textContent),
    active: (document.querySelector('.gear-chip.active') || {}).textContent || '',
    cards: document.querySelectorAll('#ex-list .ex-card').length
  }));
  check('练哪里：器械筛选 chip（全部 87 / 徒手·居家 49 / 哑铃 28 / 拉力绳 10），默认全部（按部位列出胸部 12 个）', gear0.chips.join('|') === '全部87|徒手 · 居家49|哑铃28|拉力绳10' && gear0.active === '全部87' && gear0.cards === 12, gear0);

  const counts = {};
  for (const key of ['dumbbell', 'band', 'home']) {
    await p.evaluate((k) => { document.querySelector('.gear-chip[data-gear="' + k + '"]').click(); }, key);
    await sleep(320);
    counts[key] = await p.evaluate(() => ({
      n: document.querySelectorAll('#ex-list .ex-card').length,
      active: (document.querySelector('.gear-chip.active') || {}).dataset.gear,
      gears: Array.prototype.slice.call(document.querySelectorAll('#ex-list .ex-card')).map((c) => (c.textContent.match(/哑铃|拉力绳|徒手|弹力带/) || [''])[0]).join('')
    }));
  }
  check('切「哑铃」→ 跨部位 28 个动作；切「拉力绳」→ 10 个；切「徒手 · 居家」→ 49 个', counts.dumbbell.n === 28 && counts.band.n === 10 && counts.home.n === 49, { db: counts.dumbbell.n, band: counts.band.n, home: counts.home.n });
  await p.evaluate(() => { document.querySelector('.gear-chip[data-gear="band"]').click(); });
  await sleep(320);
  const bandList = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#ex-list .ex-card')).map((c) => c.getAttribute('data-id')));
  check('拉力绳筛选下列出 10 个拉力绳动作（含直臂下压 / 俯身臂屈伸 / 弹力带硬拉 / 直立划船）', bandList.length === 10 && /band-row/.test(bandList.join()) && /band-straight-arm-pulldown/.test(bandList.join()) && /band-upright-row/.test(bandList.join()), bandList);
  await p.screenshot({ path: path.join(SHOTS, 'v30-body-band.png') });
  /* 刷新后筛选保持 */
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const gearPersist = await p.evaluate(() => ({ active: (document.querySelector('.gear-chip.active') || {}).dataset.gear, cards: document.querySelectorAll('#ex-list .ex-card').length }));
  check('器械筛选持久化：刷新后仍停在「拉力绳」', gearPersist.active === 'band' && gearPersist.cards === 10, gearPersist);
  await p.evaluate(() => { document.querySelector('.gear-chip[data-gear="all"]').click(); });
  await sleep(250);

  /* ================= C. 跟练：15 套课程 + 哑铃 · 拉力绳筛选 ================= */
  await p.goto(ROOT + '#plans', { waitUntil: 'networkidle2' });
  await sleep(800);
  const plans = await p.evaluate(() => {
    const chips = Array.prototype.slice.call(document.querySelectorAll('#view [data-action="plan-filter"]')).map((n) => n.textContent);
    return { n: document.querySelectorAll('.plans-grid .plan-card').length, chips, text: document.querySelector('#view').textContent };
  });
  check('跟练页：15 套课程，含「哑铃全身塑形」「拉力绳弹力塑形」，筛选含「哑铃 · 拉力绳」', plans.n === 15 && /哑铃全身塑形/.test(plans.text) && /拉力绳弹力塑形/.test(plans.text) && plans.chips.indexOf('哑铃 · 拉力绳') > -1, { n: plans.n, chips: plans.chips });
  await p.evaluate(() => { const b = Array.prototype.slice.call(document.querySelectorAll('#view [data-action="plan-filter"]')).filter((n) => /哑铃/.test(n.textContent))[0]; if (b) b.click(); });
  await sleep(450);
  const gearPlans = await p.evaluate(() => ({ n: document.querySelectorAll('.plans-grid .plan-card').length, text: document.querySelector('.plans-grid').textContent }));
  check('筛选「哑铃 · 拉力绳」→ 6 套器械课程', gearPlans.n === 6 && /哑铃全身塑形/.test(gearPlans.text) && /拉力绳弹力塑形/.test(gearPlans.text), { n: gearPlans.n });

  /* ================= D. 多种讲解 ================= */
  await p.goto(ROOT + '#ex/band-row', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1400);
  const lec0 = await p.evaluate(() => {
    const box = document.querySelector('#sheet-root .lec-box');
    if (!box) return null;
    const items = Array.prototype.slice.call(box.querySelectorAll('.lec-script li'));
    return {
      chips: Array.prototype.slice.call(box.querySelectorAll('.lec-chip')).map((n) => n.textContent),
      active: (box.querySelector('.lec-chip.active') || {}).textContent || '',
      labels: items.map((li) => li.querySelector('b').textContent),
      text0: items[0].querySelector('span').textContent,
      loadText: (items.filter((li) => li.getAttribute('data-spk') === 'load')[0] || { textContent: '' }).textContent,
      hint: box.querySelector('.lec-hint').textContent,
      foot: box.querySelector('.lec-foot').textContent
    };
  });
  check('详情页新增「讲解方式 + 讲解稿」面板：5 种方式，默认教练版 7 段（含「配重与幅度」）', lec0 && lec0.chips.join() === '教练版,要点版,新手版,进阶版,避坑版' && lec0.active === '教练版' && lec0.labels.join() === '练什么,发力顺序,发力峰值,该有的感觉,别让这里代偿,配重与幅度,当前视角' && /弹力带划船/.test(lec0.text0) && /按这份讲解稿朗读/.test(lec0.foot), lec0);
  check('教练版「配重与幅度」：拉力绳报阻力等级 + 磅数 + 幅度角度 + 起始→到位', /建议阻力 中，约 15–25 磅/.test(lec0.loadText) && /全程幅度约 110 度/.test(lec0.loadText) && /先夹肩胛再屈肘/.test(lec0.loadText), lec0.loadText);

  const modeInfo = {};
  for (const [key, label] of [['brief', '要点版'], ['newbie', '新手版'], ['advance', '进阶版'], ['avoid', '避坑版'], ['full', '教练版']]) {
    await p.evaluate((k) => { document.querySelector('#sheet-root .lec-chip[data-action="lecture-mode"][data-val="' + k + '"]').click(); }, key);
    await sleep(280);
    modeInfo[key] = await p.evaluate(() => {
      const box = document.querySelector('#sheet-root .lec-box');
      const items = Array.prototype.slice.call(box.querySelectorAll('.lec-script li'));
      return {
        active: (box.querySelector('.lec-chip.active') || {}).textContent || '',
        labels: items.map((li) => li.querySelector('b').textContent),
        first: items[0] ? items[0].querySelector('span').textContent : '',
        ls: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').lectureMode || ''
      };
    });
  }
  check('要点版：一句话说清 → 怎么发力 → 最该记住的一点 → 最容易犯的错 → 当前视角（5 段）', modeInfo.brief.active === '要点版' && modeInfo.brief.labels.join() === '一句话说清,怎么发力,最该记住的一点,最容易犯的错,当前视角' && /弹力带划船，主要练背阔肌/.test(modeInfo.brief.first), modeInfo.brief);
  check('新手版：为什么练它 → 到底练哪里 → 先这样做 → 怎么呼吸 → 做不到就这样 → 做对了什么感觉（6 段）', modeInfo.newbie.active === '新手版' && modeInfo.newbie.labels.join() === '为什么练它,到底练哪里,先这样做,怎么呼吸,做不到就这样,做对了什么感觉', modeInfo.newbie.labels);
  check('进阶版：节奏要求（取自动作节奏）→ 发力峰值 → 抠细节 → 强度到位的感觉 → 下一步怎么加难 → 当前视角', modeInfo.advance.active === '进阶版' && modeInfo.advance.labels.join() === '节奏要求,发力峰值,抠细节,强度到位的感觉,下一步怎么加难,当前视角' && /节奏这样控制，拉 1 秒/.test(modeInfo.advance.first), { l: modeInfo.advance.labels, f: modeInfo.advance.first });
  check('避坑版：3 个坑逐条拆 + 最该警惕的代偿 + 一条保险提示', modeInfo.avoid.active === '避坑版' && modeInfo.avoid.labels.join() === '第 1 个坑,第 2 个坑,第 3 个坑,最该警惕的代偿,一条保险提示' && /改成/.test(modeInfo.avoid.first), modeInfo.avoid.labels);
  check('讲解方式写入本机存档', modeInfo.advance.ls === 'advance' || modeInfo.full.ls === 'full', { brief: modeInfo.brief.ls, full: modeInfo.full.ls });

  /* 切视角 → 「当前视角」段跟着刷新 */
  await p.evaluate(() => { document.querySelector('#sheet-root .dd-angle[data-view="front"]').click(); });
  await sleep(420);
  const angleSync = await p.evaluate(() => {
    const items = Array.prototype.slice.call(document.querySelectorAll('#sheet-root .lec-script li'));
    const last = items[items.length - 1];
    return { spk: last.getAttribute('data-spk'), label: last.querySelector('b').textContent, text: last.querySelector('span').textContent };
  });
  check('切到「正面」视角 → 讲解稿最后一段「当前视角」同步刷新', angleSync.spk === 'angle' && angleSync.label === '当前视角' && /现在是正面视角/.test(angleSync.text), angleSync);

  /* 讲解方式持久化：刷新后仍是避坑版 */
  await p.evaluate(() => { document.querySelector('#sheet-root .lec-chip[data-val="avoid"]').click(); });
  await sleep(260);
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1400);
  const lecPersist = await p.evaluate(() => {
    const box = document.querySelector('#sheet-root .lec-box');
    return { active: (box.querySelector('.lec-chip.active') || {}).textContent || '', n: box.querySelectorAll('.lec-script li').length };
  });
  check('讲解方式持久化：刷新后仍为避坑版', lecPersist.active === '避坑版' && lecPersist.n === 5, lecPersist);
  await p.screenshot({ path: path.join(SHOTS, 'v30-lecture.png') });

  /* ================= E. 语音：讲解人 / 纯普通话 / 短句停顿 ================= */
  const v0 = await p.evaluate(() => ({
    personae: window.FitVoice.personae().map((x) => x.name + ':' + x.id),
    persona: window.FitVoice.persona(), rates: window.FitVoice.speeds(),
    voices: window.FitVoice.voices().map((v) => v.short + (v.natural ? '*' : '')),
    pick: window.FitVoice.voiceName()
  }));
  check('语音模块：三位中文讲解人（warm / calm / lively），默认温柔女声', v0.personae.join() === '温柔女声:warm,沉稳男声:calm,元气助教:lively' && v0.persona === 'warm', v0);
  check('音色只留普通话（英语 Zira 被排除），自然音色排前，默认讲解人偏好 Xiaoxiao', v0.voices.join() === 'Xiaoxiao*,Huihui,Yunxi' && /Xiaoxiao/.test(v0.pick), v0);
  check('语速三档 0.92 / 1.0 / 1.12', v0.rates.join() === '0.92,1,1.12', v0.rates);

  const seg = await p.evaluate(() => {
    const t1 = window.FitVoice.spoken('把「肩胛」→ 夹紧；再推起：带着身体走。');
    const t2 = window.FitVoice.segment('先把肩胛骨向后下方收住，再把肘部贴着身体两侧慢慢往后拉到手肘超过身体，最后停一秒夹紧肩胛。再慢慢送回。');
    return { t1, t2, max: Math.max.apply(null, t2.map((x) => x.t.length)), gaps: t2.map((x) => x.gap) };
  });
  check('口语化：去掉引号书名号，箭头 / 冒号 / 分号改成停顿', seg.t1 === '把肩胛，夹紧。再推起，带着身体走。', seg.t1);
  check('切句：长句拆成 ≤20 字的短句并给出停顿毫秒', seg.t2.length >= 4 && seg.max <= 20 && seg.gaps.every((g) => g >= 100 && g <= 400), { n: seg.t2.length, max: seg.max, gaps: seg.gaps, first: seg.t2[0].t });

  /* 讲一段 → 逐句排队朗读，句间停顿，语速 / 音高按句微扰 */
  await p.evaluate(() => { window.__tts.length = 0; window.FitVoice.say('先把肩胛骨向后下方收住，再把肘部贴着身体两侧慢慢往后拉。最后停一秒，夹紧肩胛。'); });
  await sleep(180);
  const q0 = await p.evaluate(() => ({ n: window.__tts.length, first: window.__tts[0], speaking: window.FitVoice.speaking() }));
  check('朗读队列：开始读第 1 个短句，正在朗读', q0.n === 1 && /肩胛骨/.test(q0.first.text) && q0.speaking === true, q0);
  await p.evaluate(() => window.__ttsEnd());
  await sleep(80);
  const q1 = await p.evaluate(() => window.__tts.length);
  await sleep(360);
  const q2 = await p.evaluate(() => ({ n: window.__tts.length, second: window.__tts[1] }));
  check('一句读完后先停顿再读下一句（不是一口气连着塞给 TTS）', q1 === 1 && q2.n === 2 && /肘部/.test(q2.second.text), { after80ms: q1, after440ms: q2.n, second: q2.second && q2.second.text });
  for (let i = 0; i < 8; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(300); }
  const qAll = await p.evaluate(() => ({ items: window.__tts.slice(), speaking: window.FitVoice.speaking(), texts: window.__tts.map((x) => x.text) }));
  const rates = qAll.items.map((x) => x.rate), pitches = qAll.items.map((x) => x.pitch);
  check('整段读完：全部是短句、无英文、自动收尾', qAll.items.length >= 2 && qAll.items.every((x) => x.text.length <= 20 && !/[A-Za-z]/.test(x.text) && x.lang === 'zh-CN') && qAll.speaking === false, { n: qAll.items.length, speaking: qAll.speaking });
  check('每句语速 / 音高有轻微起伏（不是同一个调子）', new Set(rates.map((r) => r.toFixed(3))).size >= 2 && new Set(pitches.map((x) => x.toFixed(3))).size >= 2, { rates: rates.map((r) => r.toFixed(3)), pitches: pitches.map((x) => x.toFixed(3)) });

  /* 听语音讲解 → 按讲解稿朗读，高亮当前段 */
  await p.evaluate(() => { window.__tts.length = 0; document.querySelector('#sheet-root .lec-chip[data-val="full"]').click(); });
  await sleep(300);
  await p.evaluate(() => { document.querySelector('#sheet-root [data-action="speak-detail"]').click(); });
  await sleep(220);
  const sp0 = await p.evaluate(() => ({
    n: window.__tts.length, t: window.__tts[0].text,
    marks: Array.prototype.slice.call(document.querySelectorAll('#sheet-root .lec-script li.speaking')).map((n) => n.getAttribute('data-spk')),
    on: document.querySelector('#sheet-root [data-action="speak-detail"]').classList.contains('on'),
    btn: document.querySelector('#sheet-root [data-action="speak-detail"]').textContent,
    voice: window.__tts[0].voice
  }));
  check('点「听语音讲解」：按教练版讲解稿从第 1 段读起，对应讲解稿行高亮，按钮变停止', sp0.n === 1 && /^弹力带划船。$/.test(sp0.t) && sp0.marks.join() === 'mus' && sp0.on && /停止讲解/.test(sp0.btn) && /Xiaoxiao/.test(sp0.voice), sp0);
  await p.evaluate(() => { document.querySelector('#sheet-root [data-action="speak-detail"]').click(); });
  await sleep(260);
  const sp1 = await p.evaluate(() => ({ marks: document.querySelectorAll('#sheet-root .lec-script li.speaking').length, speaking: window.FitVoice.speaking(), on: document.querySelector('#sheet-root [data-action="speak-detail"]').classList.contains('on') }));
  check('再点一次立即停止：清高亮、停止朗读', sp1.marks === 0 && sp1.speaking === false && !sp1.on, sp1);

  /* 「我的」→ 语音卡：讲解人卡 / 语速 / 跟读 / 试听，不再出现系统音色列表 */
  await p.evaluate(() => { location.hash = '#me'; });
  await sleep(700);
  const me0 = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      personas: Array.prototype.slice.call(vc.querySelectorAll('.persona-card')).map((n) => n.querySelector('b').textContent + '/' + n.querySelector('i').textContent),
      active: vc.querySelector('.persona-card.active b').textContent,
      rates: Array.prototype.slice.call(vc.querySelectorAll('[data-action="voice-rate"]')).map((n) => n.textContent + ':' + n.getAttribute('data-val')),
      old: vc.querySelectorAll('[data-action="voice-pick"]').length,
      hint: (vc.querySelector('.mv-hint') || {}).textContent || '',
      text: vc.textContent
    };
  });
  check('「我的」语音卡：三张讲解人卡（当前温柔女声）+ 语速 慢0.92 / 适中1 / 快1.12，旧的音色列表已移除', me0.personas.join() === '温柔女声/正在用,沉稳男声/切换,元气助教/切换' && me0.active === '温柔女声' && me0.rates.join() === '慢:0.92,适中:1,快:1.12' && me0.old === 0, me0);
  check('语音卡文案：只保留普通话、其它语言不启用、短句停顿与语调起伏', /只保留普通话/.test(me0.text) && /其它语言的音色一律不启用/.test(me0.text) && /短句停顿/.test(me0.text) && /当前讲解人：温柔女声/.test(me0.hint), me0.hint);

  await p.evaluate(() => { window.__tts.length = 0; document.querySelector('#view .persona-card[data-val="calm"]').click(); });
  await sleep(320);
  const pickP = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}'), who: window.FitVoice.persona(), name: window.FitVoice.personaName(),
      active: vc.querySelector('.persona-card.active b').textContent,
      last: window.__tts[window.__tts.length - 1],
      toast: document.querySelector('#toast') ? document.querySelector('#toast').textContent : ''
    };
  });
  check('切到「沉稳男声」：存档 + 高亮 + 用低沉音高播报切换提示（不含英文）', pickP.ls.persona === 'calm' && pickP.who === 'calm' && pickP.active === '沉稳男声' && pickP.last && pickP.last.pitch < 0.92 && /沉稳男声/.test(pickP.last.text) && !/[A-Za-z]/.test(pickP.last.text) && /讲解人：沉稳男声/.test(pickP.toast), pickP);

  for (let i = 0; i < 6; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(260); }
  await p.evaluate(() => { window.__tts.length = 0; document.querySelector('#view .voice-card [data-action="voice-rate"][data-val="1.12"]').click(); });
  await sleep(320);
  const pickR = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}'), r: window.FitVoice.rate(), label: window.FitVoice.rateLabel(),
      active: (vc.querySelector('[data-action="voice-rate"].active') || {}).textContent || '',
      last: window.__tts[window.__tts.length - 1]
    };
  });
  check('选语速「快」1.12×：存档 + 高亮 + 朗读语速按 1.12 × 讲解人基准（沉稳 0.95）放大', pickR.ls.rate === 1.12 && pickR.r === 1.12 && pickR.label === '快' && pickR.active === '快' && pickR.last && pickR.last.rate > 1.0 && pickR.last.rate < 1.12 && /语速调快了/.test(pickR.last.text), pickR);
  for (let i = 0; i < 6; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(260); }

  /* 试听 */
  await p.evaluate(() => { window.__tts.length = 0; document.querySelector('#view .voice-card [data-action="voice-test"]').click(); });
  await sleep(200);
  const testSay = await p.evaluate(() => window.__tts[0]);
  check('点「试听」：用当前讲解人 + 语速朗读中文示例句，无英文', testSay && /^[^A-Za-z]+$/.test(testSay.text) && testSay.rate > 1.0 && testSay.pitch < 0.92 && /Xiaoxiao|Huihui|Yunxi/.test(testSay.voice), testSay);
  for (let i = 0; i < 6; i++) { await p.evaluate(() => window.__ttsEnd()); await sleep(260); }

  /* 持久化 */
  await p.evaluate(() => { document.querySelector('#view .voice-card [data-action="voice-read"]').click(); });
  await sleep(300);
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(900);
  const persist = await p.evaluate(() => {
    const vc = document.querySelector('#view .voice-card');
    return {
      who: window.FitVoice.persona(), rate: window.FitVoice.rate(), read: window.FitVoice.read(),
      active: vc.querySelector('.persona-card.active b').textContent,
      activeRate: (vc.querySelector('[data-action="voice-rate"].active') || {}).textContent || '',
      readBtn: vc.querySelector('[data-action="voice-read"]').textContent
    };
  });
  check('语音设置持久化：刷新后仍为 沉稳男声 / 快 / 跟读开启', persist.who === 'calm' && persist.rate === 1.12 && persist.read === true && persist.active === '沉稳男声' && persist.activeRate === '快' && /已开启/.test(persist.readBtn), persist);
  await p.screenshot({ path: path.join(SHOTS, 'v30-me-voice.png') });

  /* ================= F. 器械示范 ================= */
  await p.goto(ROOT + '#ex/band-face-pull', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1300);
  const band = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const bands = Array.prototype.slice.call(root.querySelectorAll('.demo-band'));
    return {
      n: bands.length, far: root.querySelectorAll('.demo-band.far').length,
      d: bands.map((b) => (b.getAttribute('d') || '').length),
      anchors: root.querySelectorAll('.band-anchor').length, farA: root.querySelectorAll('.band-anchor.far').length,
      holes: root.querySelectorAll('.sc-hole').length, props: root.querySelectorAll('.sc-props').length,
      stroke: bands[0] ? bands[0].getAttribute('stroke') : ''
    };
  });
  check('拉力绳画在场景里：2 根弹力带（近 / 远）+ 2 个锚点 + 带孔立柱（3 孔）', band.n === 2 && band.far === 1 && band.anchors === 2 && band.farA === 1 && band.holes === 3 && band.d.every((n) => n > 20) && /^url\(#/.test(band.stroke), band);
  const bandSteps = [];
  for (let i = 0; i < 4; i++) {
    await p.evaluate((k) => { const li = document.querySelectorAll('#sheet-root .demo-steps li[data-step]')[k]; if (li) li.click(); }, i);
    await sleep(260);
    bandSteps.push(await p.evaluate(() => (document.querySelector('#sheet-root .demo-band').getAttribute('d') || '').slice(0, 46)));
  }
  check('四个步骤里弹力带的形状随动作变化（锚点固定、手在动）', new Set(bandSteps).size >= 3, bandSteps);
  await p.screenshot({ path: path.join(SHOTS, 'v30-band-facepull.png') });

  await p.goto(ROOT + '#ex/dumbbell-swing', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1200);
  const db = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    return { db: root.querySelectorAll('.demo-db').length, far: root.querySelectorAll('.demo-db.far').length, band: root.querySelectorAll('.demo-band').length };
  });
  check('哑铃摆荡：两只哑铃（近 / 远）随手绘制，无弹力带', db.db === 2 && db.far === 1 && db.band === 0, db);

  /* ================= G. 主页选择：无器材 / 哑铃 / 拉力绳 + 配重与幅度标识 + 使用动态讲解 ================= */
  await p.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await p.evaluate(() => { try { localStorage.removeItem('fitfree.v1'); localStorage.removeItem('fitfree.v1:demoView'); } catch (e) {} });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1000);
  /* v4.2：首页为交互式总览，先点「无器材」器械卡进入训练页 */
  await p.evaluate(() => { document.querySelector('#equip-choose .equip-card[data-equip="none"]').click(); });
  await sleep(700);
  const homeNone = await p.evaluate(() => ({
    cards: Array.prototype.slice.call(document.querySelectorAll('#equip-choose .equip-card')).map((n) => n.getAttribute('data-equip') + ':' + /当前页面/.test(n.textContent)),
    names: Array.prototype.slice.call(document.querySelectorAll('#equip-choose .equip-card b')).map((n) => n.firstChild.textContent),
    secs: Array.prototype.slice.call(document.querySelectorAll('#view h2')).map((n) => n.textContent.trim()),
    chips: document.querySelectorAll('.side-equip .se-chip').length,
    chipOn: (document.querySelector('.side-equip .se-chip.active') || {}).getAttribute && document.querySelector('.side-equip .se-chip.active').getAttribute('data-equip'),
    hasHero: !!document.querySelector('#view .hero'), heroBtns: document.querySelectorAll('#view .hero .hero-actions .btn').length
  }));
  check('首页新增「主页选择」：三张卡（无器材 / 哑铃 / 拉力绳），默认无器材并标「当前页面」', homeNone.cards.join('|') === 'none:true|dumbbell:false|band:false' && homeNone.names.join('|') === '无器材|哑铃|拉力绳', homeNone.cards);
  check('无器材页面与原版画面一致：原 hero + 练哪里 / 热门跟练 / 今天吃什么 / 身材管理知识 全部原样保留', homeNone.hasHero && homeNone.heroBtns >= 2 && ['练哪里', '热门跟练', '身材管理知识'].every((t) => homeNone.secs.indexOf(t) > -1) && homeNone.secs.indexOf('训练幅度速查') < 0 && homeNone.secs.indexOf('拉力绳怎么用 · 动态讲解') < 0, homeNone.secs);
  check('侧边栏也有「主页选择」三枚切换芯片（当前：无器材）', homeNone.chips === 3 && homeNone.chipOn === 'none', { chips: homeNone.chips, on: homeNone.chipOn });

  /* 切到哑铃页面 */
  await p.evaluate(() => { document.querySelector('#equip-choose .equip-card[data-equip="dumbbell"]').click(); });
  await sleep(1000);
  const homeDb = await p.evaluate(() => {
    const cards = Array.prototype.slice.call(document.querySelectorAll('#view .gear-grid .gear-card'));
    const rows = Array.prototype.slice.call(document.querySelectorAll('.amp-board .amp-row'));
    return {
      hero: !!document.querySelector('.hero-dumbbell'), h: (document.querySelector('.hero-dumbbell h2') || {}).textContent || '',
      picks: document.querySelectorAll('.pick-grid .pick-card').length,
      rows: rows.length, rowsText: rows.slice(0, 2).map((n) => n.textContent),
      gauges: document.querySelectorAll('.amp-board svg.amp-gauge').length,
      gaugeText: (document.querySelector('.amp-board .amp-gauge text') || {}).textContent || '',
      cards: cards.length, kg: document.querySelectorAll('#view .gear-grid .load-tag.lv-kg').length,
      amps: document.querySelectorAll('#view .gear-grid .amp-tag').length,
      kgText: (document.querySelector('#view .gear-grid .load-tag') || {}).textContent || '',
      ampText: (document.querySelector('#view .gear-grid .amp-tag') || {}).textContent || '',
      ls: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').equip || '', lsGear: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').gearFilter || '',
      active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '',
      chipOn: (document.querySelector('.side-equip .se-chip.active') || {}).getAttribute('data-equip') || '',
      scrollT: 0
    };
  });
  check('切到哑铃页面：换专属 hero + 3 张配重/幅度/安全卡 + 28 个动作卡 + 28 行幅度速查', homeDb.hero && homeDb.picks === 3 && homeDb.cards === 28 && homeDb.rows === 28 && homeDb.gauges === 28, { picks: homeDb.picks, cards: homeDb.cards, rows: homeDb.rows, gauges: homeDb.gauges });
  check('哑铃配重标识：每张卡都有「配重 N kg」与「幅度 N°」角标', homeDb.kg === 28 && homeDb.amps === 28 && /^配重 \d+ kg$/.test(homeDb.kgText) && /^幅度 \d+°$/.test(homeDb.ampText), { kg: homeDb.kg, amps: homeDb.amps, kgText: homeDb.kgText, ampText: homeDb.ampText });
  check('训练幅度速查：每行一只半圆仪表（带角度刻度）+「起始 → 到位」文字', /^\d+°$/.test(homeDb.gaugeText) && /起始/.test(homeDb.rowsText.join('')) === false && /→/.test(homeDb.rowsText.join('')), { gaugeText: homeDb.gaugeText, rows: homeDb.rowsText });
  check('器械切换写入存档，并联动「练哪里」的器械筛选 = 哑铃', homeDb.ls === 'dumbbell' && homeDb.lsGear === 'dumbbell' && homeDb.active === 'dumbbell' && homeDb.chipOn === 'dumbbell', { ls: homeDb.ls, gear: homeDb.lsGear, active: homeDb.active, chip: homeDb.chipOn });

  /* 切到拉力绳页面 */
  await p.evaluate(() => { document.querySelector('#equip-choose .equip-card[data-equip="band"]').click(); });
  await sleep(1100);
  const homeBd = await p.evaluate(() => {
    const gc = Array.prototype.slice.call(document.querySelectorAll('#view .guide-grid .guide-card'));
    const lv = Array.prototype.slice.call(document.querySelectorAll('#view .lvl-grid .lvl-card'));
    const cards = Array.prototype.slice.call(document.querySelectorAll('#view .gear-grid .gear-card'));
    const tagOf = (sel) => Array.prototype.slice.call(document.querySelectorAll(sel)).map((n) => n.textContent);
    return {
      hero: !!document.querySelector('.hero-band'), h: (document.querySelector('.hero-band h2') || {}).textContent || '',
      gc: gc.length, gcNames: gc.map((n) => n.querySelector('.guide-head b').textContent),
      gcDemos: gc.map((n) => (n.querySelector('[data-demo]') || {}).getAttribute && n.querySelector('[data-demo]').getAttribute('data-demo')),
      gcStages: gc.map((n) => !!n.querySelector('.demo-stage svg.demo-svg')),
      gcFlags: gc.map((n) => (n.querySelector('.demo-flag') || {}).textContent || ''),
      gcLoads: document.querySelectorAll('#view .guide-grid .demo-load').length,
      steps: Array.prototype.slice.call(document.querySelectorAll('.g-steps li')).map((n) => n.querySelector('strong').textContent),
      stepSpk: Array.prototype.slice.call(document.querySelectorAll('.g-steps li')).map((n) => n.getAttribute('data-spk')),
      speakBtn: !!document.querySelector('#view [data-action="speak-guide"]'),
      lv: lv.map((n) => n.className.replace('lvl-card ', '') + ':' + n.querySelector('.lvl-head b').textContent + ':' + n.querySelector('.lvl-head span').textContent),
      lvCounts: lv.map((n) => n.querySelector('.lvl-count').textContent),
      cards: cards.length,
      light: tagOf('#view .gear-grid .load-tag.lv-light').length, mid: tagOf('#view .gear-grid .load-tag.lv-mid').length, heavy: tagOf('#view .gear-grid .load-tag.lv-heavy').length,
      tagSample: tagOf('#view .gear-grid .load-tag').slice(0, 3), amps: document.querySelectorAll('#view .gear-grid .amp-tag').length,
      ls: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').equip || '', lsGear: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').gearFilter || ''
    };
  });
  check('切到拉力绳页面：专属 hero + 3 张「使用动态讲解」卡（高位 / 胸位 / 低位）+ 三档阻力图例 + 10 个动作卡', homeBd.hero && homeBd.gc === 3 && homeBd.gcNames.join('|') === '高位固定|胸位固定|低位固定' && homeBd.gcDemos.join('|') === 'band-guide-high|band-guide-mid|band-guide-low' && homeBd.gcStages.every(Boolean) && homeBd.lv.length === 3 && homeBd.cards === 10, { gc: homeBd.gcNames, demos: homeBd.gcDemos, lv: homeBd.lv, cards: homeBd.cards });
  check('使用动态讲解：每张卡一段循环示范，浮标写「使用教学 · 动态讲解」，教学本身不带配重浮标', homeBd.gcFlags.join('|') === '使用教学 · 动态讲解|使用教学 · 动态讲解|使用教学 · 动态讲解' && homeBd.gcLoads === 0, homeBd.gcFlags);
  check('使用四步文字：找固定点 → 先检查带子 → 给出起始张力 → 控制着放回（带语音朗读按钮）', homeBd.steps.join('|') === '找固定点|先检查带子|给出起始张力|控制着放回' && homeBd.stepSpk.join('|') === 'g1|g2|g3|g4' && homeBd.speakBtn, homeBd.steps);
  check('阻力三档图例：轻（薄荷）/ 中（暖杏）/ 重（珊瑚）各带磅数与公斤换算', /^lv-light:轻阻力:8–15 磅 · 约 4–7 kg$/.test(homeBd.lv[0]) && /^lv-mid:中阻力:15–25 磅 · 约 7–11 kg$/.test(homeBd.lv[1]) && /^lv-heavy:重阻力:25–40 磅 · 约 11–18 kg$/.test(homeBd.lv[2]), homeBd.lv);
  check('拉力绳配重标识：10 张动作卡都带阻力等级标签（轻 / 中 / 重 三色）与幅度角标', homeBd.cards === 10 && (homeBd.light + homeBd.mid + homeBd.heavy) === 10 && homeBd.amps === 10 && /^阻力 (轻|中|重) · \d+–\d+ 磅$/.test(homeBd.tagSample[0]), { light: homeBd.light, mid: homeBd.mid, heavy: homeBd.heavy, sample: homeBd.tagSample, amps: homeBd.amps });
  check('器械切换写入存档，并联动「练哪里」的器械筛选 = 拉力绳', homeBd.ls === 'band' && homeBd.lsGear === 'band', { ls: homeBd.ls, gear: homeBd.lsGear });

  /* 使用教学 · 语音朗读（四步逐条读并高亮） */
  await p.evaluate(() => { window.__tts.length = 0; document.querySelector('#view [data-action="speak-guide"]').click(); });
  await sleep(260);
  const gv0 = await p.evaluate(() => ({
    n: window.__tts.length, first: window.__tts[0] && window.__tts[0].text,
    marks: Array.prototype.slice.call(document.querySelectorAll('#view .g-steps li.speaking')).map((n) => n.getAttribute('data-spk')),
    btn: document.querySelector('#view [data-action="speak-guide"]').textContent
  }));
  check('点「听语音讲解」：从第 1 步「找固定点」读起，对应步骤高亮、按钮变停止', gv0.n >= 1 && /找固定点/.test(gv0.first) && gv0.marks.join() === 'g1' && /停止讲解/.test(gv0.btn), gv0);
  await p.evaluate(() => { document.querySelector('#view [data-action="speak-guide"]').click(); });
  await sleep(260);
  const gv1 = await p.evaluate(() => ({ marks: document.querySelectorAll('#view .g-steps li.speaking').length, speaking: window.FitVoice.speaking(), btn: document.querySelector('#view [data-action="speak-guide"]').textContent }));
  check('再点一次停止使用讲解朗读：高亮清空、朗读停止', gv1.marks === 0 && gv1.speaking === false && /听语音讲解/.test(gv1.btn), gv1);

  /* 器械选择持久化 + 返回无器材恢复原版画面 */
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1000);
  const hubPersist = await p.evaluate(() => ({ hub: document.querySelectorAll('.hub-tile').length, active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '' }));
  await p.evaluate(() => { const c = document.querySelector('#equip-choose .equip-card[data-equip="band"]'); if (c) c.click(); });
  await sleep(700);
  const persistEq = await p.evaluate(() => ({ heroBand: !!document.querySelector('.hero-band'), active: (document.querySelector('#equip-choose .equip-card.active') || {}).getAttribute('data-equip') || '' }));
  check('主页选择持久化：刷新后总览仍选中拉力绳，点卡片进入拉力绳训练页', hubPersist.hub === 5 && hubPersist.active === 'band' && persistEq.heroBand && persistEq.active === 'band', { hubPersist, persistEq });
  await p.evaluate(() => { document.querySelector('#equip-choose .equip-card[data-equip="none"]').click(); });
  await sleep(900);
  const backNone = await p.evaluate(() => ({ secs: Array.prototype.slice.call(document.querySelectorAll('#view h2')).map((n) => n.textContent.trim()), hero: !!document.querySelector('#view .hero'), ls: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').equip || '', gear: JSON.parse(localStorage.getItem('fitfree.v1') || '{}').gearFilter || '' }));
  check('切回「无器材」：恢复原版首页画面，器械筛选复位为全部', backNone.hero && backNone.secs.indexOf('练哪里') > -1 && backNone.secs.indexOf('训练幅度速查') < 0 && backNone.ls === 'none' && backNone.gear === 'all', backNone);

  /* 详情页：配重 / 幅度 / 示范浮标 */
  await p.goto(ROOT + '#ex/dumbbell-crunch', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1300);
  const sheetDb = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const dl = root.querySelector('.demo-load');
    return {
      tag: (root.querySelector('.eh-tags .eh-load') || {}).textContent || '',
      cell: (root.querySelector('.info-grid.has-load .load-cell') || {}).textContent || '',
      tagCls: (root.querySelector('.info-grid.has-load .load-tag') || {}).className || '',
      rom: (root.querySelector('.rom-box') || {}).textContent || '',
      gauge: !!root.querySelector('.rom-box .rom-gauge svg.amp-gauge.lg'),
      dash: (root.querySelector('.rom-box .ag-fill') || {}).getAttribute && root.querySelector('.rom-box .ag-fill').getAttribute('stroke-dasharray'),
      dl: dl ? dl.textContent : '', dlCls: dl ? dl.className : '',
      view: (root.querySelector('.demo-stage') || {}).getAttribute && root.querySelector('.demo-stage').getAttribute('data-view'),
      coach: Array.prototype.slice.call(root.querySelectorAll('.lec-script li b')).map((n) => n.textContent).join(',')
    };
  });
  check('哑铃详情页：hero 标签 + 「建议配重」格（含使用说明）+ 幅度面板（全程约 45° / 起始 / 到位）', sheetDb.tag === '配重 4 kg' && /建议配重/.test(sheetDb.cell) && /配重 4 kg/.test(sheetDb.cell) && /抱在胸前/.test(sheetDb.cell) && /全程约 45°/.test(sheetDb.rom) && /起始/.test(sheetDb.rom) && /到位/.test(sheetDb.rom) && /仰卧/.test(sheetDb.rom), sheetDb);
  check('哑铃详情页：幅度面板带半圆仪表（填充约 45°）+ 示范卡浮标「配重 4 kg」', sheetDb.gauge && /^20\.4 /.test(sheetDb.dash || '') && sheetDb.dl === '配重 4 kg' && sheetDb.dlCls === 'demo-load lv-kg', { dash: sheetDb.dash, dl: sheetDb.dl, cls: sheetDb.dlCls });
  check('哑铃详情页：教练版讲解多出「配重与幅度」一段', sheetDb.coach.split(',').indexOf('配重与幅度') === 5, sheetDb.coach);

  await p.goto(ROOT + '#ex/band-deadlift', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1300);
  const sheetBd = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const dl = root.querySelector('.demo-load');
    const bandEl = root.querySelector('.demo-band');
    const stroke = bandEl ? bandEl.getAttribute('stroke') : '';
    const gid = (stroke.match(/#([^)]+)/) || [])[1];
    const grad = gid ? document.getElementById(gid) : null;
    const stops = grad ? Array.prototype.slice.call(grad.querySelectorAll('stop')).map((n) => n.getAttribute('stop-color')) : [];
    return {
      tag: (root.querySelector('.eh-tags .eh-load') || {}).textContent || '',
      cell: (root.querySelector('.info-grid.has-load .load-cell') || {}).textContent || '',
      tagCls: (root.querySelector('.info-grid .load-tag') || {}).className || '',
      rom: (root.querySelector('.rom-box') || {}).textContent || '',
      dl: dl ? dl.textContent : '', dlCls: dl ? dl.className : '', stops
    };
  });
  check('拉力绳详情页：hero 标签 + 建议阻力格 + 幅度面板（重 25–40 磅 / 约 95° / 起始到位说明）', sheetBd.tag === '阻力 重 · 25–40 磅' && /建议阻力/.test(sheetBd.cell) && /阻力 重 · 25–40 磅/.test(sheetBd.cell) && /全程约 95°/.test(sheetBd.rom) && /起始/.test(sheetBd.rom) && /到位/.test(sheetBd.rom), sheetBd);
  check('拉力绳详情页：示范浮标「阻力 重 · 25–40 磅」+ 弹力带渐变随阻力等级变珊瑚红（重）', sheetBd.dl === '阻力 重 · 25–40 磅' && sheetBd.dlCls === 'demo-load lv-heavy' && sheetBd.stops.join() === '#ff9e8c,#e1503f', { dl: sheetBd.dl, cls: sheetBd.dlCls, stops: sheetBd.stops });

  /* 新动作默认视角：额状面动作（侧平举 / 反向飞鸟）默认正面，双腕 K 线在肩点左右两侧摊开 */
  await p.goto(ROOT + '#ex/dumbbell-lateral-raise', { waitUntil: 'networkidle2' });
  await p.reload({ waitUntil: 'networkidle2' });
  await sleep(1200);
  const lr = await p.evaluate(() => {
    const root = document.querySelector('#sheet-root');
    const st = root.querySelector('.demo-stage');
    const hands = Array.prototype.slice.call(root.querySelectorAll('.demo-db')).map((n) => n.getBoundingClientRect());
    const svg = (root.querySelector('svg.demo-svg') || {}).getBoundingClientRect ? root.querySelector('svg.demo-svg').getBoundingClientRect() : null;
    return {
      view: st ? st.getAttribute('data-view') : '', active: (root.querySelector('.demo-view.on') || {}).textContent || '',
      n: hands.length, gap: hands.length === 2 && svg ? Math.abs(((hands[0].left + hands[0].right) / 2) - ((hands[1].left + hands[1].right) / 2)) / svg.width : 0
    };
  });
  check('哑铃侧平举：默认正面视角，两只哑铃分居身体左右两侧（不会叠到同一边）', lr.view === 'front' && /正面/.test(lr.active) && lr.n === 2 && lr.gap > 0.08, lr);

  /* ================= H. 只用非普通话音色的设备：宁可不读 ================= */
  const p2 = await browser.newPage();
  await p2.setViewport({ width: 1200, height: 800 });
  await p2.evaluateOnNewDocument(stubTTS, [
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', localService: true, default: true },
    { name: 'Microsoft Hanhan - Chinese (Traditional, Taiwan)', lang: 'zh-TW', localService: true, default: false },
    { name: 'Sinji - Chinese (Hong Kong)', lang: 'zh-HK', localService: true, default: false }
  ]);
  await p2.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await sleep(900);
  const noZh = await p2.evaluate(() => {
    const list = window.FitVoice.voices().map((v) => v.short);
    window.FitVoice.say('先沉肩，再屈肘下放。');
    return { list, pick: window.FitVoice.voiceName() };
  });
  await sleep(400);
  const noZh2 = await p2.evaluate(() => ({ spoken: window.__tts.length, texts: window.__tts.map((x) => x.text), speaking: window.FitVoice.speaking() }));
  check('设备只有英语 / 台湾国语 / 粤语音色时：一个都不启用，宁可不读也不用外语念中文', noZh.list.length === 0 && noZh.pick === '' && noZh2.spoken === 0 && noZh2.speaking === false, { noZh, noZh2 });
  await p2.close();

  check('桌面端 0 控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 5));

  const fail = results.filter((r) => !r.ok);
  console.log('\n=== ' + (results.length - fail.length) + ' / ' + results.length + ' 通过' + (fail.length ? ' · 失败：' + fail.map((f) => f.name).join('；') : '') + ' ===');
  await browser.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
