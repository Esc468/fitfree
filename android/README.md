# Android APK 构建说明

`FitFree.apk` 是**完全离线**的安卓壳：整站源码内嵌在 `assets/` 里，用 WebView 加载 `file:///android_asset/index.html`，不依赖网络，也不依赖云服务（离线壳内云能力自动停用）。

## 目录

```
android/
├── build.sh                    # 一键构建脚本（免 Gradle / 免 Android Studio）
└── project/
    ├── AndroidManifest.xml     # 应用清单（minSdk 21 / targetSdk 35，竖屏，应用名「自在练」）
    ├── res/                    # 图标（mipmap 五档）与主题
    └── src/com/fitfree/app/MainActivity.java  # WebView 离线壳
```

`project/assets/`、`project/build/`、`project/gen/` 等由 `build.sh` 自动生成，不入库；`project/fitfree.keystore` 首次构建自动生成，同样不入库。

## 构建

脚本需要本地工具链（体积约 800MB，未提交到仓库），按下面结构放到 `android/tools/x/`：

```
android/tools/x/
├── jdk/jdk-17.x/                    # JDK 17（如 Adoptium Temurin）
├── build-tools/android-14/          # Android build-tools（含 aapt2 / d8 / zipalign / apksigner）
└── platform/android-35/android.jar  # Android platform 35
```

然后执行：

```bash
cd android && bash build.sh
```

脚本会：把仓库根目录的站点文件（`index.html` / `manifest.webmanifest` / `sw.js` / `version.json` / `css` / `js` / `icons`）复制进 `project/assets/`（并去掉访问统计脚本）→ `aapt2` 编译资源与内嵌 assets → `javac` + `d8` 生成 dex → 合并 + `zipalign` → 签名 → 校验，最终输出 `dist/FitFree.apk`（覆盖仓库里的旧 APK）。

构建依赖：bash、Python 3（标准库 + Pillow）。改完网页代码后重新运行脚本即可得到包含最新代码的 APK；若同时更新了站点版本，记得按主 README 的「更新缓存 / 发版步骤」递增版本。
