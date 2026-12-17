"""Fictional-only browser acceptance. No real CLI or network dependencies."""

from pathlib import Path
import os, socket, subprocess, shutil, sys
from isolated import node_env
from playwright.sync_api import sync_playwright, expect


def exercise(a):
    Path("screens").mkdir(exist_ok=True)

    def click(name):
        a.get_by_role("button", name=name, exact=True).first.click()

    def load():
        return a.evaluate("JSON.parse(localStorage.getItem('atelier:local:v1'))")

    def choose():
        a.locator("#unmapped").click()
        a.locator(".option").filter(has_text="GitHub nightly build").click()
        click("Create room")
        a.locator(".shelf button").filter(has_text="Engineering").click()

    expect(a.locator("#desk")).to_contain_text("GitHub nightly build", timeout=15000)
    choose()
    expect(a.locator("#panel")).to_contain_text("GitHub nightly build")
    assert load() is None
    click("Cancel")
    assert load() is None
    a.locator("#plus").click()
    a.locator(".shelf button").filter(has_text="Engineering").click()
    assert load()["rooms"][-1]["sources"] == []
    choose()
    expect(a.locator("canvas.lit")).to_have_count(1, timeout=30000)
    a.screenshot(path="screens/assignment.png")
    click("Create and connect")
    source = load()["rooms"][-1]["sources"]
    assert len(source) == 1 and source[0].startswith("job:")
    expect(a.locator(".detail .state")).to_have_text("Error")
    click("Activity")
    expect(a.locator("#panel")).to_contain_text("GitHub nightly build")
    click("Close")
    click("Edit room")
    click("Duplicate")
    assert load()["rooms"][-1]["sources"] == []
    a.reload()
    assert load()["rooms"][-2]["sources"] == source
    print(
        "Assignment · cancel, ordinary creation, approval, activity, duplicate, reload OK"
    )

    saved = load()
    a.locator("#inventory").click()
    click("Inspect once · local rules")
    expect(a.locator("#title")).to_have_text("Rooms & connections", timeout=20000)
    a.locator("#panel .gold").wait_for()
    click("Cancel")
    assert load() == saved
    a.evaluate("localStorage.clear()")
    # Pause only the first state response. Discovery must never offer approval
    # while the stable IDs are still in flight, even after a fresh page load.
    a.add_init_script("""if (!localStorage.getItem('atelier:local:v1')) {
        const fetchNow = window.fetch.bind(window)
        const gate = new Promise(resolve => {window.releaseSnapshot = resolve})
        window.fetch = async (...args) => {
            const response = await fetchNow(...args)
            if (args[0] === '/state') await gate
            return response
        }
    }""")
    a.reload()
    click("Review setup")
    click("Inspect once · local rules")
    expect(a.locator("#panel")).to_contain_text(
        "Waiting for their local IDs", timeout=15000
    )
    expect(a.locator("#panel .gold")).to_have_count(0)
    assert load() is None
    a.evaluate("window.releaseSnapshot()")
    expect(a.locator("#title")).to_have_text("Rooms & connections", timeout=20000)
    expect(a.locator("#panel .gold")).to_contain_text(
        "2 linked rooms · 3 sources", timeout=15000
    )
    d = a.locator("label.mapping").filter(has_text="Inbox digest")
    expect(d).to_have_count(2)
    assert d.first.inner_text() != d.last.inner_text()
    d.last.locator("select").select_option("")
    expect(a.locator("#panel .gold")).to_contain_text("2 linked rooms · 2 sources")
    a.locator("label.mapping").filter(
        has_text="GitHub nightly build"
    ).scroll_into_view_if_needed()
    a.screenshot(path="screens/connections.png")
    a.locator("#panel .gold").click()
    linked = [r for r in load()["rooms"] if r["sources"]]
    assert len(linked) == 2 and {r["type"] for r in linked} == {
        "post",
        "engineering",
    }, linked
    for r in linked:
        assert r["floor"] == 0 and len(load()["rooms"]) == 2
        expect(
            a.get_by_role("button", name="Enter " + r["name"]).locator(".state")
        ).to_have_text("Running" if r["type"] == "post" else "Error")
    a.reload()
    expect(a.locator("#welcome")).to_be_hidden()
    assert len([r for r in load()["rooms"] if r["sources"]]) == 2
    print(
        "Setup · preserved owner, duplicate names, reject one, approve two, reload OK"
    )


with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
base = "http://127.0.0.1:" + str(port)
proc = subprocess.Popen(
    [shutil.which("node"), "test/fixture-hq.mjs"],
    env=node_env(PORT=str(port)),
    stdout=subprocess.PIPE,
)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        b = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--enable-unsafe-swiftshader"],
        )
        a = b.new_page(viewport=dict(width=1100, height=790), reduced_motion="reduce")
        errors = []
        a.on("pageerror", lambda e: errors.append(e.stack))
        a.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

        def guard(r):
            if r.request.url.startswith(base + "/") and (
                r.request.method == "GET" or r.request.url == base + "/discover"
            ):
                r.continue_()
            else:
                errors.append(r.request.url)
                r.abort()

        a.route("**/*", guard)
        a.goto(base + "/atelier")
        exercise(a)
        assert not errors, errors
        b.close()
finally:
    proc.terminate()
    proc.wait()
