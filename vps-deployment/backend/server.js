require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { AccessToken, RoomServiceClient, WebhookReceiver } = require('livekit-server-sdk');
const winston = require('winston');

// ─────────────────────────────────────────
// Logger
// ─────────────────────────────────────────
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/app.log' }),
  ],
});

// ─────────────────────────────────────────
// Firebase Admin (for FCM Push Notifications)
// ─────────────────────────────────────────
let firebaseAdmin = null;
try {
  const admin = require('firebase-admin');
  const serviceAccount = require('./firebase-service-account.json');
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  firebaseAdmin = admin;
  logger.info('[FCM] Firebase Admin initialized successfully');
} catch (e) {
  logger.warn('[FCM] firebase-service-account.json not found — push notifications disabled');
}

// ─────────────────────────────────────────
// Environment Validation
// ─────────────────────────────────────────
const REQUIRED_ENV = ['LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'LIVEKIT_URL', 'SUPABASE_JWT_SECRET'];
REQUIRED_ENV.forEach((key) => {
  if (!process.env[key]) {
    logger.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
});

const {
  LIVEKIT_API_KEY,
  LIVEKIT_API_SECRET,
  LIVEKIT_URL,
  LIVEKIT_FRONTEND_URL,
  SUPABASE_JWT_SECRET,
  PORT = 3000,
} = process.env;

// ─────────────────────────────────────────
// LiveKit Room Service
// ─────────────────────────────────────────
const roomService = new RoomServiceClient(LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET);
const webhookReceiver = new WebhookReceiver(LIVEKIT_API_KEY, LIVEKIT_API_SECRET);

// ─────────────────────────────────────────
// Express App
// ─────────────────────────────────────────
const app = express();

// ── Security Middleware ──
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
  methods: ['GET', 'POST', 'DELETE'],
}));
app.use(express.json({ limit: '1mb' }));

// Trust reverse proxy (Nginx)
app.set('trust proxy', 1);

// ── Global Rate Limiter ──
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 100,                   // 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please try again later.' },
});
app.use('/api/', globalLimiter);

// ── Strict Rate Limiter for token endpoint ──
const tokenLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minute
  max: 10,                   // 10 token requests per minute per IP
  message: { error: 'Too many token requests.' },
});

// ─────────────────────────────────────────
// Auth Middleware — Validates Supabase JWT
// ─────────────────────────────────────────
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, SUPABASE_JWT_SECRET, {
      algorithms: ['HS256'],
    });
    req.user = { id: decoded.sub, email: decoded.email, role: decoded.role };
    next();
  } catch (err) {
    logger.warn('JWT verification failed', { error: err.message });
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

// ─────────────────────────────────────────
// Helper: Generate LiveKit Access Token
// ─────────────────────────────────────────
async function generateToken(participantIdentity, roomName, { canPublish = true, canSubscribe = true, ttlSeconds = 3600 } = {}) {
  const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
    identity: participantIdentity,
    ttl: ttlSeconds,
    name: participantIdentity,
  });
  at.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish,
    canSubscribe,
    canPublishData: true,
  });
  return at.toJwt();
}

// ─────────────────────────────────────────
// Helper: Send FCM Push Notification
// ─────────────────────────────────────────
async function sendCallNotification({ fcmToken, callerId, callerName, roomName, callType = 'video' }) {
  if (!firebaseAdmin || !fcmToken) return;
  try {
    await firebaseAdmin.messaging().send({
      token: fcmToken,
      data: {
        type: 'incoming_call',
        roomName,
        callerId,
        callerName: callerName || 'Campus Connect User',
        callType,
      },
      notification: {
        title: `Incoming ${callType === 'video' ? 'Video' : 'Voice'} Call`,
        body: `${callerName || 'Someone'} is calling you on Campus Connect`,
      },
      android: { priority: 'high' },
      apns: {
        payload: { aps: { contentAvailable: true, sound: 'default' } },
        headers: { 'apns-priority': '10', 'apns-push-type': 'alert' },
      },
    });
    logger.info('FCM notification sent', { callerId, roomName });
  } catch (err) {
    logger.error('FCM notification failed', { error: err.message });
  }
}

// ═════════════════════════════════════════
// ROUTES
// ═════════════════════════════════════════

// ── GET /api/livekit/health ──
// Health check for load balancers and monitoring
app.get('/api/livekit/health', async (req, res) => {
  try {
    // Verify LiveKit server connectivity
    await roomService.listRooms();
    res.status(200).json({
      status: 'ok',
      service: 'campus-connect-livekit-backend',
      livekit: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      livekit: 'unreachable',
      error: err.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// ── POST /api/livekit/token ──
// Generate a LiveKit access token for a participant
// Requires: { roomName }
app.post('/api/livekit/token', tokenLimiter, authenticateJWT, async (req, res) => {
  try {
    const { roomName } = req.body;
    const participantIdentity = req.user.id;

    if (!roomName) {
      return res.status(400).json({ error: 'roomName is required' });
    }

    // Validate participant is part of this room in your database here
    // e.g., check Supabase that req.user.id is authorized for roomName

    const token = await generateToken(participantIdentity, roomName);
    const wsUrl = LIVEKIT_FRONTEND_URL || LIVEKIT_URL;

    logger.info('Token generated', { participantIdentity, roomName });

    res.status(200).json({ token, wsUrl });
  } catch (err) {
    logger.error('Token generation failed', { error: err.message });
    res.status(500).json({ error: 'Failed to generate token' });
  }
});

// ── POST /api/livekit/create-room ──
// Caller creates a room and sends push notification to callee
// Requires: { targetUserId, targetFcmToken?, callerName?, callType? }
app.post('/api/livekit/create-room', authenticateJWT, async (req, res) => {
  try {
    const callerId = req.user.id;
    const { targetUserId, targetFcmToken, callerName, callType = 'video' } = req.body;

    if (!targetUserId) {
      return res.status(400).json({ error: 'targetUserId is required' });
    }

    // Create a unique room name for this 1-to-1 call
    const roomName = `call_${callerId}_${targetUserId}_${uuidv4().slice(0, 8)}`;

    // 1. Create the room on LiveKit server
    const room = await roomService.createRoom({
      name: roomName,
      emptyTimeout: 60,        // Delete after 60s if no one joins
      maxParticipants: 2,      // Enforce 1-to-1 calls
      metadata: JSON.stringify({ callerId, targetUserId, callType, createdAt: Date.now() }),
    });

    // 2. Generate caller's token
    const callerToken = await generateToken(callerId, roomName);

    // 3. Send push notification to the callee
    await sendCallNotification({
      fcmToken: targetFcmToken,
      callerId,
      callerName,
      roomName,
      callType,
    });

    logger.info('Room created', { roomName, callerId, targetUserId });

    res.status(201).json({
      roomName,
      token: callerToken,
      wsUrl: LIVEKIT_FRONTEND_URL || LIVEKIT_URL,
    });
  } catch (err) {
    logger.error('Create room failed', { error: err.message });
    res.status(500).json({ error: 'Failed to create room' });
  }
});

// ── POST /api/livekit/join-room ──
// Callee joins a room after accepting an incoming call
// Requires: { roomName }
app.post('/api/livekit/join-room', authenticateJWT, async (req, res) => {
  try {
    const { roomName } = req.body;
    const participantIdentity = req.user.id;

    if (!roomName) {
      return res.status(400).json({ error: 'roomName is required' });
    }

    // Verify room exists
    const rooms = await roomService.listRooms([roomName]);
    if (!rooms || rooms.length === 0) {
      return res.status(404).json({ error: 'Room not found or call has expired' });
    }

    // Verify participant count (prevent 3rd person joining)
    if (rooms[0].numParticipants >= 2) {
      return res.status(403).json({ error: 'Room is already full' });
    }

    const token = await generateToken(participantIdentity, roomName);
    logger.info('Participant joined room', { participantIdentity, roomName });

    res.status(200).json({
      token,
      wsUrl: LIVEKIT_FRONTEND_URL || LIVEKIT_URL,
      roomName,
    });
  } catch (err) {
    logger.error('Join room failed', { error: err.message });
    res.status(500).json({ error: 'Failed to join room' });
  }
});

// ── POST /api/livekit/delete-room ──
// Delete a room (admin action)
// Requires: { roomName }
app.post('/api/livekit/delete-room', authenticateJWT, async (req, res) => {
  try {
    const { roomName } = req.body;
    if (!roomName) return res.status(400).json({ error: 'roomName is required' });

    await roomService.deleteRoom(roomName);
    logger.info('Room deleted', { roomName, requestedBy: req.user.id });

    res.status(200).json({ success: true, message: `Room ${roomName} deleted` });
  } catch (err) {
    logger.error('Delete room failed', { error: err.message });
    res.status(500).json({ error: 'Failed to delete room' });
  }
});

// ── POST /api/livekit/end-call ──
// End the call — kicks all participants and deletes the room
// Requires: { roomName }
app.post('/api/livekit/end-call', authenticateJWT, async (req, res) => {
  try {
    const { roomName } = req.body;
    if (!roomName) return res.status(400).json({ error: 'roomName is required' });

    // List and remove all participants
    const participants = await roomService.listParticipants(roomName);
    await Promise.all(
      participants.map((p) =>
        roomService.removeParticipant(roomName, p.identity).catch(() => {})
      )
    );

    // Delete the room
    await roomService.deleteRoom(roomName).catch(() => {});
    logger.info('Call ended', { roomName, endedBy: req.user.id });

    res.status(200).json({ success: true });
  } catch (err) {
    logger.error('End call failed', { error: err.message });
    res.status(500).json({ error: 'Failed to end call' });
  }
});

// ── POST /api/livekit/webhook ──
// LiveKit server events (room created, participant joined, etc.)
// Used for call duration tracking, missed call detection
app.post('/api/livekit/webhook', express.raw({ type: 'application/webhook+json' }), async (req, res) => {
  try {
    const event = await webhookReceiver.receive(req.body, req.headers['webhook-signature']);
    logger.info('LiveKit webhook event', { event: event.event, room: event.room?.name });

    switch (event.event) {
      case 'room_finished':
        // Room ended — log call duration, mark call complete in DB
        logger.info('Room finished', {
          room: event.room?.name,
          duration: event.room?.creationTime
            ? Math.round((Date.now() / 1000) - Number(event.room.creationTime))
            : null,
        });
        break;
      case 'participant_left':
        logger.info('Participant left', {
          participant: event.participant?.identity,
          room: event.room?.name,
        });
        break;
      case 'participant_joined':
        logger.info('Participant joined', {
          participant: event.participant?.identity,
          room: event.room?.name,
        });
        break;
    }

    res.status(200).json({ received: true });
  } catch (err) {
    logger.error('Webhook processing failed', { error: err.message });
    res.status(400).json({ error: 'Invalid webhook' });
  }
});

// ─────────────────────────────────────────
// Error Handler
// ─────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

// ─────────────────────────────────────────
// Graceful Shutdown
// ─────────────────────────────────────────
const server = app.listen(PORT, '0.0.0.0', () => {
  logger.info(`Campus Connect LiveKit Backend running on port ${PORT}`);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received — shutting down gracefully');
  server.close(() => process.exit(0));
});
process.on('SIGINT', () => {
  logger.info('SIGINT received — shutting down gracefully');
  server.close(() => process.exit(0));
});
process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason });
  process.exit(1);
});
