// Optional walkthrough. Build the ordinary offline planner plus three synthetic
// inputs. Never read a calendar, open a browser or look in the owner's folders.
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { prepareWeek, privateWeek } from './weekly.mjs'
import { nextMonday } from '../snow-day/week-set.mjs'
import { weekdays } from '../snow-day/week.mjs'
import { routine } from '../snow-day/routine.mjs'

function calendar(role, dates, ranges) {
  // Floating local times match the planner. UTC would move the appointments
  // to a different part of the day for someone outside the UK.
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Claw World//Practice//EN']
  for (const [day, start, end] of ranges) {
    const date = dates[day].replaceAll('-', '')
    lines.push('BEGIN:VEVENT', 'UID:practice-' + role + '-' + date + '@example.invalid',
      'DTSTAMP:20261220T000000Z', 'SUMMARY:Fictional ' + role + ' practice only',
      'DTSTART:' + date + 'T' + start + '00', 'DTEND:' + date + 'T' + end + '00', 'END:VEVENT')
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n')
}

export function exampleWeek(now) {
  const pad = n => String(n).padStart(2, '0')
  const today = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-')
  const dates = weekdays(nextMonday(today))
  const pattern = routine({ earliest:780, deadline:900, walk:15, buffer:5, length:40 },
    dates, Array(5).fill(945))
  return {
    dates,
    inputs: {
      'Practice-routine.json': JSON.stringify(pattern) + '\n',
      'Practice-work.ics': calendar('Work', dates, [[1, '1330', '1440'], [2, '1300', '1330']]),
      'Practice-home.ics': calendar('Home', dates, [[3, '1325', '1445'], [2, '1310', '1340']]),
    },
  }
}

async function main() {
  if (process.argv.length !== 2) throw Error('Practice takes no arguments. Keep real files in the browser.')
  if (Number(process.versions.node.split('.')[0]) < 24) throw Error('Use Node 24 or newer.')
  prepareWeek()
  const page = await privateWeek()
  if (!page) throw Error('Could not build the planner. Try a clean full checkout.')
  const { dates, inputs } = exampleWeek(new Date())
  const first = 'Choose Open saved week and select all three files inside Practice inputs. ' +
    'Check that the week starts on ' + dates[0] + '. Keep these fictional files out of your calendar.'
  const instructions = [
    'Claw World | Practice week | ' + dates[0] + ' to ' + dates[4], '',
    'Open Claw-World-Week.html in your browser. ' + first,
    'If the start date differs, set From to ' + dates[0] + ' and choose Check dates.',
    'If that date has passed, run npm run --silent week:practice again in the source folder.', '',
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
    console.log(JSON.stringify({ week, guide, folder:pathToFileURL(dir).href, first,
      monday:dates[0], mode:'offline', inputs:'fictional' }))
  } catch {
    throw Error('Could not save and verify the practice week. Check your temporary directory.')
  }
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
