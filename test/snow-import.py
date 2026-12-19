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
        p.goto(src.as_uri())
        q=p.locator
        def click(id):q('#'+id).click()
        def choose(value):
            with p.expect_file_chooser() as fc:click('week-load')
            fc.value.set_files(value)
        click('enter-week')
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
        click('week-example')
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
        q('#week-first').fill('13:45')
        q('#week-grid .fit button').first.click()
        expect(q('#week-first')).to_have_value('13:40')
        expect(q('#week-downloads a')).to_have_count(0)
        q('#week-grid .fit button').first.click()
        expect(q('#week-first')).to_have_value('13:00')
        expect(q('#week-downloads a')).to_have_count(2)
        assert not errors,errors
        print('OK',w,'import, private exports, repeats, stale dates, conflict, unsupported input, two recoveries',flush=True)
        p.close()
    browser.close()
