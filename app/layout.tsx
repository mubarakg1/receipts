import "@fontsource/big-shoulders-display/latin-800";
import "@fontsource/big-shoulders-display/latin-900";
import "@fontsource/archivo/latin-400";
import "@fontsource/archivo/latin-600";
import "@fontsource/archivo/latin-700";
import "./globals.css";
import type { Metadata, Viewport } from "next";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://flightlog.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Flight Log 2026: your year on X, logged",
  description:
    "Type your X handle and get your 2026 as a pilot's flight log: your rank, flights, air miles, co-pilots and highest altitude.",
  openGraph: {
    title: "Flight Log 2026",
    description: "Your year on X, logged like a flight. Built by Veteran.",
    url: SITE,
  },
  twitter: { card: "summary_large_image", creator: "@callmeveteran_" },
};

export const viewport: Viewport = { themeColor: "#96EEBB" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
