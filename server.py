#!/usr/bin/env python3
"""LUMEN gallery — ساخته شده توسط مبین.آ"""
from __future__ import annotations

import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
PORT = 4174
ALLOWED_HOSTS = {
    "openaccess-cdn.clevelandart.org",
    "openaccess-api.clevelandart.org",
    "images.metmuseum.org",
}
UA = {
    "User-Agent": "Mozilla/5.0 (compatible; LUMEN-Gallery/1.0; +https://t.me/MobinA_programs)",
    "Accept": "image/jpeg,image/png,image/webp,image/*,*/*;q=0.8",
}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/img":
            src = (parse_qs(parsed.query).get("u") or [""])[0]
            host = urlparse(src).hostname or ""
            if not src.startswith("https://") or host not in ALLOWED_HOSTS:
                self.send_error(400, "bad image host")
                return
            try:
                req = urllib.request.Request(src, headers=UA)
                with urllib.request.urlopen(req, timeout=30) as resp:
                    body = resp.read()
                    ctype = resp.headers.get("Content-Type") or "image/jpeg"
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Cache-Control", "public, max-age=86400")
                self.send_header("Content-Length", str(len(body)))
                super().end_headers()
                self.wfile.write(body)
            except Exception as exc:  # noqa: BLE001
                self.send_error(502, str(exc)[:180])
            return
        return super().do_GET()

    def log_message(self, fmt, *args):
        print("[lumen]", fmt % args, flush=True)


if __name__ == "__main__":
    httpd = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    print(f"LUMEN gallery → http://0.0.0.0:{PORT}", flush=True)
    httpd.serve_forever()
