ALTER TABLE owners ADD COLUMN opened INTEGER;
--> statement-breakpoint
ALTER TABLE owners ADD COLUMN accepts INTEGER NOT NULL DEFAULT 0 CHECK(accepts IN (0,1));
--> statement-breakpoint
CREATE TABLE postcards (
  id TEXT PRIMARY KEY,
  sender TEXT NOT NULL REFERENCES owners(owner) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES owners(owner) ON DELETE CASCADE,
  design INTEGER NOT NULL CHECK(design BETWEEN 0 AND 3),
  posted INTEGER NOT NULL,
  dismissed INTEGER NOT NULL DEFAULT 0 CHECK(dismissed IN (0,1)),
  CHECK(sender<>recipient)
);
--> statement-breakpoint
CREATE INDEX postcards_in ON postcards(recipient,posted);
--> statement-breakpoint
CREATE INDEX postcards_out ON postcards(sender,posted);
--> statement-breakpoint
CREATE INDEX postcards_expiry ON postcards(posted);
--> statement-breakpoint
-- Closing a lobby or hiding an HQ clears its cards, without letting a
-- sender evade the daily limit by relisting. No design or public plot ID.
CREATE TABLE postage (
  sender TEXT NOT NULL REFERENCES owners(owner) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES owners(owner) ON DELETE CASCADE,
  posted INTEGER NOT NULL,
  PRIMARY KEY(sender, recipient)
);
--> statement-breakpoint
CREATE INDEX postage_expiry ON postage(posted);
--> statement-breakpoint
CREATE TRIGGER postage_record AFTER INSERT ON postcards
BEGIN
  INSERT INTO postage VALUES(NEW.sender,NEW.recipient,NEW.posted)
    ON CONFLICT(sender,recipient) DO UPDATE SET posted=excluded.posted;
END;
--> statement-breakpoint
CREATE TRIGGER postcards_withdraw AFTER UPDATE OF listed,accepts,plot,suspended ON owners
WHEN NEW.listed=0 OR NEW.suspended=1 OR NEW.plot<>OLD.plot OR NEW.accepts<OLD.accepts
BEGIN
  DELETE FROM postcards WHERE recipient=OLD.owner OR
    (sender=OLD.owner AND (NEW.listed=0 OR NEW.suspended=1 OR NEW.plot<>OLD.plot));
END;
