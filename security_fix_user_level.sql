-- ============================================================
-- SECURITY FIX: User-level vulnerability patches
-- Run this in Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- ============================================================
-- FIX 1: Reports table — restrict SELECT so users can only
-- see their OWN reports (as reporter), not everyone's reports.
-- Previously: FOR SELECT USING (true) — ANYONE could read ALL abuse reports!
-- ============================================================
DROP POLICY IF EXISTS "reports: select" ON public.reports;

CREATE POLICY "reports: select own" ON public.reports
  FOR SELECT USING (auth.uid() = reporter_id);

-- ============================================================
-- FIX 2: Profile photos storage — restrict uploads so users
-- can ONLY upload to their own folder (user_id prefix).
-- Previously: any logged-in user could overwrite anyone's photos!
-- ============================================================
DROP POLICY IF EXISTS "Authenticated users can upload profile photos" ON storage.objects;

CREATE POLICY "Users can upload only their own profile photos" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'profile-photos'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Also lock UPDATE on profile photos
DROP POLICY IF EXISTS "Users can update own profile photos" ON storage.objects;

CREATE POLICY "Users can update only their own profile photos" ON storage.objects
  FOR UPDATE USING (
    bucket_id = 'profile-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Also lock DELETE on profile photos
DROP POLICY IF EXISTS "Users can delete own profile photos" ON storage.objects;

CREATE POLICY "Users can delete only their own profile photos" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'profile-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================
-- FIX 3: Messages — add length check to prevent spam/abuse
-- Users should not be able to insert extremely long messages
-- ============================================================
ALTER TABLE public.messages DROP CONSTRAINT IF EXISTS messages_content_length;
ALTER TABLE public.messages ADD CONSTRAINT messages_content_length
  CHECK (char_length(content) > 0 AND char_length(content) <= 2000);

-- ============================================================
-- FIX 4: Likes — prevent users from liking themselves
-- ============================================================
ALTER TABLE public.likes DROP CONSTRAINT IF EXISTS likes_no_self_like;
ALTER TABLE public.likes ADD CONSTRAINT likes_no_self_like
  CHECK (from_user_id != to_user_id);

-- ============================================================
-- DONE! All user-level security fixes applied.
-- ============================================================
