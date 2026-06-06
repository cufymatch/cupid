-- ============================================================
-- 1. CREATE REPORTS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason       TEXT NOT NULL,
  details      TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Policies for reports
CREATE POLICY "reports: insert" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "reports: select" ON public.reports
  FOR SELECT USING (true); -- Allow admin panel to read all reports

-- ============================================================
-- 2. ADD DELETE POLICIES FOR CASCADE UNMATCH AND ACCOUNT DELETE
-- ============================================================

-- Allow users to delete their own profile (for Delete Account feature)
CREATE POLICY "profiles: own delete" ON public.profiles
  FOR DELETE USING (auth.uid() = id);

-- Allow participants to delete their matches (for Unmatch feature)
CREATE POLICY "matches: participant delete" ON public.matches
  FOR DELETE USING (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Allow participants to delete likes involving them (to reset likes on unmatch)
CREATE POLICY "likes: participant delete" ON public.likes
  FOR DELETE USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);
