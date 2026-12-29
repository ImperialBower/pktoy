"""The test server: the repository, on 127.0.0.1, at the port given.

`python3 -m http.server` lets 5 connections wait. Many browsers that start at
once need more, and a page whose script is refused never gets ready.
"""

import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class TestServer(ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == "__main__":
    TestServer(("127.0.0.1", int(sys.argv[1])), SimpleHTTPRequestHandler).serve_forever()
