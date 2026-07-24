import { supabase } from '../lib/supabase';
import { decode } from 'base64-arraybuffer';

export interface FeedPost {
  id: string;
  author_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  author: {
    name: string;
    department: string;
    year: number;
    college_name: string;
    avatar_url?: string | null;
  };
  likes_count: number;
  user_has_liked: boolean;
}

export class FeedService {
  /**
   * Upload an image to the 'posts' storage bucket using URI to prevent base64 timeouts
   */
  private static async uploadPostImage(imageUri: string, userId: string): Promise<string> {
    const fileName = `${userId}-${Date.now()}.jpg`;
    
    // Fetch the local file as an array buffer (much safer/faster than huge base64 strings in RN)
    const response = await fetch(imageUri);
    const arrayBuffer = await response.arrayBuffer();

    const { error } = await supabase.storage
      .from('posts')
      .upload(fileName, arrayBuffer, {
        contentType: 'image/jpeg',
        upsert: true
      });
      
    if (error) {
      console.error('Error uploading post image:', error);
      throw error;
    }
    
    const { data: publicUrlData } = supabase.storage
      .from('posts')
      .getPublicUrl(fileName);
      
    return publicUrlData.publicUrl;
  }

  /**
   * Create a new post in the feed
   */
  static async createPost(userId: string, content: string, imageUri: string | null): Promise<void> {
    let imageUrl = null;

    if (imageUri) {
      imageUrl = await this.uploadPostImage(imageUri, userId);
    }

    const { error } = await supabase
      .from('posts')
      .insert({
        author_id: userId,
        content,
        image_url: imageUrl
      });

    if (error) {
      console.error('Error creating post:', error);
      throw error;
    }
  }

  /**
   * Fetch all posts for the campus feed, including author details and like counts
   */
  static async getFeedPosts(currentUserId: string): Promise<FeedPost[]> {
    const { data, error } = await supabase
      .from('posts')
      .select(`
        id,
        author_id,
        content,
        image_url,
        created_at,
        author:profiles!author_id(name, department, year, college_name, avatar_url),
        likes:post_likes(count),
        user_like:post_likes!left(user_id)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching posts:', error);
      throw error;
    }

    // Map the Supabase response to our interface
    return (data || []).map((post: any) => ({
      id: post.id,
      author_id: post.author_id,
      content: post.content,
      image_url: post.image_url,
      created_at: post.created_at,
      author: Array.isArray(post.author) ? post.author[0] : post.author,
      likes_count: post.likes ? post.likes[0].count : 0,
      user_has_liked: post.user_like ? post.user_like.some((l: any) => l.user_id === currentUserId) : false,
    }));
  }

  /**
   * Like a post
   */
  static async likePost(postId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('post_likes')
      .insert({
        post_id: postId,
        user_id: userId
      });

    if (error) {
      console.error('Error liking post:', error);
      throw error;
    }
  }

  /**
   * Unlike a post
   */
  static async unlikePost(postId: string, userId: string): Promise<void> {
    const { error } = await supabase
      .from('post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error unliking post:', error);
      throw error;
    }
  }
}
