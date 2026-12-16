CREATE TABLE owners(
 owner TEXT PRIMARY KEY, plot TEXT NOT NULL UNIQUE, alias TEXT NOT NULL DEFAULT '',
 city INTEGER NOT NULL DEFAULT 0, style INTEGER NOT NULL DEFAULT 0, tint INTEGER NOT NULL DEFAULT 0,
 listed INTEGER NOT NULL DEFAULT 0, listingConsent INTEGER, beacon TEXT UNIQUE, signalConsent INTEGER,
 slot INTEGER, lastBeat INTEGER, paused INTEGER NOT NULL DEFAULT 0, simulated INTEGER NOT NULL DEFAULT 0,
 greeting INTEGER NOT NULL DEFAULT 0, suspended INTEGER NOT NULL DEFAULT 0, expires INTEGER,
 code TEXT UNIQUE, deadline INTEGER, UNIQUE(city,slot));
--> statement-breakpoint
CREATE TABLE sessions(sid TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES owners(owner) ON DELETE CASCADE,expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE flows(state TEXT PRIMARY KEY,browser TEXT NOT NULL,verifier TEXT NOT NULL,expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE reports(reporter TEXT REFERENCES owners(owner) ON DELETE CASCADE,subject TEXT REFERENCES owners(owner) ON DELETE CASCADE,reason TEXT NOT NULL,filed INTEGER NOT NULL,PRIMARY KEY(reporter,subject));
--> statement-breakpoint
CREATE TABLE limits(id TEXT PRIMARY KEY,n INTEGER NOT NULL,expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE wire(id INTEGER PRIMARY KEY, retry INTEGER NOT NULL DEFAULT 0, data TEXT, swept INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE identity(id INTEGER PRIMARY KEY, fingerprint TEXT NOT NULL);
