#!/usr/bin/env python3
"""
ZENOVA Lightweight Local Server
Serves the app shell over http://127.0.0.1:8420 with proper MIME types,
zero external dependencies, and minimal RAM footprint (ideal for Windows 10 4GB RAM).
"""
import functools
import http.server
import mimetypes
import os
import socketserver
import sys

PORT = int(os.environ.get("ZENOVA_PORT", "8420"))
ROOT = os.path.dirname(os.path.abspath(__file__))

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("audio/flac", ".flac")
mimetypes.add_type("audio/mp4", ".m4a")


class ZenovaHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        # Keep console ultra quiet and lightweight
        if args and str(args[1]).startswith(("4", "5")):
            sys.stderr.write(f"[ZENOVA] {fmt % args}\n")


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    handler = functools.partial(ZenovaHandler, directory=ROOT)
    port = PORT
    for attempt in range(5):
        try:
            with ReusableTCPServer(("127.0.0.1", port), handler) as httpd:
                print(f"ZENOVA running at http://127.0.0.1:{port}")
                sys.stdout.flush()
                try:
                    httpd.serve_forever()
                except KeyboardInterrupt:
                    print("\nZENOVA server stopped.")
                return
        except OSError:
            port += 1
    sys.exit(1)


if __name__ == "__main__":
    main()
