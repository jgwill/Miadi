import type React from "react"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import { headers } from "next/headers"
import "./globals.css"
// Chips and cards for miadi-chronicle: / miadi-foundation: references, on every page that renders them (jgwill/Miadi#713).
import "@miadi/reference-ui/styles.css"
import { Redis } from "@upstash/redis"
import { SiteChrome } from "@/components/site-chrome"
import { currentViewer } from "@/lib/nav/current-viewer"
import { NOBODY } from "@/lib/nav/model"
import { pageTitle, SITE_NAME } from "@/lib/page-title"
import { factoryOrigin, isWritingHost } from "@/lib/writing-host.mjs"
import { isExplorerHost } from "@/lib/explorer-host.mjs"

// Force dynamic rendering
export const dynamic = 'force-dynamic'

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  // "<place> - Miadi Factory" on every page that names itself (lib/page-title.ts).
  title: pageTitle(SITE_NAME),
  description: "Narrative computing hub for distributed systems",
  generator: "v0.dev",
  other: {
    "darkreader-lock": "true",
  },
}

const darkReaderHydrationGuard = `
(() => {
  const selector = [
    "[__gcruniqueid]",
    "[style*='--darkreader-inline']",
    "[data-darkreader-inline-bgcolor]",
    "[data-darkreader-inline-border]",
    "[data-darkreader-inline-color]",
    "[data-darkreader-inline-fill]",
    "[data-darkreader-inline-outline]",
    "[data-darkreader-inline-stroke]"
  ].join(",");
  const attributeFilter = [
    "__gcruniqueid",
    "style",
    "data-darkreader-inline-bgcolor",
    "data-darkreader-inline-border",
    "data-darkreader-inline-color",
    "data-darkreader-inline-fill",
    "data-darkreader-inline-outline",
    "data-darkreader-inline-stroke"
  ];

  const cleanElement = (node) => {
    if (!(node instanceof Element) || !node.matches(selector)) return;

    Array.from(node.attributes).forEach((attr) => {
      if (attr.name === "__gcruniqueid" || attr.name.startsWith("data-darkreader")) {
        node.removeAttribute(attr.name);
      }
    });

    const style = node.style;
    if (!style) return;
    for (let i = style.length - 1; i >= 0; i -= 1) {
      const name = style.item(i);
      if (name.startsWith("--darkreader-inline")) {
        style.removeProperty(name);
      }
    }
    if (style.length === 0) {
      node.removeAttribute("style");
    }
  };

  const cleanNode = (node) => {
    if (!(node instanceof Element)) return;
    cleanElement(node);
    node.querySelectorAll(selector).forEach(cleanElement);
  };

  const clean = () => cleanNode(document.documentElement);
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === "attributes") {
        cleanElement(mutation.target);
      }
      mutation.addedNodes.forEach(cleanNode);
    });
  });

  const start = () => {
    clean();
    observer.observe(document.documentElement, {
      attributeFilter,
      attributes: true,
      childList: true,
      subtree: true
    });
    requestAnimationFrame(clean);
    setTimeout(clean, 0);
    window.addEventListener("load", () => {
      setTimeout(() => {
        clean();
        observer.disconnect();
      }, 500);
    }, { once: true });
  };

  if (document.documentElement) {
    start();
  } else {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  }
})();
`

// Initialize Redis client (with graceful fallback)
let redis: Redis | null = null
if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
  try {
    redis = new Redis({
      url: process.env.KV_REST_API_URL,
      token: process.env.KV_REST_API_TOKEN,
      // This runs on every page request. Forge state is optional UI context, so
      // an unavailable Redis REST bridge must fail fast rather than consume the
      // SDK's multi-retry budget before rendering the page.
      signal: () => AbortSignal.timeout(750),
      retry: { retries: 0 },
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

  // Asked only when a writing host is named; unset, the layout reads no header (Episode 567, S4).
  const writingHost = process.env.MIADI_WRITING_HOST ? isWritingHost((await headers()).get("host")) : false
  const explorerHost = process.env.MIADI_EXPLORER_HOST ? isExplorerHost((await headers()).get("host")) : false

  // The menu is for a person; a restricted host draws none.
  const viewer = writingHost || explorerHost ? NOBODY : await currentViewer()

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* A plain inline <script> in <head>: it runs at parse time, before
            hydration, which is the whole point of the guard. next/script with
            beforeInteractive rendered it as a React element inside <body>, and
            React 19 then logged "Encountered a script tag while rendering React
            component" on every page load. */}
        <script
          id="darkreader-hydration-guard"
          dangerouslySetInnerHTML={{ __html: darkReaderHydrationGuard }}
        />
      </head>
      <body className={`${inter.className} flex flex-col min-h-screen`}>
        <SiteChrome forgeState={forgeState} viewer={viewer} factoryOrigin={writingHost || explorerHost ? factoryOrigin() : null} place={explorerHost ? "explorer" : "writing"}>{children}</SiteChrome>
      </body>
    </html>
  )
}

import "./globals.css"

import "./globals.css"
