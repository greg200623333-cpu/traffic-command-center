import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let _client: SupabaseClient | null = null;
let _initError: Error | null = null;

function getClient(): SupabaseClient {
  if (_initError) throw _initError;
  if (!_client) {
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_URL");
      if (!key) throw new Error("Missing env: NEXT_PUBLIC_SUPABASE_ANON_KEY");
      _client = createBrowserClient(url, key);
    } catch (err) {
      _initError = err instanceof Error ? err : new Error(String(err));
      throw _initError;
    }
  }
  return _client;
}

export const supabasePublic = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getClient(), prop, receiver);
  },
});
