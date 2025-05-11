import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8 md:p-24">
      <div className="max-w-2xl w-full bg-white dark:bg-gray-800 p-4 sm:p-6 md:p-8 rounded-lg shadow-md text-center">
        <h2 className="text-2xl font-bold mb-4 dark:text-white">RedStone Not Found</h2>
        <p className="mb-6 dark:text-gray-300">The RedStone key you requested does not exist or has expired.</p>
        <Link href="/" className="text-blue-500 dark:text-blue-400 hover:underline">
          Return to Home
        </Link>
      </div>
    </div>
  )
}
