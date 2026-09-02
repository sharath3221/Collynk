import { supabase } from '../lib/supabase';
import { Profile, ProfileFormData } from '../core/validation/profile';

export const ProfileService = {
  /**
   * Fetches the profile for the given user ID.
   */
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') {
        // No profile found
        return null;
      }
      throw new Error(error.message);
    }

    // Fallback to user metadata if DB usn column is not populated
    if (data && !data.usn) {
      try {
        const { data: userData } = await supabase.auth.getUser();
        if (userData?.user?.user_metadata?.usn) {
          data.usn = userData.user.user_metadata.usn;
        }
      } catch (_) {}
    }
    
    return data;
  },

  /**
   * Creates a new profile for the authenticated user.
   * Directly uses explicitly provided college_name and usn.
   */
  async createProfile(userId: string, email: string, profileData: ProfileFormData): Promise<Profile> {
    const payload: any = {
      id: userId,
      college_email: email,
      ...profileData,
    };

    let { data, error } = await supabase
      .from('profiles')
      .insert([payload])
      .select()
      .single();

    // Resilient fallback if usn column is not yet migrated in Supabase DB
    if (error && (error.code === 'PGRST204' || error.message.includes('usn') || (error as any).code === '42703')) {
      try {
        await supabase.auth.updateUser({ data: { usn: profileData.usn } });
      } catch (_) {}

      const { usn, ...safePayload } = payload;
      const retry = await supabase
        .from('profiles')
        .insert([safePayload])
        .select()
        .single();

      if (retry.error) {
        throw new Error(retry.error.message);
      }
      return { ...retry.data, usn: profileData.usn };
    }

    if (error) {
      throw new Error(error.message);
    }

    return data;
  },

  /**
   * Upload an avatar to the 'avatars' storage bucket using a local URI
   */
  async uploadAvatar(imageUri: string, userId: string): Promise<string> {
    const fileName = `${userId}-${Date.now()}.jpg`;
    
    const response = await fetch(imageUri);
    const arrayBuffer = await response.arrayBuffer();

    const { error } = await supabase.storage
      .from('avatars')
      .upload(fileName, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: true
      });
      
    if (error) {
      console.error('Error uploading avatar:', error);
      throw error;
    }
    
    const { data: publicUrlData } = supabase.storage
      .from('avatars')
      .getPublicUrl(fileName);
      
    await this.updateProfile(userId, { avatar_url: publicUrlData.publicUrl } as any);
      
    return publicUrlData.publicUrl;
  },

  /**
   * Updates an existing profile.
   */
  async updateProfile(userId: string, updates: Partial<ProfileFormData>): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  }
};
