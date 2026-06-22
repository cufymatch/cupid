-- ============================================================
-- AGENT COMMISSION TIERS, UPI & WITHDRAWAL SYSTEM MIGRATION
-- Run this in your Supabase SQL Editor
-- ============================================================

-- 1. Add new fields to agents table
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS upi_id TEXT;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS total_withdrawn NUMERIC DEFAULT 0;

-- Update default commission to 20%
-- (existing agents keep their stored profit_percentage as a reference;
--  effective rate is computed dynamically by the API)

-- 2. Create agent_withdrawals table
CREATE TABLE IF NOT EXISTS public.agent_withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'paid'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

ALTER TABLE public.agent_withdrawals ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- DONE! Now push code to GitHub.
-- ============================================================
