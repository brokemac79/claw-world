"""Only fictional work. Run from the repo root. Optional --offline uses scripts/showroom.mjs output."""

import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from contextlib import contextmanager
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

node = shutil.which("node")
screens = Path("screens")
screens.mkdir(exist_ok=True)


@contextmanager
def fixture(demo):
    if demo and "--offline" in sys.argv:
        path = (screens / "Claw-HQ.html").resolve()
        assert path.is_file()
        yield path.as_uri(), path.as_uri() + "#design"
        return
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = str(s.getsockname()[1])
    env = node_env(PORT=port)
    flag = ["--demo"] if demo else []
    args = ["scripts/setup.mjs", *flag] if demo else ["test/fixture-hq.mjs"]
    proc = subprocess.Popen([node, *args], stdout=subprocess.PIPE, env=env)
    try:
        assert proc.stdout.readline()
        raw = subprocess.check_output(
            [node, "scripts/brief.mjs", *flag], env=env, timeout=40
        )
        report = json.loads(raw)
        assert report["designEstimate"]["firstReason"] == "failed schedule"
        assert report["designEstimate"]["matchedSchedules"] == (11 if demo else 3)
        assert all(
            term not in raw
            for term in [b"GitHub", b"Inbox", b"sample6", b"ash", b"Engineering"]
        )
        origin = "http://127.0.0.1:" + port
        assert report["design"] == origin + "/atelier#design"
        print(report, flush=True)
        yield origin + "/", report["design"]
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        with socket.socket() as s:
            assert s.connect_ex(("127.0.0.1", int(port))) != 0


def exercise(browser, demo, base, url):
    offline = base.startswith("file:")
    context = browser.new_context(
        viewport=dict(width=1280, height=720), reduced_motion="reduce", offline=offline
    )
    p = context.new_page()
    p.set_default_timeout(45000)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    mode = "demo" if demo else "private"
    key = "atelier:sample:v1" if demo else "atelier:local:v1"

    def guard(route):
        req = route.request
        if (
            req.method != "GET"
            or not req.url.startswith(base)
            or "?" in req.url
            or req.url.endswith(("/design", "/discover"))
        ):
            errors.append(req.url)
            route.abort()
        else:
            route.continue_()

    p.route("**/*", guard)

    def current():
        return p.evaluate("key=>localStorage.getItem(key)", key)

    sheet = p.locator("#folio")

    def click(name):
        p.get_by_role("button", name=name, exact=True).click()

    def capture(name):
        assert sheet.evaluate(
            "d=>[d,d.querySelector('.folio-body')].every(el=>el.scrollWidth<=el.clientWidth+1)"
        )
        p.screenshot(path=str(screens / ("design-" + mode + "-" + name + ".png")))

    p.goto(url)
    expect(sheet.locator(".ticket")).to_contain_text("failed", timeout=25000)
    expect(sheet.locator(".ticket")).to_contain_text("Engineering")
    expect(sheet.locator(".model-room")).to_have_count(12 if demo else 3)
    p.evaluate(
        "Promise.all([...document.querySelectorAll('#folio img')].map(i=>i.decode()))"
    )
    capture("plan")
    assert not current()
    if "--walk" in sys.argv:
        click("London · 17 rooms")
        expect(sheet.locator(".model-room")).to_have_count(17)
        expect(sheet.locator(".model-room.spare")).to_have_count(5 if demo else 14)
        expect(sheet.locator(".ticket")).to_contain_text("Engineering")
        p.evaluate("Promise.all([...document.querySelectorAll('#folio img')].map(i=>i.decode()))")
        capture("skyline")
        sheet.locator(".model-room.spare").first.click()
        expect(sheet.locator(".ticket")).to_contain_text("No connections")
        click("Walk inside →")
        model = sheet.locator(".plan-walk")
        expect(model).to_have_attribute("data-ready", "yes", timeout=90000)
        expect(model.locator(".window")).to_have_count(17)
        expect(model.locator(".vista.illustrated")).to_have_count(int("--no-webgl" in sys.argv))
        assert model.locator(".window").evaluate_all("els => els.every(e => e.dataset.state==='idle')")
        assert model.locator(".window").evaluate_all("els => els.every(e => e.title.endsWith(' · Preview'))")
        expect(model.locator(".window.priority")).to_have_count(0)
        assert not current()
        assert "GitHub nightly" not in sheet.inner_text()
        assert "Release build" not in sheet.inner_text()
        capture("walk")
        for w, h in [(320, 568), (667, 375), (390, 844)]:
            p.set_viewport_size(dict(width=w, height=h))
            expect(model.locator(".vista")).to_be_in_viewport(ratio=1)
            assert model.locator(".vista").evaluate("el=>el.clientHeight>150")
            capture("walk-" + str(w))
            expect(sheet.get_by_text("‹ Floor plan", exact=True)).to_be_in_viewport(ratio=1)
            expect(sheet.get_by_text("Review rooms & links →", exact=True)).to_be_in_viewport(ratio=1)
        click("Zoom to Headquarters")
        expect(model.locator(".window:visible")).to_have_count(8)
        click("Engineering · Preview")
        expect(model.locator(".rail")).to_contain_text("Engineering · Preview")
        for name in ["Postcard", "Edit room", "Activity"]:
            expect(model.get_by_role("button", name=name, exact=True)).to_have_count(0)
        capture("model-room")
        p.keyboard.press("Escape")
        expect(model).to_have_count(0)
        expect(sheet.locator(".model-room")).to_have_count(17)
        click("Review rooms & links →")
        assert not current()
        expect(sheet.locator(".spare-list")).to_contain_text("without links")
        source = 'job:sample6'
        if not demo:
            expect(sheet.locator("input:checked")).to_have_count(3)
            source = sheet.locator(".pick").filter(has_text="GitHub nightly build").inner_text().split(' · ')[-1]
            sheet.get_by_label("GitHub nightly build", exact=False).check()
        click("‹ Preview")
        click("Compact")
        expect(sheet.locator(".model-room")).to_have_count(12 if demo else 3)
        click("London · 17 rooms")
        click("Review rooms & links →")
        click("Accept & link 11" if demo else "Accept & link 1")
        expect(p.locator("#revert")).to_be_focused()
        saved = json.loads(current())["rooms"]
        assert len(saved) == 17
        assert [sum(r['floor'] == f for r in saved) for f in [-1,0,1,2]] == [4,8,3,2]
        links = [k for r in saved for k in r['sources']]
        assert len(links) == (11 if demo else 1) and all(k.startswith('job:') for k in links)
        assert saved[6]['type'] == 'engineering'
        assert saved[6]['sources'] == [source]
        click("Visit my HQ →")
        expect(p.locator("#panorama")).to_have_attribute("data-ready", "yes", timeout=90000)
        expect(p.locator("#panorama .window.priority")).to_have_attribute("title", "Engineering · Error")
        click("Edit HQ")
        click("Undo design")
        assert not current()
        p.set_viewport_size(dict(width=1280, height=720))
        p.locator("#design").click()
        expect(sheet.locator(".model-room")).to_have_count(12 if demo else 3)
        print(mode, "walkthrough, link isolation, London, live room and undo OK", flush=True)
    click("Post Office")
    expect(sheet.locator(".ticket")).to_contain_text(
        "Morning post" if demo else "Inbox digest"
    )
    for w, h in [(320, 640), (390, 844)]:
        p.set_viewport_size(dict(width=w, height=h))
        capture(str(w))
    click("Review rooms & links →")
    capture("links")
    expect(sheet.locator("input:checked")).to_have_count(23 if demo else 3)
    if not demo:
        inbox = sheet.locator(".pick").filter(has_text="Inbox digest")
        expect(inbox).to_have_count(2)
        assert inbox.first.inner_text() != inbox.last.inner_text()
        inbox.first.locator("input").check()
    click("Cancel")
    assert not current()
    p.set_viewport_size(dict(width=320, height=640))
    p.locator("#design").evaluate("b=>b.scrollIntoView()")
    p.locator("#design").click()
    click("Review rooms & links →")
    capture("review")
    if not demo:
        click("Accept without links")
        expect(p.locator("#revert")).to_be_visible()
        assert not any(r["sources"] for r in json.loads(current())["rooms"])
        click("Undo design")
        assert not current()
        p.locator("#design").click()
        click("Review rooms & links →")
        sheet.get_by_label("GitHub nightly build", exact=False).check()
        inbox.last.locator("input").check()
    sheet.get_by_label("Control Room", exact=True).uncheck()
    click("‹ Preview")
    expect(sheet.locator(".model-room")).to_have_count(11 if demo else 2)
    click("Review rooms & links →")
    assert not current()
    click("Accept & link 11" if demo else "Accept & link 2")
    expect(p.locator("#revert")).to_be_focused()
    expect(p.locator("#revert")).to_be_in_viewport()
    p.set_viewport_size(dict(width=1280, height=720))
    saved = json.loads(current())
    assert len(saved["rooms"]) == (11 if demo else 2)
    assert len(saved["rooms"][0]["sources"]) == 1
    expect(
        p.get_by_role("button", name="Enter Engineering").locator(".state")
    ).to_have_text("Error")
    click("Undo design")
    assert not current()
    expect(p.locator("#revert")).to_be_hidden()
    if not demo:
        protect(p, base, key, current, click)
    assert not errors, errors
    print(mode, "preview, mobile, cancel, opt-in, accept & undo OK", flush=True)
    context.close()


def protect(p, base, key, current, click):
    # Owner edits and imports, a hidden binding and a nonstandard floor.
    raw = p.evaluate(
        """async key=>{
        const {room}=await import('/atelier/catalogue.js')
        const r=room('engineering',3)
        r.name='My original lab'
        r.furniture='Botanicals'
        r.hidden=true
        const state=await (await fetch('/state')).json()
        r.sources=['job:'+state.jobs.find(j=>j.name==='GitHub nightly build').id]
        const extras=[{version:1,id:'local-pot',name:'Planter',about:'Seeds',design:'garden',theme:'Lagoon',furniture:'Original',source:'pot'}]
        const value=JSON.stringify({version:1,rooms:[r,room('post')],extras},null,2)
        localStorage.setItem(key,value)
        return value
    }""",
        key,
    )
    p.goto(base + "atelier")
    p.reload()

    def review():
        p.locator("#design").click()
        click("Review rooms & links →")
        expect(p.locator("#folio")).not_to_contain_text("GitHub nightly build")
        expect(p.locator("#folio")).to_contain_text("Post Office 2")

    review()
    click("Accept without links")
    expect(p.locator("#revert")).to_be_visible()
    assert json.loads(current())["rooms"][:2] == json.loads(raw)["rooms"]
    assert json.loads(current())["extras"] == json.loads(raw)["extras"]
    click("Undo design")
    assert current() == raw
    review()
    # A concurrent tab changes the same saved layout after preview.
    other = p.context.new_page()
    other.route(
        "**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort()
    )
    other.goto(base + "atelier/catalogue.js")
    changed = raw.replace("My original lab", "From another tab")

    def store(value):
        other.evaluate("([key,value])=>localStorage.setItem(key,value)", [key, value])

    store(changed)
    click("Accept without links")
    expect(p.locator("#folio")).to_contain_text("another tab")
    assert current() == changed
    click("Cancel")
    p.reload()
    review()
    click("Accept without links")
    expect(p.locator("#revert")).to_be_visible()
    store(raw)
    click("Undo design")
    assert current() == raw
    expect(p.locator("#notice")).to_contain_text("another tab")
    other.close()
    p.reload()
    review()
    click("Accept without links")
    expect(p.locator("#revert")).to_be_visible()
    click("Enter Post Office 2")
    click("Edit room")
    name = p.get_by_label("Room name", exact=True)
    name.fill("Late edit")
    name.press("Tab")
    click("Done")
    expect(p.locator("#revert")).to_be_hidden()
    saved = current()
    p.reload()
    assert "Late edit" in saved and saved == current()
    print(
        "Saved imports, hidden mapping, exact undo, stale tabs and later edit reload OK",
        flush=True,
    )

    # Hold application to a fresh local snapshot, not a stale ID or a name.
    response = {"jobs": [{"id": "fixture", "name": "Inbox one"}]}

    def snapshot(route):
        import time

        now = int(time.time() * 1000)
        route.fulfill(
            json={"ok": True, "time": now, "serverTime": now, "runs": [], **response}
        )

    p.route(base + "state", snapshot)
    p.locator("#design").click()
    click("Review rooms & links →")
    p.get_by_label("Inbox one", exact=False).check()
    response["jobs"][0]["name"] = "Changed"
    click("Accept & link 1")
    expect(p.locator("#folio")).to_contain_text("went stale")
    click("Cancel")
    for data, message in [
        ({"jobs": []}, "No schedules"),
        (
            {"jobs": [{"name": "Inbox <img src=x onerror=alert(1)>", "id": "bad"}]},
            "No clear",
        ),
        ({"jobs": [], "offline": True}, "No fresh"),
    ]:
        response.clear()
        response.update(data)
        p.locator("#design").click()
        expect(p.locator("#folio")).to_contain_text(message)
        expect(p.locator("#folio img")).to_have_count(0)
        click("Keep current HQ")
        assert current() == saved
    print("Changed source, empty, hostile and stale snapshots rejected OK", flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=[
            "--disable-webgl"
            if "--no-webgl" in sys.argv
            else "--enable-unsafe-swiftshader"
        ],
    )
    for demo in (True, False):
        with fixture(demo) as (base, url):
            exercise(b, demo, base, url)
    b.close()
