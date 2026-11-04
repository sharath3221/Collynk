export type ProjectDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type ProjectType = 'Learning' | 'Hackathon' | 'Startup' | 'Research' | 'Personal' | 'College Assignment' | 'Open Source';
export type ProjectMeetingPref = 'Online' | 'Offline' | 'Hybrid';
export type ProjectVisibility = 'Public' | 'College Only' | 'Invite Only';
export type ProjectStatus = 'Recruiting' | 'In Progress' | 'Completed';
export type JoinRequestStatus = 'Pending' | 'Accepted' | 'Rejected';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
export type TaskStatus = 'To Do' | 'In Progress' | 'Review' | 'Completed';

export interface ProjectRole {
  id: string;
  project_id: string;
  title: string;
  required_skills: string[];
  is_filled: boolean;
  created_at: string;
}

export interface ProjectMember {
  id: string;
  project_id: string;
  user_id: string;
  role: string;
  joined_at: string;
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
