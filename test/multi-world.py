"""Packaged preview, two isolated trial accounts and two tabs for the first."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = sys.argv[1]
assert urlsplit(origin).hostname == '127.0.0.1'
errors = []


def page(context):
    p = context.new_page()
    p.set_default_timeout(10000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('response', lambda r: errors.append(r.status) if r.status >= 400 else None)
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') else r.abort())
    p.goto(origin)
    expect(p.locator('#account')).to_be_enabled()
    return p


def click(p, name):
    p.get_by_role('button', name=name, exact=True).click()


def design(p, name, new=True):
    if new:
        p.locator('#account').click()
        click(p, 'Start trial')
    name_field = p.get_by_placeholder('e.g. Lantern House')
    expect(name_field).to_have_value('')
    name_field.fill(name)
    expect(p.get_by_role('checkbox')).not_to_be_checked()
    p.get_by_role('checkbox').check()
    click(p, 'Save and list HQ')
    expect(p.locator('#heading')).to_have_text(name)


def pair(p, github):
    click(p, 'Try pairing')
    p.get_by_role('checkbox').check()
    click(p, 'Generate pairing code')
    expect(p.locator('#eyebrow')).to_contain_text('HQ ')
    click(p, 'Simulate connection')
    click(p, 'Heartbeat & sharing')
    p.get_by_role('checkbox', name='Successful automation runs').check()
    merged = p.get_by_role('checkbox', name='GitHub · PRs merged', exact=True)
    if github:
        merged.check()
    else:
        expect(merged).to_have_count(0)
        expect(p.locator('#content')).to_contain_text('Shared via HQ 1 · Harbour')
    click(p, 'Save sharing')
    with p.expect_response('**/api/light'):
        click(p, 'Send test signal')
    expect(p.locator('#content')).to_contain_text('2 counts selected' if github else '1 count selected')


def switch(p, name):
    click(p, 'Switch HQ')
    assert p.locator('#popup').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    p.locator('#content .row').filter(has_text=name).click()
    expect(p.locator('#heading')).to_have_text(name)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    ctx = browser.new_context(viewport={'width': 320, 'height': 680}, reduced_motion='reduce')
    a = page(ctx)
    design(a, 'Harbour')
    pair(a, True)
    # Clone only the fictional preview login, as another tab sharing an OAuth cookie would.
    b = page(ctx)
    b.evaluate("v=>sessionStorage.setItem('cw-trial',v)", a.evaluate("sessionStorage.getItem('cw-trial')"))
    b.reload()
    expect(b.locator('#account')).to_have_text('My HQ')
    b.locator('#account').click()
    click(b, 'Add HQ')
    design(b, 'Orchard', False)
    pair(b, False)
    c = page(browser.new_context(reduced_motion='reduce'))
    design(c, 'Lighthouse')
    pair(c, True)
    expect(c.locator('#occupancy')).to_contain_text('3 buildings')
    expect(c.locator('#sceneLabel')).not_to_contain_text('Festival')
    assert not c.get_by_role('button', name='Switch HQ').count()
    click(a, 'Pause')
    expect(a.locator('#content')).to_contain_text('Paused')
    b.reload()
    b.locator('#account').click()
    expect(b.locator('#heading')).to_have_text('Orchard')
    expect(b.locator('#content')).to_contain_text('1 count selected')
    switch(b, 'Harbour')
    expect(b.locator('#content')).to_contain_text('Paused')
    switch(b, 'Orchard')
    click(b, 'Hide HQ')
    expect(b.locator('#eyebrow')).to_contain_text('Private')
    click(b, 'Remove this HQ')
    click(b, 'Remove permanently')
    expect(b.locator('#heading')).to_have_text('Harbour')
    expect(b.locator('#content')).to_contain_text('Paused')
    click(b, 'End trial')
    click(c, 'End trial')
    expect(c.locator('#total')).to_contain_text('0 listings')
    browser.close()
assert not errors, errors
print('Multi-HQ: two tabs, two accounts, three buildings, private switch, sharing, quorum and removal OK')
