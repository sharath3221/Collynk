import { supabase } from './src/lib/supabase';

async function checkProfiles() {
  const { data, error } = await supabase.from('profiles').select('id, name, college_name, preferred_language, communication_level');
  console.log(JSON.stringify(data, null, 2));
}

checkProfiles();
