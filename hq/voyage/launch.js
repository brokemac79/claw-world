// Loaded exclusively by the fictional preview and the portable World edition.
import { invite, offerSetup } from './invite.js'
import { filmBlocked, filmStop, onWorldLink } from '../atelier/app.js'

const badge = document.querySelector('.arrival .brand')
const button = document.createElement('button')
button.type = 'button'
button.className = 'brand voyage-link'
button.append(badge.querySelector('img'), 'Claw World')
button.setAttribute('aria-label', 'Claw World menu')
button.setAttribute('aria-controls', 'world-links')
button.setAttribute('aria-expanded', 'false')
button.title = 'Claw World menu'
badge.replaceWith(button)
const ticket = document.createElement('button')
ticket.type = 'button'
ticket.className = 'tokyo-key'
ticket.textContent = 'Trace the missing file →'
ticket.title = 'See how a job can pass while the file goes to the wrong team'
document.getElementById('panorama').append(ticket)
let journey
async function explore(replay = false, source = replay ? ticket : button, agent = false, scene, fragment) {
  try {
    if (!journey) {
      const { createVoyage } = await import('./voyage.js')
      journey ??= createVoyage(button)
    }
    if (fragment && fragment !== location.hash) return
    if (scene && scene !== 'festival' && !source.closest('.cinema[open]')) return
    journey.open(replay, source, agent, scene)
  } catch (error) {
    if (scene && scene !== 'festival') {
      source.textContent = 'Retry scene ↗'
      return
    }
    button.title = 'The atlas could not open. Try again.'
    button.lastChild.textContent = 'Retry world'
    console.error(error)
  }
}
const links = document.createElement('nav')
links.id = 'world-links'
links.setAttribute('aria-label', 'Claw World destinations')
links.popover = 'auto'
document.body.append(links)
button.popoverTargetElement = links
if (document.documentElement.hasAttribute('data-tour')) {
  const home = document.createElement('a')
  home.className = 'tour-start'
  home.href = 'Claw-World-Start-Here.html'
  home.textContent = 'Start Here'
  links.append(home)
  button.after(home.cloneNode(true))
  // Editor already has a Building control. Give it a direct route to the tour too.
  const editorHome = document.querySelector('header .brand')
  editorHome.href = home.href
  editorHome.onclick = null
  editorHome.replaceChildren(editorHome.querySelector('img'), 'Start Here')
}
function destination(title, go) {
  const option = document.createElement('button')
  option.type = 'button'
  option.textContent = title
  option.onclick = () => {
    links.hidePopover()
    button.focus({ preventScroll: true })
    go()
  }
  links.append(option)
}
destination('Explore the atlas', () => explore())
destination('Festival & postcards', () => explore(false, button, false, 'festival'))
if (document.documentElement.hasAttribute('data-tour')) {
  if (document.getElementById('key-grants')) {
    const give = trigger => document.getElementById('panorama')
      .dispatchEvent(new CustomEvent('street-keys', {detail: {trigger}}))
    ticket.textContent = 'Give Work a key →'
    ticket.title = 'Replay the three NVIDIA OpenShell tests in these rooms'
    ticket.onclick = () => give(ticket)
    destination('Give Work a key', () => give(button))
  }
  destination('Safe Delivery · Work & Home', () => { location.href = 'Claw-World-Safe-Delivery.html' })
  destination('London → Tokyo replay', () => explore(true, button))
} else destination('Check a delivery', () => explore(true, button))
destination('Set up my HQ', () => invite(button))
links.addEventListener('beforetoggle', event => {
  button.setAttribute('aria-expanded', String(event.newState === 'open'))
})
links.addEventListener('toggle', () => {
  if (links.matches(':popover-open')) links.firstElementChild.focus({ preventScroll: true })
})
links.onkeydown = event => {
  // The building also handles Escape and +/- on document.
  event.stopPropagation()
  if (event.key === 'Escape') {
    event.preventDefault()
    links.hidePopover()
    button.focus({ preventScroll: true })
    return
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const items = [...links.children]
    items[(items.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus()
  }
}
button.addEventListener('atlas', () => explore())
button.addEventListener('festival', () => explore(false, button, false, 'festival'))
ticket.onclick ??= () => explore(true)
// Keep the street clear. Give the viewer a choice at the film instead.
const cinema = document.querySelector('.cinema')
if (cinema) {
  const film = cinema.querySelector('video')
  const subtitles = document.getElementById('filmCues')
  if (subtitles) {
    const cues = JSON.parse(subtitles.content.textContent)
    const line = document.createElement('p')
    line.className = 'ki-caption'
    film.after(line)
    const update = () => {
      const cue = cues.find(item => film.currentTime < item.end) || cues.at(-1)
      if (line.textContent !== cue.text) line.textContent = cue.text
    }
    film.addEventListener('timeupdate', update)
    film.addEventListener('seeking', update)
    update()
  }
  const chapters = document.createElement('select')
  chapters.className = 'ki-chapters'
  chapters.setAttribute('aria-label', 'Jump to a film chapter')
  chapters.add(new Option('Chapters', ''))
  // Keep the exact boundaries from living-hq.mp4, including fractional
  // seconds. The menu also works when the film is embedded offline.
  const stops = [
    [0, 'London', 'Morning rounds', 'rounds'],
    [19.2, 'Night Shift', 'Replay last night', 'night'],
    [36, 'The replay', 'Check the inbox', 'tokyo'],
    [45.6, 'Local check', 'Recorded hashes', 'hashes'],
    [57.6, 'My HQ', 'Design my HQ', 'plan'],
    [67.2, 'The city', 'Visit Tokyo', 'street'],
    [81.6, 'A gift', 'Make this gift', 'gift'],
  ]
  for (const [time, title] of stops) {
    const clock = Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0')
    chapters.add(new Option(clock + ' · ' + title, String(time)))
  }
  const scene = document.createElement('button')
  scene.type = 'button'
  scene.className = 'ki-scene'
  const sync = () => {
    const [, , action, name] = stops.findLast(([time]) => time <= film.currentTime) || stops[0]
    const blocked = filmBlocked(name)
    if (scene.dataset.stop === name && scene.disabled === !!blocked) return
    scene.dataset.stop = name
    scene.disabled = !!blocked
    scene.textContent = blocked || action + ' ↗'
  }
  for (const event of ['play', 'timeupdate', 'seeking', 'seeked', 'ended']) film.addEventListener(event, sync)
  sync()
  // Do not switch destinations between pressing the button and releasing it.
  scene.onpointerdown = event => { if (event.button === 0) film.pause() }
  scene.onkeydown = event => { if (event.key === ' ') film.pause() }
  scene.onclick = () => {
    film.pause()
    scene.focus({ preventScroll: true })
    const name = scene.dataset.stop
    if (['tokyo', 'hashes', 'street'].includes(name))
      explore(name !== 'street', scene, false, name)
    else filmStop(name, scene)
  }
  chapters.onchange = () => {
    if (!chapters.value) return
    film.currentTime = Number(chapters.value)
    sync()
    chapters.value = ''
  }
  const exit = cinema.querySelector('.row button')
  exit.className = 'ki-exit'
  exit.setAttribute('aria-label', 'Close film')
  exit.before(scene, chapters)
  const actions = document.createElement('div')
  actions.className = 'ki-film'
  cinema.append(actions)
  const repair = document.createElement('button')
  repair.type = 'button'
  repair.className = 'accent'
  repair.textContent = 'Try the delivery fix'
  repair.title = 'Preview the request for a local OpenClaw practice run'
  repair.onclick = () => {
    cinema.close()
    explore(true, document.querySelector('.film-key'), true)
  }
  actions.append(repair)
  offerSetup(actions).addEventListener('click', () => film.pause())
}
document.getElementById('drawer').addEventListener('rehearse', event => {
  if (event.target.matches('.room-signal .replay-file')) explore(true, event.target)
  else if (event.target.matches('.room-signal .rehearse')) explore(true, event.target, true)
})
function route() {
  const hash = location.hash
  if (hash === '#neighbours') explore(false,button,false,'festival',hash)
  else if (['#world', '#tokyo', '#rescue'].includes(hash))
    explore(hash !== '#world', hash === '#world' ? button : ticket, hash === '#rescue', null, hash)
  else if (location.hash === '#my-hq' && !document.querySelector('dialog[open]')) invite(button)
  else journey?.close()
}
onWorldLink(route)
