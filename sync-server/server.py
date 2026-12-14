#!/usr/bin/env python3
import json
import os
import secrets
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get('SHIYI_SYNC_PORT', '47830'))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
CONFIG_PATH = os.path.join(DATA_DIR, 'config.json')
SNAPSHOT_PATH = os.path.join(DATA_DIR, 'snapshot.json')
MAX_BODY = 200 * 1024 * 1024
LOCK = threading.Lock()


def ensure_dirs():
    os.makedirs(DATA_DIR, exist_ok=True)


def load_config():
    ensure_dirs()
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, 'r', encoding='utf-8') as handle:
                config = json.load(handle)
            if config.get('token'):
                return config
        except Exception:
            pass
    config = {'token': secrets.token_hex(8)}
    with open(CONFIG_PATH, 'w', encoding='utf-8') as handle:
        json.dump(config, handle, ensure_ascii=False, indent=2)
    return config


def load_state():
    ensure_dirs()
    if os.path.exists(SNAPSHOT_PATH):
        try:
            with open(SNAPSHOT_PATH, 'r', encoding='utf-8') as handle:
                state = json.load(handle)
            if isinstance(state, dict):
                state.setdefault('rev', 0)
                state.setdefault('updatedAt', '')
                state.setdefault('data', None)
                return state
        except Exception:
            pass
    return {'rev': 0, 'updatedAt': '', 'data': None}


def save_state():
    temp = SNAPSHOT_PATH + '.tmp'
    with open(temp, 'w', encoding='utf-8') as handle:
        json.dump(STATE, handle, ensure_ascii=False)
    os.replace(temp, SNAPSHOT_PATH)


def local_ip():
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        sock.connect(('8.8.8.8', 80))
        return sock.getsockname()[0]
    except Exception:
        return '127.0.0.1'
    finally:
        sock.close()


CONFIG = load_config()
TOKEN = CONFIG['token']
STATE = load_state()


class Handler(BaseHTTPRequestHandler):
    server_version = 'ShiyiSync/1.0'
    protocol_version = 'HTTP/1.1'

    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS')
        self.send_header('Access-Control-Max-Age', '600')
        self.send_header('Access-Control-Allow-Private-Network', 'true')

    def send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_html(self, html):
        body = html.encode('utf-8')
        self.send_response(200)
        self.cors()
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def authorized(self):
        return self.headers.get('Authorization', '') == 'Bearer ' + TOKEN

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path == '/':
            ip = local_ip()
            self.send_html(
                '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
                '<meta name="viewport" content="width=device-width,initial-scale=1">'
                '<title>拾遗同步服务</title><style>body{margin:0;padding:40px 22px;'
                'font-family:-apple-system,"PingFang SC",sans-serif;background:#F4F1E9;color:#2B3A42;line-height:1.7}'
                'h1{font-size:22px;margin:0 0 8px}p{font-size:14px;color:#5d6b73}'
                'code{background:#fff;border-radius:4px;padding:2px 5px}'
                '.box{margin-top:18px;padding:16px;background:#fff;border-radius:10px;font-size:13px}'
                '</style></head><body><h1>拾遗同步服务运行中</h1>'
                '<p>把下面的地址和同步密钥填到 App 的「设置 → 跨端同步」。</p>'
                '<div class="box"><p>局域网地址：<code>http://' + ip + ':' + str(PORT) + '</code></p>'
                '<p>本机地址：<code>http://127.0.0.1:' + str(PORT) + '</code></p>'
                '<p>同步密钥请查看启动服务的终端窗口。</p>'
                '<p>手机和电脑需在同一 Wi-Fi；跨网络可以用 Tailscale。</p></div></body></html>'
            )
            return
        if not self.authorized():
            self.send_json(401, {'ok': False, 'error': '同步密钥不正确'})
            return
        if path == '/health':
            with LOCK:
                data = STATE.get('data') or {}
                questions = data.get('questions') if isinstance(data, dict) else []
                self.send_json(200, {
                    'ok': True,
                    'rev': int(STATE.get('rev') or 0),
                    'updatedAt': STATE.get('updatedAt') or '',
                    'questions': len(questions or []),
                })
            return
        if path == '/api/snapshot':
            with LOCK:
                self.send_json(200, {
                    'ok': True,
                    'rev': int(STATE.get('rev') or 0),
                    'updatedAt': STATE.get('updatedAt') or '',
                    'data': STATE.get('data'),
                })
            return
        self.send_json(404, {'ok': False, 'error': 'Not Found'})

    def do_PUT(self):
        path = self.path.split('?', 1)[0]
        if path != '/api/snapshot':
            self.send_json(404, {'ok': False, 'error': 'Not Found'})
            return
        if not self.authorized():
            self.send_json(401, {'ok': False, 'error': '同步密钥不正确'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0') or 0)
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY:
            self.send_json(413, {'ok': False, 'error': '数据过大或缺少内容'})
            return
        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode('utf-8'))
        except Exception:
            self.send_json(400, {'ok': False, 'error': 'JSON 格式不正确'})
            return
        data = payload.get('data')
        if not isinstance(data, dict) or not isinstance(data.get('questions'), list):
            self.send_json(400, {'ok': False, 'error': '缺少 questions 数据'})
            return
        force = bool(payload.get('force'))
        base_rev = payload.get('baseRev')
        with LOCK:
            current_rev = int(STATE.get('rev') or 0)
            if not force and STATE.get('data') is not None and base_rev != current_rev:
                self.send_json(409, {
                    'ok': False,
                    'error': 'conflict',
                    'rev': current_rev,
                    'updatedAt': STATE.get('updatedAt') or '',
                    'data': STATE.get('data'),
                })
                return
            STATE['rev'] = current_rev + 1
            STATE['updatedAt'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
            STATE['data'] = data
            save_state()
            rev = STATE['rev']
            updated = STATE['updatedAt']
        self.send_json(200, {'ok': True, 'rev': rev, 'updatedAt': updated})

    def log_message(self, fmt, *args):
        print('[%s] %s %s' % (time.strftime('%H:%M:%S'), self.client_address[0], fmt % args), flush=True)


def main():
    ip = local_ip()
    print('')
    print('拾遗同步服务已启动')
    print('  本机地址:   http://127.0.0.1:%d' % PORT)
    print('  局域网地址: http://%s:%d' % (ip, PORT))
    print('  同步密钥:   %s' % TOKEN)
    print('')
    print('把地址和密钥填到 App 的「设置 → 跨端同步」。')
    print('手机和电脑需在同一 Wi-Fi；跨网络建议用 Tailscale。')
    print('这个窗口不要关；按 Ctrl+C 停止。')
    print('')
    try:
        server = ThreadingHTTPServer(('0.0.0.0', PORT), Handler)
    except OSError as error:
        print('启动失败：%s（端口 %d 可能被占用）' % (error, PORT))
        return
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\n已停止')


if __name__ == '__main__':
    main()
