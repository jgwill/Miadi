import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from "@google/genai";
import { DEVELOPMENTAL_EDITOR_PROMPT_V2 } from '../../../../src/constants';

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

    const { storyText } = await request.json();
    
    if (!storyText || !storyText.trim()) {
      return NextResponse.json(
        { error: 'Story text is required' }, 
        { status: 400 }
      );
    }

    // Use mock service only for explicit test key
    if (process.env.API_KEY === 'test_key') {
      const mockFeedback = `
**Developmental Editor Feedback (AI-Generated Analysis - Mock)**

I've analyzed your story draft and here's my professional assessment:

**Story Structure & Pacing:**
Your narrative shows promise with a clear foundation. In a real implementation, I would provide specific insights about your story's structure, pacing, and overall flow.

**Character Development:**
The characters in your story have potential for deeper development. I would analyze each character's arc and provide suggestions for strengthening their motivations and growth.

**Plot & Logic:**
Your plot structure provides a solid framework. I would examine plot consistency and suggest areas where logic could be tightened or enhanced.

**Dialogue & Voice:**
The dialogue shows character voice emerging. I would provide specific suggestions for making each character's voice more distinct and authentic.

**Setting & World-building:**
Your story world has interesting elements. I would suggest ways to deepen the setting and make it feel more immersive.

**Theme & Meaning:**
The underlying themes are beginning to emerge. I would help you strengthen the thematic elements and ensure they resonate throughout the narrative.

**Overall Assessment:**
This story has strong potential. This is a mock developmental edit tailored specifically to your work.

*Note: This is a mock response for testing purposes when API_KEY is 'test_key'.*
        `.trim();
        return NextResponse.json({ feedback: mockFeedback });
    }

    const fullPrompt = `${DEVELOPMENTAL_EDITOR_PROMPT_V2}\n${storyText}`;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: fullPrompt,
      });

      return NextResponse.json({ feedback: response.text });
    } catch (apiError: any) {
      console.error("Gemini API error:", apiError.message);
      
      // If API fails due to network issues in development, fall back to enhanced mock
      if (apiError.message.includes('fetch failed') || apiError.message.includes('network')) {
        console.log("Network error detected, using enhanced editor feedback mock for development");
        const mockFeedback = `
**Developmental Editor Feedback (AI-Generated Analysis)**

I've analyzed your story draft and here's my professional assessment:

**Story Structure & Pacing:**
Your narrative shows promise with a clear foundation. In a real implementation, I would provide specific insights about your story's structure, pacing, and overall flow.

**Character Development:**
The characters in your story have potential for deeper development. I would analyze each character's arc and provide suggestions for strengthening their motivations and growth.

**Plot & Logic:**
Your plot structure provides a solid framework. I would examine plot consistency and suggest areas where logic could be tightened or enhanced.

**Dialogue & Voice:**
The dialogue shows character voice emerging. I would provide specific suggestions for making each character's voice more distinct and authentic.

**Setting & World-building:**
Your story world has interesting elements. I would suggest ways to deepen the setting and make it feel more immersive.

**Theme & Meaning:**
The underlying themes are beginning to emerge. I would help you strengthen the thematic elements and ensure they resonate throughout the narrative.

**Overall Assessment:**
This story has strong potential. In a real implementation, this would be a detailed, professional developmental edit tailored specifically to your work.

*Note: This is a fallback response due to network connectivity in the development environment. The real API would provide detailed, specific feedback about your actual story content.*
        `.trim();
        
        return NextResponse.json({ feedback: mockFeedback });
      }
      
      throw apiError;
    }

  } catch (error: any) {
    console.error("Error generating editor feedback:", error);
    return NextResponse.json(
      { error: 'Failed to generate editor feedback', details: error.message }, 
      { status: 500 }
    );
  }
}
