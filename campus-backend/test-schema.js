require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function run() {
  const { data, error } = await supabaseAdmin
    .rpc('exec_sql', { query: "SELECT column_name FROM information_schema.columns WHERE table_name = 'feedback'" });
  if (error) {
    console.log("No rpc:", error);
    // fallback, insert a row with invalid column to see the exact error
  } else {
    console.log(data);
  }
}
run();
