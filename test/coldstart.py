"""Exercise the documented npm handoff from a clean ZIP, offline.

Run after installing HQ once. Copies only the three integrity-checked tarballs
from npm's cache, never user settings. An isolated synthetic CLI serves every
reading. Both npm and the test browser run without external requests.
"""
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import tempfile
from threading import Timer
import time
import zipfile
from contextlib import contextmanager

from playwright.sync_api import expect, sync_playwright

windows = os.name == "nt"
node = Path(shutil.which("node")).resolve()
if windows:
    # Node and npm can be provided by different Windows installations.
    npm_entry = node.parent / "node_modules/npm/bin/npm-cli.js"
    if not npm_entry.is_file():
        npm_entry = Path(shutil.which("npm.cmd")).resolve().parent / "node_modules/npm/bin/npm-cli.js"
    assert npm_entry.is_file(), "Install npm or put its npm.cmd on PATH."
    npm = [node, npm_entry]
else:
    npm = [shutil.which("npm")]
host = "127.0.0.1"
default = Path(os.environ["LOCALAPPDATA"]) / "npm-cache" if windows else Path.home() / ".npm"
cache = Path(os.getenv("npm_config_cache", default))
marker = "SYNTHETIC_PRIVATE"
cli = """
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
const now = Date.now()
const cases = {
  'health --json': {ok: true},
  'cron runs --all --limit 200 --offset 0 --sort desc --json': {entries: [], hasMore: true},
  'cron list --json': {jobs: [{id:'SYNTHETIC_PRIVATE',name:'SYNTHETIC_PRIVATE'}]},
  'cron runs --all --limit 100 --json': {entries: [
    {jobId:'SYNTHETIC_PRIVATE',runId:'run',status:'error',ts:now-40000,
     runAtMs:now-45000,deliveryStatus:'delivered'}]},
  'gateway call sessions.list': {sessions: []}
}
const key = args[0]==='gateway' ? args.slice(0,3).join(' ') : args.join(' ')
if (key === 'cron runs --all --limit 100 --json') {
  const path = process.env.FIXTURE_TRACE + '.baseline'
  const rows = cases[key].entries
  if (!existsSync(path)) writeFileSync(path, JSON.stringify(rows[0]))
  rows[0] = JSON.parse(readFileSync(path, 'utf8'))
  const change = process.env.FIXTURE_TRACE + '.later'
  if (existsSync(change)) {
    const ts = Number(readFileSync(change, 'utf8'))
    rows.unshift({...rows[0], runId:'after', ts, runAtMs:ts-100, status:'ok',
      deliveryStatus:'not-delivered'})
  }
}
const ok = args.at(-1)==='--json' && Object.hasOwn(cases,key)
appendFileSync(process.env.FIXTURE_TRACE, (ok ? key : 'UNEXPECTED') + '\\n')
if (!ok) process.exit(1)
console.log(JSON.stringify(cases[key]))
"""
# Isolate the machine counters just as in test/fixture-hq.mjs. Nothing is
# substituted for npm, the setup script, the CLI process boundary or the browser.
sensors = """
if (process.argv[1]?.endsWith('setup.mjs')) {
  const os = (await import('node:os')).default
  const fs = (await import('node:fs/promises')).default
  os.cpus = () => [{}, {}]
  os.loadavg = () => [0,0,0]
  os.freemem = () => 4
  os.totalmem = () => 8
  os.uptime = () => 7200
  fs.statfs = async () => ({blocks:100,bfree:40,bavail:40,bsize:2**30})
  const read = fs.readFile
  fs.readFile = (name,...args) => String(name).startsWith('/sys/')
    ? Promise.reject(Error('No sensors')) : read(name,...args)
  const {syncBuiltinESMExports} = await import('node:module')
  syncBuiltinESMExports()
}
"""


def seed(project, dest):
    lock = json.loads((project / "hq/package-lock.json").read_text())
    assert len(lock["packages"]) == 4
    for name, entry in lock["packages"].items():
        if not name:
            continue
        assert entry["resolved"].startswith("https://registry.npmjs.org/")
        digest = base64.b64decode(entry["integrity"].removeprefix("sha512-"), validate=True).hex()
        rel = Path("_cacache/content-v2/sha512", digest[:2], digest[2:4], digest[4:])
        if not (cache / rel).is_file():
            raise RuntimeError("Install locked HQ dependencies once to populate the npm cache.")
        blob = (cache / rel).read_bytes()
        assert hashlib.sha512(blob).hexdigest() == digest
        (dest / rel).parent.mkdir(parents=True, exist_ok=True)
        (dest / rel).write_bytes(blob)


def run(*args, code=0):
    result = subprocess.run([*npm, *args], env=env, cwd=project, timeout=50,
                            capture_output=True, text=True, encoding="utf-8")
    assert marker not in result.stdout + result.stderr
    assert result.returncode == code, (args, result.returncode, result.stderr[-300:])
    return result.stdout.strip()


def handover(demo, report, origin):
    # Run the optional skill's commands from the checkout without installing a skill.
    def read(name):
        args = [node, "scripts/" + name + ".mjs"] + (["--demo"] if demo else [])
        result = subprocess.run(args, cwd=project, env=env, timeout=25, capture_output=True,
                                text=True, encoding="utf-8")
        assert marker not in result.stdout + result.stderr
        assert result.returncode == 0
        record = json.loads(result.stdout)
        assert record["mode"] == report["mode"]
        return record

    current = read("brief")
    assert current["fresh"] and current["review"] == report["review"]
    assert current["priority"] == "failed run"
    overnight = read("night")
    assert overnight["night"] == origin + "/atelier#night"
    if demo:
        assert overnight["counts"]["total"] == 11 and overnight["counts"]["failed"] == 1
        assert overnight["counts"]["delivery"]["reported"] == 9
    else:
        assert overnight["currentPriority"] == "failed run"
        assert overnight["coverage"] == "partial" and overnight["counts"]["total"] == 0
    print(report["mode"], "skill commands and separate history coverage OK")


@contextmanager
def server(args):
    with socket.socket() as sock:
        sock.bind((host, 0))
        env["PORT"] = str(sock.getsockname()[1])
    origin = "http://" + host + ":" + env["PORT"]
    log = tmp / "startup.txt"
    with log.open("wb") as out:
        process = subprocess.Popen([*npm, "run", "setup", *args], cwd=project, env=env,
                                   stdout=out, stderr=out, start_new_session=not windows)
    try:
        end = time.monotonic() + 75
        while time.monotonic() < end and process.poll() is None:
            data = log.read_text(encoding="utf-8")
            assert marker not in data
            if "HQ ready" in data:
                yield origin, data
                return
            time.sleep(.1)
        raise AssertionError("Did not reach HQ ready. Exit " + str(process.poll()))
    finally:
        if process.poll() is None:
            if windows:
                stopped = subprocess.run([Path(env["SystemRoot"]) / "System32/taskkill.exe",
                                          "/PID", str(process.pid), "/T", "/F"],
                                         capture_output=True, timeout=15)
                # A short-lived CLI child can disappear while taskkill walks
                # the process tree (128). Still require the parent to exit and
                # verify below that the server no longer accepts connections.
                if stopped.returncode == 128:
                    process.wait(timeout=5)
                else:
                    stopped.check_returncode()
            else:
                os.killpg(process.pid, signal.SIGTERM)
        process.wait(timeout=15)
        with socket.socket() as check:
            check.settimeout(1)
            assert check.connect_ex((host, int(env["PORT"]))) != 0


def verify_links(browser, report, origin, demo):
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(e.message))

    def guard(route):
        request = route.request
        if request.method == "GET" and request.url.startswith(origin + "/") and not request.url.endswith(
            ("/design", "/discover")
        ):
            route.continue_()
        else:
            errors.append("Unexpected request")
            route.abort()

    page.route("**/*", guard)
    page.goto(report["building"])
    expect(page.locator("#panorama[data-ready=yes]")).to_be_visible(timeout=30000)
    expect(page.locator("#mode")).to_have_text("Simulated" if demo else "Private")
    if demo:
        page.goto(origin + "/atelier#my-hq")
        expect(page.locator(".ki-request")).to_contain_text("private brief")
        expect(page.locator(".ki-status")).to_contain_text("Preview only")
        page.keyboard.press("Escape")
        expect(page.locator(".ki-dialog")).to_have_count(0)
    else:
        expect(page.locator(".ki-open,.ki-dialog,.cinema")).to_have_count(0)
        for part in ["invite.js", "invite.css"]:
            assert page.request.get(origin + "/voyage/" + part).status == 403
    label = "Engineering" if demo else "Repairs"
    expect(page.locator("#priority")).to_have_accessible_name("1 failed run · 4 rooms · Review " + label)
    page.goto(report["world"])
    atlas = page.locator(".voyage")
    expect(atlas).to_be_visible()
    expect(atlas.locator(".vw-badge")).to_have_text("Simulated" if demo else "Private · Local clock")
    expect(atlas.locator("select").first.locator("option")).to_have_count(54)
    atlas.locator(".vw-up").click()
    expect(atlas).to_be_hidden()
    page.goto(report["review"])
    expect(page.locator(".rail .reading")).to_have_text(label + " · Error")
    page.get_by_role("button", name="Activity", exact=True).click()
    expect(page.locator("#panel .room-signal")).to_contain_text(
        "not delivered" if demo else "Delivery was reported")
    # A second chat link comes in while the owner is reading the first alert.
    assert report["recent"] == origin + "/atelier#recent"
    page.goto(report["recent"])
    expect(page.locator("#drawer .link-waiting")).to_contain_text("Recent runs")
    page.keyboard.press("Escape")
    caption = page.locator(".rewind-caption")
    expect(caption).to_contain_text("Recent", timeout=20000)
    expect(caption).to_contain_text("08:11" if demo else "Failed · Delivery reported")
    page.keyboard.press("Escape")
    expect(page.locator("#night h2")).to_have_text("Recent runs")
    page.keyboard.press("Escape")
    expect(page.locator("#night")).to_be_hidden()
    page.goto(report["rounds"])
    expect(page.locator(".rounds")).to_contain_text("Simulated" if demo else "Private")
    assert page.evaluate("localStorage.length===0")
    assert not errors, errors
    page.close()


with tempfile.TemporaryDirectory(prefix="claw handoff ") as folder, sync_playwright() as pw:
    tmp = Path(folder)
    project = tmp / "Claw World"
    archive = tmp / "source.zip"
    subprocess.run(["git", "archive", "--format=zip", "-o", archive, "HEAD"], check=True)
    with zipfile.ZipFile(archive) as src:
        src.extractall(project)
    assert not (project / "hq/node_modules").exists()
    seed(project, tmp / "cache")
    preload = tmp / "sensors.mjs"
    preload.write_text(sensors, encoding="utf-8")
    trace = tmp / "calls.txt"
    prefix = tmp / "fake global"
    module = prefix / "node_modules/openclaw/openclaw.mjs"
    module.parent.mkdir(parents=True)
    module.write_text(cli, encoding="utf-8")
    env = {
        "HOME": folder, "USERPROFILE": folder, "APPDATA": folder, "LOCALAPPDATA": folder,
        "TEMP": folder, "TMP": folder, "TMPDIR": folder, "FIXTURE_TRACE": str(trace),
        "NODE_OPTIONS": "--import=" + preload.as_uri(),
        "npm_config_prefix": str(prefix), "npm_config_cache": str(tmp / "cache"),
        "npm_config_offline": "true", "npm_config_update_notifier": "false",
        "npm_config_userconfig": str(tmp / "empty.npmrc"), "CI": "true",
        "PATH": str(node.parent) + os.pathsep + os.defpath,
    }
    if windows:
        root = Path(os.environ["SystemRoot"])
        env.update(SystemRoot=str(root), ComSpec=str(root / "System32/cmd.exe"),
                   PATH=os.pathsep.join(map(str, [node.parent, root / "System32", root])))
        assert Path(run("root", "-g")).resolve() == (prefix / "node_modules").resolve()
    else:
        env["HQ_OPENCLAW_ENTRY"] = str(module)
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                 args=["--disable-webgl"])
    for demo in [False, True]:
        args = ["--", "--demo"] if demo else []
        if demo:
            trace.unlink()
        start = time.monotonic()
        with server(args) as (origin, output):
            assert ("Installing locked HQ dependencies" in output) == (not demo)
            assert not (project / "node_modules").exists()
            report = json.loads(run("run", "--silent", "brief", *args))
            assert report["mode"] == ("simulated" if demo else "private")
            assert report["fresh"] and report["failedLastRuns24h"] == 1
            handover(demo, report, origin)
            assert "HQ already running" in run("run", "setup", *args)
            wrong = [] if demo else ["--", "--demo"]
            run("run", "--silent", "brief", *wrong, code=1)
            verify_links(browser, report, origin, demo)
            if demo:
                run("run", "--silent", "watch", code=1)
            else:
                # The fixture changes after the first reading. No real retry.
                change = Timer(2, lambda: (tmp / "calls.txt.later").write_text(
                    str(int(time.time() * 1000)), encoding="utf-8"))
                change.start()
                try:
                    comparison = json.loads(run("run", "--silent", "watch"))
                finally:
                    change.join()
                assert comparison["changes"]["recovered"] == 1
                assert comparison["changes"]["delivery"]["notDelivered"] == 1
                assert comparison["current"]["failedLastRuns24h"] == 0
                assert "review" not in comparison
                assert "review" not in json.loads(run("run", "--silent", "brief"))
                print("Default watch: later success, delivery still missing, old alert cleared")
        if demo:
            assert not trace.exists()
        else:
            assert set(trace.read_text().splitlines()) == {
                "health --json", "cron list --json", "cron runs --all --limit 100 --json",
                "gateway call sessions.list", "cron runs --all --limit 200 --offset 0 --sort desc --json"}
        print(report["mode"], "clean archive, npm, CLI isolation, reuse, wrong mode, links, shutdown OK",
              round(time.monotonic() - start, 1), "seconds")
    browser.close()
