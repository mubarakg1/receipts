import "@fontsource/big-shoulders-display/latin-800";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/archivo/latin-400";
import "@fontsource/archivo/latin-600";
import "@fontsource/archivo/latin-700";
import "./globals.css";
import type { Metadata, Viewport } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://onchainreceipts.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Receipts 2026: your onchain year in review",
  description:
    "Paste your wallets and watch your 2026 onchain: every chain, every mint, every dollar of gas, and your onchain personality.",
  openGraph: {
    title: "Receipts 2026",
    description: "Your onchain year in review. The chain keeps receipts.",
    url: SITE,
  },
  twitter: { card: "summary_large_image", creator: "@callmeveteran_" },
};

export const viewport: Viewport = { themeColor: "#2b2be8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
