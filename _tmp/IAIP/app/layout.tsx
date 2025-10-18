import type React from "react"
import type { Metadata } from "next"
import { GeistSans } from "geist/font/sans"
import { GeistMono } from "geist/font/mono"
import { Analytics } from "@vercel/analytics/next"
import { Suspense } from "react"
import { MobileNavigation } from "@/components/mobile-navigation"
import Link from "next/link"
import "./globals.css"

export const metadata: Metadata = {
  title: "Indigenous-AI Collaborative Platform",
  description: "Bridging Ancient Wisdom with Future Technology through Ceremonial Technology Methodology",
  generator: "v0.app",
  manifest: "/manifest.json",
  themeColor: "#45a049",
  viewport: "width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Indigenous-AI Platform",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icon-192.jpg", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.jpg", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.jpg", sizes: "192x192", type: "image/png" }],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <head>
        <meta name="application-name" content="Indigenous-AI Platform" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="Indigenous-AI" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="msapplication-config" content="/browserconfig.xml" />
        <meta name="msapplication-TileColor" content="#45a049" />
        <meta name="msapplication-tap-highlight" content="no" />
        <link rel="apple-touch-icon" href="/icon-192.jpg" />
        <link rel="mask-icon" href="/icon-192.jpg" color="#45a049" />
      </head>
      <body className={`font-sans ${GeistSans.variable} ${GeistMono.variable}`}>
        <header className="sticky top-0 z-50 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
          <div className="container mx-auto px-4 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <MobileNavigation />
                <Link
                  href="/ceremonial-technology"
                  className="flex items-center space-x-3 hover:opacity-80 transition-opacity"
                >
                  <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-primary flex items-center justify-center">
                    <span className="text-primary-foreground font-bold text-lg lg:text-xl">🌀</span>
                  </div>
                  <div className="hidden sm:block">
                    <h1 className="text-lg lg:text-xl font-bold text-foreground">Indigenous-AI Platform</h1>
                    <p className="text-xs lg:text-sm text-muted-foreground">Ceremonial Technology</p>
                  </div>
                </Link>
              </div>

              <div className="flex items-center space-x-2">
                <div className="hidden lg:flex items-center space-x-2">
                  <div className="px-2 py-1 bg-primary/10 text-primary text-xs rounded-full">Two-Eyed Seeing</div>
                  <div className="px-2 py-1 bg-muted text-muted-foreground text-xs rounded-full">Etuaptmumk</div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center">
              <div className="text-center space-y-4">
                <div className="text-4xl animate-spin">🌀</div>
                <p className="text-muted-foreground">Loading sacred space...</p>
              </div>
            </div>
          }
        >
          <main className="min-h-screen pt-4">{children}</main>
        </Suspense>
        <Analytics />
      </body>
    </html>
  )
}
