"""Private synthetic HQ only. Optional --baseline points to a prior clean checkout."""
import argparse
from contextlib import contextmanager, ExitStack
from copy import deepcopy
import json
import os
from pathlib import Path
import shutil
import socket
from statistics import median
import subprocess
from tempfile import TemporaryDirectory
from time import perf_counter

from playwright.sync_api import expect, sync_playwright
from isolated import node_env

parser = argparse.ArgumentParser()
parser.add_argument("--baseline", type=Path)
parser.add_argument("--trials", type=int, default=1)
parser.add_argument("--webgl", action="store_true")
args = parser.parse_args()
stored = "localStorage.getItem('atelier:local:v1')"


@contextmanager
def private(checkout):
    with TemporaryDirectory() as tmp, socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = str(probe.getsockname()[1])
        probe.close()
        entry = Path(tmp, "stub.mjs")
        entry.write_text("process.exit(1)")
        env = node_env(HOME=tmp, USERPROFILE=tmp, PATH=tmp, PORT=port, TRACE=str(Path(tmp, "trace")),
                       HQ_OPENCLAW_ENTRY=str(entry), FIXTURE="busy")
        cmd = [shutil.which("node"), "--import", Path("test/personal-fixture.mjs").resolve().as_uri(),
               "scripts/setup.mjs", "--personal"]
        proc = subprocess.Popen(cmd, cwd=checkout, env=env, stdout=subprocess.PIPE, text=True)
        try:
            assert proc.stdout.readline().startswith("Local HQ:")
            result = json.loads(proc.stdout.readline().removeprefix("HQ ready "))
            counts = result["personal"]
            assert result["fresh"] and result["schedules"] == counts["mappedSchedules"] == 29
            assert counts["github"] == dict(status="available", merged7d=4, reviewRequests=2)
            assert "Juniper" not in str(result)
            print("specific / general / mixed subset:", counts["specificSchedules"], counts["fallbackSchedules"],
                  counts["ambiguousSchedules"], flush=True)
            yield result["building"]
        finally:
            proc.terminate()
            proc.wait(timeout=10)


def open_choices(page, phone):
    page.locator('#panorama[data-ready="yes"]').wait_for()
    if phone:
        page.locator(".rail .find-key").tap()
        page.locator(".finder input").fill("why these rooms")
        page.locator(".finder [role=option]").filter(has_text="Why these rooms?").tap()
    else:
        page.locator(".arrival .setup-info").click()
    expect(page.locator("#title")).to_have_text("Why these rooms?")
    expect(page.locator("#panel")).to_contain_text("of 29 schedules linked")
    expect(page.locator("#panel")).to_contain_text("4 of your PRs merged")


def exact_move(layout, key, destination):
    expected = deepcopy(layout)
    owner, = [r for r in expected["rooms"] if key in r["sources"]]
    owner["sources"].remove(key)
    next(r for r in expected["rooms"] if r["type"] == destination)["sources"].append(key)
    return expected


def check(browser, url, old, phone, exercise):
    page = browser.new_page(viewport=dict(width=320 if phone else 1280, height=640 if phone else 720),
                            has_touch=phone, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    origin = url.split("/atelier")[0]
    changes = {}

    def guard(route):
        req = route.request
        if req.method != "GET" or not req.url.startswith(origin + "/"):
            errors.append(req.url)
            return route.abort()
        if req.url == origin + "/state" and changes:
            response = route.fetch()
            data = response.json()
            data.update(changes)
            return route.fulfill(response=response, json=data)
        route.continue_()

    page.route("**/*", guard)
    page.goto(url)
    open_choices(page, phone)
    expect(page.locator("#panel")).to_contain_text("29 of 29 schedules linked")
    if args.webgl:
        assert page.locator(".vista canvas").first.evaluate("c=>!!c.getContext('webgl2')")
    raw = page.evaluate(stored)
    layout = json.loads(raw)
    state = page.evaluate("async () => (await fetch('/state')).json()")
    key = "job:" + next(j["id"] for j in state["jobs"] if j["name"] == "Juniper check")
    expected = exact_move(layout, key, "post")
    search = page.get_by_role("searchbox", name="Find a schedule or room")
    post = page.get_by_role("button", name="Move to Post Office", exact=True)
    review = page.get_by_role("button", name="Review schedules")
    choose = page.get_by_label("Linked schedule")
    target = page.get_by_label("Move to room")
    move = page.get_by_role("button", name="Move schedule", exact=True)
    drawer = page.locator("#drawer")
    if not old:
        expect(page.locator(".personal-groups")).to_contain_text("9 without a match")
        if not phone:
            expect(search).to_be_focused()
    elif not phone:
        expect(page.locator("#close")).to_be_focused()

    # From opening the same drawer to the same saved edit. Give the old
    # numbered selects the best case: their exact ordinals are already known.
    start = perf_counter()
    presses = []
    if phone:
        if old:
            review.tap()
            choose.select_option(index=20)
            target.select_option(index=1)
            move.tap()
        else:
            search.tap()
            page.keyboard.type("ju")
            post.tap()
    else:
        presses = ["Tab", "Enter", "2", "1", "Tab", "2", "Tab", "Enter"] if old else [
            "j", "u", "Tab", "Tab", "Enter"]
        for press in presses:
            page.keyboard.press(press)
    changed = json.loads(page.evaluate(stored))
    elapsed = perf_counter() - start
    assert changed == expected, page.evaluate("document.activeElement.outerHTML.slice(0,160)")
    assert drawer.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    assert not errors, errors
    if exercise and not old:
        edge_cases(page, phone, search, post, drawer, raw, state, key, changes)
        assert not errors, errors
    page.close()
    return elapsed, len(presses), presses.count("Tab")


def edge_cases(page, phone, search, post, drawer, raw, state, key, changes):
    undo = page.get_by_role("button", name="Undo move")
    expect(undo).to_be_focused()
    page.keyboard.press("Enter")
    assert page.evaluate(stored) == raw
    search.fill("juniper")
    assert drawer.evaluate("e => e.scrollWidth <= e.clientWidth + 1")
    if os.getenv("CAPTURE"):
        page.screenshot(path=Path(os.environ["CAPTURE"], "phone.png" if phone else "desktop.png"))
    page.get_by_role("button", name="Cancel", exact=True).click()
    assert page.evaluate(stored) == raw

    groups = page.locator(".personal-groups")
    search.fill("no such schedule")
    expect(groups.get_by_role("status")).to_contain_text("0 matching")
    search.fill("")
    if os.getenv("CAPTURE"):
        page.screenshot(path=Path(os.environ["CAPTURE"], "overview-phone.png" if phone else "overview.png"))
    groups.get_by_text("Browse by room", exact=False).first.click()
    general = groups.locator("details details").filter(has_text="Automation").first
    general.locator("summary").click()
    expect(general.get_by_role("button")).to_have_count(12)
    expect(general).to_contain_text("Multiple topics")
    expect(general).to_contain_text("Juniper check")
    public_text = groups.inner_text()
    assert not any(k in public_text for r in json.loads(raw)["rooms"] for k in r["sources"] if k.startswith("job:"))
    if os.getenv("CAPTURE"):
        page.screenshot(path=Path(os.environ["CAPTURE"], "list-phone.png" if phone else "list.png"))
    search.fill("CI pipeline &")
    expect(groups).to_contain_text("Engineering / Post Office")
    assert page.evaluate(stored) == raw
    search.fill("Evening digest")
    twins = groups.get_by_role("button").filter(has_text="Evening digest")
    expect(twins).to_have_count(2)
    expect(twins.nth(1)).to_contain_text("2 of 2 · Next")
    twins.nth(1).click()
    expect(groups).to_contain_text("Evening digest · 2 of 2")
    post.focus()
    page.keyboard.down("Enter")
    page.keyboard.down("Enter")  # held key must not immediately trigger Undo
    page.keyboard.up("Enter")
    twin = [j for j in state["jobs"] if j["name"] == "Evening digest"][1]
    assert json.loads(page.evaluate(stored)) == exact_move(json.loads(raw), "job:" + twin["id"], "post")
    undo.click()
    assert page.evaluate(stored) == raw  # restore the exact middle position

    def reload(layout):
        page.evaluate("v => localStorage.setItem('atelier:local:v1', JSON.stringify(v))", layout)
        page.reload()
        open_choices(page, phone)

    custom = json.loads(raw)
    by_type = {r["type"]: r for r in custom["rooms"]}
    by_type["post"]["name"] = by_type["engineering"]["name"] = "Dispatch"
    by_type["automation"]["name"] = "Overflow"
    by_type["storage"]["hidden"] = True
    by_type["storage"]["sources"].append(key)
    reload(custom)
    search.fill("juniper")
    expect(groups).to_contain_text("Shared connection")
    expect(groups.get_by_role("button", name="Move to", exact=False)).to_have_count(0)
    assert json.loads(page.evaluate(stored)) == custom
    by_type["storage"]["sources"].remove(key)
    reload(custom)
    search.fill("Overflow")
    expect(groups).to_contain_text("Juniper check")
    search.fill("juniper")
    dispatch = groups.get_by_role("button", name="Move to Dispatch", exact=False)
    expect(dispatch).to_have_count(2)
    assert len(set(dispatch.all_text_contents())) == 2
    dispatch.nth(1).click()
    changed = exact_move(custom, key, "post")
    assert json.loads(page.evaluate(stored)) == changed
    page.reload()
    open_choices(page, phone)
    search.fill("juniper")
    expect(groups).to_contain_text("Move from Dispatch")
    assert json.loads(page.evaluate(stored)) == changed
    to_general = groups.get_by_role("button", name="Move to Overflow")
    to_general.click()
    assert json.loads(page.evaluate(stored)) == custom
    elsewhere = page.evaluate(stored) + " "
    page.evaluate("v=>localStorage.setItem('atelier:local:v1', v)", elsewhere)
    undo.click()
    expect(groups.get_by_role("status")).to_contain_text("another tab")
    assert page.evaluate(stored) == elsewhere
    if phone or args.webgl:
        return
    reload(json.loads(raw))
    search.fill("juniper")
    page.evaluate("""() => {Storage.prototype.setItem = () => { throw Error("denied") }}""")
    post.click()
    expect(groups).to_contain_text("Could not save")
    assert page.evaluate(stored) == raw
    page.reload()
    open_choices(page, phone)
    search.fill("juniper")
    for change in [{"jobs": [dict(j, name="Renamed") if "job:" + j["id"] == key else j for j in state["jobs"]]},
                   {"jobsPartial": True}, {"time": state["time"] - 120000}]:
        changes.clear()
        changes.update(change)
        with page.expect_response("**/state", timeout=12000) as response:
            pass
        actual = response.value.json()
        assert all(actual.get(k) == v for k, v in change.items())
        page.wait_for_timeout(150)
        post.click()
        expect(groups).to_contain_text("Nothing moved")
        assert page.evaluate(stored) == raw
    page.keyboard.press("Escape")
    page.locator(".arrival .setup-info").click()
    expect(page.locator("#panel")).to_contain_text("Full schedule coverage is unknown")
    expect(search).to_have_count(0)
    print("PASS namesakes, shared & hidden links, saved edits, cross-tab undo, denied writes, rename, partial, stale")


with ExitStack() as stack:
    pw = stack.enter_context(sync_playwright())
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,
                                  args=["--enable-unsafe-swiftshader" if args.webgl else "--disable-webgl"])
    stack.callback(browser.close)
    urls = {False: stack.enter_context(private(Path.cwd()))}
    if args.baseline:
        urls[True] = stack.enter_context(private(args.baseline))
    for phone in [False, True]:
        times = {old: [] for old in urls}
        for i in range(args.trials):
            for old in sorted(urls, reverse=i % 2 == 0):
                elapsed, keys, tabs = check(browser, urls[old], old, phone, i == 0)
                times[old].append(elapsed)
                if i == 0:
                    print("old" if old else "new", "phone" if phone else "desktop", "keys", keys, "tabs", tabs, flush=True)
        for old, samples in times.items():
            print("old" if old else "new", len(samples), "median seconds", round(median(samples), 3), flush=True)
