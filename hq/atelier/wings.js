// Each wing fits the original four stepping slabs. Empty slots get real glass,
// not invented rooms. Oversized floors continue in another wing at the same level.
const widths = [4, 4, 3, 2]
const classicSlots = [
  [0, 2, 5, 7],
  [0, 1, 2, 3, 4, 5, 6, 7],
  [0, 2, 4],
  [0, 3],
]
export function wings(rooms) {
  const groups = new Map()
  for (const r of rooms) {
    if (r.hidden) continue
    const slab = (r.floor + 1) % 4,
      group = Math.floor((r.floor + 1) / 4)
    if (!groups.has(group)) groups.set(group, [[], [], [], []])
    groups.get(group)[slab].push(r)
  }
  const result = []
  for (const [group, levels] of [...groups].sort(([a], [b]) => a - b)) {
    const count = Math.max(...levels.map((list, i) => Math.ceil(list.length / (2 * widths[i]))))
    for (let n = 0; n < count; n++) {
      const decks = [],
        letters = []
      const faces = levels.map((list, i) => {
        const w = widths[i],
          slice = list.slice(n * 2 * w, (n + 1) * 2 * w)
        const floor = 4 * group + i - 1
        const letter = ['B', 'G', '1', 'R'][floor + 1] || String(floor)
        const title =
          ['Basement', 'Headquarters', 'First floor', 'Rooftop'][floor + 1] || 'Floor ' + floor
        letters.push(slice.length ? letter : '')
        if (slice.length) decks.unshift({ floor, letter, title, rooms: slice })
        const slots = Array(w * 2).fill(null)
        slice.forEach((r, k) => {
          const j =
            slice.length === classicSlots[i].length
              ? classicSlots[i][k]
              : slice.length === 1
                ? w - 1
                : Math.round((k * (slots.length - 1)) / (slice.length - 1))
          slots[j] = r.key
        })
        return [slots.slice(0, w), slots.slice(w)]
      })
      result.push({ decks, letters, faces })
    }
  }
  return result
}
