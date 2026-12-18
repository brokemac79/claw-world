import {fail} from './operations.mjs'
import {designs} from '../client/street-life.js'
const day = 86400000

// Only the current owner sees their tray. Re-read the sender's public projection
// so hidden, expired and suspended plots can never appear in an old card.
export async function inbox(all, owner, now, active, domain, domainArgs) {
  return all(`SELECT c.id,c.design,o.plot,o.alias,o.city,o.style,o.tint FROM postcards c JOIN
    (SELECT owner,plot,alias,city,style,tint FROM owners WHERE ${active} AND ${domain}) o
    ON o.owner=c.sender WHERE c.recipient=? AND c.dismissed=0 AND c.posted>? AND c.posted<=?
    ORDER BY c.posted DESC,c.id LIMIT 12`,
    now-30*day, ...domainArgs, owner, now-7*day, now)
}

export async function postCard({first,guard,params,active,domain,domainArgs,owner,key,now}, {plot,design}) {
  if (typeof plot!=='string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(plot) ||
      !Number.isInteger(design) || design<0 || design>=designs.length) fail(400,'Choose a building and a printed design.')
  const cutoff = now-30*day
  // A single guarded write checks both listings and the current session at send
  // time. Keep the cooldown even after dismissal. No client-supplied sender.
  const saved = await first(`INSERT INTO postcards(id,sender,recipient,design,posted)
    SELECT ?,?,o.owner,?,? FROM owners o
    WHERE o.plot=? AND o.owner<>? AND o.accepts=1 AND ${active} AND ${domain}
    AND EXISTS (SELECT 1 FROM owners WHERE owner=? AND ${guard} AND ${active})
    AND NOT EXISTS (SELECT 1 FROM postage WHERE recipient=o.owner AND sender=? AND posted>?)
    AND (SELECT COUNT(*) FROM postage WHERE sender=? AND posted>?)<6
    AND (SELECT COUNT(*) FROM postcards WHERE recipient=o.owner AND dismissed=0 AND posted>?)<12
    RETURNING id`,
    key().slice(0,22),owner,design,now,plot,owner,cutoff,...domainArgs,
    owner,...params,cutoff,owner,now-day,owner,now-day,now-7*day)
  if (!saved) fail(409,'No card sent. Check the listings, reception capacity and daily limits.')
}
