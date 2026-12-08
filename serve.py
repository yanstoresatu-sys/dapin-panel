#!/usr/bin/env python3
"""Server panel LoanGuard — anti-cache & aman.
Semua respons dikirim dengan header no-store, dan server hanya terikat ke
localhost (127.0.0.1) sehingga tidak bisa diakses orang lain di WiFi.
Jalankan:  python3 serve.py [port]
Untuk bisa diakses HP lain di WiFi yang sama:  python3 serve.py 8090 lan
"""
import sys
import http.server
import socketserver

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8090
HOST = "0.0.0.0" if (len(sys.argv) > 2 and sys.argv[2] == "lan") else "127.0.0.1"


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # senyap


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with Server((HOST, PORT), Handler) as httpd:
        print(f"Panel LoanGuard: http://{'localhost' if HOST == '127.0.0.1' else HOST}:{PORT}  (Ctrl+C untuk berhenti)")
        if HOST == "127.0.0.1":
            print("Mode aman: hanya terlihat di HP ini. Untuk akses dari HP lain: python3 serve.py %d lan" % PORT)
        httpd.serve_forever()
