-- ==============================================================================
-- PHASE 6: COLLYNK TEAM COMMITMENT & CONTINUITY SYSTEM SCHEMA
-- GitHub + Notion + Zoom Integration, Member Agreements, Handover & Accountability
-- ==============================================================================

-- 1. ENUMS FOR CONTINUITY SYSTEM
ALTER TYPE public.task_status ADD VALUE IF NOT EXISTS 'Blocked';
ALTER TYPE public.task_status ADD VALUE IF NOT EXISTS 'Assigned';
ALTER TYPE public.task_status ADD VALUE IF NOT EXISTS 'Backlog';

DO $$ BEGIN
    CREATE TYPE member_continuity_status AS ENUM (
        'Invited', 'Active', 'Inactive', 'Exit Requested', 'Handover Pending', 'Exited', 'Removed'
    );
EXCEPTION WHEN duplicate_object THEN null;
END $$;


DO $$ BEGIN
    CREATE TYPE agreement_status AS ENUM ('Draft', 'Active', 'Archived');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE exit_reason_type AS ENUM (
        'Personal', 'Academic', 'Placement', 'Lack of Interest', 'Conflict', 'Project Completed', 'Emergency', 'Other'
    );
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE handover_status AS ENUM ('Pending', 'In Progress', 'Submitted', 'Approved', 'Rejected');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- 2. PROJECT ROLES & PERMISSIONS TABLE
CREATE TABLE IF NOT EXISTS public.project_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    role_type TEXT DEFAULT 'Custom', -- 'Project Owner', 'Project Leader', 'Developer', 'Designer', 'Tester', 'Documentation Manager', 'Custom'
    description TEXT,
    permissions JSONB DEFAULT '{
        "can_manage_tasks": true,
        "can_assign_tasks": false,
        "can_manage_members": false,
        "can_manage_integrations": false,
        "can_edit_agreement": false,
        "can_reassign_work": false,
        "can_approve_handover": false,
        "can_transfer_ownership": false
    }'::jsonb,
    is_custom BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure all new columns exist if public.project_roles was previously created in Phase 5
ALTER TABLE public.project_roles
ADD COLUMN IF NOT EXISTS role_type TEXT DEFAULT 'Custom',
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS permissions JSONB DEFAULT '{
    "can_manage_tasks": true,
    "can_assign_tasks": false,
    "can_manage_members": false,
    "can_manage_integrations": false,
    "can_edit_agreement": false,
    "can_reassign_work": false,
    "can_approve_handover": false,
    "can_transfer_ownership": false
}'::jsonb,
ADD COLUMN IF NOT EXISTS is_custom BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 3. PROJECT COMMITMENT AGREEMENTS & VERSIONS
CREATE TABLE IF NOT EXISTS public.project_agreements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE UNIQUE,
    current_version INT DEFAULT 1,
    status agreement_status DEFAULT 'Active',
    expected_duration TEXT DEFAULT '3 months',
    weekly_hours_commitment INT DEFAULT 8,
    meeting_frequency TEXT DEFAULT 'Weekly',
    task_deadline_policy TEXT DEFAULT 'Deadlines agreed upon during sprint planning. 24h advance notice for delays.',
    communication_rules TEXT DEFAULT 'Daily async check-ins on chat. Respond to mentions within 24 hours.',
    exit_notice_period TEXT DEFAULT '7 days notice requested, with emergency exits permitted immediately.',
    handover_requirements TEXT DEFAULT 'Complete documentation of in-progress code, open bugs, and credentials transfer.',
    ownership_rules TEXT DEFAULT 'Project code is shared among team members. Pre-existing individual IP remains with creator.',
    confidentiality_rules TEXT DEFAULT 'Do not share unreleased project credentials, API keys, or private team member data.',
    financial_policy TEXT DEFAULT 'All shared expenses must be unanimously approved. No monetary penalties or deposits.',
    dispute_resolution TEXT DEFAULT 'Discuss in team sync. If unresolved, project leader facilitates mediation.',
    custom_terms TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.agreement_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agreement_id UUID REFERENCES public.project_agreements(id) ON DELETE CASCADE,
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    version INT NOT NULL,
    terms_snapshot JSONB NOT NULL,
    change_summary TEXT,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(agreement_id, version)
);

CREATE TABLE IF NOT EXISTS public.agreement_acceptances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    agreement_id UUID REFERENCES public.project_agreements(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    accepted_version INT NOT NULL,
    accepted_at TIMESTAMPTZ DEFAULT NOW(),
    ip_hash TEXT,
    user_agent TEXT,
    is_latest BOOLEAN DEFAULT true,
    UNIQUE(project_id, user_id, accepted_version)
);

-- 4. UPDATE PROJECT MEMBERS WITH CONTINUITY ATTRIBUTES
ALTER TABLE public.project_members
ADD COLUMN IF NOT EXISTS role_id UUID REFERENCES public.project_roles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS membership_status member_continuity_status DEFAULT 'Active',
ADD COLUMN IF NOT EXISTS commitment_agreed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS agreed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS assigned_responsibilities TEXT,
ADD COLUMN IF NOT EXISTS current_responsibilities TEXT,
ADD COLUMN IF NOT EXISTS emergency_contact_info TEXT,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- 5. ENHANCE PROJECT TASKS WITH CONTINUITY & INTEGRATION FIELDS
ALTER TABLE public.project_tasks
ADD COLUMN IF NOT EXISTS assignee_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS backup_member_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS estimated_effort_hours NUMERIC DEFAULT 2,
ADD COLUMN IF NOT EXISTS actual_effort_hours NUMERIC,
ADD COLUMN IF NOT EXISTS github_issue_url TEXT,
ADD COLUMN IF NOT EXISTS github_pr_url TEXT,
ADD COLUMN IF NOT EXISTS notion_page_url TEXT,
ADD COLUMN IF NOT EXISTS zoom_meeting_id UUID,
ADD COLUMN IF NOT EXISTS completion_evidence TEXT,
ADD COLUMN IF NOT EXISTS blocked_reason TEXT,
ADD COLUMN IF NOT EXISTS difficulty TEXT DEFAULT 'Medium'; -- 'Easy', 'Medium', 'Hard', 'Complex'

-- 6. PROJECT INTEGRATIONS REPOSITORY & METADATA
CREATE TABLE IF NOT EXISTS public.project_integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE UNIQUE,
    github_repo_owner TEXT,
    github_repo_name TEXT,
    github_repo_url TEXT,
    github_webhook_active BOOLEAN DEFAULT false,
    github_default_branch TEXT DEFAULT 'main',
    notion_workspace_name TEXT,
    notion_workspace_url TEXT,
    notion_database_id TEXT,
    notion_last_synced_at TIMESTAMPTZ,
    zoom_account_email TEXT,
    zoom_default_room_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. GITHUB TRACKED ITEMS
CREATE TABLE IF NOT EXISTS public.github_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES public.project_tasks(id) ON DELETE SET NULL,
    issue_number INT NOT NULL,
    title TEXT NOT NULL,
    state TEXT DEFAULT 'open', -- 'open', 'closed'
    html_url TEXT NOT NULL,
    assignee_github_username TEXT,
    author_github_username TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, issue_number)
);

CREATE TABLE IF NOT EXISTS public.github_pull_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES public.project_tasks(id) ON DELETE SET NULL,
    pr_number INT NOT NULL,
    title TEXT NOT NULL,
    state TEXT DEFAULT 'open', -- 'open', 'closed', 'merged'
    html_url TEXT NOT NULL,
    author_github_username TEXT,
    review_status TEXT DEFAULT 'pending', -- 'pending', 'approved', 'changes_requested'
    is_merged BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, pr_number)
);

-- 8. NOTION TRACKED DOCUMENTATION PAGES
CREATE TABLE IF NOT EXISTS public.notion_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    page_type TEXT NOT NULL, -- 'Overview', 'Problem Statement', 'Architecture', 'Handover', etc.
    notion_url TEXT NOT NULL,
    notion_page_id TEXT,
    last_synced_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, title)
);

DO $$ BEGIN
    ALTER TABLE public.notion_pages
    ADD CONSTRAINT notion_pages_project_id_title_key UNIQUE (project_id, title);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN null;
END $$;

-- 9. ZOOM MEETINGS & MEETING NOTES
CREATE TABLE IF NOT EXISTS public.meeting_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    meeting_id UUID REFERENCES public.project_meetings(id) ON DELETE SET NULL,
    recorded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    summary TEXT NOT NULL,
    decisions TEXT,
    tasks_assigned TEXT,
    issues_discussed TEXT,
    notion_synced BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. MEMBER EXIT REQUESTS & HANDOVERS
CREATE TABLE IF NOT EXISTS public.exit_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    reason exit_reason_type NOT NULL,
    custom_reason TEXT,
    preferred_exit_date DATE DEFAULT CURRENT_DATE + INTERVAL '7 days',
    is_emergency BOOLEAN DEFAULT false,
    can_assist_handover BOOLEAN DEFAULT true,
    message TEXT,
    status member_continuity_status DEFAULT 'Exit Requested',
    assigned_tasks_count INT DEFAULT 0,
    open_prs_count INT DEFAULT 0,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.handover_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    exit_request_id UUID REFERENCES public.exit_requests(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    status handover_status DEFAULT 'Pending',
    completed_work_summary TEXT NOT NULL,
    pending_work_summary TEXT NOT NULL,
    known_bugs_issues TEXT,
    credentials_resources TEXT,
    recommended_next_steps TEXT,
    notion_page_url TEXT,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewer_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. PROJECT ACTIVITY & CONTINUITY LOGS
CREATE TABLE IF NOT EXISTS public.project_activity_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action_type TEXT NOT NULL, -- 'AGREEMENT_ACCEPTED', 'MEMBER_EXIT_INITIATED', 'HANDOVER_APPROVED', 'TASK_REASSIGNED', 'OWNERSHIP_TRANSFERRED', etc.
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 12. ACCESS REVIEWS & REVOCATIONS AUDIT
CREATE TABLE IF NOT EXISTS public.access_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
    target_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    github_access_revoked BOOLEAN DEFAULT false,
    notion_access_revoked BOOLEAN DEFAULT false,
    zoom_meeting_access_revoked BOOLEAN DEFAULT false,
    internal_access_revoked BOOLEAN DEFAULT false,
    notes TEXT,
    completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.project_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agreement_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.github_pull_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notion_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.handover_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_reviews ENABLE ROW LEVEL SECURITY;

-- Helper Function: Is user a member or creator of a project
CREATE OR REPLACE FUNCTION public.is_project_collaborator(proj_id UUID, usr_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.project_members
        WHERE project_id = proj_id AND user_id = usr_id
    ) OR EXISTS (
        SELECT 1 FROM public.projects
        WHERE id = proj_id AND creator_id = usr_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS: Project Agreements
DROP POLICY IF EXISTS "Collaborators can view project agreement" ON public.project_agreements;
CREATE POLICY "Collaborators can view project agreement" ON public.project_agreements
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Project creators can manage agreements" ON public.project_agreements;
CREATE POLICY "Project creators can manage agreements" ON public.project_agreements
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid())
    );

-- RLS: Agreement Acceptances
DROP POLICY IF EXISTS "Users can view relevant acceptances" ON public.agreement_acceptances;
CREATE POLICY "Users can view relevant acceptances" ON public.agreement_acceptances
    FOR SELECT USING (
        user_id = auth.uid() OR public.is_project_collaborator(project_id, auth.uid())
    );

DROP POLICY IF EXISTS "Users can accept agreements" ON public.agreement_acceptances;
CREATE POLICY "Users can accept agreements" ON public.agreement_acceptances
    FOR INSERT WITH CHECK (user_id = auth.uid());

-- RLS: Exit Requests & Handover Documents
DROP POLICY IF EXISTS "Collaborators can view exit requests" ON public.exit_requests;
CREATE POLICY "Collaborators can view exit requests" ON public.exit_requests
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Members can initiate their own exit" ON public.exit_requests;
CREATE POLICY "Members can initiate their own exit" ON public.exit_requests
    FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Leaders can update exit requests" ON public.exit_requests;
CREATE POLICY "Leaders can update exit requests" ON public.exit_requests
    FOR UPDATE USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can view handovers" ON public.handover_documents;
CREATE POLICY "Collaborators can view handovers" ON public.handover_documents
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Exiting members can create handover" ON public.handover_documents;
CREATE POLICY "Exiting members can create handover" ON public.handover_documents
    FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Exiting members & leaders can update handover" ON public.handover_documents;
CREATE POLICY "Exiting members & leaders can update handover" ON public.handover_documents
    FOR UPDATE USING (
        user_id = auth.uid() OR public.is_project_collaborator(project_id, auth.uid())
    );

-- RLS: Integrations, GitHub, Notion, Zoom Notes
DROP POLICY IF EXISTS "Collaborators can view integrations" ON public.project_integrations;
CREATE POLICY "Collaborators can view integrations" ON public.project_integrations
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Leaders can manage integrations" ON public.project_integrations;
CREATE POLICY "Leaders can manage integrations" ON public.project_integrations
    FOR ALL USING (
        EXISTS (SELECT 1 FROM public.projects WHERE id = project_id AND creator_id = auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.project_members pm
            JOIN public.project_roles pr ON pm.role_id = pr.id
            WHERE pm.project_id = project_integrations.project_id
            AND pm.user_id = auth.uid()
            AND pr.permissions IS NOT NULL
            AND (pr.permissions->>'can_manage_integrations')::boolean = true
        )
    );

DROP POLICY IF EXISTS "Collaborators can view GitHub issues" ON public.github_issues;
CREATE POLICY "Collaborators can view GitHub issues" ON public.github_issues
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can view GitHub PRs" ON public.github_pull_requests;
CREATE POLICY "Collaborators can view GitHub PRs" ON public.github_pull_requests
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can view Notion pages" ON public.notion_pages;
CREATE POLICY "Collaborators can view Notion pages" ON public.notion_pages
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can view meeting notes" ON public.meeting_notes;
CREATE POLICY "Collaborators can view meeting notes" ON public.meeting_notes
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can create meeting notes" ON public.meeting_notes;
CREATE POLICY "Collaborators can create meeting notes" ON public.meeting_notes
    FOR INSERT WITH CHECK (public.is_project_collaborator(project_id, auth.uid()));

-- RLS: Activity Logs
DROP POLICY IF EXISTS "Collaborators can view activity logs" ON public.project_activity_logs;
CREATE POLICY "Collaborators can view activity logs" ON public.project_activity_logs
    FOR SELECT USING (public.is_project_collaborator(project_id, auth.uid()));

DROP POLICY IF EXISTS "Collaborators can insert activity logs" ON public.project_activity_logs;
CREATE POLICY "Collaborators can insert activity logs" ON public.project_activity_logs
    FOR INSERT WITH CHECK (public.is_project_collaborator(project_id, auth.uid()));

