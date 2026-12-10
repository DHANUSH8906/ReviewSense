-- ============================================================================
-- ReviewSense - Supabase PostgreSQL Schema & Security Configuration
-- ============================================================================
-- Run this entire script inside your Supabase Dashboard -> SQL Editor.
-- It creates:
--   1. public.businesses table (stores unique normalized businesses)
--   2. public.reviews table (stores customer feedback linked via business_id)
--   3. Normalization trigger (prevents duplicate businesses from spaces/case)
--   4. Indexes for fast filtering and lookups
--   5. public.public_reviews view (exposes review display fields WITHOUT PII)
--   6. public.get_total_customers() function (counts unique customers safely)
--   7. Row Level Security (RLS) policies protecting private customer info
-- ============================================================================

-- 1. Create the businesses table
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'Other',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT businesses_name_not_empty CHECK (char_length(trim(business_name)) > 0),
  CONSTRAINT businesses_normalized_not_empty CHECK (char_length(trim(normalized_name)) > 0)
);

-- 2. Create the reviews table with foreign key to businesses.id
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT,
  service_received TEXT,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  feedback TEXT NOT NULL,
  visit_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT reviews_customer_name_not_empty CHECK (char_length(trim(customer_name)) > 0),
  CONSTRAINT reviews_customer_email_not_empty CHECK (char_length(trim(customer_email)) > 0),
  CONSTRAINT reviews_feedback_not_empty CHECK (char_length(trim(feedback)) > 0)
);

-- 3. Trigger function to keep normalized_name consistent at database level
CREATE OR REPLACE FUNCTION public.set_normalized_business_name()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.business_name := regexp_replace(trim(NEW.business_name), '\s+', ' ', 'g');
  NEW.normalized_name := lower(NEW.business_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_business_name ON public.businesses;
CREATE TRIGGER trg_normalize_business_name
  BEFORE INSERT OR UPDATE ON public.businesses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_normalized_business_name();

-- 4. Indexes for fast queries and filtering
CREATE INDEX IF NOT EXISTS idx_businesses_normalized_name
  ON public.businesses (normalized_name);

CREATE INDEX IF NOT EXISTS idx_reviews_business_id
  ON public.reviews (business_id);

CREATE INDEX IF NOT EXISTS idx_reviews_rating
  ON public.reviews (rating);

CREATE INDEX IF NOT EXISTS idx_reviews_created_at
  ON public.reviews (created_at DESC);

-- 5. Safe public view for the Dashboard and Reviews pages
-- IMPORTANT: This view intentionally excludes private customer PII
-- (customer_email and customer_phone) so anonymous visitors cannot read them.
CREATE OR REPLACE VIEW public.public_reviews
WITH (security_invoker = false)
AS
SELECT
  r.id,
  r.business_id,
  b.business_name,
  b.normalized_name,
  b.category,
  r.customer_name,
  r.service_received,
  r.rating,
  r.feedback,
  r.visit_date,
  r.created_at
FROM public.reviews r
INNER JOIN public.businesses b ON b.id = r.business_id;

-- 6. Safe RPC function to count unique customers without exposing emails
CREATE OR REPLACE FUNCTION public.get_total_customers()
RETURNS INTEGER
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(DISTINCT lower(trim(customer_email)))::INTEGER
  FROM public.reviews;
$$;

-- 7. Enable Row Level Security (RLS)
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Reset existing policies if re-running this script
DROP POLICY IF EXISTS "Allow public read businesses" ON public.businesses;
DROP POLICY IF EXISTS "Allow public insert businesses" ON public.businesses;
DROP POLICY IF EXISTS "Allow authenticated update businesses" ON public.businesses;
DROP POLICY IF EXISTS "Allow authenticated delete businesses" ON public.businesses;

DROP POLICY IF EXISTS "Allow public insert reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow authenticated read reviews" ON public.reviews;
DROP POLICY IF EXISTS "Allow authenticated delete reviews" ON public.reviews;

-- Businesses policies:
-- Public can view business names/categories and register a new business when submitting feedback.
CREATE POLICY "Allow public read businesses"
  ON public.businesses
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Allow public insert businesses"
  ON public.businesses
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(trim(business_name)) > 0
    AND char_length(trim(normalized_name)) > 0
  );

-- Only authenticated admin users can edit or delete businesses.
CREATE POLICY "Allow authenticated update businesses"
  ON public.businesses
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated delete businesses"
  ON public.businesses
  FOR DELETE
  TO authenticated
  USING (true);

-- Reviews policies:
-- Anonymous customers can ONLY submit (INSERT) reviews.
-- They CANNOT SELECT, UPDATE, or DELETE rows in public.reviews (protects email & phone).
CREATE POLICY "Allow public insert reviews"
  ON public.reviews
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    rating BETWEEN 1 AND 5
    AND char_length(trim(customer_name)) > 0
    AND char_length(trim(customer_email)) > 0
    AND char_length(trim(feedback)) > 0
  );

-- Only authenticated admin users can read full customer records (with email & phone).
CREATE POLICY "Allow authenticated read reviews"
  ON public.reviews
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated delete reviews"
  ON public.reviews
  FOR DELETE
  TO authenticated
  USING (true);

-- 8. Explicit table & view privileges
REVOKE ALL ON public.businesses FROM anon, authenticated;
REVOKE ALL ON public.reviews FROM anon, authenticated;

GRANT SELECT, INSERT ON public.businesses TO anon, authenticated;
GRANT UPDATE, DELETE ON public.businesses TO authenticated;

-- Note: anon gets INSERT ONLY on public.reviews (no SELECT!)
GRANT INSERT ON public.reviews TO anon;
GRANT SELECT, INSERT, DELETE ON public.reviews TO authenticated;

-- Public dashboard reads non-PII data through the safe view & customer counter function
GRANT SELECT ON public.public_reviews TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_total_customers() TO anon, authenticated;

-- ============================================================================
-- Optional Sample Seed Data (Uncomment ONLY if you want demo records to start)
-- ============================================================================
/*
INSERT INTO public.businesses (business_name, normalized_name, category)
VALUES
  ('ABC Restaurant', 'abc restaurant', 'Restaurant & Dining'),
  ('XYZ Hotel', 'xyz hotel', 'Hotel & Hospitality'),
  ('Green Leaf Spa', 'green leaf spa', 'Healthcare & Spa'),
  ('Smart Electronics', 'smart electronics', 'Retail & Electronics')
ON CONFLICT (normalized_name) DO NOTHING;
*/
