require('dotenv').config({ path: 'campus-backend/.env' });
const { createClient } = require('@supabase/supabase-js');
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await supabaseAdmin.from('profiles').select('total_likes, total_dislikes').limit(1);
  console.log('Result:', data);
  console.log('Error:', error);
}
run();
