import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { supabase } from '../lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export const AuthService = {
  /**
   * Signs in with password (for development / credentials).
   */
  async signInWithPassword(email: string, password?: string) {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: password || 'testpassword123',
    });
    
    if (error) {
      throw new Error(error.message);
    }
  },

  /**
   * Signs in with Google / Gmail OAuth via Supabase and WebBrowser.
   */
  async signInWithGoogle() {
    const redirectUrl = 'collynk://';

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      throw new Error(error.message);
    }

    if (!data?.url) {
      throw new Error('No authentication URL returned from Supabase');
    }

    const res = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

    if (res.type === 'success' && res.url) {
      // 1. Check for PKCE authorization code in query parameters
      const parsedUrl = new URL(res.url);
      const code = parsedUrl.searchParams.get('code');
      if (code) {
        const { data: sessionData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
        return sessionData.session;
      }

      // 2. Check for hash parameters (implicit flow fallback)
      const hash = res.url.split('#')[1];
      if (hash) {
        const params = new URLSearchParams(hash);
        const access_token = params.get('access_token');
        const refresh_token = params.get('refresh_token');
        if (access_token && refresh_token) {
          const { data: sessionData, error: setSessionError } = await supabase.auth.setSession({
            access_token,
            refresh_token,
          });
          if (setSessionError) throw setSessionError;
          return sessionData.session;
        }
      }

      // 3. Check for error description in query or hash
      const errorDescription = parsedUrl.searchParams.get('error_description') || 
        (hash ? new URLSearchParams(hash).get('error_description') : null);
      if (errorDescription) {
        throw new Error(errorDescription);
      }
    }

    return null;
  },

  /**
   * Signs the user out.
   */
  async signOut() {
    const { error } = await supabase.auth.signOut();
    
    if (error) {
      throw new Error(error.message);
    }
  },

  /**
   * Gets the current session.
   */
  async getSession() {
    const { data } = await supabase.auth.getSession();
    return data.session;
  }
};
