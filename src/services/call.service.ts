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
    const candidateUrls = [
      process.env.EXPO_PUBLIC_LIVEKIT_BACKEND_URL,
      'https://campusconnect-production-059f.up.railway.app',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
    ].filter(Boolean) as string[];

    const uniqueUrls = Array.from(new Set(candidateUrls));
    let lastError: any = null;

    for (const backendUrl of uniqueUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);

        const response = await fetch(`${backendUrl}/get-livekit-token`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            roomName: matchId,
            participantName: userId,
          }),
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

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
      } catch (err) {
        lastError = err;
        // Try next candidate URL
      }
    }

    throw new Error(`Failed to get call token: ${lastError?.message || 'Connection failed'}`);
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
