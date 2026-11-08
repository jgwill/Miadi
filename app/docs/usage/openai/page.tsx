import { accessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("OpenAI API") }

function OpenAIApiUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">OpenAI API</h1>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">OpenAI API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Making Completion Requests</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/ai</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "modelId": "ft:gpt-4o-mini-2024-07-18:jgwill:coaia240830e:A1vTx1hF", // Optional, uses default if not provided
  "prompt": "Your prompt text here",
  "maxTokens": 1024, // Optional
  "temperature": 0.7 // Optional
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Listing Available Models</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 font-medium dark:text-gray-300">List All Models</p>
            <code className="text-sm dark:text-gray-300">GET /api/ai/models</code>

            <p className="mt-4 mb-2 font-medium dark:text-gray-300">Get Specific Model</p>
            <code className="text-sm dark:text-gray-300">
              GET /api/ai/models?id=ft:gpt-4o-mini-2024-07-18:jgwill:coaia240830e:A1vTx1hF
            </code>
          </div>
        </section>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Authentication</h3>
        <p className="mb-4 dark:text-gray-300">All AI APIs require Writer Token authentication:</p>
        <div className="space-y-2 mb-6">
          <div>
            <p className="font-medium dark:text-gray-300">Writer Token (Required for all AI operations):</p>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer MIADI_API_TOKEN_WRITER`}</pre>
          </div>
        </div>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Example Responses</h3>

        <h4 className="font-medium mt-4 dark:text-gray-200">Completion Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "id": "cmpl-abc123",
  "model": "ft:gpt-4o-mini-2024-07-18:jgwill:coaia240830e:A1vTx1hF",
  "choices": [
    {
      "text": "Generated text response",
      "index": 0,
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 10,
    "completion_tokens": 20,
    "total_tokens": 30
  }
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Models Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "models": [
    {
      "id": "ft:gpt-4o-mini-2024-07-18:jgwill:coaia240830e:A1vTx1hF",
      "name": "CoAiA mini",
      "provider": "OpenAI",
      "providerId": "openai",
      "enabled": true,
      "toolCallType": "native"
    }
  ],
  "count": 1,
  "timestamp": "2023-04-01T12:34:56.789Z"
}`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-2 dark:text-gray-200">Error Responses</h3>
        <div className="space-y-4">
          <div>
            <h4 className="font-medium dark:text-gray-200">Unauthorized (401)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
  "error": "Unauthorized",
  "message": "Writer authentication required to access AI API"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">Model Not Found (404)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
  "error": "Model not found",
  "message": "No configuration found for model ID: your-model-id"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">OpenAI API Error</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
  "error": "invalid_request_error",
  "message": "Error message from OpenAI API",
  "code": "context_length_exceeded"
}`}
            </pre>
          </div>
        </div>

        <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-md">
          <h4 className="font-medium mb-2">Important Note</h4>
          <p>The OpenAI API key is stored securely as an environment variable and is never exposed to clients.</p>
          <p className="mt-2">Only users with the Writer Token can access these AI endpoints.</p>
        </div>
      </div>
    </main>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function OpenAIApiUsageDoor() {
  const door = await accessDoor("signed-in", "The API usage guides are for the people who hold a token.")
  if (door) return door
  return <OpenAIApiUsage />
}
