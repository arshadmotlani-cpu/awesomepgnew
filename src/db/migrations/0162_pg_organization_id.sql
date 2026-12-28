ALTER TABLE "pgs" ADD COLUMN IF NOT EXISTS "organization_id" uuid;--> statement-breakpoint
ALTER TABLE "pgs" DROP CONSTRAINT IF EXISTS "pgs_slug_unique";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pgs_organization_slug_uq" ON "pgs" ("organization_id", "slug") WHERE "archived_at" IS NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pgs_organization_id_idx" ON "pgs" ("organization_id");