-- Only on an offline, disposable restore. Never run on a serving database.
-- Preserve identity, designs and moderation; require fresh login and publication.
DELETE FROM sessions;
DELETE FROM flows;
DELETE FROM limits;
DELETE FROM postcards;
DELETE FROM postage;
DELETE FROM owners WHERE expires IS NOT NULL;
UPDATE owners SET plot=lower(hex(randomblob(12))), listed=0, listingConsent=NULL, slot=NULL,
  beacon=NULL, signalConsent=NULL, lastBeat=NULL, paused=0, simulated=0, code=NULL, deadline=NULL,
  hours=24, schedule=24, sharing='[]', highlights=NULL, accepts=0, opened=NULL;
DELETE FROM reports WHERE filed <= (unixepoch()-2592000)*1000;
DELETE FROM wire;
