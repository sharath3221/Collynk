const express = require('express');
const { requireAuth } = require('../middleware/auth.middleware');
const { completeConversation, getProfile, getDailyChallenge } = require('../controllers/gamification.controller');

const router = express.Router();

// All gamification routes require Supabase JWT auth
router.use(requireAuth);

router.post('/complete-conversation', completeConversation);
router.get('/profile', getProfile);
router.get('/daily-challenge', getDailyChallenge);

module.exports = router;
