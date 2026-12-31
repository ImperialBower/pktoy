"""The local server: this folder, at the port given.

    python3 tests/serve.py PORT [HOST]

HOST is 127.0.0.1 if it is not given. An empty HOST is every address of this
computer. The browser tests and `make serve` both use this file.

It differs from `python3 -m http.server` in two ways:

- That server lets 5 connections wait. Many browsers that start at once need
  more, and a page whose script is refused never gets ready.
- That server lets a browser keep a file without a check. After a build, the
  browser can then mix old and new scripts, and a toy never loads.
"""

import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


class Server(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == "__main__":
    port = int(sys.argv[1])
    host = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"
    print(f"Serving at http://localhost:{port}/ (Ctrl+C stops it)", flush=True)
    try:
        Server((host, port), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
