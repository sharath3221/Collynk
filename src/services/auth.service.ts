import { supabase } from '../lib/supabase';

export const AuthService = {
  /**
   * Sends an OTP to the given email address.
   */
  async signInWithPassword(email: string, password?: string) {
    // For testing without SMTP, we just log in directly using the password
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password: password || 'testpassword123', // fallback if empty
    });
    
    if (error) {
      throw new Error(error.message);
    }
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
