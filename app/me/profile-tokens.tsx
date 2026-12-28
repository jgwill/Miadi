"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TokenList } from "@miadi/profile-ui";
import { Ban, KeyRound, LoaderCircle, LockKeyhole, TriangleAlert, X } from "lucide-react";
import { toast } from "sonner";
import { ErrorNote, Loading } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, type Token } from "@/lib/community/client";
import { revokeWarning } from "@/lib/community/revoke-warning";

/** `inUse`: the token this browser is signed in with. `onSignedOut`: it was revoked here, so nobody is signed in any more. */
export function ProfileTokens({ canIssue, inUse, onSignedOut }: { canIssue: boolean; inUse?: string; onSignedOut: () => void }) {
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const revokeTrigger = useRef<HTMLButtonElement>(null);
  const title = useRef<HTMLDivElement>(null);

  const reload = useCallback(async () => {
    setError(null);
    const result = await api<{ tokens: Token[] }>("/api/identity/tokens", { cache: "no-store" }).catch(() => null);
    if (result?.ok) setTokens(result.data.tokens);
    else setError(result?.data.error ?? "Try loading your tokens again.");
  }, []);

  useEffect(() => { void reload(); }, [reload]);

  async function revoke(id: string) {
    setRevoking(true);
    const result = await api(`/api/identity/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => null);
    setRevoking(false);
    if (!result?.ok) return toast.error(result?.data.error ?? "Could not revoke the token");
    setConfirmId(null);
    if (id === inUse) {
      toast.success("Token revoked. You are signed out here.");
      return onSignedOut();
    }
    setTokens((records) => records?.map((token) => token.id === id ? { ...token, revoked_at: new Date().toISOString() } : token) ?? null);
    title.current?.focus();
    toast.success("Token revoked");
  }

  return (
    <Card>
      <CardHeader className="flex flex-wrap flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1.5">
          <CardTitle ref={title} tabIndex={-1}>My tokens</CardTitle>
          <CardDescription>Issue a token for each device or site you connect to Miadi.</CardDescription>
        </div>
        {canIssue && (
          <Button onClick={() => setIssuing(true)} className="miadi-press bg-primary">
            <KeyRound strokeWidth={1.9} aria-hidden="true" />Issue a token
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {canIssue ? (
          <TokenDialog open={issuing} onOpenChange={setIssuing} title="New token" description="Name it after the device or tool that will hold it, so you know what to revoke." endpoint="/api/identity/tokens" onIssued={() => void reload()} />
        ) : (
          <p className="flex items-start gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground" role="status">
            <LockKeyhole size={16} strokeWidth={1.9} aria-hidden="true" className="mt-0.5 shrink-0" />
            An admin can enable API access so you can issue tokens.
          </p>
        )}
        {error ? (
          <ErrorNote title="Could not load tokens" message={error} onAgain={() => void reload()} />
        ) : tokens === null ? (
          <Loading />
        ) : (
          <TokenList
            tokens={tokens}
            renderActions={(token) => (
              <Button
                variant="ghost"
                size="sm"
                aria-label={confirmId === token.id ? `Close revoke confirmation for ${token.label}` : `Revoke ${token.label}`}
                aria-expanded={confirmId === token.id}
                disabled={revoking}
                onClick={(event) => {
                  revokeTrigger.current = event.currentTarget;
                  setConfirmId(confirmId === token.id ? null : token.id);
                }}
                className="miadi-press min-h-9"
              >
                <Ban strokeWidth={1.9} aria-hidden="true" />Revoke
              </Button>
            )}
            renderDetails={(token) => confirmId === token.id && (
              <div className="flex basis-full flex-wrap items-center gap-2 rounded-md border border-[#d4a843] p-2">
                <p className="flex min-w-0 flex-1 items-start gap-2 text-sm">
                  <TriangleAlert size={16} strokeWidth={1.9} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--mw-south-ink)]" />
                  {revokeWarning(token.id, tokens, { inUse, canIssue })}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="ghost" onClick={() => { revokeTrigger.current?.focus(); setConfirmId(null); }} disabled={revoking} className="miadi-press min-h-9">
                    <X strokeWidth={1.9} aria-hidden="true" />Cancel
                  </Button>
                  <Button size="sm" onClick={() => void revoke(token.id)} disabled={revoking} className="miadi-press miadi-filled min-h-9 bg-[#d4a843] text-[#151515] hover:bg-[#e8c471]">
                    {revoking ? <LoaderCircle strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" /> : <Ban strokeWidth={1.9} aria-hidden="true" />}
                    Revoke token
                  </Button>
                </div>
              </div>
            )}
          />
        )}
      </CardContent>
    </Card>
  );
}
