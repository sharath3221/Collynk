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
    
    return data;
  },

  /**
   * Creates a new profile for the authenticated user.
   */
  async createProfile(userId: string, email: string, collegeName: string, profileData: ProfileFormData): Promise<Profile> {
    const { data, error } = await supabase
      .from('profiles')
      .insert([
        {
          id: userId,
          college_email: email,
          college_name: collegeName,
          ...profileData,
        }
      ])
      .select()
      .single();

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
    
    // Fetch the local file as an array buffer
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
      
    // Update the profile with the new avatar URL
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
