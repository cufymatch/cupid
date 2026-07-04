require('dotenv').config({path: '.env.local'});
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
async function test() {
  console.log("Testing with array object:");
  const res1 = await supabase
    .from('profiles')
    .select('id, prompts')
    .contains('prompts', [{ question: '_metadata_email', answer: 'test@example.com' }]);
  console.log(res1.error || 'Success');

  console.log("Testing with stringified array:");
  const res2 = await supabase
    .from('profiles')
    .select('id, prompts')
    .contains('prompts', JSON.stringify([{ question: '_metadata_email', answer: 'test@example.com' }]));
  console.log(res2.error || 'Success');
}
test();
