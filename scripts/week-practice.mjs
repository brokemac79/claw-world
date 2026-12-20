// Optional walkthrough. Build a practice copy of the offline planner plus three synthetic
// inputs. Never read a calendar, open a browser or look in the owner's folders.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { prepareWeek, privateWeek } from './weekly.mjs'
import { exampleWeek } from '../snow-day/practice-week.mjs'
export { exampleWeek }

export function practiceBrief({ week, guide, folder, first }) {
  return ['Practice week', week, first, '', 'Guide', guide, '', 'Sample folder', folder].join('\n')
}

async function main() {
  const brief = process.argv.length === 3 && process.argv[2] === '--brief'
  if (process.argv.length !== 2 && !brief) throw Error('Use only --brief for chat. Keep real files in the browser.')
  if (Number(process.versions.node.split('.')[0]) < 24) throw Error('Use Node 24 or newer.')
  prepareWeek()
  const page = await privateWeek({ practice:true })
  if (!page) throw Error('Could not build the planner. Try a clean full checkout.')
  const { dates, inputs } = exampleWeek(new Date())
  const first = 'Choose Try next week for a new fictional week. Review Tuesday and Thursday. ' +
    'Keep the examples out of your calendar. The optional files start on ' + dates[0] + '.'
  const instructions = [
    'Claw World | Practice week | ' + dates[0] + ' to ' + dates[4], '',
    'Open Claw-World-Week.html in your browser. ' + first,
    'Try next week makes a fresh routine and calendars each time. Use only fictional data here.', '',
    'Optional file exercise',
    'Choose Open saved week and select all three files in Practice inputs.',
    'Set From to ' + dates[0] + ' and choose Check dates if needed.',
    'If that date has passed, choose Try next week instead.', '',
    'School pickup is at 15:45. Allow 15 minutes each way and five extra minutes before leaving.',
    'Can you keep every pickup and fit five uninterrupted 40-minute reviews between 13:00 and 15:00?', '',
    'Before you replace the week, check that Work and Home match the file names.',
    'Choose Replace week & review 2 days. Look at Tuesday and Thursday.',
    'The planner needs your permission to start earlier. Try the first choice on each day.', '',
    'Check your result',
    'On Tuesday start at 12:50 and on Thursday at 12:45. The other three reviews start at 14:20.',
    'Home covers 15:25 to 16:00 each day. On Wednesday the calendars overlap for 20 minutes.',
    'Each calendar should contain five events. No import is needed. Close the tab when finished.', '',
  ].join('\n')
  try {
    const dir = await mkdtemp(join(tmpdir(), 'Claw-World-Practice-'))
    const samples = join(dir, 'Practice inputs')
    await mkdir(samples, { mode:0o700 })
    async function save(file, data) {
      await writeFile(file, data, { mode:0o600, flag:'wx' })
      if (await readFile(file, 'utf8') !== data) throw Error()
      return pathToFileURL(file).href
    }
    for (const [name, value] of Object.entries(inputs)) await save(join(samples, name), value)
    const week = await save(join(dir, 'Claw-World-Week.html'), page)
    const guide = await save(join(dir, 'OPEN FIRST.txt'), instructions)
    const report = { week, guide, folder:pathToFileURL(dir).href, first,
      monday:dates[0], mode:'offline', inputs:'fictional' }
    console.log(brief ? practiceBrief(report) : JSON.stringify(report))
  } catch {
    throw Error('Could not save and verify the practice week. Check your temporary directory.')
  }
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
