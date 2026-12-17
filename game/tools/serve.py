#!/usr/bin/env python3
"""Dev server for Park Friends that copes with many headless browsers at once.

`python3 -m http.server` listens with a backlog of 5. When ~20 agents' headless browsers each open
6 connections, the extra SYNs get dropped and the browser retries after 1s, 3s, 7s, 15s... so a module
fetch can stall for 20-40 s and boot hangs with `window.game` undefined. This server:
  - listens with a large backlog (256),
  - handles each connection on its own daemon thread,
  - speaks HTTP/1.1 keep-alive (far fewer new connections per page load) with an idle timeout,
    so sockets left half-open by killed headless runs get dropped,
  - sends `Cache-Control: no-store` so edited modules are never served stale.

usage (from the repo root):  python3 game/tools/serve.py 8766 game
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 15  # idle keep-alive sockets are closed after this many seconds

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def log_message(self, fmt, *args):  # quiet
        pass


class Server(ThreadingHTTPServer):
    request_queue_size = 256
    daemon_threads = True
    allow_reuse_address = True


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    root = sys.argv[2] if len(sys.argv) > 2 else '.'
    httpd = Server(('127.0.0.1', port), partial(Handler, directory=root))
    print(f'serving {root} on http://127.0.0.1:{port} (backlog {Server.request_queue_size})', flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
