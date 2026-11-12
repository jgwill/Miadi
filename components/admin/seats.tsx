"use client";

/** /admin → Seats: every Research Participant seat, bringing one in, issuing and revoking grants (jgwill/Miadi#976). */

import { useCallback, useEffect, useState } from "react";
import { ErrorNote, Loading } from "@/components/community/page-shell";
import { SeatsCard } from "@/components/community/seats-card";
import { api, type Person, type SeatView } from "@/lib/community/client";

export function AdminSeats({ refreshKey }: { refreshKey: number }) {
  const [seats, setSeats] = useState<SeatView[] | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [s, p] = await Promise.all([api<{ seats: SeatView[] }>("/api/identity/seats"), api<{ people: Person[] }>("/api/identity/people?status=active&limit=500")]);
    if (!s.ok) return setError(s.data.error ?? `HTTP ${s.status}`);
    setError(null);
    setSeats(s.data.seats);
    if (p.ok) setPeople(p.data.people ?? []);
  }, []);
  useEffect(() => { void load(); }, [load, refreshKey]);
  if (error) return <ErrorNote message={error} />;
  if (!seats) return <Loading />;
  return <SeatsCard admin seats={seats} people={people} onChanged={() => void load()} />;
}
