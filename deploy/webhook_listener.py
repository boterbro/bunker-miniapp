#!/usr/bin/env python3
"""
Минимальный HTTP-сервер для приёма GitHub webhook.
При пуше в репозиторий проверяет подпись и запускает deploy.sh (git pull + systemctl restart bunker).
Запуск: python webhook_listener.py (порт и секрет из переменных WEBHOOK_PORT, WEBHOOK_SECRET).
"""
import hmac
import hashlib
import json
import os
import subprocess
import sys
from http.server import HTTPServer, BaseHTTPRequestHandler

PORT = int(os.environ.get("WEBHOOK_PORT", "9000"))
SECRET = os.environ.get("WEBHOOK_SECRET", "").encode("utf-8")
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
DEPLOY_SCRIPT = os.path.join(SCRIPT_DIR, "deploy.sh")


def verify_signature(body: bytes, signature_header: str) -> bool:
    if not SECRET or not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = "sha256=" + hmac.new(SECRET, body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature_header.strip())


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/webhook" and self.path != "/":
            self.send_error(404)
            return
        content_length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(content_length)
        sig = self.headers.get("X-Hub-Signature-256", "")
        if not verify_signature(body, sig):
            self.send_response(403)
            self.end_headers()
            self.wfile.write(b"Forbidden")
            return
        try:
            data = json.loads(body)
            if data.get("ref") != "refs/heads/main" and data.get("ref") != "refs/heads/master":
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b"Ignored (not main/master)")
                return
        except Exception:
            pass
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"OK")
        subprocess.Popen(
            ["/bin/bash", DEPLOY_SCRIPT],
            cwd=SCRIPT_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Webhook listener running. POST /webhook with GitHub signature.\n")

    def log_message(self, format, *args):
        print("[webhook]", format % args)


def main():
    if not SECRET:
        print("Set WEBHOOK_SECRET in environment (e.g. in .env or systemd service).", file=sys.stderr)
        sys.exit(1)
    if not os.path.isfile(DEPLOY_SCRIPT):
        print("deploy.sh not found.", file=sys.stderr)
        sys.exit(1)
    os.chmod(DEPLOY_SCRIPT, 0o755)
    server = HTTPServer(("0.0.0.0", PORT), Handler)
    print(f"Webhook listener on http://0.0.0.0:{PORT}/webhook")
    server.serve_forever()


if __name__ == "__main__":
    main()
