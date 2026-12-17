// Loaded exclusively by the fictional preview and the portable World edition.
const badge = document.querySelector('.arrival .brand')
const button = document.createElement('button')
button.type = 'button'
button.className = 'brand voyage-link'
button.append(badge.querySelector('img'), 'Claw World')
button.setAttribute('aria-label', 'Explore Claw World')
button.title = 'Explore the world and visit a neighbour'
badge.replaceWith(button)
let journey
async function explore() {
  try {
    journey ??= (await import('./voyage.js')).createVoyage(button)
    journey.open()
  } catch (error) {
    button.title = 'The atlas could not open. Try again.'
    button.lastChild.textContent = 'Retry world'
    console.error(error)
  }
}
button.onclick = explore
if (location.hash === '#world') explore()
window.addEventListener('hashchange', () => {
  if (location.hash === '#world') explore()
  else journey?.close()
})
