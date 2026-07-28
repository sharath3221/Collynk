-- Add skills column to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}';

-- Refresh the schema cache so PostgREST picks up the new column immediately
NOTIFY pgrst, 'reload schema';
