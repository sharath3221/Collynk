require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  // 1. Get a test user
  const { data: profiles } = await supabaseAdmin.from('profiles').select('id').limit(2);
  if (profiles.length < 2) {
    console.log('Not enough profiles to test');
    return;
  }
  const reporter_id = profiles[0].id;
  const target_id = profiles[1].id;

  // 2. Insert mock feedback
  const { data, error } = await supabaseAdmin.from('feedback').insert({
    match_id: 'test-match-id',
    reporter_id,
    target_id,
    rating: 5,
    comments: 'Test from script'
  });
  console.log('Insert Result:', data);
  console.log('Insert Error:', error);
}
run();
