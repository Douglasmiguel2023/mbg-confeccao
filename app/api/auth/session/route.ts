import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";

/**
 * Lets /admin know whether the visitor already has a valid session
 * cookie, so a returning admin skips the login form. Not a secret:
 * it only answers true/false.
 */
export async function GET() {
  return NextResponse.json({ authenticated: await isAuthenticated() });
}
