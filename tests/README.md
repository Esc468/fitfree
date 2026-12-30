# 测试脚本

这些是自在练 FitFree 开发过程中使用的自动化检查脚本（Node.js + Puppeteer，无其他依赖）。
脚本最初写在开发机的临时目录，为了方便复现一并收进仓库；其中部分路径指向开发机，运行前按下面说明调整即可。

| 脚本 | 检查内容 | 运行前提 |
| --- | --- | --- |
| `test.js` | 主流程回归（80 项断言：首屏、导航、动作、跟练、记录等） | `file://` 直接打开仓库根目录的 `index.html` |
| `demo-test.js` / `demo-all.js` | 75 个动作（含 16 个哑铃、10 个拉力绳动作）的动态示范、多角度投影渲染 | 仓库根目录起静态服务 `python -m http.server 8089` |
| `v23-test.js` | 9 视角（含后侧 / 斜俯）与讲解 / 语音 / 办公室轻练 | 同上 |
| `v30-test.js` | v3.0.0 总验收：75 动作 / 11 课程数据、器械筛选、5 种讲解稿、三位讲解人普通话语音、主页选择（无器材 / 哑铃 / 拉力绳）、使用动态讲解、配重与幅度标识 | 同上（`FIT_BASE` 可覆盖地址） |
| `theme-test.js` | v3.1 配色模板：六套主题（活力绿 / 动力蓝 / 护眼色 / 少女粉 / 日光色 / 夜光色）切换、`data-theme` / `--accent` / `--bg` / `theme-color` / 本机存档 / 刷新保持 / 浅色下示范卡与提示条对比度 | 同上（`FIT_BASE` 可覆盖地址） |
| `v330-test.js` | v3.3 新功能：28 哑铃动作 / 15 课程、自选套餐（一天 1–4 练、每周 1–7 天）、AI 陪练初/中/高档、高清大字与投屏心跳/ACK/重发/换码隔离 | 本地 8089 静态服务（`FIT_BASE` 可覆盖） |
| `v400-test.js` | v4.0 体感健身：5 个项目规则计数（深蹲 / 开合跳 / 拳击 / 高抬腿 / 侧平举扫频标准姿态）、17 点姿态与镜像、体感页与 4 种方式切换、节奏点按完整流程与最佳成绩存档、姿态注入、角色示范、摄像头权限被拒降级提示、手机体感、390px 移动端布局 | 本地静态服务（`FIT_BASE` 可覆盖） |
| `tv-cast-test.js` | v3.2 电视投影与网络优化：二维码矩阵 / SVG、我的页投屏卡与网络卡、省流模式、电视大屏模式与遥控器按键、扫码送屏弹层、双窗口投屏码实时同步、统计脚本去重与 SW cache-first / 超时 / 分批预缓存 | 同上（`FIT_BASE` 可覆盖地址） |
| `music-ctl-test.js` | 新伴奏（燃脂 / 力量）与 6 风格目录、主题自动匹配、出拍；Media Session 媒体键（播放·暂停 / 换风格 / 快退快进）与键盘快捷键（空格 / M / [ ]） | 同上（不依赖真实媒体键，用桩校验 handler） |
| `zh-voice-test.js` | 语音只讲中文：`zhOnly` 清洗（Y/T/W 字形、HIIT/APP/AI 等缩写、其它英文不读）、只有外语语音时不朗读、整段讲解与视角切换播报均为中文 | 同上（stub TTS） |
| `account-access-test.js` | 登录面板四渠道（邮箱 / 手机 / QQ 号→QQ 邮箱 / 微信）、表单校验、匿名申请开通、开启审核后待审核拦截同步与 AI、管理员口令认领、审核通过 / 拒绝、审核模式开关、「账号权限」卡状态 | 同上（用请求拦截把 `js/cloud.js` 换成有状态桩） |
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
