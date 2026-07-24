import { supabase, supabaseUrl, supabaseAnonKey } from '../lib/supabase';
import * as FileSystem from 'expo-file-system/legacy';

export interface Story {
  id: string;
  author_id: string;
  media_url: string;
  media_type: 'image' | 'video';
  created_at: string;
  expires_at: string;
}

export interface UserStoryGroup {
  user: {
    id: string;
    name: string;
    avatar_url?: string | null;
  };
  stories: Story[];
}

export class StoryService {
  /**
   * Upload media to the 'stories' storage bucket
   */
  private static async uploadStoryMedia(mediaUri: string, mediaType: 'image' | 'video', userId: string): Promise<string> {
    const extension = mediaType === 'image' ? 'jpg' : 'mp4';
    const contentType = mediaType === 'image' ? 'image/jpeg' : 'video/mp4';
    const fileName = `${userId}-${Date.now()}.${extension}`;
    const { data: { session } } = await supabase.auth.getSession();
    const token = session?.access_token || supabaseAnonKey;
    
    // Use FileSystem.uploadAsync for a native streaming upload that doesn't OOM or trip FormData errors
    const uploadUrl = `${supabaseUrl}/storage/v1/object/stories/${fileName}`;
    
    try {
      const response = await FileSystem.uploadAsync(uploadUrl, mediaUri, {
        httpMethod: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: supabaseAnonKey,
          'Content-Type': contentType,
          'cache-control': 'max-age=3600',
        },
      });

      if (response.status !== 200) {
        throw new Error(`Upload failed with status ${response.status}: ${response.body}`);
      }
    } catch (error) {
      console.error('Error uploading story media via FileSystem:', error);
      throw error;
    }
    
    const { data: publicUrlData } = supabase.storage
      .from('stories')
      .getPublicUrl(fileName);
      
    return publicUrlData.publicUrl;
  }

  /**
   * Create a new story
   */
  static async createStory(userId: string, mediaUri: string, mediaType: 'image' | 'video'): Promise<void> {
    const mediaUrl = await this.uploadStoryMedia(mediaUri, mediaType, userId);
    
    const { error } = await supabase
      .from('stories')
      .insert({
        author_id: userId,
        media_url: mediaUrl,
        media_type: mediaType
      });

    if (error) {
      console.error('Error creating story:', error);
      throw error;
    }
  }

  /**
   * Fetch all active stories and group them by user
   */
  static async getActiveStories(): Promise<UserStoryGroup[]> {
    const { data, error } = await supabase
      .from('stories')
      .select(`
        id,
        author_id,
        media_url,
        media_type,
        created_at,
        expires_at,
        author:profiles!author_id(id, name, avatar_url)
      `)
      .order('created_at', { ascending: true }); // oldest first so they play in chronological order

    if (error) {
      console.error('Error fetching stories:', error);
      throw error;
    }

    if (!data) return [];

    // Group stories by author
    const groupsMap = new Map<string, UserStoryGroup>();

    data.forEach((item: any) => {
      const authorId = item.author_id;
      if (!groupsMap.has(authorId)) {
        groupsMap.set(authorId, {
          user: {
            id: item.author.id,
            name: item.author.name,
            avatar_url: item.author.avatar_url
          },
          stories: []
        });
      }
      
      groupsMap.get(authorId)!.stories.push({
        id: item.id,
        author_id: item.author_id,
        media_url: item.media_url,
        media_type: item.media_type,
        created_at: item.created_at,
        expires_at: item.expires_at
      });
    });

    return Array.from(groupsMap.values());
  }
}
