import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthenticated } from "@/lib/auth";
import { getManifest, saveManifest } from "@/lib/manifest";
import { deleteFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

/**
 * Point the manifest video at an already-uploaded Blob URL.
 *
 * The video upload itself goes straight from the browser to Blob
 * (client upload, /api/media/upload-token). The Blob "upload completed"
 * server callback that was supposed to update the manifest afterwards
 * proved unreliable — on 2026-12-03 the panel showed "Salvo!" twice
 * while the manifest kept the old video. So the admin now updates the
 * manifest itself, right after the upload resolves, with the blob URL
 * the upload call returns. Deterministic, and a failure here is visible
 * to the user instead of a false "saved".
 */
export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  let url: unknown;
  try {
    url = (await req.json()).url;
  } catch {
    return NextResponse.json({ error: "Requisição inválida." }, { status: 400 });
  }
  if (
    typeof url !== "string" ||
    !url.startsWith("https://") ||
    !url.includes(".public.blob.vercel-storage.com/mbg/")
  ) {
    return NextResponse.json({ error: "URL de vídeo inválida." }, { status: 400 });
  }
  const manifest = await getManifest();
  const old = manifest.video;
  manifest.video = url;
  await saveManifest(manifest);
  if (old && old !== url) await deleteFile(old);
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
