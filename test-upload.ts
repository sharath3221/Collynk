import { supabase } from './src/lib/supabase';
console.log(supabase.storage.from('test').upload.toString());
