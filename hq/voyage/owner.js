// Private HQ only. Load the atlas on demand, without opening another site.
import { scheduleClock, onWorldLink } from '../atelier/app.js'

const label = document.querySelector('.arrival .brand')
const trigger = document.createElement('button')
trigger.type = 'button'
trigger.className = 'brand voyage-link'
trigger.append(label.querySelector('img'), 'Claw World')
trigger.title = 'Plan a handover across time zones'
trigger.setAttribute('aria-label', 'Claw World · Plan a handover')
label.replaceWith(trigger)
if (document.documentElement.hasAttribute('data-street')) {
  const street = document.createElement('a')
  street.className = 'living-link'
  street.href = '/atelier/living.html'
  street.textContent = 'Living street'
  if (document.documentElement.hasAttribute('data-town')) {
    const home = street.cloneNode(true)
    home.href = '/town'
    home.textContent = 'My town'
    document.getElementById('address').after(home)
    document.getElementById('away').before(home.cloneNode(true))
  } else document.getElementById('address').after(street)
  document.getElementById('away').before(street.cloneNode(true))
}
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
onWorldLink(() => {
  if (location.hash === '#world') open(true)
  else clock?.close()
})
