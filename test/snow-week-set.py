"""Standalone planner: fictional files only. Optional --baseline old.html --trials 5."""
import argparse
import json
import os
import re
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter

from playwright.sync_api import expect, sync_playwright


def calendar(name, rows):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0']
    for i, (day, start, end) in enumerate(rows):
        lines += ['BEGIN:VEVENT', f'UID:busy-{name}-{i}', 'SUMMARY:DO-NOT-COPY',
                  f'DTSTART:202701{day}T{start}00Z', f'DTEND:202701{day}T{end}00Z', 'END:VEVENT']
    path = folder / (name + '.ics')
    path.write_bytes(('\r\n'.join(lines + ['END:VCALENDAR', ''])).encode())
    return path


def ready(path, width=1280, height=720):
    p = browser.new_page(offline=True, timezone_id='Europe/London', reduced_motion='reduce',
                         viewport=dict(width=width, height=height), has_touch=width < 900, accept_downloads=True)
    p.set_default_timeout(6000)
    p.clock.set_fixed_time('2027-01-04T09:00:00Z')
    p.on('pageerror', lambda e: errors.append(e))
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.add_init_script("""window.writes = 0
       for (const [obj, key] of [[Storage.prototype,'setItem'], [indexedDB,'open']]) {
         obj[key] = () => { window.writes++; throw Error('Unexpected write') }
       }""")
    p.goto(path.resolve().as_uri())
    return p


def done(p):
    assert p.evaluate('!writes && !localStorage.length && !sessionStorage.length')
    assert not errors, errors
    p.context.close()


def trial(path, old):
    # Count each click, picker submission and date fill once. No OS or human think time.
    p = ready(path)
    q = p.locator
    actions = 0

    def click(element):
        nonlocal actions
        element.click()
        actions += 1

    def choose(button, paths):
        nonlocal actions
        with p.expect_file_chooser() as picker:
            click(q(button))
        picker.value.set_files(paths)
        actions += 1

    started = perf_counter()
    click(q('#enter-week'))
    if old:
        click(q('#week-routine summary'))
        choose('#routine-load', routine)
        q('#routine-date').fill('2027-01-11')
        actions += 1
        click(q('#routine-apply'))
        for prefix, file in [('week', work), ('home', home)]:
            choose('#' + prefix + '-load', file)
            expect(q('#' + prefix + '-feedback')).to_contain_text('busy block')
    else:
        choose('#week-open-set', [routine, work, home])
        click(q('#week-set-apply'))
    expect(q('.week-line[data-state=conflict]')).to_have_count(2)
    decisions = perf_counter() - started
    for i in [1, 3]:
        click(q('.wd').nth(i).locator('.window-choice').first)
    expect(q('#week-downloads a')).to_have_count(2)
    outputs = []
    for i in [0, 1]:
        with p.expect_download() as dl:
            click(q('#week-downloads a').nth(i))
        outputs.append(dl.value.path().read_bytes())
    total = perf_counter() - started
    for body, slots in zip(outputs, [[('1525', '1600')] * 5,
                                    [('1420', '1500'), ('1250', '1330'), ('1420', '1500'),
                                     ('1245', '1325'), ('1420', '1500')]]):
        assert body.count(b'BEGIN:VEVENT') == 5 and b'DO-NOT-COPY' not in body
        expected = [f'202701{day}T{t}00' for day, slot in enumerate(slots, 11) for t in slot]
        assert re.findall(r'DT(?:START|END):([^\r\n]+)', body.decode()) == expected
    assert b'pickup' not in outputs[1] and b'release' not in outputs[0]
    expect(q('#week-overlap')).to_contain_text('20m on both')
    done(p)
    return outputs, (actions, decisions, total)


def timed():
    timings = {'new': []}
    cases = [('new', args.page)]
    if args.baseline:
        cases.insert(0, ('before', args.baseline))
        timings['before'] = []
    reference = None
    for i in range(args.trials):
        for label, path in cases:
            outputs, sample = trial(path, label == 'before')
            if reference is not None:
                assert outputs == reference
            reference = outputs
            timings[label].append(sample)
        cases.reverse()
    for label, _ in cases:
        print(label, len(timings[label]), 'trials · median actions / decisions (s) / saved (s):',
              *(round(median(values), 3) for values in zip(*timings[label])))
    print('PASS separate calendars, exact times, overlap counted once and identical outputs across trials')


def layout(w, h):
    p = ready(args.page, w, h)
    q = p.locator

    def fits():
        assert q('.book-scroll').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
        assert q(':focus').evaluate('e => { const r=e.getBoundingClientRect(); return r.top>=0 && r.bottom<=innerHeight }')

    q('#enter-week').click()
    button = q('#week-open-set')
    with p.expect_file_chooser() as fc:
        if w < 900:
            button.tap()
        else:
            button.focus()
            p.keyboard.press('Enter')
    assert fc.value.is_multiple()
    fc.value.set_files([home, routine, work])
    apply = q('#week-set-apply')
    expect(apply).to_be_visible()
    expect(q('#week-set-pair select')).to_have_value('1')
    expect(q('#week-set-days [data-review] b')).to_have_text(['Tue 12 Jan', 'Thu 14 Jan'])
    expect(q('#week-set-status')).to_be_in_viewport()
    if w == 1280:
        expect(apply).to_be_in_viewport(ratio=1)
    fits()
    for _ in range(12):
        p.keyboard.press('Tab')
        if apply.evaluate('e => e === document.activeElement'):
            break
    expect(apply).to_be_focused()
    p.keyboard.press('Enter')
    for i in [1, 3]:
        expect(q('#week-downloads a')).to_have_count(0)
        expect(q('.wd').nth(i).locator('.window-choice').first).to_be_focused()
        fits()
        p.keyboard.press('Enter')
    expect(q('#week-downloads a').first).to_be_focused()
    expect(q('.window-undo')).to_have_count(2)
    fits()
    assert not q('#week-set-list').text_content()
    assert not q('#week-set-files').input_value()
    done(p)
    print('PASS picker, preview, keyboard to both choices and exports', w, h)


def recovery():
    p = ready(args.page, 390, 844)
    q = p.locator
    q('#enter-week').click()
    pick = q('#week-set-files').set_input_files
    accept = q('#week-set-apply')
    state = q('#week-set-status')
    bad = folder / 'broken.ics'
    bad.write_text('not a calendar')
    duplicate = folder / 'home-copy.ics'
    duplicate.write_bytes(work.read_bytes())
    malformed = folder / 'invalid.json'
    malformed.write_text('{}')
    other = folder / 'different.txt'
    other.write_text('not a calendar')
    pick([work, routine])
    expect(q('#week-set-message')).to_contain_text('Select one')
    for wrong, index in [(bad, 2), (other, 2), (malformed, 0)]:
        files = [routine, work, home]
        files[index] = wrong
        pick(files)
        expect(state).to_contain_text('Replace the marked file')
        expect(accept).to_be_hidden()
        expect(q('#week-set-list [data-bad=true]')).to_have_count(1)
        with p.expect_file_chooser() as fc:
            q('#week-set-list button').nth(index).tap()
        fc.value.set_files(routine if not index else home)
        expect(accept).to_be_visible()
        p.keyboard.press('Escape')
        expect(q('#week-open-set')).to_be_focused()
    pick([routine, work, duplicate])
    expect(state).to_contain_text('Duplicate export')
    expect(accept).to_be_hidden()
    unnamed = folder / 'other.ics'
    unnamed.write_bytes(home.read_bytes())
    q('#week-set-list input').nth(2).set_input_files(unnamed)
    expect(state).to_contain_text('Choose which calendar')
    expect(accept).to_be_hidden()
    q('#week-set-pair select').select_option('0')
    expect(accept).to_be_visible()
    start = q('#week-set-date')
    start.fill('2027-01-03')
    expect(accept).to_be_hidden()
    expect(q('#week-set-refresh')).to_be_disabled()
    start.fill('2027-01-18')
    expect(q('#week-set-days div')).to_have_count(0)
    q('#week-set-refresh').tap()
    expect(state).to_have_text('All selected days fit.')
    expect(q('#week-set-list small').last).to_contain_text('No busy times')
    expect(q('#week-set-days b').first).to_have_text('Mon 18 Jan')
    accept.tap()
    expect(q('#week-start')).to_have_value('2027-01-18')
    expect(q('#week-downloads a')).to_have_count(2)
    meetings = q('.wd input[type=text]').first
    meetings.fill('11:00-11:30')
    old = q('#week-downloads a').first.get_attribute('href')
    pick([routine, work, home])
    expect(accept).to_be_visible()
    q('#week-set-cancel').tap()
    expect(meetings).to_have_value('11:00-11:30')
    expect(q('#week-downloads a').first).to_have_attribute('href', old)
    # Applying the same set twice must not append events or reuse one-day edits.
    for _ in range(2):
        pick([routine, work, home])
        accept.tap()
        expect(meetings).to_have_value('')
        expect(q('.week-line[data-state=conflict]')).to_have_count(2)
        q('.window-choice').first.tap()
        expect(q('.window-undo')).to_have_count(1)
    q('.window-choice').first.tap()
    q('#week-start').fill('2027-01-19')
    expect(q('#week-downloads a')).to_have_count(0)
    expect(q('#week-out')).to_contain_text('Export paused')
    # A pickup clash must not be presented as an adjustable Work window.
    clash = calendar('home-clash', [(11, '1535', '1540')])
    pick([routine, clash, work])
    expect(q('#week-set-days strong').first).to_have_text('Check conflict')
    accept.tap()
    expect(q('.wd').first.locator('.window-choice')).to_have_count(0)
    expect(q('.wd').first).to_contain_text('Longer hours won’t fix this')
    expect(q('#week-downloads a')).to_have_count(0)
    done(p)
    print('PASS bad file repair, duplicate, pairing, date changes, cancel, reapply and pickup clash')


def save_last_week():
    p = ready(args.page)
    q = p.locator
    q('#enter-week').click()
    q('#week-start').fill('2027-01-04')
    for key, value in [('first', '13:00'), ('by', '15:00'), ('walk', '15'), ('size', '40'), ('buffer', '5')]:
        q('#week-' + key).fill(value)
    for field in q('.wd input[type=time]').all():
        field.fill('15:45')
    q('.wd input[type=text]').first.fill('13:30-14:40')
    q('.window-choice').first.click()
    q('#week-routine summary').click()
    with p.expect_download() as dl:
        q('#routine-save').click()
    dl.value.save_as(routine)
    assert json.loads(routine.read_bytes()) == dict(version=1, earliest=780, deadline=900, walk=15,
                                                   buffer=5, length=40, monToFri=[945] * 5)
    done(p)
    print('PASS last week saved without its meetings or one-day change')


def edges():
    p = ready(args.page)
    q = p.locator
    q('#enter-week').click()
    pick = q('#week-set-files').set_input_files
    accept = q('#week-set-apply')
    pick([routine, home, work])
    accept.click()
    p.keyboard.down('Enter')
    p.keyboard.down('Enter')  # repeat, not a second approval
    p.keyboard.up('Enter')
    expect(q('.window-undo')).to_have_count(1)
    # Delay delivery, not parsing. Simulate queued replies after a date change.
    p.evaluate("""() => {
      window.held=[]; window.hold=true
      window.Worker=class extends Worker{
        set onmessage(fn){super.onmessage=e=>{
          if(!hold)return fn(e)
          held.push(()=>fn(e))
          document.body.dataset.held=held.length
        }}
      }
    }""")
    pick([routine, home, work])
    expect(q('body')).to_have_attribute('data-held', '2')
    expect(accept).to_be_hidden()
    p.evaluate('hold=false')
    q('#week-set-date').fill('2027-01-04')
    q('#week-set-refresh').click()
    expect(accept).to_be_visible()
    p.evaluate('held.forEach(fn=>fn())')
    expect(q('#week-set-status')).to_have_text('All selected days fit.')
    p.clock.set_fixed_time('2027-01-04T16:00:00Z')
    accept.click()
    expect(accept).to_be_hidden()
    expect(q('#week-set-status')).to_contain_text('change the start date')
    q('#week-set-cancel').click()
    expect(q('#week-start')).to_have_value('2027-01-11')
    expect(q('.window-undo')).to_have_count(1)
    done(p)
    print('PASS held Enter, late file replies and expiry before approval')


parser = argparse.ArgumentParser()
parser.add_argument('page', type=Path, nargs='?', default=Path('screens/Claw-World-Snow-Day.html'))
parser.add_argument('--baseline', type=Path)
parser.add_argument('--trials', type=int, default=1)
args = parser.parse_args()
errors = []
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = Path(tmp)
    routine = folder / 'usual.json'
    work = calendar('work', [(12, '1330', '1440'), (13, '1300', '1330')])
    home = calendar('home', [(14, '1325', '1445'), (13, '1310', '1340')])
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--disable-webgl'])
    save_last_week()
    edges()
    timed()
    for width, height in [(1280, 720), (320, 568), (390, 844), (812, 375)]:
        layout(width, height)
    recovery()
    browser.close()
