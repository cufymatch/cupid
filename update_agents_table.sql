-- ============================================================
-- FULL AGENT & REFERRAL SYSTEM INITIALIZATION
-- ============================================================

-- 1. Create Agents Table (with new name and college_name fields)
CREATE TABLE IF NOT EXISTS public.agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  college_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  referral_code TEXT NOT NULL UNIQUE,
  profit_percentage NUMERIC NOT NULL CHECK (profit_percentage >= 0 AND profit_percentage <= 100),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS for agents table (restrict direct client access)
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

-- 2. Create Agent Sessions Table (for login authentication)
CREATE TABLE IF NOT EXISTS public.agent_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- Enable RLS for agent sessions table
ALTER TABLE public.agent_sessions ENABLE ROW LEVEL SECURITY;

-- 3. Add referred_by column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS referred_by TEXT REFERENCES public.agents(referral_code) ON DELETE SET NULL;

-- (Optional) If the agents table ALREADY existed but was missing columns, run these:
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS college_name TEXT;
UPDATE public.agents SET name = '' WHERE name IS NULL;
UPDATE public.agents SET college_name = '' WHERE college_name IS NULL;
ALTER TABLE public.agents ALTER COLUMN name SET NOT NULL;
ALTER TABLE public.agents ALTER COLUMN college_name SET NOT NULL;
