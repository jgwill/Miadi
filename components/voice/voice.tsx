"use client";

/**
 * The app's Record and Hear controls, over @miadi/capture-ui's dictation and
 * speech: Record turns what a person says into text to read and correct (or,
 * with `onText` sending it, into an act done the moment they press Stop);
 * Hear reads a text aloud in its language with the browser's own voice.
 * Used by the turn composer, the memory boxes and the Author's Desk.
 * jgwill/Miadi#884
 */

import { DictationButton, HearButton, useDictation, useSpeech, type Transcript } from "@miadi/capture-ui";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** POST the take to a transcription door; the door answers `{ text, language }` or `{ error }`. */
export async function transcribeAt(endpoint: string, audio: Blob): Promise<Transcript> {
  const form = new FormData();
  form.append("audio", audio);
  const res = await fetch(endpoint, { method: "POST", body: form, credentials: "include" });
  const body = (await res.json().catch(() => ({}))) as { text?: string; language?: string; error?: string; message?: string };
  if (!res.ok || typeof body.text !== "string") throw new Error(body.error ?? body.message ?? `The take could not be transcribed (HTTP ${res.status}). Type it instead.`);
  return { text: body.text, ...(body.language ? { language: body.language } : {}) };
}

/** Put a transcript after what is already in a box. */
export function appendSaid(prior: string, heard: string): string {
  return prior.trim() ? `${prior.trimEnd()} ${heard.trim()}` : heard.trim();
}

export interface RecordButtonProps {
  onText: (transcript: Transcript) => void | Promise<void>;
  /** The transcription door. Default `/api/voice/transcribe`. */
  endpoint?: string;
  labels?: { record?: string; stop?: string; transcribing?: string };
  /** Replaces the default button classes, for a surface with its own look (the Author's Desk). */
  className?: string;
  disabled?: boolean;
}

export function RecordButton({ onText, endpoint = "/api/voice/transcribe", labels, className, disabled }: RecordButtonProps) {
  const dictation = useDictation({ transcribe: (audio) => transcribeAt(endpoint, audio), onText });
  if (!dictation.supported) return null;
  return (
    <span className="inline-flex max-w-full flex-col items-start gap-1">
      <DictationButton
        dictation={dictation}
        labels={labels}
        disabled={disabled}
        className={className ?? cn(
          buttonVariants({ variant: "outline" }),
          "gap-2 tabular-nums max-sm:h-11 data-[dictation-state=recording]:border-red-500/60 data-[dictation-state=recording]:text-red-600 dark:data-[dictation-state=recording]:text-red-400",
          "before:size-2 before:rounded-full before:bg-current before:content-[''] data-[dictation-state=recording]:before:animate-pulse",
        )}
      />
      {dictation.error && <span role="alert" className="text-xs text-destructive">{dictation.error}</span>}
    </span>
  );
}

export interface HearProps {
  text: string;
  lang?: string;
  className?: string;
  labels?: { hear?: string; stop?: string };
}

/** Hear the text read aloud; nothing renders where the browser has no voice. */
export function Hear({ text, lang, className, labels }: HearProps) {
  const speech = useSpeech();
  return <HearButton speech={speech} text={text} lang={lang} labels={labels} className={className ?? cn(buttonVariants({ variant: "ghost", size: "sm" }), "max-sm:h-11")} />;
}
