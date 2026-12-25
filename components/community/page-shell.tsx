"use client";

import React from "react";
import Link from "next/link";
import { House, LoaderCircle, LockKeyhole, LogIn, RefreshCw, TriangleAlert, UserPlus } from "lucide-react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReturnLink } from "@/components/community/return-link";
import { isBareRoute } from "@/lib/nav/model";
import { useAppPathname } from "@/lib/use-app-pathname";

export interface Crumb { label: string; href?: string }

/** One shell for the community pages: breadcrumbs, a title, one sentence, optional actions. */
export function PageShell({ crumbs, title, description, actions, children, width = "max-w-4xl" }: { crumbs?: Crumb[]; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; width?: string }) {
  return (
    <main className={`mx-auto ${width} px-4 py-8 space-y-8`}>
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

/** `register`: false where a new person would only reach a refusal (a page for admins or for API readers). */
export function SignInPrompt({ what, register = true }: { what: string; register?: boolean }) {
  const pathname = useAppPathname();
  return (
    <Alert role="status">
      <LockKeyhole size={16} strokeWidth={1.9} aria-hidden="true" />
      <AlertTitle>Sign in first</AlertTitle>
      <AlertDescription className="flex flex-wrap items-center gap-3">
        <span>{what}</span>
        <Button asChild size="sm" className="miadi-press"><ReturnLink><LogIn strokeWidth={1.9} aria-hidden="true" />Sign in</ReturnLink></Button>
        {register && <Button asChild size="sm" variant="outline" className="miadi-press"><ReturnLink door="register"><UserPlus strokeWidth={1.9} aria-hidden="true" />Register with a code</ReturnLink></Button>}
        {isBareRoute(pathname) && <Button asChild size="icon" variant="ghost" className="miadi-press"><Link href="/" aria-label="Home" title="Home"><House strokeWidth={1.9} aria-hidden="true" /></Link></Button>}
      </AlertDescription>
    </Alert>
  );
}

/** `title`: what did not come, when the page still shows something. `onAgain`: asks again, from a button in the note. */
export function ErrorNote({ message, title = "The wheel did not answer", onAgain, asking = false }: { message: string; title?: string; onAgain?: () => void; asking?: boolean }) {
  return (
    <Alert variant="destructive" role="alert">
      {/* The destructive token reads at 1.7:1 on the dark ground, so the words take the text's colour. */}
      <TriangleAlert aria-hidden strokeWidth={1.9} className="h-4 w-4" style={{ color: "color-mix(in srgb, var(--mw-south-ink) 75%, hsl(var(--foreground)))" }} />
      <AlertTitle className="leading-snug text-foreground">{title}</AlertTitle>
      <AlertDescription className="text-foreground">
        {message}
        {onAgain && (
          <Button type="button" variant="outline" size="sm" className="miadi-press mt-3 flex h-10 gap-2 text-foreground" disabled={asking} onClick={onAgain}>
            {asking ? <LoaderCircle aria-hidden strokeWidth={1.9} className="h-4 w-4 motion-safe:animate-spin" /> : <RefreshCw aria-hidden strokeWidth={1.9} className="h-4 w-4" />}
            {asking ? "Asking again" : "Ask again"}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
