"use client";

/**
 * The language a person's answers are written in, on their profile: one of the
 * languages /admin → Config offers, or the platform's default. Used on /me and
 * on an admin's page for a person or an agent. jgwill/Miadi#1013
 */

import { useEffect, useState } from "react";
import { CircleX, LoaderCircle } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/community/client";

const PLATFORM = "platform";

interface Choices {
  languages: { tag: string; name: string; native: string }[];
  platform_default: string;
}

/** "français (French)", or "English" when both names are one. */
export function languageLabel(l: { name: string; native: string }): string {
  return l.native.toLowerCase() !== l.name.toLowerCase() ? `${l.native} (${l.name})` : l.name;
}

/** `value` is the profile's tag, "" for the platform's default. */
export function OutputLanguageSelect({ id, value, onChange }: { id: string; value: string; onChange: (tag: string) => void }) {
  const [choices, setChoices] = useState<Choices | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api<Choices & { error?: string }>("/api/circles/memory/languages").then((r) => {
      if (!live) return;
      if (r.ok) setChoices(r.data);
      else setFailed(r.data.error ?? `HTTP ${r.status}`);
    }, (err: unknown) => {
      if (live) setFailed(err instanceof Error ? err.message : String(err));
    });
    return () => {
      live = false;
    };
  }, []);
  if (failed) return <p role="alert" className="flex items-center gap-1.5 text-xs text-red-700 dark:text-[#ff7b72]"><CircleX className="size-3.5 shrink-0" strokeWidth={1.9} aria-hidden="true" />The languages offered could not be read: {failed}</p>;
  if (!choices) return <p className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status"><LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" strokeWidth={1.9} aria-hidden="true" />Reading the languages offered…</p>;
  const platform = choices.languages.find((l) => l.tag === choices.platform_default);
  const offered = choices.languages.some((l) => l.tag === value);
  return (
    <Select value={value || PLATFORM} onValueChange={(v) => onChange(v === PLATFORM ? "" : v)}>
      <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={PLATFORM}>Platform default{platform ? ` (${platform.native})` : ""}</SelectItem>
        {choices.languages.map((l) => <SelectItem key={l.tag} value={l.tag}>{languageLabel(l)}</SelectItem>)}
        {value && !offered && <SelectItem value={value}>{value}, no longer offered</SelectItem>}
      </SelectContent>
    </Select>
  );
}
