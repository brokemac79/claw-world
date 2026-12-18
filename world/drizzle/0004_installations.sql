-- Existing rows remain the session anchor and original HQ. Additional HQs
-- have independent random keys; erasing an account also erases its HQs.
ALTER TABLE owners ADD COLUMN account TEXT REFERENCES owners(owner) ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX owners_account ON owners(coalesce(account,owner));
--> statement-breakpoint
CREATE INDEX owners_children ON owners(account) WHERE account IS NOT NULL;
