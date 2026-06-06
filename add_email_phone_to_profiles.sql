-- Run this in your Supabase SQL Editor (Project → SQL Editor → New Query)
-- This adds the email, phone, and archive_reason columns to the profiles table.

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS archive_reason TEXT,
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Update RLS policies to allow reading email/phone by the owner or admin
-- (Admin bypasses RLS when using Service Role Key, but we can also permit selects)
