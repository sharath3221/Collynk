-- ==============================================================================
-- MIGRATION: ADD NOTION & ZOOM INTEGRATIONS FOR PROJECT TRACKING
-- ==============================================================================

-- 1. Add Notion and Zoom columns to projects table
ALTER TABLE public.projects 
ADD COLUMN IF NOT EXISTS notion_url TEXT,
ADD COLUMN IF NOT EXISTS zoom_meeting_url TEXT;

-- 2. Ensure project_meetings table exists with full fields
CREATE TABLE IF NOT EXISTS public.project_meetings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    meeting_url TEXT NOT NULL,
    meeting_id TEXT,
    passcode TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure optional columns exist if table was previously created
ALTER TABLE public.project_meetings 
ADD COLUMN IF NOT EXISTS meeting_id TEXT,
ADD COLUMN IF NOT EXISTS passcode TEXT;

-- 3. Enable Row Level Security (RLS)
ALTER TABLE public.project_meetings ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for project_meetings

-- View meetings: Allowed if user is project member or project creator
DROP POLICY IF EXISTS "Project members can view meetings" ON public.project_meetings;
CREATE POLICY "Project members can view meetings" ON public.project_meetings
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.project_members
            WHERE project_members.project_id = project_meetings.project_id
            AND project_members.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.projects
            WHERE projects.id = project_meetings.project_id
            AND projects.creator_id = auth.uid()
        )
    );

-- Create meetings: Allowed if user is project member or project creator
DROP POLICY IF EXISTS "Project members can create meetings" ON public.project_meetings;
CREATE POLICY "Project members can create meetings" ON public.project_meetings
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.project_members
            WHERE project_members.project_id = project_meetings.project_id
            AND project_members.user_id = auth.uid()
        )
        OR EXISTS (
            SELECT 1 FROM public.projects
            WHERE projects.id = project_meetings.project_id
            AND projects.creator_id = auth.uid()
        )
    );

-- Delete meetings: Allowed if creator or project creator
DROP POLICY IF EXISTS "Meeting creators can delete meetings" ON public.project_meetings;
CREATE POLICY "Meeting creators can delete meetings" ON public.project_meetings
    FOR DELETE USING (
        creator_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.projects
            WHERE projects.id = project_meetings.project_id
            AND projects.creator_id = auth.uid()
        )
    );

