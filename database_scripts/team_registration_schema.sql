-- 1. Update events table for team registration
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS team_registration_required BOOLEAN DEFAULT FALSE;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS min_team_size INTEGER DEFAULT 1;
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS max_team_size INTEGER DEFAULT 1;

-- 2. Create event_teams table
CREATE TABLE IF NOT EXISTS public.event_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lead_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, lead_user_id)
);

-- 3. Create event_team_members table
CREATE TABLE IF NOT EXISTS public.event_team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES public.event_teams(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  invite_email TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(team_id, user_id),
  UNIQUE(team_id, invite_email)
);

-- 4. Enable RLS
ALTER TABLE public.event_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_team_members ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for event_teams

-- Anyone can view teams for an event (useful for seeing if someone is in a team)
DROP POLICY IF EXISTS "Users can view event teams" ON public.event_teams;
CREATE POLICY "Users can view event teams" 
  ON public.event_teams FOR SELECT 
  TO authenticated 
  USING (true);

-- Lead can insert their own team
DROP POLICY IF EXISTS "Leads can create event teams" ON public.event_teams;
CREATE POLICY "Leads can create event teams" 
  ON public.event_teams FOR INSERT 
  TO authenticated 
  WITH CHECK (lead_user_id = auth.uid());

-- Lead can update their team
DROP POLICY IF EXISTS "Leads can update their event teams" ON public.event_teams;
CREATE POLICY "Leads can update their event teams" 
  ON public.event_teams FOR UPDATE 
  TO authenticated 
  USING (lead_user_id = auth.uid());

-- Lead can delete their team
DROP POLICY IF EXISTS "Leads can delete their event teams" ON public.event_teams;
CREATE POLICY "Leads can delete their event teams" 
  ON public.event_teams FOR DELETE 
  TO authenticated 
  USING (lead_user_id = auth.uid());

-- 6. RLS Policies for event_team_members

-- Users can view members of any team
DROP POLICY IF EXISTS "Users can view team members" ON public.event_team_members;
CREATE POLICY "Users can view team members" 
  ON public.event_team_members FOR SELECT 
  TO authenticated 
  USING (true);

-- Leads can insert members to their team
DROP POLICY IF EXISTS "Leads can insert team members" ON public.event_team_members;
CREATE POLICY "Leads can insert team members" 
  ON public.event_team_members FOR INSERT 
  TO authenticated 
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.event_teams t 
      WHERE t.id = public.event_team_members.team_id 
      AND t.lead_user_id = auth.uid()
    )
  );

-- Leads can update (e.g. cancel) or Members can update (e.g. accept/reject) their status
DROP POLICY IF EXISTS "Leads or users can update team members" ON public.event_team_members;
CREATE POLICY "Leads or users can update team members" 
  ON public.event_team_members FOR UPDATE 
  TO authenticated 
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.event_teams t 
      WHERE t.id = public.event_team_members.team_id 
      AND t.lead_user_id = auth.uid()
    )
  );

-- Leads can delete members
DROP POLICY IF EXISTS "Leads or users can delete team members" ON public.event_team_members;
CREATE POLICY "Leads or users can delete team members" 
  ON public.event_team_members FOR DELETE 
  TO authenticated 
  USING (
    user_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM public.event_teams t 
      WHERE t.id = public.event_team_members.team_id 
      AND t.lead_user_id = auth.uid()
    )
  );
