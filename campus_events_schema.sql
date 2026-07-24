-- 1. Add role to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'standard';
-- Optional: restrict roles
-- ALTER TABLE public.profiles ADD CONSTRAINT check_role CHECK (role IN ('standard', 'club_admin', 'system_admin'));

-- 2. Create clubs table
CREATE TABLE IF NOT EXISTS public.clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  college_name TEXT NOT NULL,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'rejected'
  logo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Create events table
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  event_date TIMESTAMPTZ NOT NULL,
  location TEXT,
  image_url TEXT,
  is_college_exclusive BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Create event RSVPs table
CREATE TABLE IF NOT EXISTS public.event_rsvps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, user_id)
);

-- 5. Enable RLS
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_rsvps ENABLE ROW LEVEL SECURITY;

-- 6. RLS Policies

-- Clubs Policies
-- Anyone can view approved clubs (globally)
DROP POLICY IF EXISTS "Users can view approved clubs in their college" ON public.clubs;
DROP POLICY IF EXISTS "Users can view all approved clubs" ON public.clubs;
CREATE POLICY "Users can view all approved clubs" 
  ON public.clubs FOR SELECT 
  TO authenticated 
  USING (status = 'approved');

-- Users can view their own pending/approved clubs
DROP POLICY IF EXISTS "Users can view their own clubs" ON public.clubs;
CREATE POLICY "Users can view their own clubs" 
  ON public.clubs FOR SELECT 
  TO authenticated 
  USING (owner_id = auth.uid());

-- Any user can create a club (status will default to pending)
DROP POLICY IF EXISTS "Users can insert clubs" ON public.clubs;
CREATE POLICY "Users can insert clubs" 
  ON public.clubs FOR INSERT 
  TO authenticated 
  WITH CHECK (owner_id = auth.uid());

-- Events Policies
-- Anyone can view events if the club is approved, UNLESS it's college exclusive
DROP POLICY IF EXISTS "Users can view events for approved clubs in their college" ON public.events;
DROP POLICY IF EXISTS "Users can view events" ON public.events;
CREATE POLICY "Users can view events" 
  ON public.events FOR SELECT 
  TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM public.clubs c 
      WHERE c.id = public.events.club_id 
      AND c.status = 'approved' 
      AND (public.events.is_college_exclusive = FALSE OR c.college_name = get_user_college())
    )
  );

-- Club owners can create events for their approved clubs
DROP POLICY IF EXISTS "Club owners can insert events" ON public.events;
CREATE POLICY "Club owners can insert events" 
  ON public.events FOR INSERT 
  TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.clubs c 
      WHERE c.id = public.events.club_id 
      AND c.owner_id = auth.uid()
      AND c.status = 'approved'
    )
  );

-- Event RSVPs Policies
-- Users can view RSVPs for events they can see
DROP POLICY IF EXISTS "Users can view RSVPs for events they can see" ON public.event_rsvps;
CREATE POLICY "Users can view RSVPs for events they can see" 
  ON public.event_rsvps FOR SELECT 
  TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM public.events e
      JOIN public.clubs c ON e.club_id = c.id
      WHERE e.id = public.event_rsvps.event_id
      AND (e.is_college_exclusive = FALSE OR c.college_name = get_user_college())
    )
  );

-- Users can RSVP to an event
DROP POLICY IF EXISTS "Users can RSVP to events" ON public.event_rsvps;
CREATE POLICY "Users can RSVP to events" 
  ON public.event_rsvps FOR INSERT 
  TO authenticated 
  WITH CHECK (user_id = auth.uid());

-- Users can un-RSVP (delete their RSVP)
DROP POLICY IF EXISTS "Users can remove their own RSVP" ON public.event_rsvps;
CREATE POLICY "Users can remove their own RSVP" 
  ON public.event_rsvps FOR DELETE 
  TO authenticated 
  USING (user_id = auth.uid());
