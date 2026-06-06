import { createClient } from '@supabase/supabase-js';

let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
if (!supabaseUrl.startsWith('http://') && !supabaseUrl.startsWith('https://')) {
  supabaseUrl = 'https://placeholder-project-id.supabase.co';
}

const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE1OTg4NzQxMjEsImV4cCI6MTkwNDQ1MDEyMX0.placeholder-signature';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);


export type Profile = {
  id: string;
  full_name: string;
  age: number;
  gender: string;
  bio: string;
  city: string;
  height: string;
  occupation: string;
  education: string;
  religion: string;
  drinking: string;
  smoking: string;
  relationship_goal: string;
  interests: string[];
  prompts: { question: string; answer: string }[];
  photos: string[];
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  approved_at: string | null;
  expires_at: string | null;
  payment_screenshot: string | null;
  created_at: string;
  looking_for: string;
  mother_tongue: string;
  zodiac: string;
  diet: string;
  pets: string;
  political_views: string;
};

export type Match = {
  id: string;
  user1_id: string;
  user2_id: string;
  created_at: string;
};

export type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read: boolean;
};

export type Like = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  created_at: string;
};
