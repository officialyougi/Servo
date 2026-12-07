import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "Servo — Liquidation protection for perp traders",
  description:
    "Servo turns Solana prediction markets into insurance for your perps. If a wick hits your liquidation price, your shield pays out.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://servo.vercel.app"),
  openGraph: {
    title: "Servo — Don't lose your whole margin to one wick",
    description: "Liquidation protection for perp traders, built on Solana prediction markets.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#f3eee6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
