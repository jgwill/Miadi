"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CircleOpenForm } from "@/components/community/circle-open-form";
import { api, can, type Circle, type Me } from "@/lib/community/client";
import { CircleCard } from "@/components/community/circle-card";

export default function CirclesPage() {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);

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
              <CircleCard circle={c} />
            </li>
          ))}
        </ul>
      )}

      {can(me, "create_circles") ? (
        <Card>
          <CardHeader><CardTitle>Open a circle</CardTitle><CardDescription>You become its facilitator. Invite others with a code from the circle's page.</CardDescription></CardHeader>
          <CardContent>
            <CircleOpenForm onOpened={() => void load()} />
          </CardContent>
        </Card>
      ) : (
        <p className="text-xs text-muted-foreground">Opening a circle needs the ceremony facilitator role or above.</p>
      )}
    </>,
  );
}
