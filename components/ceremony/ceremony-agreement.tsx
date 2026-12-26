"use client";

/**
 * The agreement a person meets when they take their seat in a ceremony (jgwill/Miadi#1440,
 * `rispecs/shared-creation/SPEC.md`): the six points, and one button.
 *
 * The button posts to the companion's page, which knows the person by their network login and writes what they
 * accepted. Nothing here can accept: a sign-in on this site is a token. A device that cannot touch it reads the text
 * here, and is told why and where to touch.
 *
 * The companion's page answers with a code, and the words are this card's: an address could carry anybody's words.
 * Nothing shows to a reader with no seat before anybody accepted, nor when the answer cannot be read.
 */

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp, CircleCheck, CircleDashed, CirclePause, Handshake, History, Languages, LoaderCircle, RefreshCw, TriangleAlert, Unplug, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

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

/** Whether this device can touch the button: it is asked, it can, or why it cannot. */
type Reach = "asking" | "yes" | "unset" | "linux" | "unreached";
/** After one of these the same touch can succeed. After any other, something else has to change first. */
const AGAIN = new Set(["away", "network", "changed"]);

const SAID = {
  en: {
    once: (name: string) => `You accept once, as ${name}, for this ceremony. Kept with it: your login, the version of this text and the time.`,
    lawyer: "A lawyer has not read this text.",
    version: (version: number, when: string) => `Version ${version}, ${when}.`,
    accepted: "You accepted on ",
    stopped: "You stopped on ",
    stays: "What was made before stays shared.",
    waits: "A new version of the text waits for you.",
    until: (version: number) => `Version ${version}, which you accepted, holds until then.`,
    earlier: (version: number) => `Read version ${version}, which you accepted`,
    closeEarlier: (version: number) => `Close version ${version}`,
    read: "Read the text",
    close: "Close the text",
    who: "Who has accepted",
    others: "Not in the agreement now",
    on: (version: number) => `version ${version}, `,
    notYet: "has not accepted yet",
    hasStopped: "stopped on ",
    asking: "Looking for the page where you accept…",
    retry: "Try again",
    unset: "The page where a person accepts is not set up on this host, so nobody can touch the button here yet.",
    linux: "Agents work on Linux computers, so this one cannot say that it is you. Touch the button on your phone or your tablet.",
    unreached: "This device does not reach the page that knows you by your own login. Connect it to your network, then try again. The same button is at the top of this ceremony's conversation on that page.",
    toStop: "To stop for what comes after, use a device where that page knows you.",
    stopping: "How to stop",
    closeStopping: "Keep it as it is",
    stop: "Stop for what comes after",
    plan: "What you add from now on will not be part of the shared creation.",
    planStays: "What we already made stays shared.",
    other: "Lire en français",
    refused: {
      login: "That was not a touch from a device of yours, so nothing was kept. Touch the button on your phone or your tablet.",
      device: "That device cannot say that it is you, so nothing was kept. Touch the button on your phone or your tablet.",
      network: "Your network did not say which device it was, so nothing was kept. Try again in a moment.",
      guest: "This host does not ask yet who the people of your network are, so nothing was kept.",
      away: "Miadi did not answer in time, so nothing was kept. Try again in a moment.",
      nobody: "Miadi knows nobody by that device's login, so nothing was kept. An administrator can add it to your profile.",
      seat: "The person of that device's login has no seat in this ceremony, so nothing was kept. Whoever facilitates it can give a seat.",
      other: "That device is signed in to its network as another person than this page, so nothing was kept. Use a device of your own.",
      changed: "The text changed since you read it, so nothing was kept. Read it again below, then touch the button.",
      failed: "It could not be kept. Nothing changed.",
    } as Record<string, string>,
  },
  fr: {
    once: (name: string) => `Vous acceptez une fois, comme ${name}, pour cette cérémonie. On garde avec cela votre compte, la version de ce texte et l'heure.`,
    lawyer: "Aucun avocat n'a lu ce texte.",
    version: (version: number, when: string) => `Version ${version}, ${when}.`,
    accepted: "Vous avez accepté le ",
    stopped: "Vous avez arrêté le ",
    stays: "Ce qui était déjà fait reste partagé.",
    waits: "Une nouvelle version du texte vous attend.",
    until: (version: number) => `La version ${version}, que vous avez acceptée, tient jusque-là.`,
    earlier: (version: number) => `Lire la version ${version}, que vous avez acceptée`,
    closeEarlier: (version: number) => `Fermer la version ${version}`,
    read: "Lire le texte",
    close: "Fermer le texte",
    who: "Qui a accepté",
    others: "Pas dans l'accord pour le moment",
    on: (version: number) => `version ${version}, `,
    notYet: "n'a pas encore accepté",
    hasStopped: "a arrêté le ",
    asking: "Recherche de la page où vous acceptez…",
    retry: "Essayer encore",
    unset: "La page où une personne accepte n'est pas installée sur cet hôte : personne ne peut encore toucher le bouton ici.",
    linux: "Des agents travaillent sur les ordinateurs Linux, celui-ci ne peut donc pas dire que c'est vous. Touchez le bouton sur votre téléphone ou votre tablette.",
    unreached: "Cet appareil n'atteint pas la page qui vous connaît par votre propre compte. Connectez-le à votre réseau, puis essayez encore. Le même bouton est en haut de la conversation de cette cérémonie, sur cette page.",
    toStop: "Pour arrêter pour la suite, prenez un appareil où cette page vous connaît.",
    stopping: "Comment arrêter",
    closeStopping: "Laisser comme c'est",
    stop: "Arrêter pour la suite",
    plan: "Ce que vous ajouterez à partir de maintenant ne fera pas partie de la création partagée.",
    planStays: "Ce que nous avons déjà fait reste partagé.",
    other: "Read in English",
    refused: {
      login: "Ce n'était pas le geste d'un de vos appareils, rien n'a été gardé. Touchez le bouton sur votre téléphone ou votre tablette.",
      device: "Cet appareil ne peut pas dire que c'est vous, rien n'a été gardé. Touchez le bouton sur votre téléphone ou votre tablette.",
      network: "Votre réseau n'a pas dit de quel appareil il s'agissait, rien n'a été gardé. Essayez encore dans un moment.",
      guest: "Cet hôte ne demande pas encore qui sont les personnes de votre réseau, rien n'a été gardé.",
      away: "Miadi n'a pas répondu à temps, rien n'a été gardé. Essayez encore dans un moment.",
      nobody: "Miadi ne connaît personne par le compte de cet appareil, rien n'a été gardé. Une personne qui administre peut l'ajouter à votre profil.",
      seat: "La personne du compte de cet appareil n'a pas de place dans cette cérémonie, rien n'a été gardé. La personne qui l'anime peut en donner une.",
      other: "Cet appareil est connecté à son réseau comme une autre personne que cette page, rien n'a été gardé. Prenez un appareil à vous.",
      changed: "Le texte a changé depuis que vous l'avez lu, rien n'a été gardé. Relisez-le ci-dessous, puis touchez le bouton.",
      failed: "Cela n'a pas pu être gardé. Rien n'a changé.",
    } as Record<string, string>,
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

function Points({ text, lang }: { text: Text; lang: Lang }) {
  return (
    <>
      <ol className="list-decimal space-y-2 pl-6 leading-relaxed marker:text-muted-foreground">
        {text.points[lang].map((point, i) => <li key={i}>{point}</li>)}
      </ol>
      <p className="text-xs text-muted-foreground">{SAID[lang].version(text.version, day(text.date, lang))} {SAID[lang].lawyer}</p>
    </>
  );
}

/** Whether the companion's page just sent the person back here, and its code if it refused. The address is then cleaned. */
function takeReturn(): { refused: string | null } | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("agreement_refused");
  if (!url.searchParams.has("agreement") && code === null) return null;
  url.searchParams.delete("agreement");
  url.searchParams.delete("agreement_refused");
  window.history.replaceState(window.history.state, "", url);
  return { refused: code === null ? null : Object.hasOwn(SAID.en.refused, code) ? code : "failed" };
}

export function CeremonyAgreement({ ceremonyId, closed, onShown }: { ceremonyId: string; closed: boolean; onShown?: (shown: boolean) => void }) {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [lang, setLang] = useState<Lang>("en");
  const [open, setOpen] = useState(false);
  const [older, setOlder] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const [returned, setReturned] = useState(false);
  const [reach, setReach] = useState<Reach>("asking");
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const ids = useId();

  const read = useCallback(async () => {
    const r = await fetch(`/api/ceremony/${encodeURIComponent(ceremonyId)}/agreement`, { cache: "no-store" }).catch(() => null);
    if (r?.ok) setAnswer((await r.json()) as Answer);
  }, [ceremonyId]);

  useEffect(() => {
    if (navigator.language?.toLowerCase().startsWith("fr")) setLang("fr");
    // The address says it once, so a second run of this effect finds nothing and changes nothing.
    const back = takeReturn();
    if (back) {
      setReturned(true);
      setRefused(back.refused);
    }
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
  const visible = answer !== null && (answer.shared_creation || (seated && !closed));
  useEffect(() => { onShown?.(visible); }, [visible, onShown]);

  // Whoever comes back from the touch finds the card again, with what it says now.
  useEffect(() => {
    if (visible && returned) card.current?.scrollIntoView({ block: "start" });
  }, [visible, returned]);

  const known = answer !== null;
  const acceptAt = answer?.accept_at ?? null;
  useEffect(() => {
    if (!known || !seated) return;
    if (!acceptAt) return setReach("unset");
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

  if (!answer || !visible) return null;
  const { text, people } = answer;
  const said = SAID[lang];
  const mine = seated ? people.find((one) => one.person === answer.you?.person) ?? null : null;
  const waits = mine?.holds === true && mine.accepted?.current === false;
  const offered = seated && !closed && (!mine?.holds || waits);
  const holding = people.filter((one) => one.holds);
  const others = people.filter((one) => !one.holds && (one.seat || one.accepted));
  // The versions this person accepted before, the latest first. The words they read are theirs to read again.
  const before = answer.earlier_texts.filter((one) => [mine?.accepted, ...(mine?.before ?? [])].some((mineOne) => mineOne?.sha256 === one.sha256)).sort((a, b) => b.version - a.version);

  const touch = (act: "accept" | "stop", label: string) => {
    const fields = { act, ceremony: answer.ceremony, version: String(text.version), sha256: text.sha256, lang, person: answer.you?.person ?? "", back: window.location.href };
    const Icon = sending ? LoaderCircle : act === "accept" ? Handshake : CirclePause;
    return (
      <form method="post" action={acceptAt ?? undefined} onSubmit={() => setSending(true)}>
        {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        <Button type="submit" disabled={sending} className="h-auto min-h-[44px] w-full whitespace-normal text-left sm:w-auto">
          <Icon aria-hidden strokeWidth={1.9} className={sending ? "motion-safe:animate-spin" : ""} />
          {label}
        </Button>
      </form>
    );
  };
  const again = (
    <button type="button" onClick={() => { setRefused(null); setTries(tries + 1); }} className={PRESS}>
      <RefreshCw aria-hidden size={16} strokeWidth={1.9} style={ICON} />
      {said.retry}
    </button>
  );
  /** Why this device cannot touch the button now, or null when it can. */
  const unable = reach === "asking" ? <Line icon={LoaderCircle} spin role="status">{said.asking}</Line>
    : reach === "yes" ? null
    : <div className="space-y-3"><Line icon={Unplug} role="status">{said[reach]}</Line>{reach === "unreached" && again}</div>;

  return (
    <Card ref={card} id="agreement" className="scroll-mt-12" lang={lang}>
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 pb-3">
        <h2 className="flex min-w-0 items-start gap-2 text-lg font-semibold leading-snug tracking-tight">
          <Handshake aria-hidden size={16} strokeWidth={1.9} style={ICON} className="mt-1.5 text-muted-foreground" />
          <span>{text.title[lang]}</span>
        </h2>
        <button type="button" lang={lang === "en" ? "fr" : "en"} onClick={() => setLang(lang === "en" ? "fr" : "en")} className="miadi-press inline-flex min-h-[44px] items-center gap-1.5 rounded-md border px-3 text-sm" aria-label={said.other} title={said.other}>
          <Languages aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {lang === "en" ? "FR" : "EN"}
        </button>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {refused && <Line icon={TriangleAlert} tone="text-red-700 dark:text-red-400" role="alert">{said.refused[refused]}</Line>}
        {waits && mine?.accepted && (
          <div className="space-y-1">
            <Line icon={CircleDashed} tone="text-foreground"><span className="font-medium">{said.waits}</span></Line>
            <p className="pl-6 text-muted-foreground">{said.until(mine.accepted.version)}</p>
          </div>
        )}
        {mine?.holds && !waits && mine.accepted && <Line icon={CircleCheck}>{said.accepted}<When iso={mine.accepted.at} lang={lang} /></Line>}
        {mine?.stopped_at && <Line icon={CirclePause}>{said.stopped}<When iso={mine.stopped_at} lang={lang} />. {said.stays}</Line>}

        {!offered && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={`${ids}-text`} className={PRESS}>
            {open ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {open ? said.close : said.read}
          </button>
        )}
        <div id={`${ids}-text`} hidden={!offered && !open} className="space-y-3"><Points text={text} lang={lang} /></div>

        {offered && (refused && !AGAIN.has(refused) ? again : unable ?? (
          <div className="space-y-2">
            {touch("accept", text.button[lang])}
            <p className="text-muted-foreground">{said.once(answer.you?.name ?? "")}</p>
          </div>
        ))}

        {before.map((one) => (
          <div key={one.sha256} className="space-y-3">
            <button type="button" onClick={() => setOlder(older === one.sha256 ? null : one.sha256)} aria-expanded={older === one.sha256} aria-controls={`${ids}-${one.version}`} className={PRESS}>
              {older === one.sha256 ? <ChevronUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <History aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              {older === one.sha256 ? said.closeEarlier(one.version) : said.earlier(one.version)}
            </button>
            <div id={`${ids}-${one.version}`} hidden={older !== one.sha256} className="space-y-3 rounded-md border p-3"><Points text={one} lang={lang} /></div>
          </div>
        ))}

        {holding.length > 0 && (
          <div className="space-y-1.5">
            <h3 className="font-medium">{said.who}</h3>
            <ul className="space-y-1">
              {holding.map((one) => (
                <li key={one.person}>
                  <Line icon={CircleCheck} tone="text-foreground">{one.name} <span className="text-muted-foreground">{one.accepted && !one.accepted.current && said.on(one.accepted.version)}{one.accepted && <When iso={one.accepted.at} lang={lang} />}</span></Line>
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
              {unable ? <>{unable}{reach !== "asking" && <p className="pl-6 text-muted-foreground">{said.toStop}</p>}</> : stopping && touch("stop", said.stop)}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
