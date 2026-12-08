import {
  fail,
  ok,
  requireAuthUserId,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type { AppRole, Committee, Profile } from "@/types/database.types";

export interface ProfileWithCommittee extends Profile {
  committees: Pick<Committee, "id" | "name"> | null;
}

/**
 * Columns a regular authenticated user is permitted to update on their own profile.
 * Attempting to change `id`, `email`, or `role` directly is blocked by database grants & triggers.
 */
export interface ProfileSelfUpdatePayload {
  full_name?: string;
  phone?: string | null;
  university?: string | null;
  faculty?: string | null;
  university_id?: string | null;
  avatar_url?: string | null;
  cv_url?: string | null;
}

/**
 * Additional organizational fields only Staff (`hr`, `admin`, `super_admin`) can update.
 */
export interface ProfileStaffUpdatePayload extends ProfileSelfUpdatePayload {
  committee_id?: string | null;
  position_title?: string | null;
  member_since?: string | null;
}

export interface ProfileFilters {
  role?: AppRole;
  committeeId?: string;
  search?: string;
  limit?: number;
}

/**
 * Fetches the currently signed-in user's profile along with their assigned committee.
 *
 * @access Authenticated
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns The user's `ProfileWithCommittee`.
 */
export async function getMyProfile(
  client?: TypedSupabaseClient
): Promise<ServiceResult<ProfileWithCommittee>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { data, error } = await supabase
    .from("profiles")
    .select("*, committees(id, name)")
    .eq("id", authRes.data)
    .single();

  if (error) {
    return fail(error, "Failed to load your profile.");
  }

  return ok(data as ProfileWithCommittee);
}

/**
 * Updates the currently signed-in user's editable profile fields.
 * Only picks columns permitted by column-level UPDATE grants and `guard_profile_update`.
 *
 * @access Authenticated (own profile)
 * @param updates - Allowed self-service profile fields.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `Profile`.
 */
export async function updateMyProfile(
  updates: ProfileSelfUpdatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Profile>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const safePayload: ProfileSelfUpdatePayload = {};
  if (updates.full_name !== undefined) safePayload.full_name = updates.full_name;
  if (updates.phone !== undefined) safePayload.phone = updates.phone;
  if (updates.university !== undefined) safePayload.university = updates.university;
  if (updates.faculty !== undefined) safePayload.faculty = updates.faculty;
  if (updates.university_id !== undefined) safePayload.university_id = updates.university_id;
  if (updates.avatar_url !== undefined) safePayload.avatar_url = updates.avatar_url;
  if (updates.cv_url !== undefined) safePayload.cv_url = updates.cv_url;

  const { data, error } = await supabase
    .from("profiles")
    .update(safePayload)
    .eq("id", authRes.data)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update your profile.");
  }

  return ok(data);
}

/**
 * Lists user profiles with optional role, committee, and search filters.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param filters - Optional filter criteria.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `ProfileWithCommittee`.
 */
export async function getProfiles(
  filters: ProfileFilters = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<ProfileWithCommittee[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("profiles")
    .select("*, committees(id, name)")
    .order("created_at", { ascending: false });

  if (filters.role) {
    query = query.eq("role", filters.role);
  }
  if (filters.committeeId) {
    query = query.eq("committee_id", filters.committeeId);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%`);
  }
  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to fetch profiles.");
  }

  return ok((data ?? []) as ProfileWithCommittee[]);
}

/**
 * Fetches a single profile by UUID.
 *
 * @access Authenticated (own profile) | Staff (any profile)
 * @param profileId - Profile UUID (`auth.users.id`).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `ProfileWithCommittee`.
 */
export async function getProfileById(
  profileId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<ProfileWithCommittee>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("profiles")
    .select("*, committees(id, name)")
    .eq("id", profileId)
    .single();

  if (error) {
    return fail(error, "Failed to fetch profile.");
  }

  return ok(data as ProfileWithCommittee);
}

/**
 * Updates a user's profile including staff-managed fields (`committee_id`, `position_title`, `member_since`).
 * Never modifies `id`, `email`, or `role` directly.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param profileId - Target profile UUID.
 * @param updates - Allowed profile & organizational fields.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `Profile`.
 */
export async function updateProfileAsStaff(
  profileId: string,
  updates: ProfileStaffUpdatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Profile>> {
  const supabase = resolveClient(client);

  const safePayload: ProfileStaffUpdatePayload = {};
  if (updates.full_name !== undefined) safePayload.full_name = updates.full_name;
  if (updates.phone !== undefined) safePayload.phone = updates.phone;
  if (updates.university !== undefined) safePayload.university = updates.university;
  if (updates.faculty !== undefined) safePayload.faculty = updates.faculty;
  if (updates.university_id !== undefined) safePayload.university_id = updates.university_id;
  if (updates.avatar_url !== undefined) safePayload.avatar_url = updates.avatar_url;
  if (updates.cv_url !== undefined) safePayload.cv_url = updates.cv_url;
  if (updates.committee_id !== undefined) safePayload.committee_id = updates.committee_id;
  if (updates.position_title !== undefined) safePayload.position_title = updates.position_title;
  if (updates.member_since !== undefined) safePayload.member_since = updates.member_since;

  const { data, error } = await supabase
    .from("profiles")
    .update(safePayload)
    .eq("id", profileId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update profile.");
  }

  return ok(data);
}

/**
 * Changes another user's application role via the `set_user_role` RPC.
 * Promoting to `'member'` automatically upserts their record in `public.members`.
 * Super Admins cannot change their own role.
 *
 * @access Super Admin (`super_admin`)
 * @param userId - Target user's UUID.
 * @param role - New `AppRole` (`user | member | hr | admin | super_admin`).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function setUserRole(
  userId: string,
  role: AppRole,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.rpc("set_user_role", {
    p_user_id: userId,
    p_role: role,
  });

  if (error) {
    return fail(error, "Failed to update user role.");
  }

  return ok(true);
}

