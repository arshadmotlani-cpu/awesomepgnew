-- Website Studio: page list ordering for Owner/Admin overview.
-- Reverse: ALTER TABLE website_pages DROP COLUMN IF EXISTS sort_order;

ALTER TABLE website_pages
  ADD COLUMN IF NOT EXISTS sort_order integer NOT NULL DEFAULT 0;

UPDATE website_pages SET sort_order = CASE slug
  WHEN 'home' THEN 10
  WHEN 'explore' THEN 20
  WHEN 'facilities' THEN 30
  WHEN 'services' THEN 40
  WHEN 'about' THEN 50
  WHEN 'contact' THEN 60
  ELSE 100 + (ABS(hashtext(slug)) % 900)
END
WHERE sort_order = 0 OR sort_order IS NULL;