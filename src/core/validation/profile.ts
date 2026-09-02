import { z } from 'zod';

export const ProfileSchema = z.object({
  name: z.string().min(2, { message: 'Name must be at least 2 characters' }).max(50, { message: 'Name must be under 50 characters' }),
  college_name: z.string().min(2, { message: 'College name is required' }).max(100, { message: 'College name too long' }),
  usn: z.string().min(2, { message: 'USN / Student ID is required' }).max(30, { message: 'USN too long' }),
  department: z.string().min(2, { message: 'Department is required' }),
  year: z.number().int().min(1, { message: 'Year must be at least 1' }).max(10, { message: 'Year must be 10 or less' }),
  preferred_language: z.string().min(2, { message: 'Language is required' }),
  communication_level: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  interests: z.array(z.string()).min(1, { message: 'Please add at least one interest' }).max(5, { message: 'Maximum 5 interests allowed' }),
  skills: z.array(z.string()).optional(),
});

export type ProfileFormData = z.infer<typeof ProfileSchema>;

// Shared interface matching DB schema
export interface Profile extends ProfileFormData {
  id: string;
  college_email: string;
  college_name: string;
  usn: string;
  avatar_url?: string;
  is_online: boolean;
  total_likes?: number;
  total_dislikes?: number;
  skills?: string[];
  created_at: string;
  updated_at: string;
}
