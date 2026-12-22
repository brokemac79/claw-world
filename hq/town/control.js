import { ic } from './data.js'

// Configured by the private server for this specific profile, never a visitor.
const origin = TOWN_PRIVATE ? TOWN_CONTROL : ''
export const hasControl = Boolean(origin)
const pages = [
  [
    'Chats',
    [
      ['/chat', 'Chat'],
      ['/sessions', 'Sessions'],
      ['/new', 'New chat'],
      ['/activity', 'Activity'],
      ['/workboard', 'Workboard'],
      ['/projects', 'Projects'],
    ],
  ],
  [
    'Agents and tools',
    [
      ['/automations', 'Automations'],
      ['/settings/agents', 'Agents'],
      ['/settings/channels', 'Channels'],
      ['/skills', 'Skills'],
      ['/plugins', 'Plugins'],
      ['/settings/approvals', 'Approvals'],
    ],
  ],
  [
    'Manage OpenClaw',
    [
      ['/usage', 'Usage'],
      ['/logs', 'Logs'],
      ['/settings/memory', 'Memory'],
      ['/settings/model-providers', 'Models'],
      ['/settings/security', 'Security'],
      ['/settings', 'All settings'],
    ],
  ],
]
const target = {
  scheduler: '/automations',
  mailroom: '/settings/channels',
  comms: '/settings/channels',
  agents: '/settings/agents',
  gateway: '/settings/connection',
  maintenance: '/logs',
  servers: '/systems',
  infrastructure: '/systems',
  power: '/usage',
  storage: '/usage',
  library: '/settings/memory',
  engineering: '/workboard',
  research: '/projects',
  studio: '/skills',
  home: '/automations',
  satellite: '/activity',
  weather: '/automations',
}
function link(path, label, cls = '') {
  if (!origin) return ''
  return `<a class="cw-native ${cls}" href="${origin}${path}" target="_blank" rel="noopener noreferrer" title="${label} in OpenClaw · new tab">${label}${ic('external')}</a>`
}
export function roomLink(room) {
  const path = target[room] || '/chat'
  const label =
    pages.flatMap((x) => x[1]).find((x) => x[0] === path)?.[1] ||
    { '/systems': 'Systems', '/settings/connection': 'Connection' }[path] ||
    'OpenClaw'
  return link(path, label, 'cw-room')
}
export const sessionsLink = () => link('/sessions', 'All sessions', 'cw-sessions')
export function threadLink(row) {
  return /^\/chat\/[a-z0-9][a-z0-9_-]{0,63}(?:\/[0-9a-f]{32})?$/.test(row?.control)
    ? link(row.control, 'Open in OpenClaw', 'cw-thread')
    : link('/sessions', 'Find in Sessions', 'cw-thread')
}
export function controlMenu(modal) {
  if (!origin) return
  modal(
    'OpenClaw',
    `<p>Choose a tool to open in a new tab. OpenClaw uses its own sign-in and permissions.</p>${pages.map(([heading, links]) => `<h3>${heading}</h3><div class="cw-links">${links.map(([path, label]) => link(path, label)).join('')}</div>`).join('')}`,
    'Private HQ',
    'cw-controls',
  )
}
