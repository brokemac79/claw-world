// Loaded exclusively by the fictional preview and the portable World edition.
const badge = document.querySelector('.arrival .brand')
const button = document.createElement('button')
button.type = 'button'
button.className = 'brand voyage-link'
button.append(badge.querySelector('img'), 'Claw World')
button.setAttribute('aria-label', 'Explore Claw World')
button.title = 'Explore the world and visit a neighbour'
badge.replaceWith(button)
const ticket = document.createElement('button')
ticket.type = 'button'
ticket.className = 'tokyo-key'
ticket.textContent = '07:49　Tokyo rescue →'
ticket.title = 'Try the fictional release with your OpenClaw or watch the repair'
document.getElementById('panorama').append(ticket)
let journey
async function explore(replay = false, source = replay ? ticket : button, agent = false) {
  try {
    journey ??= (await import('./voyage.js')).createVoyage(button)
    journey.open(replay, source, agent)
  } catch (error) {
    button.title = 'The atlas could not open. Try again.'
    button.lastChild.textContent = 'Retry world'
    console.error(error)
  }
}
button.onclick = () => explore()
ticket.onclick = () => explore(true)
document.getElementById('drawer').addEventListener('rehearse', event => {
  if (event.target.matches('.room-signal .rehearse')) explore(true, event.target, true)
})
function route() {
  if (location.hash === '#world') explore()
  else if (location.hash === '#tokyo') explore(true)
  else if (location.hash === '#rescue') explore(true, ticket, true)
  else journey?.close()
}
route()
window.addEventListener('hashchange', route)
