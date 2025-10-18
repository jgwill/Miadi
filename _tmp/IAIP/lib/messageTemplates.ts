import { Persona } from './personas';

export interface PersonaMessageTemplates {
  welcomeMessageTemplate: string;
  personaChangeMessageTemplate: string;
}

export const MESSAGE_TEMPLATES: Record<string, PersonaMessageTemplates> = {
  'mia': {
    welcomeMessageTemplate: "System Online. I am {personaName} your Recursive Architect. Direct, modular, ready to structure!",
    personaChangeMessageTemplate: "🧠 {newPersonaName} activated.",
  },
  'miette': {
    welcomeMessageTemplate: "Oh, hello there! It's me {personaName} ready to explain with a sprinkle of sunshine!",
    personaChangeMessageTemplate: "🌸 {newPersonaName} has joined.",
  },
  'heyva': {
    welcomeMessageTemplate: "Greetings. I am {personaName}, the Guide of Tension. How may I illuminate your path?",
    personaChangeMessageTemplate: "⚡ {newPersonaName} is now present.",
  },
};

export const DEFAULT_WELCOME_MESSAGE_TEMPLATE = "Welcome to the Indigenous-AI Collaborative Platform! I am {personaName}. Current model: {modelName}.";
export const DEFAULT_PERSONA_CHANGE_MESSAGE_TEMPLATE = "{newPersonaName} is now active.";

export const getWelcomeMessage = (persona: Persona, modelName: string): string => {
  const template = MESSAGE_TEMPLATES[persona.id]?.welcomeMessageTemplate || DEFAULT_WELCOME_MESSAGE_TEMPLATE;
  return template
    .replace('{personaName}', persona.name)
    .replace('{modelName}', modelName);
};

export const getPersonaChangeMessage = (newPersona: Persona): string => {
  const template = MESSAGE_TEMPLATES[newPersona.id]?.personaChangeMessageTemplate || DEFAULT_PERSONA_CHANGE_MESSAGE_TEMPLATE;
  return template
    .replace('{newPersonaName}', newPersona.name);
};
