"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleDashed, CircleDot, LockKeyhole, LogIn, Orbit, ScrollText, UserRound } from "lucide-react";
import { useViewer } from "@/components/nav/viewer";
import { ReturnLink } from "@/components/community/return-link";
import {
  DIRECTIONS,
  DIRECTION_COLORS,
  type DirectionName,
} from "@medicine-wheel/ontology-core";
import { DirectionPanel } from "@/components/ceremony/DirectionPanel";
import { CeremonyList } from "@/components/ceremony/ceremony-list";
import {
  EMPTY_LIST_CONTEXT,
  holdCeremonies,
  readListContext,
  type CeremonyListContext,
  type CeremonyRecord,
} from "@/lib/ceremony-view";

function CeremonyNav({ active }: { active: string }) {
  const links = [
    { href: "/ceremony", label: "Medicine Wheel", key: "wheel" },
    { href: "/ceremony/ceremonies", label: "Ceremonies", key: "ceremonies" },
  ];
  return (
    <nav className="flex gap-1 p-1 rounded-lg bg-secondary/50 mb-8">
      {links.map((l) => (
        <Link
          key={l.key}
          href={l.href}
          aria-current={active === l.key ? "page" : undefined}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            active === l.key
              ? "bg-primary text-primary-foreground"
              : "hover:bg-secondary"
          }`}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export { CeremonyNav };

/** What is happening on the wheel now: the latest ceremonies, each saying what it is about, and the doors onward. */
function LiveOnTheWheel() {
  const [live, setLive] = useState<{ ceremonies: CeremonyRecord[]; context: CeremonyListContext; total?: number } | null>(null);
  const viewer = useViewer();
  // Unknown while a token is still being read; the list answers a person, so a visitor does not ask.
  const signedIn = viewer.pending ? null : viewer.person !== null;
  useEffect(() => {
    if (signedIn === false) return;
    // A few more than are shown: closings fold into the ceremonies they close.
    fetch("/api/ceremony/list?limit=12")
      .then((r) => r.json())
      .then((d) => setLive({ ceremonies: Array.isArray(d?.ceremonies) ? d.ceremonies : [], context: readListContext(d), total: d?.total }))
      .catch(() => setLive({ ceremonies: [], context: EMPTY_LIST_CONTEXT }));
  }, [signedIn]);
  const open = live ? holdCeremonies(live.ceremonies).filter((h) => h.open).length : 0;
  const pill = "miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 text-xs transition-colors";
  const door = `${pill} hover:bg-secondary`;

  return (
    <section className="w-full max-w-2xl rounded-lg border bg-card/50 p-4 space-y-3" aria-labelledby="live-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="live-heading" className="font-medium flex items-center gap-2">
            {signedIn === false ? <CircleDashed size={16} strokeWidth={1.9} aria-hidden="true" className="text-muted-foreground" /> : <CircleDot size={16} strokeWidth={1.9} aria-hidden="true" className="text-emerald-700 dark:text-[#6cc28a]" />} Live on the wheel
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-1.5">
            {live?.total !== undefined && <span>{live.total} ceremonies</span>}
            {live?.total !== undefined && open > 0 && <span aria-hidden="true">·</span>}
            {open > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-yellow-400">
                <span className="w-1.5 h-1.5 rounded-full animate-pulse bg-current" aria-hidden="true" />
                {open} open among the latest
              </span>
            )}
            {signedIn !== false && live && live.total === undefined && open === 0 && <span>The latest held</span>}
          </p>
        </div>
        <nav className="flex flex-wrap gap-1.5" aria-label="Onward">
          {!signedIn && <ReturnLink className={`${pill} border-transparent bg-primary text-primary-foreground hover:bg-primary/90 focus-visible:[outline-color:hsl(var(--foreground))]`}><LogIn size={15} strokeWidth={1.9} aria-hidden="true" /> Sign in</ReturnLink>}
          <Link href="/ceremony/ceremonies" className={door}><ScrollText size={15} strokeWidth={1.9} aria-hidden="true" /> All ceremonies</Link>
          <Link href="/circles" className={door}><Orbit size={15} strokeWidth={1.9} aria-hidden="true" /> Circles</Link>
          {signedIn && <Link href="/me" className={door}><UserRound size={15} strokeWidth={1.9} aria-hidden="true" /> Me</Link>}
        </nav>
      </div>
      {signedIn === false ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole size={15} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />Sign in to see the ceremonies of your circles.</p>
      ) : !live ? (
        <p className="text-sm text-muted-foreground">Asking the wheel…</p>
      ) : (
        <CeremonyList
          ceremonies={live.ceremonies}
          context={live.context}
          limit={6}
          showEpisode
          hideSummary
          emptyText="The wheel is quiet, or unreachable."
        />
      )}
    </section>
  );
}

export default function CeremonyWheelPage() {
  const [selected, setSelected] = useState<DirectionName | null>(null);
  const [hovered, setHovered] = useState<DirectionName | null>(null);

  const selectedDir = selected
    ? DIRECTIONS.find((d) => d.name === selected)
    : null;

  const R = 200;
  const CX = 250;
  const CY = 250;

  function quadrantPath(startAngle: number, endAngle: number) {
    const toRad = (a: number) => (a * Math.PI) / 180;
    const x1 = CX + R * Math.cos(toRad(startAngle));
    const y1 = CY + R * Math.sin(toRad(startAngle));
    const x2 = CX + R * Math.cos(toRad(endAngle));
    const y2 = CY + R * Math.sin(toRad(endAngle));
    return `M ${CX} ${CY} L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`;
  }

  const quadrants: { dir: DirectionName; start: number; end: number }[] = [
    { dir: "east", start: -45, end: 45 },
    { dir: "south", start: 45, end: 135 },
    { dir: "west", start: 135, end: 225 },
    { dir: "north", start: 225, end: 315 },
  ];

  return (
    <div className="container mx-auto p-6">
      <CeremonyNav active="wheel" />

      <div className="flex flex-col items-center gap-8">
        <div className="text-center max-w-2xl">
          <h1 className="text-3xl font-bold mb-2">
            Medicine Wheel Ceremony Hub
          </h1>
          <p className="text-muted-foreground">
            Navigate the Four Directions — click a direction to explore its
            teachings, ceremonies, and relational obligations.
          </p>
        </div>

        <LiveOnTheWheel />

        {/* SVG Medicine Wheel. A set width: the column shrinks to its content, which held the wheel at 300 px. */}
        <div className="relative w-full max-w-[500px]">
          <svg
            viewBox="0 0 500 500"
            className="w-full max-w-[500px]"
            aria-label="Medicine Wheel"
          >
            {quadrants.map(({ dir, start, end }) => {
              const dirData = DIRECTIONS.find((d) => d.name === dir)!;
              const isHovered = hovered === dir;
              const isSelected = selected === dir;
              const toRad = (a: number) => (a * Math.PI) / 180;
              const midAngle = (start + end) / 2;
              const labelR = R * 0.6;
              const lx = CX + labelR * Math.cos(toRad(midAngle));
              const ly = CY + labelR * Math.sin(toRad(midAngle));

              return (
                <g key={dir}>
                  <path
                    d={quadrantPath(start, end)}
                    fill={DIRECTION_COLORS[dir]}
                    stroke="hsl(var(--border))"
                    strokeWidth={2}
                    className="cursor-pointer transition-all duration-300"
                    style={{
                      filter: isHovered ? "brightness(1.25)" : undefined,
                      transform: isSelected ? "scale(1.02)" : undefined,
                      transformOrigin: `${CX}px ${CY}px`,
                    }}
                    onClick={() =>
                      setSelected(selected === dir ? null : dir)
                    }
                    onMouseEnter={() => setHovered(dir)}
                    onMouseLeave={() => setHovered(null)}
                  />
                  <text
                    x={lx}
                    y={ly - 12}
                    textAnchor="middle"
                    className="pointer-events-none text-sm font-bold"
                    style={{
                      fill:
                        dir === "east" || dir === "north"
                          ? "#1a1a2e"
                          : "#f5f5f5",
                    }}
                  >
                    {dirData.ojibwe}
                  </text>
                  {/* Two lines: on one, the longest of them ran past the rim onto the page. */}
                  {[dirData.season, dirData.medicine[0]].map((line, i) => (
                    <text
                      key={line}
                      x={lx}
                      y={ly + 4 + i * 15}
                      textAnchor="middle"
                      className="pointer-events-none text-xs"
                      style={{
                        fill:
                          dir === "east" || dir === "north" ? "#333" : "#f5f5f5",
                      }}
                    >
                      {line}
                    </text>
                  ))}
                </g>
              );
            })}

            {/* Center circle */}
            <circle
              cx={CX}
              cy={CY}
              r={30}
              fill="hsl(var(--background))"
              stroke="hsl(var(--border))"
              strokeWidth={2}
            />
            <text
              x={CX}
              y={CY + 4}
              textAnchor="middle"
              className="pointer-events-none text-xs font-semibold"
              style={{ fill: "hsl(var(--foreground))" }}
            >
              Balance
            </text>
          </svg>
        </div>

        {/* Direction cards grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl">
          {DIRECTIONS.map((dir) => (
            <button
              key={dir.name}
              onClick={() =>
                setSelected(selected === dir.name ? null : dir.name)
              }
              className={`p-4 rounded-lg border text-left transition-all hover:scale-[1.02] ${
                selected === dir.name ? "ring-2 ring-primary" : ""
              }`}
              style={{ borderColor: DIRECTION_COLORS[dir.name] + "60" }}
            >
              <div className="flex items-center gap-2 mb-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: DIRECTION_COLORS[dir.name] }}
                />
                <span className="font-semibold capitalize">{dir.name}</span>
              </div>
              <p className="text-xs text-muted-foreground">{dir.ojibwe}</p>
              <p className="text-xs text-muted-foreground">{dir.season}</p>
            </button>
          ))}
        </div>

        {/* Direction Panel */}
        {selectedDir && (
          <DirectionPanel
            direction={selectedDir}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </div>
  );
}
