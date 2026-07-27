import { supabase } from '../lib/supabase';

export interface GamificationProfile {
  totalXp: number;
  currentStreak: number;
  longestStreak: number;
  conversationCount: number;
}

export interface GamificationResult {
  xpAwarded: number;
  totalXp: number;
  currentStreak: number;
  longestStreak: number;
  newBadges: any[];
  dailyChallengeCompleted: boolean;
  wasDuplicate: boolean;
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  challengeType: string;
  targetValue: number;
  progress: number;
  completed: boolean;
  xpReward: number;
  difficulty: string;
}

export const GamificationService = {
  async getAuthToken(): Promise<string | null> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  },

  getTimezoneHeader(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  },

  async getSummary(): Promise<{ profile: GamificationProfile | null, challenge: DailyChallenge | null }> {
    const token = await this.getAuthToken();
    if (!token) return { profile: null, challenge: null };

    const backendUrl = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'http://localhost:3000';
    
    try {
      const response = await fetch(`${backendUrl}/api/gamification/summary`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-user-timezone': this.getTimezoneHeader()
        }
      });
      
      if (!response.ok) return { profile: null, challenge: null };
      return await response.json();
    } catch (e) {
      console.error('GamificationService.getSummary error:', e);
      return { profile: null, challenge: null };
    }
  },

  async getDailyChallenge(): Promise<{ challenge: DailyChallenge | null }> {
    const token = await this.getAuthToken();
    if (!token) return { challenge: null };

    const backendUrl = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'http://localhost:3000';
    
    try {
      const response = await fetch(`${backendUrl}/api/gamification/daily-challenge`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-user-timezone': this.getTimezoneHeader()
        }
      });
      
      if (!response.ok) return { challenge: null };
      return await response.json();
    } catch (e) {
      console.error('GamificationService.getDailyChallenge error:', e);
      return { challenge: null };
    }
  },

  async completeConversation(matchId: string): Promise<{ conversationCompleted: boolean, gamification?: GamificationResult }> {
    const token = await this.getAuthToken();
    if (!token) throw new Error('Not authenticated');

    const backendUrl = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'http://localhost:3000';
    
    const response = await fetch(`${backendUrl}/api/gamification/complete-conversation`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
        'x-user-timezone': this.getTimezoneHeader()
      },
      body: JSON.stringify({ matchId })
    });

    if (!response.ok) {
      throw new Error(`Gamification API error: ${response.status}`);
    }

    return await response.json();
  }
};
