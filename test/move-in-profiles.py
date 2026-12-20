"""Actual npm command, detached loopback HQs, synthetic CLI and GitHub only."""
import json
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from playwright.sync_api import Error, expect, sync_playwright
from isolated import node_env

with TemporaryDirectory(prefix="HQ profiles ") as tmp, sync_playwright() as pw:
    root = Path(tmp)
    entry = root / "stub.mjs"
    entry.write_text("process.exit(1)")
    names = ["home", "work", "studio"]
    for name in names:
        folder = root / (".openclaw-" + name)
        folder.mkdir()
        (folder / "openclaw.json").write_text("{}")
    preload = Path("test/personal-fixture.mjs").resolve().as_uri()
    trace = root / "trace"
    env = node_env(HOME=tmp, USERPROFILE=tmp, TMPDIR=tmp, TEMP=tmp, TMP=tmp,
                   PATH=str(Path(shutil.which("node")).parent), TRACE=str(trace),
                   NODE_OPTIONS="--import=" + preload, HQ_OPENCLAW_ENTRY=str(entry),
                   npm_config_offline="true", npm_config_update_notifier="false")
    if os.name == "posix":
        (root / "sh").symlink_to("/bin/sh")
        (root / "node").symlink_to(shutil.which("node"))
        env["PATH"] = tmp

    def run(group, *flags, fixture=""):
        cmd = [shutil.which("npm"), "run", "--silent", "move-in", "--", "--profiles", ",".join(group), *flags]
        r = subprocess.run(cmd, env=dict(env, FIXTURE=fixture), capture_output=True, text=True, timeout=45)
        assert r.returncode == 0, (r.stderr, r.stdout)
        assert not any(word in r.stdout + r.stderr for word in names + ["PRIVATE_FIXTURE", "instanceKey", "digest"])
        if "--brief" in flags:
            return r.stdout
        result = json.loads(r.stdout)
        assert result["status"] == "complete"
        assert [hq["slot"] for hq in result["hqs"]] == list(range(1, len(group)+1))
        return result

    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None, args=["--disable-webgl"])
    pages = {}
    errors = []

    def visit(name, hq):
        url = urlsplit(hq["building"])
        assert url.hostname == "127.0.0.1" and url.port
        origin = "http://127.0.0.1:" + str(url.port)
        page = pages[name] = browser.new_page(reduced_motion="reduce")
        page.set_default_timeout(15000)

        def guard(route):
            req = route.request
            if req.method == "GET" and req.url.startswith(origin + "/"):
                return route.continue_()
            errors.append(req.url)
            route.abort()

        page.route("**/*", guard)
        page.on("pageerror", lambda err: errors.append(str(err)))
        assert hq["mode"] == "private" and hq["fresh"]
        assert "github" not in hq and "github" not in hq["personal"]
        assert hq["personal"]["mappedSchedules"] == hq["schedules"] == (3 if name == "studio" else 4)
        assert hq["failedLastRuns24h"] == hq["waitingSessions"] == 1
        for key, fragment in [("building", "shift"), ("review", "attention"), ("rounds", "rounds"), ("recent", "recent")]:
            assert hq[key] == origin + "/atelier#" + fragment
            page.goto("about:blank")
            page.goto(hq[key])
            page.locator('#panorama[data-ready="yes"]').wait_for()
            expect(page).to_have_title(name + " · Private Claw HQ")
            if key == "building":
                expect(page.locator("#address")).to_have_text(name)
                assert page.evaluate("async () => (await (await fetch('/state')).json()).jobs[0].name") == name + " build"
            elif key == "review":
                expect(page.locator(".rail .reading")).to_contain_text("Error")
                page.get_by_role("button", name="Activity", exact=True).click()
                expect(page.locator("#panel")).to_contain_text(name + " build")
            elif key == "rounds":
                expect(page.locator(".rounds-story")).to_contain_text(str(hq["schedules"]) + " schedules")
            else:
                expect(page.locator(".rewind-caption")).to_contain_text(name + " build")
            assert not errors, errors

    def closed(name):
        try:
            pages[name].reload(timeout=5000)
        except Error as err:
            assert "ERR_CONNECTION_REFUSED" in str(err), err
        else:
            raise AssertionError("HQ still listening")

    try:
        pair = run(names[:2])
        assert pair["github"]["merged7d"] == 4 and pair["github"]["reviewRequests"] == 2
        for name, hq in zip(names, pair["hqs"]):
            assert hq["started"]
            visit(name, hq)
        print("PASS two: private links, exact Activity, rounds, recent runs, one account", flush=True)
        trio = run(names, fixture="later-reading")
        assert trio["github"] == dict(scope="account", merged7d=None, merged7dStatus="conflict",
                                      reviewRequests=2, reviewRequestsStatus="available")
        assert [hq["started"] for hq in trio["hqs"]] == [False, False, True]
        assert len({hq["building"] for hq in trio["hqs"]}) == 3
        for old, new in zip(pair["hqs"], trio["hqs"]):
            assert old["building"] == new["building"]
        chat = run(names, "--brief")
        assert chat.count("Shared GitHub account") == 1
        assert "Merged PRs in 7 days conflicting readings" in chat
        assert "Open review requests 2" in chat
        for hq in trio["hqs"]:
            assert chat.count(hq["building"]) == chat.count(hq["review"]) == 1
            assert hq["rounds"] not in chat and hq["recent"] not in chat
        print("PASS chat: exact review links, one shared total, conflict preserved", flush=True)
        visit(names[2], trio["hqs"][2])
        assert not errors, errors
        assert run(["work"], "--stop")["hqs"][0]["status"] == "stop-requested"
        closed("work")
        for name in ["home", "studio"]:
            pages[name].reload()
            expect(pages[name].locator(".rewind-caption")).to_contain_text(name + " build")
        run(["studio", "home"], "--stop")
        closed("home")
        closed("studio")
        print("PASS three: per-instance coverage, conflict, selective stop and live neighbours", flush=True)
        before = trace.read_text().splitlines().count("gh")
        assert before == 6
        local = run(names, "--no-github")
        assert local["github"]["status"] == "disabled"
        assert "GitHub" not in run(names, "--no-github", "--brief")
        for name, hq in zip(names, local["hqs"]):
            pages[name].goto(hq["building"])
            expect(pages[name].locator("#address")).to_have_text(name)
        assert trace.read_text().splitlines().count("gh") == before
        run(names, "--stop")
        for name in names:
            closed(name)
        assert not list(root.glob("*.session"))
        print("PASS three local-only: no GitHub calls, all listeners closed")
    finally:
        browser.close()
        run(names, "--stop")
