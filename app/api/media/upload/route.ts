import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthenticated } from "@/lib/auth";
import { getManifest, saveManifest } from "@/lib/manifest";
import { deleteFile, uploadFile } from "@/lib/storage";
import type { Manifest } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB

const LIST_LIMITS = {
  carrosselTop: 5,
  carrosselBottom: 5,
  leque: 7,
} as const;

type ListKind = keyof typeof LIST_LIMITS;

function isListKind(k: unknown): k is ListKind {
  return k === "carrosselTop" || k === "carrosselBottom" || k === "leque";
}

const VIDEO_EXTS = [".mp4", ".mov", ".webm", ".m4v"];
const IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"];

function hasExt(name: string, exts: string[]): boolean {
  const lower = name.toLowerCase();
  return exts.some((e) => lower.endsWith(e));
}

/**
 * AUTH required. multipart/form-data:
 * - kind: 'video' | 'carrosselTop' | 'carrosselBottom' | 'leque'
 * - slot: optional index (replace that slot; omit to append)
 * - file: the uploaded file
 *
 * kind=video replaces manifest.video (one file only).
 * Lists append when slot is omitted and the list is not full, or
 * replace at slot. A full list rejects with 400.
 * All validations run BEFORE the file is stored, so a rejected request
 * never leaves an orphan file behind.
 * Returns the updated manifest.
 */
export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Formulário inválido" }, { status: 400 });
  }

  const kind = form.get("kind");
  const file = form.get("file");
  const slotRaw = form.get("slot");

  if (kind !== "video" && !isListKind(kind)) {
    return NextResponse.json({ error: "kind inválido" }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });
  }

  const isVideo = kind === "video";
  const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_PHOTO_BYTES;
  // Size first: an oversized file is a 413 even if its MIME type is odd.
  if (file.size > maxBytes) {
    return NextResponse.json(
      { error: isVideo ? "Vídeo maior que 20 MB" : "Foto maior que 10 MB" },
      { status: 413 },
    );
  }
  // MIME type, with a filename-extension fallback (some clients send
  // application/octet-stream for .mp4/.jpg).
  const looksRight = isVideo
    ? file.type.startsWith("video/") || hasExt(file.name, VIDEO_EXTS)
    : file.type.startsWith("image/") || hasExt(file.name, IMAGE_EXTS);
  if (!looksRight) {
    return NextResponse.json(
      { error: isVideo ? "O vídeo precisa ser um arquivo de vídeo" : "A foto precisa ser uma imagem" },
      { status: 400 },
    );
  }

  const manifest: Manifest = await getManifest();

  // Validate slot / capacity BEFORE storing the file.
  let slot: number | null = null;
  if (!isVideo) {
    const list = manifest[kind];
    const max = LIST_LIMITS[kind];
    slot = slotRaw !== null && slotRaw !== "" ? Number(slotRaw) : null;
    if (slot !== null) {
      if (!Number.isInteger(slot) || slot < 0 || slot >= list.length) {
        return NextResponse.json({ error: "slot inválido" }, { status: 400 });
      }
    } else if (list.length >= max) {
      return NextResponse.json({ error: `Lista cheia (máx. ${max})` }, { status: 400 });
    }
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const url = await uploadFile(
    buffer,
    file.name || (isVideo ? "video.mp4" : "foto.jpg"),
    file.type ||
      (isVideo ? "video/mp4" : hasExt(file.name, [".png"]) ? "image/png" : "image/jpeg"),
  );

  if (isVideo) {
    const old = manifest.video;
    manifest.video = url;
    await saveManifest(manifest);
    if (old && old !== url) await deleteFile(old);
  } else {
    const list = manifest[kind as ListKind];
    if (slot !== null) {
      const old = list[slot];
      // Keep the previous alt/label on replace (the admin only swaps the image).
      list[slot] = { url, ...(old?.alt ? { alt: old.alt } : {}), ...(old?.label ? { label: old.label } : {}) };
      await saveManifest(manifest);
      if (old && old.url !== url) await deleteFile(old.url);
    } else {
      list.push({ url });
      await saveManifest(manifest);
    }
  }

  revalidatePath("/");
  return NextResponse.json(manifest);
}
