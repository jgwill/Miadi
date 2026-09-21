import { GoogleGenAI } from '@google/genai';
import type { Interactions } from '@google/genai';

const ai = new GoogleGenAI({
    apiKey: process.env['GEMINI_API_KEY'],
});

const tools: Interactions.Tool[] = [
    {
        type: 'google_search',
    },
    {
        type: 'url_context',
    },
];

const generationConfig = {
    max_output_tokens: 65536,
    topP: 0.95,
    thinkingLevel: 'high',
};

async function main() {
    const interaction = await ai.interactions.create({
        model: 'models/gemini-3.7-flash',
        input: 'INSERT_INPUT_HERE',
        system_instruction: 'You help be prepare what is bellow from a given Youtube video (probably you use the transcription)


go over the data points in terms of a narrative and the aspect that are touched inside of this video less than 55 words per aspect excluding the title that you will give to each of the aspect that you find in the video 



expand with the actual end result of implementation that we are capable of doing with this and start by showing us the core aspect of that in less than 55 words then named it and results 


you organize into great markdown sections starting with the Title of the Miadi-Review, 
the video URL


the content',
        tools: tools,
        generation_config: generationConfig,
    });

    console.log(interaction.steps?.at(-1));
}

main();


