import { supabase } from '../lib/supabase';
import {
  JoinPreviewResponse,
  StudentDashboardData,
  ProjectDeposit,
  ProjectRefund,
  ProjectCompletionRequest,
  ProjectDispute,
  StudentDepositStatusLabel,
} from '../types/deposits';

const BACKEND_URL =
  process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'https://campusconnect-production-059f.up.railway.app';

class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function computeDepositLabel({
  deposit,
  refund,
  project,
  member,
}: {
  deposit: any;
  refund: any;
  project: any;
  member: any;
}): StudentDepositStatusLabel {
  if (!deposit && (!project?.deposit_required || Number(project?.commitment_deposit_amount || 0) === 0)) {
    return project?.completion_status === 'Submitted For Verification' || project?.completion_status === 'Team Review'
      ? 'Completion Verification'
      : 'Project In Progress';
  }
  if (refund?.refund_status === 'Completed' || deposit?.payment_status === 'Refund Completed') return 'Refund Completed';
  if (refund?.refund_status === 'Processing' || deposit?.payment_status === 'Refund Processing') return 'Refund Processing';
  if (refund?.refund_status === 'Under Review' || deposit?.payment_status === 'Refund Under Review') return 'Refund Under Review';
  if (deposit?.payment_status === 'Refund Failed') return 'Refund Processing';
  if (
    project?.completion_status === 'Submitted For Verification' ||
    project?.completion_status === 'Team Review' ||
    project?.completion_status === 'Disputed'
  ) {
    return 'Completion Verification';
  }
  if (deposit?.payment_status === 'Captured') {
    return member?.deposit_status === 'Project In Progress' ? 'Project In Progress' : 'Deposit Paid';
  }
  return 'Payment Pending';
}

function buildFallbackAgreementTerms(project: any) {
  return {
    participation_requirements: `Actively contribute to "${project?.title || 'the project'}" (${project?.weekly_hours || 8} hrs/week over ${project?.project_duration || 'Flexible'}).`,
    assigned_responsibilities: project?.roles_responsibilities_summary || 'Deliver assigned role milestones and update Kanban task status regularly.',
    expected_weekly_contribution: project?.weekly_contribution_expectation || `${project?.weekly_hours || 8} hours per week`,
    project_deadlines: project?.task_deadline_policy || 'Adhere to scheduled milestones and alert the team 24h in advance of blockers.',
    communication_policies: project?.communication_rules || 'Respond to team mentions within 24 hours and update task progress.',
    attendance_expectations: project?.meeting_schedule || 'Weekly team sync attendance',
    leave_request_rules: 'Request planned leave at least 48 hours ahead with temporary task handoff.',
    exit_rules: 'Regular exits require handover documentation. Immediate emergency exit supported with fair Admin review.',
    full_refund_conditions: Number(project?.commitment_deposit_amount || 0) > 0
      ? `100% of your ₹${project.commitment_deposit_amount} refundable commitment deposit is returned with ₹0 deductions after completion verification or project cancellation.`
      : 'Free project (₹0 commitment deposit).',
    completion_verification_process: 'Leader submits deliverables → Team confirms or disputes → Collynk Admin verifies → 100% deposit refund triggered.',
    dispute_resolution_policy: 'Disputes regarding exits, completion, or refunds are reviewed transparently by an authorized Collynk Admin.',
    intellectual_property_terms: 'Collaborative project outputs remain shared with contributors; prior personal IP remains with its creator.',
  };
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    throw new Error('Authentication required. Please log in again.');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session.access_token}`,
  };
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers || {}) },
  });
  const rawText = await res.text();
  let data: any = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    const message =
      data?.error ||
      (res.status === 404
        ? `Commitment service route (${path}) is unavailable on the backend server (404).`
        : `Request failed with status ${res.status}`);
    throw new ApiError(message, res.status, data?.code);
  }
  return data as T;
}

async function fallbackGetStudentDashboard(): Promise<StudentDashboardData> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Authentication required. Please log in again.');

  const [memRes, taskRes, depRes, refRes, accRes] = await Promise.all([
    supabase
      .from('project_members')
      .select(`
        *,
        project:project_id (
          id, title, description, category, status, completion_status,
          commitment_deposit_amount, deposit_required, project_duration,
          start_date, expected_completion_date, creator_id, github_url, notion_url
        )
      `)
      .eq('user_id', user.id)
      .order('joined_at', { ascending: false }),
    supabase
      .from('project_tasks')
      .select('*')
      .or(`assignee_id.eq.${user.id},assigned_user_id.eq.${user.id}`),
    supabase.from('project_deposits').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('project_refunds').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('agreement_acceptances').select('*').eq('user_id', user.id).eq('is_latest', true),
  ]);

  if (memRes.error) throw new Error(memRes.error.message);

  const deposits = depRes.error ? [] : (depRes.data || []);
  const refunds = refRes.error ? [] : (refRes.data || []);
  const allTasks = taskRes.error ? [] : (taskRes.data || []);
  const acceptances = accRes.error ? [] : (accRes.data || []);

  const projects = (memRes.data || []).map((mem: any) => {
    const proj = mem.project;
    const pid = mem.project_id;
    const myTasks = allTasks.filter((t: any) => t.project_id === pid);
    const completedTasks = myTasks.filter((t: any) => t.status === 'Completed');
    const pendingTasks = myTasks.filter((t: any) => t.status !== 'Completed');
    const upcomingDeadlines = pendingTasks
      .filter((t: any) => t.deadline)
      .sort((a: any, b: any) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

    const deposit =
      deposits.find(
        (d: any) =>
          d.project_id === pid &&
          ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review', 'Refund Failed'].includes(d.payment_status)
      ) ||
      deposits.find((d: any) => d.project_id === pid) ||
      null;

    const refund = deposit ? refunds.find((r: any) => r.deposit_id === deposit.id) || null : null;
    const acceptance = acceptances.find((a: any) => a.project_id === pid) || null;
    const statusLabel = computeDepositLabel({ deposit, refund, project: proj, member: mem });
    const effortHours = myTasks.reduce(
      (sum: number, t: any) => sum + Number(t.actual_effort_hours || t.estimated_effort_hours || 0),
      0
    );

    return {
      project: proj,
      membership: mem,
      role: mem.role,
      duration: proj?.project_duration || 'Flexible',
      assignedTasksCount: myTasks.length,
      completedTasksCount: completedTasks.length,
      pendingTasksCount: pendingTasks.length,
      upcomingDeadlines,
      effortHoursContributed: effortHours,
      agreementStatus: acceptance ? `Accepted (v${acceptance.accepted_version})` : 'Pending Acceptance',
      depositPaid: deposit ? Number(deposit.amount) : 0,
      refundEligibleAmount: deposit ? Number(refund?.refund_amount ?? deposit.amount) : 0,
      depositStatusLabel: statusLabel,
      deposit,
      refund,
    };
  });

  return { projects, deposits, refunds };
}

async function fallbackGetJoinPreview(projectId: string): Promise<JoinPreviewResponse> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Authentication required. Please log in again.');

  const { data: project, error: projErr } = await supabase
    .from('projects')
    .select(`
      *,
      creator:creator_id (id, name, college_name, department, year, avatar_url),
      roles:project_roles (id, title, role_type, description, required_skills, is_filled, vacant_since),
      members:project_members (id, user_id, role, membership_status, deposit_status, joined_at, profiles:user_id (id, name, avatar_url, college_name))
    `)
    .eq('id', projectId)
    .single();

  if (projErr || !project) {
    throw new Error(projErr?.message || 'Project not found');
  }

  const [agRes, memRes, accRes, depRes, refRes] = await Promise.all([
    supabase.from('project_agreements').select('*').eq('project_id', projectId).maybeSingle(),
    supabase.from('project_members').select('*').eq('project_id', projectId).eq('user_id', user.id).maybeSingle(),
    supabase.from('agreement_acceptances').select('*').eq('project_id', projectId).eq('user_id', user.id).eq('is_latest', true).maybeSingle(),
    supabase.from('project_deposits').select('*').eq('project_id', projectId).eq('user_id', user.id).order('created_at', { ascending: false }),
    supabase.from('project_refunds').select('*').eq('project_id', projectId).eq('user_id', user.id).order('created_at', { ascending: false }),
  ]);

  const agreement = agRes.data || { current_version: 1, project_id: projectId };
  const agreementTerms = agreement.agreement_content || buildFallbackAgreementTerms(project);
  const depositHistory = depRes.error ? [] : (depRes.data || []);
  const refundHistory = refRes.error ? [] : (refRes.data || []);
  const activeDeposit =
    depositHistory.find((d: any) =>
      ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review'].includes(d.payment_status)
    ) || null;
  const myMember = memRes.data || null;
  const myAcceptance = accRes.data || null;

  return {
    project,
    agreement,
    agreementTerms,
    myMember,
    myAcceptance,
    hasAcceptedLatestAgreement:
      !!myAcceptance && Number(myAcceptance.accepted_version) === Number(agreement.current_version || 1),
    activeDeposit,
    depositHistory,
    refundHistory,
    canJoin: !myMember || ['Payment Pending', 'Invited', 'Exited'].includes(myMember.membership_status),
  };
}

async function fallbackGetLeaderDashboard(projectId: string): Promise<any> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Authentication required. Please log in again.');

  const { data: project, error: projErr } = await supabase
    .from('projects')
    .select('*, roles:project_roles (*)')
    .eq('id', projectId)
    .single();

  if (projErr || !project) throw new Error(projErr?.message || 'Project not found');

  const [memRes, accRes, depRes, refRes, taskRes, exitRes, compRes, dispRes] = await Promise.all([
    supabase.from('project_members').select('*, profiles:user_id (id, name, avatar_url, college_name)').eq('project_id', projectId),
    supabase.from('agreement_acceptances').select('*').eq('project_id', projectId).eq('is_latest', true),
    supabase.from('project_deposits').select('*').eq('project_id', projectId).order('created_at', { ascending: false }),
    supabase.from('project_refunds').select('*').eq('project_id', projectId),
    supabase.from('project_tasks').select('*').eq('project_id', projectId),
    supabase.from('project_exit_requests').select('*, user:user_id (id, name, avatar_url)').eq('project_id', projectId).order('created_at', { ascending: false }),
    supabase.from('project_completion_requests').select('*, confirmations:project_completion_confirmations (*)').eq('project_id', projectId).order('submitted_at', { ascending: false }),
    supabase.from('project_disputes').select('*').eq('project_id', projectId).order('created_at', { ascending: false }),
  ]);

  const members = memRes.error ? [] : (memRes.data || []);
  const acceptances = accRes.error ? [] : (accRes.data || []);
  const deposits = depRes.error ? [] : (depRes.data || []);
  const refunds = refRes.error ? [] : (refRes.data || []);
  const allTasks = taskRes.error ? [] : (taskRes.data || []);
  const exitRequests = exitRes.error ? [] : (exitRes.data || []);
  const completionRequests = compRes.error ? [] : (compRes.data || []);
  const disputes = dispRes.error ? [] : (dispRes.data || []);

  const now = Date.now();
  const completedTasks = allTasks.filter((t: any) => t.status === 'Completed');
  const missedDeadlines = allTasks.filter(
    (t: any) => t.status !== 'Completed' && t.deadline && new Date(t.deadline).getTime() < now
  );

  const memberSummaries = members.map((m: any) => {
    const mTasks = allTasks.filter((t: any) => t.assignee_id === m.user_id || t.assigned_user_id === m.user_id);
    const mDone = mTasks.filter((t: any) => t.status === 'Completed');
    const mAcc = acceptances.find((a: any) => a.user_id === m.user_id);
    const mDep =
      deposits.find(
        (d: any) =>
          d.user_id === m.user_id &&
          ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review', 'Refund Failed'].includes(d.payment_status)
      ) || deposits.find((d: any) => d.user_id === m.user_id);
    const mRef = mDep ? refunds.find((r: any) => r.deposit_id === mDep.id) : null;

    return {
      ...m,
      agreementAccepted: !!mAcc,
      acceptedVersion: mAcc?.accepted_version || null,
      depositStatus: computeDepositLabel({ deposit: mDep, refund: mRef, project, member: m }),
      depositAmount: mDep ? Number(mDep.amount) : 0,
      tasksAssigned: mTasks.length,
      tasksCompleted: mDone.length,
      effortHours: mTasks.reduce((s: number, t: any) => s + Number(t.actual_effort_hours || t.estimated_effort_hours || 0), 0),
    };
  });

  return {
    isLeader: project.creator_id === user.id,
    project,
    totalMembers: members.length,
    activeMembersCount: members.filter((m: any) => m.membership_status === 'Active').length,
    taskCompletionPercent: allTasks.length === 0 ? 0 : Math.round((completedTasks.length / allTasks.length) * 100),
    missedDeadlines,
    memberSummaries,
    exitRequests,
    vacantRoles: (project.roles || []).filter((r: any) => !r.is_filled),
    completionRequests,
    disputes,
    deposits,
    refunds,
    notice: 'Leaders have read-only visibility into deposit and refund statuses and cannot withdraw, transfer, or confiscate member funds.',
  };
}

export const DepositService = {
  // 1. Join Flow (Steps 1-3)
  async getJoinPreview(projectId: string): Promise<JoinPreviewResponse> {
    try {
      return await apiRequest<JoinPreviewResponse>(`/api/deposits/projects/${projectId}/join-preview`, {
        method: 'GET',
      });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 404) {
        return fallbackGetJoinPreview(projectId);
      }
      throw e;
    }
  },

  async acceptAgreementAndJoin(
    projectId: string,
    payload: { roleId?: string | null; roleTitle?: string; responsibilities?: string }
  ): Promise<{
    requiresDeposit: boolean;
    depositAmount: number;
    activated: boolean;
    member: any;
  }> {
    return apiRequest(`/api/deposits/projects/${projectId}/accept-agreement`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async createDepositOrder(
    projectId: string,
    roleId?: string | null
  ): Promise<{
    deposit_id: string;
    order_id: string;
    amount: number;
    amount_paise: number;
    currency: string;
    receipt_number: string;
    key_id: string;
    purpose: string;
  }> {
    return apiRequest(`/api/deposits/projects/${projectId}/create-order`, {
      method: 'POST',
      body: JSON.stringify({ roleId: roleId || null }),
    });
  },

  async verifyDepositPayment(payload: {
    projectId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    roleId?: string | null;
  }): Promise<{
    success: boolean;
    deposit: ProjectDeposit;
    receipt?: {
      receipt_number: string;
      order_id: string;
      payment_id: string;
      amount: number;
      refundable_amount: number;
      currency: string;
      verified_at: string;
      purpose: string;
    };
  }> {
    return apiRequest(`/api/deposits/verify-payment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async recordPaymentFailure(payload: {
    projectId: string;
    razorpay_order_id: string;
    reason: string;
  }): Promise<{ recorded: boolean }> {
    return apiRequest(`/api/deposits/record-failure`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 2. Dashboards (Student & Project Leader)
  async getStudentDashboard(): Promise<StudentDashboardData> {
    try {
      return await apiRequest<StudentDashboardData>(`/api/deposits/my-dashboard`, {
        method: 'GET',
      });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 404) {
        return fallbackGetStudentDashboard();
      }
      throw e;
    }
  },

  async getLeaderDashboard(projectId: string): Promise<any> {
    try {
      return await apiRequest(`/api/deposits/projects/${projectId}/leader-dashboard`, {
        method: 'GET',
      });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 404) {
        return fallbackGetLeaderDashboard(projectId);
      }
      throw e;
    }
  },

  // 3. Project Completion Verification Workflow
  async submitCompletion(
    projectId: string,
    payload: {
      final_description: string;
      github_repo_link?: string;
      documentation_link?: string;
      deliverables: string;
      completion_summary: string;
      evidence_links?: string[];
    }
  ): Promise<ProjectCompletionRequest> {
    return apiRequest(`/api/deposits/projects/${projectId}/completion/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async reviewCompletion(
    projectId: string,
    payload: {
      completionRequestId: string;
      decision: 'Confirmed' | 'Disputed';
      comments?: string;
    }
  ): Promise<{ completionStatus: string }> {
    return apiRequest(`/api/deposits/projects/${projectId}/completion/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // 4. Exits & Replacement Invites
  async submitExitRequest(
    projectId: string,
    payload: {
      exit_reason: string;
      custom_reason?: string;
      is_emergency?: boolean;
      current_task_status?: string;
      completed_work?: string;
      pending_work?: string;
      handover_docs?: string;
      preferred_exit_date?: string;
    }
  ): Promise<{ exitRequest: any; emergencyRefund: ProjectRefund | null }> {
    return apiRequest(`/api/deposits/projects/${projectId}/exit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async reviewExitRequest(
    projectId: string,
    exitRequestId: string,
    payload: {
      handoverStatus?: string;
      leaderNotes?: string;
      refundRecommendation: 'Full Refund Approved' | 'Under Admin Review' | 'Not Applicable';
      taskReassignments?: Array<{ taskId: string; newAssigneeId: string }>;
    }
  ): Promise<{ exitRequest: any; refund: ProjectRefund | null }> {
    return apiRequest(`/api/deposits/projects/${projectId}/exit/${exitRequestId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async inviteReplacement(
    projectId: string,
    payload: { roleId?: string; candidateUserId: string; roleTitle: string; requiredSkills?: string[] }
  ): Promise<{ success: boolean }> {
    return apiRequest(`/api/deposits/projects/${projectId}/invite-replacement`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async cancelProject(projectId: string, reason: string): Promise<{ success: boolean; refunds: ProjectRefund[] }> {
    return apiRequest(`/api/deposits/projects/${projectId}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async checkDeadlines(projectId: string): Promise<{ notifiedCount: number }> {
    return apiRequest(`/api/deposits/projects/${projectId}/check-deadlines`, {
      method: 'POST',
    });
  },

  // 5. Disputes & Admin Management
  async createDispute(
    projectId: string,
    payload: {
      dispute_type: string;
      description: string;
      related_deposit_id?: string;
      related_exit_request_id?: string;
      related_completion_request_id?: string;
    }
  ): Promise<ProjectDispute> {
    return apiRequest(`/api/deposits/projects/${projectId}/disputes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async checkIsAdmin(): Promise<boolean> {
    try {
      const res = await apiRequest<{ isAdmin: boolean }>(`/api/deposits/admin/check`, { method: 'GET' });
      return !!res.isAdmin;
    } catch {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      return profile?.role === 'system_admin';
    }
  },

  async getAdminOverview(): Promise<{
    completionRequests: ProjectCompletionRequest[];
    disputes: ProjectDispute[];
    deposits: ProjectDeposit[];
    refunds: ProjectRefund[];
    exitRequests: any[];
    auditLogs: any[];
  }> {
    return apiRequest(`/api/deposits/admin/overview`, { method: 'GET' });
  },

  async adminVerifyCompletion(
    projectId: string,
    payload: { completionRequestId?: string; adminNotes?: string; allowForceVerify?: boolean }
  ): Promise<{ success: boolean; refundsProcessed: ProjectRefund[] }> {
    return apiRequest(`/api/deposits/projects/${projectId}/admin/verify-completion`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async retryRefund(refundId: string): Promise<{ refund: ProjectRefund }> {
    return apiRequest(`/api/deposits/admin/refunds/${refundId}/retry`, {
      method: 'POST',
    });
  },

  async resolveDispute(
    disputeId: string,
    payload: {
      resolution: string;
      disputeStatus: 'Resolved' | 'Dismissed';
      refundAction: 'None' | 'Full Refund' | 'Agreed Partial Refund' | 'Withhold';
      refundAmount?: number | null;
    }
  ): Promise<{ dispute: ProjectDispute; refund: ProjectRefund | null }> {
    return apiRequest(`/api/deposits/admin/disputes/${disputeId}/resolve`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
