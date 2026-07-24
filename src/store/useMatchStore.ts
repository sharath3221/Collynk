import { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { Match, MatchService } from '../services/match.service';

type MatchStatus = 'IDLE' | 'SEARCHING' | 'MATCHED';

interface MatchState {
  status: MatchStatus;
  matchId: string | null;
  callType: 'audio' | 'video';
  error: string | null;
  channel: RealtimeChannel | null;

  startSearch: (userId: string, callType?: 'audio' | 'video') => Promise<void>;
  cancelSearch: (userId: string) => Promise<void>;
  resetMatch: () => void;
}

export const useMatchStore = create<MatchState>((set, get) => ({
  status: 'IDLE',
  matchId: null,
  callType: 'audio',
  error: null,
  channel: null,

  startSearch: async (userId: string, callType: 'audio' | 'video' = 'audio') => {
    set({ status: 'SEARCHING', error: null, matchId: null, callType });

    try {
      const matchId = await MatchService.findMatch(userId, callType);

      if (matchId) {
        // Matched immediately
        set({ status: 'MATCHED', matchId });
      } else {
        // Waiting in queue, subscribe to realtime updates
        const channel = MatchService.subscribeToMatches(userId, (match: Match) => {
          // Unsubscribe immediately once matched
          channel.unsubscribe();
          set({ status: 'MATCHED', matchId: match.id, channel: null });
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

    set({ status: 'IDLE', channel: null, matchId: null, error: null });

    try {
      await MatchService.cancelSearch(userId);
    } catch (error) {
      console.error('Error canceling search:', error);
    }
  },

  resetMatch: () => {
    const { channel } = get();
    if (channel) channel.unsubscribe();
    set({ status: 'IDLE', matchId: null, channel: null, error: null });
  }
}));
