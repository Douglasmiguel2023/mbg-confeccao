import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

/** The cookie store type returned by next/headers cookies(). */
export type CookieStore = Awaited<ReturnType<typeof cookies>>;

/**
 * Password-only auth for the MBG admin panel.
 *
 * - The password is compared against process.env.ADMIN_PASSWORD with
 *   timingSafeEqual (over SHA-256 digests, so different lengths still
 *   compare safely). There is NO email/username anywhere.
 * - The session is an httpOnly cookie `mbg_admin` holding
 *   base64url(payload).base64url(HMAC-SHA256(payload, secret)), where
 *   secret = MBG_SESSION_SECRET, falling back to ADMIN_PASSWORD with a
 *   console warning if unset. The real password/secret are set by
 *   Douglas in Vercel — NEVER hardcode a real password here.
 */

export const SESSION_COOKIE_NAME = "mbg_admin";
const SESSION_MAX_AGE_SECONDS = 7 * 24 * 60 * 60; // 7 days
const SESSION_SUBJECT = "mbg-admin";

let warnedMissingSecret = false;

function getSecret(): string {
  const secret = process.env.MBG_SESSION_SECRET;
  if (secret) return secret;
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[mbg] MBG_SESSION_SECRET is not set — falling back to ADMIN_PASSWORD as the session signing secret. Set MBG_SESSION_SECRET in Vercel.",
    );
  }
  return process.env.ADMIN_PASSWORD ?? "";
}

/** Constant-time password check against ADMIN_PASSWORD. */
export function verifyPassword(candidate: string): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? "";
  if (!expected || typeof candidate !== "string") return false;
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function createSessionToken(): string {
  const payload = `${SESSION_SUBJECT}.${Date.now()}`;
  const sig = createHmac("sha256", getSecret()).update(payload).digest("base64url");
  return `${Buffer.from(payload, "utf8").toString("base64url")}.${sig}`;
}

/**
 * Verify the session cookie from a Next.js cookie store
 * (pass `await cookies()` from a route handler / server component).
 */
export function verifySession(cookieStore: CookieStore): boolean {
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return false;
  // Split at the LAST dot: the payload itself contains a dot.
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  let payload: string;
  try {
    payload = Buffer.from(encoded, "base64url").toString("utf8");
  } catch {
    return false;
  }
  const [subject, ts] = payload.split(".");
  if (subject !== SESSION_SUBJECT) return false;
  const issuedAt = Number(ts);
  if (!Number.isFinite(issuedAt)) return false;
  // Reject expired or future-dated tokens (cookie Max-Age is the other layer).
  if (Date.now() - issuedAt > SESSION_MAX_AGE_SECONDS * 1000) return false;
  if (issuedAt > Date.now() + 60_000) return false;
  const expected = createHmac("sha256", getSecret()).update(payload).digest("base64url");
  if (sig.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

/** Convenience: read the cookie store and verify the session. */
export async function isAuthenticated(): Promise<boolean> {
  return verifySession(await cookies());
}

/** Set the session cookie (call after a successful login). */
export async function createSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** Clear the session cookie (logout). */
export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}
