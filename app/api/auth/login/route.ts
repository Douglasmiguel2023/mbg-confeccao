import { NextResponse } from "next/server";
import { createSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const password =
    body && typeof body === "object" && "password" in body
      ? (body as Record<string, unknown>).password
      : undefined;
  if (typeof password !== "string" || !verifyPassword(password)) {
    return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });
  }
  await createSessionCookie();
  return NextResponse.json({ ok: true });
}
