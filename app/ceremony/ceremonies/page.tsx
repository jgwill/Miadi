"use client";

import { useEffect, useState, Suspense, useMemo } from "react";
import type { FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  type CeremonyLog,
  type DirectionName,
  type CeremonyType,
  DIRECTION_COLORS,
  CEREMONY_ICONS,
} from "@medicine-wheel/ontology-core";
import { toast } from "sonner";
import { CeremonyNav } from "../page";
import {
  contextFor,
  episodeNumber,
  participantName,
  readListContext,
  EMPTY_LIST_CONTEXT,
  type CeremonyListContext,
  type CeremonyRecord,
} from "@/lib/ceremony-view";
import { CeremonyCard } from "@/components/ceremony/ceremony-card";
import { EPISODE_PATH, episodeWheelHref } from "@/lib/episode-wheel";

/** A ceremony as the list API returns it: the log, with the wheel's bindings. */
type ListedCeremony = CeremonyLog & Pick<CeremonyRecord, "episode_path" | "circle_id" | "closes">;

/** Read a list response: the ceremonies, and the titles and names around them. */
function parseList(data: unknown): { ceremonies: ListedCeremony[]; context: CeremonyListContext } {
  const d = data as { ceremonies?: unknown } | null;
  return {
    ceremonies: Array.isArray(d?.ceremonies) ? d.ceremonies : Array.isArray(data) ? data : [],
    context: readListContext(data),
  };
}

function CeremoniesContent() {
  const searchParams = useSearchParams();
  const [ceremonies, setCeremonies] = useState<ListedCeremony[]>([]);
  const [context, setContext] = useState<CeremonyListContext>(EMPTY_LIST_CONTEXT);
  const [filterDir, setFilterDir] = useState<string>(
    searchParams.get("direction") || "all"
  );
  const [filterType, setFilterType] = useState<string>("all");
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // An episode room or a circle opens this list on its own ceremonies (jgwill/medicine-wheel#141).
  const rawEpisode = searchParams.get("episode_path")?.trim() ?? "";
  const episodePath = EPISODE_PATH.test(rawEpisode) ? rawEpisode : "";
  const circleId = searchParams.get("circle_id")?.trim() ?? "";

  const listQuery = useMemo(() => {
    const params = new URLSearchParams();
    if (filterDir !== "all") params.set("direction", filterDir);
    if (filterType !== "all") params.set("type", filterType);
    if (episodePath) params.set("episode_path", episodePath);
    if (circleId) params.set("circle_id", circleId);
    if (episodePath || circleId) params.set("limit", "all");
    return params.toString();
  }, [filterDir, filterType, episodePath, circleId]);

  // A closing names the ceremony it closes; those ceremonies read as closed.
  const closedIds = useMemo(
    () => new Set(ceremonies.map((c) => c.closes).filter((id): id is string => Boolean(id))),
    [ceremonies]
  );

  useEffect(() => {
    fetch(`/api/ceremony/list?${listQuery}`)
      .then((r) => r.json())
      .then((data) => {
        const list = parseList(data);
        setCeremonies(list.ceremonies);
        setContext(list.context);
      })
      .catch(() => {
        setCeremonies([]);
        setContext(EMPTY_LIST_CONTEXT);
      });
  }, [listQuery]);

  async function logCeremony(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const rawType = (form.get("type") as string).replace(/^[^\w]+/, "").trim();
    const body = {
      type: rawType.replace(/\s+/g, "_"),
      direction: form.get("direction") as string,
      participants: (form.get("participants") as string)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      medicines_used: (form.get("medicines") as string)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      intentions: [(form.get("intention") as string)].filter(Boolean),
      research_context: (form.get("context") as string) || undefined,
      ...(episodePath ? { episode_path: episodePath } : {}),
    };
    const res = await fetch("/api/ceremony/list", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      toast.success("Ceremony logged");
      setShowForm(false);
      const list = parseList(await fetch(`/api/ceremony/list?${listQuery}`).then((r) => r.json()));
      setCeremonies(list.ceremonies);
      setContext(list.context);
    } else {
      toast.error("Failed to log ceremony");
    }
  }

  const directions: DirectionName[] = ["east", "south", "west", "north"];
  const cTypes: CeremonyType[] = [
    "smudging",
    "talking_circle",
    "spirit_feeding",
    "opening",
    "closing",
  ];

  const phaseMap: Record<DirectionName, string> = {
    east: "opening",
    south: "council",
    west: "integration",
    north: "closure",
  };

  const currentPhase = useMemo(() => {
    if (ceremonies.length === 0) return "opening";
    const latest = [...ceremonies].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    )[0];
    return phaseMap[latest.direction] ?? "opening";
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ceremonies]);

  const phaseFramings: Record<string, string> = {
    opening:
      "🔥 We are in the Opening phase — setting intentions and acknowledging relationships",
    council:
      "🔥 We are in the Council phase — deepening understanding through dialogue",
    integration:
      "🔥 We are in the Integration phase — weaving learnings together",
    closure:
      "🔥 We are in the Closure phase — honoring what has been shared",
  };
  const phases = ["opening", "council", "integration", "closure"];
  const nextPhase = phases[(phases.indexOf(currentPhase) + 1) % 4];

  return (
    <div className="container mx-auto p-6">
      <CeremonyNav active="ceremonies" />

      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">
              {episodePath ? `Ceremonies of episode ${episodeNumber(episodePath) ?? episodePath}` : circleId ? "Ceremonies of one circle" : "Ceremonies"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {ceremonies.length} ceremony logs
              {(episodePath || circleId) && (
                <>
                  {" · "}
                  {episodePath && (
                    <>
                      <Link href={episodeWheelHref.room(episodePath)} className="underline">back to the episode</Link>
                      {" · "}
                    </>
                  )}
                  {circleId && (
                    <>
                      <Link href={episodeWheelHref.circle(circleId)} className="underline">the circle</Link>
                      {" · "}
                    </>
                  )}
                  <Link href="/ceremony/ceremonies" className="underline">all ceremonies</Link>
                </>
              )}
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-4 py-1.5 rounded-md bg-primary text-primary-foreground text-sm font-medium"
          >
            + Log Ceremony
          </button>
        </div>

        {/* Phase tracker */}
        <div className="mb-6 p-4 rounded-lg border bg-card/50">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🔥</span>
            <div className="flex-1">
              <p className="text-sm font-medium">
                {phaseFramings[currentPhase]}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Next phase:{" "}
                <span className="capitalize">{nextPhase}</span>
              </p>
            </div>
            <div className="flex gap-1">
              {phases.map((p) => (
                <div
                  key={p}
                  className="w-2 h-2 rounded-full transition-colors"
                  style={{
                    backgroundColor:
                      p === currentPhase
                        ? "hsl(var(--primary))"
                        : "hsl(var(--muted-foreground))",
                    opacity: p === currentPhase ? 1 : 0.3,
                  }}
                  title={p}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-6 flex-wrap">
          <div className="flex gap-1">
            <button
              onClick={() => setFilterDir("all")}
              className={`px-3 py-1 rounded-full text-xs font-medium border ${
                filterDir === "all" ? "bg-secondary" : ""
              }`}
            >
              All
            </button>
            {directions.map((d) => (
              <button
                key={d}
                onClick={() => setFilterDir(d)}
                className={`px-3 py-1 rounded-full text-xs font-medium border capitalize ${
                  filterDir === d ? "bg-secondary" : ""
                }`}
                style={
                  filterDir === d
                    ? { borderColor: DIRECTION_COLORS[d] }
                    : {}
                }
              >
                {d}
              </button>
            ))}
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-1 rounded-md border bg-background text-xs"
          >
            <option value="all">All Types</option>
            {cTypes.map((t) => (
              <option key={t} value={t}>
                {t.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>

        {/* Log form */}
        {showForm && (
          <form
            onSubmit={logCeremony}
            className="mb-6 p-4 border rounded-lg bg-card grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            <select
              name="type"
              required
              className="px-3 py-2 rounded-md border bg-background text-sm"
            >
              {cTypes.map((t) => (
                <option key={t} value={t}>
                  {CEREMONY_ICONS[t]} {t.replace("_", " ")}
                </option>
              ))}
            </select>
            <select
              name="direction"
              required
              className="px-3 py-2 rounded-md border bg-background text-sm"
            >
              {directions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              name="participants"
              placeholder="Participants (comma-separated)"
              className="px-3 py-2 rounded-md border bg-background text-sm"
            />
            <input
              name="medicines"
              placeholder="Medicines used (comma-separated)"
              className="px-3 py-2 rounded-md border bg-background text-sm"
            />
            <textarea
              name="intention"
              placeholder="Intention"
              rows={2}
              className="px-3 py-2 rounded-md border bg-background text-sm sm:col-span-2"
            />
            <input
              name="context"
              placeholder="Research context (optional)"
              className="px-3 py-2 rounded-md border bg-background text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm"
            >
              Log Ceremony
            </button>
          </form>
        )}

        {/* Ceremony list */}
        <div className="space-y-3">
          {ceremonies.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <p className="text-4xl mb-4">🌿</p>
              <p>No ceremonies found. Log your first ceremony to begin.</p>
            </div>
          )}
          {ceremonies.map((c) => (
            <CeremonyCard
              key={c.id}
              ceremony={c}
              context={contextFor(c, context)}
              nameOf={(id) => participantName(id, context)}
              closed={closedIds.has(c.id)}
              expanded={expandedId === c.id}
              onToggle={() => setExpandedId(expandedId === c.id ? null : c.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CeremoniesPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-muted-foreground">
          Loading ceremonies...
        </div>
      }
    >
      <CeremoniesContent />
    </Suspense>
  );
}
