import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Server-only Supabase client using the secret key (bypasses RLS; never sent to the browser). */
export function getSupabase(url: string, secretKey: string): SupabaseClient {
  client ??= createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}
