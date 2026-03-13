/**
 * Medicine Wheel Ontology Core — Local Fallback
 *
 * This module provides local definitions for the medicine-wheel-ontology-core
 * package types and constants. Used as a fallback when the npm package
 * cannot be resolved during build.
 */

// ═══════════════════════════════════════════════════════════════════════════
// Direction Types & Constants
// ═══════════════════════════════════════════════════════════════════════════

export type DirectionName = "east" | "south" | "west" | "north";

export interface Direction {
  name: DirectionName;
  ojibwe: string;
  season: string;
  lifeStage: string;
  ages: string;
  medicine: string[];
  teachings: string[];
  practices: string[];
}

export const DIRECTIONS: Direction[] = [
  {
    name: "east",
    ojibwe: "Waabanong",
    season: "Spring",
    lifeStage: "Birth/Infancy",
    ages: "0-12",
    medicine: ["Tobacco", "Semaa"],
    teachings: ["New beginnings", "Vision", "Illumination", "Hope"],
    practices: ["Sunrise ceremony", "Vision quest", "Naming ceremony"],
  },
  {
    name: "south",
    ojibwe: "Zhaawanong",
    season: "Summer",
    lifeStage: "Youth/Adolescence",
    ages: "13-25",
    medicine: ["Cedar", "Giizhik"],
    teachings: ["Growth", "Learning", "Trust", "Relationships"],
    practices: ["Fasting", "Sweat lodge", "Coming of age"],
  },
  {
    name: "west",
    ojibwe: "Ningaabii'anong",
    season: "Fall",
    lifeStage: "Adult",
    ages: "26-55",
    medicine: ["Sage", "Mashkodewashk"],
    teachings: ["Reflection", "Introspection", "Harvest", "Gratitude"],
    practices: ["Healing ceremonies", "Grief rituals", "Harvest feast"],
  },
  {
    name: "north",
    ojibwe: "Giiwedinong",
    season: "Winter",
    lifeStage: "Elder",
    ages: "56+",
    medicine: ["Sweetgrass", "Wiingashk"],
    teachings: ["Wisdom", "Completion", "Ancestors", "Rest"],
    practices: ["Storytelling", "Teaching circles", "Winter count"],
  },
];

export const DIRECTION_COLORS: Record<DirectionName, string> = {
  east: "#FFD700", // Gold/Yellow - sunrise
  south: "#DC2626", // Red - fire/growth
  west: "#1E3A5F", // Deep blue/black - introspection
  north: "#F5F5F5", // White - snow/wisdom
};

// ═══════════════════════════════════════════════════════════════════════════
// Ceremony Types & Constants
// ═══════════════════════════════════════════════════════════════════════════

export type CeremonyType =
  | "smudging"
  | "talking_circle"
  | "spirit_feeding"
  | "opening"
  | "closing";

export const CEREMONY_ICONS: Record<CeremonyType, string> = {
  smudging: "🌿",
  talking_circle: "🔥",
  spirit_feeding: "🍃",
  opening: "🌅",
  closing: "🌙",
};

export interface CeremonyLog {
  id: string;
  type: CeremonyType;
  direction: DirectionName;
  participants: string[];
  medicines_used: string[];
  intentions: string[];
  timestamp: string;
  research_context?: string;
  relations_honored?: string[];
}

// ═══════════════════════════════════════════════════════════════════════════
// Node & Edge Types (Relational Graph)
// ═══════════════════════════════════════════════════════════════════════════

export type NodeType =
  | "human"
  | "land"
  | "spirit"
  | "ancestor"
  | "future"
  | "knowledge";

export interface RelationalNode {
  id: string;
  type: NodeType;
  name: string;
  direction?: DirectionName;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface RelationalEdge {
  id: string;
  from_id: string;
  to_id: string;
  relationship_type: string;
  strength: number;
  ceremony_honored: boolean;
  obligations: string[];
  created_at: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// Narrative & Cycle Types
// ═══════════════════════════════════════════════════════════════════════════

export interface NarrativeBeat {
  id: string;
  direction: DirectionName;
  title: string;
  description: string;
  prose?: string;
  ceremonies: string[];
  learnings: string[];
  timestamp: string;
  act: number;
  relations_honored: string[];
}

export interface MedicineWheelCycle {
  id: string;
  research_question: string;
  start_date: string;
  current_direction: DirectionName;
  beats: string[];
  ceremonies_conducted: number;
  relations_mapped: number;
  wilson_alignment: number;
  ocap_compliant: boolean;
}
