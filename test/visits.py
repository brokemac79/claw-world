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


def owner(browser, name, width, city=0):
    page = browser.new_page(viewport={'width': width, 'height': 824}, reduced_motion='reduce')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(r.status) if r.status >= 400 else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else r.abort())
    page.set_default_timeout(10000)
    page.goto(origin)
    page.locator('#account').click()
    click(page, 'Start trial')
    page.get_by_placeholder('e.g. Lantern House').fill(name)
    page.locator('#content select').first.select_option(str(city))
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


def receipt(page, label):
    done = page.get_by_role('button', name='Done', exact=True)
    expect(done).to_be_focused()
    expect(page.locator('.cw-buttons button:visible')).to_have_text(['Done', 'Save picture'])
    expect(page.locator('.cw-desk')).to_contain_text('Postcard left at reception.')
    # No auto-scrolling locators or clicks between submitting and measuring.
    page.evaluate('() => new Promise(ok => requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))')
    assert page.locator('.cw-desk').evaluate("""root=>{
        const d=root.closest('dialog').getBoundingClientRect()
        const focus=document.activeElement
        return focus.matches(':focus-visible') && getComputedStyle(focus).outlineStyle!=='none' &&
          [...root.querySelectorAll('p,canvas,button:not([hidden])')].every(el=>{
            const b=el.getBoundingClientRect()
            return b.height && b.top>=Math.max(0,d.top) && b.bottom<=Math.min(innerHeight,d.bottom) &&
              b.left>=Math.max(0,d.left) && b.right<=Math.min(innerWidth,d.right) &&
              document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el
          })
    }"""), label
    layout(page)
    page.screenshot(path='screens/receipt-'+label+'.png')
    page.keyboard.press('Tab')
    expect(page.get_by_role('button', name='Save picture')).to_be_focused()
    page.keyboard.press('Shift+Tab')
    page.keyboard.press('Enter')


def cooldown(page):
    expect(page.locator('.cw-desk')).to_contain_text('Already sent today')
    expect(page.locator('.cw-write, .cw-desk select')).to_have_count(0)


def phone(browser, width, height, motion):
    host = owner(browser, 'Morning House', 390, 1)
    click(host, 'Postcards')
    click(host, 'Accept postcards')
    expect(host.locator('#content')).to_contain_text('No postcards yet')
    guest = owner(browser, 'Blue Moon', width, 1)
    guest.set_viewport_size({'width':width, 'height':height})
    guest.emulate_media(reduced_motion=motion)
    click(guest, 'Go to my street →')
    if width == 320 and motion == 'reduce':
        guest.locator('#lights').click()
        guest.locator('#content .primary').click()
        guest.wait_for_url('**/demo?city=1')
        expect(guest.frame_locator('iframe').locator('#panorama')).to_have_attribute('data-ready', 'yes', timeout=30000)
        guest.get_by_role('link', name='← Manchester street').click()
        expect(guest.locator('#streetTitle')).to_have_text('Manchester')
        expect(guest.locator('#cities')).to_contain_text('Blue Moon · You')
        guest.locator('#lights').click()
        guest.get_by_role('link', name='Original HQ').click()
        expect(guest.locator('#home')).to_have_accessible_name('London sample')
        guest.get_by_role('link', name='← Manchester street').click()
        expect(guest.locator('#streetTitle')).to_have_text('Manchester')
        expect(guest.locator('#cities')).to_contain_text('Blue Moon · You')
    resident = guest.locator('#cities .resident').filter(has_text='Morning House')
    resident.click()
    click(guest, 'Leave a postcard →')
    other = None
    if width == 320 and motion == 'reduce':
        # An opener copies this disposable trial session, as in a duplicated tab.
        with guest.expect_popup() as opened:
            guest.evaluate('void window.open(location.href)')
        other = opened.value
        other.set_default_timeout(10000)
        click(other, 'Leave a postcard →')
    guest.get_by_role('button', name='Send postcard').focus()
    guest.keyboard.press('Enter')
    receipt(guest, str(width)+'-'+motion)
    cooldown(guest)
    if other:
        with other.expect_response('**/api/postcard') as race:
            click(other, 'Send postcard')
        assert race.value.status == 409
        cooldown(other)
        other.close()
    click(guest, 'Back to street')
    resident.click()
    cooldown(guest)
    guest.reload()
    cooldown(guest)
    host.reload()
    expect(host.locator('#account')).to_have_accessible_name('My HQ, 1 postcard')
    host.locator('#account').click()
    click(host, 'Postcards · 1')
    click(host, 'Dismiss')
    expect(host.locator('#account')).to_have_accessible_name('My HQ')
    click(host, 'Back to My HQ')
    click(guest, 'Check again')
    cooldown(guest)
    click(guest, 'Back to street')
    guest.locator('#account').click()
    for page in [guest, host]:
        click(page, 'End trial')
        expect(page.locator('#account')).to_have_text('Try it')
        page.close()
    print('Receipt, keyboard, dismissal, return and reload:', width, height, motion)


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
        for width, height in [(390,844), (320,568)]:
            for motion in ['reduce', 'no-preference']:
                phone(browser, width, height, motion)
        assert not errors, errors
        print('Two-owner trial passed. Consent, posting, recipient-only tray, return visit, dismissal, closure and cleanup.')
    finally:
        browser.close()
