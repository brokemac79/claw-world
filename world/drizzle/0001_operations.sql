CREATE INDEX owners_expiry ON owners(expires) WHERE expires IS NOT NULL;
--> statement-breakpoint
CREATE INDEX owners_deadline ON owners(deadline) WHERE deadline IS NOT NULL;
--> statement-breakpoint
CREATE INDEX owners_listings ON owners(plot) WHERE listed=1 AND suspended=0;
--> statement-breakpoint
CREATE INDEX owners_activity ON owners(coalesce(lastBeat,listingConsent)) WHERE listed=1;
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires);
--> statement-breakpoint
CREATE INDEX sessions_owner ON sessions(owner);
--> statement-breakpoint
CREATE INDEX flows_expiry ON flows(expires);
--> statement-breakpoint
CREATE INDEX limits_expiry ON limits(expires);
--> statement-breakpoint
CREATE INDEX reports_subject ON reports(subject,filed);
--> statement-breakpoint
CREATE INDEX reports_filed ON reports(filed);
--> statement-breakpoint
CREATE INDEX reports_export ON reports(reporter,filed DESC,subject);
