"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

type Person = { id: string; name: string; role: string; email?: string };
type Me = { person: Person; role_label: string; permissions: string[]; credential?: { id: string; label: string }; system?: string; circles: { circle_id: string; role: string; since: string }[] };
type Token = { id: string; label: string; created_at: string; last_used_at?: string; revoked_at?: string };

const ROLES = ["participant", "emerging_guide", "ceremony_facilitator", "firekeeper", "story_keeper", "admin", "companion_ai", "integration_ai"];

async function api<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(path, { credentials: "include", headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) }, ...init });
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data: data as T };
}

export default function MePage() {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<"loading" | "anonymous" | "signed-in" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [tokens, setTokens] = useState<Token[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [shownOnce, setShownOnce] = useState<string | null>(null);
  const [people, setPeople] = useState<(Person & { role_label: string })[]>([]);
  const [newPerson, setNewPerson] = useState({ name: "", role: "participant", email: "" });
  const [firstToken, setFirstToken] = useState<{ name: string; token: string } | null>(null);

  const load = useCallback(async () => {
    const r = await api<Me & { error?: string }>("/api/identity/me");
    if (r.status === 401) {
      setStatus("anonymous");
      setMe(null);
      return;
    }
    if (!r.ok) {
      setStatus("error");
      setError(r.data?.error ?? `HTTP ${r.status}`);
      return;
    }
    setMe(r.data);
    setStatus("signed-in");
    const t = await api<{ tokens: Token[] }>("/api/identity/tokens");
    if (t.ok) setTokens(t.data.tokens);
    if (r.data.permissions.includes("*") || r.data.permissions.includes("manage_people")) {
      const p = await api<{ people: (Person & { role_label: string })[] }>("/api/identity/people");
      if (p.ok) setPeople(p.data.people);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ error?: string }>("/api/identity/login", { method: "POST", body: JSON.stringify({ token: tokenInput }) });
    if (!r.ok) return toast.error(r.data?.error ?? "Sign-in refused");
    setTokenInput("");
    toast.success("Signed in");
    await load();
  }

  async function signOut() {
    await api("/api/identity/login", { method: "DELETE" });
    setTokens([]);
    setPeople([]);
    setShownOnce(null);
    await load();
  }

  async function issueToken(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ token: string; error?: string }>("/api/identity/tokens", { method: "POST", body: JSON.stringify({ label: newLabel || "token" }) });
    if (!r.ok) return toast.error(r.data?.error ?? "Could not issue");
    setShownOnce(r.data.token);
    setNewLabel("");
    const t = await api<{ tokens: Token[] }>("/api/identity/tokens");
    if (t.ok) setTokens(t.data.tokens);
  }

  async function revoke(id: string) {
    const r = await api<{ error?: string }>(`/api/identity/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data?.error ?? "Could not revoke");
    setTokens((ts) => ts.map((t) => (t.id === id ? { ...t, revoked_at: new Date().toISOString() } : t)));
  }

  async function createPerson(e: React.FormEvent) {
    e.preventDefault();
    const body = { name: newPerson.name, role: newPerson.role, ...(newPerson.email ? { email: newPerson.email } : {}) };
    const r = await api<{ person: Person; token: string; error?: string }>("/api/identity/people", { method: "POST", body: JSON.stringify(body) });
    if (!r.ok) return toast.error(r.data?.error ?? "Could not create");
    setFirstToken({ name: r.data.person.name, token: r.data.token });
    setNewPerson({ name: "", role: "participant", email: "" });
    const p = await api<{ people: (Person & { role_label: string })[] }>("/api/identity/people");
    if (p.ok) setPeople(p.data.people);
  }

  async function changeRole(id: string, role: string) {
    const r = await api<{ error?: string }>(`/api/identity/people/${encodeURIComponent(id)}/role`, { method: "POST", body: JSON.stringify({ role }) });
    if (!r.ok) return toast.error(r.data?.error ?? "Could not change role");
    toast.success("Role changed");
    setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, role } : p)));
  }

  const isAdmin = me?.permissions.includes("*") || me?.permissions.includes("manage_people");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Me</h1>
        <p className="text-sm text-muted-foreground">Who you are on the wheel, what you may do, and the tokens that prove it.</p>
      </header>

      {status === "loading" && <p className="text-sm text-muted-foreground">Asking the wheel…</p>}
      {status === "error" && <p className="text-sm text-red-600">{error}</p>}

      {status === "anonymous" && (
        <form onSubmit={signIn} className="space-y-3 rounded-lg border p-4">
          <h2 className="font-medium">Sign in with your token</h2>
          <p className="text-sm text-muted-foreground">A person receives a first token from an admin, then issues their own here.</p>
          <input id="token" type="password" autoComplete="off" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="mwt_…" className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm" />
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Sign in</button>
        </form>
      )}

      {status === "signed-in" && me && (
        <>
          <section className="rounded-lg border p-4 space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-medium">{me.person.name}</h2>
              <button onClick={signOut} className="text-sm underline">Sign out</button>
            </div>
            <p className="text-sm"><span className="mw-badge">{me.role_label}</span> <code className="text-xs text-muted-foreground">{me.person.id}</code></p>
            <p className="text-xs text-muted-foreground">May: {me.permissions.join(", ")}</p>
            {me.system && <p className="text-xs text-amber-700">Signed in with the shared {me.system} token. Personal tokens need a person.</p>}
            <p className="text-sm">
              Circles: {me.circles.length === 0 ? <span className="text-muted-foreground">none yet</span> : me.circles.map((c) => (
                <Link key={c.circle_id} href={`/circles/${encodeURIComponent(c.circle_id)}`} className="underline mr-2">{c.circle_id} ({c.role})</Link>
              ))}{" "}
              <Link href="/circles" className="underline">all circles</Link>
            </p>
          </section>

          {!me.system && (
            <section className="rounded-lg border p-4 space-y-3">
              <h2 className="font-medium">My tokens</h2>
              {shownOnce && (
                <div className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
                  <p className="font-medium">New token, shown once:</p>
                  <code className="block break-all font-mono text-xs">{shownOnce}</code>
                  <button onClick={() => setShownOnce(null)} className="mt-2 text-xs underline">I have kept it</button>
                </div>
              )}
              <ul className="divide-y text-sm">
                {tokens.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{t.label} <code className="text-xs text-muted-foreground">{t.id}</code></span>
                    <span className="text-xs text-muted-foreground">{t.revoked_at ? "revoked" : t.last_used_at ? `used ${new Date(t.last_used_at).toLocaleString()}` : "never used"}</span>
                    {!t.revoked_at && <button onClick={() => revoke(t.id)} className="text-xs underline">revoke</button>}
                  </li>
                ))}
                {tokens.length === 0 && <li className="py-2 text-muted-foreground">No tokens yet.</li>}
              </ul>
              <form onSubmit={issueToken} className="flex flex-wrap gap-2">
                <input id="label" value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="label (laptop, phone…)" className="rounded-md border bg-background px-3 py-2 text-sm" />
                <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Issue a token</button>
              </form>
            </section>
          )}

          {isAdmin && (
            <section className="rounded-lg border p-4 space-y-3">
              <h2 className="font-medium">People (admin)</h2>
              {firstToken && (
                <div className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">
                  <p className="font-medium">First token for {firstToken.name}, shown once. Give it to them:</p>
                  <code className="block break-all font-mono text-xs">{firstToken.token}</code>
                  <button onClick={() => setFirstToken(null)} className="mt-2 text-xs underline">I have passed it on</button>
                </div>
              )}
              <form onSubmit={createPerson} className="grid gap-2 sm:grid-cols-[1fr_auto_1fr_auto]">
                <input id="person-name" required value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} placeholder="name" className="rounded-md border bg-background px-3 py-2 text-sm" />
                <select id="person-role" value={newPerson.role} onChange={(e) => setNewPerson({ ...newPerson, role: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                <input id="person-email" value={newPerson.email} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} placeholder="email (optional)" className="rounded-md border bg-background px-3 py-2 text-sm" />
                <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Bring in</button>
              </form>
              <ul className="divide-y text-sm">
                {people.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>{p.name} <code className="text-xs text-muted-foreground">{p.id}</code></span>
                    <select value={p.role} onChange={(e) => changeRole(p.id, e.target.value)} className="rounded-md border bg-background px-2 py-1 text-xs">
                      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
