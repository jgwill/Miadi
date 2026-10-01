"use client";

import React from "react";
import Link from "next/link";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReturnLink } from "@/components/community/return-link";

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
        <Button asChild size="sm"><ReturnLink>Sign in</ReturnLink></Button>
        <Button asChild size="sm" variant="outline"><ReturnLink door="register">Register with a code</ReturnLink></Button>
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
