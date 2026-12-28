"use client";

/**
 * The agreement a person meets when they take their seat in a ceremony (jgwill/Miadi#1440,
 * `rispecs/shared-creation/SPEC.md`): the six points, and one button.
 *
 * The button posts to the companion's page, which knows the person by their network login and writes what they
 * accepted. Nothing here can accept: a sign-in on this site is a token. A device that cannot touch it reads the text
 * here, and is told why and where to touch. Where the person can stop is another place than where they accept.
 *
 * It is one closed line until a person touches it: at the top where somebody holds the agreement, and the last line of
 * the page where nobody makes a piece together (`lib/agreement-line.ts`). Coming back from the touch, or an address that
 * ends in `#agreement`, opens it where it stands.
 *
 * The companion's page answers with a code, and the words are this card's: an address could carry anybody's words.
 * Nothing shows to a reader with no seat before anybody accepted, nor when the answer cannot be read.
 */

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, CircleCheck, CircleDashed, CirclePause, Handshake, History, Languages, LoaderCircle, RefreshCw, TriangleAlert, Unplug, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { agreementLine, agreementPlace } from "@/lib/agreement-line";
import { holdInView } from "@/lib/hold-in-view";
import { cn } from "@/lib/utils";

type Lang = "en" | "fr";
interface Accepted { at: string; version: number; sha256: string; current: boolean }
interface Text { version: number; date: string; sha256: string; title: Record<Lang, string>; points: Record<Lang, string[]>; button: Record<Lang, string> }
interface Answer {
  ceremony: string;
  shared_creation: boolean;
  text: Text;
  earlier_texts: Text[];
  people: { person: string; name: string; seat: boolean; holds: boolean; accepted: Accepted | null; stopped_at: string | null; before: Accepted[] }[];
  you: { person: string; name: string; seat: boolean } | null;
  accept_at: string | null;
}

type Act = "accept" | "stop";
/** Whether this device can touch the button: it is asked, it can, or why it cannot. */
type Reach = "asking" | "yes" | "away" | "linux" | "unreached";
/** After one of these the same touch can succeed. After any other, something else has to change first. */
const AGAIN = new Set(["away", "network", "changed"]);

const SAID = {
  en: {
    once: (name: string) => `You accept once, as ${name}, for this ceremony.`,
    onceMore: (name: string) => `You accept again, as ${name}, for this ceremony.`,
    onceNew: (name: string, version: number, before: number) => `You accept version ${version}, as ${name}, for this ceremony. It takes the place of version ${before}.`,
    kept: "Kept with it: your login, the version of this text and the time.",
    lawyer: "A lawyer has not read this text.",
    version: (version: number, when: string) => `Version ${version}, ${when}.`,
    accepted: "You accepted on ",
    stopped: "You stopped on ",
    stays: "What was made before stays shared.",
    waits: "A new version of the text waits for you.",
    until: (version: number) => `Version ${version}, which you accepted, holds until then.`,
    after: (version: number) => `Version ${version} came later. This ceremony is closed, so nobody accepts it here, and the version you accepted holds.`,
    earlier: (version: number) => `Read version ${version}, which you accepted`,
    closeEarlier: (version: number) => `Close version ${version}`,
    read: "Read the text",
    close: "Close the text",
    fold: "Close",
    who: "Who has accepted",
    others: "Not in the agreement now",
    on: (version: number) => `version ${version}, `,
    notYet: "has not accepted yet",
    hasStopped: "stopped on ",
    asking: "Looking for the companion's page…",
    retry: "Try again",
    agreement: "Agreement",
    readVersion: (version: number) => `Read version ${version}`,
    away: "The companion's page, where the button is kept, does not answer now.",
    linux: "Agents work on Linux computers, so this one cannot say that it is you.",
    unreached: "This device does not reach the companion's page, which knows you by your own login. Connect it to your network, then try again.",
    where: {
      linux: { accept: "Touch the button on your phone or your tablet: here, or on the companion's page, where you touch the second line at the top, then \"Read the six points\".", stop: "Stop on your phone or your tablet: here, or on the companion's page, where you touch the second line at the top, then \"Read the six points\" and \"How to stop\"." },
      unreached: { accept: "The same button is on that page: touch the second line at the top, then \"Read the six points\".", stop: "You can stop on that page too: touch the second line at the top, then \"Read the six points\" and \"How to stop\"." },
    },
    lost: "Miadi does not say now who accepted.",
    lostKept: "What you touched on the companion's page is kept. Miadi does not say now who accepted.",
    ready: "Show the button again",
    stopping: "How to stop",
    closeStopping: "Keep it as it is",
    stop: "Stop for what comes after",
    plan: "What you add from now on will not be part of the shared creation.",
    planStays: "What we already made stays shared.",
    other: "Lire en français",
    nothing: { accept: "Nothing was kept.", stop: "Nothing changed: you are still in the agreement." },
    refused: {
      login: ["That was not a touch from a device of yours.", "Use your phone or your tablet."],
      device: ["That device cannot say that it is you.", "Use your phone or your tablet."],
      network: ["Your network did not say which device it was.", "Try again in a moment."],
      guest: ["This host does not ask yet who the people of your network are.", ""],
      away: ["Miadi did not answer in time.", "Try again in a moment."],
      nobody: ["Miadi knows nobody by that device's login.", "An administrator can add it to your profile."],
      seat: ["The person of that device's login has no seat in this ceremony.", "Whoever facilitates it can give a seat."],
      other: ["That device is signed in to its network as another person than this page.", "Use a device of your own."],
      changed: ["The text changed since you read it.", "Read it again, then touch the button."],
      failed: ["It did not work.", ""],
    } as Record<string, [string, string]>,
  },
  fr: {
    once: (name: string) => `Vous acceptez une fois, comme ${name}, pour cette cérémonie.`,
    onceMore: (name: string) => `Vous acceptez à nouveau, comme ${name}, pour cette cérémonie.`,
    onceNew: (name: string, version: number, before: number) => `Vous acceptez la version ${version}, comme ${name}, pour cette cérémonie. Elle prend la place de la version ${before}.`,
    kept: "On garde avec cela votre compte, la version de ce texte et l'heure.",
    lawyer: "Aucun avocat n'a lu ce texte.",
    version: (version: number, when: string) => `Version ${version}, ${when}.`,
    accepted: "Vous avez accepté le ",
    stopped: "Vous avez arrêté le ",
    stays: "Ce qui était déjà fait reste partagé.",
    waits: "Une nouvelle version du texte vous attend.",
    until: (version: number) => `La version ${version}, que vous avez acceptée, tient jusque-là.`,
    after: (version: number) => `La version ${version} est venue plus tard. Cette cérémonie est fermée : personne ne l'accepte ici, et la version que vous avez acceptée tient.`,
    earlier: (version: number) => `Lire la version ${version}, que vous avez acceptée`,
    closeEarlier: (version: number) => `Fermer la version ${version}`,
    read: "Lire le texte",
    close: "Fermer le texte",
    fold: "Fermer",
    who: "Qui a accepté",
    others: "Pas dans l'accord pour le moment",
    on: (version: number) => `version ${version}, `,
    notYet: "n'a pas encore accepté",
    hasStopped: "a arrêté le ",
    asking: "Recherche de la page du compagnon…",
    retry: "Essayer encore",
    agreement: "Accord",
    readVersion: (version: number) => `Lire la version ${version}`,
    away: "La page du compagnon, où le bouton est gardé, ne répond pas en ce moment.",
    linux: "Des agents travaillent sur les ordinateurs Linux, celui-ci ne peut donc pas dire que c'est vous.",
    unreached: "Cet appareil n'atteint pas la page du compagnon, qui vous connaît par votre propre compte. Connectez-le à votre réseau, puis essayez encore.",
    where: {
      linux: { accept: "Touchez le bouton sur votre téléphone ou votre tablette : ici, ou sur la page du compagnon, où vous touchez la deuxième ligne du haut, puis « Lire les six points ».", stop: "Arrêtez sur votre téléphone ou votre tablette : ici, ou sur la page du compagnon, où vous touchez la deuxième ligne du haut, puis « Lire les six points » et « Comment arrêter »." },
      unreached: { accept: "Le même bouton est sur cette page : touchez la deuxième ligne du haut, puis « Lire les six points ».", stop: "Vous pouvez aussi arrêter sur cette page : touchez la deuxième ligne du haut, puis « Lire les six points » et « Comment arrêter »." },
    },
    lost: "Miadi ne dit pas en ce moment qui a accepté.",
    lostKept: "Ce que vous avez touché sur la page du compagnon est gardé. Miadi ne dit pas en ce moment qui a accepté.",
    ready: "Montrer encore le bouton",
    stopping: "Comment arrêter",
    closeStopping: "Laisser comme c'est",
    stop: "Arrêter pour la suite",
    plan: "Ce que vous ajouterez à partir de maintenant ne fera pas partie de la création partagée.",
    planStays: "Ce que nous avons déjà fait reste partagé.",
    other: "Read in English",
    nothing: { accept: "Rien n'a été gardé.", stop: "Rien n'a changé : vous êtes encore dans l'accord." },
    refused: {
      login: ["Ce n'était pas le geste d'un de vos appareils.", "Prenez votre téléphone ou votre tablette."],
      device: ["Cet appareil ne peut pas dire que c'est vous.", "Prenez votre téléphone ou votre tablette."],
      network: ["Votre réseau n'a pas dit de quel appareil il s'agissait.", "Essayez encore dans un moment."],
      guest: ["Cet hôte ne demande pas encore qui sont les personnes de votre réseau.", ""],
      away: ["Miadi n'a pas répondu à temps.", "Essayez encore dans un moment."],
      nobody: ["Miadi ne connaît personne par le compte de cet appareil.", "Une personne qui administre peut l'ajouter à votre profil."],
      seat: ["La personne du compte de cet appareil n'a pas de place dans cette cérémonie.", "La personne qui l'anime peut en donner une."],
      other: ["Cet appareil est connecté à son réseau comme une autre personne que cette page.", "Prenez un appareil à vous."],
      changed: ["Le texte a changé depuis que vous l'avez lu.", "Relisez-le, puis touchez le bouton."],
      failed: ["Cela n'a pas marché.", ""],
    } as Record<string, [string, string]>,
  },
};

const ICON = { flex: "0 0 auto" } as const;
const PRESS = "miadi-press inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 text-left text-sm";
const locale = (lang: Lang) => (lang === "fr" ? "fr-CA" : "en-GB");
const day = (date: string, lang: Lang) => new Date(`${date}T12:00:00`).toLocaleDateString(locale(lang), { day: "numeric", month: "long", year: "numeric" });

/** A moment, kept on one line. */
function When({ iso, lang }: { iso: string; lang: Lang }) {
  const words = new Date(iso).toLocaleString(locale(lang), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return <time dateTime={iso} className="whitespace-nowrap">{words}</time>;
}

/** A line with its state in front. */
function Line({ icon: Icon, tone = "text-muted-foreground", spin, role, children }: { icon: LucideIcon; tone?: string; spin?: boolean; role?: "alert" | "status"; children: ReactNode }) {
  return (
    <p role={role} className="flex items-start gap-2">
      <Icon aria-hidden size={16} strokeWidth={1.9} style={ICON} className={`mt-0.5 ${tone} ${spin ? "motion-safe:animate-spin" : ""}`} />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Points({ text, lang, titled }: { text: Text; lang: Lang; titled?: boolean }) {
  const version = SAID[lang].version(text.version, day(text.date, lang));
  return (
    <>
      {titled && <h3 className="font-medium">{version}</h3>}
      <ol className="list-decimal space-y-2 pl-6 leading-relaxed marker:text-muted-foreground">
        {text.points[lang].map((point, i) => <li key={i}>{point}</li>)}
      </ol>
      <p>{SAID[lang].lawyer}</p>
      {!titled && <p className="text-muted-foreground">{version}</p>}
    </>
  );
}

/** Whether the companion's page just sent the person back here, from which touch, and its code if it refused. The address is then cleaned. */
function takeReturn(): { act: Act; refused: string | null } | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("agreement_refused");
  if (!url.searchParams.has("agreement") && code === null) return null;
  const act = url.searchParams.get("agreement_act") === "stop" ? "stop" : "accept";
  for (const name of ["agreement", "agreement_refused", "agreement_act"]) url.searchParams.delete(name);
  window.history.replaceState(window.history.state, "", url);
  return { act, refused: code === null ? null : Object.hasOwn(SAID.en.refused, code) ? code : "failed" };
}

/** `foot`: the last place of the page, for a ceremony where nobody holds the agreement. `onShown`: whether it stands at the top. */
export function CeremonyAgreement({ ceremonyId, closed, foot, onShown }: { ceremonyId: string; closed: boolean; foot: HTMLElement | null; onShown?: (shown: boolean) => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  // The card is one closed line until it is touched, or until the address asks for it.
  const [unfolded, setUnfolded] = useState(false);
  const [open, setOpen] = useState(false);
  const [older, setOlder] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [refused, setRefused] = useState<{ act: Act; code: string } | null>(null);
  const [returned, setReturned] = useState(false);
  // How many times the address brought somebody here: each time the card comes into view.
  const [brought, setBrought] = useState(0);
  const [reach, setReach] = useState<Reach>("asking");
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState(false);
  const [lost, setLost] = useState(false);
  const [reading, setReading] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLButtonElement>(null);
  const folding = useRef(false);
  // The button a person asked for with "Try again": the focus goes to it when it is there.
  const awaited = useRef<Act | null>(null);
  const buttons = useRef<Partial<Record<Act, HTMLButtonElement | null>>>({});
  const ids = useId();

  const read = useCallback(async () => {
    for (const wait of [0, 1500, 4000]) {
      if (wait) await new Promise((done) => setTimeout(done, wait));
      const r = await fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/agreement`, { cache: "no-store" }).catch(() => null);
      if (r?.ok) {
        setAnswer((await r.json()) as Answer);
        return setLost(false);
      }
      if (r && r.status < 500) break;
    }
    setLost(true);
  }, [ceremonyId]);

  useEffect(() => {
    if (navigator.language?.toLowerCase().startsWith("fr")) setLang("fr");
    // The address says it once, so a second run of this effect finds nothing and changes nothing.
    const back = takeReturn();
    if (back) {
      setReturned(true);
      setUnfolded(true);
      setBrought((times) => times + 1);
      setRefused(back.refused === null ? null : { act: back.act, code: back.refused });
      if (back.refused !== null && back.act === "stop") setStopping(true);
    }
    void read();
    // Going back from the companion's page shows this page as it was left: it reads who accepted again.
    const shown = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setSending(false);
      void read();
    };
    const named = () => {
      if (window.location.hash !== "#agreement") return;
      setUnfolded(true);
      setBrought((times) => times + 1);
    };
    named();
    window.addEventListener("pageshow", shown);
    window.addEventListener("hashchange", named);
    return () => {
      window.removeEventListener("pageshow", shown);
      window.removeEventListener("hashchange", named);
    };
  }, [read]);

  const seated = answer?.you?.seat === true;
  const stands = answer && agreementPlace({ shared: answer.shared_creation, seated, closed });
  const unread = !answer && lost && returned;
  const there = unread || stands === "top" || (stands === "foot" && foot !== null);
  useEffect(() => { onShown?.(unread || stands === "top"); }, [stands, unread, onShown]);

  // Whoever comes back from the touch, or by its address, finds the card with what it says now, while the page above fills.
  useEffect(() => {
    if (!there || brought === 0 || !card.current) return;
    card.current.scrollIntoView({ block: "start" });
    return holdInView(card.current);
  }, [there, stands, brought]);

  const fold = () => {
    setUnfolded(false);
    setOpen(false);
    setStopping(false);
    setRefused(null);
    setBrought(0);
    // The bar's link leads here again only if the address has left it.
    if (window.location.hash === "#agreement") window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    folding.current = true;
  };
  // Closed from its end, the card is far shorter: the person is brought back to its line.
  useEffect(() => {
    if (unfolded || !folding.current) return;
    folding.current = false;
    line.current?.focus({ preventScroll: true });
    card.current?.scrollIntoView({ block: "nearest" });
  }, [unfolded]);

  const known = answer !== null;
  const acceptAt = answer?.accept_at ?? null;
  useEffect(() => {
    if (!known || !seated) return;
    if (!acceptAt) return setReach("away");
    if (/Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent)) return setReach("linux");
    let live = true;
    setReach("asking");
    fetch(new URL("/api/health", acceptAt), { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(5000) }).then(
      () => live && setReach("yes"),
      () => live && setReach("unreached"),
    );
    return () => {
      live = false;
    };
  }, [known, seated, acceptAt, tries]);

  useEffect(() => {
    if (reach === "asking" || awaited.current === null) return;
    buttons.current[awaited.current]?.focus();
    awaited.current = null;
  }, [reach, refused]);

  const said = SAID[lang];
  const warning = refused && <Line icon={TriangleAlert} tone="text-red-700 dark:text-red-400" role="alert">{[said.refused[refused.code][0], said.nothing[refused.act], said.refused[refused.code][1]].filter(Boolean).join(" ")}</Line>;
  const busy = reading || (reach === "asking" && answer !== null);
  const tryAgain = (act: Act) => {
    if (busy) return;
    awaited.current = act;
    // The address of the companion's page is in Miadi's answer, so that is read again too.
    if (!answer || reach === "away") {
      setReading(true);
      void read().finally(() => setReading(false));
    }
    setTries(tries + 1);
  };
  const again = (act: Act) => (
    <button type="button" onClick={() => tryAgain(act)} aria-disabled={busy} aria-busy={busy} className={PRESS}>
      {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <RefreshCw aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
      {said.retry}
    </button>
  );

  const muted = stands === "foot" && !unfolded;
  const Turn = unfolded ? ChevronUp : ChevronDown;
  /** The line that opens the card and closes it, and stays its heading. Open, it says so in its name: the button that accepts has the same words. */
  const header = (title: string, beside?: string) => (
    <div className={cn("flex items-center gap-3", unfolded && "pb-2 pl-4 pr-6 pt-3")}>
      <h2 className="min-w-0 flex-1">
        <button
          ref={line}
          type="button"
          onClick={unfolded ? fold : () => setUnfolded(true)}
          aria-expanded={unfolded}
          aria-controls={unfolded ? `${ids}-card` : undefined}
          aria-label={unfolded ? `${said.fold}: ${title}` : undefined}
          className={cn("miadi-press flex min-h-[44px] w-full items-center gap-2 rounded-md text-left text-sm", unfolded ? "px-2" : muted ? "px-1 text-muted-foreground" : "px-3 py-1.5")}
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1">
            {/* The dot stays with the title, so a second row never starts with it. */}
            <span className={cn(unfolded ? "text-lg font-semibold leading-snug tracking-tight" : !muted && "font-medium")}>{title}{!unfolded && beside && <span className="font-normal text-muted-foreground"> ·</span>}</span>
            {!unfolded && beside && <span className={cn("min-w-0 [overflow-wrap:anywhere]", !muted && "text-muted-foreground")}>{beside}</span>}
          </span>
          <Turn aria-hidden size={16} strokeWidth={1.9} style={ICON} className="text-muted-foreground" />
        </button>
      </h2>
      {unfolded && (
        <button type="button" lang={lang === "en" ? "fr" : "en"} onClick={() => setLang(lang === "en" ? "fr" : "en")} className="miadi-press inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 text-sm" aria-label={said.other} title={said.other}>
          <Languages aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {lang === "en" ? "FR" : "EN"}
        </button>
      )}
    </div>
  );

  // The person came back from the companion's page and Miadi does not answer: what that page said is not lost.
  if (unread) {
    return (
      <Card ref={card} id="agreement" className="scroll-mt-12" lang={lang}>
        {header(said.agreement)}
        {unfolded && (
          <CardContent id={`${ids}-card`} className="space-y-4 text-sm">
            {warning}
            <Line icon={Unplug} role="status">{refused ? said.lost : said.lostKept}</Line>
            {again("accept")}
          </CardContent>
        )}
      </Card>
    );
  }
  if (!answer || !there) return null;
  const { text, people } = answer;
  const mine = seated ? people.find((one) => one.person === answer.you?.person) ?? null : null;
  const outdated = mine?.holds === true && mine.accepted?.current === false;
  const waits = outdated && !closed;
  const offered = seated && !closed && (!mine?.holds || waits);
  const holding = people.filter((one) => one.holds);
  const others = people.filter((one) => !one.holds && (one.seat || one.accepted));
  // The versions this person accepted before, the latest first. The words they read are theirs to read again.
  const before = answer.earlier_texts.filter((one) => [mine?.accepted, ...(mine?.before ?? [])].some((mineOne) => mineOne?.sha256 === one.sha256)).sort((a, b) => b.version - a.version);

  const touch = (act: Act, label: string) => {
    const back = new URL(window.location.href);
    if (act === "stop") back.searchParams.set("agreement_act", act);
    const fields = { act, ceremony: answer.ceremony, version: String(text.version), sha256: text.sha256, lang, person: answer.you?.person ?? "", back: back.toString() };
    const Icon = sending ? LoaderCircle : act === "accept" ? Handshake : CirclePause;
    return (
      <form method="post" action={acceptAt ?? undefined} onSubmit={() => setSending(true)}>
        {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        <Button ref={(button) => { buttons.current[act] = button; }} type="submit" disabled={sending} className="h-auto min-h-[44px] w-full whitespace-normal text-left sm:w-auto">
          <Icon aria-hidden strokeWidth={1.9} className={sending ? "motion-safe:animate-spin" : ""} />
          {label}
        </Button>
      </form>
    );
  };
  /** The button of a touch, or why this device cannot make it now and where the person can. */
  const place = (act: Act, label: string) => {
    if (refused?.act === act && !AGAIN.has(refused.code)) {
      return (
        <button type="button" onClick={() => { awaited.current = act; setRefused(null); }} className={PRESS}>
          <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {said.ready}
        </button>
      );
    }
    if (reach === "yes") return touch(act, label);
    return (
      <div className="space-y-3">
        {reach === "asking" ? <Line icon={LoaderCircle} spin role="status">{said.asking}</Line> : <Line icon={Unplug} role="status">{said[reach]}</Line>}
        {(reach === "linux" || reach === "unreached") && (
          <div className="space-y-1 pl-6">
            <p>{said.where[reach][act]}</p>
            {acceptAt && <p className="break-all font-mono text-xs text-muted-foreground">{new URL(acceptAt).origin}</p>}
          </div>
        )}
        {reach !== "linux" && (reach !== "asking" || tries > 0) && again(act)}
      </div>
    );
  };

  const beside = agreementLine(lang, { holding: holding.map((one) => one.name), accepted: mine?.holds ? mine.accepted?.at : null, waits });
  const drawn = (
    <Card ref={card} id="agreement" className={cn("scroll-mt-12", muted && "border-0 bg-transparent shadow-none")} lang={lang}>
      {header(text.title[lang], beside)}
      {unfolded && <CardContent id={`${ids}-card`} className="space-y-4 text-sm">
        {!(refused?.act === "stop" && mine?.holds && !closed) && warning}
        {waits && mine?.accepted && (
          <div className="space-y-1">
            <Line icon={CircleDashed} tone="text-foreground"><span className="font-medium">{said.waits}</span></Line>
            <p className="pl-6 text-muted-foreground">{said.until(mine.accepted.version)}</p>
          </div>
        )}
        {mine?.holds && !waits && mine.accepted && (
          <div className="space-y-1">
            <Line icon={CircleCheck}>{said.accepted}<When iso={mine.accepted.at} lang={lang} /></Line>
            {outdated && <p className="pl-6 text-muted-foreground">{said.after(text.version)}</p>}
          </div>
        )}
        {mine?.stopped_at && (
          <div className="space-y-1">
            <Line icon={CirclePause}>{said.stopped}<When iso={mine.stopped_at} lang={lang} /></Line>
            <p className="pl-6 text-muted-foreground">{said.stays}</p>
          </div>
        )}

        {!offered && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`${ids}-text`} className={PRESS}>
            {open ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {open ? said.close : outdated ? said.readVersion(text.version) : said.read}
          </button>
        )}
        <div id={`${ids}-text`} hidden={!offered && !open} className="space-y-3"><Points text={text} lang={lang} /></div>

        {offered && (
          <div className="space-y-2">
            {place("accept", text.button[lang])}
            {reach === "yes" && !(refused?.act === "accept" && !AGAIN.has(refused.code)) && (
              <p className="text-muted-foreground">
                {waits && mine?.accepted ? said.onceNew(answer.you?.name ?? "", text.version, mine.accepted.version) : mine?.accepted ? said.onceMore(answer.you?.name ?? "") : said.once(answer.you?.name ?? "")} {said.kept}
              </p>
            )}
          </div>
        )}

        {before.map((one) => (
          <div key={one.sha256} className="space-y-3">
            <button type="button" onClick={() => setOlder(older === one.sha256 ? null : one.sha256)} aria-expanded={older === one.sha256} aria-controls={`${ids}-${one.version}`} className={PRESS}>
              {older === one.sha256 ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <History aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              {older === one.sha256 ? said.closeEarlier(one.version) : said.earlier(one.version)}
            </button>
            <div id={`${ids}-${one.version}`} hidden={older !== one.sha256} className="space-y-3 rounded-md border p-3"><Points text={one} lang={lang} titled /></div>
          </div>
        ))}

        {holding.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="font-medium">{said.who}</h3>
            <ul className="space-y-1">
              {holding.map((one) => (
                <li key={one.person}>
                  <Line icon={CircleCheck}>{one.name} <span className="text-muted-foreground">{one.accepted && !one.accepted.current && said.on(one.accepted.version)}{one.accepted && <When iso={one.accepted.at} lang={lang} />}</span></Line>
                </li>
              ))}
            </ul>
          </div>
        )}
        {others.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="font-medium">{said.others}</h3>
            <ul className="space-y-1">
              {others.map((one) => (
                <li key={one.person}>
                  <Line icon={one.stopped_at ? CirclePause : CircleDashed}>{one.name} <span className="text-muted-foreground">{one.stopped_at ? <>{said.hasStopped}<When iso={one.stopped_at} lang={lang} /></> : said.notYet}</span></Line>
                </li>
              ))}
            </ul>
          </div>
        )}

        {mine?.holds && !closed && (
          <div className="space-y-3">
            <button type="button" onClick={() => setStopping(!stopping)} aria-expanded={stopping} aria-controls={`${ids}-stop`} className={PRESS}>
              {stopping ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              {stopping ? said.closeStopping : said.stopping}
            </button>
            <div id={`${ids}-stop`} hidden={!stopping} className="space-y-3 rounded-md border border-foreground/40 p-3">
              <Line icon={CirclePause}>{said.plan}</Line>
              <Line icon={CircleCheck}>{said.planStays}</Line>
              {refused?.act === "stop" && warning}
              {stopping && place("stop", said.stop)}
            </div>
          </div>
        )}
        {offered && (
          <button type="button" onClick={fold} className={PRESS}>
            <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            {said.fold}
          </button>
        )}
      </CardContent>}
    </Card>
  );
  return stands === "foot" && foot ? createPortal(drawn, foot) : drawn;
}
