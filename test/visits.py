"""Isolated trial owners on the local packaged Worker. No external services."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1]
assert urlsplit(origin).hostname == '127.0.0.1'
errors = []


def click(page, title):
    page.get_by_role('button', name=title, exact=True).click()


def owner(browser, name, width):
    page = browser.new_page(viewport={'width': width, 'height': 824}, reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.status) if r.status >= 400 else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else r.abort())
    page.set_default_timeout(10000)
    page.goto(origin)
    page.locator('#account').click()
    click(page, 'Start trial')
    page.get_by_placeholder('e.g. Lantern House').fill(name)
    page.locator('#content select').first.select_option('0')
    page.get_by_role('checkbox').check()
    click(page, 'Save and list HQ')
    expect(page.locator('#heading')).to_have_text(name)
    return page


def layout(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog[open]")].every(d=>d.scrollWidth<=d.clientWidth+1)')


def share(page):
    click(page, 'Try pairing')
    page.get_by_role('checkbox').check()
    click(page, 'Generate pairing code')
    click(page, 'Simulate connection')
    click(page, 'Heartbeat & sharing')
    page.get_by_role('checkbox', name='Successful automation runs', exact=True).check()
    page.get_by_role('checkbox', name='GitHub · PRs merged', exact=True).check()
    click(page, 'Save sharing')
    with page.expect_response('**/api/light'):
        click(page, 'Send test signal')
    expect(page.locator('#content')).to_contain_text('2 counts selected')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'))
    try:
        host = owner(browser, 'Orchard House', 390)
        click(host, 'Postcards')
        expect(host.locator('#content')).to_contain_text('Reception is closed')
        click(host, 'Accept postcards')
        expect(host.locator('#content')).to_contain_text('No postcards yet')
        guest = owner(browser, 'Luna Lab', 1280)
        click(guest, 'Go to my street →')
        guest.locator('#cities .resident').filter(has_text='Orchard House').click()
        expect(guest.locator('#content')).to_contain_text('New HQ')
        click(guest, 'Leave a postcard →')
        guest.get_by_label('Postcard design').select_option(label='Harbour')
        third = owner(browser, 'Moss House', 1180)
        with guest.expect_response('**/api/directory'):
            guest.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        expect(guest.locator('#total')).to_contain_text('3 listings')
        expect(guest.get_by_label('Postcard design')).to_have_value('2')
        layout(guest)
        click(guest, 'Send postcard')
        expect(guest.locator('#content')).to_contain_text('Postcard left at reception')
        host.reload()
        host.locator('#account').click()
        click(host, 'Postcards · 1')
        card = host.locator('.cw-arrival canvas')
        expect(card).to_have_accessible_name('Harbour postcard from Luna Lab in London to Orchard House. Smooth sailing on your next release!')
        layout(host)
        with host.expect_download() as download:
            click(host, 'Save picture')
        png = Path(download.value.path()).read_bytes()
        assert png.startswith(b'\x89PNG') and len(png) > 10000
        click(host, 'Visit Luna Lab')
        expect(host.locator('#content')).to_contain_text('closed to postcards')
        expect(host.locator('#content .cw-write')).to_have_count(0)
        click(host, 'Back to street')
        host.locator('#account').click()
        click(host, 'Postcards · 1')
        click(host, 'Dismiss')
        expect(host.locator('#content')).to_contain_text('No postcards yet')
        click(host, 'Close and clear reception')
        expect(host.locator('#content')).to_contain_text('Reception is closed')
        click(host, 'Back to My HQ')
        guest.keyboard.press('Escape')
        guest.locator('#account').click()
        share(host)
        share(guest)
        third.reload()
        third.locator('#account').click()
        expect(third.locator('#sceneLabel')).not_to_contain_text('Festival')
        share(third)
        expect(third.locator('#sceneLabel')).to_contain_text('Festival')
        click(third, 'View lobby')
        expect(third.locator('#content')).to_contain_text('19 successful runs')
        expect(third.locator('#content')).to_contain_text('3 merged PRs')
        click(third, 'Back to My HQ')
        click(third, 'Heartbeat & sharing')
        click(third, 'Presence only')
        click(third, 'Save sharing')
        expect(third.locator('#sceneLabel')).not_to_contain_text('Festival')
        print('Three trial owners triggered the city festival. Withdrawal removed it immediately.')
        for page in [third, host, guest]:
            click(page, 'End trial')
            expect(page.locator('#account')).to_have_text('Try it')
        expect(guest.locator('#total')).to_contain_text('0 listings')
        assert not errors, errors
        print('Two-owner trial passed. Consent, posting, recipient-only tray, return visit, dismissal, closure and cleanup.')
    finally:
        browser.close()
