import {
  fail,
  ok,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  EmailLog,
  EmailLogStatus,
  EmailSubscriber,
  EmailTemplate,
  TablesInsert,
  TablesUpdate,
} from "@/types/database.types";

export interface SubscribeResult {
  email: string;
  subscribed: true;
}

export type CreateEmailTemplatePayload = Omit<
  TablesInsert<"email_templates">,
  "id" | "created_at" | "updated_at"
>;

export type UpdateEmailTemplatePayload = Omit<
  TablesUpdate<"email_templates">,
  "id" | "created_at" | "updated_at"
>;

/**
 * Subscribes an email address to the IEEE SVU newsletter.
 * Respects column-level INSERT grants (`email`, `user_id`) and omits `.select()`
 * because non-staff callers do not have SELECT access on `email_subscribers`.
 *
 * @access Public (`anon` and `authenticated`)
 * @param email - Email address to subscribe.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Confirmation `{ email, subscribed: true }`.
 */
export async function subscribeToNewsletter(
  email: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<SubscribeResult>> {
  const supabase = resolveClient(client);
  const normalizedEmail = email.trim().toLowerCase();

  // Attach user_id if signed in; otherwise null (allowed by RLS).
  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id ?? null;

  const { error } = await supabase.from("email_subscribers").insert({
    email: normalizedEmail,
    user_id: userId,
  });

  if (error) {
    return fail(error, "Failed to subscribe to newsletter.");
  }

  return ok({ email: normalizedEmail, subscribed: true });
}

/**
 * Lists newsletter subscribers.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param options - Optional `{ subscribedOnly?: boolean }`.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EmailSubscriber`.
 */
export async function getEmailSubscribers(
  options: { subscribedOnly?: boolean } = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailSubscriber[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("email_subscribers")
    .select("*")
    .order("subscribed_at", { ascending: false });

  if (options.subscribedOnly) {
    query = query.eq("is_subscribed", true);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load email subscribers.");
  }

  return ok(data ?? []);
}

/**
 * Updates a subscriber's subscription state (e.g., marking unsubscribed).
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param subscriberId - Subscriber UUID.
 * @param isSubscribed - New subscription flag.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `EmailSubscriber`.
 */
export async function setSubscriberStatus(
  subscriberId: string,
  isSubscribed: boolean,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailSubscriber>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("email_subscribers")
    .update({
      is_subscribed: isSubscribed,
      unsubscribed_at: isSubscribed ? null : new Date().toISOString(),
    })
    .eq("id", subscriberId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update subscriber status.");
  }

  return ok(data);
}

/**
 * Deletes an email subscriber record.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param subscriberId - Subscriber UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteEmailSubscriber(
  subscriberId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("email_subscribers")
    .delete()
    .eq("id", subscriberId);

  if (error) {
    return fail(error, "Failed to delete email subscriber.");
  }

  return ok(true);
}

/**
 * Lists all email templates.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EmailTemplate`.
 */
export async function getEmailTemplates(
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailTemplate[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("email_templates")
    .select("*")
    .order("template_key", { ascending: true });

  if (error) {
    return fail(error, "Failed to load email templates.");
  }

  return ok(data ?? []);
}

/**
 * Creates a new reusable email template.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param payload - Template key, subject, and HTML body.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `EmailTemplate`.
 */
export async function createEmailTemplate(
  payload: CreateEmailTemplatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailTemplate>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("email_templates")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create email template.");
  }

  return ok(data);
}

/**
 * Updates an existing email template.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param templateId - Template UUID.
 * @param updates - Fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `EmailTemplate`.
 */
export async function updateEmailTemplate(
  templateId: string,
  updates: UpdateEmailTemplatePayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailTemplate>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("email_templates")
    .update(updates)
    .eq("id", templateId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update email template.");
  }

  return ok(data);
}

/**
 * Deletes an email template.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param templateId - Template UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteEmailTemplate(
  templateId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("email_templates")
    .delete()
    .eq("id", templateId);

  if (error) {
    return fail(error, "Failed to delete email template.");
  }

  return ok(true);
}

/**
 * Lists outbound email delivery logs (read-only audit trail).
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param options - Optional `{ status, limit }` filters.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EmailLog` ordered newest first.
 */
export async function getEmailLogs(
  options: { status?: EmailLogStatus; limit?: number } = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<EmailLog[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("email_logs")
    .select("*")
    .order("created_at", { ascending: false });

  if (options.status) {
    query = query.eq("status", options.status);
  }
  if (options.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load email logs.");
  }

  return ok(data ?? []);
}

