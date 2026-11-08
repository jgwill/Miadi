"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** The explanation of one person's permissions as a draft: the admin reads it, may change it, and sends it. Nothing goes out before that. */
export function PermissionsMailDialog({ person, onClose }: { person: { id: string; name: string } | null; onClose: () => void }) {
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!person) return;
    setSubject("");
    setText("");
    setError(null);
    let live = true;
    fetch(`/api/identity/people/${encodeURIComponent(person.id)}/permissions`)
      .then(async (res) => {
        const data = await res.json();
        if (!live) return;
        if (!res.ok) return setError(data.error ?? "Could not read the permissions.");
        if (!data.person.has_email) setError(`${person.name} has no email address on file.`);
        setSubject(data.mail.subject);
        setText(data.mail.text);
      })
      .catch(() => live && setError("Could not read the permissions."));
    return () => {
      live = false;
    };
  }, [person]);

  async function send() {
    if (!person) return;
    setSending(true);
    const res = await fetch(`/api/identity/people/${encodeURIComponent(person.id)}/mail`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ subject, text }) });
    const data = await res.json().catch(() => ({}));
    setSending(false);
    if (!res.ok) return setError(data.error ?? data.delivery?.reason ?? "The email was not sent.");
    toast.success(`Email sent to ${person.name}`);
    onClose();
  }

  return (
    <Dialog open={Boolean(person)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Explain permissions to {person?.name}</DialogTitle>
          <DialogDescription>Written from what their role and permissions do. Nothing is sent until you press Send.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1">
            <Label htmlFor="permissions-mail-subject">Subject</Label>
            <Input id="permissions-mail-subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="permissions-mail-text">Email</Label>
            <Textarea id="permissions-mail-text" rows={16} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={send} disabled={sending || !subject.trim() || !text.trim()}>{sending ? "Sending…" : "Send"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
