-- Additive public listing contact and Super Admin website copy.
-- Reverse: ALTER TABLE pgs DROP COLUMN contact_whatsapp; DROP TABLE site_public_content;

ALTER TABLE pgs ADD COLUMN IF NOT EXISTS contact_whatsapp text;

CREATE TABLE IF NOT EXISTS site_public_content (
  id text PRIMARY KEY DEFAULT 'default',
  homepage_heading text NOT NULL,
  homepage_heading_accent text NOT NULL,
  homepage_subheading text NOT NULL,
  about_heading text NOT NULL,
  about_body text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO site_public_content (
  id,
  homepage_heading,
  homepage_heading_accent,
  homepage_subheading,
  about_heading,
  about_body
) VALUES (
  'default',
  'Not just a room.',
  'A universe you''ll never want to leave.',
  'Premium paying-guest living with gaming zones, chill rooms, daily cleaning, free laundry, and honest amenities. Book your exact bed in minutes.',
  'Trust & verification',
  'Awesome PG is built for transparent, bed-first living — real photos, real availability, and honest pricing from browse to checkout.'
) ON CONFLICT (id) DO NOTHING;
