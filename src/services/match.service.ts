import { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export interface Match {
  id: string;
  user1_id: string;
  user2_id: string;
  status: string;
  created_at: string;
}

export const MatchService = {
  async getMatch(matchId: string): Promise<Match | null> {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('id', matchId)
      .single();
    
    if (error) return null;
    return data as Match;
  },
  /**
   * Calls the secure PostgreSQL RPC to find a match atomically.
   * Returns a match ID if found immediately, or null if the user was placed in the waiting queue.
   */
  async findMatch(userId: string, callType: 'audio' | 'video'): Promise<string | null> {
    const { data, error } = await supabase.rpc('find_match', {
      p_user_id: userId,
      p_call_type: callType
    });

    if (error) {
      throw new Error(error.message);
    }

    return data as string | null;
  },

  /**
   * Removes the user from the match queue.
   */
  async cancelSearch(userId: string): Promise<void> {
    const { error } = await supabase
      .from('match_queue')
      .delete()
      .eq('user_id', userId);

    if (error) {
      throw new Error(error.message);
    }
  },

  /**
   * Subscribes to the 'matches' table to listen for when another user matches with this user.
   */
  subscribeToMatches(userId: string, onMatchFound: (match: Match) => void): RealtimeChannel {
    const channel = supabase
      .channel(`matches_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'matches',
          filter: `user1_id=eq.${userId}`, // Note: Supabase realtime filters only support one EQ. We need to listen to both.
        },
        (payload) => {
          onMatchFound(payload.new as Match);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'matches',
          filter: `user2_id=eq.${userId}`,
        },
        (payload) => {
          onMatchFound(payload.new as Match);
        }
      )
      .subscribe();

    return channel;
  }
};
