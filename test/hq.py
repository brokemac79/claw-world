"""Standalone HQ smoke test with a synthetic CLI; never use the host's real feed."""

import os, subprocess, tempfile, shutil, time, urllib.request, urllib.error, socket
from pathlib import Path
from isolated import node_env
from playwright.sync_api import sync_playwright


def check():
    with tempfile.TemporaryDirectory() as d:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        url = "http://127.0.0.1:" + str(port)
        proc = subprocess.Popen(
            [shutil.which("node"), "test/fixture-hq.mjs"],
            env=node_env(PORT=str(port), HOME=d, PATH=d),
            stdout=subprocess.PIPE,
        )
        try:
            time.sleep(0.6)
            assert b"Inbox digest" in urllib.request.urlopen(url + "/state").read()
            for path in ["/state", "/ledger/history", "/loft/main.js"]:
                try:
                    urllib.request.urlopen(
                        urllib.request.Request(
                            url + path, headers={"Sec-Fetch-Site": "cross-site"}
                        )
                    )
                except urllib.error.HTTPError as e:
                    assert e.code == 403
                else:
                    raise Exception("unexpected remote read")
            with sync_playwright() as pw:
                b = pw.chromium.launch(
                    executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                    args=["--enable-unsafe-swiftshader"],
                )
                a = b.new_page()
                errors = []
                a.on("pageerror", lambda e: errors.append(str(e)))
                a.on(
                    "response",
                    lambda r: (
                        errors.append([r.status, r.url]) if r.status >= 400 else None
                    ),
                )

                def guard(r):
                    if r.request.method == "GET" and r.request.url.startswith(
                        url + "/"
                    ):
                        r.continue_()
                    else:
                        errors.append(r.request.url)
                        r.abort()

                a.route("**/*", guard)
                a.goto(url + "/overview#shift")
                a.wait_for_timeout(2300)
                print(
                    "HQ",
                    a.locator(".bay").count(),
                    a.locator("dialog[open]").count(),
                    errors,
                )
                assert (
                    a.locator(".bay").count() > 0
                    and a.locator("dialog[open]").count() > 0
                    and not errors
                )
                b.close()
        finally:
            proc.terminate()
            proc.wait()


check()
