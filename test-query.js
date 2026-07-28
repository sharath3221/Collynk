const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '/Users/sharath/Projects/campusconnect/.env' });

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data, error } = await supabase
    .from('events')
    .select('id, title')
    .limit(1);
    
  if (data && data.length > 0) {
    const eventId = data[0].id;
    console.log(`Testing with event ID: ${eventId} (${data[0].title})`);
    
    const { data: rsvps, error: rsvpError } = await supabase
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
      
    if (rsvpError) {
      console.error('RSVP Query Error:', rsvpError);
    } else {
      console.log('RSVPs:', JSON.stringify(rsvps, null, 2));
    }
  } else {
    console.log('No events found');
  }
}

test();
