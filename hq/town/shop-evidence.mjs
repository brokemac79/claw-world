import { readFileSync } from 'node:fs'
import { workshop } from '../../teddy/workshop.mjs'
import { verifyReceipt } from '../../teddy/evidence.mjs'

// One explicitly chosen recording. Never silently switch to another run after a failure.
export function shopEvidence(input) {
  try {
    const session =
      input === undefined
        ? JSON.parse(readFileSync(new URL('../../teddy/recording.json', import.meta.url), 'utf8'))
        : input
    const { schema, featured, trials } = session
    if (schema !== 1 || !Array.isArray(trials) || !trials.length || trials.length > 9) return null
    const ids = new Set(),
      fixtures = new Set()
    const verified = trials.map((r) => {
      verifyReceipt(r)
      if (
        ids.has(r.runId) ||
        fixtures.has(r.fixture) ||
        r.image !== trials[0].image ||
        r.modelSHA256 !== trials[0].modelSHA256
      )
        throw Error('Mismatched trial set')
      ids.add(r.runId)
      fixtures.add(r.fixture)
      return r
    })
    const recording = verified.find((r) => r.fixture === featured)
    if (!recording) return null
    return {
      recording,
      workshop: workshop(recording.fixture).slice(0, 2),
      results: verified.map((r) => [r.fixture, r.broad.passed ? '✓' : '✕', r.restricted.passed ? '✓' : '✕']),
      pairs: verified.length,
      passing: verified.filter((r) => r.passed).length,
      restricted: verified.filter((r) => r.restricted.passed).length,
      broad: verified.filter((r) => r.broad.passed).length,
      zero: verified.filter((r) => r.broad.proposal.minimum === 0).length,
    }
  } catch {
    return null
  }
}
