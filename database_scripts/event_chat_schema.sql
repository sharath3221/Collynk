-- 1. Create event_groups table
CREATE TABLE IF NOT EXISTS public.event_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE UNIQUE,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Create event_messages table
CREATE TABLE IF NOT EXISTS public.event_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID REFERENCES public.event_groups(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Trigger to create event_group on first RSVP
CREATE OR REPLACE FUNCTION public.create_event_group_on_first_rsvp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if a group already exists for this event
  IF NOT EXISTS (SELECT 1 FROM public.event_groups WHERE event_id = NEW.event_id) THEN
    INSERT INTO public.event_groups (event_id) VALUES (NEW.event_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_create_event_group ON public.event_rsvps;
CREATE TRIGGER trigger_create_event_group
AFTER INSERT ON public.event_rsvps
FOR EACH ROW
EXECUTE FUNCTION public.create_event_group_on_first_rsvp();

-- 4. Enable RLS
ALTER TABLE public.event_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_messages ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies for event_groups
-- Users can view groups if they have RSVP'd to the event or if they are the club owner
DROP POLICY IF EXISTS "Users can view event groups if they are RSVPd or club owner" ON public.event_groups;
CREATE POLICY "Users can view event groups if they are RSVPd or club owner"
  ON public.event_groups FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_rsvps WHERE event_id = public.event_groups.event_id AND user_id = auth.uid()
    )
    OR
    EXISTS (
      SELECT 1 FROM public.events e
      JOIN public.clubs c ON e.club_id = c.id
      WHERE e.id = public.event_groups.event_id AND c.owner_id = auth.uid()
    )
  );

-- 6. RLS Policies for event_messages
-- Users can view messages in groups they have access to
DROP POLICY IF EXISTS "Users can view event messages" ON public.event_messages;
CREATE POLICY "Users can view event messages"
  ON public.event_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.event_groups eg
      LEFT JOIN public.event_rsvps r ON eg.event_id = r.event_id AND r.user_id = auth.uid()
      LEFT JOIN public.events e ON eg.event_id = e.id
      LEFT JOIN public.clubs c ON e.club_id = c.id
      WHERE eg.id = public.event_messages.group_id 
      AND (r.user_id = auth.uid() OR c.owner_id = auth.uid())
    )
  );

-- Only club owners can insert messages (Announcement group)
DROP POLICY IF EXISTS "Only club owners can send event messages" ON public.event_messages;
CREATE POLICY "Only club owners can send event messages"
  ON public.event_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.event_groups eg
      JOIN public.events e ON eg.event_id = e.id
      JOIN public.clubs c ON e.club_id = c.id
      WHERE eg.id = public.event_messages.group_id AND c.owner_id = auth.uid()
    )
  );

-- 7. Auto-cleanup function to delete event groups (and thus messages due to CASCADE) for past events
CREATE OR REPLACE FUNCTION public.cleanup_past_event_groups()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete event_groups where the related event's event_date is older than 24 hours
  DELETE FROM public.event_groups
  WHERE event_id IN (
    SELECT id FROM public.events
    WHERE event_date < now() - interval '24 hours'
  );
END;
$$;

-- 8. (Optional) Schedule the cleanup job to run every hour using pg_cron
-- Note: pg_cron requires appropriate permissions in Supabase.
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Scheduling automatically updates the job if it already exists
-- Schedule to run at the top of every hour
SELECT cron.schedule(
  'cleanup_event_groups_job',
  '0 * * * *',
  'SELECT public.cleanup_past_event_groups();'
);

