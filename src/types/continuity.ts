export type MemberContinuityStatus = 
  | 'Invited' 
  | 'Active' 
  | 'Inactive' 
  | 'Exit Requested' 
  | 'Handover Pending' 
  | 'Exited' 
  | 'Removed';

export type RoleType = 
  | 'Project Owner' 
  | 'Project Leader' 
  | 'Developer' 
  | 'Designer' 
  | 'Tester' 
  | 'Documentation Manager' 
  | 'Custom';

export interface RolePermissions {
  can_manage_tasks: boolean;
  can_assign_tasks: boolean;
  can_manage_members: boolean;
  can_manage_integrations: boolean;
  can_edit_agreement: boolean;
  can_reassign_work: boolean;
  can_approve_handover: boolean;
  can_transfer_ownership: boolean;
}

export interface ProjectRoleDefinition {
  id: string;
  project_id: string;
  title: string;
  role_type: RoleType;
  description?: string;
  permissions: RolePermissions;
  is_custom: boolean;
  created_at: string;
}

export interface ProjectAgreement {
  id: string;
  project_id: string;
  current_version: number;
  status: 'Draft' | 'Active' | 'Archived';
  expected_duration: string;
  weekly_hours_commitment: number;
  meeting_frequency: string;
  task_deadline_policy: string;
  communication_rules: string;
  exit_notice_period: string;
  handover_requirements: string;
  ownership_rules: string;
  confidentiality_rules: string;
  financial_policy: string;
  dispute_resolution: string;
  custom_terms?: string;
  created_at: string;
  updated_at: string;
}

export interface AgreementVersion {
  id: string;
  agreement_id: string;
  project_id: string;
  version: number;
  terms_snapshot: Partial<ProjectAgreement>;
  change_summary?: string;
  created_by?: string;
  created_at: string;
}

export interface AgreementAcceptance {
  id: string;
  project_id: string;
  agreement_id: string;
  user_id: string;
  accepted_version: number;
  accepted_at: string;
  ip_hash?: string;
  user_agent?: string;
  is_latest: boolean;
  user?: {
    name: string;
    avatar_url?: string;
  };
}

export type ExitReasonType = 
  | 'Personal' 
  | 'Academic' 
  | 'Placement' 
  | 'Lack of Interest' 
  | 'Conflict' 
  | 'Project Completed' 
  | 'Emergency' 
  | 'Other';

export interface ExitRequest {
  id: string;
  project_id: string;
  user_id: string;
  reason: ExitReasonType;
  custom_reason?: string;
  preferred_exit_date: string;
  is_emergency: boolean;
  can_assist_handover: boolean;
  message?: string;
  status: MemberContinuityStatus;
  assigned_tasks_count: number;
  open_prs_count: number;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  user?: {
    id: string;
    name: string;
    avatar_url?: string;
    college_name?: string;
  };
}

export type HandoverStatus = 'Pending' | 'In Progress' | 'Submitted' | 'Approved' | 'Rejected';

export interface HandoverDocument {
  id: string;
  project_id: string;
  exit_request_id: string;
  user_id: string;
  status: HandoverStatus;
  completed_work_summary: string;
  pending_work_summary: string;
  known_bugs_issues?: string;
  credentials_resources?: string;
  recommended_next_steps?: string;
  notion_page_url?: string;
  reviewed_by?: string;
  reviewer_notes?: string;
  created_at: string;
  updated_at: string;
  user?: {
    id: string;
    name: string;
    avatar_url?: string;
  };
}

export interface GitHubIssue {
  id: string;
  project_id: string;
  task_id?: string;
  issue_number: number;
  title: string;
  state: 'open' | 'closed';
  html_url: string;
  assignee_github_username?: string;
  author_github_username?: string;
}

export interface GitHubPullRequest {
  id: string;
  project_id: string;
  task_id?: string;
  pr_number: number;
  title: string;
  state: 'open' | 'closed' | 'merged';
  html_url: string;
  author_github_username?: string;
  review_status: 'pending' | 'approved' | 'changes_requested';
  is_merged: boolean;
}

export interface NotionProjectPage {
  id: string;
  project_id: string;
  title: string;
  page_type: string;
  notion_url: string;
  notion_page_id?: string;
  last_synced_at: string;
}

export interface MeetingNote {
  id: string;
  project_id: string;
  meeting_id?: string;
  recorded_by?: string;
  summary: string;
  decisions?: string;
  tasks_assigned?: string;
  issues_discussed?: string;
  notion_synced: boolean;
  created_at: string;
  recorder?: {
    name: string;
  };
}

export interface ContinuityHealthReport {
  projectId: string;
  activeMembersCount: number;
  exitedMembersCount: number;
  totalTasksCount: number;
  completedTasksCount: number;
  blockedTasksCount: number;
  completionRatePercent: number;
  singlePointOfFailureTasks: Array<{
    id: string;
    title: string;
    assigneeName?: string;
  }>;
  unassignedTasks: Array<{
    id: string;
    title: string;
  }>;
  unreviewedPRs: Array<{
    id: string;
    pr_number: number;
    title: string;
  }>;
  pendingExitRequests: ExitRequest[];
  recommendations: string[];
}

export interface MemberContributionProfile {
  userId: string;
  userName: string;
  avatarUrl?: string;
  roleTitle: string;
  membershipStatus: MemberContinuityStatus;
  assignedTasksCount: number;
  completedTasksCount: number;
  reviewedPrsCount: number;
  documentedPagesCount: number;
  effortHoursContributed: number;
  hasAcceptedLatestAgreement: boolean;
}

