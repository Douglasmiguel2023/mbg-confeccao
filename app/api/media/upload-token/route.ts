import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { isAuthenticated } from "@/lib/auth";
import { getManifest, saveManifest } from "@/lib/manifest";
import { deleteFile } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];

/**
 * Client-upload endpoint for the VIDEO only.
 *
 * Why this exists: Vercel rejects request bodies over ~4.5 MB to a
 * serverless function (FUNCTION_PAYLOAD_TOO_LARGE), so a video sent
 * through /api/media/upload fails even though the app limit is 20 MB.
 * With client upload the file goes straight from the browser to Blob
 * storage — the function only mints a short-lived token and, once the
 * upload completes, points the manifest at the new video.
 *
 * Photos keep the old route: they are compressed in the browser to
 * ~1600 px JPEG first, so they stay well under the 4.5 MB cap.
 */
export async function POST(req: Request) {
  const body = (await req.json()) as HandleUploadBody;
  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async () => {
        if (!(await isAuthenticated())) {
          throw new Error("Não autorizado");
        }
        return {
          allowedContentTypes: VIDEO_TYPES,
          maximumSizeInBytes: MAX_VIDEO_BYTES,
          tokenPayload: JSON.stringify({ kind: "video" }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        const manifest = await getManifest();
        const old = manifest.video;
        manifest.video = blob.url;
        await saveManifest(manifest);
        if (old && old !== blob.url) await deleteFile(old);
        revalidatePath("/");
      },
    });
    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Falha no upload." },
      { status: 400 },
    );
  }
}
