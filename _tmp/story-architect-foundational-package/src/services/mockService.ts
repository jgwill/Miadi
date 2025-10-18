// Mock implementation for testing when no real API key is available
import type { CharacterProfile, WorldElement } from "../components/types";
import { randomUUID } from 'crypto';

export const createMockCharacterProfile = (premise: string, characterConcept: string): CharacterProfile => {
  return {
    id: randomUUID(),
    name: `Mock Character for "${characterConcept}"`,
    role: "Generated Character",
    description: `A character based on the concept: ${characterConcept}. This character was designed to fit within the story premise: ${premise}`,
    background: "This is a mock character profile generated for testing purposes.",
    personality: ["curious", "determined", "adaptable"],
    motivations: ["seeking truth", "finding their place", "protecting others"],
    relationships: {
      "ally": "Has a trusted companion",
      "mentor": "Learns from a wise guide"
    },
    notes: "This is a mock character created for testing the application without requiring a real API key.",
    concept: characterConcept,
    createdAt: new Date(),
    updatedAt: new Date()
  };
};

export const createMockWorldElement = (premise: string, elementConcept: string): WorldElement => {
  return {
    id: randomUUID(),
    name: `Mock World Element: ${elementConcept}`,
    type: "concept" as const,
    description: `A world-building element based on: ${elementConcept}. This element fits within the story world described as: ${premise}`,
    significance: "This element serves as a crucial part of the story's setting and atmosphere.",
    connections: ["story premise", "character development", "plot advancement"],
    details: {
      "origin": "Generated for testing",
      "importance": "High",
      "complexity": "Moderate"
    },
    createdAt: new Date(),
    updatedAt: new Date()
  };
};
