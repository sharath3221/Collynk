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
   * Get all event IDs the user has RSVP'd to
   */
  static async getUserRSVPs(userId: string): Promise<Set<string>> {
    const { data, error } = await supabase
      .from('event_rsvps')
      .select('event_id')
      .eq('user_id', userId);

    if (error) {
      console.error('Error fetching user RSVPs:', error);
      return new Set();
    }

    return new Set(data.map(item => item.event_id));
  }

  /**
   * Fetch registered students for an event
   */
  static async getEventRSVPs(eventId: string) {
    const { data, error } = await supabase
      .from('event_rsvps')
      .select(`
        id,
        created_at,
        payment_status,
        profiles (
          id,
          name,
          department,
          year,
          avatar_url,
          college_email
        )
      `)
      .eq('event_id', eventId);

    if (error) {
      console.error('Error fetching event rsvps:', error);
      throw error;
    }
    return data || [];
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
   * Upload a club logo to Supabase Storage
   * Returns the public URL of the uploaded image
   */
  static async uploadClubLogo(base64Image: string, prefix: string): Promise<string> {
    const fileName = `${prefix}-${Date.now()}.jpg`;
    
    const { data, error } = await supabase.storage
      .from('clubs')
      .upload(fileName, decode(base64Image), {
        contentType: 'image/jpeg',
        upsert: true
      });
      
    if (error) {
      console.error('Error uploading club logo:', error);
      throw error;
    }
    
    const { data: publicUrlData } = supabase.storage
      .from('clubs')
      .getPublicUrl(fileName);
      
    return publicUrlData.publicUrl;
  }

  /**
   * Update an existing club's logo
   */
  static async updateClubLogo(clubId: string, base64Logo: string, ownerId: string): Promise<string> {
    const logoUrl = await this.uploadClubLogo(base64Logo, ownerId);
    
    const { error } = await supabase
      .from('clubs')
      .update({ logo_url: logoUrl })
      .eq('id', clubId);

    if (error) {
      console.error('Error updating club logo:', error);
      throw error;
    }
    
    return logoUrl;
  }

  /**
   * Submit a new club for approval
   */
  static async createClub(name: string, description: string, collegeName: string, ownerId: string, base64Logo?: string): Promise<void> {
    let logoUrl = null;
    
    if (base64Logo) {
      try {
        logoUrl = await this.uploadClubLogo(base64Logo, ownerId);
      } catch (uploadError) {
        console.error('Failed to upload club logo:', uploadError);
        // Continue without logo if upload fails
      }
    }

    const { error } = await supabase
      .from('clubs')
      .insert({
        name,
        description,
        college_name: collegeName,
        owner_id: ownerId,
        logo_url: logoUrl,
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
  static async uploadEventImage(base64Image: string, prefix: string): Promise<string> {
    const fileName = `${prefix}-${Date.now()}.jpg`;
    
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
    let imageUrl = null;
    
    // Upload the image FIRST if it exists, to avoid UPDATE policy issues
    if (base64Image) {
      try {
        imageUrl = await this.uploadEventImage(base64Image, clubId);
      } catch (uploadError) {
        console.error('Failed to upload image:', uploadError);
        // Continue with null image if upload fails
      }
    }

    const { data: eventData, error: insertError } = await supabase
      .from('events')
      .insert({
        club_id: clubId,
        title,
        description,
        event_date: date.toISOString(),
        location,
        price,
        image_url: imageUrl,
        is_college_exclusive: isCollegeExclusive
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error creating event:', insertError);
      throw insertError;
    }
    
    return eventData;
  }

  static async joinClub(clubId: string, userId: string) {
    const { error } = await supabase
      .from('club_members')
      .insert({ club_id: clubId, user_id: userId });
    
    if (error) {
      console.error('Error joining club:', error);
      throw error;
    }
  }

  static async leaveClub(clubId: string, userId: string) {
    const { error } = await supabase
      .from('club_members')
      .delete()
      .eq('club_id', clubId)
      .eq('user_id', userId);
    
    if (error) {
      console.error('Error leaving club:', error);
      throw error;
    }
  }

  static async getJoinedClubs(userId: string): Promise<Set<string>> {
    const { data, error } = await supabase
      .from('club_members')
      .select('club_id')
      .eq('user_id', userId);
    
    if (error) {
      console.error('Error fetching joined clubs:', error);
      return new Set();
    }
    return new Set(data.map(item => item.club_id));
  }
}
