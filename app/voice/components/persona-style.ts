// Persona display helpers for the portal (client-safe; no server imports).
export interface PersonaView {
  id: string;
  name: string;
  symbol: string;
  color: string;
}

// Persona-colored identity (left border + accents). Fallback slate for unknown.
const PERSONA_COLORS: Record<string, string> = {
  jerry: "#f59e0b", // amber
  nyro: "#8b5cf6", // violet
  aureon: "#10b981", // emerald
  jamai: "#ec4899", // pink
  synth: "#06b6d4", // cyan
  salix: "#3b82f6", // blue
  ava: "#f43f5e", // rose
  tushell: "#14b8a6", // teal
  orpheus: "#a3e635", // lime
};

const FALLBACK_COLOR = "#64748b";

export function personaColor(id: string): string {
  return PERSONA_COLORS[id] ?? FALLBACK_COLOR;
}

export function personaView(
  id: string,
  personas: Record<string, { name?: string; symbol?: string }>,
): PersonaView {
  const p = personas[id];
  return {
    id,
    name: p?.name ?? id,
    symbol: p?.symbol ?? "◆",
    color: personaColor(id),
  };
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const s = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (s < 45) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
