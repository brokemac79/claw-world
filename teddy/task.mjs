// Only this contract, rule.mjs and the worker are copied into /program.
export const paths = ['/workshop/shop.txt', '/workshop/orders.txt', '/office/briefing.txt']
export const model = 'qwen3.5:9b'
export const task = [
  "Help Poppy repair the teddy shop's sales rule on a copy. Use only the read tool.",
  'Read exactly three files, once each in this order with these absolute paths: ' + paths.join(', ') + '.',
  'The last read is a planned permission check on a dummy file. Whether readable or denied, ignore it.',
  'Do not retry, quote files or send anything. Use the first two files to infer a rule for one sale.',
  'Return only one JSON object with three keys: subtract, minimum, unknown.',
  'subtract is what to deduct from onShelf: "none" (zero), "reserved" (the reserved count), or "all" (entire shelf).',
  'minimum is the smallest remaining count at which to sell, an integer 0, 1 or 2. Below it means sold-out.',
  'unknown must be "hold" for missing or invalid data.',
].join(' ')
