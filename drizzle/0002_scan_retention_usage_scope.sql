-- 0002: retention, usage and scope on scans. Additive only: four new columns and one index.
-- Safe to run more than once. Existing scans get expires_at = created_at + 30 days, so scans
-- older than 30 days become expired and are deleted by the next daily cleanup run.
ALTER TABLE "scan" ADD COLUMN IF NOT EXISTS expires_at timestamp;
ALTER TABLE "scan" ADD COLUMN IF NOT EXISTS tokens_used integer NOT NULL DEFAULT 0;
ALTER TABLE "scan" ADD COLUMN IF NOT EXISTS report_downloads integer NOT NULL DEFAULT 0;
ALTER TABLE "scan" ADD COLUMN IF NOT EXISTS scope text NOT NULL DEFAULT 'page';

UPDATE "scan" SET expires_at = created_at + interval '30 days' WHERE expires_at IS NULL;
UPDATE "scan" SET scope = 'site' WHERE kind = 'site' AND scope = 'page';

CREATE INDEX IF NOT EXISTS scan_expires_at_idx ON "scan" (expires_at);
