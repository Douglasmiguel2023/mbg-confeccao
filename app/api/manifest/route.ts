import { NextResponse } from "next/server";
import { getManifest } from "@/lib/manifest";

export const dynamic = "force-dynamic";

/** PUBLIC — no auth. The public page reads the manifest from here. */
export async function GET() {
  const manifest = await getManifest();
  return NextResponse.json(manifest, {
    headers: {
      "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
    },
  });
}
