import { readFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { LOCAL_UPLOADS_DIR } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Serves locally-uploaded media (dev fallback, no BLOB_READ_WRITE_TOKEN).
 *
 * `next start` snapshots public/ at boot, so files uploaded into
 * public/media/ after boot 404 until a restart. Uploads therefore live
 * in data/uploads/ (see lib/storage.ts) and are served here, on demand,
 * at /api/media/file/<name>.
 *
 * Public (no auth) — the URLs are unguessable (UUID-prefixed) and the
 * media is meant to be public on the page anyway. Seed files are NOT
 * served here; they stay in public/media/seed/ and keep their
 * /media/seed/... URLs.
 */

const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".m4v": "video/mp4",
};

/**
 * Sniff the real image type from magic bytes. Uploaded photos are
 * sharp-converted to JPEG but keep their original filename extension,
 * so the extension alone can lie (e.g. a .png name holding JPEG bytes).
 */
function sniffImageType(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  ) {
    return "image/png";
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string[] }> },
) {
  const { name } = await params;

  // Flat names only: exactly one segment, no "..", no absolute paths,
  // no subdirectories, no separators of either kind.
  if (!Array.isArray(name) || name.length !== 1) {
    return NextResponse.json({ error: "Nome inválido" }, { status: 400 });
  }
  const fileName = name[0];
  if (
    !fileName ||
    fileName === "." ||
    fileName === ".." ||
    fileName.includes("/") ||
    fileName.includes("\\") ||
    path.isAbsolute(fileName)
  ) {
    return NextResponse.json({ error: "Nome inválido" }, { status: 400 });
  }

  // Defence in depth: the resolved path must stay inside data/uploads/.
  const filePath = path.resolve(LOCAL_UPLOADS_DIR, fileName);
  if (!filePath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) {
    return NextResponse.json({ error: "Nome inválido" }, { status: 400 });
  }

  let buffer: Buffer;
  try {
    buffer = await readFile(filePath);
  } catch {
    return NextResponse.json({ error: "Arquivo não encontrado" }, { status: 404 });
  }

  const ext = path.extname(fileName).toLowerCase();
  const contentType =
    sniffImageType(buffer) ?? CONTENT_TYPES[ext] ?? "application/octet-stream";

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      // Filenames are UUID-prefixed, hence immutable.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
