"""Inspect the rendered portrait skyline, projection, orbit and return from the editor."""
from pathlib import Path
from base64 import b64encode
import os

from playwright.sync_api import sync_playwright, expect

out = Path('screens')
url = (out / 'Claw-World.html').resolve().as_uri()


def after_draw(page):
    page.evaluate("""() => new Promise(done => requestAnimationFrame(() =>
        requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))""")


def moon(page, shot):
    # Read the actual display pixels. A solid fog background, an occluded sky
    # or a shifted orbit should not pass by virtue of allocating a texture.
    return page.evaluate("""async src => {
        const photo = new Image()
        photo.src = src
        await photo.decode()
        const sky = document.querySelector('.vista').getBoundingClientRect()
        const canvas = document.createElement('canvas')
        const c = canvas.getContext('2d')
        canvas.width = photo.width
        canvas.height = photo.height
        c.drawImage(photo, 0, 0)
        const side = Math.round(sky.width * .12)
        const px = c.getImageData(sky.left + sky.width * .79, sky.top + sky.width * .085, side, side).data
        let lit = 0
        for(let n = 0; n < px.length; n += 4) {
            if (px[n] > 231 && px[n+1] > 190 && px[n+2] > 110) lit++
        }
        return lit / (side * side)
    }""", 'data:image/png;base64,' + b64encode(shot).decode('ascii'))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(offline=True, viewport=dict(width=390, height=844),
                            device_scale_factor=1, reduced_motion='reduce')
    page.set_default_timeout(90000)
    errors = []
    page.on('pageerror', lambda error: errors.append(error.stack))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url == url else
               (errors.append(r.request.url[:64]), r.abort()))
    page.goto(url)
    ready = page.locator('#panorama[data-ready=yes]')
    expect(ready).to_be_visible(timeout=120000)
    expect(page.locator('.vista.illustrated')).to_have_count(0)
    label = page.get_by_label('Engineering · Error', exact=True)
    location = label.bounding_box()
    for w, h in [(390, 844), (320, 568), (430, 932), (768, 1024), (1024, 768),
                 (1897, 912), (390, 844)]:
        page.set_viewport_size(dict(width=w, height=h))
        after_draw(page)
        expect(page.locator('.window:visible')).to_have_count(17)
        expect(label).to_be_in_viewport(ratio=.98)
        shot = page.screenshot(path=out / f'horizon-{w}.png')
        if w <= 430:
            ratio = moon(page, shot)
            assert .2 < ratio < .5, (w, ratio)
    assert label.bounding_box() == location
    for label_name, x, y in [('east', 41, 492), ('west', 349, 292)]:
        page.mouse.move(195, 390)
        page.mouse.down()
        page.mouse.move(x, y, steps=4)
        page.mouse.up()
        after_draw(page)
        page.screenshot(path=out / ('horizon-' + label_name + '.png'))
        expect(page.locator('.window:visible')).to_have_count(17)
        assert label.bounding_box() != location
    page.get_by_role('button', name='Edit HQ', exact=True).click()
    expect(page.locator('#panorama')).to_be_hidden()
    page.locator('header .brand').click()
    expect(ready).to_be_visible()
    after_draw(page)
    assert moon(page, page.screenshot()) > .2
    assert label.bounding_box() == location
    label.click()
    expect(page.locator('.reading')).to_have_text('8 rooms')
    label.click()
    expect(page.locator('.reading')).to_have_text('Engineering · Error')
    assert page.evaluate('localStorage.length === 0')
    assert not errors, errors
    browser.close()
    print('PASS portrait moon, 17 windows, resize, two orbits, fresh district and Engineering hit targets')
