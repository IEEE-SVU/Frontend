import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { exchangeAuthCode, verifyEmailToken } from "@/services/auth.service";

const VALID_EMAIL_OTP_TYPES: ReadonlySet<EmailOtpType> = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function getSafeRedirectPath(rawNext: string | null, fallback: string): string {
  if (!rawNext) return fallback;
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) {
    return fallback;
  }
  return rawNext;
}

/**
 * Supabase Auth callback for email confirmation and password recovery links.
 * Supports both:
 * - Cross-device token links: `/auth/confirm?token_hash=...&type=email&next=/`
 * - PKCE code links: `/auth/confirm?code=...&next=/`
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const rawNext = searchParams.get("next");

  const isRecovery = rawType === "recovery";
  const defaultNext = isRecovery ? "/reset-password?recovery=1" : "/";
  const safeNext = getSafeRedirectPath(rawNext, defaultNext);

  const supabase = await createServerSupabaseClient();

  if (
    tokenHash &&
    rawType &&
    VALID_EMAIL_OTP_TYPES.has(rawType as EmailOtpType)
  ) {
    const { error } = await verifyEmailToken(
      tokenHash,
      rawType as EmailOtpType,
      supabase
    );
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  } else if (code) {
    const { error } = await exchangeAuthCode(code, supabase);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=confirmation_failed`);
}

