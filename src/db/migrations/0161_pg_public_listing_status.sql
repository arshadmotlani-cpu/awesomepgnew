-- Public website listing lifecycle (draft / published / unpublished).
-- Existing rows default to published so production listings stay visible.
-- Reverse: ALTER TABLE pgs DROP COLUMN IF EXISTS public_listing_status; DROP TYPE IF EXISTS pg_public_listing_status;

DO $$ BEGIN
  CREATE TYPE pg_public_listing_status AS ENUM ('draft', 'published', 'unpublished');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE pgs
  ADD COLUMN IF NOT EXISTS public_listing_status pg_public_listing_status NOT NULL DEFAULT 'published';

UPDATE pgs SET public_listing_status = 'published' WHERE public_listing_status IS NULL;