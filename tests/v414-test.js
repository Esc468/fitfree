/* v4.14.0 动态指导 5.0 + 视角自动轮换 + 讲解员在线语音 / 逐字字幕 端到端验证：
   A 版本 4.14.0 / fitfree-shell-v40 / 更新说明首条写动态指导
   B 动态指导：发力热区（主动肌 + 协同肌）、发力点标签、发力顺序条、加粗箭头、关节脉冲环
   C 呼气 / 发力时热区点亮变粗（data-heat=hot），吸气 / 还原回落（cool）
   D 视角自动轮换：默认自动、定时切换并同步视角按钮 / 多角度列表；点视角即锁定手动；自动视角按钮可恢复
   E 讲解员：在线音源（百度 / 谷歌）优先、三档引擎、符号转读法
   F 逐字字幕：在线播放时 #fit-voice-cap 逐字点亮，字数与朗读文本一致
   G 移动端 390 无横向溢出
   运行前提：仓库根目录起静态服务（127.0.0.1:8089） */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const EDGE = process.env.FIT_EDGE || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.env.FIT_BASE || 'http://127.0.0.1:8089/index.html';
const REPO = path.resolve(__dirname, '..');
const SHOTS = path.join(__dirname, 'shots');
if (!fs.existsSync(SHOTS)) fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, extra) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? ' | ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''));
}

/* 假 Audio：驱动在线语音分支，模拟 1.2 秒真实播放（onplaying → 进度 → onended），记录请求地址 */
function fakeAudio() {
  window.__audioSrc = [];
  class FakeAudio {
    constructor() {
      this.currentTime = 0; this.duration = 1.2; this.preload = ''; this.playbackRate = 1;
      this.preservesPitch = true; this.webkitPreservesPitch = true;
      this.onplaying = this.onended = this.onerror = this.onstalled = this.oncanplay = null;
      this._iv = null; this._src = '';
    }
    set src(u) { this._src = u; window.__audioSrc.push(u); }
    get src() { return this._src; }
    play() {
      const self = this;
      setTimeout(function () {
        if (self.onplaying) self.onplaying();
        self._iv = setInterval(function () {
          self.currentTime += 0.06;
          if (self.currentTime >= self.duration) {
            clearInterval(self._iv); self._iv = null; self.currentTime = self.duration;
            if (self.onended) self.onended();
          }
        }, 60);
      }, 30);
      return Promise.resolve();
    }
    pause() { if (this._iv) { clearInterval(this._iv); this._iv = null; } }
  }
  window.Audio = FakeAudio;
}

(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setBypassServiceWorker(true);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.evaluateOnNewDocument(fakeAudio);
  await page.setViewport({ width: 1200, height: 950, deviceScaleFactor: 1 });
  await page.goto(ROOT + '#home', { waitUntil: 'networkidle2' });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(700);

  /* ============ A 版本 ============ */
  const appSrc = fs.readFileSync(path.join(REPO, 'js/app.js'), 'utf8');
  const animSrc = fs.readFileSync(path.join(REPO, 'js/anim.js'), 'utf8');
  const voiceSrc = fs.readFileSync(path.join(REPO, 'js/voice.js'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(REPO, 'css/style.css'), 'utf8');
  const swSrc = fs.readFileSync(path.join(REPO, 'sw.js'), 'utf8');
  const meta = await page.evaluate(async () => (await fetch('version.json?t=' + Date.now(), { cache: 'no-store' })).json());
  const mApp = appSrc.match(/const APP_VERSION = '([^']+)'/);
  check('版本 4.14.0 / 缓存 fitfree-shell-v40（app.js / sw.js / version.json 一致）',
    meta.version === '4.14.0' && meta.cache === 'fitfree-shell-v40' && /const CACHE = 'fitfree-shell-v40'/.test(swSrc) && /const VERSION = '4\.14\.0'/.test(swSrc) && mApp && mApp[1] === '4.14.0',
    { v: meta.version, c: meta.cache, app: mApp && mApp[1] });
  check('更新说明 4 条：动态指导重做 / 自动视角 / 在线语音 + 逐字字幕 / 旧功能保持',
    Array.isArray(meta.notes) && meta.notes.length === 4 && /动态指导/.test(meta.notes[0]) && /发力/.test(meta.notes[0]) && /自动/.test(meta.notes[1]) && /在线/.test(meta.notes[2]) && /逐字字幕/.test(meta.notes[2]) && /Q 版小骷髅/.test(meta.notes[3]) && /投屏 2\.0/.test(meta.notes[3]),
    meta.notes && meta.notes.map((n) => n.slice(0, 16)));

  /* ============ B 动态指导新结构 ============ */
  await page.goto(ROOT + '#ex/dumbbell-curl', { waitUntil: 'networkidle2' });
  await sleep(1200);
  const snap = () => page.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    if (!c) return { none: true };
    const st = c.querySelector('.demo-stage');
    const main = c.querySelector('.heat-zone.main');
    const secs = c.querySelectorAll('.heat-zone.sec');
    const glow = main && main.querySelector('.hz-glow');
    const core = main && main.querySelector('.hz-core');
    return {
      view: st && st.getAttribute('data-view'), heat: c.getAttribute('data-heat'), auto: window.FitAnim.isAuto(c),
      pill: (c.querySelector('.demo-auto-pill') || {}).textContent || '', pillAuto: c.querySelector('.demo-auto-pill') ? c.querySelector('.demo-auto-pill').classList.contains('auto') : false,
      tag: (c.querySelector('.demo-focus-tag') || {}).textContent || '', tagHot: !!c.querySelector('.demo-focus-tag.hot'), dot: !!c.querySelector('.demo-focus-tag .ft-dot'),
      mainTag: (c.querySelector('.demo-focus-tag b') || {}).textContent || '', subTag: (c.querySelector('.demo-focus-tag em') || {}).textContent || '',
      fbTag: (c.querySelector('.dfb-tag') || {}).textContent || '', fbTxt: (c.querySelector('.dfb-txt') || {}).textContent || '', fbPeak: (c.querySelector('.dfb-peak') || {}).textContent || '',
      mainN: c.querySelectorAll('.heat-zone.main').length, secN: secs.length,
      glowD: (glow && glow.getAttribute('d')) || '', coreD: (core && core.getAttribute('d')) || '',
      glowW: parseFloat((glow && glow.getAttribute('stroke-width')) || '0'), coreW: parseFloat((core && core.getAttribute('stroke-width')) || '0'),
      onView: Array.from(c.querySelectorAll('.demo-view.on')).map((b) => b.getAttribute('data-view')).join(),
      ddOn: Array.from(document.querySelectorAll('#sheet-root .dd-angle.on')).map((b) => b.getAttribute('data-view')).join(),
      autoBtnOn: !!c.querySelector('.demo-auto-btn.on'),
      ring: c.querySelectorAll('.fig-ring .fr-1, .fig-ring .fr-2').length,
      arrowW: c.querySelector('.demo-arrow path') ? parseFloat(getComputedStyle(c.querySelector('.demo-arrow path')).strokeWidth) : 0,
      em: (c.querySelector('.demo-topbar-title em') || {}).textContent || '',
      title: (c.querySelector('.demo-topbar-title') || {}).textContent || ''
    };
  });
  const s0 = await snap();
  check('动态指导顶栏：标题 + 「发力点实时标注」副标 + 自动视角按钮',
    /动态指导/.test(s0.title) && s0.em === '发力点实时标注' && s0.autoBtnOn, { title: s0.title, em: s0.em });
  check('发力热区：主动肌热区（hz-glow + hz-core 有路径与线宽）+ 协同肌热区',
    s0.mainN === 1 && s0.secN >= 1 && s0.secN <= 2 && /^M/.test(s0.glowD) && s0.glowD === s0.coreD && s0.glowW > 8 && s0.coreW > 4, { mainN: s0.mainN, secN: s0.secN, glowW: s0.glowW, coreW: s0.coreW, d: s0.glowD.slice(0, 28) });
  check('发力点标签：「发力点 · 主动肌」+ 橙色圆点 + 「协同 …」',
    /发力点 · 肱二头肌/.test(s0.mainTag) && /^协同 .+/.test(s0.subTag) && s0.dot, { main: s0.mainTag, sub: s0.subTag });
  check('发力顺序条：发力顺序（来自详解 d.order）+ 峰值提示',
    s0.fbTag === '发力顺序' && /沉肩夹肘|弯起|下放/.test(s0.fbTxt) && /^峰值 .+/.test(s0.fbPeak), { t: s0.fbTxt.slice(0, 24), p: s0.fbPeak.slice(0, 18) });
  check('方向大箭头加粗（≥4px）+ 活动关节脉冲双环', s0.arrowW >= 4 && s0.ring === 2, { arrowW: s0.arrowW, ring: s0.ring });

  /* ============ C 呼气点亮 / 吸气回落 ============ */
  let sawHot = null, sawCool = null;
  for (let i = 0; i < 60 && (!sawHot || !sawCool); i++) {
    const s = await snap();
    if (s.heat === 'hot' && !sawHot) sawHot = s;
    if (s.heat === 'cool' && !sawCool) sawCool = s;
    if (!sawHot || !sawCool) await sleep(110);
  }
  check('呼气 / 发力时热区点亮变粗（data-heat=hot，标签 .hot），吸气 / 还原回落（cool）',
    !!sawHot && !!sawCool && sawHot.glowW > sawCool.glowW && sawHot.coreW > sawCool.coreW && sawHot.tagHot === true && sawCool.tagHot === false,
    sawHot && sawCool ? { hotW: sawHot.glowW, coolW: sawCool.glowW, hotCore: sawHot.coreW, coolCore: sawCool.coreW } : { sawHot: !!sawHot, sawCool: !!sawCool });

  /* ============ D 视角自动轮换 ============ */
  const p0 = await snap();
  check('默认开启自动视角：FitAnim.isAuto=true，胶囊显示「自动视角 i/n · 视角名」，按钮高亮',
    p0.auto === true && p0.autoBtnOn && p0.pillAuto && /^自动视角 \d+\/\d+ · /.test(p0.pill), { pill: p0.pill, auto: p0.auto });
  let p1 = p0;
  for (let i = 0; i < 70 && p1.view === p0.view; i++) { await sleep(110); p1 = await snap(); }
  check('约 4.6 秒后自动切到下一个视角：舞台 / 视角按钮 / 多角度列表三处同步，胶囊序号变化',
    p1.view !== p0.view && p1.onView === p1.view && p1.ddOn === p1.view && p1.pill !== p0.pill && p1.auto === true,
    { from: p0.view, to: p1.view, onView: p1.onView, ddOn: p1.ddOn, pill0: p0.pill, pill1: p1.pill });

  await page.evaluate(() => document.querySelector('#sheet-root .dd-angle[data-view="iso"]').click());
  await sleep(450);
  const p2 = await snap();
  check('点多角度列表「斜侧」→ 立即锁定手动视角（自动关闭），舞台切到 iso 且列表同步',
    p2.auto === false && p2.autoBtnOn === false && p2.view === 'iso' && p2.ddOn === 'iso' && p2.onView === 'iso' && /^手动视角 · 斜侧/.test(p2.pill),
    { view: p2.view, auto: p2.auto, pill: p2.pill });
  await sleep(5200);
  const p3 = await snap();
  check('手动锁定后 5 秒内不再自动切走（停在斜侧）', p3.auto === false && p3.view === 'iso', { view: p3.view, auto: p3.auto });

  await page.evaluate(() => document.querySelector('#sheet-root .demo-auto-btn').click());
  await sleep(350);
  const p4 = await snap();
  check('点「自动视角」按钮恢复自动：按钮高亮，胶囊回到「自动视角 i/n」',
    p4.auto === true && p4.autoBtnOn === true && /^自动视角 \d+\/\d+ · /.test(p4.pill), { pill: p4.pill, auto: p4.auto });
  let p5 = p4;
  for (let i = 0; i < 70 && p5.view === p4.view; i++) { await sleep(110); p5 = await snap(); }
  check('恢复自动后再次自动切换视角', p5.view !== p4.view && p5.auto === true && p5.onView === p5.view && p5.ddOn === p5.view, { from: p4.view, to: p5.view });

  await page.evaluate(() => { const b = document.querySelector('#sheet-root .demo-view[data-view="front"]'); if (b) b.click(); });
  await sleep(400);
  const p6 = await snap();
  check('点示范卡自带的视角按钮 → 同样锁定手动（停在正面）', p6.auto === false && p6.view === 'front' && p6.autoBtnOn === false, { view: p6.view, auto: p6.auto, hasFront: p6.view === 'front' });
  await page.screenshot({ path: path.join(SHOTS, 'v4140-desktop-manual.png') });

  /* 俯卧撑：发力点 = 胸大肌，协同 = 肱三头肌 */
  await page.goto(ROOT + '#ex/pushup-standard', { waitUntil: 'networkidle2' });
  await sleep(1300);
  const pu = await snap();
  check('俯卧撑：发力点 · 胸大肌 + 协同肌热区 + 8 个自动视角（含俯视）',
    /发力点 · 胸大肌/.test(pu.mainTag) && pu.mainN === 1 && pu.secN >= 1 && pu.auto === true && /\/8 · /.test(pu.pill) && pu.view === pu.onView, { main: pu.mainTag, sub: pu.subTag, pill: pu.pill });
  await page.evaluate(() => { const c = document.querySelector('#sheet-root .demo-card'); if (c) window.FitAnim.setViewIn(c, 'side'); });
  await sleep(200);
  const cardEl = await page.$('#sheet-root .demo-card');
  if (cardEl) await cardEl.screenshot({ path: path.join(SHOTS, 'v4140-pushup.png') });

  /* ============ E 讲解员：在线音源 + 引擎 ============ */
  await page.goto(ROOT + '#me', { waitUntil: 'networkidle2' });
  await sleep(900);
  const v0 = await page.evaluate(() => {
    const V = window.FitVoice;
    return {
      has: !!V, eng: V.engine(), label: V.engineLabel(),
      engines: V.engines().map((e) => e.id).join(','),
      provs: V.providers().map((p) => p.id).join(','),
      chips: Array.from(document.querySelectorAll('#view .voice-card [data-action="voice-engine"]')).map((b) => b.dataset.val + (b.classList.contains('active') ? '*' : '')).join(','),
      hint: (document.querySelector('#view .voice-card .mv-hint') || {}).textContent || '',
      roles: document.querySelectorAll('#view .voice-card .persona-card').length,
      personas: V.personae().map((p) => p.name).join('/')
    };
  });
  check('语音讲解卡：声音来源 3 档（自动 / 仅在线 / 系统语音），默认自动，在线音源百度 + 谷歌',
    v0.has && v0.eng === 'auto' && v0.engines === 'auto,online,system' && v0.provs === 'baidu,google' && v0.chips === 'auto*,online,system' && /自动（在线优先）/.test(v0.hint) && /当前讲解人：/.test(v0.hint) && v0.roles === 3 && v0.personas === '温柔女声/沉稳男声/元气助教',
    v0);
  check('三档讲解人说明写的是在线女声', /在线百度女声/.test(await page.evaluate(() => window.FitVoice.personae().map((p) => p.hint).join('|'))));

  await page.evaluate(() => { window.FitVoice.stop(); document.querySelector('#view .voice-card [data-action="voice-engine"][data-val="system"]').click(); });
  await sleep(500);
  const v1 = await page.evaluate(() => ({ eng: window.FitVoice.engine(), label: window.FitVoice.engineLabel(), ls: JSON.parse(localStorage.getItem('fitfree.v1:voice') || '{}').engine || '', hint: (document.querySelector('#view .voice-card .mv-hint') || {}).textContent || '', on: (document.querySelector('#view .voice-card [data-action="voice-engine"].active') || {}).dataset ? document.querySelector('#view .voice-card [data-action="voice-engine"].active').dataset.val : '' }));
  check('点「系统语音」→ 引擎切到 system 并写入本地存储，提示同步', v1.eng === 'system' && v1.label === '系统语音' && v1.ls === 'system' && /系统语音/.test(v1.hint) && v1.on === 'system', v1);

  /* ============ F 在线语音 + 逐字字幕 ============ */
  await page.evaluate(() => { window.FitVoice.stop(); document.querySelector('#view .voice-card [data-action="voice-engine"][data-val="auto"]').click(); });
  await sleep(1400);
  const sp = await page.evaluate(() => {
    const V = window.FitVoice;
    const s = V.speakable('屈肘下放 45°，建议配重 5 kg，做 3 组 × 8–12 次。');
    return { s, hasD: /45度/.test(s), hasKg: /5公斤/.test(s), hasMul: /乘/.test(s), raw: /°|kg|[×]/.test(s) };
  });
  check('读稿转读法：45°→45度、5 kg→5公斤、×→乘，朗读文本不含符号', sp.hasD && sp.hasKg && sp.hasMul && !sp.raw, sp.s);

  await page.evaluate(() => { window.FitVoice.stop(); window.__audioSrc.length = 0; try { document.getElementById('fit-voice-cap').classList.remove('show'); } catch (e) {} });
  await sleep(250);
  const said = await page.evaluate(() => window.FitVoice.say('发力的时候呼气'));
  const capText = '发力的时候呼气';
  let capSeen = null, capOn = null, capAllDone = null;
  for (let i = 0; i < 45; i++) {
    const c = await page.evaluate(() => {
      const el = document.getElementById('fit-voice-cap');
      return el ? {
        show: el.classList.contains('show'), text: (el.querySelector('.vc-txt') || {}).textContent || '', n: el.querySelectorAll('.vc-txt i').length,
        on: el.querySelectorAll('.vc-txt i.on').length, done: el.querySelectorAll('.vc-txt i.done').length, tag: (el.querySelector('.vc-tag') || {}).textContent || '',
        st: window.FitVoice.caption()
      } : null;
    });
    if (c && c.show && c.n) {
      if (!capSeen) capSeen = c;
      if (!capOn && (c.on > 0 || c.done > 0)) capOn = c;
      if (c.done >= c.n && c.n > 0) { capAllDone = c; break; }
    }
    await sleep(70);
  }
  const srcTried = await page.evaluate(() => window.__audioSrc.slice());
  check('在线语音优先：say() 返回 true，实际请求百度在线语音地址而不是系统 TTS', said === true && srcTried.some((u) => /fanyi\.baidu\.com\/gettts\?/.test(u)) && /lan=zh/.test(srcTried.join()) && /spd=/.test(srcTried.join()), { said, src: (srcTried[0] || '').slice(0, 90) });
  check('逐字字幕浮层出现：#fit-voice-cap.show + 讲解人小标签 + 逐字数与朗读文本一致（7 字）', !!capSeen && capSeen.show && capSeen.n === Array.from(capText).length && capSeen.text === capText && /温柔女声/.test(capSeen.tag), capSeen && { n: capSeen.n, text: capSeen.text, tag: capSeen.tag });
  check('字幕逐字点亮：出现 .on / .done 推进，播完后全部 .done', !!capOn && !!capAllDone && capAllDone.done === Array.from(capText).length, capOn && { on: capOn.on, done: capOn.done });
  await sleep(900);
  const capGone = await page.evaluate(() => { const el = document.getElementById('fit-voice-cap'); return el ? el.classList.contains('show') : false; });
  check('读完后字幕自动收起', capGone === false);

  /* ============ G 源码 + 移动端 ============ */
  check('源码：anim.js 含 heat-zone / demo-auto-btn / autoViews；voice.js 含百度 + 谷歌音源 / fit-voice-cap；css 含新样式',
    /heat-zone/.test(animSrc) && /demo-auto-btn/.test(animSrc) && /function autoViews/.test(animSrc) && /fanyi\.baidu\.com/.test(voiceSrc) && /translate\.google\.com/.test(voiceSrc) && /fit-voice-cap/.test(voiceSrc) && /\.heat-zone/.test(cssSrc) && /#fit-voice-cap\b/.test(cssSrc) && /\.demo-auto-btn/.test(cssSrc) && /\.demo-forcebar/.test(cssSrc));

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(ROOT + '#ex/dumbbell-curl', { waitUntil: 'networkidle2' });
  await sleep(1300);
  const mb = await page.evaluate(() => {
    const c = document.querySelector('#sheet-root .demo-card');
    const f = c && c.querySelector('.demo-forcebar');
    const tg = c && c.querySelector('.demo-focus-tag');
    const ab = c && c.querySelector('.demo-auto-btn');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      force: !!f && f.getBoundingClientRect().height > 20 && f.getBoundingClientRect().width <= 390,
      tag: !!tg && tg.getBoundingClientRect().width > 60,
      btn: !!ab && ab.getBoundingClientRect().right <= 390 + 1 && ab.getBoundingClientRect().width > 40,
      heat: c ? c.querySelectorAll('.heat-zone.main').length : 0
    };
  });
  check('移动端 390：无横向溢出，发力点标签 / 发力顺序条 / 自动视角按钮都在屏内', mb.overflow <= 0 && mb.force && mb.tag && mb.btn && mb.heat === 1, mb);
  const mc = await page.$('#sheet-root .demo-card');
  if (mc) await mc.screenshot({ path: path.join(SHOTS, 'v4140-mobile.png') });

  check('全程无脚本报错', errs.length === 0, errs.slice(0, 3));

  const pass = results.filter((r) => r.ok).length;
  console.log('\n===== v4.14.0 动态指导 5.0 + 自动视角 + 在线讲解员 / 逐字字幕：' + pass + '/' + results.length + ' 通过（失败 ' + (results.length - pass) + '）=====');
  await browser.close();
  process.exit(pass === results.length ? 0 : 1);
})();
