const crypto = require('crypto');

class HttpError extends Error {
  constructor(statusCode, message, code = 'ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Core backend service managing Project Commitment Agreements,
 * Razorpay Security Deposits, 100% Refunds, Completion Verification,
 * Member Exits, Replacements, Disputes, and Immutable Audit Logs.
 */
class DepositService {
  constructor({
    supabaseAdmin,
    razorpayInstance,
    keyId = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID,
    keySecret = process.env.RAZORPAY_KEY_SECRET,
    webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET,
  }) {
    this.db = supabaseAdmin;
    this.razorpay = razorpayInstance;
    this.keyId = keyId;
    this.keySecret = keySecret;
    this.webhookSecret = webhookSecret;
  }

  ensureDb() {
    if (!this.db) {
      throw new HttpError(500, 'Supabase admin client is not configured', 'DB_NOT_CONFIGURED');
    }
  }

  ensureRazorpay() {
    if (!this.razorpay || !this.keySecret) {
      throw new HttpError(500, 'Razorpay credentials are not configured on the server', 'RAZORPAY_NOT_CONFIGURED');
    }
  }

  /**
   * Timing-safe Razorpay Checkout signature verification
   * Formula: hmac_sha256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
   */
  verifyCheckoutSignature({ orderId, paymentId, signature }) {
    if (!this.keySecret || !orderId || !paymentId || !signature) return false;
    const expected = crypto
      .createHmac('sha256', this.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  /**
   * Timing-safe Razorpay Webhook signature verification
   */
  verifyWebhookSignature(rawBody, signature) {
    if (!this.webhookSecret || !rawBody || !signature) return false;
    const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(bodyStr)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(String(signature), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async logAudit({ actorId = null, actorRole = 'user', action, projectId = null, entityType = null, entityId = null, details = {} }) {
    try {
      await this.db.from('audit_logs').insert({
        actor_id: actorId,
        actor_role: actorRole,
        action,
        project_id: projectId,
        entity_type: entityType,
        entity_id: entityId,
        details,
      });
    } catch (err) {
      console.warn('[AUDIT_LOG_WARNING]', action, err.message);
    }
  }

  async notify({ userId, title, message, type, referenceId = null }) {
    if (!userId) return;
    try {
      await this.db.from('notifications').insert({
        user_id: userId,
        title,
        message,
        type,
        reference_id: referenceId,
        is_read: false,
      });
    } catch (err) {
      console.warn('[NOTIFY_WARNING]', type, err.message);
    }
  }

  async notifyAdmins({ title, message, type = 'dispute_update', referenceId = null }) {
    try {
      const { data: admins } = await this.db
        .from('profiles')
        .select('id')
        .eq('role', 'system_admin')
        .limit(20);

      for (const admin of admins || []) {
        await this.notify({ userId: admin.id, title, message, type, referenceId });
      }
    } catch (err) {
      console.warn('[ADMIN_NOTIFY_WARNING]', err.message);
    }
  }

  buildAgreementSnapshot(project, existingAgreement = null) {
    const depositAmt = Number(project.commitment_deposit_amount || 0);
    const isDepositRequired = !!project.deposit_required && depositAmt > 0;
    const version = existingAgreement?.current_version || existingAgreement?.agreement_version || 1;

    return {
      version,
      expected_duration: project.project_duration || existingAgreement?.expected_duration || '3 months',
      weekly_hours_commitment: existingAgreement?.weekly_hours_commitment || 8,
      weekly_contribution_expectation:
        project.weekly_contribution_expectation ||
        `${existingAgreement?.weekly_hours_commitment || 8} hours/week of verifiable task, design, documentation, or engineering contributions.`,
      meeting_frequency: project.meeting_schedule || existingAgreement?.meeting_frequency || 'Weekly Zoom/async sync',
      task_deadline_policy:
        project.task_deadlines_policy ||
        existingAgreement?.task_deadline_policy ||
        'Deadlines are mutually agreed during sprint planning with 24h advance notice for delays.',
      communication_rules:
        existingAgreement?.communication_rules ||
        'Daily async updates in Project Chat; respond to mentions within 24 hours.',
      attendance_expectations:
        existingAgreement?.attendance_expectations ||
        'Attend scheduled team syncs or share written async status updates beforehand.',
      leave_request_policy:
        existingAgreement?.leave_request_policy ||
        'Request planned leave (exams/placements/illness) in advance via Project Workspace with return dates.',
      exit_notice_period:
        existingAgreement?.exit_notice_period ||
        '7 days notice requested for standard exits with documented task handover; immediate release for valid emergencies.',
      handover_requirements:
        existingAgreement?.handover_requirements ||
        'Document completed work, pending tasks, known bugs, and repository/workspace links before departure.',
      ownership_rules:
        existingAgreement?.ownership_rules ||
        'Shared collaborative attribution for team deliverables; pre-existing personal IP remains exclusively with its creator.',
      confidentiality_rules:
        existingAgreement?.confidentiality_rules ||
        'Protect private project credentials, API keys, and fellow students’ personal data.',
      financial_policy: isDepositRequired
        ? `Refundable Commitment Security Deposit: ₹${depositAmt}. This is a temporary refundable liability held by Collynk, NOT a membership fee or leader income. 100% (₹${depositAmt}, ₹0 fee deduction) is refunded back to your original payment method after verified project completion.`
        : 'Free Project (₹0 Commitment Deposit). No monetary fee or deposit applies.',
      refund_conditions:
        existingAgreement?.refund_conditions ||
        '100% deposit refund is triggered automatically upon verified project completion, project cancellation, mutual leader release, or approved emergency exit with handover. Leaders cannot confiscate deposits; any disputed exit refund is transparently reviewed by an authorized Collynk Admin.',
      completion_verification_process:
        existingAgreement?.completion_verification_process ||
        'Leader submits final deliverables & evidence -> Team members confirm or dispute -> Admin verifies completion -> 100% Razorpay refund initiated.',
      dispute_resolution:
        existingAgreement?.dispute_resolution ||
        'Team sync mediation first; unresolved completion or refund disputes are escalated directly to Collynk Admin review.',
    };
  }

  /**
   * Ensure project_agreements record exists for a project
   */
  async ensureProjectAgreement(projectId, projectRow = null) {
    const project = projectRow || (await this.db.from('projects').select('*').eq('id', projectId).single()).data;
    if (!project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');

    const { data: existing } = await this.db
      .from('project_agreements')
      .select('*')
      .eq('project_id', projectId)
      .maybeSingle();

    if (existing) {
      return { agreement: existing, snapshot: this.buildAgreementSnapshot(project, existing), project };
    }

    const snapshot = this.buildAgreementSnapshot(project, null);
    const { data: created, error } = await this.db
      .from('project_agreements')
      .insert({
        project_id: projectId,
        current_version: 1,
        agreement_version: 1,
        status: 'Active',
        expected_duration: snapshot.expected_duration,
        weekly_hours_commitment: snapshot.weekly_hours_commitment,
        meeting_frequency: snapshot.meeting_frequency,
        task_deadline_policy: snapshot.task_deadline_policy,
        communication_rules: snapshot.communication_rules,
        attendance_expectations: snapshot.attendance_expectations,
        leave_request_policy: snapshot.leave_request_policy,
        exit_notice_period: snapshot.exit_notice_period,
        handover_requirements: snapshot.handover_requirements,
        ownership_rules: snapshot.ownership_rules,
        confidentiality_rules: snapshot.confidentiality_rules,
        financial_policy: snapshot.financial_policy,
        refund_conditions: snapshot.refund_conditions,
        completion_verification_process: snapshot.completion_verification_process,
        dispute_resolution: snapshot.dispute_resolution,
        agreement_content: snapshot,
      })
      .select()
      .single();

    if (error) throw new HttpError(500, error.message, 'AGREEMENT_INIT_FAILED');

    await this.db.from('agreement_versions').insert({
      agreement_id: created.id,
      project_id: projectId,
      version: 1,
      terms_snapshot: snapshot,
      change_summary: 'Initial Project Commitment Agreement generated.',
    });

    return { agreement: created, snapshot, project };
  }

  /**
   * STEP 1 & 2 PREVIEW: Full project details, team, roles, agreement & caller deposit state
   */
  async getJoinPreview(projectId, userId) {
    this.ensureDb();
    const { data: project, error: projErr } = await this.db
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
      throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    }

    const { agreement, snapshot } = await this.ensureProjectAgreement(projectId, project);

    const { data: myMember } = await this.db
      .from('project_members')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    const { data: myAcceptance } = await this.db
      .from('agreement_acceptances')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('is_latest', true)
      .maybeSingle();

    const { data: myDeposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const { data: myRefunds } = await this.db
      .from('project_refunds')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const activeDeposit = (myDeposits || []).find((d) =>
      ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review'].includes(d.payment_status)
    ) || null;

    return {
      project,
      agreement,
      agreementTerms: snapshot,
      myMember,
      myAcceptance,
      hasAcceptedLatestAgreement:
        !!myAcceptance && Number(myAcceptance.accepted_version) === Number(agreement.current_version || 1),
      activeDeposit,
      depositHistory: myDeposits || [],
      refundHistory: myRefunds || [],
      canJoin: !myMember || ['Payment Pending', 'Invited', 'Exited'].includes(myMember.membership_status),
    };
  }

  /**
   * STEP 2: Accept mandatory agreement.
   * For ₹0 free projects -> immediately activates membership ('Active').
   * For deposit-required projects -> records acceptance & marks membership 'Payment Pending'.
   */
  async acceptAgreementAndJoin(projectId, userId, { roleId = null, roleTitle = 'Member', responsibilities = '' } = {}) {
    this.ensureDb();
    const { agreement, snapshot, project } = await this.ensureProjectAgreement(projectId);

    if (project.status === 'Completed' || project.status === 'Cancelled' || project.completion_status === 'Verified Completed') {
      throw new HttpError(400, 'Cannot join a completed or cancelled project', 'PROJECT_CLOSED');
    }

    const activeVersion = agreement.current_version || agreement.agreement_version || 1;
    const isDepositRequired = !!project.deposit_required && Number(project.commitment_deposit_amount) > 0;

    // Resolve chosen role if roleId provided
    let resolvedRole = roleTitle || 'Member';
    let resolvedResponsibilities = responsibilities;
    if (roleId) {
      const { data: roleRow } = await this.db
        .from('project_roles')
        .select('*')
        .eq('id', roleId)
        .eq('project_id', projectId)
        .maybeSingle();

      if (roleRow) {
        resolvedRole = roleRow.title;
        resolvedResponsibilities = resolvedResponsibilities || roleRow.description || '';
      }
    }

    // Supersede any old acceptance rows for this user & project
    await this.db
      .from('agreement_acceptances')
      .update({ is_latest: false, agreement_status: 'Superseded' })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    // Record versioned agreement acceptance
    const { data: acceptance, error: accErr } = await this.db
      .from('agreement_acceptances')
      .upsert(
        {
          project_id: projectId,
          agreement_id: agreement.id,
          user_id: userId,
          accepted_version: activeVersion,
          agreement_version: activeVersion,
          agreement_status: 'Accepted',
          assigned_role: resolvedRole,
          assigned_responsibilities: resolvedResponsibilities || snapshot.weekly_contribution_expectation,
          accepted_at: new Date().toISOString(),
          is_latest: true,
        },
        { onConflict: 'project_id,user_id,accepted_version' }
      )
      .select()
      .single();

    if (accErr) throw new HttpError(500, accErr.message, 'ACCEPTANCE_SAVE_FAILED');

    // Check existing deposit status so existing paid members re-accepting an updated version stay Active
    const { data: existingPaidDeposit } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('payment_status', 'Captured')
      .maybeSingle();

    const shouldActivateImmediately = !isDepositRequired || !!existingPaidDeposit || project.creator_id === userId;
    const nextMembershipStatus = shouldActivateImmediately ? 'Active' : 'Payment Pending';
    const nextDepositStatus = !isDepositRequired
      ? 'Not Required'
      : existingPaidDeposit
      ? 'Deposit Paid'
      : 'Payment Pending';

    const { data: memberRow, error: memErr } = await this.db
      .from('project_members')
      .upsert(
        {
          project_id: projectId,
          user_id: userId,
          role: resolvedRole,
          role_id: roleId || null,
          membership_status: nextMembershipStatus,
          commitment_agreed: true,
          agreed_at: new Date().toISOString(),
          assigned_responsibilities: resolvedResponsibilities || snapshot.weekly_contribution_expectation,
          deposit_status: nextDepositStatus,
          joined_at: new Date().toISOString(),
          exited_at: null,
        },
        { onConflict: 'project_id,user_id' }
      )
      .select()
      .single();

    if (memErr) throw new HttpError(500, memErr.message, 'MEMBER_SAVE_FAILED');

    // Mark role filled if activating immediately on a free project
    if (shouldActivateImmediately && roleId) {
      await this.db
        .from('project_roles')
        .update({ is_filled: true })
        .eq('id', roleId)
        .eq('project_id', projectId);
    }

    // Mark any pending join requests Accepted when free project activates
    if (shouldActivateImmediately) {
      await this.db
        .from('project_join_requests')
        .update({ status: 'Accepted' })
        .eq('project_id', projectId)
        .eq('user_id', userId);
    }

    await this.logAudit({
      actorId: userId,
      action: 'AGREEMENT_ACCEPTED',
      projectId,
      entityType: 'agreement_acceptances',
      entityId: acceptance.id,
      details: {
        version: activeVersion,
        deposit_required: isDepositRequired,
        activated_immediately: shouldActivateImmediately,
        role: resolvedRole,
      },
    });

    // Notify project leader
    if (project.creator_id !== userId) {
      const { data: studentProf } = await this.db.from('profiles').select('name').eq('id', userId).maybeSingle();
      const studentName = studentProf?.name || 'A student';
      await this.notify({
        userId: project.creator_id,
        title: shouldActivateImmediately ? 'New Team Member Joined' : 'Agreement Accepted (Deposit Pending)',
        message: shouldActivateImmediately
          ? `${studentName} accepted the commitment agreement (v${activeVersion}) and joined "${project.title}".`
          : `${studentName} accepted the commitment agreement (v${activeVersion}) for "${project.title}" and is completing the ₹${project.commitment_deposit_amount} refundable deposit.`,
        type: 'agreement_accepted',
        referenceId: projectId,
      });
    }

    return {
      acceptance,
      member: memberRow,
      requiresDeposit: !shouldActivateImmediately,
      depositAmount: Number(project.commitment_deposit_amount || 0),
      activated: shouldActivateImmediately,
    };
  }

  /**
   * STEP 3A: Create Razorpay Order for Project Commitment Deposit.
   * Server validates DB amount, agreement acceptance, and duplicate prevention.
   */
  async createDepositOrder(projectId, userId, { roleId = null } = {}) {
    this.ensureDb();
    this.ensureRazorpay();

    const { data: project, error: projErr } = await this.db
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projErr || !project) {
      throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    }

    if (project.status === 'Completed' || project.status === 'Cancelled' || project.completion_status === 'Verified Completed') {
      throw new HttpError(400, 'Project is closed for new deposits', 'PROJECT_CLOSED');
    }

    const depositAmount = Number(project.commitment_deposit_amount || 0);
    if (!project.deposit_required || depositAmount <= 0) {
      throw new HttpError(400, 'This project is free (₹0) and does not require a commitment deposit', 'FREE_PROJECT');
    }

    // Must have accepted latest agreement before payment
    const { agreement } = await this.ensureProjectAgreement(projectId, project);
    const { data: acceptance } = await this.db
      .from('agreement_acceptances')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('is_latest', true)
      .maybeSingle();

    if (!acceptance || Number(acceptance.accepted_version) !== Number(agreement.current_version || 1)) {
      throw new HttpError(400, 'You must accept the current Project Commitment Agreement before paying the deposit', 'AGREEMENT_REQUIRED');
    }

    // Prevent duplicate deposits for active participation
    const { data: existingDeposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .in('payment_status', ['Captured', 'Refund Processing', 'Refund Under Review']);

    if (existingDeposits && existingDeposits.length > 0) {
      throw new HttpError(409, 'You have already paid a refundable commitment deposit for this project', 'DUPLICATE_DEPOSIT');
    }

    const amountPaise = Math.round(depositAmount * 100);
    const receiptNumber = `CLNK-${projectId.slice(0, 6).toUpperCase()}-${userId.slice(0, 6).toUpperCase()}-${Date.now().toString().slice(-6)}`;

    const order = await this.razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: receiptNumber,
      payment_capture: 1, // Auto-capture to stay compliant and ensure 180-day refund eligibility
      notes: {
        project_id: projectId,
        user_id: userId,
        purpose: 'Refundable Project Commitment Deposit',
        role_id: roleId || '',
      },
    });

    const { data: depositRow, error: insErr } = await this.db
      .from('project_deposits')
      .insert({
        user_id: userId,
        project_id: projectId,
        amount: depositAmount,
        amount_paise: amountPaise,
        currency: order.currency || 'INR',
        payment_status: 'Payment Pending',
        razorpay_order_id: order.id,
        receipt_number: receiptNumber,
        agreement_acceptance_id: acceptance.id,
        is_refunded: false,
        metadata: {
          role_id: roleId || null,
          project_title: project.title,
          refundable_promise: '100% refundable upon verified completion',
        },
      })
      .select()
      .single();

    if (insErr) throw new HttpError(500, insErr.message, 'DEPOSIT_CREATE_FAILED');

    await this.logAudit({
      actorId: userId,
      action: 'DEPOSIT_ORDER_CREATED',
      projectId,
      entityType: 'project_deposits',
      entityId: depositRow.id,
      details: {
        razorpay_order_id: order.id,
        amount: depositAmount,
        amount_paise: amountPaise,
        receipt_number: receiptNumber,
      },
    });

    return {
      deposit_id: depositRow.id,
      order_id: order.id,
      amount: depositAmount,
      amount_paise: amountPaise,
      currency: order.currency || 'INR',
      receipt_number: receiptNumber,
      key_id: this.keyId,
      purpose: 'Refundable Project Commitment Deposit',
    };
  }

  /**
   * STEP 3B: Verify Razorpay Payment Signature + Fetch Razorpay API Status + Activate Membership
   */
  async verifyDepositPayment({ projectId, userId, razorpay_order_id, razorpay_payment_id, razorpay_signature, roleId = null }) {
    this.ensureDb();
    this.ensureRazorpay();

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new HttpError(400, 'Missing Razorpay payment verification parameters', 'MISSING_PAYMENT_PARAMS');
    }

    const { data: deposit, error: depErr } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id)
      .maybeSingle();

    if (depErr || !deposit) {
      throw new HttpError(404, 'Deposit order record not found', 'ORDER_NOT_FOUND');
    }

    if (deposit.user_id !== userId || (projectId && deposit.project_id !== projectId)) {
      throw new HttpError(403, 'Payment order does not belong to this user or project', 'FORBIDDEN');
    }

    // Idempotent check if already verified & captured
    if (deposit.payment_status === 'Captured' && deposit.razorpay_payment_id === razorpay_payment_id) {
      return { success: true, alreadyVerified: true, deposit };
    }

    // 1. Cryptographic signature check
    const isSigValid = this.verifyCheckoutSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isSigValid) {
      await this.db
        .from('project_deposits')
        .update({
          payment_status: 'Failed',
          failure_reason: 'Invalid Razorpay cryptographic signature',
          updated_at: new Date().toISOString(),
        })
        .eq('id', deposit.id);

      await this.logAudit({
        actorId: userId,
        action: 'INVALID_PAYMENT_SIGNATURE',
        projectId: deposit.project_id,
        entityType: 'project_deposits',
        entityId: deposit.id,
        details: { razorpay_order_id, razorpay_payment_id },
      });

      throw new HttpError(400, 'Invalid payment signature. Membership will not be activated.', 'INVALID_SIGNATURE');
    }

    // 2. Server-to-server verification with Razorpay Payments API
    const payment = await this.razorpay.payments.fetch(razorpay_payment_id);
    if (!payment || payment.order_id !== razorpay_order_id) {
      throw new HttpError(400, 'Razorpay payment order mismatch', 'ORDER_MISMATCH');
    }

    if (Number(payment.amount) !== Number(deposit.amount_paise) || payment.currency !== deposit.currency) {
      await this.logAudit({
        actorId: userId,
        action: 'AMOUNT_MISMATCH_DETECTED',
        projectId: deposit.project_id,
        entityType: 'project_deposits',
        entityId: deposit.id,
        details: { expected_paise: deposit.amount_paise, actual_paise: payment.amount, currency: payment.currency },
      });
      throw new HttpError(400, 'Payment amount mismatch detected by server verification', 'AMOUNT_MISMATCH');
    }

    let verifiedPayment = payment;
    if (payment.status === 'authorized') {
      verifiedPayment = await this.razorpay.payments.capture(razorpay_payment_id, deposit.amount_paise, deposit.currency);
    }

    if (verifiedPayment.status !== 'captured') {
      await this.db
        .from('project_deposits')
        .update({
          payment_status: 'Failed',
          razorpay_payment_id,
          failure_reason: verifiedPayment.error_description || `Payment status is ${verifiedPayment.status}`,
          updated_at: new Date().toISOString(),
        })
        .eq('id', deposit.id);

      throw new HttpError(400, `Payment was not captured (status: ${verifiedPayment.status})`, 'PAYMENT_NOT_CAPTURED');
    }

    const now = new Date();
    const capturedAt = verifiedPayment.created_at ? new Date(verifiedPayment.created_at * 1000) : now;
    const refundableUntil = new Date(capturedAt.getTime() + 180 * 24 * 60 * 60 * 1000);

    // 3. Persist Verified Deposit
    const { data: updatedDeposit, error: updErr } = await this.db
      .from('project_deposits')
      .update({
        payment_status: 'Captured',
        razorpay_payment_id,
        razorpay_signature,
        payment_method: verifiedPayment.method || null,
        verified_at: now.toISOString(),
        captured_at: capturedAt.toISOString(),
        refundable_until: refundableUntil.toISOString(),
        failure_reason: null,
        updated_at: now.toISOString(),
      })
      .eq('id', deposit.id)
      .select()
      .single();

    if (updErr) throw new HttpError(500, updErr.message, 'DEPOSIT_UPDATE_FAILED');

    // 4. Activate Membership
    await this.activateMembershipAfterDeposit({
      projectId: deposit.project_id,
      userId: deposit.user_id,
      deposit: updatedDeposit,
      roleId: roleId || deposit.metadata?.role_id || null,
    });

    return {
      success: true,
      deposit: updatedDeposit,
      receipt: {
        receipt_number: updatedDeposit.receipt_number,
        order_id: updatedDeposit.razorpay_order_id,
        payment_id: updatedDeposit.razorpay_payment_id,
        amount: Number(updatedDeposit.amount),
        refundable_amount: Number(updatedDeposit.amount),
        currency: updatedDeposit.currency,
        verified_at: updatedDeposit.verified_at,
        purpose: 'Refundable Project Commitment Deposit',
      },
    };
  }

  async activateMembershipAfterDeposit({ projectId, userId, deposit, roleId = null }) {
    const { data: project } = await this.db.from('projects').select('id, title, creator_id').eq('id', projectId).single();
    const { data: studentProf } = await this.db.from('profiles').select('name').eq('id', userId).maybeSingle();

    await this.db
      .from('project_members')
      .update({
        membership_status: 'Active',
        deposit_status: 'Deposit Paid',
        commitment_agreed: true,
        joined_at: new Date().toISOString(),
        exited_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    if (roleId) {
      await this.db.from('project_roles').update({ is_filled: true }).eq('id', roleId).eq('project_id', projectId);
    }

    await this.db
      .from('project_join_requests')
      .update({ status: 'Accepted' })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    await this.logAudit({
      actorId: userId,
      action: 'DEPOSIT_PAYMENT_VERIFIED',
      projectId,
      entityType: 'project_deposits',
      entityId: deposit.id,
      details: {
        razorpay_order_id: deposit.razorpay_order_id,
        razorpay_payment_id: deposit.razorpay_payment_id,
        amount: deposit.amount,
        receipt_number: deposit.receipt_number,
      },
    });

    await this.notify({
      userId,
      title: 'Deposit Confirmed — Welcome to the Team!',
      message: `Your refundable deposit of ₹${deposit.amount} for "${project?.title || 'Project'}" is verified (Receipt: ${deposit.receipt_number}). 100% will be refunded upon verified project completion.`,
      type: 'deposit_confirmed',
      referenceId: projectId,
    });

    if (project?.creator_id && project.creator_id !== userId) {
      await this.notify({
        userId: project.creator_id,
        title: 'New Verified Team Member',
        message: `${studentProf?.name || 'A student'} completed their ₹${deposit.amount} refundable deposit and is now Active on "${project.title}".`,
        type: 'deposit_confirmed',
        referenceId: projectId,
      });
    }
  }

  /**
   * Record failed/cancelled checkout cleanly without activating membership
   */
  async recordPaymentFailure({ projectId, userId, razorpay_order_id, reason = 'Payment failed or cancelled by user' }) {
    this.ensureDb();
    if (!razorpay_order_id) return { recorded: false };

    const { data: deposit } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id)
      .eq('user_id', userId)
      .maybeSingle();

    if (!deposit || deposit.payment_status === 'Captured') {
      return { recorded: false };
    }

    await this.db
      .from('project_deposits')
      .update({
        payment_status: 'Failed',
        failure_reason: String(reason),
        updated_at: new Date().toISOString(),
      })
      .eq('id', deposit.id);

    await this.logAudit({
      actorId: userId,
      action: 'DEPOSIT_PAYMENT_FAILED',
      projectId: projectId || deposit.project_id,
      entityType: 'project_deposits',
      entityId: deposit.id,
      details: { razorpay_order_id, reason },
    });

    return { recorded: true, depositId: deposit.id };
  }

  /**
   * RAZORPAY WEBHOOK HANDLER (Strict HMAC + Event ID Idempotency)
   */
  async handleRazorpayWebhook({ rawBody, signature, eventIdHeader, payload }) {
    this.ensureDb();

    if (!this.verifyWebhookSignature(rawBody, signature)) {
      throw new HttpError(401, 'Invalid Razorpay webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const eventType = payload?.event || 'unknown';
    const paymentEntity = payload?.payload?.payment?.entity;
    const refundEntity = payload?.payload?.refund?.entity;

    const entityId = refundEntity?.id || paymentEntity?.id || 'none';
    const fallbackHash = crypto
      .createHash('sha256')
      .update(`${eventType}:${entityId}:${typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8')}`)
      .digest('hex')
      .slice(0, 24);
    const providerEventId = eventIdHeader || `evt_${eventType}_${entityId}_${fallbackHash}`;

    // Idempotency check
    const { data: existingEvent } = await this.db
      .from('payment_webhook_events')
      .select('*')
      .eq('provider_event_id', providerEventId)
      .maybeSingle();

    if (existingEvent) {
      return { duplicate: true, processing_status: existingEvent.processing_status, provider_event_id: providerEventId };
    }

    const { data: eventRow, error: evtErr } = await this.db
      .from('payment_webhook_events')
      .insert({
        provider: 'razorpay',
        provider_event_id: providerEventId,
        event_type: eventType,
        razorpay_order_id: paymentEntity?.order_id || null,
        razorpay_payment_id: refundEntity?.payment_id || paymentEntity?.id || null,
        razorpay_refund_id: refundEntity?.id || null,
        payload,
        processing_status: 'Received',
      })
      .select()
      .single();

    if (evtErr) {
      if (evtErr.code === '23505') {
        return { duplicate: true, processing_status: 'Processed', provider_event_id: providerEventId };
      }
      throw new HttpError(500, evtErr.message, 'WEBHOOK_LOG_FAILED');
    }

    try {
      let status = 'Ignored';

      if (eventType === 'payment.captured' && paymentEntity?.order_id) {
        const { data: dep } = await this.db
          .from('project_deposits')
          .select('*')
          .eq('razorpay_order_id', paymentEntity.order_id)
          .maybeSingle();

        if (dep && dep.payment_status !== 'Captured' && Number(paymentEntity.amount) === Number(dep.amount_paise)) {
          const capturedAt = paymentEntity.created_at ? new Date(paymentEntity.created_at * 1000) : new Date();
          const refundableUntil = new Date(capturedAt.getTime() + 180 * 24 * 60 * 60 * 1000);
          const { data: updatedDep } = await this.db
            .from('project_deposits')
            .update({
              payment_status: 'Captured',
              razorpay_payment_id: paymentEntity.id,
              payment_method: paymentEntity.method || null,
              verified_at: new Date().toISOString(),
              captured_at: capturedAt.toISOString(),
              refundable_until: refundableUntil.toISOString(),
              updated_at: new Date().toISOString(),
            })
            .eq('id', dep.id)
            .select()
            .single();

          if (updatedDep) {
            await this.activateMembershipAfterDeposit({
              projectId: dep.project_id,
              userId: dep.user_id,
              deposit: updatedDep,
              roleId: dep.metadata?.role_id || null,
            });
          }
          status = 'Processed';
        }
      } else if (eventType === 'payment.failed' && paymentEntity?.order_id) {
        await this.db
          .from('project_deposits')
          .update({
            payment_status: 'Failed',
            razorpay_payment_id: paymentEntity.id,
            failure_reason: paymentEntity.error_description || 'Payment failed at gateway',
            updated_at: new Date().toISOString(),
          })
          .eq('razorpay_order_id', paymentEntity.order_id)
          .neq('payment_status', 'Captured');
        status = 'Processed';
      } else if (
        ['refund.created', 'refund.processed', 'refund.failed', 'refund.speed_changed'].includes(eventType) &&
        refundEntity?.id
      ) {
        const { data: refundRow } = await this.db
          .from('project_refunds')
          .select('*')
          .or(`razorpay_refund_id.eq.${refundEntity.id},razorpay_payment_id.eq.${refundEntity.payment_id}`)
          .maybeSingle();

        if (refundRow) {
          if (eventType === 'refund.processed' || refundEntity.status === 'processed') {
            await this.markRefundCompleted({ refundRow, razorpayRefundId: refundEntity.id });
          } else if (eventType === 'refund.failed' || refundEntity.status === 'failed') {
            await this.markRefundFailed({
              refundRow,
              razorpayRefundId: refundEntity.id,
              errorMessage: refundEntity.error_description || 'Refund failed at payment provider',
            });
          } else {
            await this.db
              .from('project_refunds')
              .update({
                razorpay_refund_id: refundEntity.id,
                refund_status: 'Processing',
                updated_at: new Date().toISOString(),
              })
              .eq('id', refundRow.id);
          }
          status = 'Processed';
        }
      }

      await this.db
        .from('payment_webhook_events')
        .update({ processing_status: status, processed_at: new Date().toISOString() })
        .eq('id', eventRow.id);

      return { duplicate: false, processing_status: status, provider_event_id: providerEventId };
    } catch (err) {
      await this.db
        .from('payment_webhook_events')
        .update({ processing_status: 'Failed', error_message: err.message, processed_at: new Date().toISOString() })
        .eq('id', eventRow.id);
      throw err;
    }
  }

  async markRefundCompleted({ refundRow, razorpayRefundId }) {
    const now = new Date().toISOString();
    await this.db
      .from('project_refunds')
      .update({
        razorpay_refund_id: razorpayRefundId || refundRow.razorpay_refund_id,
        refund_status: 'Completed',
        completed_at: now,
        last_error: null,
        updated_at: now,
      })
      .eq('id', refundRow.id);

    await this.db
      .from('project_deposits')
      .update({
        payment_status: 'Refund Completed',
        is_refunded: true,
        updated_at: now,
      })
      .eq('id', refundRow.deposit_id);

    await this.db
      .from('project_members')
      .update({ deposit_status: 'Refund Completed', updated_at: now })
      .eq('project_id', refundRow.project_id)
      .eq('user_id', refundRow.user_id);

    await this.logAudit({
      actorId: refundRow.approved_by || refundRow.user_id,
      actorRole: 'system',
      action: 'REFUND_COMPLETED',
      projectId: refundRow.project_id,
      entityType: 'project_refunds',
      entityId: refundRow.id,
      details: {
        razorpay_refund_id: razorpayRefundId || refundRow.razorpay_refund_id,
        refund_amount: refundRow.refund_amount,
      },
    });

    await this.notify({
      userId: refundRow.user_id,
      title: 'Deposit Refund Completed!',
      message: `₹${refundRow.refund_amount} has been successfully refunded to your original payment method (Refund ID: ${razorpayRefundId || refundRow.razorpay_refund_id}).`,
      type: 'refund_success',
      referenceId: refundRow.project_id,
    });
  }

  async markRefundFailed({ refundRow, razorpayRefundId = null, errorMessage = 'Refund failed' }) {
    const now = new Date().toISOString();
    await this.db
      .from('project_refunds')
      .update({
        ...(razorpayRefundId ? { razorpay_refund_id: razorpayRefundId } : {}),
        refund_status: 'Failed',
        last_error: errorMessage,
        updated_at: now,
      })
      .eq('id', refundRow.id);

    await this.db
      .from('project_deposits')
      .update({ payment_status: 'Refund Failed', updated_at: now })
      .eq('id', refundRow.deposit_id);

    await this.db
      .from('project_members')
      .update({ deposit_status: 'Refund Failed', updated_at: now })
      .eq('project_id', refundRow.project_id)
      .eq('user_id', refundRow.user_id);

    await this.logAudit({
      actorRole: 'system',
      action: 'REFUND_FAILED',
      projectId: refundRow.project_id,
      entityType: 'project_refunds',
      entityId: refundRow.id,
      details: { errorMessage, razorpay_refund_id: razorpayRefundId },
    });

    await this.notify({
      userId: refundRow.user_id,
      title: 'Refund Delayed / Requires Retry',
      message: `Your ₹${refundRow.refund_amount} refund encountered an issue (${errorMessage}). Our team has been alerted to retry it automatically.`,
      type: 'refund_failed',
      referenceId: refundRow.project_id,
    });

    await this.notifyAdmins({
      title: 'Deposit Refund Failed',
      message: `Refund ${refundRow.id} (₹${refundRow.refund_amount}) failed: ${errorMessage}. Please inspect and retry.`,
      type: 'refund_failed',
      referenceId: refundRow.project_id,
    });
  }

  /**
   * STEP 4 OF COMPLETION & REFUNDS: Execute Razorpay refund safely (STRICTLY 1-to-1 per deposit)
   */
  async processDepositRefund({
    deposit,
    refundAmount = null,
    deductionReason = null,
    refundReason = '100% Deposit Refund upon Verified Project Completion',
    triggerSource = 'Project Completion',
    approvedBy = null,
    isCompletionMessage = true,
  }) {
    this.ensureDb();
    this.ensureRazorpay();

    if (!deposit) throw new HttpError(404, 'Deposit record missing', 'DEPOSIT_NOT_FOUND');
    if (deposit.is_refunded || deposit.payment_status === 'Refund Completed') {
      throw new HttpError(409, 'This deposit has already been refunded', 'ALREADY_REFUNDED');
    }
    if (!deposit.razorpay_payment_id) {
      throw new HttpError(400, 'Deposit has no captured Razorpay payment ID', 'NO_PAYMENT_ID');
    }

    // Check strict 1-to-1 refund record lock
    const { data: existingRefund } = await this.db
      .from('project_refunds')
      .select('*')
      .eq('deposit_id', deposit.id)
      .maybeSingle();

    if (existingRefund) {
      if (existingRefund.refund_status === 'Completed' || existingRefund.refund_status === 'Processing') {
        throw new HttpError(409, `Refund already ${existingRefund.refund_status.toLowerCase()} for this deposit`, 'DUPLICATE_REFUND');
      }
      // If existing row is Pending/Under Review/Failed, execute retry via retryOrSyncRefund
      return this.executeRefundRecord({ refundRow: existingRefund, deposit, approvedBy, isCompletionMessage });
    }

    const originalAmount = Number(deposit.amount);
    const finalRefundAmount = refundAmount !== null ? Number(refundAmount) : originalAmount;
    if (finalRefundAmount < 0 || finalRefundAmount > originalAmount) {
      throw new HttpError(400, 'Invalid refund amount', 'INVALID_REFUND_AMOUNT');
    }

    const deductionAmount = Number((originalAmount - finalRefundAmount).toFixed(2));
    if (deductionAmount > 0 && !deductionReason) {
      throw new HttpError(400, 'A transparent agreement-backed reason is required for any partial refund', 'REASON_REQUIRED');
    }

    const { data: refundRow, error: insErr } = await this.db
      .from('project_refunds')
      .insert({
        deposit_id: deposit.id,
        user_id: deposit.user_id,
        project_id: deposit.project_id,
        original_amount: originalAmount,
        refund_amount: finalRefundAmount,
        deduction_amount: deductionAmount,
        deduction_reason: deductionReason || null,
        refund_status: finalRefundAmount === 0 ? 'Completed' : 'Pending',
        razorpay_payment_id: deposit.razorpay_payment_id,
        refund_reason: refundReason,
        trigger_source: triggerSource,
        approved_by: approvedBy,
        initiated_at: new Date().toISOString(),
        ...(finalRefundAmount === 0 ? { completed_at: new Date().toISOString() } : {}),
      })
      .select()
      .single();

    if (insErr) {
      if (insErr.code === '23505') {
        throw new HttpError(409, 'Duplicate refund prevented by database constraint', 'DUPLICATE_REFUND');
      }
      throw new HttpError(500, insErr.message, 'REFUND_RECORD_FAILED');
    }

    if (finalRefundAmount === 0) {
      await this.db
        .from('project_deposits')
        .update({ payment_status: 'Refund Completed', is_refunded: true })
        .eq('id', deposit.id);
      return refundRow;
    }

    return this.executeRefundRecord({ refundRow, deposit, approvedBy, isCompletionMessage });
  }

  async executeRefundRecord({ refundRow, deposit, approvedBy = null, isCompletionMessage = true }) {
    const refundPaise = Math.round(Number(refundRow.refund_amount) * 100);
    const now = new Date().toISOString();

    try {
      const rzpRefund = await this.razorpay.payments.refund(deposit.razorpay_payment_id, {
        amount: refundPaise,
        speed: 'normal',
        notes: {
          project_id: refundRow.project_id,
          user_id: refundRow.user_id,
          trigger_source: refundRow.trigger_source,
          refund_record_id: refundRow.id,
        },
      });

      const isImmediatelyProcessed = rzpRefund?.status === 'processed';
      const nextStatus = isImmediatelyProcessed ? 'Completed' : 'Processing';

      const { data: updated } = await this.db
        .from('project_refunds')
        .update({
          razorpay_refund_id: rzpRefund.id,
          refund_status: nextStatus,
          initiated_at: refundRow.initiated_at || now,
          completed_at: isImmediatelyProcessed ? now : null,
          last_error: null,
          approved_by: approvedBy || refundRow.approved_by,
          updated_at: now,
        })
        .eq('id', refundRow.id)
        .select()
        .single();

      await this.db
        .from('project_deposits')
        .update({
          payment_status: isImmediatelyProcessed ? 'Refund Completed' : 'Refund Processing',
          is_refunded: isImmediatelyProcessed,
          updated_at: now,
        })
        .eq('id', deposit.id);

      await this.db
        .from('project_members')
        .update({
          deposit_status: isImmediatelyProcessed ? 'Refund Completed' : 'Refund Processing',
          updated_at: now,
        })
        .eq('project_id', refundRow.project_id)
        .eq('user_id', refundRow.user_id);

      await this.logAudit({
        actorId: approvedBy || refundRow.user_id,
        actorRole: approvedBy ? 'admin' : 'system',
        action: 'REFUND_INITIATED',
        projectId: refundRow.project_id,
        entityType: 'project_refunds',
        entityId: refundRow.id,
        details: {
          razorpay_refund_id: rzpRefund.id,
          razorpay_status: rzpRefund.status,
          refund_amount: refundRow.refund_amount,
        },
      });

      await this.notify({
        userId: refundRow.user_id,
        title: isCompletionMessage
          ? 'Project Completed — Full Deposit Refund Initiated!'
          : 'Deposit Refund Initiated',
        message: isCompletionMessage
          ? `Congratulations! Your project has been successfully completed. Your full commitment deposit of ₹${refundRow.refund_amount} has been initiated for refund.`
          : `Your commitment deposit refund of ₹${refundRow.refund_amount} has been initiated (${refundRow.refund_reason}).`,
        type: isImmediatelyProcessed ? 'refund_success' : 'refund_initiated',
        referenceId: refundRow.project_id,
      });

      return updated || refundRow;
    } catch (err) {
      const errMsg = err?.error?.description || err?.message || 'Razorpay refund API request failed';
      await this.markRefundFailed({ refundRow, errorMessage: errMsg });
      return { ...refundRow, refund_status: 'Failed', last_error: errMsg };
    }
  }

  /**
   * Retry Failed Refund OR Sync Processing Refund from Razorpay
   */
  async retryOrSyncRefund(refundId, adminUserId) {
    this.ensureDb();
    this.ensureRazorpay();

    const { data: refundRow, error } = await this.db
      .from('project_refunds')
      .select('*')
      .eq('id', refundId)
      .single();

    if (error || !refundRow) {
      throw new HttpError(404, 'Refund record not found', 'REFUND_NOT_FOUND');
    }

    if (refundRow.refund_status === 'Completed') {
      return { alreadyCompleted: true, refund: refundRow };
    }

    const { data: deposit } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('id', refundRow.deposit_id)
      .single();

    if (!deposit) throw new HttpError(404, 'Associated deposit not found', 'DEPOSIT_NOT_FOUND');

    // If a Razorpay refund ID already exists and is Processing, fetch live status instead of creating duplicate!
    if (refundRow.razorpay_refund_id && refundRow.refund_status === 'Processing') {
      const liveRefund = await this.razorpay.payments.fetchRefund(
        deposit.razorpay_payment_id,
        refundRow.razorpay_refund_id
      );

      if (liveRefund?.status === 'processed') {
        await this.markRefundCompleted({ refundRow, razorpayRefundId: liveRefund.id });
        return { synced: true, status: 'Completed', refund: { ...refundRow, refund_status: 'Completed' } };
      }
      if (liveRefund?.status === 'failed') {
        await this.markRefundFailed({
          refundRow,
          razorpayRefundId: liveRefund.id,
          errorMessage: 'Razorpay reported refund failed during status sync',
        });
        return { synced: true, status: 'Failed', refund: { ...refundRow, refund_status: 'Failed' } };
      }
      return { synced: true, status: 'Processing', refund: refundRow };
    }

    // Increment retry_count and execute refund cleanly
    const { data: incremented } = await this.db
      .from('project_refunds')
      .update({
        retry_count: (refundRow.retry_count || 0) + 1,
        refund_status: 'Pending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', refundId)
      .select()
      .single();

    const result = await this.executeRefundRecord({
      refundRow: incremented || refundRow,
      deposit,
      approvedBy: adminUserId,
      isCompletionMessage: false,
    });

    await this.logAudit({
      actorId: adminUserId,
      actorRole: 'admin',
      action: 'REFUND_RETRY_EXECUTED',
      projectId: refundRow.project_id,
      entityType: 'project_refunds',
      entityId: refundId,
      details: { retry_count: (refundRow.retry_count || 0) + 1, resulting_status: result.refund_status },
    });

    return { retried: true, refund: result };
  }

  /**
   * STEP 1 OF COMPLETION: Leader Submits Project for Completion Verification
   */
  async submitCompletion(projectId, userId, payload) {
    this.ensureDb();
    const { final_description, github_repo_link, documentation_link, deliverables, completion_summary, evidence_links = [] } = payload;

    if (!final_description?.trim() || !deliverables?.trim() || !completion_summary?.trim()) {
      throw new HttpError(400, 'Final description, deliverables, and completion summary are required', 'MISSING_FIELDS');
    }

    const { data: project, error: projErr } = await this.db
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single();

    if (projErr || !project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');
    if (project.creator_id !== userId) {
      throw new HttpError(403, 'Only the project leader can submit project completion for verification', 'FORBIDDEN');
    }

    const { data: members } = await this.db
      .from('project_members')
      .select('user_id, membership_status')
      .eq('project_id', projectId)
      .eq('membership_status', 'Active');

    const nonLeaderMembers = (members || []).filter((m) => m.user_id !== userId);
    const initialStatus = nonLeaderMembers.length === 0 ? 'Ready For Admin Verification' : 'Pending Member Review';

    const { data: reqRow, error: insErr } = await this.db
      .from('project_completion_requests')
      .insert({
        project_id: projectId,
        submitted_by: userId,
        final_description: final_description.trim(),
        github_repo_link: github_repo_link?.trim() || project.github_url || null,
        documentation_link: documentation_link?.trim() || project.notion_url || null,
        deliverables: deliverables.trim(),
        completion_summary: completion_summary.trim(),
        evidence_links: Array.isArray(evidence_links) ? evidence_links : [],
        verification_status: initialStatus,
      })
      .select()
      .single();

    if (insErr) throw new HttpError(500, insErr.message, 'COMPLETION_SUBMIT_FAILED');

    await this.db
      .from('projects')
      .update({
        completion_status: nonLeaderMembers.length === 0 ? 'Team Review' : 'Submitted For Verification',
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId);

    // Update paid members' deposit_status label cleanly
    await this.db
      .from('project_members')
      .update({ deposit_status: 'Completion Verification', updated_at: new Date().toISOString() })
      .eq('project_id', projectId)
      .eq('deposit_status', 'Deposit Paid');

    // Notify every active member to review & confirm
    for (const member of nonLeaderMembers) {
      await this.notify({
        userId: member.user_id,
        title: 'Project Submitted for Completion Verification',
        message: `"${project.title}" has been submitted as completed. Please review the final deliverables to confirm completion or raise a dispute.`,
        type: 'completion_submitted',
        referenceId: projectId,
      });
    }

    await this.notifyAdmins({
      title: 'Project Completion Submitted',
      message: `Leader submitted "${project.title}" for completion verification.`,
      type: 'completion_submitted',
      referenceId: projectId,
    });

    await this.logAudit({
      actorId: userId,
      action: 'COMPLETION_SUBMITTED',
      projectId,
      entityType: 'project_completion_requests',
      entityId: reqRow.id,
      details: { status: initialStatus, active_members_to_confirm: nonLeaderMembers.length },
    });

    return reqRow;
  }

  /**
   * STEP 2 OF COMPLETION: Member Reviews Final Deliverables (Confirm or Dispute)
   */
  async reviewCompletion(projectId, userId, { completionRequestId, decision, comments = '' }) {
    this.ensureDb();
    if (!['Confirmed', 'Disputed'].includes(decision)) {
      throw new HttpError(400, 'Decision must be Confirmed or Disputed', 'INVALID_DECISION');
    }

    const { data: completionReq, error: cErr } = await this.db
      .from('project_completion_requests')
      .select('*')
      .eq('id', completionRequestId)
      .eq('project_id', projectId)
      .single();

    if (cErr || !completionReq) throw new HttpError(404, 'Completion request not found', 'NOT_FOUND');

    const { data: project } = await this.db.from('projects').select('id, title, creator_id').eq('id', projectId).single();

    // Ensure caller is an active collaborator
    const { data: membership } = await this.db
      .from('project_members')
      .select('id, membership_status')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!membership || membership.membership_status !== 'Active') {
      throw new HttpError(403, 'Only active team members can verify project completion', 'FORBIDDEN');
    }

    const { data: confirmation, error: confErr } = await this.db
      .from('project_completion_confirmations')
      .upsert(
        {
          completion_request_id: completionRequestId,
          project_id: projectId,
          user_id: userId,
          decision,
          comments: comments?.trim() || null,
          responded_at: new Date().toISOString(),
        },
        { onConflict: 'completion_request_id,user_id' }
      )
      .select()
      .single();

    if (confErr) throw new HttpError(500, confErr.message, 'CONFIRMATION_SAVE_FAILED');

    if (decision === 'Disputed') {
      // Create formal dispute and flag completion request as Disputed
      const { data: dispute } = await this.db
        .from('project_disputes')
        .insert({
          project_id: projectId,
          user_id: userId,
          related_completion_request_id: completionRequestId,
          dispute_type: 'Project Completion',
          description: comments?.trim() || 'Member disputed project completion deliverables.',
          dispute_status: 'Open',
        })
        .select()
        .single();

      await this.db
        .from('project_completion_requests')
        .update({ verification_status: 'Disputed' })
        .eq('id', completionRequestId);

      await this.db
        .from('projects')
        .update({ completion_status: 'Disputed', updated_at: new Date().toISOString() })
        .eq('id', projectId);

      if (project?.creator_id) {
        await this.notify({
          userId: project.creator_id,
          title: 'Project Completion Disputed',
          message: `A team member raised a completion dispute on "${project.title}": ${comments || 'Please review in Completion Verification.'}`,
          type: 'dispute_update',
          referenceId: projectId,
        });
      }

      await this.notifyAdmins({
        title: 'New Completion Dispute Filed',
        message: `Completion dispute raised on "${project?.title || projectId}" requiring admin verification.`,
        type: 'dispute_update',
        referenceId: projectId,
      });

      await this.logAudit({
        actorId: userId,
        action: 'COMPLETION_DISPUTED',
        projectId,
        entityType: 'project_disputes',
        entityId: dispute?.id || completionRequestId,
        details: { comments },
      });

      return { confirmation, completionStatus: 'Disputed', dispute };
    }

    // Check if all active non-submitter members have confirmed
    const { data: activeMembers } = await this.db
      .from('project_members')
      .select('user_id')
      .eq('project_id', projectId)
      .eq('membership_status', 'Active');

    const { data: allConfirmations } = await this.db
      .from('project_completion_confirmations')
      .select('user_id, decision')
      .eq('completion_request_id', completionRequestId);

    const requiredIds = (activeMembers || [])
      .map((m) => m.user_id)
      .filter((uid) => uid !== completionReq.submitted_by);

    const confirmedIds = new Set(
      (allConfirmations || []).filter((c) => c.decision === 'Confirmed').map((c) => c.user_id)
    );
    const hasOpenDispute = (allConfirmations || []).some((c) => c.decision === 'Disputed');
    const allConfirmed = requiredIds.every((uid) => confirmedIds.has(uid));

    const nextVerificationStatus = hasOpenDispute
      ? 'Disputed'
      : allConfirmed
      ? 'Ready For Admin Verification'
      : 'Pending Member Review';

    await this.db
      .from('project_completion_requests')
      .update({ verification_status: nextVerificationStatus })
      .eq('id', completionRequestId);

    await this.logAudit({
      actorId: userId,
      action: 'COMPLETION_CONFIRMED_BY_MEMBER',
      projectId,
      entityType: 'project_completion_confirmations',
      entityId: confirmation.id,
      details: { nextVerificationStatus },
    });

    if (nextVerificationStatus === 'Ready For Admin Verification') {
      await this.db
        .from('projects')
        .update({ completion_status: 'Team Review', updated_at: new Date().toISOString() })
        .eq('id', projectId);

      await this.notifyAdmins({
        title: 'Project Ready for Final Admin Verification',
        message: `All active members confirmed completion for "${project?.title || projectId}". Ready to verify and release 100% deposit refunds.`,
        type: 'completion_verified',
        referenceId: projectId,
      });
    }

    return { confirmation, completionStatus: nextVerificationStatus };
  }

  /**
   * STEP 3 & 4 OF COMPLETION: Admin Verifies Project & Automatically Processes 100% Deposit Refunds
   */
  async adminVerifyCompletionAndRefund(projectId, adminUserId, { completionRequestId = null, adminNotes = '', allowForceVerify = false } = {}) {
    this.ensureDb();

    const { data: project } = await this.db.from('projects').select('*').eq('id', projectId).single();
    if (!project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');

    // Check open disputes
    const { data: openDisputes } = await this.db
      .from('project_disputes')
      .select('*')
      .eq('project_id', projectId)
      .in('dispute_status', ['Open', 'Under Review']);

    if (openDisputes && openDisputes.length > 0 && !allowForceVerify) {
      throw new HttpError(
        409,
        `Cannot verify completion while ${openDisputes.length} open dispute(s) remain unresolved`,
        'OPEN_DISPUTES'
      );
    }

    // Check outstanding handovers
    const { data: pendingHandovers } = await this.db
      .from('project_exit_requests')
      .select('id')
      .eq('project_id', projectId)
      .in('handover_status', ['Pending', 'Submitted']);

    if (pendingHandovers && pendingHandovers.length > 0 && !allowForceVerify) {
      throw new HttpError(
        409,
        `Cannot verify completion while ${pendingHandovers.length} member handover(s) are pending review`,
        'PENDING_HANDOVERS'
      );
    }

    const now = new Date().toISOString();

    // Update completion request if present
    if (completionRequestId) {
      await this.db
        .from('project_completion_requests')
        .update({
          verification_status: 'Verified Completed',
          verified_at: now,
          verified_by: adminUserId,
          admin_notes: adminNotes || 'Verified project deliverables, confirmations, and deposit records.',
        })
        .eq('id', completionRequestId);
    } else {
      await this.db
        .from('project_completion_requests')
        .update({
          verification_status: 'Verified Completed',
          verified_at: now,
          verified_by: adminUserId,
          admin_notes: adminNotes || 'Verified by administrator.',
        })
        .eq('project_id', projectId)
        .in('verification_status', ['Pending Member Review', 'Ready For Admin Verification', 'Disputed']);
    }

    // Mark project successfully completed
    await this.db
      .from('projects')
      .update({
        status: 'Completed',
        completion_status: 'Verified Completed',
        updated_at: now,
      })
      .eq('id', projectId);

    // Add active members to portfolio
    const { data: activeMembers } = await this.db
      .from('project_members')
      .select('user_id, role')
      .eq('project_id', projectId)
      .eq('membership_status', 'Active');

    for (const m of activeMembers || []) {
      await this.db
        .from('project_portfolio')
        .upsert(
          {
            project_id: projectId,
            user_id: m.user_id,
            custom_role: m.role || 'Contributor',
            custom_description: `Successfully completed "${project.title}" and passed Collynk completion verification.`,
          },
          { onConflict: 'user_id,project_id' }
        );

      await this.notify({
        userId: m.user_id,
        title: 'Project Successfully Completed!',
        message: `"${project.title}" has been verified as Project Successfully Completed and added to your Portfolio.`,
        type: 'completion_verified',
        referenceId: projectId,
      });
    }

    // Retrieve every eligible Captured, non-refunded deposit and refund 100%
    const { data: eligibleDeposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('payment_status', 'Captured')
      .eq('is_refunded', false);

    const refundsProcessed = [];
    for (const dep of eligibleDeposits || []) {
      const ref = await this.processDepositRefund({
        deposit: dep,
        refundAmount: Number(dep.amount), // 100% refundable — zero deductions
        refundReason: '100% Deposit Refund upon Verified Project Completion',
        triggerSource: 'Project Completion',
        approvedBy: adminUserId,
        isCompletionMessage: true,
      });
      refundsProcessed.push(ref);
    }

    await this.logAudit({
      actorId: adminUserId,
      actorRole: 'admin',
      action: 'PROJECT_COMPLETION_VERIFIED',
      projectId,
      entityType: 'projects',
      entityId: projectId,
      details: {
        completionRequestId,
        refundsInitiatedCount: refundsProcessed.length,
        adminNotes,
      },
    });

    return {
      success: true,
      completion_status: 'Verified Completed',
      refundsProcessed,
    };
  }

  /**
   * Cancel project & trigger 100% refund for all paid deposits
   */
  async cancelProjectAndRefund(projectId, actorUserId, { isAdmin = false, reason = 'Project cancelled' } = {}) {
    this.ensureDb();
    const { data: project } = await this.db.from('projects').select('*').eq('id', projectId).single();
    if (!project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');

    if (!isAdmin && project.creator_id !== actorUserId) {
      throw new HttpError(403, 'Only the project leader or an admin can cancel this project', 'FORBIDDEN');
    }

    if (project.completion_status === 'Verified Completed') {
      throw new HttpError(400, 'Cannot cancel an already verified completed project', 'ALREADY_COMPLETED');
    }

    await this.db
      .from('projects')
      .update({
        status: 'Cancelled',
        completion_status: 'Cancelled',
        updated_at: new Date().toISOString(),
      })
      .eq('id', projectId);

    const { data: eligibleDeposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('payment_status', 'Captured')
      .eq('is_refunded', false);

    const refunds = [];
    for (const dep of eligibleDeposits || []) {
      const ref = await this.processDepositRefund({
        deposit: dep,
        refundAmount: Number(dep.amount),
        refundReason: `100% Refund due to Project Cancellation: ${reason}`,
        triggerSource: 'Project Cancellation',
        approvedBy: isAdmin ? actorUserId : null,
        isCompletionMessage: false,
      });
      refunds.push(ref);
    }

    await this.logAudit({
      actorId: actorUserId,
      actorRole: isAdmin ? 'admin' : 'leader',
      action: 'PROJECT_CANCELLED_AND_REFUNDED',
      projectId,
      entityType: 'projects',
      entityId: projectId,
      details: { reason, refundsCount: refunds.length },
    });

    return { success: true, refunds };
  }

  /**
   * MEMBER EXIT WORKFLOW
   */
  async submitExitRequest(projectId, userId, payload) {
    this.ensureDb();
    const {
      exit_reason,
      custom_reason = null,
      is_emergency = false,
      current_task_status = '',
      completed_work = '',
      pending_work = '',
      handover_docs = '',
      preferred_exit_date = null,
    } = payload;

    if (!exit_reason) throw new HttpError(400, 'Reason for leaving is required', 'MISSING_REASON');

    const { data: project } = await this.db.from('projects').select('id, title, creator_id').eq('id', projectId).single();
    if (!project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');

    if (project.creator_id === userId && !is_emergency) {
      const { count } = await this.db
        .from('project_members')
        .select('*', { count: 'exact', head: true })
        .eq('project_id', projectId)
        .neq('user_id', userId)
        .eq('membership_status', 'Active');

      if ((count || 0) > 0) {
        throw new HttpError(
          400,
          'Project leaders must transfer ownership before a non-emergency exit',
          'OWNERSHIP_TRANSFER_REQUIRED'
        );
      }
    }

    const { data: paidDeposit } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .eq('payment_status', 'Captured')
      .maybeSingle();

    const handoverStatus = is_emergency
      ? 'Emergency Auto-Approved'
      : completed_work || handover_docs
      ? 'Submitted'
      : 'Pending';

    const requestStatus = is_emergency ? 'Exited' : handoverStatus === 'Submitted' ? 'Handover Pending' : 'Exit Requested';

    const { data: exitReq, error: insErr } = await this.db
      .from('project_exit_requests')
      .insert({
        project_id: projectId,
        user_id: userId,
        exit_reason,
        custom_reason,
        is_emergency: !!is_emergency,
        current_task_status,
        completed_work,
        pending_work,
        handover_docs,
        handover_status: handoverStatus,
        refund_decision: !paidDeposit
          ? 'Not Applicable'
          : is_emergency
          ? 'Full Refund Approved'
          : 'Pending Review',
        refund_amount: paidDeposit ? Number(paidDeposit.amount) : 0,
        refund_decision_reason: is_emergency ? 'Emergency exit policy: eligible for 100% deposit refund without penalty' : null,
        status: requestStatus,
        preferred_exit_date: preferred_exit_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      })
      .select()
      .single();

    if (insErr) throw new HttpError(500, insErr.message, 'EXIT_REQUEST_FAILED');

    const now = new Date().toISOString();
    await this.db
      .from('project_members')
      .update({
        membership_status: requestStatus,
        ...(is_emergency ? { exited_at: now } : {}),
        ...(paidDeposit ? { deposit_status: is_emergency ? 'Refund Processing' : 'Refund Under Review' } : {}),
        updated_at: now,
      })
      .eq('project_id', projectId)
      .eq('user_id', userId);

    // If emergency exit, open role vacancy & process immediate 100% refund
    let emergencyRefund = null;
    if (is_emergency) {
      await this.vacateMemberRole({ projectId, userId });
      if (paidDeposit) {
        emergencyRefund = await this.processDepositRefund({
          deposit: paidDeposit,
          refundAmount: Number(paidDeposit.amount),
          refundReason: 'Emergency Exit with Automatic Full Refund Protection',
          triggerSource: 'Emergency Exit',
          isCompletionMessage: false,
        });
      }
    }

    if (project.creator_id && project.creator_id !== userId) {
      await this.notify({
        userId: project.creator_id,
        title: is_emergency ? 'Member Emergency Exit' : 'Member Exit Request & Handover',
        message: is_emergency
          ? `A member triggered an immediate emergency exit on "${project.title}" (${exit_reason}). Their position is now vacant for replacement.`
          : `A team member submitted an exit request on "${project.title}" (${exit_reason}). Please review their handover.`,
        type: 'exit_requested',
        referenceId: projectId,
      });
    }

    await this.logAudit({
      actorId: userId,
      action: is_emergency ? 'MEMBER_EMERGENCY_EXIT' : 'MEMBER_EXIT_REQUESTED',
      projectId,
      entityType: 'project_exit_requests',
      entityId: exitReq.id,
      details: { exit_reason, is_emergency, handoverStatus },
    });

    return { exitRequest: exitReq, emergencyRefund };
  }

  async vacateMemberRole({ projectId, userId }) {
    const { data: member } = await this.db
      .from('project_members')
      .select('role_id, role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle();

    if (member?.role_id) {
      await this.db
        .from('project_roles')
        .update({ is_filled: false, vacant_since: new Date().toISOString(), vacated_by: userId })
        .eq('id', member.role_id)
        .eq('project_id', projectId);
    } else if (member?.role && member.role !== 'Admin') {
      // Create an explicit vacant role listing so leaders can invite a replacement
      await this.db.from('project_roles').insert({
        project_id: projectId,
        title: member.role,
        role_type: 'Custom',
        description: `Vacant role previously held by departing member`,
        is_filled: false,
        vacant_since: new Date().toISOString(),
        vacated_by: userId,
      });
    }
  }

  /**
   * Leader approves handover & recommends refund disposition.
   * NOTE: Leaders CANNOT confiscate/withhold deposits arbitrarily!
   * Choosing 'Under Admin Review' routes to Collynk Admin dispute/review queue.
   */
  async reviewExitRequest(projectId, leaderId, exitRequestId, {
    handoverStatus = 'Approved',
    leaderNotes = '',
    refundRecommendation = 'Full Refund Approved',
    taskReassignments = [],
  }) {
    this.ensureDb();
    const { data: project } = await this.db.from('projects').select('id, title, creator_id').eq('id', projectId).single();
    if (!project || project.creator_id !== leaderId) {
      throw new HttpError(403, 'Only the project leader can review exit requests', 'FORBIDDEN');
    }

    const { data: exitReq } = await this.db
      .from('project_exit_requests')
      .select('*')
      .eq('id', exitRequestId)
      .eq('project_id', projectId)
      .single();

    if (!exitReq) throw new HttpError(404, 'Exit request not found', 'EXIT_NOT_FOUND');

    // Enforce anti-confiscation safeguard: leaders may approve full refund or escalate to Admin review; NEVER withhold unilaterally!
    if (!['Full Refund Approved', 'Under Admin Review', 'Not Applicable'].includes(refundRecommendation)) {
      throw new HttpError(
        403,
        'Project leaders cannot confiscate or deduct deposits. Choose Full Refund Approved or escalate Under Admin Review.',
        'CONFISCATION_FORBIDDEN'
      );
    }

    const { data: paidDeposit } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .eq('user_id', exitReq.user_id)
      .eq('payment_status', 'Captured')
      .maybeSingle();

    const actualRefundDecision = !paidDeposit ? 'Not Applicable' : refundRecommendation;
    const now = new Date().toISOString();

    const { data: updatedExit } = await this.db
      .from('project_exit_requests')
      .update({
        handover_status: handoverStatus,
        handover_reviewed_by: leaderId,
        leader_notes: leaderNotes || null,
        refund_decision: actualRefundDecision,
        refund_amount: paidDeposit && actualRefundDecision === 'Full Refund Approved' ? Number(paidDeposit.amount) : 0,
        refund_decision_reason: leaderNotes || (actualRefundDecision === 'Under Admin Review' ? 'Escalated to Admin for fair agreement review' : 'Mutual exit & handover completed'),
        status: 'Exited',
        updated_at: now,
      })
      .eq('id', exitRequestId)
      .select()
      .single();

    await this.db
      .from('project_members')
      .update({
        membership_status: 'Exited',
        exited_at: now,
        ...(paidDeposit
          ? { deposit_status: actualRefundDecision === 'Full Refund Approved' ? 'Refund Processing' : 'Refund Under Review' }
          : {}),
        updated_at: now,
      })
      .eq('project_id', projectId)
      .eq('user_id', exitReq.user_id);

    // Reassign tasks cleanly to 'To Do'
    for (const item of taskReassignments || []) {
      if (item.taskId && item.newAssigneeId) {
        await this.db
          .from('project_tasks')
          .update({ assignee_id: item.newAssigneeId, status: 'To Do', updated_at: now })
          .eq('id', item.taskId)
          .eq('project_id', projectId);
      }
    }

    // Open vacancy for replacement
    await this.vacateMemberRole({ projectId, userId: exitReq.user_id });

    let refundRecord = null;
    if (paidDeposit && actualRefundDecision === 'Full Refund Approved') {
      refundRecord = await this.processDepositRefund({
        deposit: paidDeposit,
        refundAmount: Number(paidDeposit.amount),
        refundReason: 'Mutually Agreed Exit with Verified Handover (100% Refund)',
        triggerSource: 'Member Exit',
        approvedBy: leaderId,
        isCompletionMessage: false,
      });
    } else if (paidDeposit && actualRefundDecision === 'Under Admin Review') {
      await this.db
        .from('project_deposits')
        .update({ payment_status: 'Refund Under Review', updated_at: now })
        .eq('id', paidDeposit.id);

      await this.db.from('project_disputes').insert({
        project_id: projectId,
        user_id: exitReq.user_id,
        related_deposit_id: paidDeposit.id,
        related_exit_request_id: exitRequestId,
        dispute_type: 'Exit Refund',
        description: `Exit refund review requested by leader. Notes: ${leaderNotes || 'Pending fair contribution & agreement evaluation.'}`,
        dispute_status: 'Open',
      });

      await this.notifyAdmins({
        title: 'Exit Refund Escalated for Review',
        message: `Exit refund for "${project.title}" (₹${paidDeposit.amount}) is awaiting transparent admin decision.`,
        type: 'dispute_update',
        referenceId: projectId,
      });
    }

    await this.notify({
      userId: exitReq.user_id,
      title: 'Exit Handover Reviewed',
      message:
        actualRefundDecision === 'Full Refund Approved'
          ? `Your exit from "${project.title}" is approved and your full deposit refund of ₹${paidDeposit?.amount || 0} has been initiated.`
          : actualRefundDecision === 'Under Admin Review'
          ? `Your handover for "${project.title}" is complete. Your ₹${paidDeposit?.amount} deposit is under transparent Admin review according to your agreement.`
          : `Your exit and handover for "${project.title}" have been approved.`,
      type: 'exit_approved',
      referenceId: projectId,
    });

    await this.logAudit({
      actorId: leaderId,
      actorRole: 'leader',
      action: 'MEMBER_EXIT_APPROVED',
      projectId,
      entityType: 'project_exit_requests',
      entityId: exitRequestId,
      details: { handoverStatus, actualRefundDecision, reassignedTasks: (taskReassignments || []).length },
    });

    return { exitRequest: updatedExit, refund: refundRecord };
  }

  /**
   * Leader invites a replacement candidate for a vacant role
   */
  async inviteReplacementMember(projectId, leaderId, { roleId = null, candidateUserId, roleTitle = 'Member', requiredSkills = [] }) {
    this.ensureDb();
    const { data: project } = await this.db.from('projects').select('id, title, creator_id').eq('id', projectId).single();
    if (!project || project.creator_id !== leaderId) {
      throw new HttpError(403, 'Only the project leader can invite replacement members', 'FORBIDDEN');
    }

    let finalRoleId = roleId;
    if (!finalRoleId) {
      const { data: createdRole } = await this.db
        .from('project_roles')
        .insert({
          project_id: projectId,
          title: roleTitle,
          required_skills: requiredSkills,
          is_filled: false,
          vacant_since: new Date().toISOString(),
        })
        .select()
        .single();
      finalRoleId = createdRole?.id;
    }

    await this.db.from('project_invites').upsert(
      {
        project_id: projectId,
        inviter_id: leaderId,
        invitee_id: candidateUserId,
        status: 'Pending',
      },
      { onConflict: 'project_id,invitee_id' }
    );

    await this.notify({
      userId: candidateUserId,
      title: `Invited to Join "${project.title}"`,
      message: `You have been invited as a replacement for role "${roleTitle}". Review the agreement & deposit details to join.`,
      type: 'project_invite',
      referenceId: projectId,
    });

    await this.logAudit({
      actorId: leaderId,
      actorRole: 'leader',
      action: 'REPLACEMENT_INVITED',
      projectId,
      entityType: 'project_roles',
      entityId: finalRoleId,
      details: { candidateUserId, roleTitle },
    });

    return { success: true, roleId: finalRoleId };
  }

  /**
   * File a Dispute
   */
  async createDispute(projectId, userId, { dispute_type, description, related_deposit_id = null, related_exit_request_id = null, related_completion_request_id = null }) {
    this.ensureDb();
    if (!description?.trim()) throw new HttpError(400, 'Dispute description is required', 'MISSING_DESCRIPTION');

    const { data: dispute, error } = await this.db
      .from('project_disputes')
      .insert({
        project_id: projectId,
        user_id: userId,
        related_deposit_id,
        related_exit_request_id,
        related_completion_request_id,
        dispute_type: dispute_type || 'Deposit Issue',
        description: description.trim(),
        dispute_status: 'Open',
      })
      .select()
      .single();

    if (error) throw new HttpError(500, error.message, 'DISPUTE_CREATE_FAILED');

    if (related_deposit_id) {
      await this.db
        .from('project_deposits')
        .update({ payment_status: 'Refund Under Review', updated_at: new Date().toISOString() })
        .eq('id', related_deposit_id)
        .eq('payment_status', 'Captured');
    }

    await this.notifyAdmins({
      title: `New ${dispute.dispute_type} Dispute`,
      message: `Dispute filed on project ${projectId}: ${description.slice(0, 120)}`,
      type: 'dispute_update',
      referenceId: projectId,
    });

    await this.logAudit({
      actorId: userId,
      action: 'DISPUTE_FILED',
      projectId,
      entityType: 'project_disputes',
      entityId: dispute.id,
      details: { dispute_type },
    });

    return dispute;
  }

  /**
   * ADMIN: Resolve Dispute and/or Process Exit Refund Decision transparently
   */
  async resolveDispute(disputeId, adminUserId, { resolution, disputeStatus = 'Resolved', refundAction = 'None', refundAmount = null }) {
    this.ensureDb();
    if (!resolution?.trim()) throw new HttpError(400, 'Transparent resolution reason is required', 'MISSING_RESOLUTION');

    const { data: dispute, error: dErr } = await this.db
      .from('project_disputes')
      .select('*')
      .eq('id', disputeId)
      .single();

    if (dErr || !dispute) throw new HttpError(404, 'Dispute not found', 'DISPUTE_NOT_FOUND');

    const now = new Date().toISOString();
    const { data: updated } = await this.db
      .from('project_disputes')
      .update({
        dispute_status: disputeStatus,
        resolution: resolution.trim(),
        resolved_by: adminUserId,
        resolved_at: now,
        updated_at: now,
      })
      .eq('id', disputeId)
      .select()
      .single();

    let refund = null;
    if (refundAction !== 'None') {
      let targetDeposit = null;
      if (dispute.related_deposit_id) {
        const { data: dep } = await this.db.from('project_deposits').select('*').eq('id', dispute.related_deposit_id).maybeSingle();
        targetDeposit = dep;
      } else {
        const { data: dep } = await this.db
          .from('project_deposits')
          .select('*')
          .eq('project_id', dispute.project_id)
          .eq('user_id', dispute.user_id)
          .in('payment_status', ['Captured', 'Refund Under Review', 'Refund Failed'])
          .maybeSingle();
        targetDeposit = dep;
      }

      if (targetDeposit && !targetDeposit.is_refunded) {
        const original = Number(targetDeposit.amount);
        const amountToRefund =
          refundAction === 'Full Refund'
            ? original
            : refundAction === 'Agreed Partial Refund' && refundAmount !== null
            ? Number(refundAmount)
            : 0;

        refund = await this.processDepositRefund({
          deposit: targetDeposit,
          refundAmount: amountToRefund,
          deductionReason: amountToRefund < original ? resolution.trim() : null,
          refundReason: `Admin Dispute Resolution: ${resolution.trim()}`,
          triggerSource: 'Admin Resolution',
          approvedBy: adminUserId,
          isCompletionMessage: false,
        });

        if (dispute.related_exit_request_id) {
          await this.db
            .from('project_exit_requests')
            .update({
              refund_decision:
                amountToRefund === original
                  ? 'Full Refund Approved'
                  : amountToRefund > 0
                  ? 'Partial Refund Approved'
                  : 'Withheld By Agreement',
              refund_amount: amountToRefund,
              refund_decision_reason: resolution.trim(),
              updated_at: now,
            })
            .eq('id', dispute.related_exit_request_id);
        }
      }
    }

    await this.notify({
      userId: dispute.user_id,
      title: `Dispute ${disputeStatus}`,
      message: `Your ${dispute.dispute_type} dispute has been reviewed: ${resolution.trim()}`,
      type: 'dispute_update',
      referenceId: dispute.project_id,
    });

    await this.logAudit({
      actorId: adminUserId,
      actorRole: 'admin',
      action: 'DISPUTE_RESOLVED',
      projectId: dispute.project_id,
      entityType: 'project_disputes',
      entityId: disputeId,
      details: { disputeStatus, refundAction, resolution },
    });

    return { dispute: updated, refund };
  }

  /**
   * Map raw DB statuses to exact Section 9 Student Commitment Dashboard Labels
   */
  computeStudentDepositLabel({ deposit, refund, project, member }) {
    if (!deposit && (!project?.deposit_required || Number(project?.commitment_deposit_amount || 0) === 0)) {
      return project?.completion_status === 'Submitted For Verification' || project?.completion_status === 'Team Review'
        ? 'Completion Verification'
        : 'Project In Progress';
    }
    if (refund?.refund_status === 'Completed' || deposit?.payment_status === 'Refund Completed') return 'Refund Completed';
    if (refund?.refund_status === 'Processing' || deposit?.payment_status === 'Refund Processing') return 'Refund Processing';
    if (refund?.refund_status === 'Under Review' || deposit?.payment_status === 'Refund Under Review') return 'Refund Under Review';
    if (deposit?.payment_status === 'Refund Failed') return 'Refund Processing';
    if (project?.completion_status === 'Submitted For Verification' || project?.completion_status === 'Team Review' || project?.completion_status === 'Disputed') {
      return 'Completion Verification';
    }
    if (deposit?.payment_status === 'Captured') {
      return member?.deposit_status === 'Project In Progress' ? 'Project In Progress' : 'Deposit Paid';
    }
    return 'Payment Pending';
  }

  /**
   * Student Commitment Dashboard Aggregation
   */
  async getStudentDashboard(userId) {
    this.ensureDb();

    const { data: memberships } = await this.db
      .from('project_members')
      .select(`
        *,
        project:project_id (
          id, title, description, category, status, completion_status,
          commitment_deposit_amount, deposit_required, project_duration,
          start_date, expected_completion_date, creator_id, github_url, notion_url
        )
      `)
      .eq('user_id', userId)
      .order('joined_at', { ascending: false });

    const { data: allTasks } = await this.db
      .from('project_tasks')
      .select('*')
      .or(`assignee_id.eq.${userId},assigned_user_id.eq.${userId}`);

    const { data: deposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const { data: refunds } = await this.db
      .from('project_refunds')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    const { data: acceptances } = await this.db
      .from('agreement_acceptances')
      .select('*')
      .eq('user_id', userId)
      .eq('is_latest', true);

    const projects = (memberships || []).map((mem) => {
      const proj = mem.project;
      const pid = mem.project_id;
      const myTasks = (allTasks || []).filter((t) => t.project_id === pid);
      const completedTasks = myTasks.filter((t) => t.status === 'Completed');
      const pendingTasks = myTasks.filter((t) => t.status !== 'Completed');
      const upcomingDeadlines = pendingTasks
        .filter((t) => t.deadline)
        .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

      const deposit = (deposits || []).find(
        (d) => d.project_id === pid && ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review', 'Refund Failed'].includes(d.payment_status)
      ) || (deposits || []).find((d) => d.project_id === pid) || null;

      const refund = deposit ? (refunds || []).find((r) => r.deposit_id === deposit.id) || null : null;
      const acceptance = (acceptances || []).find((a) => a.project_id === pid) || null;

      const statusLabel = this.computeStudentDepositLabel({ deposit, refund, project: proj, member: mem });
      const effortHours = myTasks.reduce((sum, t) => sum + Number(t.actual_effort_hours || t.estimated_effort_hours || 0), 0);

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

    return {
      projects,
      deposits: deposits || [],
      refunds: refunds || [],
    };
  }

  /**
   * Project Leader Commitment Management Dashboard
   */
  async getLeaderDashboard(projectId, userId) {
    this.ensureDb();

    const { data: project } = await this.db
      .from('projects')
      .select(`
        *,
        roles:project_roles (*)
      `)
      .eq('id', projectId)
      .single();

    if (!project) throw new HttpError(404, 'Project not found', 'PROJECT_NOT_FOUND');

    const { data: members } = await this.db
      .from('project_members')
      .select('*, profiles:user_id (id, name, avatar_url, college_name)')
      .eq('project_id', projectId);

    const isCollaborator = project.creator_id === userId || (members || []).some((m) => m.user_id === userId);
    if (!isCollaborator) {
      const { data: prof } = await this.db.from('profiles').select('role').eq('id', userId).maybeSingle();
      if (prof?.role !== 'system_admin') {
        throw new HttpError(403, 'You do not have access to this project workspace dashboard', 'FORBIDDEN');
      }
    }

    const { data: acceptances } = await this.db
      .from('agreement_acceptances')
      .select('*')
      .eq('project_id', projectId)
      .eq('is_latest', true);

    const { data: deposits } = await this.db
      .from('project_deposits')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    const { data: refunds } = await this.db
      .from('project_refunds')
      .select('*')
      .eq('project_id', projectId);

    const { data: tasks } = await this.db
      .from('project_tasks')
      .select('*')
      .eq('project_id', projectId);

    const { data: exitRequests } = await this.db
      .from('project_exit_requests')
      .select('*, user:user_id (id, name, avatar_url)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    const { data: completionRequests } = await this.db
      .from('project_completion_requests')
      .select('*, confirmations:project_completion_confirmations (*)')
      .eq('project_id', projectId)
      .order('submitted_at', { ascending: false });

    const { data: disputes } = await this.db
      .from('project_disputes')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    const now = Date.now();
    const allTasks = tasks || [];
    const completedTasks = allTasks.filter((t) => t.status === 'Completed');
    const missedDeadlines = allTasks.filter((t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline).getTime() < now);

    const memberSummaries = (members || []).map((m) => {
      const mTasks = allTasks.filter((t) => t.assignee_id === m.user_id || t.assigned_user_id === m.user_id);
      const mDone = mTasks.filter((t) => t.status === 'Completed');
      const mAcc = (acceptances || []).find((a) => a.user_id === m.user_id);
      const mDep = (deposits || []).find((d) => d.user_id === m.user_id && ['Captured', 'Refund Processing', 'Refund Completed', 'Refund Under Review', 'Refund Failed'].includes(d.payment_status))
        || (deposits || []).find((d) => d.user_id === m.user_id);
      const mRef = mDep ? (refunds || []).find((r) => r.deposit_id === mDep.id) : null;

      return {
        ...m,
        agreementAccepted: !!mAcc,
        acceptedVersion: mAcc?.accepted_version || null,
        depositStatus: this.computeStudentDepositLabel({ deposit: mDep, refund: mRef, project, member: m }),
        depositAmount: mDep ? Number(mDep.amount) : 0,
        tasksAssigned: mTasks.length,
        tasksCompleted: mDone.length,
        effortHours: mTasks.reduce((s, t) => s + Number(t.actual_effort_hours || t.estimated_effort_hours || 0), 0),
      };
    });

    const vacantRoles = (project.roles || []).filter((r) => !r.is_filled);

    return {
      isLeader: project.creator_id === userId,
      project,
      totalMembers: (members || []).length,
      activeMembersCount: (members || []).filter((m) => m.membership_status === 'Active').length,
      taskCompletionPercent: allTasks.length === 0 ? 0 : Math.round((completedTasks.length / allTasks.length) * 100),
      missedDeadlines,
      memberSummaries,
      exitRequests: exitRequests || [],
      vacantRoles,
      completionRequests: completionRequests || [],
      disputes: disputes || [],
      deposits: deposits || [],
      refunds: refunds || [],
      notice: 'Leaders have read-only visibility into deposit and refund statuses and cannot withdraw, transfer, or confiscate member funds.',
    };
  }

  /**
   * ADMIN: Complete platform overview (Completions, Disputes, Deposits, Refunds, Audit Logs)
   */
  async getAdminOverview() {
    this.ensureDb();

    const [
      { data: completionRequests },
      { data: disputes },
      { data: deposits },
      { data: refunds },
      { data: exitRequests },
      { data: auditLogs },
    ] = await Promise.all([
      this.db
        .from('project_completion_requests')
        .select('*, project:project_id (id, title, commitment_deposit_amount, deposit_required, completion_status), submitter:submitted_by (id, name)')
        .order('submitted_at', { ascending: false })
        .limit(50),
      this.db
        .from('project_disputes')
        .select('*, project:project_id (id, title), user:user_id (id, name, college_email)')
        .order('created_at', { ascending: false })
        .limit(50),
      this.db
        .from('project_deposits')
        .select('*, project:project_id (id, title), user:user_id (id, name, college_email)')
        .order('created_at', { ascending: false })
        .limit(100),
      this.db
        .from('project_refunds')
        .select('*, project:project_id (id, title), user:user_id (id, name)')
        .order('created_at', { ascending: false })
        .limit(100),
      this.db
        .from('project_exit_requests')
        .select('*, project:project_id (id, title), user:user_id (id, name)')
        .order('created_at', { ascending: false })
        .limit(50),
      this.db
        .from('audit_logs')
        .select('*, project:project_id (id, title)')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);

    return {
      completionRequests: completionRequests || [],
      disputes: disputes || [],
      deposits: deposits || [],
      refunds: refunds || [],
      exitRequests: exitRequests || [],
      auditLogs: auditLogs || [],
    };
  }

  /**
   * Trigger upcoming & missed deadline notifications for project members
   */
  async checkAndNotifyTaskDeadlines(projectId) {
    this.ensureDb();
    const { data: tasks } = await this.db
      .from('project_tasks')
      .select('id, title, deadline, status, assignee_id, assigned_user_id, deadline_notified')
      .eq('project_id', projectId)
      .neq('status', 'Completed')
      .eq('deadline_notified', false)
      .not('deadline', 'is', null);

    const now = Date.now();
    const in24h = now + 24 * 60 * 60 * 1000;
    let notifiedCount = 0;

    for (const task of tasks || []) {
      const targetUser = task.assignee_id || task.assigned_user_id;
      if (!targetUser) continue;

      const dueMs = new Date(task.deadline).getTime();
      if (dueMs < now) {
        await this.notify({
          userId: targetUser,
          title: 'Missed Task Deadline',
          message: `Task "${task.title}" passed its deadline (${new Date(task.deadline).toDateString()}). Please update status or request help.`,
          type: 'missed_deadline',
          referenceId: projectId,
        });
        await this.db.from('project_tasks').update({ deadline_notified: true }).eq('id', task.id);
        notifiedCount++;
      } else if (dueMs <= in24h) {
        await this.notify({
          userId: targetUser,
          title: 'Task Deadline Within 24 Hours',
          message: `Reminder: "${task.title}" is due soon.`,
          type: 'task_deadline',
          referenceId: projectId,
        });
        await this.db.from('project_tasks').update({ deadline_notified: true }).eq('id', task.id);
        notifiedCount++;
      }
    }

    return { notifiedCount };
  }
}

module.exports = { DepositService, HttpError };
