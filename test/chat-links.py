"""Check handover links from another site using a disposable private fixture."""
import os
import shutil
import socket
import subprocess
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from isolated import node_env

host = "127.0.0.1"
with socket.socket() as sock:
    sock.bind((host, 0))
    port = sock.getsockname()[1]
origin = f"http://{host}:{port}"
node = shutil.which("node")


def request(path, headers, method="GET"):
    conn = HTTPConnection(host, port, timeout=10)
    try:
        conn.request(method, path, headers=headers)
        response = conn.getresponse()
        return response.status
    finally:
        conn.close()


class Message(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_response(200 if self.path == "/message" else 404)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(f'<a href="{origin}/atelier#attention">Review HQ</a>'.encode())


def check_link(browser, source, site):
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(exc.message))
    page.goto(source + "/message")
    with page.expect_response(lambda r: r.url == origin + "/atelier") as response:
        page.get_by_role("link", name="Review HQ").click()
    result = response.value
    headers = result.request.all_headers()
    actual = [headers.get("sec-fetch-" + k) for k in ("site", "mode", "dest")]
    print(site, result.status, actual, flush=True)
    assert actual == [site, "navigate", "document"]
    assert result.status == 200
    assert "frame-ancestors 'none'" in result.headers["content-security-policy"]
    assert result.headers["referrer-policy"] == "no-referrer"
    expect(page.locator("#mode")).to_have_text("Private", timeout=20000)
    expect(page.locator(".rail .reading")).to_have_text("Repairs · Error", timeout=30000)
    assert not errors, errors
    page.close()


proc = subprocess.Popen([node, "test/fixture-hq.mjs"], env=node_env(PORT=str(port)),
                        stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl"])
        with HTTPServer((host, 0), Message) as sender:
            thread = Thread(target=sender.serve_forever, daemon=True)
            thread.start()
            try:
                check_link(browser, f"http://localhost:{sender.server_port}", "cross-site")
                check_link(browser, f"http://127.0.0.1:{sender.server_port}", "same-site")
            finally:
                sender.shutdown()
                thread.join()
        browser.close()
    for site in ("cross-site", "same-site"):
        nav = {"Sec-Fetch-Site": site, "Sec-Fetch-Mode": "navigate", "Sec-Fetch-Dest": "document"}
        for path in ["/state", "/ledger/history", "/ledger/usage", "/ledger/quota", "/design",
                     "/discover", "/atelier/app.js", "/atelier?source=chat"]:
            assert request(path, nav) == 403
        for other in [
            {"Sec-Fetch-Site": site}, {**nav, "Sec-Fetch-Mode": "cors"},
            {**nav, "Sec-Fetch-Dest": "iframe"}, {**nav, "Origin": "http://localhost"},
            {**nav, "Host": "localhost"}, {**nav, "Sec-Fetch-Site": "unknown"}
        ]:
            assert request("/atelier", other) == 403
        assert request("/atelier", nav, "POST") == 403
    print("Only the intended top-level landing page is permitted for these requests.")
finally:
    proc.terminate()
    proc.wait(timeout=10)
