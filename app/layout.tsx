import type { Metadata } from "next";
import { Bodoni_Moda, EB_Garamond, Metrophobic } from "next/font/google";
import "./globals.css";

const display = Bodoni_Moda({ subsets: ["latin"], weight: ["400"], variable: "--font-display" });
const prose = EB_Garamond({ subsets: ["latin"], weight: ["400"], variable: "--font-prose" });
const label = Metrophobic({ subsets: ["latin"], weight: ["400"], variable: "--font-label" });

export const metadata: Metadata = {
  title: "AHAVA",
  description: "Todo infinito começa num ponto.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${display.variable} ${prose.variable} ${label.variable}`}
      style={{ background: "#fff" }}
    >
      <body style={{ margin: 0, background: "#fff", color: "#2b2927" }}>{children}</body>
    </html>
  );
}