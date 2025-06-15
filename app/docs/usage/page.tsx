import Link from "next/link"
export default function ApiUsage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-between p-4 sm:p-6 md:p-8">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md">
        <h1 className="text-4xl font-bold mb-8 text-center dark:text-white">Redis Memory API</h1>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">Memory API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Read Operations</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/memory?key=your-key</code>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Metadata Operations</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/memory/meta?key=your-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Returns metadata about the key without retrieving the full value.
            </p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Write Operations</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/memory</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
"key": "your-key",
"value": "your-value",
"ttl": -1
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">List All Keys (Writers Only)</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/memory?list=true</code>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">Scan API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Basic Pattern Matching</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/scan?pattern=your-pattern*</code>
            <p className="mt-2 text-sm dark:text-gray-300">Examples:</p>
            <ul className="mt-1 text-sm dark:text-gray-300 list-disc list-inside">
              <li>
                <code>pattern=redstones:*</code> - All RedStone keys
              </li>
              <li>
                <code>pattern=lattices:user:*</code> - All Lattice keys with "user:" prefix
              </li>
              <li>
                <code>pattern=*:config</code> - All keys ending with ":config"
              </li>
              <li>
                <code>
                  pattern={"{"}redstones:*,lattices:*{"}"}
                </code>{" "}
                - Multiple patterns
              </li>
            </ul>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Advanced Regex Matching (Writers Only)</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/scan?regex=your-regex-pattern</code>
            <p className="mt-2 text-sm dark:text-gray-300">Examples:</p>
            <ul className="mt-1 text-sm dark:text-gray-300 list-disc list-inside">
              <li>
                <code>regex=^redstones:user:\\d+$</code> - RedStone keys with numeric user IDs
              </li>
              <li>
                <code>regex=^(redstones|lattices):temp:.*</code> - Temporary keys in both collections
              </li>
            </ul>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Limiting Results</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/scan?pattern=*&amp;limit=50</code>
            <p className="mt-2 text-sm dark:text-gray-300">Default limit is 100 if not specified.</p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Gather Memory Values</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/gather-memory?pattern=*</code>
            <p className="mt-2 text-sm dark:text-gray-300">Retrieve matching keys and their stored values. Use <code>limit</code> to cap items and <code>scanLimit</code> to control scanning depth.</p>
            <p className="mt-2 text-sm dark:text-gray-300">CLI: <code>node scripts/miadi-cli.js gather-memory pattern=redstones:* limit=10</code></p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Collect Specific Keys</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/collect-memory</code>
            <p className="mt-2 text-sm dark:text-gray-300">Send a list of keys and optional <code>limit</code> in the body.</p>
            <p className="mt-2 text-sm dark:text-gray-300">CLI: <code>node scripts/miadi-cli.js collect-memory redstones:one redstones:two limit=2</code></p>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-md mb-6">
            <h4 className="font-medium mb-2 text-blue-700 dark:text-blue-300">Permission Levels</h4>
            <ul className="text-sm text-blue-700 dark:text-blue-300 list-disc list-inside">
              <li>
                <strong>Reader Token:</strong> Can only scan keys with "redstones:", "lattice:", or "lattices:" prefixes
              </li>
              <li>
                <strong>Writer Token:</strong> Can scan all keys and use regex pattern matching
              </li>
            </ul>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">RedStones API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Read RedStone</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">GET /api/redstones/your-redstone-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "redstones:" prefix is automatically added to the key.
            </p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Write RedStone (Writers Only)</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/redstones/your-redstone-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
"value": "your-value"
}`}</pre>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "redstones:" prefix is automatically added to the key.
            </p>
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">Lattices API Usage</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Plural Form (lattices:)</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 font-medium dark:text-gray-300">Read Lattice (Plural Form)</p>
            <code className="text-sm dark:text-gray-300">GET /api/lattices/your-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "lattices:" prefix is automatically added to the key.
            </p>

            <p className="mt-4 mb-2 font-medium dark:text-gray-300">Write Lattice (Plural Form, Writers Only)</p>
            <code className="text-sm dark:text-gray-300">POST /api/lattices/your-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
"value": "your-value"
}`}</pre>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "lattices:" prefix is automatically added to the key.
            </p>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Singular Form (lattice:)</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <p className="mb-2 font-medium dark:text-gray-300">Read Lattice (Singular Form)</p>
            <code className="text-sm dark:text-gray-300">GET /api/lattice/your-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "lattice:" prefix is automatically added to the key.
            </p>

            <p className="mt-4 mb-2 font-medium dark:text-gray-300">Write Lattice (Singular Form, Writers Only)</p>
            <code className="text-sm dark:text-gray-300">POST /api/lattice/your-key</code>
            <p className="mt-2 text-sm dark:text-gray-300">Request body:</p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
"value": "your-value"
}`}</pre>
            <p className="mt-2 text-sm dark:text-gray-300">
              Note: The "lattice:" prefix is automatically added to the key.
            </p>
          </div>

          <p className="text-sm text-gray-600 dark:text-gray-400 italic">
            Note: When using the Lattice input in the navigation bar, the system will automatically route to the correct
            endpoint based on the prefix in your key. If you include "lattice:" at the beginning, it will use the
            singular form; otherwise, it will use the plural "lattices:" form.
          </p>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-semibold mb-4 dark:text-white">Narrative Performance API</h2>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Create Performance Session</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/narrative-performance</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Creates a new performance session for a narrative stored in Redis.
            </p>
            <pre className="mt-1 text-sm dark:text-gray-300">{`{
  "narrativeKey": "redstones:narrative:123",
  "mode": "emotional_storytelling"
}`}</pre>
          </div>

          <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Initialize Performance</h3>
          <div className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md mb-6">
            <code className="text-sm dark:text-gray-300">POST /api/narrative-performance/initialize</code>
            <p className="mt-2 text-sm dark:text-gray-300">
              Initializes a performance by analyzing narrative structure and preparing for playback.
            </p>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-4 rounded-md mb-6">
            <h4 className="font-medium mb-2 text-blue-700 dark:text-blue-300">Learn More</h4>
            <p className="text-sm text-blue-700 dark:text-blue-300 mb-2">
              The Narrative Performance feature transforms written narratives into immersive audio experiences with
              customizable emotional modulation.
            </p>
            <Link href="/docs/narrative-performance" className="text-sm text-blue-700 dark:text-blue-300 underline">
              View complete Narrative Performance documentation
            </Link>
          </div>
        </section>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Authentication</h3>
        <p className="mb-4 dark:text-gray-300">All APIs require Bearer token authentication:</p>
        <div className="space-y-2 mb-6">
          <div>
            <p className="font-medium dark:text-gray-300">Reader Token (Read-only access):</p>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer ITERAX_TOKEN`}</pre>
          </div>
          <div>
            <p className="font-medium dark:text-gray-300">Writer Token (Read and write access):</p>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">{`Authorization: Bearer ITERAX_TOKEN_WRITER`}</pre>
          </div>
        </div>

        <h3 className="text-xl font-medium mb-2 dark:text-gray-200">Example Responses</h3>

        <h4 className="font-medium mt-4 dark:text-gray-200">Get Value Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
"key": "your-key",
"value": "stored value",
"timestamp": "2023-04-01T12:34:56.789Z"
}`}
        </pre>

        <h4 className="font-medium mt-4 dark:text-gray-200">Metadata Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
  "key": "redstones:example",
  "exists": true,
  "ttl": 3600,        // Time to live in seconds, null if no expiration
  "type": "redstone", // Inferred from key pattern
  "preview": "This is a preview of the content...",  // First 120 chars if string
  "lastModified": "2023-04-01T12:34:56.789Z"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Store Value Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
"key": "your-key",
"value": "your-value",
"ttl": -1,
"timestamp": "2023-04-01T12:34:56.789Z",
"message": "Value stored successfully"
}`}
        </pre>

        <h4 className="font-medium dark:text-gray-200">Scan Keys Response</h4>
        <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto mb-4 dark:text-gray-300">
          {`{
"pattern": "redstones:*",
"keys": ["redstones:key1", "redstones:key2", "redstones:key3"],
"count": 3,
"limit": 100,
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
"message": "Invalid or missing authentication token"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">Forbidden (403)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
"error": "Forbidden",
"message": "Regex pattern matching is only available for writer tokens"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">Missing Key (400)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
"error": "Missing key parameter",
"message": "Please provide a key parameter in the URL"
}`}
            </pre>
          </div>

          <div>
            <h4 className="font-medium dark:text-gray-200">Key Not Found (404)</h4>
            <pre className="bg-gray-100 dark:bg-gray-900 p-4 rounded-md overflow-auto dark:text-gray-300">
              {`{
"error": "Key not found",
"message": "No value found for key: your-key"
}`}
            </pre>
          </div>
        </div>
      </div>
    </main>
  )
}
