-- 1. Create Gamification Profile Table
CREATE TABLE public.user_gamification (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
    total_xp integer DEFAULT 0 CHECK (total_xp >= 0),
    current_streak integer DEFAULT 0 CHECK (current_streak >= 0),
    longest_streak integer DEFAULT 0 CHECK (longest_streak >= 0),
    last_activity_date date,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create XP Transactions Table (with Idempotency)
CREATE TABLE public.xp_transactions (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    amount integer NOT NULL,
    action_type text NOT NULL,
    reference_id text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    -- Core Idempotency constraint: Same action for the same reference cannot be awarded twice to the same user
    UNIQUE(user_id, action_type, reference_id)
);

-- 3. Create Daily Challenges Table
CREATE TABLE public.daily_challenges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    challenge_type text NOT NULL,
    target_value integer NOT NULL,
    xp_reward integer NOT NULL,
    active_date date NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Create User Daily Challenges Progress Table
CREATE TABLE public.user_daily_challenges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    challenge_id uuid REFERENCES public.daily_challenges(id) ON DELETE CASCADE NOT NULL,
    progress integer DEFAULT 0,
    completed boolean DEFAULT false,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, challenge_id)
);

-- 5. Create Badges Table
CREATE TABLE public.badges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    name text NOT NULL,
    description text NOT NULL,
    category text NOT NULL,
    icon text,
    requirement_type text NOT NULL,
    requirement_value integer NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Create User Badges Table
CREATE TABLE public.user_badges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    badge_id uuid REFERENCES public.badges(id) ON DELETE CASCADE NOT NULL,
    earned_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, badge_id)
);

-- 7. Insert Seed Data
INSERT INTO public.badges (name, description, category, requirement_type, requirement_value) VALUES
('First Talk', 'Complete 1 conversation', 'Beginner', 'conversation_count', 1),
('10 Conversations', 'Complete 10 conversations', 'Intermediate', 'conversation_count', 10),
('Campus Connector', 'Complete 25 conversations and achieve a 7-day streak', 'Advanced', 'connector_milestone', 25);

INSERT INTO public.daily_challenges (title, description, challenge_type, target_value, xp_reward, active_date) VALUES
('Talk to someone new', 'Complete one conversation today.', 'complete_conversation', 1, 20, CURRENT_DATE);

-- 8. Add Indexes for Performance
CREATE INDEX idx_user_gamification_user_id ON public.user_gamification(user_id);
CREATE INDEX idx_xp_transactions_user_id ON public.xp_transactions(user_id);
CREATE INDEX idx_user_daily_challenges_user_id ON public.user_daily_challenges(user_id);
CREATE INDEX idx_user_badges_user_id ON public.user_badges(user_id);

-- 9. Enable RLS
ALTER TABLE public.user_gamification ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- 10. Create RLS Policies (Users can only READ their own data, updates are handled securely by backend service role)
CREATE POLICY "Users can read their own gamification profile" ON public.user_gamification FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can read their own XP history" ON public.xp_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone can read daily challenges" ON public.daily_challenges FOR SELECT USING (true);
CREATE POLICY "Users can read their own daily challenge progress" ON public.user_daily_challenges FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Anyone can read badges" ON public.badges FOR SELECT USING (true);
CREATE POLICY "Users can read their own badges" ON public.user_badges FOR SELECT USING (auth.uid() = user_id);
