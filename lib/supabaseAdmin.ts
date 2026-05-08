import { createClient, SupabaseClient } from "@supabase/supabase-js";

let _client: SupabaseClient | null = null;
let _initError: Error | null = null;

function initClient(): SupabaseClient {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing env: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. " +
      "Required at runtime; absent during static build is expected."
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function getAdmin(): SupabaseClient {
  if (_initError) throw _initError;
  if (!_client) {
    try {
      _client = initClient();
    } catch (err) {
      _initError = err instanceof Error ? err : new Error(String(err));
      throw _initError;
    }
  }
  return _client;
}

// Lazy-init proxy: defers SupabaseClient construction until first property access.
// This avoids crashing `next build` when env vars are absent during static generation.
export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getAdmin(), prop, receiver);
  },
});
