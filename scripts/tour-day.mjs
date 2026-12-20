// Only the full, fictional tour calls this builder. Keep the shared draft's
// fitter, review, validation, approval, and Markdown generator intact.
import assert from 'node:assert/strict'
import { dayTemplate } from './day-template.mjs'
import { fillDay } from '../snow-day/day-view.mjs'
import { exampleDay } from '../snow-day/evidence.mjs'
import { request } from '../snow-day/day-check.mjs'

const meeting = { start:'13:43', end:'14:00' }

// The full HQ gets the public sample, never the raw tool calls or output files.
export function filmStory() {
  const { version, settings, counts, home, work, rooms } = exampleDay()
  assert.equal(version, 3)
  assert.deepEqual(settings, { date:'2026-12-23', pickup:'14:35', walk:17, earliest:'09:00', deadline:'15:12' })
  assert.deepEqual(counts, { storage:1, packages:0, delivery:0, runtime:0, tests:0, docs:1 })
  assert.deepEqual(home, { start:'14:18', end:'14:52' })
  assert.deepEqual(work, { start:'13:13', end:meeting.start })
  assert.deepEqual(rooms[1].agent.answer, { check:'migration', minutes:30 })
  const roles = rooms.map(({checks,control,trace}) => ({checks,control,reads:trace.reads.length}))
  return { settings, home, work, meeting, roles, duration: rooms[1].agent.answer.minutes }
}

export async function tourDay() {
  const { counts, settings, home, work } = exampleDay()
  // Meeting times aren't in the receipt. Recreate the two sample commitments
  // manually, without a calendar file, and check both slots before shipping.
  const meetings = '10:10-10:45, ' + meeting.start + '-' + meeting.end
  assert.deepEqual(request({...settings, meetings, imported:[]}, counts), {settings, home, work})
  assert.deepEqual(work, {start:'13:13', end:'13:43'})
  assert.equal(settings.date, '2026-12-23')

  let page = await dayTemplate(true)
  // Fail on template drift instead of shipping an ordinary private draft under
  // a sample label. All adaptations precede fillDay's inline script hashes.
  function change(from, to) {
    assert.equal(page.split(from).length, 2, 'Check tour day template: ' + from)
    page = page.replace(from, () => to)
  }

  // Rehearse on the eve of the fixed sample date, even years after the film.
  // Only the offline API sees this Date.now; never change window.Date, rewrite
  // minified code or turn off the shared local-time / clock-change checks.
  const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1])
  assert.equal(scripts.length, 2)
  assert.ok(scripts[0].includes('DRAFT_INPUT'))
  page = page.replace(scripts[0], 'TOUR_DRAFT_API')
  const eve = '2026-12-22T12:00:00'
  const rehearsal = `((Date) => {
${scripts[0]}
  })(class extends Date { static now() { return Date.parse('${eve}') } })`

  change('const clock = new Date()', `const clock = new Date('${eve}')`)
  change('<label class="wide"><span class="split">Date ', '<label hidden><span>Date ')
  change('type="date" id="date"', 'type="date" id="date" readonly')
  change('id="choose"', 'id="choose" hidden')
  change('id="calendar"', 'id="calendar" disabled')
  change('id="chooseExtra"', 'id="chooseExtra" hidden')
  change('id="extraCalendar"', 'id="extraCalendar" disabled')
  change('Separate ranges with commas. Up to two .ics or .ifb files stay in this browser.', 'Sample meetings · Separate ranges with commas.')
  // Submit the ordinary form once, never the decision. Subsequent edits use
  // the draft's own event handlers and recompute from the visible inputs.
  change('  open()\n})()', `  open().then(() => {
    if (state !== 'edit') return
    $('meetings').value = '${meetings}'
    form.requestSubmit()
  })
})()`)
  change('Offline draft · Git snapshot</b>No agents or OpenShell ran. Rebuild after changing the commit.',
    'Film sample · 23 Dec 2026</b>Local planning only. No agents or OpenShell enforcement.')
  change('Snow Day · Offline draft', 'Snow Day · Film sample')
  change('This planner needs JavaScript. Open it through your local OpenClaw.', 'Enable JavaScript to try this offline sample.')
  change('Git changes:', 'Sample changes:')
  change('Your calendar and edits stay in this tab. The Work downloads omit pickup and meeting details. This draft cannot see later commits or calendar updates.',
    'Your edits stay in this tab. Only the sample checklist is offered for download. It leaves out pickup and meeting details.')
  change('<form autocomplete="off" novalidate>',
    '<p class="experiment">Try a 5-minute walk. Can the review fit after pickup?</p><form autocomplete="off" novalidate>')
  change('<button id="decline">Decline &amp; edit</button>', '')
  change('<h2 tabindex="-1">Verified plan</h2>',
    '<div class="split"><h2 tabindex="-1">Sample plan</h2><button id="decline">Edit times</button></div>')
  change('Approve &amp; create files', 'Prepare sample checklist')
  change("show('decline', 'Decline & edit')\n    screen('review')", "show('decline', 'Edit times')\n    screen('review')")
  change("return edit('Plan declined. Adjust your times and find a new slot.')", "return screen('edit')")
  change('Your files are ready', 'Sample checklist')
  change("show('approved', $('day').textContent + ' · Approved')",
    "show('approved', $('day').textContent + ' · Sample only')")
  change('Save the files you want first. Starting over clears these links but keeps your times.',
    'Save the checklist first. Planning again clears this link but keeps your times.')
  // No real imports, calendar links, private receipt or follow-on work sheet.
  change('downloads(data)', `const files = data.files.filter(f => f.download === 'release-review.md')
      if (files.length !== 1) throw Error('Missing checklist')
      downloads({files})`)
  change('link.download = download', "link.download = 'sample-' + download")
  change('Approved, but the download links could not be verified. Ask OpenClaw to check the files.',
    'Checklist unavailable. Reload the sample to start again.')
  change('<ol class="steps" aria-label="Release plan">', '<a class="start" href="Claw-World-Start-Here.html">‹ Start Here</a><ol class="steps" aria-label="Release plan" hidden>')
  change('</style>\n</head>', `
.start{display:inline-flex;min-height:44px;padding:6px 0;border:none;background:none}
.start:hover{text-decoration:underline;background:none}
.meet{display:block}
#review .split{align-items:center}
#decline{min-height:44px;padding:8px 12px;font-size:15px}
#review .sub{margin-bottom:10px}
#review #items,#decision .hint{display:none}
#decision{border:0;margin-top:0}
#review h3:has(#summary){margin:8px 0}
#edit .sub{margin-bottom:12px}
.experiment{margin-bottom:12px;color:var(--blue);font-weight:700}
#review .actions{margin-top:10px}
#draftNote{margin-bottom:14px}
#draftNote b{color:#673c00}
main{padding-block:10px 20px}
@media(max-width:560px){#draftNote{font-size:13px;padding:8px 10px}#review h2{font-size:26px}}
</style>\n</head>`)

  change('TOUR_DRAFT_API', rehearsal)
  return fillDay(page, {counts, settings}).html
}
