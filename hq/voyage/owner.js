// Private HQ only. Load the atlas on demand, without opening another site.
import { scheduleClock } from '../atelier/app.js'

const label = document.querySelector('.arrival .brand')
const trigger = document.createElement('button')
trigger.type = 'button'
trigger.className = 'brand voyage-link'
trigger.append(label.querySelector('img'), 'Claw World')
trigger.title = 'Plan a handover across time zones'
trigger.setAttribute('aria-label', 'Claw World · Plan a handover')
label.replaceWith(trigger)
let clock, loading = false
async function open(direct) {
  if (loading || document.querySelector('dialog[open]')) return
  loading = true
  try {
    clock ??= (await import('./hours.js')).createClock(trigger, scheduleClock)
    if (!direct || location.hash === '#world') clock.open()
  } catch (error) {
    trigger.title = 'The clock could not open. Try again.'
    trigger.lastChild.textContent = 'Retry world'
    console.error(error)
  } finally {
    loading = false
  }
}
trigger.onclick = () => open(false)
window.addEventListener('hashchange', () => {
  if (location.hash === '#world') open(true)
  else clock?.close()
})
if (location.hash === '#world') open(true)
