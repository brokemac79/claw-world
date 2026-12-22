// A code has a design, not an identity. Multiple greetings from one design
// should use one plot. Keep two sample neighbours, including the welcome host.
export function residents(people, city, area) {
  const here = people.filter((p) => p.city === city && p.area === area && !p.removed)
  const sample = here.filter((p) => !p.code)
  const added = []
  for (const p of here.toReversed()) {
    if (p.code && !added.some((q) => q.design === p.design)) added.push(p)
    if (added.length === 2) break
  }
  return [...sample.slice(0, 4 - added.length), ...added]
}
