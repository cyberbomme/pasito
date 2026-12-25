#!/usr/bin/env python3
"""Pasito lokal: tools/server.py [Port] → http://localhost:8792/ (nur dieser Rechner; Offline-Dienst geht auf localhost)."""
import functools
import http.server
import os
import sys


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".webmanifest": "application/manifest+json", ".js": "text/javascript"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8792
ordner = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
print(f"http://localhost:{port}/")
http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=ordner)).serve_forever()
