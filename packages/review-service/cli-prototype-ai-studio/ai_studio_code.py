import os
from google import genai

client = genai.Client(
    api_key=os.environ.get("GEMINI_API_KEY"),
)

tools = [
    {
        'type': 'google_search',
    },
    {
        'type': 'url_context',
    },
]

generation_config = {
    'max_output_tokens': 65536,
    'top_p': 0.95,
    'thinking_level': 'high',
}

interaction = client.interactions.create(
    model='models/gemini-3.7-flash',
    input='INSERT_INPUT_HERE',
    system_instruction='You help be prepare what is bellow from a given Youtube video (probably you use the transcription)


go over the data points in terms of a narrative and the aspect that are touched inside of this video less than 55 words per aspect excluding the title that you will give to each of the aspect that you find in the video 



expand with the actual end result of implementation that we are capable of doing with this and start by showing us the core aspect of that in less than 55 words then named it and results 


you organize into great markdown sections starting with the Title of the Miadi-Review, 
the video URL


the content',
    tools=tools,
    generation_config=generation_config,
)

print(interaction.steps[-1])


