import { headers } from 'next/headers'
import Link from 'next/link'
import { Compass, PenLine } from 'lucide-react'
import { isWritingHost } from '@/lib/writing-host.mjs'
import { isExplorerHost } from '@/lib/explorer-host.mjs'

export default async function NotFound() {
  // Asked only when a writing host is named; unset, this page reads no header (Episode 567, S1).
  const writingHost = process.env.MIADI_WRITING_HOST ? isWritingHost((await headers()).get('host')) : false
  const explorer = process.env.MIADI_EXPLORER_HOST ? isExplorerHost((await headers()).get('host')) : false
  const writing = writingHost || explorer
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="max-w-md mx-auto text-center">
        <div className="mb-8">
          <h1 className="text-6xl font-bold text-gray-900 mb-4">404</h1>
          <h2 className="text-2xl font-semibold text-gray-700 mb-2">Page Not Found</h2>
          <p className="text-gray-600 mb-8">
            Whoahhhh The page you're looking for doesn't exist or has been moved.
          </p>
        </div>
        
        <div className="space-y-4">
          <Link 
            href="/"
            className={`${writing ? "miadi-press " : ""}inline-block bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors`}
          >
            {explorer ? (
              <>
                <Compass aria-hidden size={16} strokeWidth={1.9} style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />
                The explorations
              </>
            ) : writing ? (
              <>
                <PenLine aria-hidden size={16} strokeWidth={1.9} style={{ display: 'inline', marginRight: 6, verticalAlign: '-2px' }} />
                Your desk
              </>
            ) : (
              'Go Home'
            )}
          </Link>
          
          {!writing && <div className="text-sm text-gray-500">
            <p>Looking for the API documentation?</p>
            <Link 
              href="/docs/kids"
              className="text-blue-600 hover:text-blue-800 underline"
            >
              Visit API Docs
            </Link>
          </div>}
        </div>
      </div>
    </div>
  )
}
