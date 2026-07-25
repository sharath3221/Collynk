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
    const backendUrl = process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL || 'http://localhost:3000';
    
    try {
      const response = await fetch(`${backendUrl}/get-livekit-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          roomName: matchId,
          participantName: userId,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = await response.json();

      if (!data.token || !data.wsUrl) {
        throw new Error('Invalid response from token service');
      }
      
      return {
        token: data.token,
        wsUrl: data.wsUrl,
      };
    } catch (error) {
      throw new Error(`Failed to get call token: ${error.message}`);
    }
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
