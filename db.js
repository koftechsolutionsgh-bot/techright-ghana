const { createClient } = require('@supabase/supabase-js');

// Standalone connection check. The website itself uses lib/supabase.ts.
// Run:  node --env-file=.env.local db.js
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_API_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Test the connection
supabase
  .from('products')
  .select('*')
  .limit(1)
  .then(({ data, error }) => {
    if (error) console.error('Connection error:', error);
    else console.log('Connected:', data);
  });

module.exports = supabase;
