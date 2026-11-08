"use client";

/**
 * A slice of the relational web: the places a person sits in, one row each
 * with the name and a short line under it. On a pointer device a hover card
 * shows the place's detail; on a phone the rows become a strip of cards and a
 * tap opens the same detail in a drawer. A details button on each rail row
 * opens that drawer too, for a keyboard or a touch screen wide enough for the
 * rail. The places come from lib/web-slice.ts
 * (`circlePlaces` for circles), so any page that shows where someone sits can
 * use it.
 */

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { DirectionMark, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { cn } from "@/lib/utils";
import type { PlaceKind, WebPlace } from "@/lib/web-slice";

const OPEN_LABEL: Record<PlaceKind, string> = { circle: "Open the circle", ceremony: "Open the ceremony", episode: "Open the episode" };

export interface WebSliceProps {
  places: WebPlace[];
  /** "rail": a column of rows with hover cards. "strip": a row of cards that open a drawer, for phones. */
  layout: "rail" | "strip";
  heading?: string;
  more?: { href: string; label: string };
  empty?: string;
  className?: string;
}

export function WebSlice({ places, layout, heading, more, empty, className }: WebSliceProps) {
  return layout === "rail"
    ? <Rail places={places} heading={heading} more={more} empty={empty} className={className} />
    : <Strip places={places} heading={heading} more={more} empty={empty} className={className} />;
}

type Parts = Omit<WebSliceProps, "layout">;

function Rail({ places, heading, more, empty, className }: Parts) {
  const drawer = usePlaceDrawer();
  return (
    <nav aria-label={heading} className={cn("space-y-0.5", className)}>
      {heading && <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</p>}
      {places.length === 0 && empty && <p className="px-2 text-sm text-muted-foreground">{empty}</p>}
      <ul className="space-y-0.5">
        {places.map((p) => (
          <li key={p.id} className="group relative">
            <HoverCard openDelay={250} closeDelay={150}>
              <HoverCardTrigger asChild>
                <Link href={p.href} className="flex min-h-11 gap-2 rounded-md py-1.5 pl-2 pr-9 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <PlaceRow place={p} />
                </Link>
              </HoverCardTrigger>
              <HoverCardContent side="right" align="start" sideOffset={8} collisionPadding={12} className="w-80">
                <PlaceDetail place={p} />
              </HoverCardContent>
            </HoverCard>
            {/* The hover card is out of the tab order and never opens on touch: this button reaches the same detail (review F3, F4). */}
            <button
              type="button"
              onClick={() => drawer.show(p)}
              aria-haspopup="dialog"
              aria-label={`Details of ${p.name}`}
              className="absolute right-1 top-1.5 grid size-8 place-items-center [@media(pointer:coarse)]:size-11 rounded-md text-muted-foreground opacity-0 outline-none transition-opacity hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100 [@media(hover:none)]:opacity-100"
            >
              <Info className="size-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {more && <Link href={more.href} className="flex min-h-11 items-center px-2 text-sm text-muted-foreground hover:underline">{more.label}</Link>}
      <PlaceDrawer {...drawer} />
    </nav>
  );
}

function Strip({ places, heading, more, empty, className }: Parts) {
  const drawer = usePlaceDrawer();
  if (places.length === 0 && !empty) return null;
  return (
    <nav aria-label={heading} className={className}>
      {heading && <p className="pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{heading}</p>}
      {places.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:scroll-px-6 sm:px-6">
          {/* Each card is positioned, so the direction dot's sr-only label stays inside the strip's clip instead of widening the page. */}
          {places.map((p) => (
            <li key={p.id} className="relative w-[min(16rem,78vw)] shrink-0 snap-start">
              <button type="button" onClick={() => drawer.show(p)} aria-haspopup="dialog" className="flex h-full min-h-[4.75rem] w-full gap-2 rounded-xl border bg-card p-3 text-left shadow-sm outline-none transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                <PlaceRow place={p} />
              </button>
            </li>
          ))}
          {more && (
            <li className="shrink-0 snap-start">
              <Link href={more.href} className="flex h-full min-h-[4.75rem] items-center rounded-xl border border-dashed px-4 text-sm text-muted-foreground">{more.label}</Link>
            </li>
          )}
        </ul>
      )}
      <PlaceDrawer {...drawer} />
    </nav>
  );
}

/** The drawer keeps the last place while it slides out, so closing never empties it first (review F2). */
function usePlaceDrawer() {
  const [place, setPlace] = useState<WebPlace | null>(null);
  const [open, setOpen] = useState(false);
  return { place, open, setOpen, show: (p: WebPlace) => { setPlace(p); setOpen(true); } };
}

function PlaceDrawer({ place, open, setOpen }: ReturnType<typeof usePlaceDrawer>) {
  return (
    <Drawer open={open && !!place} onOpenChange={setOpen}>
      <DrawerContent>
        {place && (
          <>
            <DrawerHeader className="text-left">
              {place.label && <p className="text-xs text-muted-foreground">{place.label}</p>}
              <DrawerTitle className="leading-snug">{place.title}</DrawerTitle>
              <DrawerDescription>{place.summary.join(" · ") || "Where you sit"}</DrawerDescription>
            </DrawerHeader>
            <div className="max-h-[55vh] overflow-y-auto px-4 pb-2">
              <PlaceDetail place={place} showName={false} />
            </div>
            <DrawerFooter>
              <Button asChild className="h-11"><Link href={place.href}>{OPEN_LABEL[place.kind]}</Link></Button>
            </DrawerFooter>
          </>
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** The name, the shared prefix above it and the line under it. */
function PlaceRow({ place }: { place: WebPlace }) {
  return (
    <>
      {/* Centred on the title's first line, below the label when there is one (review U4). */}
      <span className={cn("flex h-[19px] shrink-0 items-center", place.label && "mt-4")}><DirectionMark direction={place.direction ?? "east"} dotOnly /></span>
      <span className="min-w-0 flex-1">
        {place.label && <span className="block truncate text-[11px] leading-4 text-muted-foreground">{place.label}</span>}
        <span className="line-clamp-2 text-sm leading-snug">{place.title}</span>
        <SummaryLine place={place} />
      </span>
    </>
  );
}

function SummaryLine({ place }: { place: WebPlace }) {
  if (place.summary.length === 0 && !place.latest_at) return null;
  return (
    <span className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
      {place.live && <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />}
      <span className="truncate">
        {place.summary.join(" · ")}
        {place.summary.length > 0 && place.latest_at ? " · " : ""}
        {place.latest_at && <WhenLabel iso={place.latest_at} />}
      </span>
    </span>
  );
}

function roleWords(role: string | undefined): string | undefined {
  if (!role) return undefined;
  if (role === "facilitator") return "You facilitate";
  if (role === "member") return "You sit here";
  return `You sit here as ${role}`;
}

/** What the hover card and the drawer show of a place. */
export function PlaceDetail({ place, showName = true }: { place: WebPlace; showName?: boolean }) {
  const d = place.detail;
  const facts = [
    d.visibility === "public" ? "Public" : d.visibility === "private" ? "Private" : "",
    roleWords(d.role) ?? "",
    d.members !== undefined ? `${d.members} seated` : "",
  ].filter(Boolean);
  return (
    <div className="space-y-3 text-sm">
      {showName && (
        <div>
          {place.label && <p className="text-xs text-muted-foreground">{place.label}</p>}
          <p className="font-medium leading-snug">{place.title}</p>
        </div>
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        {place.direction && <DirectionMark direction={place.direction} />}
        {facts.map((f) => <span key={f} className="before:mr-2 before:content-['·']">{f}</span>)}
      </p>
      {d.intention && <p className="line-clamp-4 text-muted-foreground">{d.intention}</p>}
      {d.episode && (
        <Link href={d.episode.href} className="flex gap-2 hover:underline">
          <span aria-hidden="true">📖</span>
          <span className="min-w-0 line-clamp-2">{d.episode.label}</span>
        </Link>
      )}
      {d.open.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-muted-foreground">Open now</p>
          <ul className="space-y-1.5">
            {d.open.map((o) => (
              <li key={o.href}>
                <Link href={o.href} className="flex gap-2 hover:underline">
                  <span className="mt-1.5 shrink-0"><DirectionMark direction={o.direction ?? "east"} dotOnly /></span>
                  <span className="min-w-0 line-clamp-2">{o.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          {d.open_more ? <p className="text-xs text-muted-foreground">and {d.open_more} more in the circle</p> : null}
        </div>
      )}
      {d.latest && (
        <div className="rounded-md bg-muted/60 p-2.5">
          <p className="text-xs text-muted-foreground">
            {d.latest.who} {d.latest.kind === "diary" ? "wrote in the diary" : "spoke"} · <WhenLabel iso={d.latest.at} />
          </p>
          <p className="mt-1 line-clamp-3 break-words">{d.latest.text}</p>
        </div>
      )}
      <AddressLine address={d.address} />
    </div>
  );
}

function AddressLine({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // A browser without clipboard access leaves the address selectable.
    }
  }
  return (
    <div className="flex items-center gap-1 border-t pt-2">
      <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground select-all" title={address}>{address}</code>
      <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 [@media(pointer:coarse)]:size-11" onClick={copy} aria-label={copied ? "Address copied" : "Copy the address"}>
        {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </Button>
    </div>
  );
}
