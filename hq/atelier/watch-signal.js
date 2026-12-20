export function readSignal(value) {
  const match = typeof value === 'string' && value.length < 70 &&
    /^claw-world:watch:(minimal|files|folder):(starting|control|observed|verified|failed):([RD]{0,4})$/.exec(value)
  if (!match) return
  const [,scope,stage,marks] = match
  if (stage === 'verified' && marks !== ({minimal:'RDRD',files:'RRRD',folder:'RRRR'})[scope]) return
  if (stage === 'observed' ? !marks : stage !== 'verified' && marks) return
  return {scope,stage,marks}
}
