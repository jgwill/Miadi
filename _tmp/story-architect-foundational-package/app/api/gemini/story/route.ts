import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from "@google/genai";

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

    const { prompt, context } = await request.json();
    
    if (!prompt) {
      return NextResponse.json(
        { error: 'Prompt is required' }, 
        { status: 400 }
      );
    }

    const fullPrompt = `
        Story Premise: "${context}"

        Based on the premise above, please provide a story suggestion for the following element:
        ---
        ${prompt}
        ---
        Please provide a creative and engaging suggestion.
        `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: fullPrompt,
    });

    return NextResponse.json({ suggestion: response.text });

  } catch (error: any) {
    console.error("Error generating story suggestion:", error);
    return NextResponse.json(
      { error: 'Failed to generate story suggestion', details: error.message }, 
      { status: 500 }
    );
  }
}
