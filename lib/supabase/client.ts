import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

export type TypedSupabaseClient = SupabaseClient<Database>;

/**
 * Returns the public Supabase configuration from environment variables.
 * Throws a clear error during local development if `.env.local` is missing.
 */
export function getSupabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Missing Supabase environment variables. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local (see .env.example)."
    );
  }

  return { url, anonKey };
}

/**
 * Creates (or reuses the singleton) typed Supabase browser client for use in
 * Client Components (`"use client"`).
 *
 * Uses `@supabase/ssr` so auth sessions stay synchronized via cookies with
 * Next.js App Router Server Components.
 */
export function createClient(): TypedSupabaseClient {
  const { url, anonKey } = getSupabaseEnv();
  return createBrowserClient<Database>(url, anonKey);
}

