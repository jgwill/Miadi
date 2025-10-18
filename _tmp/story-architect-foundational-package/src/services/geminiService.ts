import { GoogleGenAI } from "@google/genai";
import { DEVELOPMENTAL_EDITOR_PROMPT_V2, CHARACTER_PROFILE_SCHEMA, WORLD_BUILDING_SCHEMA, DIALOGUE_ENHANCER_PROMPT } from '../constants';
import { CharacterProfile, WorldElement, StoryComponent, StoryContent } from "../components/types";

if (!process.env.API_KEY) {
    console.error("API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
const model = "gemini-2.5-flash";

const handleError = (error: any, context: string): string => {
    console.error(`Error in ${context}:`, error);
    let message = `Sorry, an error occurred in ${context}.`;
    if (error.message) {
        message += ` Details: ${error.message}`;
    }
    return message;
};

export const getStorySuggestion = async (
    componentTitle: string,
    prompt: string,
    storyPremise: string,
    precedingComponents: StoryComponent[],
    storyContent: StoryContent
): Promise<string> => {
    try {
        const hasPrecedingContent = precedingComponents.length > 0 && precedingComponents.some(c => storyContent[c.id]);
        const formattedPrecedingContent = hasPrecedingContent
            ? precedingComponents.map(comp =>
                `## ${comp.title}\n${storyContent[comp.id] || '(Not written yet.)'}`
            ).join('\n\n---\n\n')
            : "This is the very beginning of the story. You must base your writing *entirely* on the Story Premise provided.";

        const fullPrompt = `
        You are an expert creative writer, building a story step-by-step.
        
        Your primary guide is the overall **Story Premise**: "${storyPremise}"
        
        ---
        PREVIOUSLY IN THE STORY:
        ${formattedPrecedingContent}
        ---

        Your current task is to write the story section for: **${componentTitle}**.

        **Instructions for this section:** ${prompt}

        **Crucial Directive:**
        - Your response MUST be a piece of creative writing for this section, directly continuing the story.
        - Everything you write must be directly inspired by and consistent with the **Story Premise** and the preceding story content.
        - Provide ONLY the story text itself. Do NOT include any titles, headings, introductory phrases, concluding remarks, explanations, or conversational text.
        `;
        
        const response = await ai.models.generateContent({
            model,
            contents: fullPrompt,
        });

        return response.text;
    } catch (error) {
        return handleError(error, "getStorySuggestion");
    }
};

export const getEditorFeedback = async (storyText: string): Promise<string> => {
    if (!storyText.trim()) {
        return "Please write some content before requesting feedback.";
    }
    
    try {
        const fullPrompt = `${DEVELOPMENTAL_EDITOR_PROMPT_V2}\n${storyText}`;

        const response = await ai.models.generateContent({
            model,
            contents: fullPrompt,
        });

        return response.text;
    } catch (error) {
        return handleError(error, "getEditorFeedback");
    }
};

export const getCharacterProfile = async (premise: string, characterConcept: string): Promise<CharacterProfile> => {
    const prompt = `
    Based on the story premise: "${premise}"
    
    Generate a detailed character profile for the following concept: "${characterConcept}"
    
    Please provide a rich and complex character that would fit well within the story.
    `;
    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: CHARACTER_PROFILE_SCHEMA
            }
        });

        const jsonString = response.text.trim();
        const profileData = JSON.parse(jsonString);
        return { ...profileData, id: self.crypto.randomUUID() };

    } catch (error: any) {
        console.error("Error generating character profile:", error);
        throw new Error(handleError(error, "getCharacterProfile"));
    }
};

export const getWorldBuildingDetails = async (premise: string, elementConcept: string): Promise<WorldElement> => {
    const prompt = `
    Based on the story premise: "${premise}"
    
    Generate a detailed world-building element for the following concept: "${elementConcept}"

    Flesh it out with evocative details and explain its significance to the larger world or plot.
    `;
    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: WORLD_BUILDING_SCHEMA
            }
        });
        const jsonString = response.text.trim();
        const worldData = JSON.parse(jsonString);
        return { ...worldData, id: self.crypto.randomUUID() };

    } catch (error: any) {
        console.error("Error generating world-building details:", error);
        throw new Error(handleError(error, "getWorldBuildingDetails"));
    }
};

export const getDialogueEnhancement = async (dialogue: string, context: string): Promise<string> => {
    try {
        const prompt = DIALOGUE_ENHANCER_PROMPT
            .replace('{CONTEXT}', context || 'No context provided.')
            .replace('{DIALOGUE}', dialogue);
            
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
        });

        return response.text;
    } catch (error) {
        return handleError(error, "getDialogueEnhancement");
    }
};
