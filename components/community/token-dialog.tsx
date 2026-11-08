"use client";

/**
 * The one place a token is created and handed over. A dialog in the middle of
 * the screen: name the token, create it, and the secret appears underneath in
 * the same box with a Copy button. The secret is shown once, so a stray click
 * outside or Escape does not close the box once it is there; Done or the X does.
 *
 * Two ways in:
 *  - `endpoint`: the dialog asks for a name and POSTs `{ label }` there
 *    (`/api/identity/tokens`, `/api/identity/people/<id>/tokens`).
 *  - `secret`: the token was already created by a larger act (registering,
 *    bringing a person in); the dialog opens straight on it.
 */

import React from "react";
import { Check, Copy, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/community/client";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  /** POST `{ label }` here to create the token. */
  endpoint?: string;
  /** A token created elsewhere, shown at once. */
  secret?: string | null;
  /** Called with the new token after `endpoint` created it. */
  onIssued?: (token: string) => void;
};

/**
 * Copy with a fallback that stays inside the dialog. `navigator.clipboard`
 * does not exist on a non-secure origin, and a textarea appended to <body>
 * would be pulled back out of focus by the dialog's focus trap, so the
 * fallback selects the token field itself.
 */
async function copyFrom(field: HTMLInputElement | null, text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  if (!field) return false;
  try {
    field.focus();
    field.select();
    return document.execCommand("copy");
  } catch {
    return false;
  }
}

export function TokenDialog({ open, onOpenChange, title, description, endpoint, secret, onIssued }: Props) {
  const [label, setLabel] = React.useState("");
  const [token, setToken] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [copy, setCopy] = React.useState<"idle" | "done" | "failed">("idle");
  const fieldRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setLabel("");
    setToken(secret ?? null);
    setBusy(false);
    setError(null);
    setCopy("idle");
  }, [open, secret]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!endpoint || !label.trim()) return;
    setBusy(true);
    setError(null);
    const r = await api<{ token: string }>(endpoint, { method: "POST", json: { label: label.trim() } });
    setBusy(false);
    if (!r.ok || !r.data.token) return setError(r.data.error ?? `Could not create the token (HTTP ${r.status})`);
    setToken(r.data.token);
    onIssued?.(r.data.token);
  }

  async function onCopy() {
    if (!token) return;
    const ok = await copyFrom(fieldRef.current, token);
    setCopy(ok ? "done" : "failed");
    if (!ok) fieldRef.current?.select();
  }

  const holdOpen = (e: Event) => { if (token) e.preventDefault(); };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onInteractOutside={holdOpen} onEscapeKeyDown={holdOpen}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-muted-foreground" aria-hidden="true" />{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {endpoint && (
          <form onSubmit={create} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="token-dialog-label">Token name</Label>
              <Input id="token-dialog-label" autoFocus required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="laptop, phone, ci…" disabled={busy || !!token} />
            </div>
            {!token && <Button type="submit" className="w-full" disabled={busy || !label.trim()}>{busy ? "Creating…" : "Create token"}</Button>}
            {error && <p className="text-sm text-red-700 dark:text-red-400" role="alert">{error}</p>}
          </form>
        )}

        {token && (
          <div className="space-y-2 rounded-md border border-amber-400/70 bg-amber-50 p-3 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100" role="status" aria-live="polite">
            <p className="text-sm font-medium">Copy it now. It will not be shown again.</p>
            <div className="flex gap-2">
              <Input ref={fieldRef} readOnly value={token} aria-label="New token" className="bg-background font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button type="button" variant="secondary" onClick={onCopy} className="shrink-0">
                {copy === "done" ? <Check className="mr-1.5 h-4 w-4" aria-hidden="true" /> : <Copy className="mr-1.5 h-4 w-4" aria-hidden="true" />}
                {copy === "done" ? "Copied" : "Copy"}
              </Button>
            </div>
            {copy === "failed" && <p className="text-xs">This browser blocked the copy. The token is selected: press Ctrl+C.</p>}
          </div>
        )}

        {token && (
          <DialogFooter>
            <Button type="button" onClick={() => onOpenChange(false)}>Done</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
