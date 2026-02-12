import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import Navbar from "@/components/navbar"
import AutoRefreshScript from "@/components/auto-refresh-script"
import { Redis } from "@upstash/redis"
// Import the ThemeProvider
import { ThemeProvider } from "@/components/theme-provider"

// Force dynamic rendering
export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Narrative Group Database",
  description: "Narrative computing hub for distributed systems",
  generator: "v0.dev",
}

// Initialize Redis client (with graceful fallback)
let redis: Redis | null = null
if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
  try {
    redis = new Redis({
      url: process.env.KV_REST_API_URL,
      token: process.env.KV_REST_API_TOKEN,
    })
  } catch (err) {
    console.error("Error initializing Redis:", err)
    redis = null
  }
}

// Update the RootLayout function to include ThemeProvider
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Check the forge state
  let forgeState = false
  if (redis) {
    try {
      const forgeOpenValue = await redis.get("Forge:Open")
      forgeState = forgeOpenValue === 1 || forgeOpenValue === "1"
    } catch (err) {
      console.error("Error fetching forge state:", err)
    }
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.className} flex flex-col min-h-screen`}>
        <ThemeProvider>
          <Navbar forgeState={forgeState} />
          <div className="flex-1 overflow-y-auto">
            <AutoRefreshScript forgeState={forgeState} />
            {children}
          </div>
        </ThemeProvider>
      </body>
    </html>
  )
}

import "./globals.css"

import "./globals.css"
