-- Add USN (University Seat Number / Student ID) column to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS usn TEXT;

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
