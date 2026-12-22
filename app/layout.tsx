import "@/app/globals.css";
import type { Metadata, Viewport } from "next";
import { Forum, Jost } from "next/font/google";
import { themeBootScript } from "@/lib/tema";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const forum = Forum({ subsets: ["latin"], weight: "400", variable: "--font-forum", display: "swap" });

export const metadata: Metadata = {
  title: "Julia Ronsoni Bolos",
  description: "Gestão de estoque, compras, financeiro e DRE do negócio.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#552c10",
  viewportFit: "cover", // a barra de baixo respeita o traço do iPhone (safe-area no CSS)
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${jost.variable} ${forum.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
