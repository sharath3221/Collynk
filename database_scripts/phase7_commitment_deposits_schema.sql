-- ==============================================================================
-- PHASE 7: COLLYNK PROJECT COMMITMENT & 100% REFUNDABLE DEPOSIT SYSTEM SCHEMA
-- Secure Razorpay Deposits, Refunds Ledger, Completion Verification,
-- Exit Handovers, Disputes, Member Replacement & Immutable Audit Logs
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. EXTEND EXISTING ENUMS SAFELY
-- ------------------------------------------------------------------------------
ALTER TYPE public.member_continuity_status ADD VALUE IF NOT EXISTS 'Payment Pending';
ALTER TYPE public.member_continuity_status ADD VALUE IF NOT EXISTS 'Vacant';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'Draft';
ALTER TYPE public.project_status ADD VALUE IF NOT EXISTS 'Cancelled';

-- Ensure profiles has role column for system_admin checks (backward-compatible with campus_events_schema.sql)
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'standard';

-- Helper: Check if current authenticated user is system admin (no user-ID probe parameter)
CREATE OR REPLACE FUNCTION public.is_system_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'system_admin'
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- ------------------------------------------------------------------------------
-- 2. EXTEND PROJECTS TABLE WITH COMMITMENT DEPOSIT SETTINGS
-- ------------------------------------------------------------------------------
ALTER TABLE public.projects
ADD COLUMN IF NOT EXISTS commitment_deposit_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS deposit_required BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS completion_status TEXT NOT NULL DEFAULT 'Not Started',
ADD COLUMN IF NOT EXISTS project_duration TEXT,
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS expected_completion_date DATE,
ADD COLUMN IF NOT EXISTS roles_responsibilities_summary TEXT,
ADD COLUMN IF NOT EXISTS weekly_contribution_expectation TEXT,
ADD COLUMN IF NOT EXISTS meeting_schedule TEXT,
ADD COLUMN IF NOT EXISTS task_deadlines_policy TEXT,
ADD COLUMN IF NOT EXISTS required_skills TEXT[] DEFAULT '{}';

ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS chk_projects_deposit_non_negative;
ALTER TABLE public.projects
ADD CONSTRAINT chk_projects_deposit_non_negative
CHECK (commitment_deposit_amount >= 0);

ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS chk_projects_deposit_consistency;
ALTER TABLE public.projects
ADD CONSTRAINT chk_projects_deposit_consistency
CHECK (
    (deposit_required = false AND commitment_deposit_amount = 0)
    OR (deposit_required = true AND commitment_deposit_amount > 0)
);

ALTER TABLE public.projects DROP CONSTRAINT IF EXISTS chk_projects_completion_status;
ALTER TABLE public.projects
ADD CONSTRAINT chk_projects_completion_status
CHECK (completion_status IN (
    'Not Started',
    'In Progress',
    'Submitted For Verification',
    'Team Review',
    'Disputed',
    'Verified Completed',
    'Cancelled'
));

-- ------------------------------------------------------------------------------
-- 3. EXTEND PROJECT_MEMBERS, PROJECT_ROLES & PROJECT_TASKS
-- ------------------------------------------------------------------------------
ALTER TABLE public.project_members
ADD COLUMN IF NOT EXISTS exited_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS deposit_status TEXT NOT NULL DEFAULT 'Not Required',
ADD COLUMN IF NOT EXISTS replaced_member_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.project_members DROP CONSTRAINT IF EXISTS chk_project_members_deposit_status;
ALTER TABLE public.project_members
ADD CONSTRAINT chk_project_members_deposit_status
CHECK (deposit_status IN (
    'Not Required',
    'Payment Pending',
    'Deposit Paid',
    'Project In Progress',
    'Completion Verification',
    'Refund Processing',
    'Refund Completed',
    'Refund Under Review',
    'Refund Failed'
));

-- Extend project_roles to track vacancies cleanly when a member exits
ALTER TABLE public.project_roles
ADD COLUMN IF NOT EXISTS vacant_since TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS vacated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Extend project_tasks with compatibility columns requested by commitment dashboards
ALTER TABLE public.project_tasks
ADD COLUMN IF NOT EXISTS assigned_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS task_title TEXT,
ADD COLUMN IF NOT EXISTS task_status TEXT,
ADD COLUMN IF NOT EXISTS deadline_notified BOOLEAN NOT NULL DEFAULT false;

-- Keep assignee_id <-> assigned_user_id and title <-> task_title synchronized
CREATE OR REPLACE FUNCTION public.sync_project_task_aliases()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.assignee_id IS NULL AND NEW.assigned_user_id IS NOT NULL THEN
        NEW.assignee_id := NEW.assigned_user_id;
    ELSIF NEW.assigned_user_id IS NULL AND NEW.assignee_id IS NOT NULL THEN
        NEW.assigned_user_id := NEW.assignee_id;
    ELSIF TG_OP = 'UPDATE' AND NEW.assignee_id IS DISTINCT FROM OLD.assignee_id THEN
        NEW.assigned_user_id := NEW.assignee_id;
    ELSIF TG_OP = 'UPDATE' AND NEW.assigned_user_id IS DISTINCT FROM OLD.assigned_user_id THEN
        NEW.assignee_id := NEW.assigned_user_id;
    END IF;

    IF NEW.title IS NOT NULL THEN
        NEW.task_title := NEW.title;
    ELSIF NEW.task_title IS NOT NULL THEN
        NEW.title := NEW.task_title;
    END IF;

    IF NEW.status IS NOT NULL THEN
        NEW.task_status := NEW.status::text;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_sync_project_task_aliases ON public.project_tasks;
CREATE TRIGGER trg_sync_project_task_aliases
BEFORE INSERT OR UPDATE ON public.project_tasks
FOR EACH ROW EXECUTE FUNCTION public.sync_project_task_aliases();

UPDATE public.project_tasks
SET
    assigned_user_id = COALESCE(assigned_user_id, assignee_id),
    task_title = COALESCE(task_title, title),
    task_status = COALESCE(task_status, status::text);

-- ------------------------------------------------------------------------------
-- 4. EXTEND PROJECT AGREEMENTS & ACCEPTANCES
-- ------------------------------------------------------------------------------
ALTER TABLE public.project_agreements
ADD COLUMN IF NOT EXISTS agreement_version INT DEFAULT 1,
ADD COLUMN IF NOT EXISTS agreement_content JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS attendance_expectations TEXT DEFAULT 'Attend scheduled weekly/sprint syncs or notify teammates at least 24 hours in advance.',
ADD COLUMN IF NOT EXISTS leave_request_policy TEXT DEFAULT 'Submit leave requests with expected return dates in Project Workspace before taking time off.',
ADD COLUMN IF NOT EXISTS refund_conditions TEXT DEFAULT '100% of the commitment deposit is refunded to the original payment method upon verified project completion, valid emergency exit, or mutual team release with handover. Zero platform, leader, or admin fee deductions.',
ADD COLUMN IF NOT EXISTS completion_verification_process TEXT DEFAULT 'Project leader submits final deliverables; members confirm completion or raise disputes; Collynk verifies completion and initiates 100% Razorpay deposit refunds.';

UPDATE public.project_agreements
SET agreement_version = COALESCE(current_version, 1);

ALTER TABLE public.agreement_acceptances
ADD COLUMN IF NOT EXISTS agreement_version INT,
ADD COLUMN IF NOT EXISTS agreement_status TEXT NOT NULL DEFAULT 'Accepted',
ADD COLUMN IF NOT EXISTS assigned_role TEXT,
ADD COLUMN IF NOT EXISTS assigned_responsibilities TEXT;

ALTER TABLE public.agreement_acceptances DROP CONSTRAINT IF EXISTS chk_agreement_status;
ALTER TABLE public.agreement_acceptances
ADD CONSTRAINT chk_agreement_status
CHECK (agreement_status IN ('Accepted', 'Superseded', 'Revoked'));

-- Allow collaborators to insert initial default agreement safely while preserving creator control
DROP POLICY IF EXISTS "Users can accept agreements" ON public.agreement_acceptances;
CREATE POLICY "Users can accept agreements" ON public.agreement_acceptances
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

-- ------------------------------------------------------------------------------
-- 5. PROJECT DEPOSITS LEDGER (IMMUTABLE AMOUNT PROTECTION)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_deposits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    amount_paise INT NOT NULL CHECK (amount_paise > 0),
    currency TEXT NOT NULL DEFAULT 'INR',
    payment_status TEXT NOT NULL DEFAULT 'Payment Pending' CHECK (
        payment_status IN (
            'Payment Pending',
            'Authorized',
            'Captured',
            'Failed',
            'Refund Processing',
            'Refund Completed',
            'Refund Under Review',
            'Refund Failed'
        )
    ),
    razorpay_order_id TEXT UNIQUE,
    razorpay_payment_id TEXT UNIQUE,
    razorpay_signature TEXT,
    receipt_number TEXT UNIQUE,
    payment_method TEXT,
    failure_reason TEXT,
    agreement_acceptance_id UUID REFERENCES public.agreement_acceptances(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    captured_at TIMESTAMPTZ,
    refundable_until TIMESTAMPTZ,
    is_refunded BOOLEAN NOT NULL DEFAULT false,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate active/paid deposits for the same user on the same project
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_deposit_per_user_project
ON public.project_deposits (project_id, user_id)
WHERE payment_status IN ('Captured', 'Refund Processing', 'Refund Under Review');

CREATE INDEX IF NOT EXISTS idx_project_deposits_user ON public.project_deposits(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_deposits_project ON public.project_deposits(project_id, payment_status);

-- Prevent altering immutable financial fields once recorded
CREATE OR REPLACE FUNCTION public.protect_deposit_immutability()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.amount IS DISTINCT FROM NEW.amount
       OR OLD.amount_paise IS DISTINCT FROM NEW.amount_paise
       OR OLD.currency IS DISTINCT FROM NEW.currency
       OR OLD.user_id IS DISTINCT FROM NEW.user_id
       OR OLD.project_id IS DISTINCT FROM NEW.project_id THEN
        RAISE EXCEPTION 'Deposit financial amount, currency, user, and project cannot be modified after creation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_protect_deposit_immutability ON public.project_deposits;
CREATE TRIGGER trg_protect_deposit_immutability
BEFORE UPDATE ON public.project_deposits
FOR EACH ROW EXECUTE FUNCTION public.protect_deposit_immutability();

-- ------------------------------------------------------------------------------
-- 6. PROJECT REFUNDS LEDGER (STRICT 1-TO-1 DEPOSIT GUARANTEE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_refunds (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    deposit_id UUID NOT NULL UNIQUE REFERENCES public.project_deposits(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    original_amount NUMERIC(10,2) NOT NULL CHECK (original_amount > 0),
    refund_amount NUMERIC(10,2) NOT NULL CHECK (refund_amount >= 0 AND refund_amount <= original_amount),
    deduction_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (deduction_amount >= 0),
    deduction_reason TEXT,
    refund_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
        refund_status IN ('Pending', 'Under Review', 'Processing', 'Completed', 'Failed')
    ),
    razorpay_refund_id TEXT UNIQUE,
    razorpay_payment_id TEXT,
    refund_reason TEXT NOT NULL,
    trigger_source TEXT NOT NULL DEFAULT 'Project Completion' CHECK (
        trigger_source IN ('Project Completion', 'Member Exit', 'Emergency Exit', 'Project Cancellation', 'Admin Resolution')
    ),
    retry_count INT NOT NULL DEFAULT 0,
    last_error TEXT,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    initiated_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_refunds_user ON public.project_refunds(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_project_refunds_project ON public.project_refunds(project_id, refund_status);

-- ------------------------------------------------------------------------------
-- 7. PROJECT COMPLETION REQUESTS & MEMBER CONFIRMATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_completion_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    final_description TEXT NOT NULL,
    github_repo_link TEXT,
    documentation_link TEXT,
    deliverables TEXT NOT NULL,
    completion_summary TEXT NOT NULL,
    evidence_links JSONB NOT NULL DEFAULT '[]'::jsonb,
    verification_status TEXT NOT NULL DEFAULT 'Pending Member Review' CHECK (
        verification_status IN (
            'Pending Member Review',
            'Ready For Admin Verification',
            'Disputed',
            'Verified Completed',
            'Rejected'
        )
    ),
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ,
    verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    admin_notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_completion_requests_project ON public.project_completion_requests(project_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS public.project_completion_confirmations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    completion_request_id UUID NOT NULL REFERENCES public.project_completion_requests(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    decision TEXT NOT NULL CHECK (decision IN ('Confirmed', 'Disputed')),
    comments TEXT,
    responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(completion_request_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 8. PROJECT EXIT REQUESTS (WITH REFUND ELIGIBILITY & HANDOVER STATE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_exit_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    exit_reason TEXT NOT NULL,
    custom_reason TEXT,
    is_emergency BOOLEAN NOT NULL DEFAULT false,
    current_task_status TEXT,
    completed_work TEXT,
    pending_work TEXT,
    handover_docs TEXT,
    handover_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
        handover_status IN ('Pending', 'Submitted', 'Approved', 'Rejected', 'Emergency Auto-Approved')
    ),
    handover_reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    leader_notes TEXT,
    refund_decision TEXT NOT NULL DEFAULT 'Pending Review' CHECK (
        refund_decision IN (
            'Not Applicable',
            'Pending Review',
            'Full Refund Approved',
            'Partial Refund Approved',
            'Withheld By Agreement',
            'Under Admin Review'
        )
    ),
    refund_amount NUMERIC(10,2) DEFAULT 0,
    refund_decision_reason TEXT,
    status TEXT NOT NULL DEFAULT 'Exit Requested' CHECK (
        status IN ('Exit Requested', 'Handover Pending', 'Handover Approved', 'Exited', 'Disputed', 'Cancelled')
    ),
    preferred_exit_date DATE DEFAULT (CURRENT_DATE + INTERVAL '7 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_exit_requests_proj ON public.project_exit_requests(project_id, user_id);

-- ------------------------------------------------------------------------------
-- 9. PROJECT DISPUTES (COMPLETION, EXIT REFUND & DEPOSIT DISPUTES)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_disputes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    related_deposit_id UUID REFERENCES public.project_deposits(id) ON DELETE SET NULL,
    related_exit_request_id UUID REFERENCES public.project_exit_requests(id) ON DELETE SET NULL,
    related_completion_request_id UUID REFERENCES public.project_completion_requests(id) ON DELETE SET NULL,
    dispute_type TEXT NOT NULL CHECK (
        dispute_type IN ('Project Completion', 'Exit Refund', 'Deposit Issue', 'Task Fairness', 'Other')
    ),
    description TEXT NOT NULL,
    evidence_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
    dispute_status TEXT NOT NULL DEFAULT 'Open' CHECK (
        dispute_status IN ('Open', 'Under Review', 'Resolved', 'Dismissed')
    ),
    resolution TEXT,
    resolved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_disputes_status ON public.project_disputes(dispute_status, created_at DESC);

-- ------------------------------------------------------------------------------
-- 10. PAYMENT WEBHOOK EVENTS (IDEMPOTENT RAZORPAY WEBHOOK STORE)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL DEFAULT 'razorpay',
    provider_event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    razorpay_order_id TEXT,
    razorpay_payment_id TEXT,
    razorpay_refund_id TEXT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    processing_status TEXT NOT NULL DEFAULT 'Received' CHECK (
        processing_status IN ('Received', 'Processed', 'Ignored', 'Failed')
    ),
    error_message TEXT,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_webhook_events_type ON public.payment_webhook_events(event_type, received_at DESC);

-- ------------------------------------------------------------------------------
-- 11. IMMUTABLE AUDIT LOGS (APPEND-ONLY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_role TEXT,
    action TEXT NOT NULL,
    project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
    entity_type TEXT,
    entity_id UUID,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_project ON public.audit_logs(project_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs records are immutable and cannot be updated or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON public.audit_logs;
CREATE TRIGGER trg_immutable_audit_logs
BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- ------------------------------------------------------------------------------
-- 12. ROW LEVEL SECURITY (RLS) POLICIES
-- Note: Sensitive financial writes & verification execute strictly through Express
-- backend (service_role) after JWT + Razorpay signature verification.
-- ------------------------------------------------------------------------------
ALTER TABLE public.project_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_completion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_completion_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_exit_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Deposits: Student views own deposits, Project Leader views statuses for their project (no write access from client!)
DROP POLICY IF EXISTS "Users and leaders can view relevant deposits" ON public.project_deposits;
CREATE POLICY "Users and leaders can view relevant deposits" ON public.project_deposits
    FOR SELECT TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.creator_id = (SELECT auth.uid()))
        OR public.is_system_admin()
    );

-- Refunds: Student views own refunds, Project Leader views project refund statuses
DROP POLICY IF EXISTS "Users and leaders can view relevant refunds" ON public.project_refunds;
CREATE POLICY "Users and leaders can view relevant refunds" ON public.project_refunds
    FOR SELECT TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.creator_id = (SELECT auth.uid()))
        OR public.is_system_admin()
    );

-- Completion Requests: Collaborators and admins can view
DROP POLICY IF EXISTS "Collaborators can view completion requests" ON public.project_completion_requests;
CREATE POLICY "Collaborators can view completion requests" ON public.project_completion_requests
    FOR SELECT TO authenticated
    USING (
        public.is_project_collaborator(project_id, (SELECT auth.uid()))
        OR public.is_system_admin()
    );

-- Completion Confirmations: Collaborators and admins can view
DROP POLICY IF EXISTS "Collaborators can view completion confirmations" ON public.project_completion_confirmations;
CREATE POLICY "Collaborators can view completion confirmations" ON public.project_completion_confirmations
    FOR SELECT TO authenticated
    USING (
        public.is_project_collaborator(project_id, (SELECT auth.uid()))
        OR public.is_system_admin()
    );

-- Project Exit Requests: Collaborators and admins can view
DROP POLICY IF EXISTS "Collaborators can view project exit requests" ON public.project_exit_requests;
CREATE POLICY "Collaborators can view project exit requests" ON public.project_exit_requests
    FOR SELECT TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR public.is_project_collaborator(project_id, (SELECT auth.uid()))
        OR public.is_system_admin()
    );

-- Disputes: Reporter, project collaborators, and system admins can view; authenticated members can submit disputes
DROP POLICY IF EXISTS "Collaborators and admins can view disputes" ON public.project_disputes;
CREATE POLICY "Collaborators and admins can view disputes" ON public.project_disputes
    FOR SELECT TO authenticated
    USING (
        user_id = (SELECT auth.uid())
        OR public.is_project_collaborator(project_id, (SELECT auth.uid()))
        OR public.is_system_admin()
    );

DROP POLICY IF EXISTS "Members can create disputes" ON public.project_disputes;
CREATE POLICY "Members can create disputes" ON public.project_disputes
    FOR INSERT TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

-- Audit Logs: Project leaders & collaborators can view project audit logs; admins view all; nobody mutates
DROP POLICY IF EXISTS "Collaborators and admins can view audit logs" ON public.audit_logs;
CREATE POLICY "Collaborators and admins can view audit logs" ON public.audit_logs
    FOR SELECT TO authenticated
    USING (
        actor_id = (SELECT auth.uid())
        OR (project_id IS NOT NULL AND public.is_project_collaborator(project_id, (SELECT auth.uid())))
        OR public.is_system_admin()
    );

-- Webhook Events: Only system admins (and backend service_role) can view
DROP POLICY IF EXISTS "System admins can view webhook events" ON public.payment_webhook_events;
CREATE POLICY "System admins can view webhook events" ON public.payment_webhook_events
    FOR SELECT TO authenticated
    USING (public.is_system_admin());

-- Explicit Data API read-only grants for financial/audit tables (writes go through backend service_role)
GRANT SELECT ON public.project_deposits TO authenticated;
GRANT SELECT ON public.project_refunds TO authenticated;
GRANT SELECT ON public.project_completion_requests TO authenticated;
GRANT SELECT ON public.project_completion_confirmations TO authenticated;
GRANT SELECT ON public.project_exit_requests TO authenticated;
GRANT SELECT, INSERT ON public.project_disputes TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT SELECT ON public.payment_webhook_events TO authenticated;

-- Restrict trigger helper execution
REVOKE ALL ON FUNCTION public.prevent_audit_log_mutation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_deposit_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_project_task_aliases() FROM PUBLIC, anon, authenticated;
