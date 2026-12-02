import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

/**
 * Storage abstraction with two backends, chosen by env:
 * - Production: Vercel Blob when BLOB_READ_WRITE_TOKEN is set
 *   (files under the `mbg/` prefix, public access).
 * - Local dev fallback: files under data/uploads/, served on demand by
 *   GET /api/media/file/<name> (see app/api/media/file/[...name]/route.ts).
 *   They must NOT live in public/media/: `next start` snapshots public/
 *   at boot, so files added there after boot 404 until a restart.
 *
 * Photos are sharp-resized to max 1600 px, JPEG quality 82 (same as
 * Galvão). Videos are stored as-is.
 */

const BLOB_PREFIX = "mbg/";
/** Local dev uploads dir — served by the /api/media/file route handler. */
export const LOCAL_UPLOADS_DIR = path.join(process.cwd(), "data", "uploads");
/** Legacy local dir (pre-route-handler uploads) — delete-only. */
const LEGACY_LOCAL_DIR = path.join(process.cwd(), "public", "media");

function hasBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function sanitise(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? "file";
  const clean = base.replace(/[^a-zA-Z0-9._-]/g, "-").toLowerCase();
  return clean || "file";
}

/** Resize a photo to max 1600 px (fit inside), JPEG quality 82. */
async function processImage(buffer: Buffer): Promise<{ buffer: Buffer; contentType: string }> {
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82 })
      .toBuffer();
    return { buffer: out, contentType: "image/jpeg" };
  } catch {
    // If sharp fails, store the original bytes rather than failing the upload.
    return { buffer, contentType: "image/jpeg" };
  }
}

/** Store a file and return its public URL. */
export async function uploadFile(buffer: Buffer, filename: string, contentType: string): Promise<string> {
  const safe = sanitise(filename);
  const name = `${randomUUID()}-${safe}`;
  const isImage = contentType.startsWith("image/");
  const { buffer: finalBuffer, contentType: finalType } = isImage
    ? await processImage(buffer)
    : { buffer, contentType };

  if (hasBlob()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`${BLOB_PREFIX}${name}`, finalBuffer, {
      access: "public",
      contentType: finalType,
    });
    return blob.url;
  }

  await mkdir(LOCAL_UPLOADS_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_UPLOADS_DIR, name), finalBuffer);
  return `/api/media/file/${name}`;
}

/**
 * Best-effort delete. Never throws (a missing file must not fail an
 * admin action). Seed media under /media/seed/ is NEVER deleted — it is
 * the fallback the public page renders from until the admin re-uploads
 * everything to Blob in production.
 */
export async function deleteFile(url: string): Promise<void> {
  try {
    if (!url) return;
    if (url.includes("/media/seed/")) return;
    if (url.startsWith("http")) {
      if (hasBlob()) {
        const { del } = await import("@vercel/blob");
        await del(url);
      }
      return;
    }
    if (url.startsWith("/api/media/file/")) {
      const rel = url.slice("/api/media/file/".length);
      const filePath = path.resolve(LOCAL_UPLOADS_DIR, rel);
      // Stay inside data/uploads/ (defence against crafted paths).
      if (!filePath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) return;
      await unlink(filePath);
      return;
    }
    if (url.startsWith("/media/")) {
      const rel = url.slice("/media/".length);
      const filePath = path.resolve(LEGACY_LOCAL_DIR, rel);
      // Stay inside public/media/ (defence against crafted paths).
      if (!filePath.startsWith(LEGACY_LOCAL_DIR + path.sep)) return;
      await unlink(filePath);
    }
  } catch {
    // Best-effort only.
  }
}
