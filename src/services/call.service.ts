import { supabase } from '../lib/supabase';

export interface CallTokenResponse {
  token: string;
  wsUrl: string;
}

export const CallService = {
  /**
   * Fetches a LiveKit access token for the given match/room
   * securely via a Supabase Edge Function.
   */
  async fetchCallToken(matchId: string, userId: string): Promise<CallTokenResponse> {
    const { data, error } = await supabase.functions.invoke('get-livekit-token', {
      body: { 
        roomName: matchId, 
        participantName: userId 
      }
    });

    if (error) {
      throw new Error(`Failed to get call token: ${error.message}`);
    }

    if (!data.token || !data.wsUrl) {
      throw new Error('Invalid response from token service');
    }
    
    return {
      token: data.token,
      wsUrl: data.wsUrl,
    };
  },

  /**
   * Fetches a random conversation icebreaker to help students start talking.
   */
  async getRandomIcebreaker(): Promise<string> {
    const { data, error } = await supabase
      .from('conversation_prompts')
      .select('prompt_text')
      .limit(10);
      
    if (error || !data || data.length === 0) {
      return "What's the best thing that happened to you today?";
    }
    
    // Pick one randomly
    const random = data[Math.floor(Math.random() * data.length)];
    return random.prompt_text;
  }
};
