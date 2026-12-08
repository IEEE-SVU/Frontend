import {
  fail,
  ok,
  requireAuthUserId,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  NotificationAudience,
  NotificationRow,
} from "@/types/database.types";

export interface UserNotification {
  notification_id: string;
  read_at: string | null;
  title: string;
  body: string | null;
  target_url: string | null;
  created_at: string;
}

export interface MyNotificationsOptions {
  unreadOnly?: boolean;
  limit?: number;
}

export interface SendNotificationPayload {
  title: string;
  body: string;
  audience: NotificationAudience;
  /** Required when `audience === "individual"`. */
  userIds?: string[];
  /** Required when `audience === "committee"`. */
  committeeId?: string;
  /** Required when `audience === "event_registrants"`. */
  eventId?: string;
  /** Optional relative route or URL opened when the user clicks the notification. */
  targetUrl?: string;
}

/**
 * Fetches the signed-in user's inbox notifications joined with read state.
 *
 * @access Authenticated (own notifications)
 * @param options - Optional `{ unreadOnly, limit }` query filters.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of flattened `UserNotification` items ordered newest first.
 */
export async function getMyNotifications(
  options: MyNotificationsOptions = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<UserNotification[]>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  let query = supabase
    .from("notification_recipients")
    .select(
      "notification_id, read_at, notifications(id, title, body, target_url, created_at)"
    )
    .eq("user_id", authRes.data);

  if (options.unreadOnly) {
    query = query.is("read_at", null);
  }
  if (options.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load notifications.");
  }

  type RawRow = {
    notification_id: string;
    read_at: string | null;
    notifications: Pick<
      NotificationRow,
      "id" | "title" | "body" | "target_url" | "created_at"
    > | null;
  };

  const flattened: UserNotification[] = ((data ?? []) as unknown as RawRow[])
    .filter((row) => row.notifications !== null)
    .map((row) => ({
      notification_id: row.notification_id,
      read_at: row.read_at,
      title: row.notifications!.title,
      body: row.notifications!.body,
      target_url: row.notifications!.target_url,
      created_at: row.notifications!.created_at,
    }))
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

  return ok(flattened);
}

/**
 * Returns the count of unread notifications for the signed-in user (useful for navbar badges).
 *
 * @access Authenticated (own notifications)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Number of unread notifications.
 */
export async function getUnreadNotificationCount(
  client?: TypedSupabaseClient
): Promise<ServiceResult<number>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { count, error } = await supabase
    .from("notification_recipients")
    .select("*", { count: "exact", head: true })
    .eq("user_id", authRes.data)
    .is("read_at", null);

  if (error) {
    return fail(error, "Failed to count unread notifications.");
  }

  return ok(count ?? 0);
}

/**
 * Marks a single notification as read for the signed-in user.
 * Updates only `read_at` to respect column-level UPDATE grants.
 *
 * @access Authenticated (own notification)
 * @param notificationId - Notification UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns ISO timestamp set on `read_at`.
 */
export async function markNotificationRead(
  notificationId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<string>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const readAt = new Date().toISOString();
  const { error } = await supabase
    .from("notification_recipients")
    .update({ read_at: readAt })
    .eq("notification_id", notificationId)
    .eq("user_id", authRes.data);

  if (error) {
    return fail(error, "Failed to mark notification as read.");
  }

  return ok(readAt);
}

/**
 * Marks all unread notifications as read for the signed-in user.
 *
 * @access Authenticated (own notifications)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function markAllNotificationsRead(
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { error } = await supabase
    .from("notification_recipients")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", authRes.data)
    .is("read_at", null);

  if (error) {
    return fail(error, "Failed to mark all notifications as read.");
  }

  return ok(true);
}

/**
 * Removes a notification from the signed-in user's inbox.
 *
 * @access Authenticated (own notification)
 * @param notificationId - Notification UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteMyNotification(
  notificationId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { error } = await supabase
    .from("notification_recipients")
    .delete()
    .eq("notification_id", notificationId)
    .eq("user_id", authRes.data);

  if (error) {
    return fail(error, "Failed to dismiss notification.");
  }

  return ok(true);
}

/**
 * Lists all broadcast notification records created in the system (audit view).
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param limit - Optional max rows (default 50).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `NotificationRow`.
 */
export async function getAllNotifications(
  limit = 50,
  client?: TypedSupabaseClient
): Promise<ServiceResult<NotificationRow[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return fail(error, "Failed to load notifications history.");
  }

  return ok(data ?? []);
}

/**
 * Sends a targeted in-app notification to a user segment via the `send_notification` RPC.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param payload - Title, body, audience segment, and audience-specific target IDs.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Number of recipients who received the notification.
 */
export async function sendNotification(
  payload: SendNotificationPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<number>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.rpc("send_notification", {
    p_title: payload.title,
    p_body: payload.body,
    p_audience: payload.audience,
    p_user_ids: payload.userIds,
    p_committee_id: payload.committeeId,
    p_event_id: payload.eventId,
    p_target_url: payload.targetUrl,
  });

  if (error) {
    return fail(error, "Failed to send notification.");
  }

  return ok(data ?? 0);
}

