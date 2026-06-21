-- ============================================================
-- CUPID DATING APP — SUPABASE SQL SCHEMA
-- Run this in your Supabase SQL Editor (Project → SQL Editor → New Query)
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. PROFILES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  age INTEGER NOT NULL CHECK (age >= 18 AND age <= 80),
  gender TEXT NOT NULL,
  bio TEXT DEFAULT '',
  city TEXT DEFAULT '',
  height TEXT DEFAULT '',
  occupation TEXT DEFAULT '',
  education TEXT DEFAULT '',
  religion TEXT DEFAULT '',
  drinking TEXT DEFAULT '',
  smoking TEXT DEFAULT '',
  diet TEXT DEFAULT '',
  zodiac TEXT DEFAULT '',
  pets TEXT DEFAULT '',
  political_views TEXT DEFAULT '',
  mother_tongue TEXT DEFAULT '',
  looking_for TEXT DEFAULT '',
  interests TEXT[] DEFAULT '{}',
  prompts JSONB DEFAULT '[]',
  photos TEXT[] DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'archived')),
  payment_screenshot TEXT,
  approved_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 2. LIKES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.likes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  to_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(from_user_id, to_user_id)
);

-- ============================================================
-- 3. MATCHES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user1_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user2_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user1_id, user2_id)
);

-- ============================================================
-- 4. MESSAGES TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  match_id UUID NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view approved profiles" ON public.profiles
  FOR SELECT USING (status = 'approved' OR auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Admin can view all (bypass RLS using service role key)

-- Likes
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see likes involving them" ON public.likes
  FOR SELECT USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

CREATE POLICY "Users can insert likes" ON public.likes
  FOR INSERT WITH CHECK (auth.uid() = from_user_id);

-- Matches
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see their matches" ON public.matches
  FOR SELECT USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "Insert matches" ON public.matches
  FOR INSERT WITH CHECK (auth.uid() = user1_id OR auth.uid() = user2_id);

-- Messages
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can see messages in their matches" ON public.messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.matches
      WHERE id = messages.match_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );

CREATE POLICY "Users can send messages" ON public.messages
  FOR INSERT WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update read status" ON public.messages
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.matches
      WHERE id = messages.match_id
      AND (user1_id = auth.uid() OR user2_id = auth.uid())
    )
  );

-- ============================================================
-- 6. REALTIME — enable for messages
-- ============================================================
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.profiles REPLICA IDENTITY FULL;

-- ============================================================
-- 7. STORAGE BUCKETS
-- (Run these separately in the Supabase Dashboard → Storage)
-- ============================================================
-- Create bucket: profile-photos (public: true)
-- Create bucket: payment-screenshots (public: false — admin only)

-- If you prefer SQL:
INSERT INTO storage.buckets (id, name, public) VALUES ('profile-photos', 'profile-photos', true) ON CONFLICT DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-screenshots', 'payment-screenshots', false) ON CONFLICT DO NOTHING;

-- Storage policies for profile-photos (public read, auth write)
CREATE POLICY "Anyone can view profile photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'profile-photos');

CREATE POLICY "Authenticated users can upload profile photos" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'profile-photos' AND auth.uid() IS NOT NULL);

-- Storage policies for payment-screenshots (auth write, admin read via service role)
CREATE POLICY "Users can upload payment screenshot" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'payment-screenshots' AND auth.uid() IS NOT NULL);

CREATE POLICY "Users can view own payment screenshot" ON storage.objects
  FOR SELECT USING (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);

-- ============================================================
-- 8. AUTO-EXPIRE FUNCTION (optional — run via cron or trigger)
-- ============================================================
CREATE OR REPLACE FUNCTION auto_expire_profiles()
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.profiles
  SET status = 'expired'
  WHERE status = 'approved'
    AND expires_at IS NOT NULL
    AND expires_at < NOW()
    AND LOWER(gender) IN ('male', 'man', 'boy', 'm');
END;
$$;

-- ============================================================
-- 9. REPORTS TABLE & ADDITIONAL POLICIES
-- ============================================================
CREATE TABLE IF NOT EXISTS public.reports (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason       TEXT NOT NULL,
  details      TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "reports: insert" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "reports: select" ON public.reports
  FOR SELECT USING (true);

-- Extra delete policies
CREATE POLICY "profiles: own delete" ON public.profiles
  FOR DELETE USING (auth.uid() = id);

CREATE POLICY "matches: participant delete" ON public.matches
  FOR DELETE USING (auth.uid() = user1_id OR auth.uid() = user2_id);

CREATE POLICY "likes: participant delete" ON public.likes
  FOR DELETE USING (auth.uid() = from_user_id OR auth.uid() = to_user_id);

-- ============================================================
-- 10. REFERRAL & AGENT SYSTEM
-- ============================================================

-- Create Agents Table
CREATE TABLE IF NOT EXISTS public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  referral_code TEXT NOT NULL UNIQUE,
  profit_percentage NUMERIC NOT NULL CHECK (profit_percentage >= 0 AND profit_percentage <= 100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for agents table (restrict direct client access)
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

-- Create Agent Sessions Table
CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Enable RLS for agent sessions table
ALTER TABLE public.agent_sessions ENABLE ROW LEVEL SECURITY;

-- Add referred_by column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by TEXT REFERENCES public.agents(referral_code) ON DELETE SET NULL;

-- ============================================================
-- DONE! Your Cupid database is ready 🌹
-- ============================================================

