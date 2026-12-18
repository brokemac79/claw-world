"""Run python3 test/world-return.py. Serve World from the checkout in Chromium, no server."""
import os
import shutil
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

root = 'http://127.0.0.1'
client = Path('world/client').resolve()
errors = []


def local(route):
    req = route.request
    if req.method == 'GET' and req.url.startswith(root + '/'):
        path = urlsplit(req.url).path
        if path == '/api/me':
            return route.fulfill(json={'mode': 'trial', 'me': None})
        if path == '/api/directory':
            return route.fulfill(json=[])
        if path == '/api/wire':
            return route.fulfill(status=503, json={})  # bundled snapshot
        asset = (client / {'/': 'index.html', '/tour': 'tour.html'}.get(path, path[1:])).resolve()
        if asset.is_relative_to(client) and asset.is_file():
            return route.fulfill(path=asset)
    errors.append(req.url)
    route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or shutil.which('chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(reduced_motion='reduce')
    page.route('**/*', local)
    page.on('pageerror', lambda error: errors.append(str(error)))
    street = root + '/#street-1'
    page.goto(street)

    def back():
        link = page.locator('.street-return a')
        expect(link).to_have_text('← Manchester street')
        link.click()
        expect(page).to_have_url(street)
        expect(page.locator('#streetTitle')).to_have_text('Manchester')

    expect(page.locator('#streetTitle')).to_have_text('Manchester')
    page.locator('#lights').click()
    tour = page.get_by_role('link', name='Take the tour').get_attribute('href')
    assert tour == '/tour?city=1#tour'
    page.get_by_role('link', name='Original HQ').click()
    page.locator('#visit').click()
    expect(page.locator('#interior iframe')).to_have_attribute('src', '/mailroom.html')
    expect(page.frame_locator('#interior iframe').locator('body[data-ready=yes] #lens')).to_be_visible(timeout=60000)
    expect(page).to_have_url(root + '/tour?city=1')
    back()

    page.locator('#lights').click()
    page.get_by_role('link', name='Sample shift').click()
    expect(page.locator('#shiftPanel')).to_contain_text('Morning handover')
    page.get_by_role('button', name='Close shift').click()
    expect(page).to_have_url(root + '/tour?city=1')
    back()

    page.locator('#privacy').click()
    secondary = page.locator('#content a')
    expect(secondary).to_have_attribute('href', tour)
    expect(secondary).to_have_accessible_name('Original City Lights · London sample tour')
    secondary.click()
    expect(page).to_have_url(root + tour)
    expect(page.locator('#deck[data-mode="10"]')).to_be_visible()
    back()
    assert not errors, errors
    browser.close()
    print('Manchester street returns: original mailroom, morning handover and Privacy tour OK')
