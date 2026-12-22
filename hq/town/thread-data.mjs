// Server only. Project decoded gateway results, never the surrounding RPC or CLI output.
// Keys and session IDs are routing data, not labels or authorisation. Keep BOTH off the wire.
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)

function page(result, field) {
  if (!record(result) || result.error != null || (result.ok !== undefined && result.ok !== true) ||
      result.stale || result.rowsUnchanged || result.rowsDelta || result.kind === 'delta' || result.kind === 'reset' ||
      !Array.isArray(result[field]) || result[field].length > 1000) return []
  return result[field]
}

// Zero denotes an unavailable clock, never the time of this read.
function epoch(value) {
  return Number.isSafeInteger(value) && value > 0 && value <= 8640000000000000 ? value : 0
}

// Redact the entire field: values can be quoted, multiline, split across blocks or
// longer than the output limit. This is defence in depth, not a guarantee of anonymity.
function credential(s) {
  return /(?:password|passwd|pwd|passphrase|secret|token|api[ _-]?key|access[ _-]?key|authorization|cookie|private[ _-]?key)["']?\s*[:=]/i.test(s) ||
    /\bbearer[\s:=]+\S+|\bbasic\s+[a-z0-9+/]{12,}={0,2}|-----BEGIN [A-Z ]*PRIVATE KEY-----|:\/\/[^/\s@]+:[^/\s@]*@/i.test(s) ||
    /\b(?:sk-(?:proj-|ant-)?|gh[pousr]_|github_pat_|xox[baprs]-|AIza|AKIA|ASIA)[a-z0-9_-]{8,}/i.test(s) ||
    /\beyJ[\w-]+\.[\w-]+\.[\w-]+|\b\d{6,12}:[\w-]{30,}/.test(s)
}

function clean(value) {
  if (typeof value !== 'string' || value.length > 65536) return ''
  return value.replace(/\r\n?/g, '\n').replace(/[\p{Cf}\p{Cs}\x00-\x08\x0b-\x1f\x7f-\x9f]/gu, '').trim()
}

function plain(s) {
  if (!s || /^[ \t]*(?:System:|Delivery:|Reasoning:|\[(?:Subagent Context|OpenClaw conversation info:|user sender=))/im.test(s) ||
      /\[message_id:|<|⟦openclaw:|OPENCLAW_INTERNAL_CONTEXT|OpenClaw runtime context:|untrusted metadata/i.test(s) ||
      /!\[|\]\s*\(|\[\[|(?:javascript|data):\S|MEDIA:|\[media attached/i.test(s)) return ''
  return credential(s) ? '[redacted]' : s
}

function shorten(out, limit) {
  if (out.length <= limit) return out
  return out.slice(0, limit - 1).replace(/[\uD800-\uDBFF]$/, '') + '…'
}

function threadTitle(row) {
  for (const field of [row.label, row.autoLabel, row.displayName, row.derivedTitle]) {
    const title = plain(clean(field)).replace(/\s+/g, ' ')
    if (!title) continue
    const lower = title.toLowerCase()
    if ([row.key, row.sessionId].some(id => id && (lower === id.toLowerCase() ||
        (id.length >= 8 && lower.includes(id.toLowerCase()))))) continue
    return shorten(title, 96)
  }
  return 'Untitled thread'
}

// SessionRunStatus, not the free-text agentStatus note, last error, age or message preview.
function runStatus({ status, hasActiveRun, permissionModePending, waitingForBackgroundProcess, yieldWaitReasons }) {
  if ([hasActiveRun, permissionModePending, waitingForBackgroundProcess]
    .some(v => v !== undefined && typeof v !== 'boolean')) return 'unknown'
  if (yieldWaitReasons !== undefined && (!Array.isArray(yieldWaitReasons) ||
      !yieldWaitReasons.length || yieldWaitReasons.length > 3 ||
      !yieldWaitReasons.every(v => ['children', 'background-command', 'message'].includes(v)))) return 'unknown'
  const waiting = permissionModePending || waitingForBackgroundProcess || yieldWaitReasons?.length
  if (status === 'queued') return 'waiting'
  if (status === 'running' && hasActiveRun === false) return 'unknown'
  if (status === undefined || status === 'running') {
    if (waiting) return 'waiting'
    if (hasActiveRun || status === 'running') return 'active'
    return hasActiveRun === false ? 'idle' : 'unknown'
  }
  if (hasActiveRun || waiting) return 'unknown'
  if (status === 'done') return 'finished'
  if (['failed', 'interrupted', 'killed', 'timeout'].includes(status)) return 'failed'
  return status === 'idle' ? 'idle' : 'unknown'
}

// A deliberately narrow subset of chat.send keys and file-safe session IDs.
// Never repair a malformed address, or choose between two owners of the same key.
function validKey(key) {
  return typeof key === 'string' && key.length <= 512 && /^[a-z0-9][a-z0-9._+@:-]*$/i.test(key) &&
    !key.includes('..') && !key.includes('::') && !key.endsWith(':') &&
    (!/^agent:/i.test(key) || /^agent:[a-z0-9][a-z0-9_-]{0,63}:/i.test(key))
}

export function threadRows(result) {
  const rows = new Map()
  for (const row of page(result, 'sessions')) {
    if (!record(row) || !validKey(row.key)) continue
    const { key, sessionId, agentId } = row
    const address = key.toLowerCase()
    const duplicate = rows.has(address)
    rows.set(address, null)
    if (duplicate || row.incognito || row.hidden || row.visibility === 'hidden' ||
        /^agent:[^:]+:(dashboard|subagent|internal-session-effects):incognito-/.test(address)) continue
    if (sessionId !== undefined && (typeof sessionId !== 'string' ||
        !/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(sessionId))) continue
    const owner = /^agent:([^:]+):/.exec(address)?.[1]
    if (agentId !== undefined && (typeof agentId !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(agentId) ||
        (owner && owner !== agentId.toLowerCase()))) continue
    const agent = agentId ?? owner ?? 'unknown'
    const title = threadTitle(row)
    rows.set(address, { key, sessionId: sessionId ?? null, title, agent: credential(agent) ? '[redacted]' : agent,
      status: runStatus(row), updatedAt: epoch(row.updatedAt) })
  }
  return [...rows.values()].filter(Boolean)
}

function displayFlags(item) {
  return record(item) && (item.display === undefined || item.display === true) &&
    (item.visible === undefined || item.visible === true) && !item.hidden && !item.internal &&
    !item.isHidden && !item.thinking && !item.reasoning && !item.openclawFallback &&
     (item.visibility === undefined || item.visibility === 'visible') &&
    (item.phase === undefined || ['commentary', 'final_answer'].includes(item.phase)) &&
    (item.channel === undefined || ['commentary', 'final'].includes(item.channel)) &&
    (item.provenance === undefined || item.provenance?.kind === 'external_user') &&
    !['toolCallId', 'tool_call_id', 'toolUseId', 'tool_use_id', 'toolName', 'tool_name',
      'tool_calls', 'function_call', 'customType'].some(k => Object.hasOwn(item, k))
}

function visible(item) {
  return displayFlags(item) &&
    (item.__openclaw === undefined || displayFlags(item.__openclaw)) &&
    (item.metadata === undefined || displayFlags(item.metadata))
}

function messageText(message) {
  const { content, role } = message
  // A non-text content array must never fall back to a parallel raw transcript.
  if (content === undefined) return message.text
  if (typeof content === 'string') return content
  if (!Array.isArray(content) || content.length > 256) return ''
  let body = ''
  for (const part of content) {
    if (!visible(part) || (part.type !== 'text' && part.type !== 'input_text' &&
        !(role === 'assistant' && part.type === 'output_text'))) continue
    if (typeof part.text !== 'string' || part.text.length + body.length > 65536) return ''
    body += part.text
  }
  return body
}

function displayText(raw) {
  // Only peel complete, fenced inbound metadata. Reject unrecognised or broken envelopes.
  const body = clean(raw)
    .replace(/^[^\n]{1,80} ⟦openclaw:ctx⟧\n```json\n[^`]*\n```$/gm, '')
    .replace(/^\[\[reply_to_(?:current|[a-z0-9_-]+)\]\]/i, '').trim()
  return /^(?:NO_REPLY|HEARTBEAT_OK)$/i.test(body) ? '' : shorten(plain(body), 4000)
}

// chat.history.messages is already in transcript order. Do not reorder timestamp
// ties, infer a role from a block, or read tool activity / in-flight or pending inputs.
export function transcript(result) {
  const messages = page(result, 'messages')
  const out = []
  for (let i = messages.length - 1; i >= 0 && out.length < 100; i--) {
    const m = messages[i]
    if (!visible(m) || (m.role !== 'assistant' && m.role !== 'user') ||
        (m.type !== undefined && m.type !== 'message')) continue
    const text = displayText(messageText(m))
    if (text) out.push({ role: m.role, text, at: epoch(m.timestamp) })
  }
  return out.reverse()
}
