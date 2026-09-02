import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { supabase } from '../lib/supabase';

interface AuthState {
  session: Session | null;
  loading: boolean;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
  initializeAuthListener: () => (() => void);
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  loading: true,

  setSession: (session) => set({ session }),
  setLoading: (loading) => set({ loading }),

  initializeAuthListener: () => {
    // 1. Get initial session and verify user actually exists on Supabase server
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        try {
          const { data: userData, error: userError } = await supabase.auth.getUser();
          if (userError || !userData?.user) {
            // User was deleted on the server, clear local stale session!
            await supabase.auth.signOut();
            set({ session: null, loading: false });
            return;
          }
        } catch (_) {
          // If network error, continue with local session
        }
      }
      set({ session, loading: false });
    });

    // 2. Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      set({ session });
    });

    // 3. Listen for incoming deep links (e.g. Google OAuth redirect / Intent)
    const handleDeepLink = async (event: { url: string }) => {
      if (!event.url) return;
      try {
        const url = event.url;
        const parsedUrl = new URL(url);
        const code = parsedUrl.searchParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
          return;
        }

        const hash = url.split('#')[1];
        if (hash) {
          const params = new URLSearchParams(hash);
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          if (access_token && refresh_token) {
            await supabase.auth.setSession({ access_token, refresh_token });
          }
        }
      } catch (err) {
        console.error('Deep link auth error:', err);
      }
    };

    const linkingSub = Linking.addEventListener('url', handleDeepLink);

    return () => {
      subscription.unsubscribe();
      linkingSub.remove();
    };
  }
}));
