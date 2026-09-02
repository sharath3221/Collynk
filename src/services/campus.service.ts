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
  team_registration_required?: boolean;
  min_team_size?: number;
  max_team_size?: number;
  clubs?: {
    name: string;
  };
  event_rsvps?: { count: number }[];
}

export class CampusService {
  /**
   * Fetch approved clubs for a given college (or all approved clubs if not specified)
   */
  static async getApprovedClubs(collegeName?: string): Promise<Club[]> {
    let query = supabase
      .from('clubs')
      .select('*')
      .in('status', ['approved', 'pending']);

    if (collegeName && collegeName.trim()) {
      query = query.ilike('college_name', collegeName.trim());
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching clubs:', error);
      throw error;
    }

    // Fallback: If no clubs match the specific college_name string, return all approved/pending clubs
    if ((!data || data.length === 0) && collegeName) {
      const fallback = await supabase
        .from('clubs')
        .select('*')
        .in('status', ['approved', 'pending']);
      return fallback.data || [];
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
        status: 'pending' // Defaults to pending as requested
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
    isCollegeExclusive: boolean = false,
    teamRegistrationRequired: boolean = false,
    minTeamSize: number = 1,
    maxTeamSize: number = 1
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
        is_college_exclusive: isCollegeExclusive,
        team_registration_required: teamRegistrationRequired,
        min_team_size: minTeamSize,
        max_team_size: maxTeamSize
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

  // --- Team Registration Methods ---

  static async createEventTeam(eventId: string, teamName: string, leadUserId: string) {
    const { data, error } = await supabase
      .from('event_teams')
      .insert({
        event_id: eventId,
        name: teamName,
        lead_user_id: leadUserId,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async inviteTeamMember(teamId: string, email: string) {
    const { data, error } = await supabase
      .from('event_team_members')
      .insert({
        team_id: teamId,
        invite_email: email,
        status: 'pending',
      })
      .select()
      .single();

    if (error) throw error;
    
    // Create notification if user exists
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('college_email', email)
      .single();
      
    if (profile?.id) {
      const { data: team } = await supabase.from('event_teams').select('name').eq('id', teamId).single();
      
      await supabase.from('notifications').insert({
        user_id: profile.id,
        title: 'Team Invitation',
        message: `You have been invited to join the team ${team?.name || 'for an event'}.`,
        type: 'team_invite',
        reference_id: teamId
      });
    }

    return data;
  }

  static async acceptTeamInvitation(teamId: string, userId: string) {
    // If the invite was by email, we need to find it and update it with user_id
    // Wait, first try to see if there's a pending invite for this user_id or their email
    const { data: profile } = await supabase
      .from('profiles')
      .select('college_email')
      .eq('id', userId)
      .single();

    const email = profile?.college_email;

    if (email) {
      // Try to update email based invite
      const { error: updateError } = await supabase
        .from('event_team_members')
        .update({ user_id: userId, status: 'accepted' })
        .eq('team_id', teamId)
        .eq('invite_email', email);
        
      if (updateError) {
        // Maybe invited directly by id? (Not supported in UI yet, but just in case)
        const { error: idError } = await supabase
          .from('event_team_members')
          .update({ status: 'accepted' })
          .eq('team_id', teamId)
          .eq('user_id', userId);
        if (idError) throw idError;
      }
    } else {
       throw new Error('User email not found for invitation.');
    }
  }

  static async rejectTeamInvitation(teamId: string, userId: string, email: string) {
    const { error } = await supabase
      .from('event_team_members')
      .update({ status: 'rejected' })
      .match({ team_id: teamId, invite_email: email });
    if (error) throw error;
  }

  static async removeTeamMember(memberId: string) {
    const { error } = await supabase
      .from('event_team_members')
      .delete()
      .eq('id', memberId);
    if (error) throw error;
  }

  static async getTeamDetailsForEvent(eventId: string, userId: string) {
    // Check if lead
    const { data: leadTeam } = await supabase
      .from('event_teams')
      .select('id, name')
      .eq('event_id', eventId)
      .eq('lead_user_id', userId)
      .single();

    if (leadTeam) {
      return { teamId: leadTeam.id, isLead: true, name: leadTeam.name };
    }

    // Check if member
    const { data: memberTeam } = await supabase
      .from('event_team_members')
      .select('team_id, status, event_teams!inner(event_id, name)')
      .eq('user_id', userId)
      .eq('event_teams.event_id', eventId)
      .single();

    if (memberTeam) {
      return { 
        teamId: memberTeam.team_id, 
        isLead: false, 
        status: memberTeam.status, 
        name: (memberTeam as any).event_teams.name 
      };
    }

    return null;
  }

  static async getTeamMembers(teamId: string) {
    const { data, error } = await supabase
      .from('event_team_members')
      .select(`
        id,
        user_id,
        invite_email,
        status,
        profiles(name, avatar_url, college_email)
      `)
      .eq('team_id', teamId);
      
    if (error) throw error;
    return data || [];
  }
}
