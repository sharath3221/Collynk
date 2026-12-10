export type ProjectDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type ProjectType = 'Learning' | 'Hackathon' | 'Startup' | 'Research' | 'Personal' | 'College Assignment' | 'Open Source';
export type ProjectMeetingPref = 'Online' | 'Offline' | 'Hybrid';
export type ProjectVisibility = 'Public' | 'College Only' | 'Invite Only';
export type ProjectStatus = 'Recruiting' | 'In Progress' | 'Completed' | 'Draft' | 'Cancelled';
export type CompletionStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Submitted For Verification'
  | 'Team Review'
  | 'Disputed'
  | 'Verified Completed'
  | 'Cancelled';
export type JoinRequestStatus = 'Pending' | 'Accepted' | 'Rejected';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed' | 'Blocked' | 'Backlog' | 'Assigned';

export interface ProjectRole {
  id: string;
  project_id: string;
  title: string;
  role_type?: string;
  description?: string;
  required_skills: string[];
  is_filled: boolean;
  vacant_since?: string;
  vacated_by?: string;
  created_at: string;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  role_id?: string;
  membership_status?: string;
  commitment_agreed?: boolean;
  agreed_at?: string;
  assigned_responsibilities?: string;
  joined_at: string;
  profiles?: {
    id?: string;
    name: string;
    avatar_url?: string;
    college_name?: string;
    department?: string;
  };
}

export interface ProjectTask {
  id: string;
  project_id: string;
  title: string;
  description?: string;
  priority: TaskPriority;
  status: TaskStatus;
  assignee_id?: string;
  backup_member_id?: string;
  creator_id?: string;
  deadline?: string;
  estimated_effort_hours?: number;
  actual_effort_hours?: number;
  github_issue_url?: string;
  github_pr_url?: string;
  notion_page_url?: string;
  zoom_meeting_id?: string;
  completion_evidence?: string;
  blocked_reason?: string;
  difficulty?: string;
  created_at: string;
  updated_at?: string;
  assignee?: {
    id?: string;
    name: string;
    avatar_url?: string;
  };
  backup_member?: {
    id?: string;
    name: string;
    avatar_url?: string;
  };
}

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  project_goal?: string;
  difficulty: ProjectDifficulty;
  project_type: ProjectType;
  timeline_expected?: string;
  meeting_preference: ProjectMeetingPref;
  github_url?: string;
  demo_url?: string;
  banner_url?: string;
  notion_url?: string;
  zoom_meeting_url?: string;
  visibility: ProjectVisibility;
  status: ProjectStatus;
  completion_status?: CompletionStatus;
  commitment_deposit_amount?: number;
  deposit_required?: boolean;
  project_duration?: string;
  start_date?: string;
  expected_completion_date?: string;
  roles_responsibilities_summary?: string;
  weekly_contribution_expectation?: string;
  meeting_schedule?: string;
  task_deadlines_policy?: string;
  required_skills?: string[];
  creator_id: string;
  max_members: number;
  remote_only: boolean;
  created_at: string;
  updated_at: string;

  // Joined relations (optional, populated via API)
  creator?: any; // from profiles
  roles?: ProjectRole[];
  members?: ProjectMember[];
}

export interface ProjectMeeting {
  id: string;
  project_id: string;
  creator_id: string;
  title: string;
  scheduled_at: string;
  meeting_url: string;
  meeting_id?: string;
  passcode?: string;
  created_at: string;
  creator?: {
    id: string;
    name: string;
    avatar_url?: string;
  };
}
