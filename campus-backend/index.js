require('dotenv').config();
const express = require('express');
const cors = require('cors');

// Catch any unhandled errors so we can see them in Railway logs
process.on('uncaughtException', (err) => {
  console.error('[CRASH] Uncaught Exception:', err);
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  console.error('[CRASH] Unhandled Rejection:', reason);
  process.exit(1);
});

const app = express();
const port = parseInt(process.env.PORT) || 3000;

console.log(`[STARTUP] PORT env var: ${process.env.PORT}`);
console.log(`[STARTUP] Using port: ${port}`);
console.log(`[STARTUP] LIVEKIT_API_KEY set: ${!!process.env.LIVEKIT_API_KEY}`);
console.log(`[STARTUP] LIVEKIT_API_SECRET set: ${!!process.env.LIVEKIT_API_SECRET}`);
console.log(`[STARTUP] LIVEKIT_URL set: ${!!process.env.LIVEKIT_URL}`);

app.use(cors());
app.use(
  express.json({
    verify: (req, _res, buf) => {
      // Preserve exact raw JSON body buffer for Razorpay webhook HMAC verification
      req.rawBody = buf;
    },
  })
);

const gamificationRoutes = require('./src/routes/gamification.routes');
app.use('/api/gamification', gamificationRoutes);

const paymentRoutes = require('./src/routes/payment.routes');
app.use('/api/payments', paymentRoutes);

const projectRoutes = require('./src/routes/projects.routes');
app.use('/api/projects', projectRoutes);

const continuityRoutes = require('./src/routes/continuity.routes');
app.use('/api/continuity', continuityRoutes);

const depositsRoutes = require('./src/routes/deposits.routes');
app.use('/api/deposits', depositsRoutes);

app.get('/', (req, res) => {
  res.status(200).json({ status: 'Campus Connect Backend is running!' });
});

app.post('/get-livekit-token', async (req, res) => {
  try {
    const { roomName, participantName } = req.body;

    if (!roomName || !participantName) {
      return res.status(400).json({ error: 'roomName and participantName are required' });
    }

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const wsUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !wsUrl) {
      return res.status(500).json({ error: 'LiveKit credentials are not configured on the server' });
    }

    const jwt = require('jsonwebtoken');

    const token = jwt.sign(
      {
        video: {
          roomJoin: true,
          room: roomName,
          canPublish: true,
          canSubscribe: true,
        },
      },
      apiSecret,
      {
        issuer: apiKey,
        subject: participantName,
        notBefore: 0, // Bypass time skew checks (handles OS clock set to future)
        expiresIn: '10y', // Set huge expiration to handle clock skew
      }
    );

    res.status(200).json({ 
      token: token, 
      wsUrl: wsUrl 
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// Health check endpoint for Render/Railway
app.get('/health', (req, res) => {
  res.status(200).send('OK');
});

app.listen(port, '0.0.0.0', () => {
  console.log(`LiveKit Backend Server listening at port ${port}`);
});
