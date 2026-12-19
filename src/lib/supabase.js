import { createClient } from '@supabase/supabase-js';

// Retrieve Supabase configuration
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;

const supabaseKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// Validate configuration
if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing Supabase configuration');
}

// Create Supabase client
export const supabase = createClient(
  supabaseUrl,
  supabaseKey
);