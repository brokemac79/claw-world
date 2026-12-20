"""Recheck both slots against one or two synthetic .ics snapshots. No real calendar."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import os, sys

tour = Path(sys.argv[1] if len(sys.argv)>1 else 'screens/Claw-World/Claw-World-Snow-Day.html').resolve()
proof = Path('snow-day/runs/filmed')
original = [str(proof / name) for name in ['private-day.json','home.ics','work.ics','release-review.md']]
out = Path('screens/recheck')
out.mkdir(exist_ok=True, parents=True)


def export(start, end, name='PRIVATE', recurrence='', day='20261223'):
    lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Test//PRIVATE//EN','BEGIN:VEVENT',
             'UID:'+name+'@example.invalid','DTSTAMP:20261201T080000Z',
             'DTSTART:'+day+'T'+start, 'DTEND:'+day+'T'+end,
             'SUMMARY:PRIVATE MARKER']
    if recurrence:
        lines.append('RRULE:'+recurrence)
    lines += ['END:VEVENT','END:VCALENDAR','']
    return dict(name=name+'.ics', mimeType='text/calendar', buffer='\r\n'.join(lines).encode())


def check(b,w,h):
    p=b.new_page(offline=True, timezone_id='Europe/London', reduced_motion='reduce',
                 viewport=dict(width=w,height=h))
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:100]))
    p.on('request',lambda r:errors.append('network') if r.url.startswith('http') else None)
    p.set_default_timeout(15000)
    p.goto(tour.as_uri()+'#check-example')
    q=p.locator
    card=q('#check-again')
    toggle=q('#check-again summary')
    status=q('#check-again [role=status]')
    files=q('#check-again input')
    picker=q('#file-pick')
    def fits():
        for s in ['.book-scroll','#check-again','.again-actions','.again-result']:
            assert q(s).evaluate('e=>e.scrollWidth<=e.clientWidth+2'),(w,s)
        assert 'PRIVATE MARKER' not in q('#file-inspect').inner_text()
        assert 'PRIVATE.ics' not in q('#file-inspect').inner_text()
        assert q('.again-row .again-hit').evaluate_all("""items=>items.every(el=>
           getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)')""")
        assert not errors,errors
    expect(q('#file-status')).to_have_text('All four agree')
    expect(files).to_have_count(0)
    toggle.press('Enter')
    expect(status).to_contain_text('No overlap shown')
    p.get_by_role('button',name='Ends at 13:14').click()
    expect(status).to_contain_text('1 min overlap')
    expect(q('#file-status')).to_have_text('All four agree')
    fits()
    p.screenshot(path=out/f'sample-{w}.png')
    q('[data-alter=time]').click()
    expect(q('#file-status')).to_have_text('Check before importing')
    expect(card).to_be_hidden()
    expect(card).to_be_empty()
    picker.set_input_files(original)
    expect(q('#file-status')).to_have_text('All four agree')
    toggle.press('Enter')
    expect(files).to_have_count(1)
    expect(card).to_contain_text('Europe/London')
    assert '13:13' not in card.inner_text() and '14:35' not in card.inner_text()

    def choose(calendars,home,work):
        files.set_input_files(calendars)
        expect(status).to_contain_text('Check before importing' if home+work else 'No overlap shown')
        expect(q('.again-row b')).to_have_text([f'{n} min overlap' if n else 'No overlap' for n in (home,work)])
        assert files.evaluate('e=>e.files.length==0')
        fits()

    choose([export('130000','131300')],0,0)
    choose([export('130000','131400')],0,1)
    choose([export('131000','132000'),export('131800','132500','SECOND')],0,12)
    choose([export('130000Z','131301Z'),export('141700','142600','OTHER','FREQ=WEEKLY;COUNT=2','20261216')],8,1)
    expect(q('.again-note')).to_be_in_viewport(ratio=.99)
    p.screenshot(path=out/f'overlap-{w}.png')
    choose(original[1:3],34,30)
    for invalid in [[dict(name='PRIVATE.ics',mimeType='text/calendar',buffer=b'bad'),export('130000','131400')],
                    [export('130000','131400')]*3]:
        files.set_input_files(invalid)
        expect(status).to_contain_text('No comparison')
        expect(q('.again-row')).to_have_count(0)
        fits()
    choose([export('134300','141800')],0,0)
    toggle.press('Enter')
    expect(status).to_be_empty()
    toggle.press('Enter')
    # A late response cannot reinsert an old result after Clear.
    p.evaluate("""()=>{
      const Base=Worker
      window.Worker=class extends Base {
        postMessage(...args){window.pending=()=>this.onmessage({data:{days:[{date:'2026-12-23',blocks:[]}]}})}
        terminate(){window.ended=true;super.terminate()}
      }
    }""")
    files.set_input_files([export('130000','131400')])
    expect(status).to_contain_text('Reading busy')
    q('#file-clear').click()
    assert p.evaluate("typeof pending==='function' && window.ended")
    p.evaluate('pending()')
    expect(card).to_be_empty()
    expect(card).to_be_hidden()
    assert p.evaluate('!localStorage.length && !sessionStorage.length')
    picker.set_input_files(original)
    expect(toggle).to_be_visible()
    p.evaluate('window.dispatchEvent(new Event("pagehide"))')
    expect(card).to_be_empty()
    expect(card).to_be_hidden()
    assert not errors,errors
    print('PASS',w,h,'adjacent, 1 min, merged, second, repeat, import, invalid, clear and late reader')
    p.close()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl','--mute-audio'])
    for dims in [(1280,720),(390,844),(320,568),(812,375)]:
        check(b,*dims)
    b.close()
