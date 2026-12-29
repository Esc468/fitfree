#!/usr/bin/env node
/* ============================================================
   自在练 FitFree · 一键发版 / 同步到 GitHub
   用法（在仓库根目录执行）：
     node scripts/release.mjs -m "更新说明"          站点资源有改动 → 自动递增补丁版本 + 缓存，提交并推送
     node scripts/release.mjs -m "更新说明" --minor   递增次版本号（x.Y.0）
     node scripts/release.mjs -m "更新说明" --major   递增主版本号（X.0.0）
     node scripts/release.mjs --sync -m "只同步文档"  不递增版本，仅提交并推送
     node scripts/release.mjs --dry-run ...           只预览，不写文件不提交

   做了什么：
   1. 检查 git 工作区；判断站点资源（index.html / css / js / icons / manifest）是否有改动
   2. 有改动时把版本号 +1（js/app.js 的 APP_VERSION、sw.js 的 VERSION、version.json 的 version），
      sw.js 的 CACHE 顺延（fitfree-shell-vN → vN+1），version.json 写入 build 日期与新更新说明
      （手机端更新推送与顶部更新浮条读的就是 version.json），README 里的版本引用同步替换
   3. git add -A → commit → 打 tag（仅递增版本时）→ push 到 GitHub
   4. 推送后 GitHub Actions 自动校验版本并部署 GitHub Pages（约 1 分钟），
      手机端 PWA 联网后轮询 version.json 发现版本变大即弹出更新提示并发送系统通知
   ============================================================ */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const has = (f) => argv.includes(f);
const opt = (f, d) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const note = opt('-m', opt('--message', ''));
const dry = has('--dry-run');
const syncOnly = has('--sync');
const level = has('--major') ? 'major' : has('--minor') ? 'minor' : 'patch';

const git = (args, inherit) => {
  const out = execFileSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });
  return inherit ? '' : String(out || '').trim();
};

const SHIPPED = /^(index\.html$|manifest\.webmanifest$|css\/|js\/|icons\/)/;
const p = (f) => path.join(ROOT, f);
const read = (f) => readFileSync(p(f), 'utf8');
const write = (f, s) => writeFileSync(p(f), s);

function bumpSemver(v, kind) {
  const parts = String(v).split('.').map((n) => parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  if (kind === 'major') { parts[0] += 1; parts[1] = 0; parts[2] = 0; }
  else if (kind === 'minor') { parts[1] += 1; parts[2] = 0; }
  else parts[2] += 1;
  return parts.join('.');
}

let branch = '';
try {
  branch = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  git(['rev-parse', '--verify', 'HEAD']);
} catch (e) {
  console.error('当前目录不是已提交的 git 仓库：' + ROOT);
  process.exit(1);
}

const statusRaw = execFileSync('git', ['-c', 'core.quotepath=false', 'status', '--porcelain'], { cwd: ROOT, encoding: 'utf8' });
const changed = statusRaw.split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^.* -> /, '').replace(/^"|"$/g, ''));
const shipped = changed.filter((f) => SHIPPED.test(f));

const appSrc = read('js/app.js');
const swSrc = read('sw.js');
const meta = JSON.parse(read('version.json'));
const curVer = (appSrc.match(/const APP_VERSION = '([^']+)'/) || [])[1];
const curCache = (swSrc.match(/const CACHE = '([^']+)'/) || [])[1];
const curNum = (swSrc.match(/const CACHE = 'fitfree-shell-v(\d+)'/) || [])[1];
if (!curVer || !curCache) { console.error('读不到当前版本号，请检查 js/app.js / sw.js'); process.exit(1); }

let nextVer = curVer;
let nextCache = curCache;
let bumped = false;

if (shipped.length && !syncOnly) {
  nextVer = bumpSemver(curVer, level);
  nextCache = 'fitfree-shell-v' + (Number(curNum) + 1);
  bumped = true;
  const today = new Date();
  const dateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const msg = note || ('v' + nextVer + ' 更新');

  if (!dry) {
    write('js/app.js', appSrc.replace(/const APP_VERSION = '[^']+';/, `const APP_VERSION = '${nextVer}';`));

    const s = swSrc
      .replace(/const CACHE = 'fitfree-shell-v\d+';/, `const CACHE = '${nextCache}';`)
      .replace(/const VERSION = '[^']+';/, `const VERSION = '${nextVer}';`);
    write('sw.js', s);

    const nextMeta = {
      version: nextVer,
      build: dateStr,
      cache: nextCache,
      notes: [msg, ...(Array.isArray(meta.notes) ? meta.notes : [])].slice(0, 4),
    };
    write('version.json', JSON.stringify(nextMeta, null, 2) + '\n');

    /* README 里的版本 / 缓存引用一并替换，避免文档与代码对不上 */
    let r = read('README.md');
    r = r.split(curVer).join(nextVer).split(curCache).join(nextCache);
    write('README.md', r);
  }

  console.log(`↑ 版本 ${curVer} → ${nextVer}，缓存 ${curCache} → ${nextCache}`);
  console.log(`  更新说明（手机端推送取第 1 条）：${msg}`);
} else if (shipped.length && syncOnly) {
  console.log('! 传了 --sync 但站点资源有改动：本次不递增版本（GitHub Actions 的版本校验会拦截，请去掉 --sync）');
} else if (!changed.length) {
  console.log('没有需要提交的改动。');
  process.exit(0);
} else {
  console.log(`本次只改动文档 / 测试 / 脚本（${changed.length} 个文件），无需递增版本。`);
}

if (dry) {
  console.log('--dry-run：未提交、未推送。改动文件：\n  ' + changed.join('\n  '));
  process.exit(0);
}

const commitMsg = bumped ? `release: v${nextVer} — ${note || '更新'}` : `sync: ${note || '同步更新'}`;
git(['add', '-A']);
git(['commit', '-m', commitMsg], true);
if (bumped) {
  const tag = 'v' + nextVer;
  try { git(['tag', '-a', tag, '-m', `${tag} ${note || ''}`.trim()]); } catch (e) { /* tag 已存在则跳过 */ }
}
console.log('\n→ 推送到 GitHub …');
git(['push', 'origin', 'HEAD'], true);
if (bumped) { try { git(['push', 'origin', '--tags'], true); } catch (e) { console.log('（tag 推送失败，可忽略）'); } }

const remote = git(['remote', 'get-url', 'origin']);
const m = remote.match(/github\.com[:/]([^/]+)\/([^/.]+)(?:\.git)?/i);
const pagesUrl = m ? `https://${m[1].toLowerCase()}.github.io/${m[2]}/` : '';
console.log('\n================ 发布完成 ================');
console.log('提交：' + git(['log', '-1', '--pretty=%h %s']));
console.log('仓库：' + (m ? `https://github.com/${m[1]}/${m[2]}` : remote));
if (pagesUrl) {
  console.log('GitHub Pages 镜像（Actions 自动部署，约 1 分钟生效）：' + pagesUrl);
  console.log('Actions 运行记录：' + (m ? `https://github.com/${m[1]}/${m[2]}/actions` : ''));
}
if (bumped) {
  console.log(`手机端：已安装 / 打开过在线版的 PWA 会在下次打开、回到前台、恢复联网或 20 分钟内检查到 v${nextVer}，弹出更新浮条并发送系统通知。`);
  console.log('提示：带云服务的线上主站（WorkBuddy 发布）需在 WorkBuddy 侧重新发布同一目录才会同步到最新代码。');
}
