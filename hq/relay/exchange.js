import { inspectRelay } from './notice.js'

// The only format shared with scripts/relay.mjs. A desk can open an entire
// ordered exchange or append one reply bound to its existing digest.
export const filenames = ['london-1.json', 'tokyo-1.json', 'london-2.json', 'tokyo-2.json']

export async function openExchange(inputs, prior = []) {
  const pending = [...inputs]
  const check = ok => { if (!ok) throw Error('Unrecognised desk files') }
  check(pending.length > 0 && prior.length + pending.length <= filenames.length)
  const ordered = filenames.slice(prior.length, prior.length + pending.length)
    .map(name => pending.find(f => f.name === name))
  // No arbitrary content, filenames or errors are ever used as display strings.
  for (const file of ordered) check(file && file.size > 0 && file.size <= 512)
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const extra = await Promise.all(ordered.map(async file => {
    const buffer = await file.arrayBuffer()
    check(buffer.byteLength === file.size)
    return decoder.decode(buffer)
  }))
  const files = [...prior, ...extra]
  const view = await inspectRelay(files)
  return { files, view }
}

// Take only the reconstructed text. No transferred IDs or hashes, and no
// authority to use other tools, send anything or change the release.
export function opinion(view) {
  if (!view.next) throw Error('Review finished')
  const task = view.next === 'reply'
    ? 'Act as Tokyo reception. Would you accept this notice? Choose one response.'
    : 'Act as the London editor. Choose one replacement notice that addresses Tokyo’s objection.'
  return [
    'Claw World · fictional editorial exercise. Use only this question. No tools, files, actions or sending.',
    view.brief, task,
    ...view.steps.map(s => s.role + ' · v' + s.revision + ' · ' + s.text),
    ...Object.entries(view.options).map(([code, text]) => code + ' — ' + text),
    'Return one listed code and one sentence explaining why. I will make the choice in the showroom.',
  ].join('\n')
}
