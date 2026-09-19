"use client";

import React from "react";
import Link from "next/link";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export interface Crumb { label: string; href?: string }

/** One shell for the community pages: breadcrumbs, a title, one sentence, optional actions. */
export function PageShell({ crumbs, title, description, actions, children, width = "max-w-4xl" }: { crumbs?: Crumb[]; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; width?: string }) {
  return (
    <main id="main-content" className={`mx-auto ${width} px-4 py-8 space-y-8`}>
      <header className="space-y-2">
        {crumbs && crumbs.length > 0 && (
          <Breadcrumb>
            <BreadcrumbList>
              {crumbs.map((c, i) => (
                <React.Fragment key={`${c.label}-${i}`}>
                  {i > 0 && <BreadcrumbSeparator />}
                  <BreadcrumbItem>
                    {c.href && i < crumbs.length - 1 ? (
                      <BreadcrumbLink asChild><Link href={c.href}>{c.label}</Link></BreadcrumbLink>
                    ) : (
                      <BreadcrumbPage>{c.label}</BreadcrumbPage>
                    )}
                  </BreadcrumbItem>
                </React.Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
        )}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
            {description && <p className="max-w-prose text-sm text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </header>
      {children}
    </main>
  );
}

export function Loading({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: lines }).map((_, i) => <Skeleton key={i} className="h-5 w-full max-w-md" />)}
    </div>
  );
}

export function SignInPrompt({ what }: { what: string }) {
  return (
    <Alert>
      <AlertTitle>Sign in first</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>{what}</span>
        <Button asChild size="sm"><Link href="/me">Sign in</Link></Button>
        <Button asChild size="sm" variant="outline"><Link href="/register">Register with a code</Link></Button>
      </AlertDescription>
    </Alert>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <Alert variant="destructive" role="alert">
      <AlertTitle>The wheel did not answer</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/**
 * Copy with a legacy fallback. `navigator.clipboard` does not exist on a
 * non-secure origin (http://gaia:3335, a LAN address), so the Copy button of a
 * token box did nothing and said nothing there.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** A secret shown once: the same box everywhere a token is handed over. */
export function ShownOnce({ title, secret, onDone }: { title: string; secret: string; onDone: () => void }) {
  const [copy, setCopy] = React.useState<"idle" | "done" | "failed">("idle");
  const codeRef = React.useRef<HTMLElement>(null);
  async function onCopy() {
    const ok = await copyText(secret);
    setCopy(ok ? "done" : "failed");
    if (!ok && codeRef.current) {
      // Leave the secret selected so Ctrl+C / long-press still works.
      const range = document.createRange();
      range.selectNodeContents(codeRef.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
  }
  return (
    <Alert className="border-amber-400/70 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100" role="status" aria-live="polite">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="space-y-2">
        <code ref={codeRef} className="block select-all break-all rounded bg-background/60 px-2 py-1 font-mono text-xs">{secret}</code>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={onCopy}>{copy === "done" ? "Copied" : "Copy"}</Button>
          <Button size="sm" variant="ghost" onClick={onDone}>I have kept it</Button>
          {copy === "failed" && <span className="text-xs">This browser blocked the copy. The token is selected: press Ctrl+C.</span>}
        </div>
      </AlertDescription>
    </Alert>
  );
}
