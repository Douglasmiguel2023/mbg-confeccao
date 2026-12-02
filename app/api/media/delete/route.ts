import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isAuthenticated } from "@/lib/auth";
import { getManifest, saveManifest } from "@/lib/manifest";
import { deleteFile } from "@/lib/storage";

/**
 * AUTH required. JSON { kind, index }.
 * Removes the item from the list (video can only be replaced, never
 * deleted — returns 400). Returns the updated manifest.
 */
export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }

  let body: unknown = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }
  const o = (body ?? {}) as Record<string, unknown>;
  const kind = o.kind;
  const index = o.index;

  if (kind === "video") {
    return NextResponse.json(
      { error: "O vídeo só pode ser substituído, nunca apagado" },
      { status: 400 },
    );
  }
  if (kind !== "carrosselTop" && kind !== "carrosselBottom" && kind !== "leque") {
    return NextResponse.json({ error: "kind inválido" }, { status: 400 });
  }
  if (!Number.isInteger(index)) {
    return NextResponse.json({ error: "index inválido" }, { status: 400 });
  }

  const manifest = await getManifest();
  const list = manifest[kind];
  if ((index as number) < 0 || (index as number) >= list.length) {
    return NextResponse.json({ error: "index fora da lista" }, { status: 400 });
  }
  const [removed] = list.splice(index as number, 1);
  await saveManifest(manifest);
  if (removed) await deleteFile(removed.url);

  revalidatePath("/");
  return NextResponse.json(manifest);
}
