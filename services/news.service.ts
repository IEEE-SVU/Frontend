import {
  fail,
  ok,
  resolveClient,
  type ServiceResult,
  type TypedSupabaseClient,
} from "@/lib/supabase";
import type {
  NewsPost,
  NewsStatus,
  TablesInsert,
  TablesUpdate,
} from "@/types/database.types";

export interface PublicNewsOptions {
  includeArchived?: boolean;
  limit?: number;
  offset?: number;
}

export interface AdminNewsFilters {
  status?: NewsStatus;
  search?: string;
}

export type CreateNewsPostPayload = Omit<
  TablesInsert<"news_posts">,
  "id" | "created_at" | "updated_at" | "author_id"
>;

export type UpdateNewsPostPayload = Omit<
  TablesUpdate<"news_posts">,
  "id" | "created_at" | "updated_at" | "author_id"
>;

/**
 * Fetches published news posts ordered newest first.
 * RLS enforces that only `published` / `archived` posts with `published_at <= now()` are returned publicly.
 *
 * @access Public
 * @param options - Optional pagination and archive inclusion flags.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `NewsPost`.
 */
export async function getPublishedNews(
  options: PublicNewsOptions = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<NewsPost[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("news_posts")
    .select("*")
    .order("published_at", { ascending: false, nullsFirst: false });

  if (options.includeArchived) {
    query = query.in("status", ["published", "archived"]);
  } else {
    query = query.eq("status", "published");
  }

  if (typeof options.offset === "number" && typeof options.limit === "number") {
    query = query.range(options.offset, options.offset + options.limit - 1);
  } else if (typeof options.limit === "number") {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load news posts.");
  }

  return ok(data ?? []);
}

/**
 * Fetches a single news post by UUID.
 *
 * @access Public (published/archived) | Admin (any status including drafts)
 * @param postId - News post UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Matching `NewsPost`.
 */
export async function getNewsPostById(
  postId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<NewsPost>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("news_posts")
    .select("*")
    .eq("id", postId)
    .single();

  if (error) {
    return fail(error, "News post not found.");
  }

  return ok(data);
}

/**
 * Lists all news posts (including drafts and scheduled articles) for editorial management.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param filters - Optional status and search query filters.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Array of `NewsPost`.
 */
export async function getAllNewsPosts(
  filters: AdminNewsFilters = {},
  client?: TypedSupabaseClient
): Promise<ServiceResult<NewsPost[]>> {
  const supabase = resolveClient(client);
  let query = supabase
    .from("news_posts")
    .select("*")
    .order("created_at", { ascending: false });

  if (filters.status) {
    query = query.eq("status", filters.status);
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    query = query.or(`title.ilike.%${q}%,content.ilike.%${q}%`);
  }

  const { data, error } = await query;

  if (error) {
    return fail(error, "Failed to load news posts.");
  }

  return ok(data ?? []);
}

/**
 * Creates a new news post. If `status` is not `'draft'` and `published_at` is omitted,
 * the `set_published_at` trigger automatically stamps `published_at = now()`.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param payload - News post fields (`title`, `content` required).
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Created `NewsPost`.
 */
export async function createNewsPost(
  payload: CreateNewsPostPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<NewsPost>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("news_posts")
    .insert(payload)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to create news post.");
  }

  return ok(data);
}

/**
 * Updates an existing news post.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param postId - News post UUID.
 * @param updates - Partial fields to update.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns Updated `NewsPost`.
 */
export async function updateNewsPost(
  postId: string,
  updates: UpdateNewsPostPayload,
  client?: TypedSupabaseClient
): Promise<ServiceResult<NewsPost>> {
  const supabase = resolveClient(client);
  const { data, error } = await supabase
    .from("news_posts")
    .update(updates)
    .eq("id", postId)
    .select()
    .single();

  if (error) {
    return fail(error, "Failed to update news post.");
  }

  return ok(data);
}

/**
 * Permanently deletes a news post.
 *
 * @access Admin (`admin`, `super_admin`)
 * @param postId - News post UUID.
 * @param client - Optional Supabase client (defaults to browser client).
 * @returns `true` on success.
 */
export async function deleteNewsPost(
  postId: string,
  client?: TypedSupabaseClient
): Promise<ServiceResult<true>> {
  const supabase = resolveClient(client);
  const { error } = await supabase.from("news_posts").delete().eq("id", postId);

  if (error) {
    return fail(error, "Failed to delete news post.");
  }

  return ok(true);
}

