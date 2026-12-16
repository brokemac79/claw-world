// A blueprint has no access to work. Only instances carry owner-approved IDs.
const plans = [
  ['gateway', 'Gateway', 'Gateway health', 'gateway'],
  ['scheduler', 'Scheduler', 'Scheduled work & next starts', 'planner'],
  ['agents', 'Agents', 'Active sessions & helpers', 'sessions'],
  ['mailroom', 'Delivery', 'Scheduled delivery receipts', 'receipts'],
  ['servers', 'Servers', 'Host load & memory', 'host'],
  ['library', 'Library', 'Reading & knowledge'],
  ['engineering', 'Engineering', 'Code, builds & releases'],
  ['home', 'Home', 'Household routines'],
  ['research', 'Research', 'Papers & investigations'],
  ['studio', 'Studio', 'Film, edits & creative work'],
  ['comms', 'Comms', 'Notifications & receipts', 'receipts'],
  ['infrastructure', 'Network', 'Gateway reachability', 'gateway'],
  ['power', 'Power', 'Wattmeter if available', 'watts'],
  ['storage', 'Storage', 'Root disk capacity', 'disk'],
  ['maintenance', 'Repairs', 'Latest failed schedules', 'faults'],
  ['satellite', 'Satellite', 'Active sessions', 'sessions'],
  ['weather', 'Weather', 'Forecast workflows'],
  ['reception', 'Reception', 'Appointments & reminders'],
  ['post', 'Post Office', 'Email & inbox triage'],
  ['project', 'Project Office', 'Tasks, boards & deadlines'],
  ['board', 'Boardroom', 'Meetings & follow-ups'],
  ['treasury', 'Treasury', 'Invoices & expenses'],
  ['trading', 'Trading Floor', 'Markets & watchlists'],
  ['support', 'Support Centre', 'Tickets & customer care'],
  ['sales', 'Sales Office', 'Leads & contacts'],
  ['recording', 'Recording Studio', 'Podcasts & voice'],
  ['news', 'Newsroom', 'Briefings & monitoring'],
  ['social', 'Social Media Studio', 'Posts & campaigns'],
  ['gym', 'Gym', 'Habits & fitness'],
  ['classroom', 'Classroom', 'Lessons & study plans'],
  ['shopping', 'Shopping Centre', 'Lists & price watches'],
  ['travel', 'Travel Desk', 'Itineraries & bookings'],
  ['archives', 'Archives', 'Documents & memory'],
  ['factory', 'Factory', 'Production pipelines'],
  ['control', 'Control Room', 'Pending human decisions', 'decisions'],
  ['operations', 'Operations', 'Live agent activity', 'sessions'],
  ['automation', 'Automation', 'Jobs & scheduled runs', 'planner'],
  ['kitchen', 'Kitchen', 'Menus & family planning'],
  ['garden', 'Winter Garden', 'A quiet space for ideas'],
]
export const catalogue = plans.map(([id, name, about, source], i) => ({
  id,
  name,
  about,
  source,
  design: id,
  i,
}))
export const templates = {
  'Personal Assistant': ['reception', 'post', 'library', 'home'],
  Developer: ['engineering', 'project', 'servers', 'research'],
  'Small Business': ['sales', 'treasury', 'board', 'support'],
  'Content Creator': ['studio', 'news', 'social', 'research'],
  'Power User': ['operations', 'agents', 'engineering', 'automation'],
  Custom: [],
}
export const themes = ['Original', 'Lagoon', 'Bordeaux', 'Midnight', 'Honey']
export const furniture = ['Original', 'Reading bench', 'Botanicals', 'Dispatch trolley', 'Record player']
export const crew = ['Claw', 'Ant', 'Robot', 'Minimal']
export const feeds = {
  sessions: 'Active sessions',
  planner: 'All schedules',
  decisions: 'Permission pending',
  receipts: 'Delivery receipts',
  faults: 'Recent schedule faults',
  host: 'Host memory',
  disk: 'Disk space',
  watts: 'Wattmeter',
  gateway: 'Gateway health',
}
export const code = (s) => typeof s === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(s)
export const validName = (s) =>
  typeof s === 'string' && s.trim() && s.length <= 42 && !/[\u0000-\u001f<>]/.test(s)
export function exact(obj, keys) {
  return (
    obj &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).every((k) => keys.includes(k)) &&
    keys.every((k) => Object.hasOwn(obj, k))
  )
}
export function extension(x) {
  if (
    !exact(x, ['version', 'id', 'name', 'about', 'design', 'theme', 'furniture', 'source']) ||
    x.version !== 1 ||
    !code(x.id) ||
    !x.id.startsWith('local-') ||
    !validName(x.name) ||
    !validName(x.about) ||
    !catalogue.some((c) => c.id === x.design) ||
    !themes.includes(x.theme) ||
    !furniture.includes(x.furniture) ||
    !(x.source === null || code(x.source))
  )
    throw Error('Invalid blueprint. Check the v1 fields and design.')
  return { ...x, source: x.source ? 'feed:' + x.source : null }
}
export const definition = (id, extra = []) => [...catalogue, ...extra].find((x) => x.id === id)
const uid = () => Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-')
export function room(type, floor = 0, extra = []) {
  const d = definition(type, extra)
  if (!d) throw Error('Unknown room')
  return {
    key: uid(),
    type,
    name: d.name,
    theme: d.theme || themes[0],
    furniture: d.furniture || furniture[0],
    crew: 'Claw',
    floor,
    hidden: false,
    sources: d.source ? [d.source] : [],
  }
}
export function layout(ids, extra = []) {
  return ids.map((type, i) => room(type, Math.floor(i / 4), extra))
}
export function restore(raw) {
  if (
    !exact(raw, ['version', 'extras', 'rooms']) ||
    raw.version !== 1 ||
    !Array.isArray(raw.extras) ||
    raw.extras.length > 60 ||
    !Array.isArray(raw.rooms) ||
    raw.rooms.length > 100
  )
    throw Error('Unknown layout')
  const extras = raw.extras.map(extension),
    keys = new Set()
  if (new Set(extras.map((d) => d.id)).size !== extras.length) throw Error('Duplicate blueprint')
  for (const r of raw.rooms) {
    if (
      !exact(r, ['key', 'type', 'name', 'theme', 'furniture', 'crew', 'floor', 'hidden', 'sources']) ||
      !definition(r.type, extras) ||
      !validName(r.name) ||
      !/^[0-9-]{1,40}$/.test(r.key) ||
      keys.has(r.key) ||
      !Number.isInteger(r.floor) ||
      r.floor < -1 ||
      r.floor > 24 ||
      !themes.includes(r.theme) ||
      !furniture.includes(r.furniture) ||
      !crew.includes(r.crew) ||
      typeof r.hidden !== 'boolean' ||
      !Array.isArray(r.sources) ||
      !r.sources.every(
        (k) =>
          typeof k === 'string' &&
          (Object.hasOwn(feeds, k) || /^(job|agent|feed):[\w.-]{1,96}$/.test(k)),
      )
    )
      throw Error('Invalid room')
    keys.add(r.key)
  }
  return { ...raw, definitions: extras }
}
