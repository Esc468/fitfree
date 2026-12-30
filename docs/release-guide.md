# GitHub Pages 与一键发版使用说明

> 适用仓库：<https://github.com/Esc468/fitfree>（公开，默认分支 `main`）
> 这份说明讲清楚三件事：**一份源码如何同时出现在两个线上入口**、**日常怎么用一条命令发版**、**手机端如何收到更新推送**，以及出问题时怎么排查。

---

## 1. 一份源码，三个使用入口

| 入口 | 地址 | 内容来源 | 云服务（登录 / 云同步 / 身体打卡 / AI 饮食建议） | 如何更新 |
| --- | --- | --- | --- | --- |
| **线上主站** | <https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM> | WorkBuddy 发布（同一目录 `fitfree/`） | ✅ 可用 | 在 WorkBuddy 侧**重新发布同一目录** |
| **GitHub Pages 镜像** | <https://esc468.github.io/fitfree/> | GitHub 仓库 `main` 分支根目录 | ⛔ 自动停用（页面显示「本地离线版」） | `git push` 后 Actions **自动部署**，约 1 分钟 |
| 本地 / APK / exe | — | 本地文件 / 安装包 | ⛔ 自动停用 | 重新打包安装；或联网检测到线上新版后「下载新版」/「打开在线版」（v2.8.0+，见 §5） |

- 云能力开关在 `js/cloud.js`：只有**正式发布域名**（或测试桩 `window.__FIT_CLOUD_TEST__ === true`）才启用；其他来源（`file://`、`127.0.0.1` 本地预览、GitHub Pages 镜像、APK / exe 的 `file:///android_asset`）自动停用，且**不会发出任何云端请求**，界面显示「游客模式 · 本地离线版」。
- 除云能力外，镜像上的所有功能（跟练、动作教学、饮食搭配、本地记录、**热更新与更新推送**）都可用——因为镜像读的是同一份 `version.json` 与 `sw.js`。
- 仓库根目录就是站点源码（`index.html` / `manifest.webmanifest` / `sw.js` / `version.json` / `css/` / `js/` / `icons/`），其余都是资料目录（`tests/`、`docs/`、`scripts/`、`android/`、`desktop/`、`media/`、`dist/`），不需要任何构建步骤。

---

## 2. 一次性准备（新机器 / 新成员）

1. 安装 **Git** 与 **Node.js 18+**（Actions 用 Node 22；`node --version` 确认）。
2. 克隆仓库并进入根目录：

   ```bash
   git clone https://github.com/Esc468/fitfree.git
   cd fitfree
   ```

3. 配置可推送的 GitHub 凭据：HTTPS 用系统凭据管理器 / PAT（需 `repo` 权限），或改用 SSH。
4. 本地自检（应输出「全部校验通过 ✓」）：

   ```bash
   node scripts/verify-version.mjs
   ```

5. 本地预览（云能力在本地自动停用，属正常现象）：

   ```bash
   python -m http.server 8080
   # 浏览器打开 http://127.0.0.1:8080/index.html
   ```

6. GitHub Pages 只需设置一次：仓库 **Settings → Pages → Build and deployment → Source = GitHub Actions**（已配置好，无需再改）。发布地址由工作流 `pages.yml` 产出。

---

## 3. 日常发版：一条命令

```bash
# 在仓库根目录（改了代码之后）
node scripts/release.mjs -m "这次更新的一句话说明"
```

脚本按顺序做这些事：

1. 读取 `git status`，判断改动里有没有**站点资源**（`index.html`、`manifest.webmanifest`、`css/`、`js/`、`icons/`）。
2. **有站点资源改动**时自动升版：
   - 版本号 +1（默认补丁版本：`4.0.0 → 4.0.1`；`--minor` → `4.1.0`；`--major` → `4.0.0`；v3.0.0 由 2.9.0 经 `--major` 升来）；
   - 三处同步改写：`js/app.js` 的 `APP_VERSION`、`sw.js` 的 `VERSION`、`version.json` 的 `version`；
   - `sw.js` 的 `CACHE` 顺延（当前为 `fitfree-shell-v21 → v22`），`version.json` 的 `cache` 同步；
   - `version.json` 写入当天 `build` 日期，`notes` 前插 `-m` 的文字（最多保留 4 条，**第 1 条就是手机端更新通知与更新浮条展示的要点**）；
   - `README.md` 里的旧版本号 / 旧缓存名全局替换为新值。
3. **没有站点资源改动**（只改了 README / docs / tests / scripts / 工作流）：只提示「无需递增版本」，照常提交推送。
4. `git add -A` → `git commit`（`release: vX.Y.Z — 说明` 或 `sync: 说明`）→ 递增时打 tag `vX.Y.Z` → `git push origin HEAD`（含 tag）。

### 参数

| 参数 | 作用 |
| --- | --- |
| `-m "说明"`（或 `--message "说明"`） | 更新说明：写入 `version.json` 的 `notes[0]`、commit 标题与 tag 注释；不传时为 `vX 更新` |
| `--minor` | 次版本 +1（新增功能，如 `3.3.1 → 4.0.0`） |
| `--major` | 主版本 +1（大改，如 `2.9.0 → 3.0.0`） |
| `--sync` | 强制「只同步、不升版」；若此时还有站点资源改动，脚本只提示不升版但仍会提交推送，随后会被 Actions 的版本守卫拦下——**有站点改动时不要加 `--sync`** |
| `--dry-run` | 只预览：打印会不会升版、升到多少、改动了哪些文件；不写文件、不提交、不推送 |

### 常用示例

```bash
# 1) 改了 js / css / 页面，且有新功能 → 次版本 +1
node scripts/release.mjs --minor -m "首页新增游客模式与用户登录入口，首页按钮扩展"

# 2) 修了一个小 bug → 默认补丁版本 +1
node scripts/release.mjs -m "修复锁屏回来后训练计时偶尔跳秒"

# 3) 只改了文档 / 测试 / 脚本 → 不升版，只提交推送
node scripts/release.mjs -m "补充 GitHub Pages 与一键发版使用说明"

# 4) 先看看会发生什么（什么都不改）
node scripts/release.mjs --dry-run --minor -m "预览"
```

> `-m` 的写法：一句话说清**用户能感知的变化**、控制在 40 字以内——手机上弹出的系统通知正文就是它。

---

## 4. 推送之后：GitHub Pages 自动部署

`git push` 到 `main` 即触发 `.github/workflows/pages.yml`（也可在 Actions 页手动 **Run workflow**）：

| 阶段 | 做什么 |
| --- | --- |
| job **verify**（版本一致性校验） | `checkout` 拉取最近 2 个提交 → Node 22 → `node --check js/*.js sw.js scripts/*.mjs` 语法检查 → `node scripts/verify-version.mjs` |
| job **deploy**（部署 GitHub Pages） | `configure-pages` → `upload-pages-artifact`（上传仓库根目录）→ `deploy-pages`，约 1 分钟生效 |

- 运行记录：<https://github.com/Esc468/fitfree/actions> ；失败时点进对应的 run，看是 verify 还是 deploy 步骤报错。
- 工作流里的官方 Action 必须保持这些主版本（适配 Node 24 运行时，旧版会出现 `Found 0 artifact(s)`）：`checkout@v7`、`setup-node@v7`、`configure-pages@v6`、`upload-pages-artifact@v5`、`deploy-pages@v5`。

### CI 的版本守卫（`scripts/verify-version.mjs`）

| 检查项 | 规则 |
| --- | --- |
| 版本一致 | `js/app.js` 的 `APP_VERSION` = `sw.js` 的 `VERSION` = `version.json` 的 `version` |
| 缓存一致 | `sw.js` 的 `CACHE` = `version.json` 的 `cache` |
| 更新说明 | `version.json` 的 `notes` 必须是非空数组 |
| 预缓存清单 | `sw.js` 的 `ASSETS` 里列出的文件必须真实存在（改动了清单才需要管） |
| 页面引用 | `index.html` 引用的本地 css / js / 图标必须真实存在 |
| **改动必须升版** | 与上一版相比只要改了站点资源，`CACHE` 名必须递增、`VERSION` 必须变化 |

「与上一版相比」的取法：工作区有未提交改动时按 **工作区 vs HEAD** 比对（本地跑也会拦）；工作区干净时按 **HEAD vs HEAD^** 比对（CI 里就是刚推上来的那次提交）。因此**手动改完代码不升版直接推会被 Actions 拦下**，镜像不会更新——请始终用 `release.mjs` 发版。

只改了文档 / 测试 / 脚本时无需升版：`git add -A && git commit && git push` 即可，Actions 仍会做语法检查并刷新镜像，但不会打扰手机端用户。

---

## 5. 手机端如何收到更新推送

前提：手机打开 / 安装的是两个线上地址之一（主站或镜像）。更新检测只看线上 `version.json` 与 `sw.js`：

1. 发版推送、Actions 部署完成 → 线上 `version.json` 的 `version` 变大，`sw.js` 的缓存名 +1。
2. 手机端在这些时机检查更新：**启动 1.2 秒后**、**回到前台**（间隔 ≥ 10 分钟）、**断网恢复联网**、**每 20 分钟**、以及「我的 → 检查更新」。
3. 发现线上版本更大：
   - 顶部弹出浮条「发现新版本 vX · 立即更新」；
   - 若已在「我的 → 版本与热更新」开启**新版本推送**并授权通知 → 同时发一条系统通知「自在练有新版本 vX」（正文取 `version.json` 的 `notes[0]`，带「立即更新 / 稍后提醒」两个按钮）。
4. 点「立即更新」或通知本体：新 Service Worker 激活、清理旧缓存、页面自动刷新一次 → 升级完成。**不需要重新安装 APK、不需要重新扫码、也不需要连接电脑。**
5. 免操作：应用切到后台时若已发现新版会静默应用；启动 10 秒内仍检测到待更新版本会自动应用一次（60 秒防循环）。
6. 推送开关存在 `localStorage['fitfree.v1:updatePush']`；版本卡里的「测试通知」按钮可确认手机通知栏是否放行（未授权 / 被系统拦截时显示「已开启（未送达）」）。

注意：

- 镜像同样支持热更新与更新推送；但登录 / 云同步 / 身体打卡只在主站可用。
- `version.json` 内容异常或断网时不会误报「已是最新版本」，会明确提示检查失败或等联网后自动重试。

### 本地离线版（APK / exe）如何同步线上新版（v2.8.0+）

APK / exe 没有可用的 Service Worker，不能热更新，但联网时会自动检查线上新版：

1. 启动 1.2 秒后、恢复联网、回到前台以及「我的 → 版本与更新 → 检查更新」时，读取 **GitHub Pages 镜像的 `version.json`**（<https://esc468.github.io/fitfree/version.json>，带 CORS，不携带任何账号数据；APK 为 `file://` 页面、exe 由启动器注入 `window.__FITFREE_LOCAL_BUILD__='exe'` 标记来识别为本地版）。
2. 线上版本比本机新 → 顶部浮条「发现线上新版本 vX · 下载新版」+「我的 → 版本与更新」显示更新说明与按钮：
   - **下载新版**：打开 GitHub Releases 最新安装包（APK → `FitFree.apk`，exe → `FitFree.exe`），覆盖安装即可，本机训练记录保留；
   - **打开在线版**：直达线上主站（始终最新，登录后手机与电脑云同步）。
3. 点浮条上的关闭 → 同一版本不再弹浮条（`localStorage['fitfree.v1:localUpdateDismissed']`），版本卡里仍可下载；线上版本号再变大时会重新提示。
4. 断网 / 版本文件异常时明确提示，不会误报「已是最新版本」；线上主站与镜像（有 SW）仍走热更新，不受这条逻辑影响。
5. 注意：本地版与在线版是不同来源，**数据不互通**（本地记录只在本机）；想跨设备同步请用主站登录账号。

---

## 6. 同步到线上主站（含云服务）

- 主站与镜像用同一份目录 `fitfree/`；云服务（登录、云同步、身体打卡、AI 饮食建议）只在主站域名生效，所以主站要**单独重新发布**一次才会拿到新代码。
- 步骤：在 WorkBuddy 里对 `fitfree/` 目录重新发布（沿用同一应用，链接不变：<https://zizailian-fitness.app.workbuddy.host/?sharecode=NQXYNZXRKM>）→ 用带 `sharecode` 的链接打开确认页脚版本号 `vX.Y.Z` 与 SW 缓存名（DevTools → Application → Cache Storage）。
- 推荐顺序：先 `release.mjs` 推到 GitHub → 等 Actions 通过（镜像生效）→ 再重新发布主站。

---

## 7. 不用脚本时的手动做法（不推荐，仅应急）

改完代码后手动同步 4 处，缺一处 CI 会失败：

```js
// js/app.js
const APP_VERSION = '4.0.0';

// sw.js
const CACHE = 'fitfree-shell-v21';   // 每次改站点资源 +1
const VERSION = '4.0.0';

// version.json
{ "version": "4.0.0", "build": "2026-12-30", "cache": "fitfree-shell-v21", "notes": ["更新要点"] }
```

然后 `git add -A && git commit -m "release: v3.2.0 — 说明" && git tag v3.2.0 && git push origin HEAD --tags`，并确认 Actions 通过。新增 / 删除静态文件时还要同步 `sw.js` 的 `ASSETS` 清单。

---

## 8. 回滚 / 撤下某次发版

- **推荐**：`git revert <commit>` 撤销那次改动，再跑 `node scripts/release.mjs -m "回滚xx"` 生成一个更大的版本号——手机端会把它当成一次正常更新，「升级」回滚后的内容。
- 不要强推历史回退：手机端只认版本号变大，旧版本号不会触发降级更新，已装的客户端会一直停在旧缓存上。
- 查看历史版本：`git tag -l`、`git log --oneline`。

---

## 9. 故障排查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| Actions 的 verify 报「版本号不一致 / 缓存版本没有递增 / 应用版本仍是…」 | 改了站点资源但没升版，或手动改漏了某处 | 本地执行 `node scripts/release.mjs -m "说明"` 重新提交推送；或按第 7 节补齐 4 处 |
| verify 报「ASSETS 里有不存在的文件 / index.html 引用了不存在的文件」 | 新增或删除了文件，没同步清单 / 引用 | 新增文件加入 `sw.js` 的 `ASSETS`；删除文件从清单移除并改掉页面引用 |
| deploy 报 `Found 0 artifact(s)` 或 `Multiple artifacts named github-pages` | 官方 Action 版本太旧（不兼容 Node 24），或对同一 run 反复 rerun 累积了同名 artifact | 保持第 4 节列出的 Action 主版本；失败后重新 push 产生新的 run，不要反复 rerun |
| `git push` 报 `CONNECT tunnel failed, response 502` 等网络 / 代理错误 | 本机网络抖动 | 重试即可；若本地已 commit，`git push origin HEAD --tags` 补推 |
| 手机没收到更新提示 | 没升版 / Actions 未完成 / 手机未刷新 / 推送开关没开或通知未授权 / 用的是本地版或 APK | 看 Actions 是否全绿；看线上 `version.json` 的 `version`；手机打开「我的 → 检查更新」；开启「新版本推送」并点「测试通知」 |
| 改了文件但线上没变化 | 没升版被拦截，或浏览器 / Service Worker 还在用旧缓存 | 确认 Actions 通过；应用会自动热更新，仍不行就点「我的 → 检查更新」或强制刷新 |
| 本地预览时登录 / 同步 / 打卡不可用 | 设计如此：非正式域名云能力自动停用 | 到主站域名测试；本地调试可用 `window.__FIT_CLOUD_TEST__ = true` 测试桩 |
| 手机一直显示「已开启（未送达）」 | 系统拦截了通知 | 检查系统通知权限与电池优化；应用内浮条与「检查更新」仍可用 |
| 本地 `node scripts/verify-version.mjs` 失败但还没想发版 | 工作区有站点资源改动但未升版（守卫按「工作区 vs HEAD」比对） | 正常现象：发版时跑 `release.mjs` 升版即可；只想提交文档时不受影响 |

---

## 10. 发版前检查清单

- [ ] 本地回归通过（脚本在 `tests/`，说明见 `tests/README.md`；`node --check js/app.js` 无语法错误）
- [ ] 新增 / 删除静态文件时已更新 `sw.js` 的 `ASSETS`（当前 22 项）
- [ ] `-m` 文案是用户视角的一句话（≤ 40 字）
- [ ] `node scripts/release.mjs --minor -m "…"`（按需加 `--minor` / `--major`）输出成功（版本 / 缓存已自动递增，tag 已推）
- [ ] GitHub Actions 的 verify 与 deploy 均通过（约 1 分钟）
- [ ] 需要时在 WorkBuddy 侧重新发布主站，并打开带 `sharecode` 的链接核对页脚版本号
- [ ] 手机打开线上版确认新功能、收到更新浮条 / 系统通知
- [ ] 需要离线包时重新构建 APK / exe（见 `android/README.md`、`desktop/README.md`）

---

## 11. 相关文件速查

| 文件 | 作用 |
| --- | --- |
| `scripts/release.mjs` | 一键发版 / 同步：递增版本与缓存、写更新说明、提交、打 tag、推送 |
| `scripts/verify-version.mjs` | 版本一致性 / 缓存递增守卫（本地与 GitHub Actions 共用） |
| `.github/workflows/pages.yml` | CI：语法检查 + 版本守卫 + 自动部署 GitHub Pages |
| `version.json` | 线上版本清单（`version` / `build` / `cache` / `notes`），热更新检测与推送文案的唯一来源 |
| `sw.js` | Service Worker：`CACHE` / `VERSION` / `ASSETS` 预缓存清单、离线回退、更新指令、通知点击 |
| `js/app.js` | 应用主体；`APP_VERSION` 与 `version.json` 保持一致 |
| `tests/` | 回归与端到端脚本（`tests/README.md`） |
| `android/`、`desktop/` | APK 与 Windows 启动器工程（离线包构建说明各见其 `README.md`） |
| `dist/FitFree.apk` | 已构建好的 Android 安装包 |

---

## 12. 安装包上传到 GitHub Releases（软件本体）

源码在仓库根目录，**安装包（软件本体）随每次发版挂到 GitHub Releases**，手机与 PC 下载同一个版本页：

- 发布页：<https://github.com/Esc468/fitfree/releases/latest>
- 安卓安装包：<https://github.com/Esc468/fitfree/releases/latest/download/FitFree.apk>
- Windows 启动器：<https://github.com/Esc468/fitfree/releases/latest/download/FitFree.exe>（约 40MB，单文件，双击即用）

> 「下载新版」按钮走的就是上面两条 `releases/latest/download/…` 固定链接，所以只要把资产挂到**最新** Release，旧版 APK / exe 也能一键找到新包。

发版后上传步骤（tag `vX.Y.Z` 已由 `release.mjs` 推送）：

1. 重新构建安装包：APK 用 `apk-build/build.sh`（或工作区 `build-sites.sh`，产物替换 `dist/FitFree.apk` 并提交），exe 用 `desktop/` 下 `python -m PyInstaller FitFree.spec --noconfirm`。
2. 打开 <https://github.com/Esc468/fitfree/releases/new>，Tag 选刚推的 `vX.Y.Z`，标题写 `自在练 FitFree vX.Y.Z`，正文填 `version.json` 里的 `notes`。
3. 把 `FitFree.apk` 与 `FitFree.exe` 拖进附件区（文件名保持原样，大小写一致），点 **Publish release**。
4. 自检：`https://github.com/Esc468/fitfree/releases/latest/download/FitFree.apk` 能直接下载；本地版「我的 → 检查更新」能发现新版本号。
5. 若某次不想升版本号、只补传附件，在该 tag 的 Release 上点 **Edit → 上传附件 → Update release** 即可（`releases/latest` 始终指向最新 tag）。

发布顺序建议：`release.mjs` 推送 → Actions 通过（镜像已生效）→ 构建并上传 APK / exe 到 Release → 重新发布主站 → 用线上版与本地版各点一次「检查更新」确认。
