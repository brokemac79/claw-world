"""Run here with an optional previous checkout for paired offline browser trials."""
import json, os, shutil, socket, subprocess, sys, time
from contextlib import contextmanager, ExitStack
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from isolated import node_env


@contextmanager
def fixture(root):
    with TemporaryDirectory() as tmp:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1', 0))
            port = str(sock.getsockname()[1])
        entry = Path(tmp, 'stub.mjs')
        entry.write_text('process.exit(1)')
        env = node_env(PATH=tmp, HOME=tmp, PORT=port, HQ_OPENCLAW_ENTRY=str(entry), TRACE=str(Path(tmp, 'trace')))
        proc = subprocess.Popen([shutil.which('node'), '--import', (root/'test/personal-fixture.mjs').as_uri(),
                                 'scripts/setup.mjs', '--personal'], cwd=root, env=env, stdout=subprocess.PIPE, text=True)
        try:
            assert proc.stdout.readline().startswith('Local HQ:')
            url = json.loads(proc.stdout.readline().removeprefix('HQ ready '))['building']
            assert url.startswith('http://127.0.0.1:' + port + '/')
            yield url
        finally:
            proc.terminate()
            proc.wait(timeout=10)


def reading(data):
    hour = 3600000
    start = 1893542400000  # synthetic UTC midnight
    a, b, c, d = [j['id'] for j in data['jobs']]
    for j, name in zip(data['jobs'], ['Kites', 'Lanterns', 'Lanterns', 'Ribbons']):
        j['name'] = name
    rows = []

    def finish(job, h, result='ok', delivery='delivered'):
        rows.append(dict(id='fixture'+str(len(rows)), job=job, name='Synthetic', result=result,
                         end=start+int(h*hour), delivery=delivery))
    for i in range(65):
        finish([a,b,c,d][i % 4], i/4)
    finish(a, 17, 'error', 'not-delivered')
    finish(b, 18, 'error', 'unknown')
    finish(c, 19, 'error', 'not-requested')
    finish(d, 20, 'error', 'delivered')
    finish(b, 21, 'error', 'unknown')
    finish(d, 22, 'ok', 'not-delivered')
    finish(a, 23, 'error', 'not-delivered')
    finish(b, 24)
    finish(c, 25, 'skipped', 'unknown')
    finish(a, 26, 'error', 'unknown')
    data.update(time=start+36*hour, serverTime=start+36*hour, jobsPartial=False, runsPartial=False, runs=rows[::-1])
    return data


# Each answer is (schedule, failure count, last failed time and delivery, later evidence).
answers = [
    ('Lanterns · 1 of 2', 2, '21:00', 'Delivery unknown', 'Run recovered', 'Delivery reported'),
    ('Lanterns · 2 of 2', 1, '19:00', 'Not requested', 'Recovery unknown', ''),
    ('Ribbons', 1, '20:00', 'Delivery reported', 'Run recovered', 'Not delivered'),
    ('Kites', 2, '23:00', 'Not delivered', 'Later run failed', 'Delivery unknown'),
]


def page_for(browser, url, width, variant=None):
    page = browser.new_page(viewport=dict(width=width, height=720 if width > 500 else 640),
                            timezone_id='UTC', reduced_motion='reduce', has_touch=width < 500, service_workers='block')
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def route(r):
        u = r.request.url
        if not u.startswith(url.split('/atelier')[0]+'/') or r.request.method != 'GET' or '/ledger/' in u:
            errors.append('unexpected request')
            return r.abort()
        if u.endswith('/state'):
            data = reading(r.fetch().json())
            if variant == 'late':
                data['time'] = data['serverTime'] = data['time'] + 12*3600000 - 30000
                data['runsPartial'] = True
                for row in data['runs']:
                    if row['result'] == 'error' and row['job'] == data['jobs'][0]['id']:
                        row['job'] = 'former'
            elif variant == 'empty':
                data['runs'] = []
            return r.fulfill(json=data)
        r.continue_()
    page.route('**/*', route)
    page.goto(url)
    page.locator('#panorama[data-ready=yes]').wait_for(timeout=30000)
    expect(page.locator('.yesterday-key')).to_contain_text('No records' if variant == 'empty' else '6 failed')
    return page


def measure(browser, url, old, width):
    p = page_for(browser, url, width)
    q = p.locator
    actions = tabs = 0

    def activate(element):
        nonlocal actions, tabs
        if width < 500:
            element.tap()
        else:
            # Count actual Tab presses. No locator.press(), which would move focus for free.
            expect(element).to_be_visible()
            for _ in range(35):
                if element.evaluate('e => e === document.activeElement'):
                    break
                p.keyboard.press('Tab')
                tabs += 1
            expect(element).to_be_focused()
            p.keyboard.press('Enter')
        actions += 1

    def evidence(answer):
        title, _, clock, receipt, later, delivery = answer
        box = q('.day-evidence')
        expect(box).to_be_visible()
        text = box.inner_text()
        assert all(s in text for s in (title, clock, 'Failed · '+receipt, later, delivery)), text

    if width >= 500:
        q('.yesterday-key').focus()
    start = time.perf_counter()
    activate(q('.yesterday-key'))
    if old:
        activate(q('.day-filters button').filter(has_text='Failed'))
        for answer in sorted(answers, key=lambda item: item[2]):
            title, count, clock, *_ = answer
            matches = q('.day-lines li').filter(has_text=title)
            assert matches.count() == count
            activate(matches.filter(has_text=clock).locator('button'))
            evidence(answer)
            if answer != answers[-1]:
                activate(q('.day-return'))
    else:
        cards = q('.day-case')
        expect(cards).to_have_count(4)
        values = cards.all_inner_texts()
        for title, count, clock, receipt, later, delivery in answers:
            card, = [s for s in values if title in s]
            assert all(s in card for s in (str(count)+' failed', clock, receipt, later, delivery)), card
        activate(cards.filter(has_text='Kites'))
        evidence(answers[-1])
    elapsed = time.perf_counter() - start
    assert not errors, errors
    p.context.close()
    return actions, tabs, elapsed


def check_controls(browser, url):
    p = page_for(browser, url, 320)
    q = p.locator
    p.evaluate("""() => {
        window.saved=[]
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{
          if(window.deny) throw Error('denied')
          saved.push(s)
        }}})
    }""")
    q('.yesterday-key').tap()
    expect(q('.day-case').first).to_be_in_viewport(ratio=1)
    assert q('#drawer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert q('.day-case').count() == 4
    assert q('.day-lines li').count() == 72
    expect(q('.case-receipts')).to_contain_text('1 delivery reported, 1 not delivered')
    for title, count, clock, _, _, _ in answers:
        key = q('.day-case').filter(has_text=title)
        key.tap()
        expect(q('.day-evidence')).to_contain_text(title)
        expect(q('.day-evidence')).to_contain_text(clock)
        q('.day-return').tap()
        expect(key).to_be_focused()
    copy = q('.day-copy')
    assert not p.evaluate('saved.length')
    copy.tap()
    expect(q('.day-note')).to_contain_text('Nothing sent')
    handover, = p.evaluate('saved')
    assert '6 failed across 4 schedules' in handover and '1 latest failed, 1 status unknown, 2 recovered' in handover
    assert 'Recoveries: 1 delivery reported, 1 not delivered' in handover
    assert not any(x in handover for x in ('Kites','Lanterns','Ribbons','fixture','UTC','http','job:', '23:00'))
    p.evaluate('deny=true')
    copy.focus()
    p.keyboard.press('Enter')
    text = q('.day-review textarea')
    expect(text).to_be_focused()
    assert text.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)') == handover
    p.evaluate('deny=false; Date.now=()=>Number.MAX_SAFE_INTEGER')
    copy.tap()
    expect(copy).to_be_disabled()
    expect(text).to_be_hidden()
    assert len(p.evaluate('saved')) == 1
    assert not errors, errors
    p.context.close()
    print('PASS exact issue and return, same-name schedules, anonymous copy, denied clipboard, expiry')


def boundaries(browser, url):
    p = page_for(browser, url, 320, 'late')
    q = p.locator
    q('.yesterday-key').tap()
    expect(q('.day-review')).to_contain_text('Partial history')
    expect(q('.case-ok')).to_have_count(0)
    q('.day-case').filter(has_text='Unlisted').tap()
    expect(q('.day-lines li')).to_have_count(2)
    expect(q('.day-lines li').last).to_be_focused()
    expect(q('.day-lines li').last).to_contain_text('23:00')
    expect(q('.day-lines li').last).to_contain_text('Check links')
    p.evaluate('const current=Date.now(); Date.now=()=>current+31000')
    q('.day-copy').tap()
    expect(q('.day-note')).to_contain_text('expired')
    p.context.close()
    p = page_for(browser, url, 320, 'empty')
    p.evaluate('Object.defineProperty(navigator,"clipboard",{value:{writeText:async s=>window.copied=s}})')
    p.locator('.yesterday-key').tap()
    expect(p.locator('.day-case')).to_have_count(0)
    p.locator('.day-copy').tap()
    assert 'not proof of inactivity' in p.evaluate('copied')
    p.context.close()
    assert not errors, errors
    print('PASS partial, unlinked latest failure, rollover and empty snapshot')


if __name__ == '__main__':
    errors = []
    with ExitStack() as stack:
        pw = stack.enter_context(sync_playwright())
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        stack.callback(browser.close)
        cases = [(True, stack.enter_context(fixture(Path(sys.argv[1]).resolve())))] if len(sys.argv)>1 else []
        if not os.getenv('OLD_ONLY'):
            cases.append((False, stack.enter_context(fixture(Path.cwd()))))
            check_controls(browser, cases[-1][1])
            boundaries(browser, cases[-1][1])
        for w in [1280, 320]:
            results = {old: [] for old, _ in cases}
            for _ in range(int(os.getenv('TRIALS', '1'))):
                for old, url in cases:
                    results[old].append(measure(browser, url, old, w))
                cases.reverse()
            for old, runs in results.items():
                print('baseline' if old else 'new', w, len(runs), 'trials: median activations, tabs, seconds',
                      *(round(median(v),3) for v in zip(*runs)))
