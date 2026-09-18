"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { api, can, type Circle, type Me } from "@/lib/community/client";

export default function CirclesPage() {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [form, setForm] = useState({ name: "", intention: "", direction: "none", capacity: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const m = await api<Me>("/api/identity/me");
    if (m.status === 401) return setStatus("anonymous");
    if (m.ok) setMe(m.data);
    const r = await api<{ circles: Circle[] }>("/api/circles");
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    setCircles(r.data.circles);
    setStatus("ready");
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const json: Record<string, unknown> = { name: form.name, intention: form.intention };
    if (form.direction !== "none") json.direction = form.direction;
    if (form.capacity) json.capacity = Number(form.capacity);
    const r = await api<{ circle: { id: string } }>("/api/circles", { method: "POST", json });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the circle");
    toast.success("Circle opened");
    setForm({ name: "", intention: "", direction: "none", capacity: "" });
    await load();
  }

  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={[{ label: "Home", href: "/" }, { label: "Circles" }]} title="Circles" description="A circle holds ceremony together. Its members are relations on the wheel; its ceremonies carry its name.">{children}</PageShell>
  );

  if (status === "loading") return shell(<Loading />);
  if (status === "anonymous") return shell(<SignInPrompt what="The circles are visible to people on the wheel." />);
  if (status === "error") return shell(<ErrorNote message={error ?? "unknown"} />);

  return shell(
    <>
      {circles.length === 0 ? (
        <p className="text-sm text-muted-foreground">No circle yet.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {circles.map((c) => (
            <li key={c.id}>
              <Card className="h-full">
                <CardHeader>
                  <CardTitle className="text-base"><Link href={`/circles/${encodeURIComponent(c.id)}`} className="underline-offset-4 hover:underline">{c.name}</Link></CardTitle>
                  <CardDescription>{c.intention}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{c.members} member{c.members === 1 ? "" : "s"}{c.capacity ? ` of ${c.capacity}` : ""}</span>
                  {c.direction && <Badge variant="outline">{c.direction}</Badge>}
                  {c.member && <Badge>you belong</Badge>}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      {can(me, "create_circles") ? (
        <Card>
          <CardHeader><CardTitle>Open a circle</CardTitle><CardDescription>You become its facilitator. Invite others with a code from the circle's page.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={create} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="circle-name">Name</Label><Input id="circle-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="circle-intention">Intention</Label><Textarea id="circle-intention" required rows={2} value={form.intention} onChange={(e) => setForm({ ...form, intention: e.target.value })} placeholder="What this circle holds" /></div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="circle-direction">Direction</Label>
                  <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v })}>
                    <SelectTrigger id="circle-direction" className="w-40"><SelectValue placeholder="Direction" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No direction</SelectItem>
                      <SelectItem value="east">East</SelectItem><SelectItem value="south">South</SelectItem><SelectItem value="west">West</SelectItem><SelectItem value="north">North</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5"><Label htmlFor="circle-capacity">Capacity (optional)</Label><Input id="circle-capacity" type="number" min={1} className="w-36" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
                <Button type="submit" disabled={busy}>{busy ? "Opening…" : "Open the circle"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : (
        <p className="text-xs text-muted-foreground">Opening a circle needs the ceremony facilitator role or above.</p>
      )}
    </>,
  );
}
