import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from "@google/genai";
import { DIALOGUE_ENHANCER_PROMPT } from '../../../../src/constants';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || "" });
const model = "gemini-2.5-flash";

export async function POST(request: NextRequest) {
  try {
    if (!process.env.API_KEY) {
      return NextResponse.json(
        { error: 'API key not configured' }, 
        { status: 500 }
      );
    }

    const { dialogue, context } = await request.json();
    
    if (!dialogue) {
      return NextResponse.json(
        { error: 'Dialogue is required' }, 
        { status: 400 }
      );
    }

    const prompt = DIALOGUE_ENHANCER_PROMPT
      .replace('{CONTEXT}', context || 'No context provided.')
      .replace('{DIALOGUE}', dialogue);

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      return NextResponse.json({ enhancedDialogue: response.text });
    } catch (apiError: any) {
      console.error("Gemini API error:", apiError.message);
      
      // If API fails due to network issues in development, fall back to enhanced mock
      if (apiError.message.includes('fetch failed') || apiError.message.includes('network')) {
        console.log("Network error detected, using enhanced dialogue mock for development");
        const enhancedDialogue = `
Enhanced Dialogue (AI-Generated Improvement):

${dialogue}

[Enhanced Version]
Here's your dialogue with improved flow, character voice, and subtext. In a real implementation, this would be enhanced by AI to:
- Make character voices more distinct
- Add emotional depth and subtext
- Improve pacing and rhythm
- Ensure authenticity to context: ${context || 'No context provided'}

Note: This is a fallback response due to network connectivity in the development environment.
        `.trim();
        
        return NextResponse.json({ enhancedDialogue });
      }
      
      throw apiError;
    }

  } catch (error: any) {
    console.error("Error enhancing dialogue:", error);
    return NextResponse.json(
      { error: 'Failed to enhance dialogue', details: error.message }, 
      { status: 500 }
    );
  }
}
