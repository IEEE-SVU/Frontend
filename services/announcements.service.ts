import {
  fail,
  ok,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  AnnouncementAudience,
  AnnouncementRecipient,
  Committee,
  InternalAnnouncement,
  Member,
  Profile,
} from "@/types/database.types";

export interface AnnouncementWithMeta extends InternalAnnouncement {
  committees: Pick<Committee, "id" | "name"> | null;
  creator: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
}

export interface AnnouncementRecipientWithMember extends AnnouncementRecipient {
  members: Pick<Member, "id" | "full_name" | "email" | "committee_id"> | null;
}

export interface CreateAnnouncementPayload {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  /** Required when `audience === "committee"`; must be omitted/null otherwise. */
  committee_id?: string | null;
  /** Optional scheduled publish timestamp (defaults to `now()`). */
  published_at?: string | null;
  /** Optional member IDs to link immediately when `audience === "selected_members"`. */
  recipientMemberIds?: string[];
}

export interface UpdateAnnouncementPayload {
  title?: string;
  body?: string;
  audience?: AnnouncementAudience;
  committee_id?: string | null;
  published_at?: string | null;
}

/**
 * Lists internal announcements visible to the signed-in member.
 * RLS automatically returns published announcements matching `'all'`, the member's
 * committee, or `'selected_members'` (Staff see all announcements including drafts/scheduled).
 *
 * @access Member (`member`, `hr`, `admin`, `super_admin`)
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `AnnouncementWithMeta` ordered newest first.
 */
export async function getInternalAnnouncements(
  client?: TypedSupabaseClient
): Promise<ServiceResult<AnnouncementWithMeta[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("internal_announcements")
    .select(
      "*, committees(id, name), creator:profiles!fk_announcements_creator(id, full_name, avatar_url)"
    )
    .order("published_at", { ascending: false, nullsFirst: false });

  if (error) {
    return fail(error, "Failed to load internal announcements.");
  }

  return ok((data ?? []) as unknown as AnnouncementWithMeta[]);
}

/**
 * Creates a new internal announcement and optionally attaches target `announcement_recipients`
 * when `audience === 'selected_members'`. Automatically aligns `committee_id` with the
 * `chk_announcement_audience` check constraint.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param payload - Announcement content, audience, and optional recipients.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `InternalAnnouncement`.
 */
export async function createAnnouncement(
  payload: CreateAnnouncementPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<InternalAnnouncement>> {
  const supabase = resolveClient(client);

  const committeeId =
    payload.audience === "committee" ? (payload.committee_id ?? null) : null;

  if (payload.audience === "committee" && !committeeId) {
    return fail(
      new Error("committee_id is required when audience is 'committee'.")
    );
  }

  const { data, error } = await supabase
    .from("internal_announcements")
    .insert({
      title: payload.title,
      body: payload.body,
      audience: payload.audience,
      committee_id: committeeId,
      published_at: payload.published_at,
    })
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create announcement.");
  }

  if (
    payload.audience === "selected_members" &&
    payload.recipientMemberIds &&
    payload.recipientMemberIds.length > 0
  ) {
    const rows = payload.recipientMemberIds.map((memberId) => ({
      announcement_id: data.id,
      member_id: memberId,
    }));
    const { error: recError } = await supabase
      .from("announcement_recipients")
      .insert(rows);

    if (recError) {
      return fail(
        recError,
        "Announcement created, but failed to assign recipients."
      );
    }
  }

  return ok(data);
}

/**
 * Updates an existing internal announcement.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param announcementId - Announcement UUID.
 * @param updates - Partial fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `InternalAnnouncement`.
 */
export async function updateAnnouncement(
  announcementId: string,
  updates: UpdateAnnouncementPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<InternalAnnouncement>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("internal_announcements")
    .update(updates)
    .eq("id", announcementId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update announcement.");
  }

  return ok(data);
}

/**
 * Deletes an internal announcement.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param announcementId - Announcement UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteAnnouncement(
  announcementId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("internal_announcements")
    .delete()
    .eq("id", announcementId);

  if (error) {
    return fail(error, "Failed to delete announcement.");
  }

  return ok(true);
}

/**
 * Lists recipients assigned to a `'selected_members'` announcement.
 *
 * @access Member (own recipient row) | Staff (all recipients)
 * @param announcementId - Announcement UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `AnnouncementRecipientWithMember`.
 */
export async function getAnnouncementRecipients(
  announcementId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<AnnouncementRecipientWithMember[]>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("announcement_recipients")
    .select("*, members(id, full_name, email, committee_id)")
    .eq("announcement_id", announcementId);

  if (error) {
    return fail(error, "Failed to load announcement recipients.");
  }

  return ok((data ?? []) as unknown as AnnouncementRecipientWithMember[]);
}

/**
 * Assigns additional members to a `'selected_members'` announcement.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param announcementId - Announcement UUID.
 * @param memberIds - Member UUIDs to add.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Inserted `AnnouncementRecipient[]`.
 */
export async function addAnnouncementRecipients(
  announcementId: string,
  memberIds: string[],
  client?: TypedSupabaseClient
): Promise<ServiceResult<AnnouncementRecipient[]>> {
  if (memberIds.length === 0) return ok([]);

  const supabase = resolveClient(client);
  const rows = memberIds.map((memberId) => ({
    announcement_id: announcementId,
    member_id: memberId,
  }));

  const { data, error } = await supabase
    .from("announcement_recipients")
    .upsert(rows, { onConflict: "announcement_id,member_id" })
    .select();

  if (error) {
    return fail(error, "Failed to add announcement recipients.");
  }

  return ok(data ?? []);
}

/**
 * Removes a single member from an announcement's recipient list.
 *
 * @access Staff (`hr`, `admin`, `super_admin`)
 * @param announcementId - Announcement UUID.
 * @param memberId - Member UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function removeAnnouncementRecipient(
  announcementId: string,
  memberId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase
    .from("announcement_recipients")
    .delete()
    .eq("announcement_id", announcementId)
    .eq("member_id", memberId);

  if (error) {
    return fail(error, "Failed to remove announcement recipient.");
  }

  return ok(true);
}

