"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { AgentCard, DefineAgentForm } from "@/components/community/agents";
import { HelpTip } from "@/components/ceremony/help-tip";
import { api, can, whoAmI, type Me, type PersonAgent } from "@/lib/community/client";

/**
 * A person's agents (Episode 580, phase 2): the agents they gave rise to,
 * answer for, or are served by, each with the words that were said; the form
 * that defines an agent they made; and, for an agent they answer for, its
 * tokens. Everything is read from and written to the wheel through
 * /api/identity/agents.
 */
export default function MyAgentsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [agents, setAgents] = useState<PersonAgent[]>([]);
  const [canDefine, setCanDefine] = useState(false);
  /** They steer a session, so they can give an agent full reach. */
  const [steers, setSteers] = useState(false);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const who = await whoAmI();
    if (who.status === 401) return setStatus("anonymous");
    if (!who.ok) { setStatus("error"); setError(who.data.error ?? `HTTP ${who.status}`); return; }
    const r = await api<{ agents: PersonAgent[]; can: { define: boolean; steer: boolean } }>("/api/identity/agents");
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    setMe(who.data);
    setAgents(r.data.agents);
    setCanDefine(r.data.can.define);
    setSteers(r.data.can.steer);
    setStatus("ready");
  }, []);

  useEffect(() => { void load(); }, [load]);

  const crumbs = [{ label: "Home", href: "/" }, { label: "Me", href: "/me" }, { label: "Agents" }];
  if (status === "loading") return <PageShell crumbs={crumbs} title="Your agents"><Loading /></PageShell>;
  if (status === "anonymous") return <PageShell crumbs={crumbs} title="Your agents"><SignInPrompt what="Your agents are read for a person on the wheel." register={false} /></PageShell>;
  if (status === "error" || !me) return <PageShell crumbs={crumbs} title="Your agents"><ErrorNote message={error ?? "unknown"} /></PageShell>;

  const self = { id: me.person.id, name: me.person.name, steers };
  // Whoever manages people may name another person in a relation, and says who answers for an agent.
  const manages = can(me, "manage_people");
  return (
    <PageShell
      crumbs={crumbs}
      title="Your agents"
      description="The agents you gave rise to, answer for, or are served by, each with the words that were said. The wheel keeps them."
      actions={canDefine && !me.system ? <Button asChild variant="outline"><a href="#define" className="miadi-press"><ArrowDownToLine aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Define an agent</a></Button> : undefined}
    >
      {me.system ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground" role="status">A shared token has no agents. Sign in as yourself.</p>
      ) : (
        <>
          <Card id="agents" className="scroll-mt-12">
            <CardHeader>
              <HelpTip topic="your agents" lines={["Three relations, each said in words: where an agent comes from, who answers for it, whom it serves.", "None implies another. An agent can serve a person who did not make it, and someone else can answer for it.", "A person who answers for an agent generates its token, while the agent holds the role Participant and no permission of its own. Otherwise an admin does."]}><CardTitle>Related to you</CardTitle></HelpTip>
              <CardDescription>{agents.length === 0 ? "No agent is related to you on the wheel yet." : `${agents.length} agent${agents.length === 1 ? "" : "s"}.`}</CardDescription>
            </CardHeader>
            {agents.length > 0 && <CardContent><ul className="space-y-3">{agents.map((a) => <AgentCard key={a.id} agent={a} me={self} manages={manages} onChanged={load} />)}</ul></CardContent>}
          </Card>

          <Card id="define" className="scroll-mt-12">
            <CardHeader>
              <HelpTip topic="defining an agent" lines={["Its seat and its relations are written to the wheel together, or not at all.", "Your words are kept as you write them, with your name. Nothing is written for you.", "You say the relations that name you. An admin names another person, and says afterwards who answers for an agent."]}><CardTitle className="flex items-center gap-2"><Bot aria-hidden size={18} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />Define an agent you made</CardTitle></HelpTip>
            </CardHeader>
            <CardContent>
              {canDefine ? <DefineAgentForm me={self} manages={manages} onDefined={load} /> : <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground" role="status">Defining an agent needs the permission Define agents. An admin gives it to you in Admin, under Additional permissions.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </PageShell>
  );
}
