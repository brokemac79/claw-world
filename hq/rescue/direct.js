// Only served by the explicit loopback --send-rescue mode.
const agent = document.documentElement.dataset.rescueAgent
function enable(box) {
  box.open = true
  const help = box.querySelector('p')
  help.textContent = 'Send the exact request above to ' + agent +
    ' in a new session. A real agent may use tools and credits. Read its reply in the terminal.'
  const input = document.createElement('input')
  input.type = 'password'
  input.autocomplete = 'off'
  input.placeholder = 'One-time terminal code'
  input.setAttribute('aria-label', input.placeholder)
  const button = document.createElement('button')
  button.textContent = 'Send to OpenClaw'
  button.disabled = true
  const note = document.createElement('p')
  note.setAttribute('role', 'status')
  box.append(input, button, note)
  input.oninput = () => { button.disabled = !/^[a-f0-9]{20}$/.test(input.value.trim()) }
  button.onclick = async () => {
    const code = input.value.trim()
    input.value = ''
    input.disabled = button.disabled = true
    note.textContent = 'Waiting for OpenClaw… You can also follow progress in the terminal.'
    try {
      const res = await fetch('/send-rescue', {
        method: 'POST', headers: { 'X-Rescue-Code': code }, credentials: 'omit', redirect: 'error',
      })
      if (res.status === 403) {
        input.disabled = false
        note.textContent = 'Check the code in the terminal.'
        return
      }
      if (res.status === 410) {
        note.textContent = 'Code used or expired. No new request sent.'
        return
      }
      if (res.status === 204) {
        note.textContent = 'OpenClaw replied. Read the result in the terminal.'
        return
      }
    } catch {}
    note.textContent = 'No confirmed reply. Check the session in your terminal before trying again.'
  }
}
const watch = new MutationObserver(() => {
  const box = document.querySelector('.tk-direct')
  if (box) { watch.disconnect(); enable(box) }
})
const box = document.querySelector('.tk-direct')
if (box) enable(box)
else watch.observe(document.body, { childList: true, subtree: true })
