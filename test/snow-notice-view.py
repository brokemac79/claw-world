"""Offline test of the bundled notice editor. Intercept all local API calls."""
import json
import os
import subprocess
from playwright.sync_api import sync_playwright,expect

page=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {dayPage} from './snow-day/today.mjs'
process.stdout.write(JSON.stringify(await dayPage()))
"""]))
origin='http://127.0.0.1:38477'
settings=dict(date='2026-12-23',walk=17,pickup='15:30',earliest='09:00',deadline='15:12',summary='1 × database')
candidate=dict(status='suggested',pickup='14:35',proof=[dict(allowed=1,blocked=8,reads=3)],id='1'*64)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    for width,height in [(320,568),(390,844),(1280,720),(812,390)]:
        p=b.new_page(viewport={'width':width,'height':height},offline=True,reduced_motion='reduce')
        p.set_default_timeout(8500)
        delayed=[]
        errors=[]
        calls=[]
        def reply(route,data):
            route.fulfill(content_type='application/x-ndjson',body=json.dumps(dict(result=data))+'\n')
        def api(route):
            req=route.request
            if req.url==origin+'/':
                return route.fulfill(content_type='text/html',headers={'Content-Security-Policy':page['policy']},body=page['html'])
            if req.url!=origin+'/today':
                errors.append('Unexpected connection')
                return route.abort()
            row=req.post_data_json
            calls.append(row)
            if row['op']=='open':
                return reply(route,settings)
            if row['op']=='plan':
                return reply(route,dict(status='blocked',reason='Test stopped at review.'))
            delayed.append(route)
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
        p.route('**/*',api)
        p.goto(origin+'/#'+'0'*64)
        q=p.locator
        expect(q('#schoolOpen')).to_be_visible()
        q('#schoolOpen').click()
        for text in ['Pickup 14:35. Pickup 15:30.','Maybe pickup at 14:35?','Bus at 14:10.',
                     'Pickup on Friday 2.35 pm','School office closes at 2 pm.',
                     'Pickup 14:35. Collection now at noon.','']:
            q('#schoolText').fill(text)
            expect(q('#schoolRead')).to_be_disabled()
        q('#schoolText').fill('School pickup Wednesday 23 December at 2.35 pm.')
        expect(q('#schoolRead')).to_be_enabled()
        expect(q('#extract')).to_contain_text('school pickup at 14:35')
        expect(q('#extract')).not_to_contain_text('Wednesday')
        assert len(calls)==1
        def ask():
            with p.expect_request(origin+'/today'):
                q('#schoolRead').click()
            expect(q('#schoolMessage')).to_contain_text('checking')
            expect(q('#find')).to_be_disabled()
            assert len(delayed)==1
        q('#schoolSample').click()
        ask()
        q('#schoolClear').click()
        reply(delayed.pop(),candidate)
        expect(q('#schoolUse')).to_be_hidden()
        q('#find').click()
        expect(q('#error')).to_contain_text('Test stopped')
        assert set(calls[-1])=={'op','input'} and calls[-1]['input']['pickup']=='15:30'
        q('#schoolOpen').click()
        q('#schoolSample').click()
        ask()
        q('#schoolText').fill('Private-123 pickup at 11:00.')
        reply(delayed.pop(),candidate)
        expect(q('#extract')).to_contain_text('11:00')
        expect(q('#schoolUse')).to_be_hidden()
        q('#schoolText').fill('Private-123 Office confirms pickup at 14:35.')
        ask()
        reply(delayed.pop(),candidate)
        expect(q('#schoolUse')).to_be_visible()
        expect(q('#pickup')).to_have_value('15:30')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        q('#schoolUse').press('Enter')
        expect(q('#pickup')).to_have_value('14:35')
        expect(q('#schoolText')).to_have_value('')
        q('#walk').fill('19')
        q('#find').click()
        expect(q('#error')).to_contain_text('Test stopped')
        assert 'source' not in calls[-1] and calls[-1]['input']['walk']==19
        assert 'Private-123' not in json.dumps(calls)
        assert not errors,errors
        print('PASS',width,'closed and replaced responses ignored, keyboard consent, walk edit, private text excluded')
        p.close()
    b.close()
