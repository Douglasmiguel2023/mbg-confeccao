import type { Metadata } from "next";

/** Empty icon (same `data:,` as the source page) at the layout level so
    every route — including /admin — has it and no /favicon.ico 404 is
    requested. Does not change the public page's appearance. */
export const metadata: Metadata = {
  icons: { icon: "data:," },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      {/* No inline body style: the public page (components/MbgPage.tsx) ships
          the source page's stylesheet verbatim, including body{margin:0;
          background:#2D302F; font-family:Inter...}. An inline style here
          would override it. */}
      <body>{children}</body>
    </html>
  );
}
