import { sun, clamp } from '../../world/client/atlas.js'
import { geoDistance } from '../../world/client/geo.js'

const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const wrap = (degrees) => (((degrees + 180) % 360) + 360) % 360 - 180

// Turn first, then descend. All values are reversible and independent of frame rate.
export function approach([lon, lat], [toLon, toLat], progress) {
  const turn = ease(progress / 0.62)
  return {
    lon: wrap(lon + wrap(toLon - lon) * turn),
    lat: lat + (toLat - lat) * turn,
    zoom: ease((progress - 0.18) / 0.62),
    centre: ease(progress / 0.63),
    labels: 1 - ease(progress / 0.18),
    blend: ease((progress - 0.59) / 0.29),
    arrival: ease((progress - 0.6) / 0.4),
  }
}

const clocks = new Map()
export function cityLight(location, zone, time) {
  if (!clocks.has(zone)) {
    clocks.set(zone, new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' }))
  }
  return { day: geoDistance(location, sun(time)) < Math.PI / 2, clock: clocks.get(zone).format(time) }
}
