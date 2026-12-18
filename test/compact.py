"""Check the shared Claw World controls at the layout breakpoints, offline."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

url = Path('screens/Claw-World.html').resolve().as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl'])
    page = browser.new_page(reduced_motion='reduce', offline=True)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(url)
    page.locator('#panorama[data-ready=yes]').wait_for()
    widths = [320, 335, 359, 369, 370, 371, 375, 390, 412, 489, 540, 545, 546, 559, 590, 617,
              631, 665, 689, 691, 720, 740, 760, 790, 791, 800, 859, 860, 861, 880, 920, 968,
              990, 992, 1024, 1040, 1090, 1091, 1105, 1131, 1150, 1188, 1280, 1366]
    for width in widths:
        page.set_viewport_size(dict(width=width, height=680 if width < 560 else 520))
        issues = page.evaluate("""() => {
          const get = s => document.querySelector(s)
          const source = get('#mode'), alert = get('#priority'), address = get('#address')
          const old = [source.textContent, alert.textContent, address.textContent]
          const problems = []
          // Exercise the real shared-run label before testing alternate states.
          if (alert.querySelector('.affected') &&
              (alert.getBoundingClientRect().right > innerWidth || get('.arrival').clientHeight > 110 ||
               get('#editor').clientHeight > 50 || get('.still-key').clientHeight > 50))
            problems.push(['shared failure', width])
          for (const [mode, label] of [['Simulated', '1 failed →'], ['Private', 'Check gateway →'],
              ['Private', '100 waiting →'], ['Private · feed unavailable', '']]) {
            source.textContent = mode
            alert.textContent = label
            alert.hidden = !label
            address.textContent = 'Extraordinary Engineering Observatory'
            const header = get('.arrival')
            const buttons = [...header.querySelectorAll('button:not([hidden])')]
            if (document.documentElement.scrollWidth > innerWidth + 1 || header.clientHeight > 110 ||
                get('.voyage-link').getBoundingClientRect().right > get('#source').getBoundingClientRect().left ||
                label && alert.offsetHeight < 38) problems.push([mode, label, 'fit'])
            for (const element of buttons) {
              const r = element.getBoundingClientRect()
              if (r.right > innerWidth || r.left < 0 ||
                !element.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)))
                problems.push([mode, label, element.textContent])
            }
          }
          ;[source.textContent, alert.textContent, address.textContent] = old
          alert.hidden = !old[1]
          return problems
        }""")
        assert not issues, (width, issues)
    for width in [320, 390, 540]:
        page.set_viewport_size(dict(width=width, height=720))
        rail = page.locator('.rail')
        assert rail.evaluate('el => el.clientHeight < 58')
        expect(page.locator('.film-key')).to_be_in_viewport(ratio=1)
        expect(page.get_by_label('Morning rounds', exact=True)).to_be_in_viewport(ratio=1)
        page.get_by_role('button', name='Zoom in', exact=True).click()
        expect(page.get_by_role('button', name='Zoom out', exact=True)).to_be_enabled()
        page.get_by_role('button', name='Building', exact=True).click()
        page.get_by_role('button', name='Quiet view', exact=True).click()
        expect(page.locator('#priority')).to_be_hidden()
        page.keyboard.press('Escape')
        expect(page.locator('#priority')).to_be_visible()
    assert not errors, errors
    print('PASS header at', len(widths), 'widths × 4 status variants, one-row footer, zoom and quiet return')
    browser.close()
