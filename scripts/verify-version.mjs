#!/usr/bin/env node
/* ============================================================
   自在练 FitFree · 版本校验脚本（GitHub Actions 与本地共用）
   校验三件事：
   1) 版本号一致：js/app.js 的 APP_VERSION = sw.js 的 VERSION = version.json 的 version
      且 sw.js 的 CACHE = version.json 的 cache
   2) 清单完整：sw.js 的 ASSETS 预缓存文件、index.html 引用的本地资源都存在
   3) 更新约束：与上一次提交相比，只要改动了站点资源（index.html / css / js / icons /
      manifest），就必须同时递增 sw.js 的缓存名与应用版本，否则手机端会继续用旧缓存、
      不会弹出更新提示与推送 —— 这一步直接在 CI 里拦下来
   ============================================================ */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let failed = false;
const fail = (msg) => { failed = true; console.error('✗ ' + msg); };
const ok = (msg) => console.log('✓ ' + msg);

const read = (p) => readFileSync(path.join(ROOT, p), 'utf8');
const appSrc = read('js/app.js');
const swSrc = read('sw.js');
const htmlSrc = read('index.html');
let meta;
try { meta = JSON.parse(read('version.json')); } catch (e) { fail('version.json 不是合法的 JSON：' + e.message); }

const pick = (src, re) => { const m = src.match(re); return m ? m[1] : null; };
const APP_VERSION = pick(appSrc, /const APP_VERSION = '([^']+)'/);
const SW_VERSION = pick(swSrc, /const VERSION = '([^']+)'/);
const SW_CACHE = pick(swSrc, /const CACHE = '([^']+)'/);
const CACHE_NUM = pick(swSrc, /const CACHE = 'fitfree-shell-v(\d+)'/);

if (meta) {
  if (!APP_VERSION || APP_VERSION !== SW_VERSION || APP_VERSION !== meta.version) {
    fail(`版本号不一致：js/app.js=${APP_VERSION} / sw.js=${SW_VERSION} / version.json=${meta.version}`);
  } else ok(`版本号一致：${APP_VERSION}`);

  if (!SW_CACHE || SW_CACHE !== meta.cache) {
    fail(`缓存名不一致：sw.js=${SW_CACHE} / version.json=${meta.cache}`);
  } else ok(`缓存名一致：${SW_CACHE}（v${CACHE_NUM}）`);

  if (!Array.isArray(meta.notes) || !meta.notes.length) fail('version.json 缺少 notes：手机端更新推送需要更新要点');
  else ok(`更新说明 ${meta.notes.length} 条（推送文案取第 1 条）`);
}

/* sw.js 预缓存清单里的文件必须都真实存在 */
const assetsBlock = swSrc.match(/const ASSETS = \[([\s\S]*?)\];/);
if (!assetsBlock) fail('sw.js 缺少 ASSETS 预缓存清单');
else {
  const list = [...assetsBlock[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((p) => p !== './');
  const missing = list.filter((p) => !existsSync(path.join(ROOT, p.replace(/^\.\//, ''))));
  if (missing.length) fail('sw.js ASSETS 里有不存在的文件：' + missing.join(', '));
  else ok(`sw.js 预缓存清单完整（${list.length} 项）`);
}

/* index.html 引用的本地资源必须存在 */
const refs = [...htmlSrc.matchAll(/(?:src|href)="(?!https?:|data:|#|\/\/)([^"]+)"/g)]
  .map((m) => m[1].split('?')[0])
  .filter(Boolean);
const missingRefs = refs.filter((p) => !existsSync(path.join(ROOT, p.replace(/^\.\//, ''))));
if (missingRefs.length) fail('index.html 引用了不存在的文件：' + missingRefs.join(', '));
else ok(`index.html 引用资源完整（${refs.length} 项）`);

/* 与基准版本对比：改了站点资源就必须递增缓存与版本
   工作区有未提交改动时：当前文件 vs HEAD；干净时：HEAD vs 上一次提交（CI 里即刚推送的这一次提交） */
const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch { return ''; }
};
const checkBump = (changed, prevSw, label) => {
  const shipped = changed.filter((f) => /^(index\.html$|manifest\.webmanifest$|css\/|js\/|icons\/)/.test(f));
  if (!shipped.length) { ok(`${label}：只涉及文档 / 测试 / 脚本，无需递增版本（不会触发手机端更新通知）`); return; }
  const prevCache = prevSw.match(/const CACHE = 'fitfree-shell-v(\d+)'/);
  const prevVer = prevSw.match(/const VERSION = '([^']+)'/);
  if (!prevCache || Number(CACHE_NUM) <= Number(prevCache[1])) {
    fail(`${label}：站点资源有改动（${shipped.slice(0, 4).join(', ')}${shipped.length > 4 ? ' 等 ' + shipped.length + ' 个' : ''}），`
      + `但 sw.js 的缓存版本没有递增（旧 v${prevCache ? prevCache[1] : '?'} → 新 v${CACHE_NUM}）：手机端会继续用旧缓存，收不到更新`);
  } else ok(`${label}：站点资源变更 ${shipped.length} 个，缓存已递增 v${prevCache[1]} → v${CACHE_NUM}`);
  if (!prevVer || prevVer[1] === APP_VERSION) {
    fail(`${label}：站点资源有改动，但应用版本仍是 ${APP_VERSION}：手机端不会弹出更新提示与系统通知`);
  } else ok(`${label}：应用版本已递增 ${prevVer[1]} → ${APP_VERSION}`);
};
const dirty = git(['status', '--porcelain']) !== '';
if (dirty) {
  const changed = [
    ...git(['diff', '--name-only', 'HEAD']).split('\n'),
    ...git(['ls-files', '--others', '--exclude-standard']).split('\n'),
  ].filter(Boolean);
  checkBump(changed, git(['show', 'HEAD:sw.js']), '工作区未提交改动');
} else if (git(['rev-parse', '--verify', '--quiet', 'HEAD^']) !== '') {
  checkBump(git(['diff', '--name-only', 'HEAD^', 'HEAD']).split('\n').filter(Boolean), git(['show', 'HEAD^:sw.js']), '最近一次提交');
} else {
  ok('首次提交，跳过变更对比');
}

if (failed) {
  console.error('\n版本校验未通过。修复方式：改动站点资源后运行 node scripts/release.mjs -m "更新说明"，');
  console.error('脚本会自动递增版本号、sw.js 缓存（vN+1）与 version.json 更新说明，然后提交并推送。');
  process.exit(1);
}
console.log('\n全部校验通过 ✓');
