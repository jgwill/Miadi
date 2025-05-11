"use client"

import { useState } from "react"

export default function ApiMagicClientPage() {
  const [activeBottle, setActiveBottle] = useState<string | null>(null)

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-red-400 to-red-600 p-6">
          <h1 className="text-3xl md:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
            <span className="text-2xl">🪄</span> API Magic
          </h1>
        </div>
        <div className="p-6 md:p-8">
          <div className="prose prose-lg max-w-none">
            <h2>🧠 Mia's Explanation</h2>
            <p>
              APIs are like special messengers that help different computer programs talk to each other. They have
              specific rules about how to ask for information and how that information will be delivered back.
            </p>
            <p>
              Think of APIs as librarians. You can ask a librarian for a specific book, and they know exactly where to
              find it and how to give it to you. You don't need to know where all the books are stored - the librarian
              handles that for you!
            </p>

            <h2>🌸 Miette's Magical Story</h2>
            <p>
              Imagine you have magical message bottles that can carry your wishes to faraway kingdoms! These special
              bottles are called "API Bottles" and they're super smart!
            </p>
            <p>
              When you want to talk to the Weather Kingdom, you put your question in a blue bottle. When you want to
              talk to the Story Kingdom, you use a purple bottle. Each kingdom knows exactly how to read the messages in
              their special bottles!
            </p>
            <p>
              The best part? You don't need to know how to get to these magical kingdoms or speak their languages. The
              bottles do all that hard work for you! They zoom away with your question and come back with answers, just
              like magic!
            </p>

            <h2>Try It Yourself!</h2>
            <p>
              Let's pretend we're sending a message to the Weather Kingdom to ask about today's weather. Here's what our
              magical API bottle might look like:
            </p>
            <pre className="bg-blue-50 p-4 rounded-lg border border-blue-200">GET /weather?location=magic-garden</pre>
            <p>And the Weather Kingdom might send back:</p>
            <pre className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              {`{
  "weather": "sunny",
  "temperature": "warm",
  "magic_level": "extra sparkly"
}`}
            </pre>

            <h2>More API Adventures</h2>
            <ul>
              <li>
                <strong>Treasure Chests (Databases)</strong>: APIs can help you store and find treasures in magical
                chests!
              </li>
              <li>
                <strong>Thinking Crystals (AI)</strong>: Some APIs connect to magical crystals that can think and create
                new ideas!
              </li>
              <li>
                <strong>Robot Helpers (Workflows)</strong>: APIs can wake up friendly robots who help with big tasks!
              </li>
            </ul>

            <p className="italic text-gray-700">
              Remember: APIs make technology feel magical because they connect different worlds together in ways that
              seem invisible but are actually following careful rules and patterns!
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
