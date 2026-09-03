const { supabaseAdmin } = require('../middleware/auth.middleware');

const XP_REWARDS = {
  CONVERSATION_COMPLETED: 10,
  SEVEN_DAY_STREAK: 50,
};

class GamificationService {
  
  /**
   * Helper: Get YYYY-MM-DD for a given timezone
   */
  getUserLocalTime(timezone = 'UTC') {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', { 
        timeZone: timezone, 
        year: 'numeric', 
        month: '2-digit', 
        day: '2-digit' 
      });
      return formatter.format(new Date());
    } catch (e) {
      // Fallback if timezone is invalid
      return new Date().toISOString().split('T')[0];
    }
  }

  /**
   * Helper: Get current day number for rotation
   */
  getDayNumber(localDateStr) {
    const epoch = new Date('2024-01-01T00:00:00Z');
    const current = new Date(localDateStr + 'T00:00:00Z');
    return Math.floor((current - epoch) / (1000 * 60 * 60 * 24));
  }

  /**
   * Ensure user has a gamification profile
   */
  async ensureProfile(userId) {
    const { data, error } = await supabaseAdmin
      .from('user_gamification')
      .select('*')
      .eq('user_id', userId)
      .single();
      
    if (error && error.code === 'PGRST116') {
      const { data: newProfile, error: insertError } = await supabaseAdmin
        .from('user_gamification')
        .insert({ user_id: userId, total_xp: 0, current_streak: 0, longest_streak: 0 })
        .select()
        .single();
      if (insertError) throw insertError;
      return newProfile;
    }
    if (error) throw error;
    return data;
  }

  /**
   * Idempotently award XP
   */
  async awardXP(userId, amount, actionType, referenceId, description) {
    try {
      const { data: transaction, error: insertError } = await supabaseAdmin
        .from('xp_transactions')
        .insert({
          user_id: userId,
          amount,
          action_type: actionType,
          reference_id: referenceId,
          description
        })
        .select()
        .single();
        
      if (insertError) {
        if (insertError.code === '23505') {
          return { success: false, reason: 'Duplicate' };
        }
        throw insertError;
      }

      const profile = await this.ensureProfile(userId);
      await supabaseAdmin
        .from('user_gamification')
        .update({ total_xp: profile.total_xp + amount })
        .eq('user_id', userId);

      return { success: true, transaction };
    } catch (error) {
      console.error('awardXP error:', error);
      throw error;
    }
  }

  /**
   * Update streak logic
   */
  async updateStreak(userId, localDateStr) {
    const profile = await this.ensureProfile(userId);
    const today = localDateStr;
    const lastActivity = profile.last_activity_date;
    
    let newStreak = profile.current_streak;
    let longestStreak = profile.longest_streak;
    let milestoneReached = false;

    if (!lastActivity) {
      newStreak = 1;
    } else if (lastActivity === today) {
      // Already active today, streak unchanged
    } else {
      const yesterdayDate = new Date(today + 'T00:00:00Z');
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterdayStr = yesterdayDate.toISOString().split('T')[0];
      
      if (lastActivity === yesterdayStr) {
        newStreak += 1;
        if (newStreak > 0 && newStreak % 7 === 0) milestoneReached = true;
      } else {
        newStreak = 1;
      }
    }

    if (newStreak > longestStreak) longestStreak = newStreak;

    await supabaseAdmin
      .from('user_gamification')
      .update({
        current_streak: newStreak,
        longest_streak: longestStreak,
        last_activity_date: today,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', userId);

    let streakXPAwarded = 0;
    if (milestoneReached) {
      const refId = `streak_7_${newStreak}_${today}`;
      const rewardResult = await this.awardXP(userId, XP_REWARDS.SEVEN_DAY_STREAK, 'seven_day_streak', refId, '7-Day Streak Achieved!');
      if (rewardResult.success) streakXPAwarded = XP_REWARDS.SEVEN_DAY_STREAK;
    }

    return { currentStreak: newStreak, longestStreak, streakXPAwarded };
  }

  /**
   * Determine today's challenge using rotation
   */
  async getActiveChallenge(localDateStr) {
    const { data: activeChallenges } = await supabaseAdmin
      .from('daily_challenges')
      .select('*')
      .eq('is_active', true)
      .order('rotation_order', { ascending: true });

    if (!activeChallenges || activeChallenges.length === 0) return null;

    const dayNumber = this.getDayNumber(localDateStr);
    const index = dayNumber % activeChallenges.length;
    return activeChallenges[index];
  }

  /**
   * Evaluate a challenge against reality
   */
  async verifyChallengeProgress(userId, challenge, localDateStr) {
    // 1. Get all matches for user that were completed today
    const { data: todayTransactions } = await supabaseAdmin
      .from('xp_transactions')
      .select('reference_id')
      .eq('user_id', userId)
      .eq('action_type', 'conversation_completed')
      .gte('created_at', localDateStr + 'T00:00:00Z')
      .lte('created_at', localDateStr + 'T23:59:59Z');

    if (!todayTransactions || todayTransactions.length === 0) return 0;

    const matchIds = todayTransactions.map(tx => tx.reference_id);
    
    // 2. Fetch matches to find the other users
    const { data: matches } = await supabaseAdmin
      .from('matches')
      .select('*')
      .in('id', matchIds);

    const safeMatches = matches || [];
    const otherUserIds = safeMatches.map(m => m.user1_id === userId ? m.user2_id : m.user1_id);

    // 3. Fetch profiles of other users and self
    const { data: myProfile } = await supabaseAdmin.from('profiles').select('*').eq('id', userId).single();
    
    let otherProfiles = [];
    if (otherUserIds.length > 0) {
      const { data } = await supabaseAdmin.from('profiles').select('*').in('id', otherUserIds);
      otherProfiles = data || [];
    }

    let validCount = 0;

    switch (challenge.challenge_type) {
      case 'conversations':
        return todayTransactions.length;

      case 'unique_connections':
        const uniqueIds = new Set(otherUserIds);
        return uniqueIds.size;

      case 'new_connection': {
        // Find if we had previous matches with these users before today
        for (const otherId of otherUserIds) {
          const { data: pastMatches } = await supabaseAdmin
            .from('matches')
            .select('id')
            .or(`and(user1_id.eq.${userId},user2_id.eq.${otherId}),and(user1_id.eq.${otherId},user2_id.eq.${userId})`)
            .lt('created_at', localDateStr + 'T00:00:00Z')
            .limit(1);
          
          if (!pastMatches || pastMatches.length === 0) {
            validCount++;
          }
        }
        return validCount;
      }

      case 'different_department':
        for (const other of otherProfiles) {
          if (myProfile.department && other.department && myProfile.department !== other.department) {
            validCount++;
          }
        }
        return validCount;

      case 'different_year':
        for (const other of otherProfiles) {
          if (myProfile.year && other.year && myProfile.year !== other.year) {
            validCount++;
          }
        }
        return validCount;

      case 'language_exchange':
        for (const other of otherProfiles) {
          if (myProfile.preferred_language && other.preferred_language && myProfile.preferred_language !== other.preferred_language) {
            validCount++;
          }
        }
        return validCount;

      case 'shared_interest':
        for (const other of otherProfiles) {
          if (myProfile.interests && other.interests) {
            const hasShared = myProfile.interests.some(i => other.interests.includes(i));
            if (hasShared) validCount++;
          }
        }
        return validCount;

      case 'different_interest':
        for (const other of otherProfiles) {
          if (myProfile.interests && other.interests) {
            const hasShared = myProfile.interests.some(i => other.interests.includes(i));
            if (!hasShared) validCount++;
          }
        }
        return validCount;

      case 'different_level':
        for (const other of otherProfiles) {
          if (myProfile.communication_level && other.communication_level && myProfile.communication_level !== other.communication_level) {
            validCount++;
          }
        }
        return validCount;

      case 'cross_match':
        for (const other of otherProfiles) {
          if (myProfile.department !== other.department && myProfile.year !== other.year) {
            validCount++;
          }
        }
        return validCount;

      case 'starter_used':
        // Hard to verify without a specific log table. We'll fallback to conversations count for MVP unless frontend logs it.
        return todayTransactions.length;

      default:
        return todayTransactions.length;
    }
  }

  /**
   * Evaluate and update daily challenge progress
   */
  async updateDailyChallenge(userId, localDateStr) {
    const challenge = await this.getActiveChallenge(localDateStr);
    if (!challenge) return { completed: false, xpAwarded: 0 };
    
    // Find or create user progress
    let { data: progress } = await supabaseAdmin
      .from('user_daily_challenges')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_id', challenge.id)
      .single();
      
    if (!progress) {
      const { data: newProgress } = await supabaseAdmin
        .from('user_daily_challenges')
        .insert({ user_id: userId, challenge_id: challenge.id, progress: 0, completed: false })
        .select()
        .single();
      progress = newProgress;
    }
    
    if (progress.completed) {
      return { completed: true, xpAwarded: 0 }; // already done
    }
    
    // Calculate progress using real verifications
    const verifiedProgress = await this.verifyChallengeProgress(userId, challenge, localDateStr);
    const isCompleted = verifiedProgress >= challenge.target_value;
    
    await supabaseAdmin
      .from('user_daily_challenges')
      .update({
        progress: verifiedProgress,
        completed: isCompleted,
        completed_at: isCompleted ? new Date().toISOString() : null
      })
      .eq('id', progress.id);
      
    let xpAwarded = 0;
    if (isCompleted) {
      const rewardResult = await this.awardXP(
        userId, 
        challenge.xp_reward, 
        'daily_challenge', 
        progress.id, 
        `Completed daily challenge: ${challenge.title}`
      );
      if (rewardResult.success) xpAwarded = challenge.xp_reward;
    }
    
    return { completed: isCompleted, xpAwarded, newProgress: verifiedProgress };
  }

  /**
   * Check and award badges
   */
  async checkBadges(userId, totalConversations, currentStreak) {
    const { data: allBadges } = await supabaseAdmin.from('badges').select('*');
    const { data: userBadges } = await supabaseAdmin.from('user_badges').select('badge_id').eq('user_id', userId);
    
    const earnedBadgeIds = new Set(userBadges.map(ub => ub.badge_id));
    const newBadges = [];
    
    for (const badge of allBadges) {
      if (earnedBadgeIds.has(badge.id)) continue;
      
      let qualifies = false;
      if (badge.requirement_type === 'conversation_count') {
        qualifies = totalConversations >= badge.requirement_value;
      } else if (badge.requirement_type === 'connector_milestone') {
        qualifies = totalConversations >= badge.requirement_value && currentStreak >= 7;
      }
      
      if (qualifies) {
        const { error } = await supabaseAdmin
          .from('user_badges')
          .insert({ user_id: userId, badge_id: badge.id });
          
        if (!error) newBadges.push(badge);
      }
    }
    
    return newBadges;
  }

  /**
   * Main flow: Complete a conversation
   */
  async completeConversation(userId, matchId, timezone = 'UTC') {
    const { data: match, error: matchError } = await supabaseAdmin
      .from('matches')
      .select('*')
      .eq('id', matchId)
      .single();
      
    if (matchError || !match) throw new Error('Match not found');
    if (match.user1_id !== userId && match.user2_id !== userId) throw new Error('Unauthorized for this match');

    const xpResult = await this.awardXP(
      userId, 
      XP_REWARDS.CONVERSATION_COMPLETED, 
      'conversation_completed', 
      matchId, 
      'Completed a conversation'
    );
    
    let totalXpAwarded = 0;
    let newBadges = [];
    let dailyChallengeCompleted = false;
    let streakData = null;
    const localDateStr = this.getUserLocalTime(timezone);

    if (xpResult.success) {
      totalXpAwarded += XP_REWARDS.CONVERSATION_COMPLETED;
      
      streakData = await this.updateStreak(userId, localDateStr);
      totalXpAwarded += streakData.streakXPAwarded;
      
      const challengeResult = await this.updateDailyChallenge(userId, localDateStr);
      dailyChallengeCompleted = challengeResult.completed && challengeResult.xpAwarded > 0;
      totalXpAwarded += challengeResult.xpAwarded;
      
      const { count } = await supabaseAdmin
        .from('xp_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', userId)
        .eq('action_type', 'conversation_completed');
        
      newBadges = await this.checkBadges(userId, count || 1, streakData.currentStreak);
    }
    
    const profile = await this.ensureProfile(userId);

    return {
      conversationCompleted: true,
      gamification: {
        xpAwarded: totalXpAwarded,
        totalXp: profile.total_xp,
        currentStreak: profile.current_streak,
        longestStreak: profile.longest_streak,
        newBadges,
        dailyChallengeCompleted,
        wasDuplicate: !xpResult.success
      }
    };
  }

  async getProfile(userId) {
    const profile = await this.ensureProfile(userId);
    const { count } = await supabaseAdmin
      .from('xp_transactions')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('action_type', 'conversation_completed');

    return {
      totalXp: profile.total_xp,
      currentStreak: profile.current_streak,
      longestStreak: profile.longest_streak,
      conversationCount: count || 0
    };
  }

  async getDailyChallenge(userId, timezone = 'UTC') {
    const localDateStr = this.getUserLocalTime(timezone);
    const challenge = await this.getActiveChallenge(localDateStr);
    if (!challenge) return { challenge: null };

    // Get user progress
    let { data: progress } = await supabaseAdmin
      .from('user_daily_challenges')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_id', challenge.id)
      .single();

    if (!progress) {
      // Return 0 progress if no record exists yet
      progress = { progress: 0, completed: false };
    }

    // Double check verification on fetch to ensure it's always up to date
    if (!progress.completed) {
       const verifiedProgress = await this.verifyChallengeProgress(userId, challenge, localDateStr);
       progress.progress = verifiedProgress;
    }

    return {
      challenge: {
        id: challenge.id,
        title: challenge.title,
        description: challenge.description,
        challengeType: challenge.challenge_type,
        targetValue: challenge.target_value,
        progress: progress.progress,
        completed: progress.completed,
        xpReward: challenge.xp_reward,
        difficulty: challenge.difficulty
      }
    };
  }
}

module.exports = new GamificationService();
