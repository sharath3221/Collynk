-- 1. Modify the daily_challenges table to support rotation
-- Drop the existing table and recreate it or alter it. Since it's a new feature and there's no production data for daily_challenges, we can DROP and recreate.
DROP TABLE IF EXISTS public.user_daily_challenges CASCADE;
DROP TABLE IF EXISTS public.daily_challenges CASCADE;

CREATE TABLE public.daily_challenges (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    title text NOT NULL,
    description text NOT NULL,
    challenge_type text NOT NULL,
    target_value integer NOT NULL,
    xp_reward integer NOT NULL,
    difficulty text NOT NULL,
    rotation_order integer NOT NULL UNIQUE,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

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

-- Enable RLS
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_daily_challenges ENABLE ROW LEVEL SECURITY;

-- Add RLS Policies
CREATE POLICY "Anyone can read daily challenges" ON public.daily_challenges FOR SELECT USING (true);
CREATE POLICY "Users can read their own daily challenge progress" ON public.user_daily_challenges FOR SELECT USING (auth.uid() = user_id);

-- Add Indexes
CREATE INDEX idx_user_daily_challenges_user_id ON public.user_daily_challenges(user_id);
CREATE INDEX idx_daily_challenges_rotation ON public.daily_challenges(rotation_order);

-- 2. Insert the 50 Seeded Challenges
INSERT INTO public.daily_challenges (rotation_order, title, description, challenge_type, target_value, difficulty, xp_reward) VALUES
(1, 'First Talk', 'Complete 1 conversation today.', 'conversations', 1, 'easy', 20),
(2, 'Meet Someone New', 'Complete 2 conversations today.', 'conversations', 2, 'easy', 20),
(3, 'Keep Talking', 'Complete 3 conversations today.', 'conversations', 3, 'medium', 25),
(4, 'New Connection', 'Have a conversation with someone you haven''t talked to before.', 'new_connection', 1, 'easy', 20),
(5, 'Talk It Out', 'Complete 2 voice conversations today.', 'conversations', 2, 'easy', 20),
(6, 'Campus Explorer', 'Connect with a student from a different department.', 'different_department', 1, 'medium', 25),
(7, 'Year Mixer', 'Talk to a student from a different year.', 'different_year', 1, 'easy', 20),
(8, 'Language Exchange', 'Have a conversation with someone who selected a different language preference.', 'language_exchange', 1, 'medium', 25),
(9, 'Interest Match', 'Talk to someone who shares one of your interests.', 'shared_interest', 1, 'medium', 25),
(10, 'Step Outside', 'Have a conversation with someone you haven''t matched with before.', 'new_connection', 1, 'easy', 20),
(11, 'Double Connect', 'Complete 2 different conversations.', 'unique_connections', 2, 'easy', 20),
(12, 'Triple Connect', 'Complete 3 different conversations.', 'unique_connections', 3, 'medium', 25),
(13, 'Department Bridge', 'Connect with someone from another department.', 'different_department', 1, 'medium', 25),
(14, 'Fresh Perspective', 'Talk to someone from a different academic year.', 'different_year', 1, 'easy', 20),
(15, 'New Voice', 'Have your first conversation of the day.', 'conversations', 1, 'easy', 20),
(16, 'Conversation Starter', 'Complete 1 conversation using a suggested conversation starter.', 'starter_used', 1, 'medium', 25),
(17, 'Keep the Streak', 'Complete at least 1 conversation today.', 'conversations', 1, 'easy', 20),
(18, 'Social Sprint', 'Complete 2 conversations today.', 'conversations', 2, 'easy', 20),
(19, 'Campus Connector', 'Connect with 2 different students today.', 'unique_connections', 2, 'easy', 20),
(20, 'Talk Across Years', 'Complete a conversation with someone from another year.', 'different_year', 1, 'easy', 20),
(21, 'Branch Out', 'Complete a conversation with someone from another department.', 'different_department', 1, 'medium', 25),
(22, 'Common Ground', 'Find someone who shares an interest with you and complete a conversation.', 'shared_interest', 1, 'medium', 25),
(23, 'New Perspective', 'Talk to someone with a different communication-level preference.', 'different_level', 1, 'medium', 25),
(24, 'Two Voices', 'Complete 2 conversations with different students.', 'unique_connections', 2, 'easy', 20),
(25, 'Three Voices', 'Complete 3 conversations with different students.', 'unique_connections', 3, 'medium', 25),
(26, 'Conversation Explorer', 'Complete a conversation with a student outside your department and year.', 'cross_match', 1, 'hard', 30),
(27, 'Talk & Connect', 'Complete 1 conversation and connect with someone new.', 'new_connection', 1, 'easy', 20),
(28, 'Language Bridge', 'Complete a conversation with a student who has a different language preference.', 'language_exchange', 1, 'medium', 25),
(29, 'Interest Explorer', 'Complete conversations around 2 different shared interests.', 'shared_interest', 2, 'medium', 25),
(30, 'Social Duo', 'Complete 2 conversations with new students.', 'new_connection', 2, 'medium', 25),
(31, 'Campus Voices', 'Complete 3 conversations with students from your campus.', 'conversations', 3, 'medium', 25),
(32, 'Beyond Your Circle', 'Talk to someone you have never connected with before.', 'new_connection', 1, 'easy', 20),
(33, 'Communication Boost', 'Complete 2 conversations today.', 'conversations', 2, 'easy', 20),
(34, 'Confidence Builder', 'Complete 1 conversation and finish it successfully.', 'conversations', 1, 'easy', 20),
(35, 'Talk Across Departments', 'Complete 2 conversations with students from different departments.', 'different_department', 2, 'hard', 30),
(36, 'Talk Across Years 2', 'Complete 2 conversations with students from different academic years.', 'different_year', 2, 'medium', 25),
(37, 'Interest Connector', 'Complete 2 conversations with students who share your interests.', 'shared_interest', 2, 'medium', 25),
(38, 'Match Explorer', 'Complete conversations with 2 different students.', 'unique_connections', 2, 'easy', 20),
(39, 'Campus Network', 'Complete 3 conversations with 3 different students.', 'unique_connections', 3, 'medium', 25),
(40, 'Conversation Marathon', 'Complete 4 conversations today.', 'conversations', 4, 'hard', 30),
(41, 'New Faces', 'Connect with 2 students you have never spoken with before.', 'new_connection', 2, 'medium', 25),
(42, 'Cross-Campus Connection', 'Complete a conversation with someone outside your usual matching preferences.', 'cross_match', 1, 'hard', 30),
(43, 'Talk & Discover', 'Complete 2 conversations with students having different interests.', 'different_interest', 2, 'medium', 25),
(44, 'Social Explorer', 'Complete 3 conversations with different students.', 'unique_connections', 3, 'medium', 25),
(45, 'Meet & Speak', 'Complete 1 conversation with a new student.', 'new_connection', 1, 'easy', 20),
(46, 'Conversation Champion', 'Complete 4 conversations today.', 'conversations', 4, 'hard', 30),
(47, 'Network Builder', 'Connect with 3 different students today.', 'unique_connections', 3, 'medium', 25),
(48, 'Campus Mixer', 'Complete conversations with students from 2 different departments.', 'different_department', 2, 'hard', 30),
(49, 'Break Your Routine', 'Complete a conversation with someone outside your previous conversation history.', 'new_connection', 1, 'medium', 25),
(50, 'Campus Connector Challenge', 'Complete 3 conversations with 3 different students.', 'unique_connections', 3, 'medium', 25);
