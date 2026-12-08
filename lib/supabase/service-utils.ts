import type { AuthError, PostgrestError } from "@supabase/supabase-js";
import { createClient, type TypedSupabaseClient } from "./client";

/**
 * Normalized error shape returned by every service function.
 */
export interface ServiceError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
  status?: number;
}

/**
 * Standardized discriminated union returned by all service functions.
 * Check `if (error)` before reading `data`.
 */
export type ServiceResult<T> =
  | { data: T; error: null }
  | { data: null; error: ServiceError };

function isPostgrestError(err: unknown): err is PostgrestError {
  return (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    "details" in err &&
    "hint" in err &&
    "code" in err
  );
}

function isAuthError(err: unknown): err is AuthError {
  return (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    "status" in err
  );
}

/**
 * Converts a Supabase PostgREST, Auth, Storage, or unknown error into a
 * consistent `ServiceError`.
 */
export function toServiceError(
  err: unknown,
  fallbackMessage = "An unexpected error occurred."
): ServiceError {
  if (isPostgrestError(err)) {
    return {
      message: err.message || fallbackMessage,
      code: err.code || undefined,
      details: err.details || undefined,
      hint: err.hint || undefined,
    };
  }

  if (isAuthError(err)) {
    return {
      message: err.message || fallbackMessage,
      code: err.code || undefined,
      status: err.status,
    };
  }

  if (err instanceof Error) {
    return { message: err.message || fallbackMessage };
  }

  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = String((err as { message: unknown }).message);
    return { message: msg || fallbackMessage };
  }

  return { message: fallbackMessage };
}

/** Wraps a successful payload in a `ServiceResult<T>`. */
export function ok<T>(data: T): ServiceResult<T> {
  return { data, error: null };
}

/** Wraps an error in a `ServiceResult<T>`. */
export function fail<T = never>(
  err: unknown,
  fallbackMessage?: string
): ServiceResult<T> {
  return { data: null, error: toServiceError(err, fallbackMessage) };
}

/**
 * Uses an explicitly provided Supabase client (e.g. from a Server Component),
 * or falls back to the default browser client.
 */
export function resolveClient(
  client?: TypedSupabaseClient
): TypedSupabaseClient {
  return client ?? createClient();
}

/**
 * Resolves the currently authenticated user's UUID or returns a standardized
 * unauthorized error.
 */
export async function requireAuthUserId(
  supabase: TypedSupabaseClient
): Promise<ServiceResult<string>> {
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    return fail(error, "Unable to verify current session.");
  }
  if (!data.user) {
    return {
      data: null,
      error: {
        message: "You must be signed in to perform this action.",
        code: "UNAUTHORIZED",
        status: 401,
      },
    };
  }
  return ok(data.user.id);
}

