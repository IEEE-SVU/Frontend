import {
  fail,
  ok,
  requireAuthUserId,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  EventAdminStats,
  EventAttendance,
  EventCategory,
  EventRegistration,
  EventRow,
  EventStatus,
  Profile,
  RegistrationStatus,
  TablesInsert,
  TablesUpdate,
} from "@/types/database.types";

export interface PublicEventFilters {
  category?: EventCategory;
  upcomingOnly?: boolean;
  search?: string;
  limit?: number;
}

export interface AdminEventFilters extends PublicEventFilters {
  status?: EventStatus;
}

export type CreateEventPayload = Omit<
  TablesInsert<"events">,
  "id" | "created_at" | "updated_at" | "created_by" | "category" | "status"
> & {
  category?: EventCategory;
  status?: EventStatus;
};

export type UpdateEventPayload = Omit<
  TablesUpdate<"events">,
  "id" | "created_at" | "updated_at" | "created_by" | "category" | "status"
> & {
  category?: EventCategory;
  status?: EventStatus;
};

export interface MyEventRegistrationItem extends EventRegistration {
  events: EventRow | null;
  event_attendance: EventAttendance | null;
}

export interface EventRegistrationWithAttendee extends EventRegistration {
  profiles: Pick<
    Profile,
    "id" | "full_name" | "email" | "phone" | "university" | "faculty" | "avatar_url"
  > | null;
  event_attendance: EventAttendance | null;
}

/**
 * Fetches published events visible to the public, ordered by start time.
 *
 * @access Public
 * @param filters - Optional category, upcoming-only, search, and limit filters.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns List of published `EventRow` items.
 */
export async function getPublishedEvents(
  filters: PublicEventFilters = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("events")
    .select("*")
    .eq("status", "published")
    .order("starts_at", { ascending: true });

  if (filters.category) {
    query = query.eq("category", filters.category);
  }
  if (filters.upcomingOnly) {
    query = query.gte("starts_at", new Date().toISOString());
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,location.ilike.%${q}%`);
  }
  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load events.");
  }

  return ok(data ?? []);
}

/**
 * Fetches a single event by its unique URL slug.
 *
 * @access Public (`status = 'published'`) | Staff (all statuses)
 * @param slug - Unique event slug.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Matching `EventRow`.
 */
export async function getEventBySlug(
  slug: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("slug", slug)
    .single();

  if (error) {
    return fail(error, "Event not found.");
  }

  return ok(data);
}

/**
 * Fetches a single event by UUID.
 *
 * @access Public (`status = 'published'`) | Staff (all statuses)
 * @param eventId - Event UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Matching `EventRow`.
 */
export async function getEventById(
  eventId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .eq("id", eventId)
    .single();

  if (error) {
    return fail(error, "Event not found.");
  }

  return ok(data);
}

/**
 * Lists all events across all statuses (including drafts, cancelled, and completed).
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param filters - Optional status, category, search, and limit filters.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EventRow`.
 */
export async function getAllEvents(
  filters: AdminEventFilters = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("events")
    .select("*")
    .order("starts_at", { ascending: false });

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.category) {
    query = query.eq("category", filters.category);
  }
  if (filters.upcomingOnly) {
    query = query.gte("starts_at", new Date().toISOString());
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    query = query.or(`title.ilike.%${q}%,slug.ilike.%${q}%,location.ilike.%${q}%`);
  }
  if (filters.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load events.");
  }

  return ok(data ?? []);
}

/**
 * Creates a new event.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param payload - Event fields (`title`, `slug`, `starts_at` required).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `EventRow`.
 */
export async function createEvent(
  payload: CreateEventPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("events")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create event.");
  }

  return ok(data);
}

/**
 * Updates an existing event.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param eventId - Event UUID.
 * @param updates - Partial event fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `EventRow`.
 */
export async function updateEvent(
  eventId: string,
  updates: UpdateEventPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRow>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("events")
    .update(updates)
    .eq("id", eventId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update event.");
  }

  return ok(data);
}

/**
 * Permanently deletes an event.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param eventId - Event UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteEvent(
  eventId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.from("events").delete().eq("id", eventId);

  if (error) {
    return fail(error, "Failed to delete event.");
  }

  return ok(true);
}

/**
 * Registers the signed-in user for a published, open event.
 * Enforces column-level INSERT grants (`event_id`, `user_id`, `status`) and
 * triggers capacity validation, attendance row seeding, and a confirmation notification.
 *
 * @access Authenticated
 * @param eventId - Target published event UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `EventRegistration`.
 */
export async function registerForEvent(
  eventId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRegistration>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { data, error } = await supabase
    .from("event_registrations")
    .insert({
      event_id: eventId,
      user_id: authRes.data,
      status: "registered",
    })
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to register for this event.");
  }

  return ok(data);
}

/**
 * Cancels (deletes) the signed-in user's own registration for an event.
 * Blocked by RLS once the user has been checked in (`attended = true`).
 *
 * @access Authenticated (own registration, before attendance check-in)
 * @param registrationId - Registration UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function cancelMyEventRegistration(
  registrationId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { error } = await supabase
    .from("event_registrations")
    .delete()
    .eq("id", registrationId)
    .eq("user_id", authRes.data);

  if (error) {
    return fail(error, "Failed to cancel registration.");
  }

  return ok(true);
}

/**
 * Lists the signed-in user's event registrations along with event details and attendance status.
 *
 * @access Authenticated
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `MyEventRegistrationItem`.
 */
export async function getMyEventRegistrations(
  client?: TypedSupabaseClient
): Promise<ServiceResult<MyEventRegistrationItem[]>> {
  const supabase = resolveClient(client);
  const authRes = await requireAuthUserId(supabase);
  if (authRes.error) return authRes;

  const { data, error } = await supabase
    .from("event_registrations")
    .select("*, events(*), event_attendance(*)")
    .eq("user_id", authRes.data)
    .order("registered_at", { ascending: false });

  if (error) {
    return fail(error, "Failed to load your event registrations.");
  }

  return ok((data ?? []) as MyEventRegistrationItem[]);
}

/**
 * Checks whether the signed-in user owns a specific registration via the `owns_registration` RPC.
 *
 * @access Authenticated
 * @param registrationId - Registration UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` if the registration belongs to the current user.
 */
export async function ownsRegistration(
  registrationId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<boolean>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase.rpc("owns_registration", {
    p_reg: registrationId,
  });

  if (error) {
    return fail(error, "Failed to verify registration ownership.");
  }

  return ok(Boolean(data));
}

/**
 * Lists all attendee registrations (with profile and check-in status) for a given event.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param eventId - Event UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EventRegistrationWithAttendee`.
 */
export async function getEventRegistrations(
  eventId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRegistrationWithAttendee[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("event_registrations")
    .select(
      "*, profiles(id, full_name, email, phone, university, faculty, avatar_url), event_attendance(*)"
    )
    .eq("event_id", eventId)
    .order("registered_at", { ascending: true });

  if (error) {
    return fail(error, "Failed to load event registrations.");
  }

  return ok((data ?? []) as EventRegistrationWithAttendee[]);
}

/**
 * Updates a registration's status (`registered | cancelled | waitlisted`).
 * Only updates the `status` column to respect column-level UPDATE privileges.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param registrationId - Registration UUID.
 * @param status - New `RegistrationStatus`.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `EventRegistration`.
 */
export async function updateRegistrationStatus(
  registrationId: string,
  status: RegistrationStatus,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventRegistration>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("event_registrations")
    .update({ status })
    .eq("id", registrationId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update registration status.");
  }

  return ok(data);
}

/**
 * Removes an attendee registration as staff.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param registrationId - Registration UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteEventRegistration(
  registrationId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("event_registrations")
    .delete()
    .eq("id", registrationId);

  if (error) {
    return fail(error, "Failed to delete registration.");
  }

  return ok(true);
}

/**
 * Marks or unmarks attendance for a registration.
 * Respects column-level grants (updates only `attended`; inserts `(registration_id, attended)`
 * only if no attendance row exists yet). Trigger automatically stamps `checked_in_at` and `checked_in_by`.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param registrationId - Registration UUID.
 * @param attended - Whether the attendee checked in.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated or created `EventAttendance`.
 */
export async function markEventAttendance(
  registrationId: string,
  attended: boolean,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventAttendance>> {
  const supabase = resolveClient(client);

  const { data: updatedRows, error: updateError } = await supabase
    .from("event_attendance")
    .update({ attended })
    .eq("registration_id", registrationId)
    .select();

  if (updateError) {
    return fail(updateError, "Failed to update attendance.");
  }

  if (updatedRows && updatedRows.length > 0) {
    return ok(updatedRows[0]);
  }

  const { data: inserted, error: insertError } = await supabase
    .from("event_attendance")
    .insert({ registration_id: registrationId, attended })
    .select()
    .single();

  if (insertError) {
    return fail(insertError, "Failed to record attendance.");
  }

  return ok(inserted);
}

/**
 * Reads aggregated registration, attendance, and certificate counts from the
 * `event_admin_stats` view (`security_invoker=true`).
 *
 * @access Staff (`hr`, `admin`, `super_admin`) — authenticated users only see counts over their own RLS-visible rows
 * @param eventId - Optional event UUID to filter to a single event.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `EventAdminStats`.
 */
export async function getEventAdminStats(
  eventId?: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<EventAdminStats[]>> {
  const supabase = resolveClient(client);
  let query = supabase.from("event_admin_stats").select("*");

  if (eventId) {
    query = query.eq("event_id", eventId);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load event statistics.");
  }

  return ok(data ?? []);
}

