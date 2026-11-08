"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, ROLE_LABELS, type Analytics, type Role } from "@/lib/community/client";

/*
 * Chart colour comes from a validated categorical palette (the dataviz skill's
 * reference instance: slots 1–4, light and dark stepped; adjacent CVD ΔE ≥ 8,
 * normal-vision ≥ 15, contrast ≥ 3:1). The wheel's own direction colours were
 * run through the same validator and failed (west and north read as gray, east
 * and north sit outside the lightness band), so direction is carried by the
 * axis label, not by a mark colour. Text wears text tokens, never series colour.
 */
const SERIES = {
  turns: { label: "Turns spoken", color: "var(--viz-1)" },
  ceremonies_opened: { label: "Ceremonies opened", color: "var(--viz-2)" },
  diary: { label: "Diary entries", color: "var(--viz-3)" },
} satisfies ChartConfig;
const DIRECTION_CHART = { count: { label: "Ceremonies", color: "var(--viz-1)" } } satisfies ChartConfig;
const ROLE_CHART = { count: { label: "People", color: "var(--viz-4)" } } satisfies ChartConfig;

const VIZ_TOKENS = `
.viz-root { --viz-1: #2a78d6; --viz-2: #eb6834; --viz-3: #1baf7a; --viz-4: #eda100; }
@media (prefers-color-scheme: dark) { :root:where(:not([data-theme="light"])):not(.light) .viz-root { --viz-1: #3987e5; --viz-2: #d95926; --viz-3: #199e70; --viz-4: #c98500; } }
.dark .viz-root, :root[data-theme="dark"] .viz-root { --viz-1: #3987e5; --viz-2: #d95926; --viz-3: #199e70; --viz-4: #c98500; }
`;

export function AdminAnalytics() {
  const [range, setRange] = useState("30d");
  const [data, setData] = useState<Analytics | null>(null);
  const [tables, setTables] = useState(false);

  useEffect(() => {
    api<Analytics>(`/api/identity/analytics?range=${range}`).then((r) => { if (r.ok) setData(r.data); else toast.error(r.data.error ?? "Could not read analytics"); });
  }, [range]);

  if (!data) return <p className="text-sm text-muted-foreground">Reading the wheel…</p>;

  const daily = data.daily.map((d) => ({ ...d, day: d.date.slice(5) }));
  const byDirection = ["east", "south", "west", "north"].map((dir) => ({ direction: dir, count: data.ceremonies_by_direction[dir] ?? 0 }));
  const byRole = Object.entries(data.people_by_role).filter(([, n]) => n > 0).map(([role, count]) => ({ role: ROLE_LABELS[role as Role] ?? role, count }));
  const tile = (label: string, value: number, sub: string) => (
    <Card><CardHeader className="pb-1"><CardDescription>{label}</CardDescription><CardTitle className="text-2xl tabular-nums">{value}</CardTitle></CardHeader><CardContent className="text-xs text-muted-foreground">{sub}</CardContent></Card>
  );

  return (
    <div className="viz-root space-y-4">
      <style>{VIZ_TOKENS}</style>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger className="w-40" aria-label="Range"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="7d">Last 7 days</SelectItem><SelectItem value="30d">Last 30 days</SelectItem><SelectItem value="90d">Last 90 days</SelectItem></SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => setTables(!tables)} aria-pressed={tables}>{tables ? "Show charts" : "Show as tables"}</Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tile("Turns spoken", data.totals.turns, `${data.totals.witnessings} witnessed`)}
        {tile("Ceremonies", data.totals.ceremonies, "opened and closed in range")}
        {tile("Diary entries", data.totals.diary, "in ceremonies")}
        {tile("Sign-ins", data.totals.sign_ins, `${data.totals.new_people} new people`)}
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Activity</CardTitle><CardDescription>Per day, in the range. Three series; hover a day for its values.</CardDescription></CardHeader>
        <CardContent>
          {tables ? (
            <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Day</TableHead><TableHead>Turns</TableHead><TableHead>Ceremonies opened</TableHead><TableHead>Closed</TableHead><TableHead>Diary</TableHead><TableHead>New people</TableHead><TableHead>Sign-ins</TableHead></TableRow></TableHeader><TableBody>{data.daily.filter((d) => d.turns + d.ceremonies_opened + d.ceremonies_closed + d.diary + d.new_people + d.sign_ins > 0).map((d) => <TableRow key={d.date}><TableCell>{d.date}</TableCell><TableCell className="tabular-nums">{d.turns}</TableCell><TableCell className="tabular-nums">{d.ceremonies_opened}</TableCell><TableCell className="tabular-nums">{d.ceremonies_closed}</TableCell><TableCell className="tabular-nums">{d.diary}</TableCell><TableCell className="tabular-nums">{d.new_people}</TableCell><TableCell className="tabular-nums">{d.sign_ins}</TableCell></TableRow>)}</TableBody></Table></div>
          ) : (
            <ChartContainer config={SERIES} className="h-64 w-full">
              <LineChart data={daily} margin={{ left: 4, right: 12, top: 8, bottom: 4 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={(props) => <ChartLegendContent {...(props as React.ComponentProps<typeof ChartLegendContent>)} />} />
                <Line type="monotone" dataKey="turns" stroke="var(--color-turns)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="ceremonies_opened" stroke="var(--color-ceremonies_opened)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                <Line type="monotone" dataKey="diary" stroke="var(--color-diary)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              </LineChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="text-base">Ceremonies by direction</CardTitle><CardDescription>In the range.</CardDescription></CardHeader>
          <CardContent>
            {tables ? (
              <Table><TableBody>{byDirection.map((d) => <TableRow key={d.direction}><TableCell className="capitalize">{d.direction}</TableCell><TableCell className="text-right tabular-nums">{d.count}</TableCell></TableRow>)}</TableBody></Table>
            ) : (
              <ChartContainer config={DIRECTION_CHART} className="h-48 w-full">
                <BarChart data={byDirection} margin={{ left: 4, right: 4, top: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="direction" tickLine={false} axisLine={false} className="capitalize" />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">People by role</CardTitle><CardDescription>Everyone on the wheel.</CardDescription></CardHeader>
          <CardContent>
            {tables ? (
              <Table><TableBody>{byRole.map((d) => <TableRow key={d.role}><TableCell>{d.role}</TableCell><TableCell className="text-right tabular-nums">{d.count}</TableCell></TableRow>)}</TableBody></Table>
            ) : (
              <ChartContainer config={ROLE_CHART} className="h-48 w-full">
                <BarChart data={byRole} layout="vertical" margin={{ left: 4, right: 12, top: 4 }}>
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="role" width={120} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[0, 4, 4, 0]} maxBarSize={22} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Circles that held the most</CardTitle><CardDescription>Ceremonies in the range, by circle.</CardDescription></CardHeader>
          <CardContent>
            <Table><TableBody>{data.top_circles.map((c) => <TableRow key={c.id}><TableCell className="truncate">{c.name}</TableCell><TableCell className="text-right tabular-nums">{c.ceremonies}</TableCell></TableRow>)}{data.top_circles.length === 0 && <TableRow><TableCell className="text-sm text-muted-foreground">None in range.</TableCell></TableRow>}</TableBody></Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
