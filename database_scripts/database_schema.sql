-- Campus Connect Database Schema
-- Run this in the Supabase SQL Editor

-- 1. Create Tables

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  college_email TEXT NOT NULL UNIQUE,
  college_name TEXT NOT NULL,
  department TEXT,
  year INTEGER,
  preferred_language TEXT NOT NULL DEFAULT 'English',
  communication_level TEXT NOT NULL,
  interests TEXT[],
  is_online BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.match_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'waiting'
);

CREATE TABLE IF NOT EXISTS public.matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user1_id UUID REFERENCES public.profiles(id),
  user2_id UUID REFERENCES public.profiles(id),
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  match_id UUID REFERENCES public.matches(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  status TEXT DEFAULT 'in_progress',
  duration_seconds INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.conversation_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_text TEXT NOT NULL,
  category TEXT,
  is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_id UUID REFERENCES public.calls(id),
  reporter_id UUID REFERENCES public.profiles(id),
  target_id UUID REFERENCES public.profiles(id),
  rating INTEGER CHECK (rating >= 1 AND rating <= 5),
  is_respectful BOOLEAN,
  would_talk_again BOOLEAN,
  comments TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID REFERENCES public.profiles(id),
  reported_id UUID REFERENCES public.profiles(id),
  call_id UUID REFERENCES public.calls(id),
  reason TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.blocked_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID REFERENCES public.profiles(id),
  blocked_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(blocker_id, blocked_id)
);

-- 2. Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;

-- 3. Create RLS Policies

-- Profiles
CREATE OR REPLACE FUNCTION get_user_college()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT college_name FROM public.profiles WHERE id = auth.uid();
$$;

DROP POLICY IF EXISTS "Users can view profiles in their college" ON public.profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
CREATE POLICY "Users can view all profiles" 
  ON public.profiles FOR SELECT 
  TO authenticated 
  USING (true);

CREATE POLICY "Users can update their own profile" 
  ON public.profiles FOR UPDATE 
  TO authenticated 
  USING (id = auth.uid()) 
  WITH CHECK (id = auth.uid());

CREATE POLICY "Users can insert their own profile" 
  ON public.profiles FOR INSERT 
  TO authenticated 
  WITH CHECK (id = auth.uid());

-- Match Queue
CREATE POLICY "Users can manage their own queue entry" 
  ON public.match_queue FOR ALL 
  TO authenticated 
  USING (user_id = auth.uid()) 
  WITH CHECK (user_id = auth.uid());

-- Matches
CREATE POLICY "Users can view their matches" 
  ON public.matches FOR SELECT 
  TO authenticated 
  USING (user1_id = auth.uid() OR user2_id = auth.uid());

-- Calls
CREATE POLICY "Users can view and update their calls" 
  ON public.calls FOR ALL 
  TO authenticated 
  USING (
    match_id IN (
      SELECT id FROM public.matches 
      WHERE user1_id = auth.uid() OR user2_id = auth.uid()
    )
  );

-- Conversation Prompts
CREATE POLICY "Anyone can view active prompts" 
  ON public.conversation_prompts FOR SELECT 
  TO authenticated 
  USING (is_active = true);

-- Feedback
CREATE POLICY "Users can submit feedback" 
  ON public.feedback FOR INSERT 
  TO authenticated 
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Users can view their submitted feedback" 
  ON public.feedback FOR SELECT 
  TO authenticated 
  USING (reporter_id = auth.uid());

-- Reports
CREATE POLICY "Users can submit reports" 
  ON public.reports FOR INSERT 
  TO authenticated 
  WITH CHECK (reporter_id = auth.uid());

CREATE POLICY "Users can view their submitted reports" 
  ON public.reports FOR SELECT 
  TO authenticated 
  USING (reporter_id = auth.uid());

-- Blocked Users
CREATE POLICY "Users can manage their blocked list" 
  ON public.blocked_users FOR ALL 
  TO authenticated 
  USING (blocker_id = auth.uid()) 
  WITH CHECK (blocker_id = auth.uid());

-- 4. Create Indexes
CREATE INDEX IF NOT EXISTS idx_match_queue_status ON public.match_queue(status, joined_at);
CREATE INDEX IF NOT EXISTS idx_profiles_college ON public.profiles(college_name);
CREATE INDEX IF NOT EXISTS idx_matches_users ON public.matches(user1_id, user2_id);
CREATE INDEX IF NOT EXISTS idx_blocked_users ON public.blocked_users(blocker_id);

-- 5. Insert some initial conversation prompts
INSERT INTO public.conversation_prompts (prompt_text, category) VALUES
  ('Introduce yourself.', 'Icebreaker'),
  ('What is your dream company?', 'Career'),
  ('What hobby do you enjoy?', 'Personal'),
  ('What motivates you?', 'Deep'),
  ('Favorite subject?', 'Academic');
