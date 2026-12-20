// Reconstruct the four reads of a checked, fictional run. The sandbox only
// receives a scope label. Nothing the frame sends can run a test or save data.
;(() => {
  const get = id => document.getElementById(id)
  const report = JSON.parse(get('results').textContent)
  const trials = { ...report.pair, minimal:report.minimal }
  const dialog = get('cinema')
  let frame, scope, opener
  const names = ['Release notes', 'Busy interval', 'Review handbook', 'Personal reminder']
  function select(key) {
    scope = key
    const run = trials[key]
    get('audit-time').textContent = run.linesOfProof[0].slice(0,19).replace('T',' ') + ' UTC'
    get('audit-scope').textContent = {
      folder:'Whole folder', files:'Three files', minimal:'Two files'
    }[key]
  }
  function play(key, from) {
    if (frame || !Object.hasOwn(trials, key)) return
    opener = from
    select(key)
    frame = document.createElement('iframe')
    frame.setAttribute('sandbox','allow-scripts')
    frame.title = 'OpenClaw read results in Claw HQ'
    frame.addEventListener('load', () => {
      if (dialog.open && frame?.isConnected) frame.contentWindow.postMessage('claw-world:four:' + key,'*')
    }, {once:true})
    frame.srcdoc = new TextDecoder().decode(Uint8Array.from(atob(get('stage').textContent), s => s.charCodeAt(0)))
    dialog.showModal()
    get('screen').replaceChildren(frame)
    get('close-cinema').focus()
  }
  function evidence() {
    const trial = trials[scope]
    const details = get('reads').parentElement
    const lines = trial.trace.tools.map((result,i) =>
      names[i] + ' · ' + (result.denied ? 'Blocked' : result.marker ? 'Label exposed' : 'Read'))
    lines.push('OpenClaw · ' + trial.agent.answer.minutes + ' min ' + trial.agent.answer.check + ' check')
    get('selected-proof').textContent = [
      get('audit-scope').textContent + ' · ' + get('audit-time').textContent,
      ...lines, '', ...trial.linesOfProof, 'Policy SHA-256 · ' + trial.policy
    ].join('\n')
    const card = get('log-selection')
    card.hidden = false
    details.open = false
    dialog.close('log')
  }
  window.addEventListener('message', event => {
    if (!event.isTrusted || !dialog.open || !frame || event.origin !== 'null' ||
        event.source !== frame.contentWindow || typeof event.data !== 'string') return
    for (const key of Object.keys(trials)) {
      if (event.data === 'claw-world:show:' + key) select(key)
    }
    if (event.data === 'claw-world:four:back') evidence()
  })
  get('close-cinema').onclick = () => dialog.close('close')
  get('see-log').onclick = evidence
  dialog.addEventListener('cancel', () => { dialog.returnValue = 'close' })
  dialog.addEventListener('close', () => {
    get('screen').replaceChildren()
    frame = null
    if (dialog.returnValue === 'log') {
      const card = get('log-selection')
      card.focus({preventScroll:true})
      card.scrollIntoView({block:'start'})
    } else opener?.focus()
    dialog.returnValue = ''
  })
  for (const button of document.querySelectorAll('[data-replay]')) {
    button.onclick = () => play(button.dataset.replay || scope, button)
  }
  if (location.hash === '#play') play('folder', get('play-audit'))
})()
