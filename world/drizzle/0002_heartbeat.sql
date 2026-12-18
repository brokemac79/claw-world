ALTER TABLE owners ADD COLUMN hours INTEGER NOT NULL DEFAULT 24 CHECK (hours BETWEEN 1 AND 72);
--> statement-breakpoint
ALTER TABLE owners ADD COLUMN schedule INTEGER NOT NULL DEFAULT 24 CHECK (schedule BETWEEN 1 AND 72);
--> statement-breakpoint
ALTER TABLE owners ADD COLUMN sharing TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE owners ADD COLUMN highlights TEXT;
