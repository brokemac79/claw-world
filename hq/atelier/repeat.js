// Only recorded trials in the fictional tour offer this handoff. The request
// is fixed, so a URL, saved report or personal setup cannot add instructions.
const request = 'Repeat the Claw World OpenShell tests. Clone https://github.com/brokemac79/claw-world from main in a new folder using existing access. In that folder run npm run --silent snow:replay once. Wait for that command to finish, following its process handle if needed. On success with pairChecked true, return the exact replay, report and first instruction from the final JSON. Otherwise stop and explain. Fictional inputs only. Use the existing local model. No settings changes or publishing.'

export function repeatTrials(box, add, button) {
  const root = add(box, 'div', '', 'trial-repeat')
  const toggle = button(root, 'How to repeat all 35 trials', () => {
    panel.hidden = !panel.hidden
    toggle.setAttribute('aria-expanded', String(!panel.hidden))
    toggle.scrollIntoView({ block: panel.hidden ? 'nearest' : 'start' })
  })
  toggle.setAttribute('aria-expanded', 'false')
  const panel = add(root, 'div')
  panel.hidden = true
  add(panel, 'p', 'Run three OpenClaw runs and all 32 writer policies with fictional files. Get your own report and a matching replay in HQ.')
  add(panel, 'p', 'OpenShell enforces file access. Docker turns off container networking. The local controller and model are trusted.')
  add(panel, 'strong', 'Ask your OpenClaw')
  add(panel, 'p', 'Use a computer with repo access, Node 24+, npm, Docker for Linux containers with Landlock and local Ollama with qwen3.5:9b installed. Setup can download tools and build an image.')
  const prompt = add(panel, 'p', request, 'trial-request')
  const copy = button(panel, 'Copy test request', async () => {
    try {
      await navigator.clipboard.writeText(request)
      note.textContent = 'Copied. Paste into your OpenClaw to start.'
    } catch {
      if (!box.open || panel.hidden || (!root.contains(document.activeElement) && document.activeElement !== box)) return
      const range = document.createRange()
      range.selectNodeContents(prompt)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      note.textContent = 'Copy the selected request manually.'
    }
  }, 'gold')
  const note = add(panel, 'small', 'Copying only puts the request on your clipboard.')
  note.setAttribute('role', 'status')
}
