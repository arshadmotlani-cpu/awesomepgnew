-- Additive Website Studio tables for the Awesome PG customer website.
-- Reverse: DROP TABLE website_announcements, website_offerings, website_nav_items,
-- website_page_revisions, website_pages, website_branding;

CREATE TABLE IF NOT EXISTS website_branding (
  id text PRIMARY KEY DEFAULT 'default',
  logo_url text,
  primary_color text NOT NULL,
  accent_color text NOT NULL,
  surface_color text NOT NULL,
  text_color text NOT NULL,
  font_heading text NOT NULL,
  font_body text NOT NULL,
  site_whatsapp text,
  site_phone text,
  site_email text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS website_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL,
  title text NOT NULL,
  nav_visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS website_pages_slug_unique ON website_pages (slug);

CREATE TABLE IF NOT EXISTS website_page_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_id uuid NOT NULL REFERENCES website_pages(id) ON DELETE CASCADE,
  draft_json jsonb NOT NULL,
  published_json jsonb NOT NULL,
  updated_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  published_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS website_page_revisions_page_unique ON website_page_revisions (page_id);

CREATE TABLE IF NOT EXISTS website_nav_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  audience text NOT NULL,
  label text NOT NULL,
  href text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS website_nav_items_audience_sort_idx ON website_nav_items (audience, sort_order);

CREATE TABLE IF NOT EXISTS website_offerings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  image_url text,
  amenity_key text,
  emoji text,
  coming_soon boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  pg_id uuid REFERENCES pgs(id) ON DELETE CASCADE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS website_offerings_category_sort_idx ON website_offerings (category, sort_order);

CREATE TABLE IF NOT EXISTS website_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  audience text NOT NULL DEFAULT 'all',
  title text NOT NULL,
  body text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  starts_at timestamptz,
  ends_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS website_announcements_audience_idx ON website_announcements (audience, enabled);

INSERT INTO website_branding (
  id, primary_color, accent_color, surface_color, text_color, font_heading, font_body
) VALUES (
  'default', '#FF5A1F', '#22D3EE', '#070A0F', '#FFFFFF', 'system', 'system'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO website_pages (slug, title, nav_visible)
VALUES
  ('home', 'Home', true),
  ('explore', 'Explore', true),
  ('facilities', 'Facilities', true),
  ('services', 'Services', true),
  ('about', 'About', true),
  ('contact', 'Contact', true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO website_page_revisions (page_id, draft_json, published_json, published_at)
SELECT p.id, docs.doc, docs.doc, now()
FROM website_pages p
JOIN (
  VALUES
    (
      'home',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object(
            'id', 'home-hero',
            'type', 'hero',
            'visible', true,
            'style', jsonb_build_object('color', 'default', 'typeScale', 'lg', 'spacing', 'normal', 'align', 'center'),
            'props', jsonb_build_object(
              'heading', COALESCE((SELECT homepage_heading FROM site_public_content WHERE id = 'default'), 'Not just a room.'),
              'headingAccent', COALESCE((SELECT homepage_heading_accent FROM site_public_content WHERE id = 'default'), 'A universe you''ll never want to leave.'),
              'subheading', COALESCE((SELECT homepage_subheading FROM site_public_content WHERE id = 'default'), 'Premium paying-guest living with gaming zones, chill rooms, daily cleaning, free laundry, and honest amenities. Book your exact bed in minutes.'),
              'primaryLabel', 'Explore PGs & pick your bed',
              'primaryHref', '/explore',
              'secondaryLabel', 'Resident Login',
              'secondaryHref', '/login?next=/account/profile'
            )
          ),
          jsonb_build_object('id', 'home-availability', 'type', 'live_availability', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', '{}'::jsonb),
          jsonb_build_object('id', 'home-services', 'type', 'services_grid', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'loose', 'align', 'left'), 'props', jsonb_build_object('heading', 'Everything you need, included upfront', 'body', 'Why residents choose Awesome PG')),
          jsonb_build_object('id', 'home-facilities', 'type', 'facilities_grid', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Facilities that make people talk about this place', 'body', 'Quality living, entertainment, and community are the standard.')),
          jsonb_build_object('id', 'home-pgs', 'type', 'featured_pgs', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Pick a PG, then your exact bed', 'body', 'Live availability — no guessing which rooms are actually open.', 'limit', 3)),
          jsonb_build_object(
            'id', 'home-steps',
            'type', 'faq_steps',
            'visible', true,
            'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'center'),
            'props', jsonb_build_object(
              'heading', 'From browse to belonging',
              'items', jsonb_build_array(
                jsonb_build_object('title', 'Discover', 'body', 'Browse PGs, amenities, and live bed availability.'),
                jsonb_build_object('title', 'Pick your bed', 'body', 'Choose the exact room and bed — not just a vague promise.'),
                jsonb_build_object('title', 'Move in', 'body', 'Pay securely, complete KYC, and unlock your resident dashboard.'),
                jsonb_build_object('title', 'Live awesome', 'body', 'Rent, AC electricity, and community — all in one place.')
              )
            )
          ),
          jsonb_build_object('id', 'home-cta', 'type', 'cta_row', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'lg', 'spacing', 'normal', 'align', 'center'), 'props', jsonb_build_object('heading', 'Ready to live somewhere you''ll recommend forever?', 'body', 'Search PGs, see real availability, and reserve the bed that fits your life.', 'primaryLabel', 'Start browsing', 'primaryHref', '/pgs'))
        )
      )
    ),
    (
      'about',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object(
            'id', 'about-copy',
            'type', 'rich_text',
            'visible', true,
            'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'),
            'props', jsonb_build_object(
              'heading', COALESCE((SELECT about_heading FROM site_public_content WHERE id = 'default'), 'Trust & verification'),
              'body', COALESCE((SELECT about_body FROM site_public_content WHERE id = 'default'), 'Awesome PG is built for transparent, bed-first living — real photos, real availability, and honest pricing from browse to checkout.')
            )
          ),
          jsonb_build_object(
            'id', 'about-cards',
            'type', 'faq_steps',
            'visible', true,
            'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'),
            'props', jsonb_build_object(
              'heading', 'Trust and verification',
              'items', jsonb_build_array(
                jsonb_build_object('title', 'Verified residents', 'body', 'KYC before check-in. Identity reviewed by our team — not automated guesswork.'),
                jsonb_build_object('title', 'Transparent billing', 'body', 'Rent, AC electricity, and deposit balances visible in your resident wallet.'),
                jsonb_build_object('title', 'Safety & security', 'body', 'CCTV, access control, and on-site support at every property.'),
                jsonb_build_object('title', 'Real reviews', 'body', 'Resident feedback drives improvements. No fake stock testimonials.')
              )
            )
          ),
          jsonb_build_object('id', 'about-cta', 'type', 'cta_row', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'See the properties', 'body', 'Browse live availability or schedule a visit.', 'primaryLabel', 'Browse PGs', 'primaryHref', '/pgs', 'secondaryLabel', 'Schedule a visit', 'secondaryHref', '/contact'))
        )
      )
    ),
    (
      'explore',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object('id', 'explore-hero', 'type', 'hero', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'center'), 'props', jsonb_build_object('heading', 'Find your next home base', 'headingAccent', 'Live bed availability, real photos.', 'subheading', 'Browse published PGs, compare rooms, and reserve the exact bed you want.', 'primaryLabel', 'Browse all PGs', 'primaryHref', '/pgs', 'secondaryLabel', 'Schedule a visit', 'secondaryHref', '/contact')),
          jsonb_build_object('id', 'explore-pgs', 'type', 'featured_pgs', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Published properties', 'limit', 12))
        )
      )
    ),
    (
      'facilities',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object('id', 'facilities-hero', 'type', 'hero', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'center'), 'props', jsonb_build_object('heading', 'Facilities', 'headingAccent', 'The Awesome life', 'subheading', 'Gaming, chill rooms, cleaning, laundry, and the amenities we actually provide.', 'primaryLabel', 'Explore PGs', 'primaryHref', '/explore', 'secondaryLabel', 'Contact us', 'secondaryHref', '/contact')),
          jsonb_build_object('id', 'facilities-grid', 'type', 'facilities_grid', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'What you can use today'))
        )
      )
    ),
    (
      'services',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object('id', 'services-hero', 'type', 'hero', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'center'), 'props', jsonb_build_object('heading', 'Services', 'headingAccent', 'Included with your stay', 'subheading', 'Daily cleaning, laundry, WiFi, and transparent billing.', 'primaryLabel', 'Browse PGs', 'primaryHref', '/pgs', 'secondaryLabel', 'Resident login', 'secondaryHref', '/login?next=/account/home')),
          jsonb_build_object('id', 'services-grid', 'type', 'services_grid', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'How we take care of the stay'))
        )
      )
    ),
    (
      'contact',
      jsonb_build_object(
        'sections', jsonb_build_array(
          jsonb_build_object('id', 'contact-copy', 'type', 'rich_text', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Contact', 'body', 'No login required. Tell us which PG you are interested in and we will arrange a walkthrough.')),
          jsonb_build_object('id', 'contact-map', 'type', 'contact_map', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Reach a property')),
          jsonb_build_object('id', 'contact-announcements', 'type', 'announcements', 'visible', true, 'style', jsonb_build_object('color', 'default', 'typeScale', 'md', 'spacing', 'normal', 'align', 'left'), 'props', jsonb_build_object('heading', 'Latest updates'))
        )
      )
    )
) AS docs(slug, doc) ON docs.slug = p.slug
WHERE NOT EXISTS (
  SELECT 1 FROM website_page_revisions r WHERE r.page_id = p.id
);

INSERT INTO website_nav_items (audience, label, href, sort_order, enabled)
SELECT * FROM (
  VALUES
    ('visitor', 'Home', '/', 10, true),
    ('visitor', 'Explore', '/explore', 20, true),
    ('visitor', 'Facilities', '/facilities', 30, true),
    ('visitor', 'Services', '/services', 40, true),
    ('visitor', 'About', '/about', 50, true),
    ('visitor', 'Contact', '/contact', 60, true),
    ('resident', 'Home', '/account/home', 10, true),
    ('resident', 'Explore', '/explore', 20, true),
    ('resident', 'Bills', '/account/bills', 30, true),
    ('resident', 'Wallet', '/account/wallet', 40, true),
    ('resident', 'Profile', '/account/profile', 50, true)
) AS seed(audience, label, href, sort_order, enabled)
WHERE NOT EXISTS (SELECT 1 FROM website_nav_items LIMIT 1);

INSERT INTO website_offerings (category, title, body, amenity_key, emoji, coming_soon, enabled, sort_order)
SELECT * FROM (
  VALUES
    ('facility', 'Gaming zones', 'Console lounges and late-night tournaments — play without leaving home.', 'gaming', '🎮', false, true, 10),
    ('facility', 'Arcade & chill rooms', 'Dedicated spaces to unwind, stream, and hang out with your PG family — air cooler included in the chill room.', 'chillRoom', '🕹️', false, true, 20),
    ('facility', 'Gym & wellness', 'Fitness facilities rolling out across properties — strength, cardio, recovery.', 'gym', '💪', true, true, 30),
    ('facility', 'Farmhouse retreats', 'Exclusive getaways for Awesome PG residents — recharge outside the city.', 'farmhouse', '🏡', true, true, 40),
    ('service', 'Two & four wheelers', 'We help residents buy quality second-hand 2-wheelers and 4-wheelers. Contact support to explore options.', 'vehicleResale', '🛵', false, true, 50),
    ('service', 'Stay cool 24/7', 'AC rooms · split billing only for usage', 'ac', NULL, false, true, 60),
    ('service', 'Unlimited high-speed WiFi', 'Work, stream, game — no caps', 'wifi', NULL, false, true, 70),
    ('service', 'Daily cleaning & laundry', 'Fresh sheets weekly · free laundry', 'laundry', NULL, false, true, 80),
    ('service', 'Transparent bills', 'Rent · AC power · deposit — no surprises', NULL, NULL, false, true, 90),
    ('facility', 'High-speed WiFi', 'High-speed WiFi', 'wifi', NULL, false, true, 110),
    ('facility', 'Daily room cleaning', 'Daily room cleaning', 'roomCleaning', NULL, false, true, 111),
    ('facility', 'Daily bathroom cleaning', 'Daily bathroom cleaning', 'bathroomCleaning', NULL, false, true, 112),
    ('facility', 'Beds kept neat & tidy', 'Beds kept neat & tidy', 'bedTidy', NULL, false, true, 113),
    ('facility', 'Bedsheets changed weekly', 'Bedsheets changed weekly', 'bedSheetsWeekly', NULL, false, true, 114),
    ('facility', 'Free laundry', 'Free laundry', 'laundry', NULL, false, true, 115),
    ('facility', 'Chairs in every room', 'Chairs in every room', 'chairsInRooms', NULL, false, true, 116),
    ('facility', 'Electricity included', 'Electricity included', 'freeElectricity', NULL, false, true, 117),
    ('facility', 'Water cooler (chilled water)', 'Water cooler (chilled water)', 'waterCooler', NULL, false, true, 118),
    ('facility', 'Fridge for food & drinks', 'Fridge for food & drinks', 'fridge', NULL, false, true, 119),
    ('facility', 'Air cooler in chill room', 'Air cooler in chill room', 'airCoolerChillRoom', NULL, false, true, 120),
    ('facility', 'AC rooms', 'AC rooms', 'ac', NULL, false, true, 121),
    ('facility', 'CCTV security', 'CCTV security', 'cctv', NULL, false, true, 122),
    ('facility', 'Geyser / hot water', 'Geyser / hot water', 'geyser', NULL, false, true, 123),
    ('facility', 'RO water', 'RO water', 'waterPurifier', NULL, false, true, 124),
    ('facility', 'Lift / elevator', 'Lift / elevator', 'lift', NULL, false, true, 125),
    ('facility', 'Parking', 'Parking', 'parking', NULL, false, true, 126),
    ('facility', 'Arcade', 'Arcade', 'arcade', NULL, false, true, 127),
    ('facility', 'Social lounge', 'Social lounge', 'socialLounge', NULL, false, true, 128)
) AS seed(category, title, body, amenity_key, emoji, coming_soon, enabled, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM website_offerings LIMIT 1);
