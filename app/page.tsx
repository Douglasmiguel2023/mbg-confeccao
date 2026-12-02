import type { Metadata, Viewport } from "next";
import { getManifest } from "@/lib/manifest";
import MbgPage from "@/components/MbgPage";

export const metadata: Metadata = {
  title: "MBG — Moda Feminina • Fabricação Própria",
  description:
    "MBG — Moda feminina, tendências e fabricação própria. Atacado & Varejo no Brás – SP.",
  metadataBase: new URL("https://mbg-confeccao.vercel.app/"),
  openGraph: {
    type: "website",
    title: "MBG — Moda Feminina • Fabricação Própria",
    description:
      "Tendências e fabricação própria. Atacado & Varejo no Brás – SP.",
    url: "https://mbg-confeccao.vercel.app/",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MBG — Moda Feminina • Fabricação Própria",
    description:
      "Tendências e fabricação própria. Atacado & Varejo no Brás – SP.",
    images: ["/og-image.jpg"],
  },
  icons: { icon: "data:," },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export const dynamic = "force-dynamic";

export default async function Page() {
  const manifest = await getManifest();
  return <MbgPage manifest={manifest} />;
}
