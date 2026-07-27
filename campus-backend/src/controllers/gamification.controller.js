const GamificationService = require('../services/gamification.service');

const completeConversation = async (req, res) => {
  try {
    const userId = req.user.id;
    const { matchId } = req.body;
    const timezone = req.headers['x-user-timezone'] || 'UTC';
    
    if (!matchId) {
      return res.status(400).json({ error: 'matchId is required' });
    }

    const result = await GamificationService.completeConversation(userId, matchId, timezone);
    res.json(result);
  } catch (error) {
    console.error('completeConversation error:', error);
    if (error.message === 'Match not found' || error.message === 'Unauthorized for this match') {
      return res.status(403).json({ error: error.message });
    }
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const result = await GamificationService.getProfile(userId);
    res.json(result);
  } catch (error) {
    console.error('getProfile error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

const getDailyChallenge = async (req, res) => {
  try {
    const userId = req.user.id;
    const timezone = req.headers['x-user-timezone'] || 'UTC';
    const result = await GamificationService.getDailyChallenge(userId, timezone);
    res.json(result);
  } catch (error) {
    console.error('getDailyChallenge error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

const getSummary = async (req, res) => {
  try {
    const userId = req.user.id;
    const timezone = req.headers['x-user-timezone'] || 'UTC';
    
    // Fetch both simultaneously on the backend to avoid 2 HTTP roundtrips from the client
    const [profile, challengeData] = await Promise.all([
      GamificationService.getProfile(userId),
      GamificationService.getDailyChallenge(userId, timezone)
    ]);
    
    res.json({
      profile,
      challenge: challengeData.challenge
    });
  } catch (error) {
    console.error('getSummary error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};

module.exports = {
  completeConversation,
  getProfile,
  getDailyChallenge,
  getSummary
};
