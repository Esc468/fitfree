/* 只讲中文验证：
   A zhOnly 清洗：字母字形改中文读法、缩写改中文、其余英文不读
   B 设备只有外语语音时 → 宁可不读，也不用外语语音念中文稿
   C 中英混排音色 → 始终挑中文音色、lang=zh-CN
   D 整段讲解 / 角度切换 / 选音色 / 跟读字幕 → 所有朗读文本不含英文字母（含 Y/T/W 抬臂、HIIT、哑铃动作） */
const puppeteer = require('puppeteer-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = 'http://127.0.0.1:8089/index.html';
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}
function ttsStub(voices) {
  window.__fitForceSystemVoice = true;   /* v4.14：测试走系统语音分支，断言 window.__tts 记录 */
  window.__tts = { spoken: [], cancels: 0 };
  const list = voices.map((v) => ({ name: v.name, lang: v.lang, localService: v.local !== false, default: false, voiceURI: v.name }));
  /* 轻量 Utterance：可接收任意对象的 voice（真实浏览器里只接受 SpeechSynthesisVoice） */
  function U(text) {
    this.text = String(text); this.lang = ''; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
  }
  window.SpeechSynthesisUtterance = U;
  const synth = {
    speaking: false, paused: false, pending: false,
    getVoices() { return list.slice(); },
    cancel() { window.__tts.cancels++; },
    pause() {}, resume() {},
    speak(u) {
      window.__tts.spoken.push({ text: u.text, voice: u.voice ? u.voice.name : '', lang: u.lang, rate: u.rate });
      setTimeout(() => { try { u.onstart && u.onstart(); } catch (e) {} }, 5);
      setTimeout(() => { try { u.onend && u.onend(); } catch (e) {} }, 30);
    },
    addEventListener() {}
  };
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); }
  catch (e) { window.speechSynthesis = synth; }
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });

  /* ---------- B：只有外语语音 ---------- */
  {
    const p = await browser.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.evaluateOnNewDocument(ttsStub, [{ name: 'Microsoft Zira - English (United States)', lang: 'en-US' }, { name: 'Google US English', lang: 'en-US' }]);
    await p.goto(ROOT, { waitUntil: 'networkidle2' });
    await sleep(500);
    const r = await p.evaluate(() => {
      const F = window.FitVoice;
      const a = F.say('深蹲时膝盖对准脚尖。');
      const b = F.say('发力时呼气。');
      return { avail: F.available(), voices: F.voices().length, a, b, spoken: window.__tts.spoken.length };
    });
    check('设备只有外语语音 → 不朗读（不用外语语音念中文稿）', r.avail && r.voices === 0 && r.spoken === 0 && errs.length === 0, r);
    await p.close();
  }

  /* ---------- A + C + D：中文语音与英文语音混排（中文排后面） ---------- */
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(ttsStub, [
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US' },
    { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Microsoft Huihui - Chinese (Simplified, PRC)', lang: 'zh-CN' },
    { name: 'Microsoft Yunxi - Chinese (Simplified, PRC)', lang: 'zh-CN' }
  ]);
  await page.goto(ROOT, { waitUntil: 'networkidle2' });
  await sleep(600);

  const a = await page.evaluate(() => {
    const Z = window.FitVoice.zhOnly;
    return {
      ytw: Z('做 Y 字抬起，T 字打开，W 字后收，L 字外展，X 字交叉，I 字贴近'),
      abbr: Z('HIIT 燃脂，Tabata 冲刺，APP 里看 AI 建议，RPE 七成，RM 十二次，BMI 正常，OK'),
      drop: Z('用 dumbbell 做 curl，保持 core tight。'),
      plain: Z('发力时呼气，下放时吸气。')
    };
  });
  check('zhOnly：字母字形改中文读法（Y/T/W/L/X/I）', a.ytw.indexOf('Y') < 0 && a.ytw.indexOf('T') < 0 && a.ytw.indexOf('W') < 0 && a.ytw.indexOf('L') < 0 && a.ytw.indexOf('X') < 0 && a.ytw.indexOf('I') < 0 && /分叉形/.test(a.ytw) && /丁字形/.test(a.ytw) && /双折角/.test(a.ytw) && /直角形/.test(a.ytw) && /交叉形/.test(a.ytw) && /直条形/.test(a.ytw), a.ytw);
  check('zhOnly：缩写改中文读法（HIIT/Tabata/APP/AI/RPE/RM/BMI/OK）', !/[A-Za-z]/.test(a.abbr) && /高强度间歇/.test(a.abbr) && /应用/.test(a.abbr) && /智能/.test(a.abbr) && /用力程度/.test(a.abbr) && /最大重复次数/.test(a.abbr) && /身体质量指数/.test(a.abbr) && /好/.test(a.abbr), a.abbr);
  check('zhOnly：其它英文直接不读，纯中文原样保留', a.drop.indexOf('dumbbell') < 0 && a.drop.indexOf('curl') < 0 && a.drop.indexOf('core') < 0 && a.drop.indexOf('tight') < 0 && /保持/.test(a.drop) && !/[A-Za-z]/.test(a.drop) && a.plain === '发力时呼气，下放时吸气。', a);

  const pick = await page.evaluate(() => ({ voices: window.FitVoice.voices().map((v) => v.name), pick: window.FitVoice.voiceName() }));
  check('混排语音列表：只保留中文音色，自动挑中文音色', pick.voices.length === 2 && /Chinese/.test(pick.pick) && !/Zira|UK English/.test(pick.pick), pick);

  /* 逐句朗读 3 个含英文/缩写的动作：Y T W 抬臂、开合跳、哑铃弯举 */
  const allTexts = [];
  for (const id of ['ytw-lift', 'jumping-jack', 'dumbbell-curl']) {
    await page.evaluate((x) => { location.hash = '#ex/' + x; }, id);
    await sleep(900);
    const before = await page.evaluate(() => window.__tts.spoken.length);
    await page.evaluate(() => { const b = document.querySelector('#sheet-root [data-action="speak-detail"]'); if (b) b.click(); });
    await sleep(4200);
    await page.evaluate(() => { if (window.FitVoice) window.FitVoice.stop(); });
    await sleep(150);
    const got = await page.evaluate((n) => window.__tts.spoken.slice(n), before);
    allTexts.push(...got.map((x) => x.text));
    const bad = got.filter((x) => /[A-Za-z]/.test(x.text) || x.lang !== 'zh-CN' || !/Chinese/.test(x.voice));
    check('整段讲解只讲中文（' + id + '，' + got.length + ' 段）', got.length >= 5 && bad.length === 0, bad.slice(0, 2));
  }
  check('整段朗读累计文本全部为中文且无英文字母', allTexts.length >= 15 && allTexts.every((t) => !/[A-Za-z]/.test(t) && t.length >= 2), { n: allTexts.length, sample: allTexts.slice(0, 3) });

  /* 切到后侧 / 斜俯视角的语音提示也只讲中文 */
  await page.evaluate(() => { location.hash = '#ex/dumbbell-curl'; });
  await sleep(900);
  await page.evaluate(() => { const t = document.querySelector('#sheet-root .demo-voice'); if (t && !t.classList.contains('on')) t.click(); });
  await sleep(250);
  const b0 = await page.evaluate(() => window.__tts.spoken.length);
  for (const v of ['back', 'high']) {
    await page.evaluate((vv) => { const b = document.querySelector('#sheet-root .dd-angle[data-view="' + vv + '"]'); if (b) b.click(); }, v);
    await sleep(450);
  }
  const vs = await page.evaluate((n) => window.__tts.spoken.slice(n), b0);
  check('切「后侧 / 斜俯」视角的语音提示：中文播报、不含英文', vs.length >= 2 && vs.every((x) => !/[A-Za-z]/.test(x.text) && x.lang === 'zh-CN') && /后侧/.test(vs.map((x) => x.text).join('')) && /斜俯/.test(vs.map((x) => x.text).join('')), vs.map((x) => x.text));

  /* 选音色试听句：不夹英文音色名 */
  await page.evaluate(() => { location.hash = '#me'; });
  await sleep(700);
  await page.evaluate(() => { window.__tts.spoken.length = 0; const b = document.querySelector('#view .voice-card [data-action="voice-test"]'); if (b) b.click(); });
  await sleep(300);
  const pickSay = await page.evaluate(() => {
    const sp = window.__tts.spoken.map((x) => x.text).join('');
    return sp ? { text: sp, first: window.__tts.spoken[0] } : null;
  });
  check('点「试听」：用当前讲解人朗读中文示例句（不念英文音色名）', pickSay && !/[A-Za-z]/.test(pickSay.text) && /讲解员/.test(pickSay.text) && pickSay.first.lang === 'zh-CN' && /Chinese/.test(pickSay.first.voice), pickSay);

  check('全程无控制台错误 / 未捕获异常', errs.length === 0, errs.slice(0, 4));
  await browser.close();
  const fails = results.filter((r) => !r.ok);
  console.log('\nSUMMARY ' + (results.length - fails.length) + '/' + results.length + ' passed');
  process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
