const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { DepositService } = require('../src/services/deposit.service');

/**
 * Stateful in-memory Supabase query builder emulator honoring table constraints
 * (`UNIQUE` checks for `project_refunds.deposit_id` and `payment_webhook_events.provider_event_id`).
 */
function createMockSupabase(initial = {}) {
  const store = {
    profiles: [],
    projects: [],
    project_roles: [],
    project_members: [],
    project_agreements: [],
    agreement_versions: [],
    agreement_acceptances: [],
    project_join_requests: [],
    project_invites: [],
    project_tasks: [],
    project_portfolio: [],
    project_deposits: [],
    project_refunds: [],
    project_completion_requests: [],
    project_completion_confirmations: [],
    project_exit_requests: [],
    project_disputes: [],
    payment_webhook_events: [],
    audit_logs: [],
    notifications: [],
    ...initial,
  };

  let idSeq = 1;
  const genId = (prefix = 'uuid') => `${prefix}-${idSeq++}`;

  class QueryBuilder {
    constructor(table) {
      this.table = table;
      this.filters = [];
      this.mode = 'select';
      this.payload = null;
      this.upsertOpts = null;
      this.countOnly = false;
      this.singleMode = null;
      this.orderBy = null;
      this.limitNum = null;
    }

    select(_cols = '*', opts = {}) {
      if (opts && opts.head) this.countOnly = true;
      return this;
    }

    insert(rows) {
      this.mode = 'insert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }

    upsert(rows, opts = {}) {
      this.mode = 'upsert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      this.upsertOpts = opts;
      return this;
    }

    update(patch) {
      this.mode = 'update';
      this.payload = patch;
      return this;
    }

    eq(col, val) {
      this.filters.push((r) => r[col] === val);
      return this;
    }

    neq(col, val) {
      this.filters.push((r) => r[col] !== val);
      return this;
    }

    in(col, vals) {
      this.filters.push((r) => vals.includes(r[col]));
      return this;
    }

    not(col, op, val) {
      if (op === 'is' && val === null) {
        this.filters.push((r) => r[col] !== null && r[col] !== undefined);
      }
      return this;
    }

    or(expr) {
      const clauses = expr.split(',').map((part) => {
        const [col, op, ...rest] = part.trim().split('.');
        const val = rest.join('.');
        return (r) => (op === 'eq' ? String(r[col]) === String(val) : true);
      });
      this.filters.push((r) => clauses.some((fn) => fn(r)));
      return this;
    }

    order(col, { ascending = true } = {}) {
      this.orderBy = { col, ascending };
      return this;
    }

    limit(n) {
      this.limitNum = n;
      return this;
    }

    single() {
      this.singleMode = 'single';
      return this.exec();
    }

    maybeSingle() {
      this.singleMode = 'maybeSingle';
      return this.exec();
    }

    then(resolve, reject) {
      return this.exec().then(resolve, reject);
    }

    async exec() {
      const rows = store[this.table];
      const matches = (r) => this.filters.every((fn) => fn(r));

      if (this.mode === 'insert') {
        const inserted = [];
        for (const item of this.payload) {
          if (this.table === 'project_refunds' && rows.some((r) => r.deposit_id === item.deposit_id)) {
            return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint deposit_id' } };
          }
          if (this.table === 'payment_webhook_events' && rows.some((r) => r.provider_event_id === item.provider_event_id)) {
            return { data: null, error: { code: '23505', message: 'duplicate provider_event_id' } };
          }
          const rec = { id: item.id || genId(this.table.slice(0, 4)), created_at: new Date().toISOString(), ...item };
          rows.push(rec);
          inserted.push(rec);
        }
        if (this.singleMode) return { data: inserted[0] || null, error: null };
        return { data: inserted, error: null };
      }

      if (this.mode === 'upsert') {
        const conflictCols = (this.upsertOpts?.onConflict || '').split(',').map((c) => c.trim()).filter(Boolean);
        const affected = [];
        for (const item of this.payload) {
          const existing = conflictCols.length
            ? rows.find((r) => conflictCols.every((c) => r[c] === item[c]))
            : null;
          if (existing) {
            Object.assign(existing, item);
            affected.push(existing);
          } else {
            const rec = { id: item.id || genId(this.table.slice(0, 4)), created_at: new Date().toISOString(), ...item };
            rows.push(rec);
            affected.push(rec);
          }
        }
        if (this.singleMode) return { data: affected[0] || null, error: null };
        return { data: affected, error: null };
      }

      if (this.mode === 'update') {
        const updated = [];
        for (const r of rows) {
          if (matches(r)) {
            Object.assign(r, this.payload);
            updated.push(r);
          }
        }
        if (this.singleMode) return { data: updated[0] || null, error: null };
        return { data: updated, error: null };
      }

      let resRows = rows.filter(matches);
      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        resRows = [...resRows].sort((a, b) => {
          const av = a[col] || '';
          const bv = b[col] || '';
          return ascending ? (av > bv ? 1 : -1) : av < bv ? 1 : -1;
        });
      }
      if (this.limitNum !== null) resRows = resRows.slice(0, this.limitNum);

      // Attach basic project join if queried
      if (this.table === 'project_members') {
        resRows = resRows.map((m) => ({
          ...m,
          project: store.projects.find((p) => p.id === m.project_id) || null,
          profiles: store.profiles.find((p) => p.id === m.user_id) || null,
        }));
      }

      if (this.countOnly) return { count: resRows.length, error: null };
      if (this.singleMode === 'single') {
        if (!resRows[0]) return { data: null, error: { code: 'PGRST116', message: 'Not found' } };
        return { data: resRows[0], error: null };
      }
      if (this.singleMode === 'maybeSingle') {
        return { data: resRows[0] || null, error: null };
      }
      return { data: resRows, error: null };
    }
  }

  return {
    store,
    from: (table) => new QueryBuilder(table),
  };
}

function createMockRazorpay({ refundBehavior = 'pending', paymentStatus = 'captured', amountPaise = 50000 } = {}) {
  let orderCounter = 1;
  let refundCounter = 1;
  const calls = { orders: [], refunds: [], fetches: [] };

  return {
    calls,
    orders: {
      create: async (opts) => {
        calls.orders.push(opts);
        return { id: `order_mock_${orderCounter++}`, amount: opts.amount, currency: opts.currency || 'INR' };
      },
    },
    payments: {
      fetch: async (paymentId) => {
        calls.fetches.push(paymentId);
        return {
          id: paymentId,
          order_id: calls.orders[calls.orders.length - 1]?.receipt ? undefined : 'order_mock_1',
          amount: amountPaise,
          currency: 'INR',
          status: paymentStatus,
          method: 'upi',
          created_at: Math.floor(Date.now() / 1000),
          // Allow override dynamically in test
          ...(createMockRazorpay._paymentOverrides?.[paymentId] || {}),
        };
      },
      refund: async (paymentId, opts) => {
        calls.refunds.push({ paymentId, opts });
        if (refundBehavior === 'fail') {
          const err = new Error('INSUFFICIENT_BALANCE');
          err.error = { description: 'Insufficient merchant balance for refund' };
          throw err;
        }
        return {
          id: `rfnd_mock_${refundCounter++}`,
          payment_id: paymentId,
          amount: opts.amount,
          status: refundBehavior === 'processed' ? 'processed' : 'pending',
        };
      },
      fetchRefund: async (_paymentId, refundId) => {
        return { id: refundId, status: 'processed' };
      },
    },
  };
}

const KEY_SECRET = 'test_rzp_secret_12345';
const WEBHOOK_SECRET = 'test_webhook_secret_67890';

function signCheckout(orderId, paymentId, secret = KEY_SECRET) {
  return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
}

function signWebhook(rawBody, secret = WEBHOOK_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

test('1. Free project (₹0) joins immediately on agreement acceptance & blocks deposit orders', async () => {
  const db = createMockSupabase({
    profiles: [
      { id: 'leader-1', name: 'Aarav', role: 'standard' },
      { id: 'student-1', name: 'Diya', role: 'standard' },
    ],
    projects: [
      {
        id: 'proj-free',
        title: 'Open Source Campus Wiki',
        creator_id: 'leader-1',
        status: 'Recruiting',
        deposit_required: false,
        commitment_deposit_amount: 0,
        completion_status: 'Not Started',
      },
    ],
  });
  const service = new DepositService({
    supabaseAdmin: db,
    razorpayInstance: createMockRazorpay(),
    keyId: 'rzp_test_1',
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
  });

  const res = await service.acceptAgreementAndJoin('proj-free', 'student-1', { roleTitle: 'Docs Lead' });
  assert.equal(res.requiresDeposit, false);
  assert.equal(res.activated, true);
  assert.equal(res.member.membership_status, 'Active');

  await assert.rejects(() => service.createDepositOrder('proj-free', 'student-1'), { code: 'FREE_PROJECT' });
});

test('2. Deposit project: requires agreement first, verifies signature & activates; blocks duplicates & invalid signatures', async () => {
  const db = createMockSupabase({
    profiles: [
      { id: 'leader-1', name: 'Aarav', role: 'standard' },
      { id: 'student-1', name: 'Diya', role: 'standard' },
    ],
    projects: [
      {
        id: 'proj-paid',
        title: 'AI Study Buddy',
        creator_id: 'leader-1',
        status: 'Recruiting',
        deposit_required: true,
        commitment_deposit_amount: 500,
        completion_status: 'In Progress',
      },
    ],
  });

  const mockRzp = createMockRazorpay({ amountPaise: 50000 });
  const service = new DepositService({
    supabaseAdmin: db,
    razorpayInstance: mockRzp,
    keyId: 'rzp_test_1',
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
  });

  // Cannot create payment order without accepting agreement
  await assert.rejects(() => service.createDepositOrder('proj-paid', 'student-1'), { code: 'AGREEMENT_REQUIRED' });

  // Step 2: Accept agreement -> Payment Pending (NOT Active!)
  const joinRes = await service.acceptAgreementAndJoin('proj-paid', 'student-1', { roleTitle: 'Frontend Dev' });
  assert.equal(joinRes.requiresDeposit, true);
  assert.equal(joinRes.activated, false);
  assert.equal(joinRes.member.membership_status, 'Payment Pending');

  // Step 3A: Create Order -> strictly uses DB amount (50000 paise)
  const order = await service.createDepositOrder('proj-paid', 'student-1');
  assert.equal(order.amount, 500);
  assert.equal(order.amount_paise, 50000);

  // Override mock fetch order_id to match generated order
  mockRzp.payments.fetch = async (paymentId) => ({
    id: paymentId,
    order_id: order.order_id,
    amount: 50000,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
    created_at: Math.floor(Date.now() / 1000),
  });

  // Invalid signature check
  await assert.rejects(
    () =>
      service.verifyDepositPayment({
        projectId: 'proj-paid',
        userId: 'student-1',
        razorpay_order_id: order.order_id,
        razorpay_payment_id: 'pay_bad_sig',
        razorpay_signature: 'invalid_hex_signature',
      }),
    { code: 'INVALID_SIGNATURE' }
  );
  // Membership must still remain Payment Pending after failed signature!
  assert.equal(db.store.project_members[0].membership_status, 'Payment Pending');

  // New order & valid signature check
  const order2 = await service.createDepositOrder('proj-paid', 'student-1');
  mockRzp.payments.fetch = async (paymentId) => ({
    id: paymentId,
    order_id: order2.order_id,
    amount: 50000,
    currency: 'INR',
    status: 'captured',
    method: 'upi',
    created_at: Math.floor(Date.now() / 1000),
  });

  const validSig = signCheckout(order2.order_id, 'pay_good_1');
  const verified = await service.verifyDepositPayment({
    projectId: 'proj-paid',
    userId: 'student-1',
    razorpay_order_id: order2.order_id,
    razorpay_payment_id: 'pay_good_1',
    razorpay_signature: validSig,
  });

  assert.equal(verified.success, true);
  assert.equal(verified.deposit.payment_status, 'Captured');
  assert.equal(db.store.project_members[0].membership_status, 'Active');

  // Prevent duplicate deposit payment for same user & project
  await assert.rejects(() => service.createDepositOrder('proj-paid', 'student-1'), { code: 'DUPLICATE_DEPOSIT' });
});

test('3. Completion workflow, dispute blocking, 100% refund pending -> webhook processed reconciliation & no double refund', async () => {
  const db = createMockSupabase({
    profiles: [
      { id: 'leader-1', name: 'Aarav', role: 'standard' },
      { id: 'student-1', name: 'Diya', role: 'standard' },
      { id: 'admin-1', name: 'Collynk Admin', role: 'system_admin' },
    ],
    projects: [
      {
        id: 'proj-1',
        title: 'Capstone AI App',
        creator_id: 'leader-1',
        status: 'In Progress',
        deposit_required: true,
        commitment_deposit_amount: 500,
        completion_status: 'In Progress',
      },
    ],
    project_members: [
      { id: 'm1', project_id: 'proj-1', user_id: 'leader-1', role: 'Admin', membership_status: 'Active', deposit_status: 'Not Required' },
      { id: 'm2', project_id: 'proj-1', user_id: 'student-1', role: 'Dev', membership_status: 'Active', deposit_status: 'Deposit Paid' },
    ],
    project_deposits: [
      {
        id: 'dep-1',
        project_id: 'proj-1',
        user_id: 'student-1',
        amount: 500,
        amount_paise: 50000,
        currency: 'INR',
        payment_status: 'Captured',
        razorpay_order_id: 'order_1',
        razorpay_payment_id: 'pay_1',
        is_refunded: false,
      },
    ],
  });

  const mockRzp = createMockRazorpay({ refundBehavior: 'pending' });
  const service = new DepositService({
    supabaseAdmin: db,
    razorpayInstance: mockRzp,
    keyId: 'rzp_test_1',
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
  });

  // Unauthorized non-leader cannot submit completion
  await assert.rejects(
    () =>
      service.submitCompletion('proj-1', 'student-1', {
        final_description: 'Done',
        deliverables: 'APK',
        completion_summary: 'Shipped',
      }),
    { code: 'FORBIDDEN' }
  );

  // Leader submits completion
  const compReq = await service.submitCompletion('proj-1', 'leader-1', {
    final_description: 'Shipped v1',
    deliverables: 'Android APK & API',
    completion_summary: 'All milestones finished',
  });
  assert.equal(compReq.verification_status, 'Pending Member Review');

  // Student raises completion dispute -> blocks admin verification
  const disputeRes = await service.reviewCompletion('proj-1', 'student-1', {
    completionRequestId: compReq.id,
    decision: 'Disputed',
    comments: 'Final README missing setup steps',
  });
  assert.equal(disputeRes.completionStatus, 'Disputed');

  await assert.rejects(
    () => service.adminVerifyCompletionAndRefund('proj-1', 'admin-1', { completionRequestId: compReq.id }),
    { code: 'OPEN_DISPUTES' }
  );

  // Admin resolves dispute cleanly, then student confirms
  await service.resolveDispute(disputeRes.dispute.id, 'admin-1', {
    resolution: 'Leader updated README setup docs; verified acceptable',
    disputeStatus: 'Resolved',
    refundAction: 'None',
  });

  const confirmRes = await service.reviewCompletion('proj-1', 'student-1', {
    completionRequestId: compReq.id,
    decision: 'Confirmed',
  });
  assert.equal(confirmRes.completionStatus, 'Ready For Admin Verification');

  // Admin verifies & initiates 100% refund -> status starts 'Processing' because Razorpay returned 'pending'
  const verifyResult = await service.adminVerifyCompletionAndRefund('proj-1', 'admin-1', {
    completionRequestId: compReq.id,
  });
  assert.equal(verifyResult.completion_status, 'Verified Completed');
  assert.equal(verifyResult.refundsProcessed.length, 1);
  assert.equal(verifyResult.refundsProcessed[0].refund_amount, 500);
  assert.equal(verifyResult.refundsProcessed[0].deduction_amount, 0);
  assert.equal(verifyResult.refundsProcessed[0].refund_status, 'Processing');

  // Duplicate refund attempt MUST fail & never invoke Razorpay refund twice
  await assert.rejects(() => service.processDepositRefund({ deposit: db.store.project_deposits[0] }), {
    code: 'DUPLICATE_REFUND',
  });
  assert.equal(mockRzp.calls.refunds.length, 1);

  // Razorpay Webhook confirms refund.processed -> marks Refund Completed!
  const webhookPayload = {
    event: 'refund.processed',
    payload: {
      refund: {
        entity: {
          id: verifyResult.refundsProcessed[0].razorpay_refund_id,
          payment_id: 'pay_1',
          status: 'processed',
        },
      },
    },
  };
  const rawBody = JSON.stringify(webhookPayload);

  // Bad webhook signature rejected
  await assert.rejects(
    () => service.handleRazorpayWebhook({ rawBody, signature: 'bad', eventIdHeader: 'evt_1', payload: webhookPayload }),
    { code: 'INVALID_WEBHOOK_SIGNATURE' }
  );

  // Valid webhook processed
  const wh1 = await service.handleRazorpayWebhook({
    rawBody,
    signature: signWebhook(rawBody),
    eventIdHeader: 'evt_refund_processed_1',
    payload: webhookPayload,
  });
  assert.equal(wh1.duplicate, false);
  assert.equal(wh1.processing_status, 'Processed');
  assert.equal(db.store.project_refunds[0].refund_status, 'Completed');
  assert.equal(db.store.project_deposits[0].is_refunded, true);

  // Duplicate webhook delivery ignored idempotently
  const wh2 = await service.handleRazorpayWebhook({
    rawBody,
    signature: signWebhook(rawBody),
    eventIdHeader: 'evt_refund_processed_1',
    payload: webhookPayload,
  });
  assert.equal(wh2.duplicate, true);
});

test('4. Failed refund -> retry recovery, Emergency exit, Anti-confiscation safeguard & Replacement independence', async () => {
  const db = createMockSupabase({
    profiles: [
      { id: 'leader-1', name: 'Aarav', role: 'standard' },
      { id: 'student-exit', name: 'Kabir', role: 'standard' },
      { id: 'student-rep', name: 'Meera', role: 'standard' },
      { id: 'admin-1', name: 'Admin', role: 'system_admin' },
    ],
    projects: [
      {
        id: 'proj-exit',
        title: 'IoT Grid Monitor',
        creator_id: 'leader-1',
        status: 'In Progress',
        deposit_required: true,
        commitment_deposit_amount: 1000,
      },
    ],
    project_roles: [
      { id: 'role-iot', project_id: 'proj-exit', title: 'Hardware Engineer', is_filled: true },
    ],
    project_members: [
      { id: 'm1', project_id: 'proj-exit', user_id: 'leader-1', role: 'Admin', membership_status: 'Active' },
      { id: 'm2', project_id: 'proj-exit', user_id: 'student-exit', role: 'Hardware Engineer', role_id: 'role-iot', membership_status: 'Active', deposit_status: 'Deposit Paid' },
    ],
    project_deposits: [
      {
        id: 'dep-exit',
        project_id: 'proj-exit',
        user_id: 'student-exit',
        amount: 1000,
        amount_paise: 100000,
        currency: 'INR',
        payment_status: 'Captured',
        razorpay_order_id: 'order_exit_1',
        razorpay_payment_id: 'pay_exit_1',
        is_refunded: false,
      },
    ],
  });

  // Start with failing Razorpay refund call
  const mockRzp = createMockRazorpay({ refundBehavior: 'fail', amountPaise: 100000 });
  const service = new DepositService({
    supabaseAdmin: db,
    razorpayInstance: mockRzp,
    keyId: 'rzp_test_1',
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
  });

  // Leader cannot confiscate during regular exit
  const regExit = await service.submitExitRequest('proj-exit', 'student-exit', {
    exit_reason: 'Academic',
    completed_work: 'Sensor schematics done',
    pending_work: 'Firmware calibration',
  });
  await assert.rejects(
    () =>
      service.reviewExitRequest('proj-exit', 'leader-1', regExit.exitRequest.id, {
        refundRecommendation: 'Withheld By Agreement', // forbidden unilateral withholding
      }),
    { code: 'CONFISCATION_FORBIDDEN' }
  );

  // Leader approves exit -> triggers full refund (fails on first attempt due to mock low balance)
  const exitReviewed = await service.reviewExitRequest('proj-exit', 'leader-1', regExit.exitRequest.id, {
    refundRecommendation: 'Full Refund Approved',
    leaderNotes: 'Handover documented cleanly',
  });
  assert.equal(exitReviewed.exitRequest.status, 'Exited');
  assert.equal(exitReviewed.refund.refund_status, 'Failed');
  // Vacated role is reopened cleanly for replacement
  assert.equal(db.store.project_roles[0].is_filled, false);

  // Admin retries refund after topping up Razorpay settlement float
  mockRzp.payments.refund = async (paymentId, opts) => ({
    id: 'rfnd_retry_ok',
    payment_id: paymentId,
    amount: opts.amount,
    status: 'processed',
  });
  const retryRes = await service.retryOrSyncRefund(db.store.project_refunds[0].id, 'admin-1');
  assert.equal(retryRes.refund.refund_status, 'Completed');
  assert.equal(retryRes.refund.retry_count, 1);

  // Replacement member joins the vacated role & pays independent deposit
  await service.inviteReplacementMember('proj-exit', 'leader-1', {
    roleId: 'role-iot',
    candidateUserId: 'student-rep',
    roleTitle: 'Hardware Engineer',
  });
  await service.acceptAgreementAndJoin('proj-exit', 'student-rep', { roleId: 'role-iot' });
  const repOrder = await service.createDepositOrder('proj-exit', 'student-rep', { roleId: 'role-iot' });
  mockRzp.payments.fetch = async (paymentId) => ({
    id: paymentId,
    order_id: repOrder.order_id,
    amount: 100000,
    currency: 'INR',
    status: 'captured',
    method: 'card',
    created_at: Math.floor(Date.now() / 1000),
  });
  const repVerified = await service.verifyDepositPayment({
    projectId: 'proj-exit',
    userId: 'student-rep',
    razorpay_order_id: repOrder.order_id,
    razorpay_payment_id: 'pay_rep_1',
    razorpay_signature: signCheckout(repOrder.order_id, 'pay_rep_1'),
    roleId: 'role-iot',
  });
  assert.equal(repVerified.success, true);
  assert.equal(db.store.project_roles[0].is_filled, true);
  // Exited member's refund & deposit stayed independent
  assert.equal(db.store.project_deposits.length, 2);
  assert.equal(db.store.project_deposits[0].is_refunded, true);
  assert.equal(db.store.project_deposits[1].is_refunded, false);
});

test('5. Emergency exit, project cancellation, failed checkout recording & webhook/sync reconciliation', async () => {
  const db = createMockSupabase({
    profiles: [
      { id: 'leader-1', name: 'Aarav', role: 'standard' },
      { id: 'student-emg', name: 'Neha', role: 'standard' },
      { id: 'student-cancel', name: 'Rohan', role: 'standard' },
      { id: 'admin-1', name: 'Admin', role: 'system_admin' },
    ],
    projects: [
      {
        id: 'proj-cancel',
        title: 'Campus Shuttle Tracker',
        creator_id: 'leader-1',
        status: 'In Progress',
        deposit_required: true,
        commitment_deposit_amount: 300,
      },
    ],
    project_roles: [
      { id: 'role-1', project_id: 'proj-cancel', title: 'Maps Dev', is_filled: true },
    ],
    project_members: [
      { id: 'm1', project_id: 'proj-cancel', user_id: 'leader-1', role: 'Admin', membership_status: 'Active' },
      { id: 'm2', project_id: 'proj-cancel', user_id: 'student-emg', role: 'Maps Dev', role_id: 'role-1', membership_status: 'Active', deposit_status: 'Deposit Paid' },
      { id: 'm3', project_id: 'proj-cancel', user_id: 'student-cancel', role: 'QA', membership_status: 'Active', deposit_status: 'Deposit Paid' },
    ],
    project_deposits: [
      {
        id: 'dep-emg',
        project_id: 'proj-cancel',
        user_id: 'student-emg',
        amount: 300,
        amount_paise: 30000,
        currency: 'INR',
        payment_status: 'Captured',
        razorpay_order_id: 'order_emg',
        razorpay_payment_id: 'pay_emg',
        is_refunded: false,
      },
      {
        id: 'dep-cancel',
        project_id: 'proj-cancel',
        user_id: 'student-cancel',
        amount: 300,
        amount_paise: 30000,
        currency: 'INR',
        payment_status: 'Captured',
        razorpay_order_id: 'order_cancel',
        razorpay_payment_id: 'pay_cancel',
        is_refunded: false,
      },
    ],
  });

  const mockRzp = createMockRazorpay({ refundBehavior: 'pending', amountPaise: 30000 });
  const service = new DepositService({
    supabaseAdmin: db,
    razorpayInstance: mockRzp,
    keyId: 'rzp_test_1',
    keySecret: KEY_SECRET,
    webhookSecret: WEBHOOK_SECRET,
  });

  // Emergency exit releases member immediately, reopens role, initiates 100% refund
  const emgRes = await service.submitExitRequest('proj-cancel', 'student-emg', {
    exit_reason: 'Personal',
    is_emergency: true,
    completed_work: 'Map markers prototype pushed',
  });
  assert.equal(emgRes.exitRequest.status, 'Exited');
  assert.equal(emgRes.emergencyRefund.refund_amount, 300);
  assert.equal(emgRes.emergencyRefund.refund_status, 'Processing');
  assert.equal(db.store.project_roles[0].is_filled, false);

  // Admin syncs Processing refund -> Razorpay fetchRefund returns processed
  const syncRes = await service.retryOrSyncRefund(emgRes.emergencyRefund.id, 'admin-1');
  assert.equal(syncRes.synced, true);
  assert.equal(syncRes.status, 'Completed');

  // Leader cancels project -> refunds remaining active member (student-cancel) 100%, skipping already-refunded student-emg
  const cancelRes = await service.cancelProjectAndRefund('proj-cancel', 'leader-1', {
    reason: 'Semester scope changed',
  });
  assert.equal(cancelRes.success, true);
  assert.equal(cancelRes.refunds.length, 1);
  assert.equal(cancelRes.refunds[0].user_id, 'student-cancel');
  assert.equal(cancelRes.refunds[0].refund_amount, 300);

  // Record payment failure keeps membership inactive
  await db.from('project_members').insert({
    id: 'm4',
    project_id: 'proj-fail-check',
    user_id: 'student-cancel',
    role: 'Tester',
    membership_status: 'Payment Pending',
  });
  await db.from('project_deposits').insert({
    id: 'dep-fail',
    project_id: 'proj-fail-check',
    user_id: 'student-cancel',
    amount: 200,
    amount_paise: 20000,
    currency: 'INR',
    payment_status: 'Payment Pending',
    razorpay_order_id: 'order_fail_1',
    is_refunded: false,
  });

  const failRec = await service.recordPaymentFailure({
    projectId: 'proj-fail-check',
    userId: 'student-cancel',
    razorpay_order_id: 'order_fail_1',
    reason: 'User dismissed Razorpay modal',
  });
  assert.equal(failRec.recorded, true);
  assert.equal(db.store.project_deposits.find((d) => d.id === 'dep-fail').payment_status, 'Failed');
  assert.equal(db.store.project_members.find((m) => m.id === 'm4').membership_status, 'Payment Pending');
});
