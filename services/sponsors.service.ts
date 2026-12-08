import {
  fail,
  ok,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  Partner,
  Sponsor,
  SponsorTier,
  TablesInsert,
  TablesUpdate,
} from "@/types/database.types";

export type CreateSponsorPayload = Omit<
  TablesInsert<"sponsors">,
  "id" | "created_at"
>;
export type UpdateSponsorPayload = Omit<
  TablesUpdate<"sponsors">,
  "id" | "created_at"
>;

export type CreatePartnerPayload = Omit<
  TablesInsert<"partners">,
  "id" | "created_at"
>;
export type UpdatePartnerPayload = Omit<
  TablesUpdate<"partners">,
  "id" | "created_at"
>;

/**
 * Fetches active sponsors ordered by `sort_order`, optionally filtered by sponsorship tier.
 *
 * @access Public
 * @param tier - Optional tier filter (`platinum | gold | silver`).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of active `Sponsor` records.
 */
export async function getActiveSponsors(
  tier?: SponsorTier,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Sponsor[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("sponsors")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (tier) {
    query = query.eq("tier", tier);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load sponsors.");
  }

  return ok(data ?? []);
}

/**
 * Lists all sponsors (active and inactive) for admin management.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `Sponsor`.
 */
export async function getAllSponsors(
  client?: TypedSupabaseClient
): Promise<ServiceResult<Sponsor[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("sponsors")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    return fail(error, "Failed to load all sponsors.");
  }

  return ok(data ?? []);
}

/**
 * Creates a new sponsor entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param payload - Sponsor details (`name`, `logo_url`, `tier` required).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `Sponsor`.
 */
export async function createSponsor(
  payload: CreateSponsorPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Sponsor>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("sponsors")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create sponsor.");
  }

  return ok(data);
}

/**
 * Updates an existing sponsor entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param sponsorId - Sponsor UUID.
 * @param updates - Fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `Sponsor`.
 */
export async function updateSponsor(
  sponsorId: string,
  updates: UpdateSponsorPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Sponsor>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("sponsors")
    .update(updates)
    .eq("id", sponsorId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update sponsor.");
  }

  return ok(data);
}

/**
 * Deletes a sponsor entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param sponsorId - Sponsor UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteSponsor(
  sponsorId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.from("sponsors").delete().eq("id", sponsorId);

  if (error) {
    return fail(error, "Failed to delete sponsor.");
  }

  return ok(true);
}

/**
 * Fetches active community/academic partners ordered by `sort_order`.
 *
 * @access Public
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of active `Partner` records.
 */
export async function getActivePartners(
  client?: TypedSupabaseClient
): Promise<ServiceResult<Partner[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("partners")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) {
    return fail(error, "Failed to load partners.");
  }

  return ok(data ?? []);
}

/**
 * Lists all partners (active and inactive) for admin management.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `Partner`.
 */
export async function getAllPartners(
  client?: TypedSupabaseClient
): Promise<ServiceResult<Partner[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("partners")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    return fail(error, "Failed to load all partners.");
  }

  return ok(data ?? []);
}

/**
 * Creates a new partner entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param payload - Partner details (`name`, `logo_url` required).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `Partner`.
 */
export async function createPartner(
  payload: CreatePartnerPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Partner>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("partners")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create partner.");
  }

  return ok(data);
}

/**
 * Updates an existing partner entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param partnerId - Partner UUID.
 * @param updates - Fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `Partner`.
 */
export async function updatePartner(
  partnerId: string,
  updates: UpdatePartnerPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Partner>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("partners")
    .update(updates)
    .eq("id", partnerId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update partner.");
  }

  return ok(data);
}

/**
 * Deletes a partner entry.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param partnerId - Partner UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deletePartner(
  partnerId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.from("partners").delete().eq("id", partnerId);

  if (error) {
    return fail(error, "Failed to delete partner.");
  }

  return ok(true);
}

