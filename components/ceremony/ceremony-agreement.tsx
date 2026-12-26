"use client";

/**
 * The agreement a person meets when they take their seat in a ceremony (jgwill/Miadi#1440,
 * `rispecs/shared-creation/SPEC.md`): the six points, and one button.
 *
 * The button posts to the companion's page, which knows the person by their network login and writes what they
 * accepted. Nothing here can accept: a sign-in on this site is a token. A device that does not reach that page reads
 * the text here and is told where the same button is.
 *
 * Nothing shows to a reader with no seat before anybody accepted, nor when the answer cannot be read.
 */

import { useCallback, useEffect, useId, useState } from "react";
import { ChevronDown, ChevronUp, CircleCheck, CircleDashed, CirclePause, Handshake, Languages, LoaderCircle, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Lang = "en" | "fr";
interface Accepted { at: string; version: number; sha256: string; current: boolean }
interface Answer {
  ceremony: string;
  shared_creation: boolean;
  text: { version: number; date: string; sha256: string; title: Record<Lang, string>; points: Record<Lang, string[]>; button: Record<Lang, string> };
  people: { person: string; name: string; seat: boolean; holds: boolean; accepted: Accepted | null; stopped_at: string | null }[];
  you: { person: string; name: string; seat: boolean } | null;
  accept_at: string | null;
}

const SAID = {
  en: {
    once: "You accept once, for this ceremony.",
    lawyer: "A lawyer has not read this text.",
    accepted: (when: string) => `You accepted on ${when}.`,
    stopped: (when: string) => `You stopped on ${when}. What was made before stays shared.`,
    changed: "The text has a new version. The one you accepted holds until you accept this one.",
    read: "Read the text",
    close: "Close the text",
    who: "Who has accepted",
    waiting: "not yet",
    asking: "Asking whether this device reaches the companion's page…",
    elsewhere: "This device does not reach the page that knows you by your own login. The same button is at the top of a conversation with a companion in this ceremony, on your phone or your tablet.",
    stop: "Stop for what comes after",
    plan: "What you add from now on will not be part of the shared creation. What we already made stays shared.",
    cancel: "Cancel",
    other: "Lire en français",
  },
  fr: {
    once: "Vous acceptez une fois, pour cette cérémonie.",
    lawyer: "Aucun avocat n'a lu ce texte.",
    accepted: (when: string) => `Vous avez accepté le ${when}.`,
    stopped: (when: string) => `Vous avez arrêté le ${when}. Ce qui était déjà fait reste partagé.`,
    changed: "Le texte a une nouvelle version. Celle que vous avez acceptée tient jusqu'à ce que vous acceptiez celle-ci.",
    read: "Lire le texte",
    close: "Fermer le texte",
    who: "Qui a accepté",
    waiting: "pas encore",
    asking: "Vérification que cet appareil atteint la page du compagnon…",
    elsewhere: "Cet appareil n'atteint pas la page qui vous connaît par votre propre compte. Le même bouton est en haut d'une conversation avec un compagnon dans cette cérémonie, sur votre téléphone ou votre tablette.",
    stop: "Arrêter pour la suite",
    plan: "Ce que vous ajouterez à partir de maintenant ne fera pas partie de la création partagée. Ce que nous avons déjà fait reste partagé.",
    cancel: "Annuler",
    other: "Read in English",
  },
} as const;

const ICON = { flex: "0 0 auto" } as const;
const day = (iso: string, lang: Lang) => new Date(iso).toLocaleString(lang === "fr" ? "fr-CA" : "en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** What the companion's page said when it sent the person back here, then the address is cleaned. */
function takeReturn(): string | null {
  const url = new URL(window.location.href);
  const why = url.searchParams.get("agreement_refused");
  if (!url.searchParams.has("agreement") && why === null) return null;
  url.searchParams.delete("agreement");
  url.searchParams.delete("agreement_refused");
  window.history.replaceState(window.history.state, "", url);
  return why ? why.slice(0, 300) : null;
}

export function CeremonyAgreement({ ceremonyId, closed }: { ceremonyId: string; closed: boolean }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  /** Whether this device reaches the companion's page. Null while it is asked. */
  const [reached, setReached] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const textId = useId();

  const read = useCallback(async () => {
    const r = await fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/agreement`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setAnswer((await r.json()) as Answer);
  }, [ceremonyId]);

  useEffect(() => {
    if (navigator.language?.toLowerCase().startsWith("fr")) setLang("fr");
    setRefused(takeReturn());
    void read();
    // Going back from the companion's page shows this page as it was left: it reads who accepted again.
    const shown = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setSending(false);
      void read();
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, [read]);

  const seated = answer?.you?.seat === true;
  const acceptAt = answer?.accept_at ?? null;
  useEffect(() => {
    if (!answer || !seated) return;
    if (!acceptAt) return setReached(false);
    let live = true;
    fetch(new URL("/api/health", acceptAt), { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(5000) }).then(
      () => live && setReached(true),
      () => live && setReached(false),
    );
    return () => {
      live = false;
    };
  }, [answer, seated, acceptAt]);

  if (!answer || (!answer.shared_creation && (!seated || closed))) return null;
  const { text, people } = answer;
  const said = SAID[lang];
  const mine = seated ? people.find((one) => one.person === answer.you?.person) ?? null : null;
  const offered = seated && !closed && !(mine?.holds && mine.accepted?.current);
  const showsText = offered || open;
  const named = people.filter((one) => one.accepted || one.seat);

  const touch = (act: "accept" | "stop", label: string, look: "default" | "outline") => (
    <form method="post" action={acceptAt ?? undefined} onSubmit={() => setSending(true)}>
      {Object.entries({ act, ceremony: answer.ceremony, version: String(text.version), sha256: text.sha256, lang, back: typeof window === "undefined" ? "" : window.location.href }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Button type="submit" variant={look} disabled={sending || reached !== true} className="h-auto min-h-[44px] whitespace-normal text-left">
        {sending ? <LoaderCircle aria-hidden className="motion-safe:animate-spin" /> : act === "accept" ? <Handshake aria-hidden /> : <CirclePause aria-hidden />}
        {label}
      </Button>
    </form>
  );

  return (
    <Card id="agreement" className="scroll-mt-12" lang={lang}>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-3">
        <CardTitle className="flex min-w-0 items-start gap-2 text-lg">
          <Handshake aria-hidden size={18} strokeWidth={1.9} style={ICON} className="mt-1 text-muted-foreground" />
          <span>{text.title[lang]}</span>
        </CardTitle>
        <button type="button" onClick={() => setLang(lang === "en" ? "fr" : "en")} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 text-xs" aria-label={said.other} title={said.other}>
          <Languages aria-hidden size={15} strokeWidth={1.9} style={ICON} className="text-muted-foreground" />
          <span lang={lang === "en" ? "fr" : "en"}>{lang === "en" ? "Français" : "English"}</span>
        </button>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {refused && (
          <p role="alert" className="flex items-start gap-2 text-destructive">
            <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-0.5" />
            <span>{refused}</span>
          </p>
        )}
        {mine?.holds && mine.accepted && (
          <p className="flex items-start gap-2">
            <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-0.5 text-muted-foreground" />
            <span>{said.accepted(day(mine.accepted.at, lang))}{!mine.accepted.current && ` ${said.changed}`}</span>
          </p>
        )}
        {mine?.stopped_at && (
          <p className="flex items-start gap-2">
            <CirclePause aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-0.5 text-muted-foreground" />
            <span>{said.stopped(day(mine.stopped_at, lang))}</span>
          </p>
        )}

        {!offered && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={textId} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5">
            {open ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {open ? said.close : said.read}
          </button>
        )}
        <div id={textId} hidden={!showsText} className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5 leading-relaxed marker:text-muted-foreground">
            {text.points[lang].map((point, i) => <li key={i}>{point}</li>)}
          </ol>
          <p className="text-xs text-muted-foreground">{said.lawyer}</p>
        </div>

        {offered && (
          <div className="space-y-2">
            {reached !== false && touch("accept", text.button[lang], "default")}
            <p role="status" className="text-xs text-muted-foreground">{reached === null ? said.asking : reached ? said.once : said.elsewhere}</p>
          </div>
        )}

        {named.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{said.who}</p>
            <ul className="space-y-1">
              {named.map((one) => {
                const Glyph = one.holds ? CircleCheck : one.stopped_at ? CirclePause : CircleDashed;
                const when = one.holds ? one.accepted?.at : one.stopped_at;
                return (
                  <li key={one.person} className="flex items-start gap-2">
                    <Glyph aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-0.5 text-muted-foreground" />
                    <span className="min-w-0">
                      {one.name} <span className="text-muted-foreground">{when ? `${one.holds ? "" : lang === "fr" ? "a arrêté le " : "stopped on "}${day(when, lang)}` : said.waiting}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {mine?.holds && reached === true && !closed && (
          stopping ? (
            <div className="space-y-3 rounded-md border border-foreground/40 p-3">
              <p className="flex items-start gap-2">
                <CirclePause aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-0.5 text-muted-foreground" />
                <span>{said.plan}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {touch("stop", said.stop, "default")}
                <Button type="button" variant="outline" className="min-h-[44px]" onClick={() => setStopping(false)}><X aria-hidden />{said.cancel}</Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setStopping(true)} aria-expanded={false} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 text-muted-foreground">
              <CirclePause aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              {said.stop}
            </button>
          )
        )}
      </CardContent>
    </Card>
  );
}
