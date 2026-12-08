import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database.types";
import { getSupabaseEnv, type TypedSupabaseClient } from "./client";

/**
 * Creates a request-scoped typed Supabase client for Next.js App Router
 * Server Components and Server Actions.
 *
 * Reads and persists Supabase Auth session cookies via `next/headers`.
 * Pass the returned client as the optional `client` parameter to any service
 * function when calling services from the server.
 */
export async function createServerSupabaseClient(): Promise<TypedSupabaseClient> {
  const { url, anonKey } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Ignored when called from a Server Component where setting cookies
          // is not permitted; session refresh is handled by middleware/proxy.
        }
      },
    },
  });
}

