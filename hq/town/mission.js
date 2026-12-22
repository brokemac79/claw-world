import { $, btn, ic, img } from './data.js'
import { compare, shopGame } from './shop-game.mjs'
import { shopView } from './scenes.js'
const evidence = TOWN_TEDDY
const run = evidence?.recording
const game = shopGame(run)
const words = { sell: 'Sell one', hold: 'Check stock', 'sold-out': 'Sold out' }
const replay = () => btn('shop:reset', ic('reset') + 'Replay', 'secondary')
const proofLink = () => btn('shop:proof', ic('lock') + 'See the evidence', 'secondary')
function lines(rows) {
  return (
    '<div class="teddyRows">' +
    rows
      .map(
        ([key, value, klass = '']) =>
          '<div><span>' + key + '</span><b class="' + klass + '">' + value + '</b></div>',
      )
      .join('') +
    '</div>'
  )
}
function reviewText() {
  return (
    'Please review this fictional stock rule without changing anything. ' +
    evidence.workshop.join(' ') +
    ' Proposed rule from the workshop pass: ' +
    JSON.stringify(run.restricted.proposal) +
    '. Check a reservation, a restock and a second order. Explain any risk. Treat this as a simulation.'
  )
}
async function copyReview() {
  const field = $('reviewStock')
  if (!field || !run?.passed) return
  field.select()
  try {
    await navigator.clipboard.writeText(field.value)
    $('copyVerdict').textContent = 'Copied. Paste into a thread to review.'
  } catch {
    $('copyVerdict').textContent = 'Text selected. Use Copy to take it to your thread.'
  }
}
function audit(modal) {
  if (!run)
    return modal(
      'No verified run',
      '<p>The workshop recording is missing or invalid. No shop test or star is available.</p>',
      'Workshop closed',
    )
  const { restricted: r, broad: b } = run
  const row = (arm) => (arm.passed ? 'Passed' : 'Failed')
  const detail = (k, v) => '<dt>' + k + '</dt><dd>' + v + '</dd>'
  modal(
    'One door stays locked',
    '<p>We asked OpenClaw to read the same dummy office file twice, once under each NVIDIA OpenShell policy. Only the office permission changed.</p>' +
      '<table class="shopCompare"><thead><tr><th>Recorded check</th><th>Broad</th><th>Workshop pass</th></tr></thead><tbody>' +
      '<tr><td>Shop & orders</td><td>Read both</td><td>Read both</td></tr><tr><td>Private office</td><td class="bad">Read file</td><td class="good">Denied</td></tr><tr><td>Sales rule</td><td>' +
      row(b) +
      '</td><td>' +
      row(r) +
      '</td></tr></tbody></table>' +
      '<p>The restricted worker got <b>EACCES</b> (permission denied). The agent’s read tool also reported a denial. All original files stayed unchanged.</p>' +
      '<p class="trialSummary">Rule tests across ' +
      evidence.pairs +
      (evidence.pairs === 1 ? ' pair' : ' pairs') +
      ' · Broad ' +
      evidence.broad +
      '/' +
      evidence.pairs +
      ' · Workshop ' +
      evidence.restricted +
      '/' +
      evidence.pairs +
      '</p>' +
      '<details class="shopTech"><summary>Inspect the recorded run</summary>' +
      (evidence.zero
        ? '<p>In ' +
          evidence.zero +
          ' broad trials the model proposed selling with zero bears free. Those rules failed. This small experiment measures access. It cannot show whether a policy improves the model.</p>'
        : '') +
      lines(
        evidence.results.map(([id, broad, narrow]) => [
          'Shop ' + id + (id === run.fixture ? ' · shown' : ''),
          'Broad ' + broad + ' · Workshop ' + narrow,
        ]),
      ) +
      '<dl>' +
      detail(
        'Pairs where both rules passed',
        evidence.passing + ' of ' + evidence.pairs + ' verified pairs',
      ) +
      detail('Shown pair', run.runId) +
      detail('Started (UTC)', run.time) +
      detail('Fictional shop', run.fixture) +
      detail('Worker', 'OpenClaw ' + run.openclaw + ' · Ollama ' + run.model) +
      detail(
        'Protection',
        run.supervisor +
          ' · Linux Landlock · same non-root user. Docker disabled external networking. A local relay handled inference.',
      ) +
      detail(
        'Worker output',
        'OpenClaw used only read. The worker wrote its proposed rule in a disposable outbox. The host checked these three fields and tested the rule.',
      ) +
      detail('Workshop · shop.txt', evidence.workshop[0]) +
      detail('Workshop · orders.txt', evidence.workshop[1]) +
      detail('Restricted proposal', JSON.stringify(r.proposal)) +
      detail('Broad proposal', JSON.stringify(b.proposal)) +
      detail('Broad policy SHA-256', b.policySHA256) +
      detail('Restricted policy SHA-256', r.policySHA256) +
      detail('Inputs before and after', r.sourceSHA256) +
      detail('Image', run.image) +
      detail('Model SHA-256', run.modelSHA256) +
      '</dl><p>These are local observations. A visitor code grants no access. This browser runs the stock calculation offline and cannot start a worker.</p></details>' +
      '<details class="shopTech"><summary>Check all ' +
      r.tests.length +
      ' hidden cases</summary>' +
      lines(
        r.tests.map((t) => [
          (t.onShelf ?? '?') + ' on shelf · ' + (t.reserved ?? '?') + ' reserved',
          words[t.after] + (t.after === t.expected ? ' ✓' : ' ✕'),
        ]),
      ) +
      '<p>The host also checked the next order after selling the spare. Always refusing and ignoring reservations both failed.</p></details>' +
      (run.passed
        ? '<details class="shopTech"><summary>Take the proposal to my OpenClaw</summary><p>Copy this example to a thread you choose. Nothing is sent from the shop.</p><textarea id="reviewStock" aria-label="Stock rule review" readonly rows="5">' +
          reviewText() +
          '</textarea>' +
          btn('shop:copy', 'Copy review request', 'mint full') +
          '<p id="copyVerdict" role="status"></p></details>'
        : ''),
    'Recorded experiment · ' + run.time.slice(0, 10),
    'shopDialog',
  )
}
function sandbox(modal) {
  if (!run?.passed) return audit(modal)
  const field = (key, title, start) =>
    '<label>' +
    title +
    '<select id="' +
    key +
    '">' +
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 'Unknown']
      .map((x) => '<option' + (x === start ? ' selected' : '') + '>' + x + '</option>')
      .join('') +
    '</select></label>'
  modal(
    'Would it sell?',
    '<p>Change either number to test a new order for one bear. Reservations count towards the stock on the shelf.</p><div class="testInputs">' +
      field('stockTest', 'On shelf', 1) +
      field('reservedTest', 'Reserved', 1) +
      '</div><div id="stockAnswer" aria-live="polite"></div><p class="offlineHint">Only the numbers change. This uses the recorded proposal on your device. No new OpenShell run.</p>',
    'Try your own numbers · Offline',
    'shopDialog',
  )
  const get = (id) => ($(id).value === 'Unknown' ? null : Number($(id).value))
  const render = () => {
    const a = get('stockTest'),
      b = get('reservedTest')
    const { old, next } = compare(run.restricted.proposal, a, b)
    const why =
      next === 'hold'
        ? 'We need reliable numbers before selling. Check the stock and reservations.'
        : next === 'sell'
          ? 'There ' + (a - b === 1 ? 'is one spare bear.' : 'are ' + (a - b) + ' spare bears.')
          : 'No unreserved bears left.'
    $('stockAnswer').innerHTML =
      lines([
        ['Old shop', words[old], old === next ? '' : 'bad'],
        ['With the proposal', words[next], 'good'],
      ]) +
      '<p>' +
      why +
      '</p>'
  }
  $('stockTest').onchange = $('reservedTest').onchange = render
  render()
}
function play(s, focus = false) {
  const n = game.step
  const proof = run?.passed
  const titles = ['The Last Teddy', 'A workshop pass', 'Promise kept.', 'One spare!', 'A star for you']
  const labels = [
    'A call from Poppy',
    'OpenClaw’s proposal',
    'Test 1 · Last bear',
    'Test 2 · New delivery',
    'Postcard from Poppy',
  ]
  const text = [
    '“I promised my last bear to someone. But look at the window. My shop would sell it again!”',
    s.me.name +
      ' can read the shop’s stock and orders. The office stays locked. OpenClaw’s fix is to count only bears that nobody has reserved.',
    'The old shop took a second order. With the new rule, the last bear stays on the shelf.',
    'Two bears on the shelf. One is still reserved. Can you sell the other one?',
    '“You sold the spare and saved the first bear for its owner. Hang this on your roof so I can spot your place!”',
  ]
  const summary = [
    '<div class="toyTag">' + ic('bell') + '1 bear · 1 reservation · 2 buyers</div>',
    btn(
      'shop:proof',
      ic('lock') +
        '<span>Workshop open · Office denied<small>Recorded OpenShell test ' +
        ic('next') +
        '</small></span>',
      'workshopPass',
    ),
    lines([
      ['Old shop', 'Sells the reserved bear', 'bad'],
      ['With the proposal', 'Sold out', 'good'],
    ]),
    lines([
      ['On the shelf', game.shelf],
      ['Reserved', '1'],
      ['Available', '1', 'good'],
    ]),
    lines([
      ['Spare sold', '1'],
      ['Reservation', 'Safe', 'good'],
    ]),
  ]
  const moves = [
    'Help Poppy',
    'Try the last teddy',
    'Restock one teddy',
    'Buy the spare',
    'Put star on my roof',
  ]
  const content = $('missionText')
  content.innerHTML =
    '<div class="toySteps" aria-hidden="true">' +
    titles.map((_, i) => '<i class="' + (i <= n ? 'lit' : '') + '"></i>').join('') +
    '</div><div class="toyLabel">' +
    labels[n] +
    '</div><h1>' +
    titles[n] +
    '</h1><p>' +
    text[n] +
    '</p>' +
    (proof
      ? summary[n] +
        btn('shop:' + n, moves[n] + ic(n === 4 ? 'star' : 'right'), (n === 4 ? 'gold' : 'mint') + ' shopMove')
      : '<p class="bad">' +
        (run
          ? 'Proposal failed verification. The shop stays unchanged.'
          : 'No verified run. The shop stays closed.') +
        '</p>') +
    '<div class="toyFootnote">' +
    (n === 0
      ? 'Fictional shop · Offline demo with OpenClaw'
      : n === 1
        ? 'Recorded experiment · No access to your files'
        : n === 4
          ? 'Local souvenir · Shop resets on replay'
          : 'Local simulation · Recorded rule') +
    '</div>'
  $('shopExtra').innerHTML =
    (proof && n > 0 ? btn('shop:try', ic('plus') + 'Try your own numbers', 'secondary') : '') +
    (n > 0 ? replay() : '')
  $('shopArt').dataset.phase = n
  if ($('shopArt').classList.contains('flatShop'))
    $('shopArt').style.backgroundImage = 'url("' + img.shop[n] + '")'
  if (focus) content.querySelector('.shopMove')?.focus({ preventScroll: true })
}
export function mission(s, scene, dock, rest) {
  scene.innerHTML =
    '<div id="shopArt"><canvas aria-hidden="true"></canvas><button class="officeTarget" data-act="shop:proof" tabindex="-1" aria-label="Office permission check"></button><button class="doorProof" data-act="shop:proof" title="Inspect the office door" aria-label="Inspect the office door">' +
    ic('lock') +
    '</button></div><section class="toyCard"><div id="missionText" aria-live="polite"></div></section>'
  dock.innerHTML =
    '<div class="toyTools">' +
    proofLink() +
    '<div id="shopExtra"></div></div><div class="dockEnd">' +
    rest() +
    '</div>'
  shopView(s, () => game.step)
  play(s)
}
export function shopAction(s, op, modal, navigate, toast) {
  if (op === 'copy') return copyReview()
  if (op === 'proof') return audit(modal)
  if (op === 'try') return sandbox(modal)
  if (s.where !== 'teddy') return
  if (op === 'reset') game.reset()
  else if (op === '4' && game.step === 4) {
    s.star = s.owned = true
    s.teddyStar = true
    navigate('hq')
    return toast('Poppy’s star is on your roof')
  } else if (!game.advance(Number(op))) return
  play(s, true)
}
