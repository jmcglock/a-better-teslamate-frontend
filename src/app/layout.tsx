import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";
import LiveToast from "@/components/LiveToast";
import Nav from "@/components/Nav";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import { LiveProvider } from "@/lib/live/LiveContext";
import "./globals.css";

const sans = Inter({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap", variable: "--font-sans" });
const cond = Inter_Tight({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-cond" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "A Better TeslaMate Dashboard",
  description: "Tesla-inspired companion dashboard for TeslaMate — live status, drives, charges, stats, timeline, places, and updates.",
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: { capable: true, title: "TeslaMate", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${cond.variable} ${mono.variable}`}>
      <body>
        {/* Next's app/manifest.ts omits use-credentials, which a cookie-based sign-in proxy needs. */}
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        <ServiceWorkerRegister />
        <a
          href="#main"
          className="sr-only rounded-full bg-accent px-4 py-2 text-sm text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50"
        >
          Skip to content
        </a>
        <LiveProvider>
          <Nav />
          <main id="main" className="mx-auto max-w-7xl px-4 pb-28 pt-6 md:pb-20 sm:px-6 lg:px-8">{children}</main>
          <LiveToast />
        </LiveProvider>
      </body>
    </html>
  );
}
