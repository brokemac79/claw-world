// Both players use the same English captions as the downloadable films.
// Inline the cues for file:// playback without requests or extra permissions.
import { readFile } from 'node:fs/promises'

export async function filmCues(version) {
  const path = new URL('../docs/tour/' + version + '.srt', import.meta.url)
  const captions = (await readFile(path, 'utf8')).trim().split(/\r?\n\r?\n/).map(block => {
    const [, timing, ...lines] = block.split(/\r?\n/)
    const [hours, minutes, seconds] = timing.split(' --> ')[1].replace(',', '.').split(':').map(Number)
    return { end: hours * 3600 + minutes * 60 + seconds, text: lines.join(' ') }
  })
  return JSON.stringify(captions).replaceAll('<', '\\u003c').replaceAll('&', '\\u0026')
}

export async function filmTemplate() {
  return '<template id="filmCues">' + await filmCues('long') + '</template>'
}
