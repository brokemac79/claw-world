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

const validPlot = plot => typeof plot==='string' && /^[a-zA-Z0-9_-]{1,32}$/.test(plot)

// Answer only for the visitor's current destination. The hidden postage record
// must not link a withdrawn card to a new public plot after relisting.
export async function postage({first,guard,params,active,domain,domainArgs,owner,account,now}, plot) {
  if (!validPlot(plot)) fail(400,'Choose a building.')
  const cutoff=now-30*day
  const row=await first(`SELECT
    EXISTS(SELECT 1 FROM postcards WHERE recipient=o.owner AND sender IN (SELECT owner FROM owners WHERE coalesce(account,owner)=?) AND posted>?) AS sent,
    (SELECT COUNT(*) FROM postage WHERE sender IN (SELECT owner FROM owners WHERE coalesce(account,owner)=?) AND posted>?) AS used
    FROM owners o WHERE o.plot=? AND coalesce(o.account,o.owner)<>? AND o.accepts=1 AND ${active} AND ${domain}
    AND EXISTS (SELECT 1 FROM owners WHERE owner=? AND ${guard} AND ${active})`,
    account,now-day,account,now-day,plot,account,cutoff,...domainArgs,owner,...params,cutoff)
  return {status:row?.sent?'sent':!row?'unavailable':row.used>=6?'limit':'ready'}
}

export async function postCard({first,guard,params,active,domain,domainArgs,owner,account,key,now}, {plot,design}) {
  if (!validPlot(plot) ||
      !Number.isInteger(design) || design<0 || design>=designs.length) fail(400,'Choose a building and a printed design.')
  const cutoff = now-30*day
  // A single guarded write checks both listings and the current session at send
  // time. Keep the cooldown even after dismissal. No client-supplied sender.
  const saved = await first(`INSERT INTO postcards(id,sender,recipient,design,posted)
    SELECT ?,?,o.owner,?,? FROM owners o
    WHERE o.plot=? AND coalesce(o.account,o.owner)<>? AND o.accepts=1 AND ${active} AND ${domain}
    AND EXISTS (SELECT 1 FROM owners WHERE owner=? AND ${guard} AND ${active})
    AND NOT EXISTS (SELECT 1 FROM postage WHERE recipient=o.owner AND sender IN (SELECT owner FROM owners WHERE coalesce(account,owner)=?) AND posted>?)
    AND (SELECT COUNT(*) FROM postage WHERE sender IN (SELECT owner FROM owners WHERE coalesce(account,owner)=?) AND posted>?)<6
    AND (SELECT COUNT(*) FROM postcards WHERE recipient=o.owner AND dismissed=0 AND posted>?)<12
    RETURNING id`,
    key().slice(0,22),owner,design,now,plot,account,cutoff,...domainArgs,
    owner,...params,cutoff,account,now-day,account,now-day,now-7*day)
  if (!saved) fail(409,'No card sent. Check the listings, reception capacity and daily limits.')
}
