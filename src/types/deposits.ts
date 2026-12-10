import { Project, ProjectMember, ProjectRole } from './project';
import { ProjectAgreement, AgreementAcceptance } from './continuity';

export type DepositPaymentStatus =
  | 'Payment Pending'
  | 'Authorized'
  | 'Captured'
  | 'Failed'
  | 'Refund Processing'
  | 'Refund Completed'
  | 'Refund Under Review'
  | 'Refund Failed';

export type RefundStatus = 'Pending' | 'Under Review' | 'Processing' | 'Completed' | 'Failed';

export type StudentDepositStatusLabel =
  | 'Payment Pending'
  | 'Deposit Paid'
  | 'Project In Progress'
  | 'Completion Verification'
  | 'Refund Processing'
  | 'Refund Completed'
  | 'Refund Under Review';

export type CompletionVerificationStatus =
  | 'Pending Member Review'
  | 'Ready For Admin Verification'
  | 'Disputed'
  | 'Verified Completed'
  | 'Rejected';

export type DisputeType =
  | 'Project Completion'
  | 'Exit Refund'
  | 'Deposit Issue'
  | 'Task Fairness'
  | 'Other';

export interface ProjectDeposit {
  id: string;
  user_id: string;
  project_id: string;
  amount: number;
  amount_paise: number;
  currency: string;
  payment_status: DepositPaymentStatus;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  receipt_number?: string;
  payment_method?: string;
  failure_reason?: string;
  verified_at?: string;
  captured_at?: string;
  refundable_until?: string;
  is_refunded: boolean;
  created_at: string;
  updated_at: string;
  project?: Partial<Project>;
  user?: { id: string; name: string; college_email?: string };
}

export interface ProjectRefund {
  id: string;
  deposit_id: string;
  user_id: string;
  project_id: string;
  original_amount: number;
  refund_amount: number;
  deduction_amount: number;
  deduction_reason?: string;
  refund_status: RefundStatus;
  razorpay_refund_id?: string;
  razorpay_payment_id?: string;
  refund_reason: string;
  trigger_source: 'Project Completion' | 'Member Exit' | 'Emergency Exit' | 'Project Cancellation' | 'Admin Resolution';
  retry_count: number;
  last_error?: string;
  initiated_at?: string;
  completed_at?: string;
  created_at: string;
  project?: Partial<Project>;
  user?: { id: string; name: string };
}

export interface ProjectCompletionConfirmation {
  id: string;
  completion_request_id: string;
  project_id: string;
  user_id: string;
  decision: 'Confirmed' | 'Disputed';
  comments?: string;
  responded_at: string;
}

export interface ProjectCompletionRequest {
  id: string;
  project_id: string;
  submitted_by: string;
  final_description: string;
  github_repo_link?: string;
  documentation_link?: string;
  deliverables: string;
  completion_summary: string;
  evidence_links: string[];
  verification_status: CompletionVerificationStatus;
  submitted_at: string;
  verified_at?: string;
  admin_notes?: string;
  confirmations?: ProjectCompletionConfirmation[];
  project?: Partial<Project>;
  submitter?: { id: string; name: string };
}

export interface ProjectExitRequestRecord {
  id: string;
  project_id: string;
  user_id: string;
  exit_reason: string;
  custom_reason?: string;
  is_emergency: boolean;
  current_task_status?: string;
  completed_work?: string;
  pending_work?: string;
  handover_docs?: string;
  handover_status: string;
  leader_notes?: string;
  refund_decision: string;
  refund_amount: number;
  refund_decision_reason?: string;
  status: string;
  preferred_exit_date?: string;
  created_at: string;
  project?: Partial<Project>;
  user?: { id: string; name: string; avatar_url?: string };
}

export interface ProjectDispute {
  id: string;
  project_id: string;
  user_id: string;
  related_deposit_id?: string;
  related_exit_request_id?: string;
  related_completion_request_id?: string;
  dispute_type: DisputeType;
  description: string;
  dispute_status: 'Open' | 'Under Review' | 'Resolved' | 'Dismissed';
  resolution?: string;
  resolved_at?: string;
  created_at: string;
  project?: Partial<Project>;
  user?: { id: string; name: string; college_email?: string };
}

export interface JoinPreviewResponse {
  project: Project;
  agreement: ProjectAgreement;
  agreementTerms: Record<string, any>;
  myMember: ProjectMember | null;
  myAcceptance: AgreementAcceptance | null;
  hasAcceptedLatestAgreement: boolean;
  activeDeposit: ProjectDeposit | null;
  depositHistory: ProjectDeposit[];
  refundHistory: ProjectRefund[];
  canJoin: boolean;
}

export interface StudentDashboardProjectItem {
  project: Project;
  membership: ProjectMember;
  role: string;
  duration: string;
  assignedTasksCount: number;
  completedTasksCount: number;
  pendingTasksCount: number;
  upcomingDeadlines: any[];
  effortHoursContributed: number;
  agreementStatus: string;
  depositPaid: number;
  refundEligibleAmount: number;
  depositStatusLabel: StudentDepositStatusLabel;
  deposit: ProjectDeposit | null;
  refund: ProjectRefund | null;
}

export interface StudentDashboardData {
  projects: StudentDashboardProjectItem[];
  deposits: ProjectDeposit[];
  refunds: ProjectRefund[];
}
