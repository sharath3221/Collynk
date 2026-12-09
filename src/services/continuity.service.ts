import { supabase } from '../lib/supabase';
import {
  ProjectAgreement,
  AgreementVersion,
  AgreementAcceptance,
  ProjectRoleDefinition,
  ExitRequest,
  HandoverDocument,
  ContinuityHealthReport,
  MemberContributionProfile,
  GitHubIssue,
  GitHubPullRequest,
  NotionProjectPage,
  MeetingNote,
} from '../types/continuity';

const BACKEND_URL = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'https://campusconnect-production-059f.up.railway.app';

export class ContinuityService {
  /**
   * Helper to get auth token
   */
  private static async getAuthHeaders(): Promise<Record<string, string>> {
    const { data: { session } } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token || ''}`,
    };
  }

  // ==========================================
  // 1. PROJECT COMMITMENT AGREEMENT
  // ==========================================

  /**
   * Fetch project agreement (or generate default template if not created yet)
   */
  static async getAgreement(projectId: string): Promise<ProjectAgreement> {
    try {
      const { data, error } = await supabase
        .from('project_agreements')
        .select('*')
        .eq('project_id', projectId)
        .maybeSingle();

      if (error && error.code !== 'PGRST116') {
        console.warn('Error fetching agreement:', error.message);
      }

      if (data) return data;

      // Default agreement values
      const defaultAgreement: Partial<ProjectAgreement> = {
        project_id: projectId,
        current_version: 1,
        status: 'Active',
        expected_duration: '3 months',
        weekly_hours_commitment: 8,
        meeting_frequency: 'Weekly',
        task_deadline_policy: 'Deadlines agreed upon during sprint planning. 24h advance notice for delays.',
        communication_rules: 'Daily async check-ins on chat. Respond to mentions within 24 hours.',
        exit_notice_period: '7 days notice requested, with emergency exits permitted immediately.',
        handover_requirements: 'Complete documentation of in-progress code, open bugs, and credentials transfer.',
        ownership_rules: 'Project code is shared among team members. Pre-existing individual IP remains with creator.',
        confidentiality_rules: 'Do not share unreleased project credentials, API keys, or private team member data.',
        financial_policy: 'All shared expenses must be unanimously approved. No monetary penalties or deposits.',
        dispute_resolution: 'Discuss in team sync. If unresolved, project leader facilitates mediation.',
      };

      const { data: inserted, error: insErr } = await supabase
        .from('project_agreements')
        .insert(defaultAgreement)
        .select()
        .single();

      if (!insErr && inserted) {
        // Record initial version
        await supabase.from('agreement_versions').insert({
          agreement_id: inserted.id,
          project_id: projectId,
          version: 1,
          terms_snapshot: inserted,
          change_summary: 'Initial Commitment Agreement created.',
        });
        return inserted;
      }

      return (inserted || defaultAgreement) as ProjectAgreement;
    } catch (e) {
      console.error('getAgreement error:', e);
      return {
        id: 'default',
        project_id: projectId,
        current_version: 1,
        status: 'Active',
        expected_duration: '3 months',
        weekly_hours_commitment: 8,
        meeting_frequency: 'Weekly',
        task_deadline_policy: '24h advance notice for delays',
        communication_rules: 'Daily async check-ins on chat',
        exit_notice_period: '7 days notice with immediate emergency exit allowed',
        handover_requirements: 'Document code, open bugs, credentials',
        ownership_rules: 'Shared team ownership; pre-existing IP protected',
        confidentiality_rules: 'Strictly protect project secrets and member privacy',
        financial_policy: 'Unanimous approval for expenses; no penalties',
        dispute_resolution: 'Peer mediation during sync',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    }
  }

  /**
   * Update Project Agreement and save a new version snapshot
   */
  static async updateAgreement(
    projectId: string,
    agreementId: string,
    updates: Partial<ProjectAgreement>,
    changeSummary?: string
  ): Promise<ProjectAgreement | null> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const currentAgreement = await this.getAgreement(projectId);
      const newVersion = (currentAgreement.current_version || 1) + 1;

      const { data, error } = await supabase
        .from('project_agreements')
        .update({
          ...updates,
          current_version: newVersion,
          updated_at: new Date().toISOString(),
        })
        .eq('id', agreementId)
        .select()
        .single();

      if (error) throw error;

      // Save version snapshot
      await supabase.from('agreement_versions').insert({
        agreement_id: agreementId,
        project_id: projectId,
        version: newVersion,
        terms_snapshot: data,
        change_summary: changeSummary || 'Agreement terms updated.',
        created_by: user?.id,
      });

      // Mark all previous acceptances as not latest
      await supabase
        .from('agreement_acceptances')
        .update({ is_latest: false })
        .eq('project_id', projectId);

      // Reset members commitment_agreed flag so they re-accept material changes
      await supabase
        .from('project_members')
        .update({ commitment_agreed: false })
        .eq('project_id', projectId);

      return data;
    } catch (e) {
      console.error('updateAgreement error:', e);
      return null;
    }
  }

  /**
   * Member accepts the Project Commitment Agreement
   */
  static async acceptAgreement(
    projectId: string,
    agreementId: string,
    version: number
  ): Promise<boolean> {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // 1. Insert or update acceptance
      const { error: accErr } = await supabase
        .from('agreement_acceptances')
        .upsert({
          project_id: projectId,
          agreement_id: agreementId,
          user_id: user.id,
          accepted_version: version,
          accepted_at: new Date().toISOString(),
          is_latest: true,
        }, { onConflict: 'project_id,user_id,accepted_version' });

      if (accErr) throw accErr;

      // 2. Mark project_members table
      await supabase
        .from('project_members')
        .update({
          commitment_agreed: true,
          agreed_at: new Date().toISOString(),
          membership_status: 'Active',
        })
        .eq('project_id', projectId)
        .eq('user_id', user.id);

      // 3. Log activity
      await supabase.from('project_activity_logs').insert({
        project_id: projectId,
        actor_id: user.id,
        action_type: 'AGREEMENT_ACCEPTED',
        description: `Member accepted Project Commitment Agreement (v${version}).`,
      });

      return true;
    } catch (e) {
      console.error('acceptAgreement error:', e);
      return false;
    }
  }

  /**
   * Check if member has accepted the latest agreement version
   */
  static async getMemberAcceptance(projectId: string, userId: string): Promise<AgreementAcceptance | null> {
    try {
      const { data } = await supabase
        .from('agreement_acceptances')
        .select('*')
        .eq('project_id', projectId)
        .eq('user_id', userId)
        .eq('is_latest', true)
        .maybeSingle();

      return data;
    } catch {
      return null;
    }
  }

  // ==========================================
  // 2. ROLES & MEMBER CONTINUITY
  // ==========================================

  /**
   * Fetch all roles for a project
   */
  static async getRoles(projectId: string): Promise<ProjectRoleDefinition[]> {
    try {
      const { data, error } = await supabase
        .from('project_roles')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (error) return [];
      return data || [];
    } catch {
      return [];
    }
  }

  /**
   * Create custom role
   */
  static async createCustomRole(
    projectId: string,
    roleData: { title: string; description?: string; permissions: any }
  ): Promise<ProjectRoleDefinition | null> {
    try {
      const { data, error } = await supabase
        .from('project_roles')
        .insert({
          project_id: projectId,
          title: roleData.title.trim(),
          role_type: 'Custom',
          description: roleData.description,
          permissions: roleData.permissions,
          is_custom: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (e) {
      console.error('createCustomRole error:', e);
      return null;
    }
  }

  /**
   * Update member role and responsibilities
   */
  static async updateMemberRole(
    projectId: string,
    userId: string,
    roleTitle: string,
    responsibilities?: string
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('project_members')
        .update({
          role: roleTitle,
          assigned_responsibilities: responsibilities || null,
          updated_at: new Date().toISOString(),
        })
        .eq('project_id', projectId)
        .eq('user_id', userId);

      return !error;
    } catch {
      return false;
    }
  }

  /**
   * Transfer project ownership
   */
  static async transferOwnership(projectId: string, newOwnerId: string): Promise<{ success: boolean; message?: string; error?: string }> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/transfer-ownership`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ newOwnerId }),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'Transfer failed' };
    }
  }

  // ==========================================
  // 3. MEMBER EXIT & HANDOVER WORKFLOW
  // ==========================================

  /**
   * Initiate Member Exit (Regular or Emergency)
   */
  static async initiateExit(
    projectId: string,
    exitData: {
      reason: string;
      custom_reason?: string;
      preferred_exit_date?: string;
      is_emergency?: boolean;
      can_assist_handover?: boolean;
      message?: string;
    }
  ): Promise<{ success: boolean; isEmergency?: boolean; error?: string }> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/exit`, {
        method: 'POST',
        headers,
        body: JSON.stringify(exitData),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'Exit request failed' };
    }
  }

  /**
   * Fetch exit requests for project
   */
  static async getExitRequests(projectId: string): Promise<ExitRequest[]> {
    try {
      const { data, error } = await supabase
        .from('exit_requests')
        .select(`
          *,
          user:user_id (id, name, avatar_url, college_name)
        `)
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      if (error) return [];
      return data || [];
    } catch {
      return [];
    }
  }

  /**
   * Submit Handover Document
   */
  static async submitHandover(
    projectId: string,
    handoverData: {
      exit_request_id?: string;
      completed_work_summary: string;
      pending_work_summary: string;
      known_bugs_issues?: string;
      credentials_resources?: string;
      recommended_next_steps?: string;
      notion_page_url?: string;
    }
  ): Promise<{ success: boolean; handover?: HandoverDocument; error?: string }> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/handover`, {
        method: 'POST',
        headers,
        body: JSON.stringify(handoverData),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'Handover submission failed' };
    }
  }

  /**
   * Leader approves Handover and reassigns unfinished tasks
   */
  static async approveHandover(
    projectId: string,
    approvalData: {
      handoverId?: string;
      exitRequestId: string;
      targetUserId: string;
      reviewerNotes?: string;
      taskReassignments?: Array<{ taskId: string; newAssigneeId: string }>;
    }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/handover/approve`, {
        method: 'POST',
        headers,
        body: JSON.stringify(approvalData),
      });
      return await res.json();
    } catch (e: any) {
      return { success: false, error: e.message || 'Approval failed' };
    }
  }

  // ==========================================
  // 4. CONTINUITY HEALTH & REPORTING
  // ==========================================

  /**
   * Compute and fetch Project Continuity Health Report
   */
  static async getHealthReport(projectId: string): Promise<ContinuityHealthReport> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/health`, {
        method: 'GET',
        headers,
      });

      if (res.ok) {
        return await res.json();
      }
      throw new Error('Failed to fetch from backend');
    } catch {
      // Fallback calculation using direct Supabase queries
      const { data: members } = await supabase.from('project_members').select('*').eq('project_id', projectId);
      const { data: tasks } = await supabase.from('project_tasks').select('*').eq('project_id', projectId);

      const allTasks = tasks || [];
      const completed = allTasks.filter(t => t.status === 'Completed');
      const singlePoints = allTasks.filter(t => t.status !== 'Completed' && t.assignee_id && !t.backup_member_id);

      return {
        projectId,
        activeMembersCount: (members || []).filter(m => m.membership_status !== 'Exited').length,
        exitedMembersCount: (members || []).filter(m => m.membership_status === 'Exited').length,
        totalTasksCount: allTasks.length,
        completedTasksCount: completed.length,
        blockedTasksCount: allTasks.filter(t => t.status === 'Blocked').length,
        completionRatePercent: allTasks.length === 0 ? 0 : Math.round((completed.length / allTasks.length) * 100),
        singlePointOfFailureTasks: singlePoints.map(t => ({ id: t.id, title: t.title })),
        unassignedTasks: allTasks.filter(t => !t.assignee_id && t.status !== 'Completed').map(t => ({ id: t.id, title: t.title })),
        unreviewedPRs: [],
        pendingExitRequests: [],
        recommendations: [
          'Assign backup members for active tasks to prevent roadblocks if a team member is absent.',
          'Keep your sprint board updated and document technical decisions in Notion.',
        ],
      };
    }
  }

  /**
   * Fetch private fair contribution profile
   */
  static async getContributionProfile(projectId: string, userId: string): Promise<MemberContributionProfile> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/contribution/${userId}`, {
        method: 'GET',
        headers,
      });

      if (res.ok) {
        return await res.json();
      }
      throw new Error('Failed');
    } catch {
      return {
        userId,
        userName: 'Teammate',
        roleTitle: 'Developer',
        membershipStatus: 'Active',
        assignedTasksCount: 0,
        completedTasksCount: 0,
        reviewedPrsCount: 0,
        documentedPagesCount: 1,
        effortHoursContributed: 0,
        hasAcceptedLatestAgreement: true,
      };
    }
  }

  /**
   * Generate 12 standard student project documentation templates in Notion
   */
  static async generateStandardNotionDocs(projectId: string): Promise<boolean> {
    try {
      const headers = await this.getAuthHeaders();
      const res = await fetch(`${BACKEND_URL}/api/continuity/${projectId}/notion/generate-docs`, {
        method: 'POST',
        headers,
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Fetch project activity logs
   */
  static async getActivityLogs(projectId: string): Promise<any[]> {
    try {
      const { data } = await supabase
        .from('project_activity_logs')
        .select('*, actor:actor_id(name, avatar_url)')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(25);

      return data || [];
    } catch {
      return [];
    }
  }
}

