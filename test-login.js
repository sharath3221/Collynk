const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://jymoarirpptylvuwmtll.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp5bW9hcmlycHB0eWx2dXdtdGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ3MTU5MDMsImV4cCI6MjEwMDI5MTkwM30.0gD4fneN0IxC8Vrvvd4Y0Rb4iDyNSUnP8uVxa56CHlU');
async function test() {
  console.log("Sending OTP...");
  const { data, error } = await supabase.auth.signInWithOtp({
    email: 'test@university.edu',
  });
  console.log('Error:', error);
  console.log('Data:', data);
}
test();
