# 测试脚本

这些是自在练 FitFree 开发过程中使用的自动化检查脚本（Node.js + Puppeteer，无其他依赖）。
脚本最初写在开发机的临时目录，为了方便复现一并收进仓库；其中部分路径指向开发机，运行前按下面说明调整即可。

| 脚本 | 检查内容 | 运行前提 |
| --- | --- | --- |
| `test.js` | 主流程回归（80 项断言：首屏、导航、动作、跟练、记录等） | `file://` 直接打开仓库根目录的 `index.html` |
| `demo-test.js` / `demo-all.js` | 49 个动作的动态示范、多角度投影渲染 | 仓库根目录起静态服务 `python -m http.server 8089` |
| `v23-test.js` | 多角度视角 / 语音 / 办公室轻练 | 同上 |
| `mobile-check.js` | 390px 手机端布局与溢出 | 同上 |
| `new-features.js` | 音乐 / 更新浮条 / 推送 / 版本卡（含版本号断言，发版后需同步改） | 同上 |
| `diet-push-test.js` | 饮食页与推送卡片 | 同上 |
| `sw-check.js` | Service Worker 预缓存清单 / 缓存名 / 离线打开 | 同上（断言当前缓存名 `fitfree-shell-vN`） |
| `anim-check.js` | 动画数据完整性（0 报错） | 直接读 `js/` 下源码 |
| `push-sw-test.js` / `push-v24-test.js` | 新版本系统通知与通知点击回执 | 本地静态服务 + 桩 |
| `live-new.js` / `live-diet.js` / `live-check.js` | 线上发布后的冒烟（版本号、缓存、饮食页、无 4xx） | 线上地址可访问 |
| `pages-check.js` | GitHub Pages 镜像冒烟：SW 缓存 `fitfree-shell-vN`、版本号、镜像下云能力自动停用、模拟 `version.json` 升版后更新浮条 + 系统通知（`showNotification`）触发 | 镜像地址 <https://esc468.github.io/fitfree/> 可访问 |
| `cloud-e2e.js` | 云服务端到端：真实邮箱验证码登录 → 档案/记录同步 → AI 建议 → RLS 隔离 | 线上发布地址 + 临时邮箱（Guerrilla Mail） |
| `blog-local-test.js` | 本地（云停用）游客模式：无打卡入口、无失败请求 | 本地 8089 静态服务 |
| `home-mode-test.js` | 首页「游客模式 / 用户登录」：选择卡、游客状态条（持久化 / 重新选择）、登录后账号卡（同步状态 / 打卡摘要 / 今日打卡 / 身体变化 / 我的主页）、退出回游客、本地离线版形态（用请求拦截把 `js/cloud.js` 换成桩，不联网） | 本地 8089 静态服务 |
| `blog-e2e.js` | 线上游客模式 + 登录后身体打卡 / 变化曲线 / 删除 / 重登恢复 | 线上发布地址 + 临时邮箱 |
| `local-update-test.js` | 本地离线版（APK / exe 形态）检查线上新版：启动自动检查、浮条与版本卡、按平台给下载链接、稍后提醒持久化、已是最新 / 断网 / 异常，以及线上形态不受影响 | 本地 8089 静态服务（用 `__FITFREE_LOCAL_BUILD__` 模拟 exe / apk） |
| `apk-check.js` | APK 内嵌离线站点的冒烟 | 解包后的 APK assets（改脚本里的路径） |
| `exe-check-8092.js` | Windows 启动器本地站点冒烟 | 先运行 `FitFree.exe --port 8092 --no-browser --no-qr` |

说明：
- 回归脚本里的 `BASE` 默认指向 `http://127.0.0.1:8089/index.html`，`test.js` 的 `URL` 指向 `file:///…/fitfree/index.html`，请按本机路径修改。
- `new-features.js`、`sw-check.js`、`live-*.js` 里有对当前版本号 / 缓存名的断言，发版（`node scripts/release.mjs`）后如断言失败，按新版本号更新断言即可。
- 线上 e2e（`cloud-e2e.js` / `blog-e2e.js`）每次运行都会用临时邮箱注册一个新账号并写入测试数据，属于真实云端调用。
