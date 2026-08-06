import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function getAdminClient(): SupabaseClient | null {
  const url = process.env.VITE_SUPABASE_URL || 
              process.env.SUPABASE_URL || 
              (import.meta as any).env?.VITE_SUPABASE_URL || 
              (import.meta as any).env?.SUPABASE_URL ||
              "https://fqeoracqywgwbvwijwqq.supabase.co";
              
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || 
              process.env.SUPABASE_KEY ||
              (import.meta as any).env?.SUPABASE_SERVICE_ROLE_KEY ||
              (import.meta as any).env?.SUPABASE_KEY ||
              process.env.VITE_SUPABASE_ANON_KEY ||
              process.env.SUPABASE_ANON_KEY ||
              (import.meta as any).env?.VITE_SUPABASE_ANON_KEY ||
              (import.meta as any).env?.SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.error("Missing Supabase credentials for client initialization.");
    return null;
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
