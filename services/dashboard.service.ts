import {
  fail,
  ok,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type { DashboardStats } from "@/types/database.types";

/**
 * Fetches high-level branch KPIs via the `get_dashboard_stats()` RPC:
 * active member count, upcoming published events, issued certificates,
 * total applications, and open applications.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `DashboardStats` KPI object.
 */
export async function getDashboardStats(
  client?: TypedSupabaseClient
): Promise<ServiceResult<DashboardStats>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.rpc("get_dashboard_stats");

  if (error) {
    return fail(error, "Failed to load dashboard statistics.");
  }

  return ok(data as unknown as DashboardStats);
}

