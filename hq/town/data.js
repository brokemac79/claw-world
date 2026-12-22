import img from 'art'
export { img }
export const $ = (id) => document.getElementById(id)
export const icons = {
  external:'M14 4h6v6M20 4 10 14M10 5H4v15h15v-6',
  threads: 'M3 4h18v13H10l-6 4v-4H3zM7 9h10M7 13h6',
  world: 'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0m0 0h20M12 2q-9 10 0 20 9-10 0-20',
  left: 'M20 12H4m6-6-6 6 6 6',
  right: 'M4 12h16m-6-6 6 6-6 6',
  next: 'm10 6 6 6-6 6',
  down: 'm6 9 6 6 6-6',
  home: 'M2 11 12 3l10 8m-18-1v11h6v-7h4v7h6V10',
  close: 'M5 5l14 14M5 19 19 5',
  style: 'M4 3h13v7H4zM17 6h4v7h-9v3m-1 0h2v6h-2z',
  check: 'm4 12 5 5L20 6',
  mail: 'M2 5h20v14H2zM2 6l10 7 10-7',
  clock: 'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0m10-6v6l4 2',
  building: 'M2 21h20M5 21V6h5V3h9v18M8 10h1m3 0h1m3 0h.1M8 14h1m3 0h1m3 0h.1M11 21v-3h3v3',
  eye: 'M2 12Q12-2 22 12 12 26 2 12M9 12a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  star: 'm12 2 3 6.4 7 1-5 5 1.1 7L12 18l-6.1 3.4 1.1-7-5-5 7-1z',
  pin: 'M12 22S4 15 4 10a8 8 0 1 1 16 0c0 5-8 12-8 12M9 10a3 3 0 1 1 6 0 3 3 0 1 1-6 0',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  pause: 'M8 5v14m8-14v14',
  play: 'M7 4v16l12-8z',
  bell: 'M8 20q4 4 8 0M3 17h18l-2-4v-3a7 7 0 0 0-14 0v3zM12 3V1',
  gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 21V9q-10 0-7-5 4-4 7 5 3-9 7-5 3 5-7 5',
  heart: 'M12 21 3 12C-3 3 8 0 12 7c4-7 15-4 9 5z',
  people: 'M6 8a3 3 0 1 1 6 0 3 3 0 1 1-6 0M2 20a7 6 0 0 1 14 0m0-15q6 3 0 6m2 4q4 1 4 5',
  door: 'M4 21V4h13v17M2 21h19M13 13h.1',
  map: 'M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
  moon: 'M21 14A9.5 9.5 0 1 1 10 2a9.5 9.5 0 0 0 11 12',
  reset: 'M3 10a9 9 0 1 1 2 8m-2-14v6h6',
  info: 'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0m10 4v-5m0-4v.1',
  lock: 'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4',
}
export const ic = (k) =>
  '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="' + icons[k] + '"/></svg>'
export const btn = (a, s, cls = '', label = '') =>
  '<button data-act="' +
  a +
  '" class="' +
  cls +
  '" ' +
  (label ? 'title="' + label + '" aria-label="' + label + '"' : '') +
  '>' +
  s +
  '</button>'
export const ib = (a, k, label, cls = '') => btn(a, ic(k), 'sq ' + cls, label)
export const colors = ['#ff6349', '#73dfc1', '#b0a2ff', '#ffc361', '#77cfff', '#ff90af']
export const nick = ['Ant', 'Pip', 'Scout', 'Pixel', 'Ember', 'Mochi', 'Otis', 'Sunny']
export const hats = ['Skipper', 'Headphones', 'Beanie', 'Crown']
export const decor = ['Winter lights', 'Sea glass', 'Sunset']
export const themes = ['garden', 'home', 'recording', 'library', 'kitchen']
export const themesLabel = ['Roof garden', 'Fireside', 'Music studio', 'Reading nook', 'Bakehouse']
export const towns = [
  ['London', [-0.13, 51.5], 'Lantern Quay', 'Garden Square', 'Clocktower Hill', 'GB', 'Europe/London'],
  ['New York', [-74, 40.7], 'Ember Heights', 'West Pier', 'Ivy Row', 'US', 'America/New_York'],
  ['Cape Town', [18.4, -33.9], 'Coral Point', 'East Harbour', 'Lighthouse Walk', 'ZA', 'Africa/Johannesburg'],
  ['Lisbon', [-9.14, 38.7], 'Sunset Wharf', 'Lemon Steps', 'Blue Tile Lane', 'PT', 'Europe/Lisbon'],
]
const names =
  'Poppy Moss Orbit Bowie Nico Peaches Fig Olive Dash Kiki Milo Bean Maple Basil Finch Wren Sprout Roo Pepper Teddy Rumi Dot Nova Miso Basilisk Fox Clover Buzz Lux Pluto Juno Max Luna Suki Oscar Remy Ruby Indigo Percy Astrid Goose Kit Jazz Echo Coco Lola Joy Kip'.split(
    ' ',
  )
const phrases = [
  'The daisies are in bloom. Come on up!',
  'There’s always a spare seat by the fire.',
  'Pick a record and stay awhile.',
  'Everyone is welcome in my reading nook.',
  'I saved you a bun!',
]
export const folk = names.map((name, i) => ({
  id: i,
  name,
  city: Math.floor(i / 12),
  area: Math.floor(i / 4) % 3,
  theme: i % 5,
  hat: (i + 2) % 4,
  color: (i + 5) % 6,
  sign: i % 3,
  phrase: phrases[i % 5],
  state: i % 4 === 3 ? 'Last check-in yesterday' : 'Checked in today',
}))
export const levels = [
  ['R', 'Rooftop'],
  ['1', 'First floor'],
  ['G', 'Ground floor'],
  ['B', 'Basement'],
]
export const faces = [
  [
    ['infrastructure', null, 'power', null],
    [null, 'storage', null, 'maintenance'],
  ],
  [
    ['gateway', 'scheduler', 'agents', 'mailroom'],
    ['servers', 'library', 'engineering', 'home'],
  ],
  [
    ['research', null, 'studio'],
    [null, 'comms', null],
  ],
  [
    ['satellite', null],
    [null, 'weather'],
  ],
]
export const rooms = {
  engineering: [
    'Engineering',
    'Working',
    'Updating your price tracker',
    'The shop changed its website. Ant is updating the script that checks prices on your shopping list.',
    'Started 18 min ago',
  ],
  agents: [
    'Agents',
    'Working',
    'Two helpers are on it',
    'One helper is checking the prices against the shop. The other is testing whether a price drop triggers the right alert.',
    '2 helpers · 1 active chat',
  ],
  mailroom: [
    'Mailroom',
    'Needs you',
    'Your briefing is ready',
    'The morning summary was saved, but its Telegram delivery failed. You can read it here or try sending it again.',
    '07:30 · Delivery failed',
  ],
  library: [
    'Library',
    'Done',
    'Your reading list is ready',
    'Ant saved three articles for later and removed two duplicates. You can ask for the list in your usual chat.',
    '06:48 · 3 new bookmarks',
  ],
  scheduler: [
    'Scheduler',
    'Ready',
    'Your next reminder',
    'The next scheduled run is the evening round-up at 18:00. All three of this morning’s schedules started on time.',
    '3 runs today',
  ],
  home: [
    'Home',
    'Done',
    'The house is waking up',
    'The downstairs heating switched on at 06:30. The next routine is set for sunset.',
    '06:30 · Routine finished',
  ],
  servers: [
    'Servers',
    'Healthy',
    'Plenty of headroom',
    'The machine hosting Ant is running comfortably. The fans speed up when the load rises.',
    'CPU 22% · Memory 47%',
  ],
  gateway: [
    'Gateway',
    'Healthy',
    'Ant is connected',
    'The gateway is responding. Incoming messages are reaching your OpenClaw.',
    'Last checked just now',
  ],
  research: [
    'Research',
    'Done',
    'Three articles found',
    'Ant checked your saved feeds for new posts about local AI. Head to the Library for your reading list.',
    '06:45 · Search complete',
  ],
  comms: [
    'Comms',
    'Ready',
    'Your chat is connected',
    'Telegram is connected. Check the Mailroom to see whether an individual message arrived.',
    '1 connected channel',
  ],
  studio: [
    'Studio',
    'Resting',
    'The studio is quiet',
    'There are no active media projects. The last export finished yesterday.',
    'No work queued',
  ],
  satellite: [
    'Satellite',
    'Connected',
    'One active conversation',
    'The dish tracks activity across your sessions. Message content stays out of the world.',
    '2 helpers connected',
  ],
  weather: [
    'Weather',
    'Ready',
    'A flurry of snow',
    'The miniature city is dressed for winter. The snow is part of the model and says nothing about your real location.',
    'Winter theme · Light snow',
  ],
  infrastructure: [
    'Network',
    'Healthy',
    'All routes clear',
    'The gateway is online and no messages are waiting in the queue.',
    'Queue empty',
  ],
  power: [
    'Power',
    'Resting',
    'Taking it easy',
    'Power monitoring has no sensor connected. The lights here are decorative.',
    'No sensor',
  ],
  storage: [
    'Storage',
    'Done',
    'Backup complete',
    'The overnight archive finished. A local copy is available in storage.',
    '02:10 · 42 GB free',
  ],
  maintenance: [
    'Repairs',
    'Ready',
    'Workshop open',
    'No repairs are in progress. If a delivery fails you can check it in the Mailroom.',
    'No repair in progress',
  ],
}
export const floors = levels.map((_, i) => faces[3 - i].flat().filter(Boolean))
export function mascot(p, size = 50) {
  const f = colors[p.color],
    hat = [
      '<path d="M22 35Q12 19 37 22Q53 11 64 25L59 33Z" fill="#133052" stroke="#547389" stroke-width="2"/><path d="M22 30L61 26L62 31L22 36" fill="#ffce6c"/><path d="M35 34Q72 25 65 34Q57 40 35 34" fill="#0c172b"/><path d="M39 25l2-5 4 4-2 4z" fill="#ffda73"/>',
      '<path d="M19 48C10 9 69 8 62 45" fill="none" stroke="#0c2335" stroke-width="6"/><path d="M18 41v10m46-10v10" stroke="#7ad7f7" stroke-width="9" stroke-linecap="round"/>',
      '<path d="M21 36Q21 14 40 14Q59 11 61 35Z" fill="#60bcae"/><path d="M21 34Q43 27 61 33" fill="none" stroke="#b2f6cf" stroke-width="7" stroke-linecap="round"/><circle cx="42" cy="13" r="6" fill="#fff1d5"/>',
      '<path d="M26 32L20 15L34 23L40 9L48 23L61 13L57 32Z" fill="#ffbc45" stroke="#fff299" stroke-width="2"/><path d="M26 32L57 32" stroke="#ff733d" stroke-width="4"/><circle cx="41" cy="25" r="3" fill="#bf4668"/>',
    ][p.hat]
  return (
    '<svg class="mascot" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 82 82" aria-hidden="true" style="color:' +
    f +
    '">' +
    '<ellipse cx="40" cy="73" rx="29" ry="5" fill="#010c1990"/><g fill="currentColor" stroke="currentColor" stroke-linejoin="round"><path d="M21 54Q6 65 3 45M59 54Q73 67 77 45" fill="none" stroke-width="5"/><path d="M7 51Q-3 41 5 30L10 41L15 34Q24 47 7 51"/><path d="M74 51Q87 41 76 30L71 41L66 34Q58 47 74 51"/><path d="M27 62Q14 79 31 73L39 61 50 73Q69 79 54 62Z"/><rect x="26" y="48" width="29" height="22" rx="12"/><rect x="18" y="25" width="45" height="36" rx="18"/><path d="M32 31L24 14M51 30L58 13" fill="none" stroke-width="2.7"/><circle cx="24" cy="14" r="3"/><circle cx="58" cy="13" r="3"/></g><path d="M24 55Q40 71 57 55" fill="#651923" opacity=".4"/><path d="M31 43v3m19-3v3" stroke="#111928" stroke-width="7" class="eyes" stroke-linecap="round"/><path d="M30 42h.2M49 42h.2" stroke="white" stroke-width="2.6" stroke-linecap="round"/><path d="M37 50q4 5 8 0" fill="none" stroke="#111928" stroke-width="2.5" stroke-linecap="round"/>' +
    hat +
    '</svg>'
  )
}
