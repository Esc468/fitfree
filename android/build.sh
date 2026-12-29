#!/usr/bin/env bash
# 自在练 FitFree · Android APK 构建脚本（免 Gradle / 免 Android Studio）
#
# 目录约定（相对本脚本所在目录 android/）：
#   tools/x/jdk/...             JDK 17（解压后的 jdk-17.x）
#   tools/x/build-tools/...     Android build-tools（aapt2 / d8 / zipalign / apksigner）
#   tools/x/platform/...        Android platform android.jar
#   工具链体积较大（约 800MB），不随仓库提交；可自行从 Android 官网 / Adoptium 下载后放到 tools/x/ 下
#
# 产物：仓库根目录 dist/FitFree.apk
# 本脚本每次运行都会把当前仓库根目录的站点源码同步进 project/assets（离线可用），
# 因此改了网页代码后重新执行即可得到最新 APK。
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
SITE="$(cd "$ROOT/.." && pwd)"
OUT="$SITE/dist/FitFree.apk"
cd "$ROOT"

JDK="$(ls -d "$ROOT"/tools/x/jdk/jdk-* 2>/dev/null | head -1)"
BT="$(ls -d "$ROOT"/tools/x/build-tools/android-* 2>/dev/null | head -1)"
PLAT="$(ls "$ROOT"/tools/x/platform/android-*/android.jar 2>/dev/null | head -1)"
if [ -z "$JDK" ] || [ -z "$BT" ] || [ -z "$PLAT" ]; then
  echo "缺少 Android 工具链：请把 JDK17 / build-tools / platform 放到 $ROOT/tools/x/ 下（见脚本顶部说明）" >&2
  exit 1
fi
export JAVA_HOME="$JDK"
export PATH="$JDK/bin:$BT:$PATH"

echo "[1/8] 同步站点到 assets（只复制站点文件；离线副本去掉访问统计请求）"
rm -rf project/assets; mkdir -p project/assets
for item in index.html manifest.webmanifest sw.js version.json css js icons README.md; do
  cp -r "$SITE/$item" project/assets/
done
python - <<'PY'
import io
p='project/assets/index.html'
s=io.open(p,encoding='utf-8').read()
lines=[l for l in s.splitlines(True) if 'workbuddy-analytics' not in l]
io.open(p,'w',encoding='utf-8',newline='').writelines(lines)
print('  analytics tags removed:', s.count('workbuddy-analytics'))
PY
# 图标随站点图标更新
python - <<'PY'
from PIL import Image
src=Image.open('project/assets/icons/icon-192.png').convert('RGBA')
for d,s in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    src.resize((s,s),Image.Resampling.LANCZOS).save('project/res/mipmap-'+d+'/ic_launcher.png')
PY

echo "[2/8] aapt2 compile"
rm -f project/compiled/*.flat; mkdir -p project/compiled project/build project/gen project/classes project/dex
"$BT/aapt2.exe" compile --dir project/res -o project/compiled

echo "[3/8] aapt2 link（内嵌 assets，生成 R.java）"
"$BT/aapt2.exe" link -o project/build/base.apk -I "$PLAT" \
  --manifest project/AndroidManifest.xml -A project/assets --java project/gen \
  --min-sdk-version 21 --target-sdk-version 35 project/compiled/*.flat

echo "[4/8] javac"
rm -rf project/classes project/dex; mkdir -p project/classes project/dex
"$JDK/bin/javac.exe" -source 8 -target 8 -bootclasspath "$PLAT" -encoding UTF-8 -d project/classes \
  project/gen/com/fitfree/app/R.java project/src/com/fitfree/app/MainActivity.java 2>/dev/null || \
"$JDK/bin/javac.exe" -source 8 -target 8 -bootclasspath "$PLAT" -encoding UTF-8 -d project/classes \
  project/gen/com/fitfree/app/R.java project/src/com/fitfree/app/MainActivity.java

echo "[5/8] d8 -> classes.dex"
CLS=$(find project/classes -name "*.class" | sed "s|^|$ROOT/|" | tr '\n' ' ')
"$BT/d8.bat" --lib "$PLAT" --min-api 21 --output project/dex $CLS

echo "[6/8] 合并 dex + zipalign"
python - <<'PY'
import zipfile
with zipfile.ZipFile('project/build/unsigned.apk','w') as out:
    with zipfile.ZipFile('project/build/base.apk') as z:
        for it in z.infolist(): out.writestr(it, z.read(it.filename))
    out.write('project/dex/classes.dex','classes.dex',compress_type=zipfile.ZIP_DEFLATED)
PY
"$BT/zipalign.exe" -f 4 project/build/unsigned.apk project/build/aligned.apk
"$BT/zipalign.exe" -c 4 project/build/aligned.apk

echo "[7/8] 签名（首次自动生成 keystore，不随仓库提交）"
if [ ! -f project/fitfree.keystore ]; then
  "$JDK/bin/keytool.exe" -genkeypair -keystore project/fitfree.keystore -alias fitfree \
    -keyalg RSA -keysize 2048 -validity 10950 -storepass fitfree2026 -keypass fitfree2026 \
    -dname "CN=FitFree, OU=Mobile, O=FitFree, L=Shenzhen, ST=Guangdong, C=CN" >/dev/null 2>&1
fi
mkdir -p "$SITE/dist"
"$BT/apksigner.bat" sign --ks project/fitfree.keystore --ks-pass pass:fitfree2026 --key-pass pass:fitfree2026 \
  --min-sdk-version 21 --v1-signing-enabled true --v2-signing-enabled true \
  --out "$OUT" project/build/aligned.apk

echo "[8/8] 校验"
"$BT/apksigner.bat" verify --verbose "$OUT" | grep "Verified using"
"$BT/aapt2.exe" dump badging "$OUT" | head -4
ls -lh "$OUT"
