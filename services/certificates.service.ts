import {
  fail,
  ok,
  requireAuthUserId,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  Certificate,
  Profile,
  TablesInsert,
  TablesUpdate,
} from "@/types/database.types";

export interface CertificateWithRecipient extends Certificate {
  recipient: Pick<Profile, "id" | "full_name" | "email"> | null;
}

export type IssueCertificatePayload = Omit<
  TablesInsert<"certificates">,
  "id" | "issued_at" | "uploaded_by"
>;

export type UpdateCertificatePayload = Omit<
  TablesUpdate<"certificates">,
  "id" | "uploaded_by"
>;

/**
 * Fetches all certificates issued to the currently signed-in user.
 * Note: `certificates.event_id` does not have a foreign key to `events`, so
 * fetch event metadata separately via `events.service` if titles are needed.
 *
 * @access Authenticated (own certificates)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `Certificate` ordered by issue date descending.
 */
export async function getMyCertificates(
  client?: TypedSupabaseClient
): Promise<ServiceResult<Certificate[]>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { data, error } = await supabase
    .from("certificates")
    .select("*")
    .eq("user_id", authRes.data)
    .order("issued_at", { ascending: false });

  if (error) {
    return fail(error, "Failed to load your certificates.");
  }

  return ok(data ?? []);
}

/**
 * Lists all certificates issued for a given event along with recipient profile details.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param eventId - Event UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `CertificateWithRecipient`.
 */
export async function getCertificatesByEvent(
  eventId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<CertificateWithRecipient[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("certificates")
    .select("*, recipient:profiles!certificates_user_id_fkey(id, full_name, email)")
    .eq("event_id", eventId)
    .order("issued_at", { ascending: false });

  if (error) {
    return fail(error, "Failed to load event certificates.");
  }

  return ok((data ?? []) as unknown as CertificateWithRecipient[]);
}

/**
 * Issues a new certificate record for a user and event.
 * The `on_certificate_created` trigger automatically sends an in-app notification to the recipient.
 * Enforces unique `(event_id, user_id)`.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param payload - `{ event_id, user_id, file_url }`.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `Certificate`.
 */
export async function issueCertificate(
  payload: IssueCertificatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Certificate>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("certificates")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to issue certificate.");
  }

  return ok(data);
}

/**
 * Updates an existing certificate record (e.g., replacing `file_url`).
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param certificateId - Certificate UUID.
 * @param updates - Fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `Certificate`.
 */
export async function updateCertificate(
  certificateId: string,
  updates: UpdateCertificatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<Certificate>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("certificates")
    .update(updates)
    .eq("id", certificateId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update certificate.");
  }

  return ok(data);
}

/**
 * Deletes an issued certificate record.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param certificateId - Certificate UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteCertificate(
  certificateId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("certificates")
    .delete()
    .eq("id", certificateId);

  if (error) {
    return fail(error, "Failed to delete certificate.");
  }

  return ok(true);
}

