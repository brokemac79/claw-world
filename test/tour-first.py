"""Run on a clean main copy with Git, Node 24+, npm and Playwright.
Two tabs must be able to use independent tours from a path with spaces.
No real job, model, GitHub account or calendar is involved.
"""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from playwright.sync_api import sync_playwright, expect


def digest(path):
    return hashlib.sha256(path.read_bytes()).digest()


def build(env, source, tmp):
    cmd = [shutil.which("npm.cmd" if os.name == "nt" else "npm"), "run", "--silent", "tour"]
    run = subprocess.run(cmd, cwd=source, env=env, check=True, stdout=subprocess.PIPE, timeout=180)
    result = json.loads(run.stdout)
    assert "Play Snow Day" in result["first"] and "72-second" in result["first"]
    assert result | {"start": "", "first": ""} == dict(start="", first="", mode="offline", files=23, data="fictional", proof="recorded")
    folder = next(d for d in tmp.glob("Claw-World-Tour-*")
                  if (d / "Claw-World-Start-Here.html").as_uri() == result["start"])
    assert len(list(folder.iterdir())) == 23
    assert digest(folder / "Claw-World-Demo.mp4") == digest(source / "docs/tour/snow-day-demo.mp4")
    return folder, result["start"]


with tempfile.TemporaryDirectory(prefix="Claw tour ") as where:
    tmp = Path(where).resolve()
    source = tmp / "new source"
    source.mkdir()
    # This integration test is deliberately run against the committed tree.
    subprocess.run(["git", "-c", "core.autocrlf=false", "archive", "HEAD",
                    "--format=tar", "--output=" + str(tmp / "source.tar")], check=True)
    shutil.unpack_archive(tmp / "source.tar", source, filter="data")
    env = dict(os.environ, TMP=where, TEMP=where, TMPDIR=where)
    previous = source / "screens" / "Claw-World"
    previous.mkdir(parents=True)
    keep = previous / "Claw-World-Start-Here.html"
    keep.write_text("older build")
    assert not (source / "node_modules").exists()
    first, start = build(env, source, tmp)
    before = {f.name:digest(f) for f in first.iterdir()}
    print("PASS clean install, 23 files, film byte match", flush=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None, args=["--disable-webgl", "--mute-audio"])
        page = browser.new_page(offline=True, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)[:160]))
        page.on("request", lambda r: errors.append("unexpected network") if r.url.startswith("http") else None)
        page.goto(start)
        page.locator(".welcome .play-snow").click()
        expect(page.locator(".play-card h1")).to_be_focused(timeout=30000)
        second, again = build(dict(env, npm_config_offline="true"), source, tmp)
        assert second != first and start != again
        assert before == {f.name:digest(f) for f in first.iterdir()}
        assert keep.read_text() == "older build"
        assert len(list((source / "screens").rglob("*"))) == 2
        page.locator(".play-bar a").click()
        expect(page).to_have_url(start)
        another = browser.new_page(offline=True, reduced_motion="reduce")
        another.on("pageerror", lambda e: errors.append(str(e)[:160]))
        another.goto(again)
        another.locator("#try-snow a").first.click()
        expect(another.locator("#key-heading")).to_be_focused(timeout=30000)
        another.locator("[data-grant=minimal]").click()
        expect(another.locator(".frost-copy strong")).to_have_text("Both private files blocked.")
        page.locator("#demo").click()
        expect(page.locator("video")).to_have_js_property("duration", 72, timeout=15000)
        assert not errors, errors
        browser.close()
        print("PASS separate offline rebuild, first link still plays, second runs grant exercise",flush=True)
    # Force a version mismatch in this disposable copy only.
    module = source / "hq/node_modules/three/package.json"
    module.write_text('{"version":"0.0.1"}')
    attempt = subprocess.run(["node","scripts/snow-launch.mjs","--tour"],env=env,cwd=source,capture_output=True,timeout=20)
    assert attempt.returncode != 0 and not attempt.stdout and b"fresh copy" in attempt.stderr
    assert module.read_text() == '{"version":"0.0.1"}'
    print("PASS preserved differing dependencies, no false link",flush=True)
