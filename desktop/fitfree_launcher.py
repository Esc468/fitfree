# -*- coding: utf-8 -*-
"""自在练 FitFree · Windows 单文件启动器

双击后：
  1. 在空闲端口启动本地静态 HTTP 服务（内嵌完整站点，无需 Python / 无需联网）
  2. 自动打开默认浏览器
  3. 打印本机地址与局域网地址 + 扫码二维码，手机同 WiFi 可直接访问

可选参数：
  --port N       指定端口（默认从 8089 起自动找空闲端口）
  --no-browser   只启动服务、不打开浏览器（便于自检 / 脚本调用）
  --no-qr        不打印二维码
"""
import os
import sys
import socket
import threading
import webbrowser
import http.server

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

APP_NAME = '自在练 FitFree'
DEFAULT_PORT = 8089

MIME = {
    '.html': 'text/html; charset=utf-8',
    '.htm': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/plain; charset=utf-8',
}


def site_dir():
    """PyInstaller onefile 会把 --add-data 解压到 sys._MEIPASS。"""
    base = getattr(sys, '_MEIPASS', os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, 'fitfree')


class Handler(http.server.SimpleHTTPRequestHandler):
    server_version = 'FitFree/1.0'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=site_dir(), **kwargs)

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in MIME:
            return MIME[ext]
        return super().guess_type(path)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # 静默，避免刷屏


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def pick_port(preferred=None):
    if preferred:
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            s.bind(('0.0.0.0', preferred))
            return preferred
        finally:
            s.close()
    for p in range(DEFAULT_PORT, DEFAULT_PORT + 100):
        s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        try:
            s.bind(('0.0.0.0', p))
            return p
        except OSError:
            continue
        finally:
            s.close()
    return 0  # 交给系统分配


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('223.5.5.5', 80))  # 只为拿到本机出口 IP，不产生实际流量
        return s.getsockname()[0]
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return '127.0.0.1'
    finally:
        s.close()


def print_qr(text):
    try:
        import qrcode
        qr = qrcode.QRCode(border=1, box_size=1)
        qr.add_data(text)
        qr.make(fit=True)
        qr.print_ascii(invert=True)
    except Exception:
        pass


def main():
    args = sys.argv[1:]
    port = None
    if '--port' in args:
        try:
            port = int(args[args.index('--port') + 1])
        except (ValueError, IndexError):
            port = None
    open_browser = '--no-browser' not in args
    show_qr = '--no-qr' not in args

    port = pick_port(port)
    httpd = Server(('0.0.0.0', port), Handler)
    if port == 0:
        port = httpd.server_address[1]

    local = 'http://127.0.0.1:%d/index.html' % port
    lan = 'http://%s:%d/index.html' % (lan_ip(), port)

    line = '=' * 56
    print(line)
    print('  ' + APP_NAME + '  ·  无需器械，也能认真对待身体')
    print(line)
    print('  服务已启动，浏览器将自动打开：')
    print('    本机：' + local)
    print('    手机/平板（同一 WiFi）：' + lan)
    print('')
    print('  关闭此窗口即可停止服务；按 Ctrl+C 也可退出。')
    if show_qr:
        print('  手机扫码打开：')
        print_qr(lan)
    print(line, flush=True)

    if open_browser:
        threading.Timer(0.5, lambda: webbrowser.open(local)).start()

    try:
        httpd.serve_forever(poll_interval=0.3)
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == '__main__':
    main()
