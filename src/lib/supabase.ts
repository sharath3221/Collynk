import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://jymoarirpptylvuwmtll.supabase.co';
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5bW9hcmlycHB0eWx2dXdtdGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ3MTU5MDMsImV4cCI6MjEwMDI5MTkwM30.0gD4fneN0IxC8Vrvvd4Y0Rb4iDyNSUnP8uVxa56CHlU';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
