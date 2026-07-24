import { create } from 'zustand';
import { Profile } from '../core/validation/profile';
import { ProfileService } from '../services/profile.service';

interface ProfileState {
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  fetchProfile: (userId: string) => Promise<void>;
  setProfile: (profile: Profile) => void;
  clearProfile: () => void;
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: null,
  loading: false,
  error: null,

  fetchProfile: async (userId: string) => {
    set({ loading: true, error: null });
    try {
      const profile = await ProfileService.getProfile(userId);
      set({ profile, loading: false });
    } catch (error) {
      set({ error: (error as Error).message, loading: false });
    }
  },

  setProfile: (profile) => set({ profile }),
  
  clearProfile: () => set({ profile: null, error: null })
}));
