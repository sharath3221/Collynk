-- ==============================================================================
-- PHASE 5: STUDENT COLLABORATION & PROJECT HUB SCHEMA
-- ==============================================================================

-- 1. ENUMS
CREATE TYPE project_difficulty AS ENUM ('Beginner', 'Intermediate', 'Advanced');
CREATE TYPE project_type AS ENUM ('Learning', 'Hackathon', 'Startup', 'Research', 'Personal', 'College Assignment', 'Open Source');
CREATE TYPE project_meeting_pref AS ENUM ('Online', 'Offline', 'Hybrid');
CREATE TYPE project_visibility AS ENUM ('Public', 'College Only', 'Invite Only');
CREATE TYPE project_status AS ENUM ('Recruiting', 'In Progress', 'Completed');
CREATE TYPE join_request_status AS ENUM ('Pending', 'Accepted', 'Rejected');
CREATE TYPE task_priority AS ENUM ('Low', 'Medium', 'High', 'Urgent');
CREATE TYPE task_status AS ENUM ('To Do', 'In Progress', 'Review', 'Completed');

-- 2. PROJECTS TABLE
CREATE TABLE IF NOT EXISTS public.projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    project_goal TEXT,
    difficulty project_difficulty DEFAULT 'Beginner',
    project_type project_type DEFAULT 'Personal',
    timeline_expected TEXT,
    meeting_preference project_meeting_pref DEFAULT 'Online',
    github_url TEXT,
    demo_url TEXT,
    banner_url TEXT,
    visibility project_visibility DEFAULT 'Public',
    status project_status DEFAULT 'Recruiting',
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    max_members INT DEFAULT 5,
    remote_only BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. PROJECT MEMBERS
CREATE TABLE IF NOT EXISTS public.project_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT DEFAULT 'Member', -- e.g., 'Admin', 'Member', 'Frontend Developer'
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, user_id)
);

-- 4. PROJECT ROLES (Roles Needed)
CREATE TABLE IF NOT EXISTS public.project_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    required_skills TEXT[] DEFAULT '{}',
    is_filled BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. JOIN REQUESTS
CREATE TABLE IF NOT EXISTS public.project_join_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    role_id UUID REFERENCES public.project_roles(id) ON DELETE SET NULL,
    message TEXT,
    status join_request_status DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, user_id)
);

-- 6. TASKS
CREATE TABLE IF NOT EXISTS public.project_tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    priority task_priority DEFAULT 'Medium',
    status task_status DEFAULT 'To Do',
    assignee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    deadline TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. TASK COMMENTS
CREATE TABLE IF NOT EXISTS public.project_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID REFERENCES public.project_tasks(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. PROJECT FILES
CREATE TABLE IF NOT EXISTS public.project_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    uploader_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. PROJECT MEETINGS
CREATE TABLE IF NOT EXISTS public.project_meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    meeting_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. PROJECT CHAT
CREATE TABLE IF NOT EXISTS public.project_chat (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.project_notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. PROJECT PROGRESS
CREATE TABLE IF NOT EXISTS public.project_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE UNIQUE,
    completion_percentage INT DEFAULT 0,
    next_milestone TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 13. CERTIFICATES
CREATE TABLE IF NOT EXISTS public.project_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    certificate_type TEXT, -- e.g., 'Completion', 'Team Leader'
    certificate_url TEXT,
    issued_at TIMESTAMPTZ DEFAULT NOW()
);

-- 14. RATINGS
CREATE TABLE IF NOT EXISTS public.project_ratings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    rater_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    ratee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    communication INT CHECK (communication BETWEEN 1 AND 5),
    leadership INT CHECK (leadership BETWEEN 1 AND 5),
    technical_skills INT CHECK (technical_skills BETWEEN 1 AND 5),
    reliability INT CHECK (reliability BETWEEN 1 AND 5),
    teamwork INT CHECK (teamwork BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, rater_id, ratee_id)
);

-- 15. PORTFOLIO
CREATE TABLE IF NOT EXISTS public.project_portfolio (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    custom_role TEXT,
    custom_description TEXT,
    is_featured BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, project_id)
);

-- 16. PROJECT TAGS
CREATE TABLE IF NOT EXISTS public.project_tags (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    tag TEXT NOT NULL,
    UNIQUE(project_id, tag)
);

-- 17. PROJECT SKILLS
CREATE TABLE IF NOT EXISTS public.project_skills (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    skill TEXT NOT NULL,
    UNIQUE(project_id, skill)
);

-- 18. ACTIVITY LOG
CREATE TABLE IF NOT EXISTS public.project_activity (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 19. BOOKMARKS
CREATE TABLE IF NOT EXISTS public.project_bookmarks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, project_id)
);

-- 20. INVITES
CREATE TABLE IF NOT EXISTS public.project_invites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    inviter_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    invitee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    status join_request_status DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, invitee_id)
);

-- ==============================================================================
-- ENABLE RLS & POLICIES (Created after all tables exist to prevent circular dependencies)
-- ==============================================================================

-- Projects
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public and College projects are viewable by everyone" ON public.projects FOR SELECT USING (visibility = 'Public' OR visibility = 'College Only');
CREATE POLICY "Invite only projects viewable by members" ON public.projects FOR SELECT USING (visibility = 'Invite Only' AND EXISTS (SELECT 1 FROM public.project_members WHERE project_id = id AND user_id = auth.uid()));
CREATE POLICY "Authenticated users can create projects" ON public.projects FOR INSERT WITH CHECK (auth.uid() = creator_id);
CREATE POLICY "Project creators can update their projects" ON public.projects FOR UPDATE USING (auth.uid() = creator_id);
CREATE POLICY "Project creators can delete their projects" ON public.projects FOR DELETE USING (auth.uid() = creator_id);

-- Members
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members are viewable by everyone" ON public.project_members FOR SELECT USING (true);
CREATE POLICY "Admins can manage members" ON public.project_members FOR ALL USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- Roles
ALTER TABLE public.project_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project roles viewable by everyone" ON public.project_roles FOR SELECT USING (true);
CREATE POLICY "Admins can manage roles" ON public.project_roles FOR ALL USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- Join Requests
ALTER TABLE public.project_join_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their own requests and project admins can view all" ON public.project_join_requests FOR SELECT USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Users can create requests" ON public.project_join_requests FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Project admins can update requests" ON public.project_join_requests FOR UPDATE USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Users can delete their own requests" ON public.project_join_requests FOR DELETE USING (auth.uid() = user_id);

-- Tasks
ALTER TABLE public.project_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members can view tasks" ON public.project_tasks FOR SELECT USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_tasks.project_id AND user_id = auth.uid()));
CREATE POLICY "Project members can manage tasks" ON public.project_tasks FOR ALL USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_tasks.project_id AND user_id = auth.uid()));

-- Task Comments
ALTER TABLE public.project_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members can view and create comments" ON public.project_comments FOR ALL USING (EXISTS (SELECT 1 FROM public.project_tasks pt JOIN public.project_members pm ON pt.project_id = pm.project_id WHERE pt.id = public.project_comments.task_id AND pm.user_id = auth.uid()));

-- Files
ALTER TABLE public.project_files ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members can view and upload files" ON public.project_files FOR ALL USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_files.project_id AND user_id = auth.uid()));

-- Meetings
ALTER TABLE public.project_meetings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members can manage meetings" ON public.project_meetings FOR ALL USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_meetings.project_id AND user_id = auth.uid()));

-- Chat
ALTER TABLE public.project_chat ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Project members can chat" ON public.project_chat FOR ALL USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_chat.project_id AND user_id = auth.uid()));

-- Notifications
ALTER TABLE public.project_notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view and manage their own notifications" ON public.project_notifications FOR ALL USING (user_id = auth.uid());

-- Progress
ALTER TABLE public.project_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Progress viewable by everyone" ON public.project_progress FOR SELECT USING (true);
CREATE POLICY "Admins can update progress" ON public.project_progress FOR ALL USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- Certificates
ALTER TABLE public.project_certificates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Certificates viewable by everyone" ON public.project_certificates FOR SELECT USING (true);

-- Ratings
ALTER TABLE public.project_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ratings viewable by everyone" ON public.project_ratings FOR SELECT USING (true);
CREATE POLICY "Members can rate other members" ON public.project_ratings FOR INSERT WITH CHECK (auth.uid() = rater_id AND EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_ratings.project_id AND user_id = auth.uid()));

-- Portfolio
ALTER TABLE public.project_portfolio ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Portfolios viewable by everyone" ON public.project_portfolio FOR SELECT USING (true);
CREATE POLICY "Users can manage their portfolio" ON public.project_portfolio FOR ALL USING (auth.uid() = user_id);

-- Tags
ALTER TABLE public.project_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tags viewable by everyone" ON public.project_tags FOR SELECT USING (true);
CREATE POLICY "Admins can manage tags" ON public.project_tags FOR ALL USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- Skills
ALTER TABLE public.project_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Skills viewable by everyone" ON public.project_skills FOR SELECT USING (true);
CREATE POLICY "Admins can manage skills" ON public.project_skills FOR ALL USING (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));

-- Activity
ALTER TABLE public.project_activity ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Activity viewable by project members" ON public.project_activity FOR SELECT USING (EXISTS (SELECT 1 FROM public.project_members WHERE project_id = public.project_activity.project_id AND user_id = auth.uid()));

-- Bookmarks
ALTER TABLE public.project_bookmarks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view and manage their bookmarks" ON public.project_bookmarks FOR ALL USING (user_id = auth.uid());

-- Invites
ALTER TABLE public.project_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their invites" ON public.project_invites FOR SELECT USING (invitee_id = auth.uid() OR inviter_id = auth.uid());
CREATE POLICY "Admins can send invites" ON public.project_invites FOR INSERT WITH CHECK (EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid()));
CREATE POLICY "Invitees can update status" ON public.project_invites FOR UPDATE USING (invitee_id = auth.uid());
