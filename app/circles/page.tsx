"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

type Circle = { id: string; name: string; intention: string; facilitator_id: string; direction?: string; capacity?: number; members: number; member: boolean; created_at: string };

export default function CirclesPage() {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [form, setForm] = useState({ name: "", intention: "", direction: "", capacity: "" });

  const load = useCallback(async () => {
    const me = await fetch("/api/identity/me", { credentials: "include" });
    if (me.status === 401) return setStatus("anonymous");
    if (me.ok) setPermissions(((await me.json()) as { permissions: string[] }).permissions);
    const res = await fetch("/api/circles", { credentials: "include" });
    if (!res.ok) {
      setStatus("error");
      setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `HTTP ${res.status}`);
      return;
    }
    setCircles(((await res.json()) as { circles: Circle[] }).circles);
    setStatus("ready");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { name: form.name, intention: form.intention };
    if (form.direction) body.direction = form.direction;
    if (form.capacity) body.capacity = Number(form.capacity);
    const res = await fetch("/api/circles", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { circle?: { id: string }; error?: string };
    if (!res.ok) return toast.error(data.error ?? "Could not open the circle");
    toast.success("Circle opened");
    setForm({ name: "", intention: "", direction: "", capacity: "" });
    await load();
  }

  const mayCreate = permissions.includes("*") || permissions.includes("create_circles");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Circles</h1>
        <p className="text-sm text-muted-foreground">A circle holds ceremony together. Its members are relations on the wheel; its ceremonies carry its name.</p>
      </header>

      {status === "loading" && <p className="text-sm text-muted-foreground">Asking the wheel…</p>}
      {status === "anonymous" && <p className="text-sm"><Link href="/me" className="underline">Sign in</Link> to see the circles.</p>}
      {status === "error" && <p className="text-sm text-red-600">{error}</p>}

      {status === "ready" && (
        <>
          <ul className="grid gap-3 sm:grid-cols-2">
            {circles.map((c) => (
              <li key={c.id} className="rounded-lg border p-4 space-y-1">
                <Link href={`/circles/${encodeURIComponent(c.id)}`} className="font-medium underline">{c.name}</Link>
                <p className="text-sm text-muted-foreground">{c.intention}</p>
                <p className="text-xs text-muted-foreground">
                  {c.members} member{c.members === 1 ? "" : "s"}{c.capacity ? ` of ${c.capacity}` : ""}{c.direction ? ` · ${c.direction}` : ""}{c.member ? " · you belong" : ""}
                </p>
              </li>
            ))}
            {circles.length === 0 && <li className="text-sm text-muted-foreground">No circle yet.</li>}
          </ul>

          {mayCreate ? (
            <form onSubmit={create} className="rounded-lg border p-4 space-y-3">
              <h2 className="font-medium">Open a circle</h2>
              <input id="circle-name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="name" className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
              <textarea id="circle-intention" required value={form.intention} onChange={(e) => setForm({ ...form, intention: e.target.value })} placeholder="intention: what this circle holds" className="w-full rounded-md border bg-background px-3 py-2 text-sm" rows={2} />
              <div className="flex flex-wrap gap-2">
                <select id="circle-direction" value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">
                  <option value="">no direction</option>
                  <option value="east">east</option><option value="south">south</option><option value="west">west</option><option value="north">north</option>
                </select>
                <input id="circle-capacity" type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} placeholder="capacity (optional)" className="w-44 rounded-md border bg-background px-3 py-2 text-sm" />
                <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Open</button>
              </div>
            </form>
          ) : (
            <p className="text-xs text-muted-foreground">Opening a circle needs the ceremony facilitator role or above.</p>
          )}
        </>
      )}
    </main>
  );
}
