import { GoogleGenerativeAI, ChatSession, GenerativeModel, Part, Content } from "@google/generative-ai";
import { Persona } from './personas';

let GEMINI_API_KEY: string | null = null;

async function getApiKey(): Promise<string> {
  if (GEMINI_API_KEY) return GEMINI_API_KEY;

  try {
    const response = await fetch('/api/gemini-key');
    if (!response.ok) {
      throw new Error(`Failed to fetch API key: ${response.statusText}`);
    }
    const { apiKey } = await response.json();
    if (!apiKey) {
      throw new Error('API key not found in response.');
    }
    GEMINI_API_KEY = apiKey;
    return apiKey;
  } catch (error) {
    console.error("Error fetching Gemini API key:", error);
    throw new Error("Could not retrieve Gemini API key.");
  }
}

let chat: ChatSession | null = null;
let generativeModel: GenerativeModel | null = null;
let currentSystemInstruction: string = "";

export const initializeGeminiService = async (systemInstruction: string, history?: Content[]) => {
  try {
    const apiKey = await getApiKey();
    const genAI = new GoogleGenerativeAI(apiKey);
    
  const modelName = "gemini-2.5-flash-lite";

    generativeModel = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: systemInstruction,
    });

    chat = generativeModel.startChat({
      history: history || [],
    });
    currentSystemInstruction = systemInstruction;
    console.log("Gemini service initialized with system instruction:", systemInstruction);
  } catch (error: any) {
    console.error("Failed to initialize Gemini service:", error);
    throw new Error(error.message || "Failed to initialize Gemini service.");
  }
};


export const sendMessageToGemini = async (message: string, onChunk: (chunk: string) => void, onComplete: () => void, onError: (error: string) => void) => {
  if (!chat) {
    onError("Gemini service not initialized. Please select a persona first.");
    onComplete();
    return;
  }

  try {
    const result = await chat.sendMessageStream(message);
    for await (const chunk of result.stream) {
      onChunk(chunk.text());
    }
    onComplete();
  } catch (error: any) {
    console.error("Error sending message to Gemini:", error);
    onError(error.message || "An unknown error occurred.");
    onComplete();
  }
};

export const resetGeminiSession = (newSystemInstruction?: string, history?: Content[]) => {
  const instructionToUse = newSystemInstruction || currentSystemInstruction;
  initializeGeminiService(instructionToUse, history);
  console.log("Gemini session reset.");
};

// Helper to format messages for Gemini history (if needed for re-initialization with history)
export const formatMessagesForGeminiHistory = (messages: { text: string; sender: 'user' | 'model' }[]): Content[] => {
  return messages.map(msg => ({
    role: msg.sender === 'user' ? 'user' : 'model',
    parts: [{ text: msg.text }],
  }));
};

// Placeholder for multimodal input (image/audio)
export const sendMessageWithMultimodalInput = async (
  messageText: string,
  imageData?: { mimeType: string; data: string },
  audioData?: { mimeType: string; data: string },
  onChunk: (chunk: string) => void,
  onComplete: () => void,
  onError: (error: string) => void
) => {
  if (!chat) {
    onError("Gemini service not initialized. Please select a persona first.");
    onComplete();
    return;
  }

  const parts: Part[] = [];

  if (messageText) {
    parts.push({ text: messageText });
  }
  if (imageData) {
    parts.push({ inlineData: { mimeType: imageData.mimeType, data: imageData.data } });
  }
  if (audioData) {
    parts.push({ inlineData: { mimeType: audioData.mimeType, data: audioData.data } });
  }

  if (parts.length === 0) {
    onError("Cannot send an empty message.");
    onComplete();
    return;
  }

  try {
    const result = await chat.sendMessageStream(parts);
    for await (const chunk of result.stream) {
      onChunk(chunk.text());
    }
    onComplete();
  } catch (error: any) {
    console.error("Error sending multimodal message to Gemini:", error);
    onError(error.message || "An unknown error occurred during multimodal message.");
    onComplete();
  }
};
