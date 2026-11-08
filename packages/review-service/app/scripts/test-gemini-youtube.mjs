import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { generateText } from "ai"

const google = createGoogleGenerativeAI({ apiKey: process.env.GEMINI_API_KEY })

const url = "https://youtu.be/BOOfy3Yshtw"

async function main() {
  try {
    const { text, usage } = await generateText({
      model: google("gemini-3.7-flash"),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "In 3 bullet points, what is this video about? Include one timestamp.",
            },
            { type: "file", mediaType: "video/mp4", data: url },
          ],
        },
      ],
    })
    console.log("SUCCESS:\n", text)
    console.log("USAGE:", usage)
  } catch (err) {
    console.log("FAILED:", err?.message || err)
    if (err?.responseBody) console.log("BODY:", err.responseBody)
  }
}

main()
