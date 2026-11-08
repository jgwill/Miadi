"use client";

/**
 * A link to /me or /register that carries the address the person is on, so
 * signing in brings them back to it (jgwill/Miadi#709).
 *
 * The address is read from `window.location` after mount, and again when the
 * person points at or focuses the link: a page such as an episode room writes
 * its open file into the address with `replaceState`, which no hook hears, and
 * the return should be where they are at the moment they leave.
 */

import { forwardRef, useCallback, useEffect, useState, type ComponentPropsWithoutRef } from "react";
import Link from "next/link";
import { useAppPathname } from "@/lib/use-app-pathname";
import { registerHref, signInHref } from "@/lib/community/return-path";
import { useOnWritingHost } from "@/components/writing-host";

type Door = "sign-in" | "register";

function hrefFor(door: Door): string {
  const here = window.location.pathname + window.location.search + window.location.hash;
  return door === "register" ? registerHref(here) : signInHref(here);
}

type ReturnLinkProps = Omit<ComponentPropsWithoutRef<typeof Link>, "href"> & { door?: Door };

export const ReturnLink = forwardRef<HTMLAnchorElement, ReturnLinkProps>(function ReturnLink(
  { door = "sign-in", onPointerDown, onFocus, ...rest },
  ref,
) {
  const pathname = useAppPathname();
  const onWritingHost = useOnWritingHost();
  const [href, setHref] = useState(door === "register" ? "/register" : "/me");
  const refresh = useCallback(() => setHref(hrefFor(door)), [door]);

  useEffect(refresh, [pathname, refresh]);

  // Registering is the factory's: the writing host reaches sign-in only (Episode 567, S3).
  if (door === "register" && onWritingHost) return null;

  return (
    <Link
      ref={ref}
      href={href}
      onPointerDown={(event) => {
        refresh();
        onPointerDown?.(event);
      }}
      onFocus={(event) => {
        refresh();
        onFocus?.(event);
      }}
      {...rest}
    />
  );
});
