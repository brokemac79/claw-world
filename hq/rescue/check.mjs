// This verifier has no CLI, filesystem paths, environment or network. The
// acceptance sample is independent of both the manifest and the assembler.
import { createHash } from 'node:crypto'

const approved = Buffer.from('Claw Desk 1.8\n変更点: Calendar sync\nRollback: 1.7\n', 'utf8')
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')

export function verify(bundle, receipt) {
  const build = bundle.equals(approved)
  const delivered = build && !!receipt && receipt.equals(approved)
  return {
    build: build ? 'passed' : 'failed',
    tokyo: delivered ? 'received' : 'not-delivered',
    expectedSHA256: sha(approved),
    bundleSHA256: sha(bundle),
    inboxSHA256: receipt ? sha(receipt) : null,
  }
}
