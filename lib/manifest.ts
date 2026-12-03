import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { Manifest, MediaItem } from "./types";

/**
 * Manifest read/write.
 * - Production (BLOB_READ_WRITE_TOKEN set): manifest.json in Vercel Blob
 *   (read via list()+fetch, written via put() with addRandomSuffix:false).
 * - Local dev: data/manifest.json on disk.
 *
 * NOTE: the seed URLs below point at /media/seed/... files shipped with
 * the repo. In production these seed files are uploaded to Blob once via
 * the admin panel and the Blob manifest replaces them — the public page
 * keeps working from the seed until then.
 */

const LOCAL_PATH = path.join(process.cwd(), "data", "manifest.json");

/** Seed manifest — the current live media (see research.md §3). */
export const DEFAULT_MANIFEST: Manifest = {
  video: "/media/seed/video.mp4",
  carrosselTop: [
    { url: "/media/seed/carrossel-top-1.jpg", alt: "Modelo MBG de vestido frente única rosa" },
    { url: "/media/seed/carrossel-top-2.jpg", alt: "Modelo MBG de vestido frente única amarelo" },
    { url: "/media/seed/carrossel-top-3.jpg", alt: "Modelo MBG de vestido frente única verde-menta" },
    { url: "/media/seed/carrossel-top-4.jpg", alt: "Modelo MBG de vestido frente única azul" },
    { url: "/media/seed/carrossel-top-5.jpg", alt: "Modelo MBG de vestido frente única preto" },
  ],
  carrosselBottom: [
    { url: "/media/seed/carrossel-bottom-1.jpg", alt: "Peça da coleção MBG" },
    { url: "/media/seed/carrossel-bottom-2.jpg", alt: "Modelo vestindo MBG" },
    { url: "/media/seed/carrossel-bottom-3.jpg", alt: "Detalhe de look MBG" },
    { url: "/media/seed/carrossel-bottom-4.jpg", alt: "Novidade MBG" },
    { url: "/media/seed/carrossel-bottom-5.jpg", alt: "Look completo MBG" },
  ],
  leque: [
    { url: "/media/seed/leque-1.jpg", alt: "Conjunto calça MBG", label: "Conjunto calça" },
    { url: "/media/seed/leque-2.jpg", alt: "Camisa lã batida MBG", label: "Camisa lã batida" },
    { url: "/media/seed/leque-3.jpg", alt: "Macaquinho MBG", label: "Macaquinho" },
    { url: "/media/seed/leque-4.jpg", alt: "Macacão MBG", label: "Macacão" },
    { url: "/media/seed/leque-5.jpg", alt: "Vestido midi MBG", label: "Vestido midi" },
    { url: "/media/seed/leque-6.jpg", alt: "Vestido mais vendido MBG", label: "Vestido mais vendido" },
    { url: "/media/seed/leque-7.jpg", alt: "Vestido longo MBG", label: "Vestido longo" },
  ],
};

function hasBlob(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function asItem(v: unknown): MediaItem | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (typeof o.url !== "string" || !o.url) return null;
  const item: MediaItem = { url: o.url };
  if (typeof o.alt === "string") item.alt = o.alt;
  if (typeof o.label === "string") item.label = o.label;
  return item;
}

function asList(v: unknown): MediaItem[] {
  if (!Array.isArray(v)) return [];
  return v.map(asItem).filter((x): x is MediaItem => x !== null);
}

/** Coerce unknown input into the Manifest contract (never throws). */
export function normalizeManifest(v: unknown): Manifest {
  if (!v || typeof v !== "object") return structuredClone(DEFAULT_MANIFEST);
  const o = v as Record<string, unknown>;
  return {
    video: typeof o.video === "string" ? o.video : DEFAULT_MANIFEST.video,
    carrosselTop: asList(o.carrosselTop),
    carrosselBottom: asList(o.carrosselBottom),
    leque: asList(o.leque),
  };
}

export async function getManifest(): Promise<Manifest> {
  if (hasBlob()) {
    try {
      const { list } = await import("@vercel/blob");
      const { blobs } = await list({ prefix: "manifest.json" });
      const found = blobs.find((b) => b.pathname === "manifest.json");
      if (found) {
        const res = await fetch(found.url, { cache: "no-store" });
        if (res.ok) return normalizeManifest(await res.json());
      }
    } catch {
      // Blob read failed — fall through to the seed manifest.
    }
    return structuredClone(DEFAULT_MANIFEST);
  }
  try {
    const raw = await readFile(LOCAL_PATH, "utf8");
    return normalizeManifest(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_MANIFEST);
  }
}

export async function saveManifest(m: Manifest): Promise<void> {
  const json = JSON.stringify(normalizeManifest(m), null, 2);
  if (hasBlob()) {
    const { put } = await import("@vercel/blob");
    await put("manifest.json", json, {
      access: "public",
      addRandomSuffix: false,
      // REQUIRED: server-side put() refuses to overwrite an existing
      // blob unless allowOverwrite is set. Without this, the FIRST
      // manifest write succeeds and EVERY later save fails with 409
      // "Blob already exists" — which is exactly what happened on
      // 2026-12-03: 8 uploads landed in Blob, the manifest stayed
      // frozen at the 09:29 HEVC version, and the video callback
      // failed silently while the panel still showed "Salvo!".
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }
  await mkdir(path.dirname(LOCAL_PATH), { recursive: true });
  await writeFile(LOCAL_PATH, json, "utf8");
}
