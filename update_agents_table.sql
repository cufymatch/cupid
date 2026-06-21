-- Add name and college_name to the existing agents table
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.agents ADD COLUMN IF NOT EXISTS college_name TEXT;

-- Update existing records to have empty strings if null
UPDATE public.agents SET name = '' WHERE name IS NULL;
UPDATE public.agents SET college_name = '' WHERE college_name IS NULL;

-- Make them not null for future inserts
ALTER TABLE public.agents ALTER COLUMN name SET NOT NULL;
ALTER TABLE public.agents ALTER COLUMN college_name SET NOT NULL;
