import type { Metadata } from "next";
import { Figtree, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// Render.com uses Roobert (display), Inter / PP Neue Montreal (body), and JetBrains Mono (code).
// Figtree is the closest open geometric match to Roobert, paired with Inter and JetBrains Mono.
const figtree = Figtree({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-roobert-fallback",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "Agentic AI Studio — Enterprise ADLC Reference Platform",
  description:
    "Five transferable enterprise agentic AI systems + Master Consultant Agent built on MCP v2, SQLite BM25 RBAC retrieval, live web search, HITL gates, and live evals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
