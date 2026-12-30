import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { MobileAppControls } from "@/components/MobileAppControls";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Question Paper Analyzer",
  description: "Find repeated exam questions across previous year papers with source proof.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "PYQ Analyzer",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1F4E8C" },
    { media: "(prefers-color-scheme: dark)", color: "#101317" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=Noto+Sans+Tamil:wght@400;500;600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,500;0,8..60,600;1,8..60,400&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
        <header className="sticky top-0 z-30 border-b border-[var(--rule)] bg-[var(--bg)] pt-[env(safe-area-inset-top)]">
          <div className="mx-auto flex h-12 max-w-[1000px] items-center justify-between gap-2 px-4 sm:px-6">
            <Link
              href="/"
              className="inline-flex min-w-0 items-center gap-2 text-[14px] font-semibold tracking-[-0.01em] text-[var(--ink)] hover:text-[var(--accent)]"
            >
              <BookOpen className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={2} />
              <span className="truncate">Question Paper Analyzer</span>
            </Link>
            <nav aria-label="Primary" className="flex shrink-0 items-center gap-2 sm:gap-3 text-[13px]">
              <MobileAppControls />
              <Link
                href="/"
                className="hidden font-medium text-[var(--ink-secondary)] hover:text-[var(--ink)] sm:inline"
              >
                Subjects
              </Link>
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-[1000px] px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
