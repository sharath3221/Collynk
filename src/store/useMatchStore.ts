import { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { Match, MatchService } from '../services/match.service';

type MatchStatus = 'IDLE' | 'SEARCHING' | 'MATCHED';

interface MatchState {
  status: MatchStatus;
  matchId: string | null;
  partnerId: string | null;
  callType: 'audio' | 'video';
  error: string | null;
  channel: RealtimeChannel | null;
  gamificationResult: any | null;

  startSearch: (userId: string, callType?: 'audio' | 'video') => Promise<void>;
  cancelSearch: (userId: string) => Promise<void>;
  setGamificationResult: (result: any) => void;
  resetMatch: () => void;
}

export const useMatchStore = create<MatchState>((set, get) => ({
  status: 'IDLE',
  matchId: null,
  partnerId: null,
  callType: 'audio',
  error: null,
  channel: null,
  gamificationResult: null,

  startSearch: async (userId: string, callType: 'audio' | 'video' = 'audio') => {
    set({ status: 'SEARCHING', error: null, matchId: null, partnerId: null, callType });

    try {
      const matchId = await MatchService.findMatch(userId, callType);

      if (matchId) {
        // Matched immediately, fetch partner id
        const match = await MatchService.getMatch(matchId);
        const partnerId = match ? (match.user1_id === userId ? match.user2_id : match.user1_id) : null;
        set({ status: 'MATCHED', matchId, partnerId });
      } else {
        // Waiting in queue, subscribe to realtime updates
        const channel = MatchService.subscribeToMatches(userId, (match: Match) => {
          // Unsubscribe immediately once matched
          channel.unsubscribe();
          const partnerId = match.user1_id === userId ? match.user2_id : match.user1_id;
          set({ status: 'MATCHED', matchId: match.id, partnerId, channel: null });
        });

        set({ channel });
      }
    } catch (error) {
      set({ status: 'IDLE', error: (error as Error).message });
    }
  },

  cancelSearch: async (userId: string) => {
    const { channel } = get();
    if (channel) {
      channel.unsubscribe();
    }

    set({ status: 'IDLE', channel: null, matchId: null, partnerId: null, error: null });

    try {
      await MatchService.cancelSearch(userId);
    } catch (error) {
      console.error('Error canceling search:', error);
    }
  },

  setGamificationResult: (result: any) => set({ gamificationResult: result }),

  resetMatch: () => {
    const { channel } = get();
    if (channel) channel.unsubscribe();
    set({ status: 'IDLE', matchId: null, partnerId: null, channel: null, error: null, gamificationResult: null });
  }
}));
