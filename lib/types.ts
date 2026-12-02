/**
 * Manifest contract — DO NOT change these shapes.
 * The public page (components/MbgPage.tsx + app/page.tsx, built by a
 * parallel agent) reads exactly this structure via GET /api/manifest
 * or via lib/manifest.ts getManifest().
 */
export interface MediaItem {
  url: string;
  alt?: string;
  label?: string;
}

export interface Manifest {
  /** Single video URL, used in the loader AND in the arch. */
  video: string;
  /** Top carousel — max 5. */
  carrosselTop: MediaItem[];
  /** Bottom carousel — max 5. */
  carrosselBottom: MediaItem[];
  /** Fan carousel (leque) — max 7. `label` is the caption shown on the
   *  card (e.g. "Vestido mais vendido"); `alt` is the image alt text. */
  leque: MediaItem[];
}
