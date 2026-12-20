import { nextMonday } from './week-set.mjs'
import { weekdays } from './week.mjs'
import { routine } from './routine.mjs'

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
