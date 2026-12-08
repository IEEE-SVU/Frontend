import {
  fail,
  ok,
  requireAuthUserId,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type { StorageBucket } from "@/types/database.types";

export interface PublicUploadResult {
  path: string;
  publicUrl: string;
}

export interface PrivateUploadResult {
  path: string;
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

/**
 * Uploads a profile avatar image for the signed-in user into the public `avatars` bucket
 * under `{auth.uid()}/...` (enforced by Storage RLS). Max 2 MB; JPEG, PNG, or WebP.
 *
 * @access Authenticated (own folder)
 * @param file - Image file to upload.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `{ path, publicUrl }` suitable for saving to `profiles.avatar_url`.
 */
export async function uploadAvatar(
  file: File,
  client?: TypedSupabaseClient
): Promise<ServiceResult<PublicUploadResult>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const path = `${authRes.data}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    return fail(error, "Failed to upload avatar.");
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(path);
  return ok({ path, publicUrl: data.publicUrl });
}

/**
 * Uploads a CV document for the signed-in user into the private `cvs` bucket
 * under `{auth.uid()}/...` (enforced by Storage RLS). Max 5 MB; PDF, DOC, or DOCX.
 *
 * @access Authenticated (own folder)
 * @param file - CV file to upload.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `{ path }` to store in `profiles.cv_url` or `membership_applications.cv_url`.
 */
export async function uploadMyCv(
  file: File,
  client?: TypedSupabaseClient
): Promise<ServiceResult<PrivateUploadResult>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const path = `${authRes.data}/${Date.now()}-${sanitizeFileName(file.name)}`;
  const { error } = await supabase.storage
    .from("cvs")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    return fail(error, "Failed to upload CV.");
  }

  return ok({ path });
}

/**
 * Generates a temporary signed download URL for a private CV stored in the `cvs` bucket.
 *
 * @access Authenticated (own CV) | Staff (any CV)
 * @param path - Storage object path (e.g. `{uid}/resume.pdf`).
 * @param expiresInSeconds - URL validity in seconds (default 300s = 5 min).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Temporary signed URL string.
 */
export async function getCvSignedUrl(
  path: string,
  expiresInSeconds = 300,
  client?: TypedSupabaseClient
): Promise<ServiceResult<string>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.storage
    .from("cvs")
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return fail(error, "Failed to generate CV download link.");
  }

  return ok(data.signedUrl);
}

/**
 * Uploads a certificate PDF into the private `certificates` bucket under `{recipientUserId}/...`
 * so the recipient can download it via Storage RLS. Max 10 MB; PDF only.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param recipientUserId - Recipient's profile UUID (`auth.users.id`).
 * @param file - PDF certificate file.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `{ path }` to store in `certificates.file_url`.
 */
export async function uploadCertificatePdf(
  recipientUserId: string,
  file: File,
  client?: TypedSupabaseClient
): Promise<ServiceResult<PrivateUploadResult>> {
  const supabase = resolveClient(client);
  const path = `${recipientUserId}/${Date.now()}-${sanitizeFileName(file.name)}`;

  const { error } = await supabase.storage
    .from("certificates")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    return fail(error, "Failed to upload certificate PDF.");
  }

  return ok({ path });
}

/**
 * Generates a temporary signed download URL for a private certificate PDF.
 *
 * @access Authenticated (own certificate) | Staff (any certificate)
 * @param path - Storage object path (e.g. `{uid}/cert.pdf`).
 * @param expiresInSeconds - URL validity in seconds (default 300s = 5 min).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Temporary signed URL string.
 */
export async function getCertificateSignedUrl(
  path: string,
  expiresInSeconds = 300,
  client?: TypedSupabaseClient
): Promise<ServiceResult<string>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.storage
    .from("certificates")
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return fail(error, "Failed to generate certificate download link.");
  }

  return ok(data.signedUrl);
}

/**
 * Uploads public site assets (event covers, news banners, sponsor/partner logos)
 * to the public `site-media` bucket. Max 5 MB; JPEG, PNG, or WebP.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param folder - Subfolder such as `"events"`, `"news"`, `"sponsors"`, or `"partners"`.
 * @param file - Image file to upload.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `{ path, publicUrl }`.
 */
export async function uploadSiteMedia(
  folder: string,
  file: File,
  client?: TypedSupabaseClient
): Promise<ServiceResult<PublicUploadResult>> {
  const supabase = resolveClient(client);
  const cleanFolder = folder.replace(/^\/+|\/+$/g, "");
  const path = `${cleanFolder}/${Date.now()}-${sanitizeFileName(file.name)}`;

  const { error } = await supabase.storage
    .from("site-media")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (error) {
    return fail(error, "Failed to upload media image.");
  }

  const { data } = supabase.storage.from("site-media").getPublicUrl(path);
  return ok({ path, publicUrl: data.publicUrl });
}

/**
 * Deletes an object from one of the configured Supabase Storage buckets.
 *
 * @access Authenticated (own files in `avatars`/`cvs`) | Staff (`certificates`) | Admin (`site-media`)
 * @param bucket - Target bucket name.
 * @param path - Storage object path to remove.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteStorageFile(
  bucket: StorageBucket,
  path: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.storage.from(bucket).remove([path]);

  if (error) {
    return fail(error, "Failed to delete storage file.");
  }

  return ok(true);
}

