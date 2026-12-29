# Windows 启动器（FitFree.exe）构建说明

`FitFree.exe` 是把「自在练 FitFree」打包成的 Windows 桌面启动器：启动后在本机起一个只监听 `127.0.0.1` 的静态服务，用默认浏览器打开应用，并在控制台打印本机访问地址与二维码，手机连同一 Wi-Fi 也能扫码打开（本地版，云服务自动停用）。启动器会在首页注入 `window.__FITFREE_LOCAL_BUILD__='exe'` 标记：应用联网时据此检查 GitHub Pages 镜像的 `version.json`，发现线上新版会在顶部提示「下载新版」（GitHub Releases 的 `FitFree.exe`）或「打开在线版」。

## 文件

- `fitfree_launcher.py`：启动器源码（HTTP 静态服务 + 浏览器打开 + 控制台二维码）。支持参数：`--port 端口`、`--no-browser`（不自动开浏览器）、`--no-qr`（不打印二维码）。
- `FitFree.spec`：PyInstaller 打包配置（单文件、窗口程序、图标 `fitfree.ico`）。
- `fitfree.ico`：应用图标。

## 构建

```bash
cd desktop
python -m PyInstaller FitFree.spec --noconfirm
# 产物在 dist/FitFree.exe
```

依赖：Python 3、`pyinstaller`（以及 `fitfree_launcher.py` 里用到的二维码库）。构建产物 `build/`、`dist/` 不入库，可执行文件由构建者本地生成或从仓库 Releases / 交付目录获取。
