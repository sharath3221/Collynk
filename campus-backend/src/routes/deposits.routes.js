const express = require('express');
const Razorpay = require('razorpay');
const { requireAuth, requireAdmin, checkIsAdmin, supabaseAdmin } = require('../middleware/auth.middleware');
const { DepositService, HttpError } = require('../services/deposit.service');

const router = express.Router();

let razorpayInstance = null;
try {
  if (process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
    razorpayInstance = new Razorpay({
      key_id: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  } else {
    console.warn('[DEPOSITS] Razorpay keys not found in environment');
  }
} catch (error) {
  console.error('[DEPOSITS] Failed to initialize Razorpay SDK:', error);
}

const depositService = new DepositService({
  supabaseAdmin,
  razorpayInstance,
  keyId: process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID,
  keySecret: process.env.RAZORPAY_KEY_SECRET,
  webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET,
});

const handleRoute = (fn) => async (req, res) => {
  try {
    const result = await fn(req, res);
    if (!res.headersSent) {
      res.status(200).json(result);
    }
  } catch (err) {
    if (err instanceof HttpError) {
      return res.status(err.statusCode).json({ error: err.message, code: err.code });
    }
    console.error('[DEPOSITS_ROUTE_ERROR]', err);
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
};

// 1. Join Flow: Preview, Agreement Acceptance, Order Creation, Signature Verification & Failure Logging
router.get(
  '/projects/:projectId/join-preview',
  requireAuth,
  handleRoute((req) => depositService.getJoinPreview(req.params.projectId, req.user.id))
);

router.post(
  '/projects/:projectId/accept-agreement',
  requireAuth,
  handleRoute((req) => depositService.acceptAgreementAndJoin(req.params.projectId, req.user.id, req.body || {}))
);

router.post(
  '/projects/:projectId/create-order',
  requireAuth,
  handleRoute((req) => depositService.createDepositOrder(req.params.projectId, req.user.id, req.body || {}))
);

router.post(
  '/verify-payment',
  requireAuth,
  handleRoute((req) =>
    depositService.verifyDepositPayment({
      projectId: req.body?.projectId,
      userId: req.user.id,
      razorpay_order_id: req.body?.razorpay_order_id,
      razorpay_payment_id: req.body?.razorpay_payment_id,
      razorpay_signature: req.body?.razorpay_signature,
      roleId: req.body?.roleId || null,
    })
  )
);

router.post(
  '/record-failure',
  requireAuth,
  handleRoute((req) =>
    depositService.recordPaymentFailure({
      projectId: req.body?.projectId,
      userId: req.user.id,
      razorpay_order_id: req.body?.razorpay_order_id,
      reason: req.body?.reason,
    })
  )
);

// 2. Razorpay Webhook Endpoint (Verified via HMAC on req.rawBody)
router.post(
  '/webhook',
  handleRoute((req) =>
    depositService.handleRazorpayWebhook({
      rawBody: req.rawBody || JSON.stringify(req.body || {}),
      signature: req.headers['x-razorpay-signature'],
      eventIdHeader: req.headers['x-razorpay-event-id'],
      payload: req.body,
    })
  )
);

// 3. Dashboards (Student & Project Leader)
router.get(
  '/my-dashboard',
  requireAuth,
  handleRoute((req) => depositService.getStudentDashboard(req.user.id))
);

router.get(
  '/projects/:projectId/leader-dashboard',
  requireAuth,
  handleRoute((req) => depositService.getLeaderDashboard(req.params.projectId, req.user.id))
);

// 4. Completion Verification Workflow
router.post(
  '/projects/:projectId/completion/submit',
  requireAuth,
  handleRoute((req) => depositService.submitCompletion(req.params.projectId, req.user.id, req.body || {}))
);

router.post(
  '/projects/:projectId/completion/review',
  requireAuth,
  handleRoute((req) => depositService.reviewCompletion(req.params.projectId, req.user.id, req.body || {}))
);

// 5. Member Exit, Handover Review & Replacement Invitations
router.post(
  '/projects/:projectId/exit',
  requireAuth,
  handleRoute((req) => depositService.submitExitRequest(req.params.projectId, req.user.id, req.body || {}))
);

router.post(
  '/projects/:projectId/exit/:exitRequestId/review',
  requireAuth,
  handleRoute((req) =>
    depositService.reviewExitRequest(req.params.projectId, req.user.id, req.params.exitRequestId, req.body || {})
  )
);

router.post(
  '/projects/:projectId/invite-replacement',
  requireAuth,
  handleRoute((req) =>
    depositService.inviteReplacementMember(req.params.projectId, req.user.id, req.body || {})
  )
);

// 6. Cancel Project + Deadlines Check + Disputes Filing
router.post(
  '/projects/:projectId/cancel',
  requireAuth,
  handleRoute(async (req) => {
    const isAdmin = await checkIsAdmin(req.user);
    return depositService.cancelProjectAndRefund(req.params.projectId, req.user.id, {
      isAdmin,
      reason: req.body?.reason,
    });
  })
);

router.post(
  '/projects/:projectId/check-deadlines',
  requireAuth,
  handleRoute((req) => depositService.checkAndNotifyTaskDeadlines(req.params.projectId))
);

router.post(
  '/projects/:projectId/disputes',
  requireAuth,
  handleRoute((req) => depositService.createDispute(req.params.projectId, req.user.id, req.body || {}))
);

// 7. Admin Verification, Refund Retry/Sync & Dispute Resolution
router.get(
  '/admin/overview',
  requireAdmin,
  handleRoute(() => depositService.getAdminOverview())
);

router.get(
  '/admin/check',
  requireAuth,
  handleRoute(async (req) => ({ isAdmin: await checkIsAdmin(req.user) }))
);

router.post(
  '/projects/:projectId/admin/verify-completion',
  requireAdmin,
  handleRoute((req) =>
    depositService.adminVerifyCompletionAndRefund(req.params.projectId, req.user.id, req.body || {})
  )
);

router.post(
  '/admin/refunds/:refundId/retry',
  requireAdmin,
  handleRoute((req) => depositService.retryOrSyncRefund(req.params.refundId, req.user.id))
);

router.post(
  '/admin/disputes/:disputeId/resolve',
  requireAdmin,
  handleRoute((req) => depositService.resolveDispute(req.params.disputeId, req.user.id, req.body || {}))
);

module.exports = router;
