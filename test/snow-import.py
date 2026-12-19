"""An offline calendar export must remain local. Use generated files only."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright,expect
src=Path(sys.argv[1] if len(sys.argv)>1 else 'screens/Claw-World-Snow-Day.html').resolve()
out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
marker="Windowseat-"+"Private-3763"
def invite(fields):
    raw="\r\n".join(["BEGIN:VCALENDAR","VERSION:2.0","BEGIN:VEVENT","UID:private@example.invalid",
       "SUMMARY:"+marker,"ATTENDEE:mailto:private@example.invalid","LOCATION:"+marker,
       "URL:https://example.invalid/visit",*fields,"END:VEVENT","END:VCALENDAR",""])
    return dict(name=marker+'.ics',mimeType='text/calendar',buffer=raw.encode())
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--mute-audio'])
    for w,h in [(1366,768),(390,844),(320,568)]:
        p=browser.new_page(offline=True,accept_downloads=True,reduced_motion='reduce',timezone_id='Europe/London',viewport={'width':w,'height':h})
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:100]))
        p.on('request',lambda r:errors.append('external request') if r.url.startswith(('http:','https:')) else None)
        p.on('console',lambda m:errors.append('console') if marker in m.text or m.type=='error' else None)
        p.clock.set_fixed_time('2026-12-18T08:00:00Z')
        p.goto(src.as_uri())
        q=p.locator
        def click(id):q('#'+id).click()
        def choose(value):
            with p.expect_file_chooser() as fc:click('week-load')
            fc.value.set_files(value)
        click('enter-week')
        # Set up the actual pickup used by the import fixture.
        def dates():
            click('week-reset')
            q('#week-start').fill('2026-12-21')
            q('.wd input[type=time]').first.fill('14:30')
        dates()
        available='\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','METHOD:PUBLISH','BEGIN:VFREEBUSY',
           'UID:'+marker,'DTSTAMP:20261218T141000Z','DTSTART:20261221T000000Z','DTEND:20261226T000000Z',
           'ORGANIZER:mailto:private@example.invalid','FREEBUSY:20261221T140000Z/PT10M',
           'END:VFREEBUSY','END:VCALENDAR',''])
        choose(dict(name=marker+'.ifb',mimeType='text/calendar',buffer=available.encode()))
        expect(q('#work-brief')).to_contain_text('2026-12-21   13:30–14:00')
        assert marker not in q('#casebook').inner_html()
        choose(dict(name=marker+'.ifb',mimeType='text/calendar',buffer=available.replace('20261226','20261224').encode()))
        expect(q('#week-feedback')).to_contain_text('misses part')
        expect(q('#week-downloads a')).to_have_count(0)
        choose(invite(['DTSTART;TZID=Europe/London:20261221T140000','DTEND;TZID=Europe/London:20261221T141000','RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR']))
        expect(q('#week-feedback')).to_contain_text('5 busy blocks')
        expect(q('#work-brief')).to_contain_text('2026-12-21   13:30–14:00')
        expect(q('#week-ics')).to_have_value('')
        expect(q('#week-bars .week-line')).to_have_count(5)
        ui=q('#casebook').inner_html()
        assert marker not in ui and 'private@example.invalid' not in ui
        q('#week-bars .week-line').first.click()
        expect(q('#week-grid input[type=time]').first).to_be_focused()
        for el in q('#week-downloads a').all():
            with p.expect_download() as dl:el.click()
            data=dl.value.path().read_bytes()
            assert data.count(b'BEGIN:VEVENT')==5 and marker.encode() not in data and b'example.invalid' not in data
        q('#week-start').fill('2026-12-28')
        expect(q('#week-feedback')).to_contain_text('Dates changed')
        expect(q('#week-downloads a')).to_have_count(0)
        click('week-remove')
        dates()
        choose(invite(['DTSTART:20261221T142000Z','DURATION:PT45M']))
        expect(q('#week-out')).to_contain_text('Review 1 day')
        expect(q('#work-brief')).to_have_text('')
        expect(q('#week-grid .fit').first).to_contain_text('Pickup overlaps')
        assert q('#casebook .book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
        choose(invite(['DTSTART:20261221T142000Z','DURATION:PT45M','RRULE:FREQ=MONTHLY']))
        expect(q('#week-grid .fit').first).to_contain_text('Pickup overlaps')
        choose(invite(['DTSTART:20261221T142000Z','DURATION:PT45M','RRULE:FREQ=HOURLY']))
        expect(q('#week-feedback')).to_contain_text('repeat pattern')
        expect(q('#week-downloads a')).to_have_count(0)
        click('week-remove')
        click('week-example')
        def read_file(index):
            with p.expect_download() as dl:q('#week-downloads a').nth(index).click()
            return dl.value.path().read_text(encoding='utf8')
        original_home,original_work=read_file(0),read_file(1)
        q('#week-first').fill('13:45')
        mon,wed=[q('.wd').nth(i) for i in [0,2]]
        mon.locator('.window-choice').first.press('Enter')
        expect(mon).to_contain_text('Work 13:40–14:10')
        expect(q('#week-first')).to_have_value('13:45')
        expect(q('#week-downloads a')).to_have_count(0)
        wed.locator('.window-choice').first.press('Enter')
        expect(q('#week-first')).to_have_value('13:45')
        expect(q('#week-by')).to_have_value('15:00')
        expect(q('#week-downloads a')).to_have_count(2)
        assert read_file(0)==original_home
        updated=read_file(1)
        events=updated.split('BEGIN:VEVENT')[1:]
        assert len(events)==4
        assert 'DTSTART:20261221T134000' in events[0] and 'DTEND:20261221T141000' in events[0]
        assert 'DTSTART:20261223T150000' in events[2] and 'DTEND:20261223T153000' in events[2]
        for i in [0,1,3]:assert events[i]==original_work.split('BEGIN:VEVENT')[i+1]
        wed.locator('.window-undo').press('Enter')
        expect(q('#week-downloads a')).to_have_count(0)
        expect(q('#work-brief')).to_have_text('')
        expect(mon).to_contain_text('Work 13:40–14:10')
        wed.locator('.window-choice').last.press('Enter')
        assert read_file(1)==original_work
        expect(q('#week-first')).to_have_value('13:45')
        mon.locator('.window-undo').press('Enter')
        expect(q('#week-downloads a')).to_have_count(0)
        expect(wed).to_contain_text('Work 13:00–13:30')
        assert not errors,errors
        print('OK',w,'import, private exports, repeats, stale dates, conflict, unsupported input, two recoveries',flush=True)
        p.close()
    browser.close()
