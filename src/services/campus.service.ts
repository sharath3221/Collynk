import { supabase } from '../lib/supabase';
import { decode } from 'base64-arraybuffer';

export interface Club {
  id: string;
  name: string;
  description: string;
  college_name: string;
  owner_id: string;
  status: string;
  logo_url: string | null;
}

export interface CampusEvent {
  id: string;
  club_id: string;
  title: string;
  description: string;
  event_date: string;
  location: string;
  image_url: string | null;
  price?: number;
  clubs?: {
    name: string;
  };
  event_rsvps?: { count: number }[];
}

export class CampusService {
  /**
   * Fetch approved clubs for a given college
   */
  static async getApprovedClubs(collegeName: string): Promise<Club[]> {
    const { data, error } = await supabase
      .from('clubs')
      .select('*')
      .eq('status', 'approved')
      .eq('college_name', collegeName);

    if (error) {
      console.error('Error fetching clubs:', error);
      throw error;
    }

    return data || [];
  }

  /**
   * Fetch upcoming events for a given college
   */
  static async getUpcomingEvents(): Promise<CampusEvent[]> {
    const { data, error } = await supabase
      .from('events')
      .select(`
        *,
        clubs ( name ),
        event_rsvps ( count )
      `)
      .gte('event_date', new Date().toISOString())
      .order('event_date', { ascending: true });

    if (error) {
      console.error('Error fetching events:', error);
      throw error;
    }

    return data || [];
  }

  /**
   * Check if a user has RSVP'd to a specific event
   */
  static async checkRSVP(eventId: string, userId: string): Promise<boolean> {
    const { data, error } = await supabase
      .from('event_rsvps')
      .select('id')
      .eq('event_id', eventId)
      .eq('user_id', userId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 is "No rows found"
      console.error('Error checking RSVP:', error);
    }

    return !!data;
  }

  /**
   * Toggle RSVP status
   */
  static async toggleRSVP(eventId: string, userId: string, currentlyRsvpd: boolean, paymentStatus: string = 'completed', razorpayPaymentId?: string, razorpayOrderId?: string) {
    if (currentlyRsvpd) {
      // Remove RSVP
      const { error } = await supabase
        .from('event_rsvps')
        .delete()
        .match({ event_id: eventId, user_id: userId });
      
      if (error) throw error;
    } else {
      // Add RSVP
      const { error } = await supabase
        .from('event_rsvps')
        .insert({ 
          event_id: eventId, 
          user_id: userId,
          payment_status: paymentStatus,
          razorpay_payment_id: razorpayPaymentId,
          razorpay_order_id: razorpayOrderId
        });
        
      if (error) throw error;
    }
  }

  /**
   * Submit a new club for approval
   */
  static async createClub(name: string, description: string, collegeName: string, ownerId: string): Promise<void> {
    const { error } = await supabase
      .from('clubs')
      .insert({
        name,
        description,
        college_name: collegeName,
        owner_id: ownerId,
        status: 'pending' // Default via DB, but good to be explicit
      });

    if (error) {
      console.error('Error creating club:', error);
      throw error;
    }
  }

  /**
   * Check if user owns any approved clubs
   */
  static async getUserApprovedClubs(userId: string): Promise<Club[]> {
    const { data, error } = await supabase
      .from('clubs')
      .select('*')
      .eq('owner_id', userId)
      .eq('status', 'approved');

    if (error) throw error;
    return data || [];
  }

  /**
   * Upload an event cover image to Supabase Storage
   * Returns the public URL of the uploaded image
   */
  static async uploadEventImage(base64Image: string, eventId: string): Promise<string> {
    const fileName = `${eventId}-${Date.now()}.jpg`;
    
    const { data, error } = await supabase.storage
      .from('events')
      .upload(fileName, decode(base64Image), {
        contentType: 'image/jpeg',
        upsert: true
      });
      
    if (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
    
    const { data: publicUrlData } = supabase.storage
      .from('events')
      .getPublicUrl(fileName);
      
    return publicUrlData.publicUrl;
  }

  /**
   * Create a new event for a club
   */
  static async createEvent(
    clubId: string, 
    title: string, 
    description: string, 
    date: Date, 
    location: string, 
    base64Image: string | null,
    price: number = 0,
    isCollegeExclusive: boolean = false
  ) {
    const { data: eventData, error: insertError } = await supabase
      .from('events')
      .insert({
        club_id: clubId,
        title,
        description,
        event_date: date.toISOString(),
        location,
        price,
        is_college_exclusive: isCollegeExclusive
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error creating event:', insertError);
      throw insertError;
    }
    
    // If we have an image, upload it and update the event
    if (base64Image && eventData) {
      try {
        const imageUrl = await this.uploadEventImage(base64Image, eventData.id);
        await supabase
          .from('events')
          .update({ image_url: imageUrl })
          .eq('id', eventData.id);
      } catch (uploadError) {
        console.error('Failed to upload image, but event was created:', uploadError);
      }
    }
    
    return eventData;
  }
}
