"use client";

/**
 * How a freshly minted code reaches the person: by email (the default) or by a
 * QR code they scan on the minter's screen. Shared by a circle's invitation
 * form and the admin's "Bring a person in".
 */

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, Mail, MailWarning } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Minted } from "@/lib/community/client";

export function DeliveryChoice({ value, onChange, idPrefix, extra = [] }: { value: string; onChange: (v: string) => void; idPrefix: string; extra?: { value: string; label: string }[] }) {
  const options = [{ value: "email", label: "Send the code by email" }, { value: "qr", label: "Show a QR code to scan" }, ...extra];
  return (
    <RadioGroup value={value} onValueChange={onChange} aria-label="How the code reaches them" className="gap-1.5">
      {options.map((o) => (
        <div key={o.value} className="flex items-center gap-2">
          <RadioGroupItem value={o.value} id={`${idPrefix}-dlv-${o.value}`} />
          <Label htmlFor={`${idPrefix}-dlv-${o.value}`} className="font-normal">{o.label}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}

const copy = (text: string, what: string) => navigator.clipboard?.writeText(text).then(() => toast.success(`${what} copied`), () => undefined);

/** The code just minted, with what happened to it: sent, not sent (and why), or a QR to scan. */
export function MintedInvitation({ minted, showQr }: { minted: Minted; showQr: boolean }) {
  const { invitation, link, delivery } = minted;
  const [qr, setQr] = useState<string | null>(null);
  // A mail that did not leave falls back to the QR, so the person still gets in.
  const qrWanted = showQr || (delivery !== null && !delivery.sent);
  useEffect(() => {
    if (!qrWanted) return setQr(null);
    let live = true;
    QRCode.toDataURL(link, { margin: 1, width: 240 }).then((url) => live && setQr(url), () => live && setQr(null));
    return () => { live = false; };
  }, [link, qrWanted]);

  return (
    <div className="space-y-3 rounded-md border border-amber-400/70 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
      <p className="flex flex-wrap items-center gap-2">
        <span>New code{invitation.max_uses > 1 ? `, ${invitation.max_uses} uses` : ", one use"}:</span> <code className="font-mono text-base tracking-widest">{invitation.code}</code>
        <Button size="sm" variant="secondary" onClick={() => copy(invitation.code, "Code")}><Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />Code</Button>
        <Button size="sm" variant="secondary" onClick={() => copy(link, "Link")}><Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />Link</Button>
      </p>
      {invitation.expires_at && <p className="text-xs text-muted-foreground">Open until {new Date(invitation.expires_at).toLocaleString()}.</p>}
      {delivery?.sent && <p className="flex items-start gap-1.5"><Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Sent to {delivery.to}.</p>}
      {delivery && !delivery.sent && <p className="flex items-start gap-1.5 text-destructive"><MailWarning className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />Not sent to {delivery.to}: {delivery.reason}. Hand over the link or the QR instead.</p>}
      {qrWanted && qr && (
        <figure className="space-y-1">
          <img src={qr} alt={`QR code opening ${link}`} width={240} height={240} className="rounded bg-white p-1" />
          <figcaption className="break-all text-xs text-muted-foreground">Scanning opens {link}, with the code filled in.</figcaption>
        </figure>
      )}
    </div>
  );
}
