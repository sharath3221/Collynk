-- 1. Add call_type to match_queue
ALTER TABLE public.match_queue ADD COLUMN IF NOT EXISTS call_type TEXT DEFAULT 'audio';

-- 2. Add call_type to matches
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS call_type TEXT DEFAULT 'audio';

-- 3. Update the RPC to use p_call_type
CREATE OR REPLACE FUNCTION public.find_match(p_user_id UUID, p_call_type TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_profile RECORD;
  v_match_user_id UUID;
  v_match_queue_id UUID;
  v_new_match_id UUID;
BEGIN
  -- 1. Get the current user's profile details
  SELECT * INTO v_profile FROM public.profiles WHERE id = p_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for user %', p_user_id;
  END IF;

  -- 2. Delete any existing queue entry for this user to start fresh
  DELETE FROM public.match_queue WHERE user_id = p_user_id;

  -- 3. Lock the match_queue table briefly to prevent race conditions during the search
  LOCK TABLE public.match_queue IN EXCLUSIVE MODE;

  -- 4. Find a match based on the strict rules AND matching call_type
  SELECT mq.id, mq.user_id INTO v_match_queue_id, v_match_user_id
  FROM public.match_queue mq
  JOIN public.profiles p ON mq.user_id = p.id
  WHERE mq.status = 'waiting'
    AND mq.user_id != p_user_id
    AND mq.call_type = p_call_type
    AND p.college_name = v_profile.college_name
    AND p.preferred_language = v_profile.preferred_language
    AND p.communication_level = v_profile.communication_level
    -- Ensure they haven't matched before
    AND NOT EXISTS (
      SELECT 1 FROM public.matches m
      WHERE (m.user1_id = p_user_id AND m.user2_id = mq.user_id)
         OR (m.user1_id = mq.user_id AND m.user2_id = p_user_id)
    )
    -- Ensure they haven't blocked each other
    AND NOT EXISTS (
      SELECT 1 FROM public.blocked_users bu
      WHERE (bu.blocker_id = p_user_id AND bu.blocked_id = mq.user_id)
         OR (bu.blocker_id = mq.user_id AND bu.blocked_id = p_user_id)
    )
  ORDER BY mq.joined_at ASC
  LIMIT 1;

  -- 5. If a match is found
  IF v_match_user_id IS NOT NULL THEN
    -- Remove the matched user from the queue
    DELETE FROM public.match_queue WHERE id = v_match_queue_id;
    
    -- Create the match
    INSERT INTO public.matches (user1_id, user2_id, status, call_type)
    VALUES (p_user_id, v_match_user_id, 'active', p_call_type)
    RETURNING id INTO v_new_match_id;

    RETURN v_new_match_id;
  ELSE
    -- 6. If no match is found, insert current user into queue
    INSERT INTO public.match_queue (user_id, status, call_type)
    VALUES (p_user_id, 'waiting', p_call_type);
    
    RETURN NULL;
  END IF;
END;
$$;
