"use client";

import { usePathname } from "next/navigation";
import { withoutMount } from "@/lib/public-mount";

/**
 * usePathname without the public mount. Next reads the first path from the
 * address bar in the browser and from the request on the server, so under a
 * mount the two disagree: the page fails hydration, and any check on the path
 * compares against the wrong value.
 */
export function useAppPathname(): string {
  return withoutMount(usePathname());
}
