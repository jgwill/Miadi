'use client'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html>
      <body>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-pink-100">
          <div className="max-w-md mx-auto text-center">
            <div className="mb-8">
              <h1 className="text-6xl font-bold text-gray-900 mb-4">Error</h1>
              <h2 className="text-2xl font-semibold text-gray-700 mb-2">Global Error</h2>
              <p className="text-gray-600 mb-8">
                A critical error occurred. Please refresh the page.
              </p>
            </div>
            
            <button
              onClick={reset}
              className="inline-block bg-red-600 text-white px-6 py-3 rounded-lg hover:bg-red-700 transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
