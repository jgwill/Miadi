"use client";

/**
 * What a turn or a diary entry says, with every Miadi address in it made a link
 * (foundations/resource-addressing-and-terminal-hypermedia, SPEC §3 and §9):
 * `miadi-chronicle://550` spoken in a circle opens episode 550, and
 * `miadi-capability://jgwill/medicine-wheel/skill/fire-keeper-check` written in
 * a diary opens that capability's page (Episode 568).
 *
 * The scan is `findTextReferences`, the one the terminal uses, so every form
 * a speaker may write (bare, link, autolink, `{{ … }}` directive) is found the
 * same way. Each reference is resolved once through the public
 * /api/chronicle/resolve, as the reader, and drawn by @miadi/reference-ui.
 * Until its answer arrives a reference stays the text the speaker wrote.
 */

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { findTextReferences } from "@miadi/inquiry-weave/references";
import { createRemoteResolver, referenceKey, viewFromAnswer, type ReferenceView } from "@miadi/reference-ui";
import { Reference, type LinkLike } from "@miadi/reference-ui/react";

// Next's Link keeps client navigation inside the app; the package takes any link element.
const AppLink = Link as unknown as LinkLike;

const hrefOf = (ref: { href?: string; uri: string }) => ref.href ?? ref.uri;

/** Plain web addresses in what was said become links; Miadi addresses are found above. */
const WEB = /https?:\/\/[^\s<>"'`]+[^\s<>"'`.,;:!?)\]]/g;
function linkify(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(WEB)) {
    const start = m.index ?? 0;
    if (start > at) out.push(text.slice(at, start));
    out.push(<a key={`${key}-${start}`} href={m[0]} target="_blank" rel="noreferrer" className="underline underline-offset-2 [overflow-wrap:anywhere]">{m[0]}</a>);
    at = start + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
}

export function TurnText({ text }: { text: string }) {
  const refs = useMemo(() => findTextReferences(text), [text]);
  const [views, setViews] = useState<ReadonlyMap<string, ReferenceView>>(() => new Map());

  useEffect(() => {
    if (refs.length === 0) return;
    let live = true;
    const resolve = createRemoteResolver({ origin: window.location.origin });
    const hrefs = new Map(refs.map((r) => [referenceKey(hrefOf(r)), hrefOf(r)]));
    void Promise.all(
      [...hrefs].map(async ([key, href]) => [key, viewFromAnswer(href, await resolve(href))] as const),
    ).then((pairs) => {
      if (!live) return;
      setViews(new Map(pairs.filter((p): p is readonly [string, ReferenceView] => p[1] !== null)));
    });
    return () => {
      live = false;
    };
  }, [refs]);

  if (refs.length === 0) return <>{linkify(text, "t")}</>;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const ref of refs) {
    if (ref.start > at) parts.push(...linkify(text.slice(at, ref.start), `p${at}`));
    const view = views.get(referenceKey(hrefOf(ref)));
    parts.push(
      view ? (
        <Reference key={ref.start} view={view} LinkComponent={AppLink}>
          {ref.label}
        </Reference>
      ) : (
        <Fragment key={ref.start}>{ref.raw}</Fragment>
      ),
    );
    at = ref.end;
  }
  if (at < text.length) parts.push(...linkify(text.slice(at), `p${at}`));
  return <>{parts}</>;
}
