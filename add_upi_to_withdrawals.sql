-- Run this in your Supabase SQL Editor (Project → SQL Editor → New Query)
-- This adds the upi_id column to the agent_withdrawals table and prevents duplicate pending requests.

ALTER TABLE public.agent_withdrawals 
ADD COLUMN IF NOT EXISTS upi_id TEXT;

-- Create a unique index to prevent multiple concurrent pending withdrawal requests for the same agent
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_withdrawal_per_agent 
ON public.agent_withdrawals (agent_id) 
WHERE (status = 'pending');
