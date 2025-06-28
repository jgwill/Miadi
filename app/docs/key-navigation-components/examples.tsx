"use client"

import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Key Navigation Examples | Narrative Group Database",
  description: "Example implementations of the key navigation components",
}

export default function ExamplesPage() {
  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-6">Key Navigation Examples</h1>

      <div className="prose dark:prose-invert max-w-none">
        <p className="lead text-xl mb-8">
          Example implementations of the key navigation components for different use cases.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Basic Key Content Viewer</h2>

        <p>
          This example shows how to use the KeyContentViewer component to display and navigate through a list of keys.
        </p>

        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState } from 'react'
import { KeyContentViewer } from '@/components/key-navigation'

export function BasicExample() {
  const [viewingKey, setViewingKey] = useState<string | null>(null)
  
  // Example list of keys
  const keys = [
    'redstones:example1',
    'redstones:example2',
    'redstones:example3',
    'lattices:example1',
    'lattices:example2'
  ]
  
  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Key List</h2>
      
      <ul className="space-y-2">
        {keys.map(key => (
          <li key={key}>
            <button
              onClick={() => setViewingKey(key)}
              className="px-3 py-1 bg-blue-100 dark:bg-blue-900 rounded hover:bg-blue-200 dark:hover:bg-blue-800"
            >
              {key}
            </button>
          </li>
        ))}
      </ul>
      
      {viewingKey && (
        <KeyContentViewer
          keys={keys}
          initialKey={viewingKey}
          onClose={() => setViewingKey(null)}
          navigationKeys={{
            previous: 'e',
            next: 'u',
            exit: 'Escape'
          }}
        />
      )}
    </div>
  )
}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Custom Navigation UI</h2>

        <p>This example shows how to use the KeyNavigator component directly to create a custom navigation UI.</p>

        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState, useEffect } from 'react'
import { KeyNavigator } from '@/components/key-navigation'

export function CustomNavigationExample() {
  const [isOpen, setIsOpen] = useState(false)
  const [content, setContent] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  
  // Example list of keys
  const keys = [
    'redstones:example1',
    'redstones:example2',
    'redstones:example3',
    'lattices:example1',
    'lattices:example2'
  ]
  
  // Convert keys to navigation items
  const navigationItems = keys.map(key => ({ key }))
  
  // Fetch content for a key
  const fetchContent = async (key: string) => {
    setIsLoading(true)
    try {
      const { authenticatedFetch } = await import('@/lib/client-auth')
      const response = await authenticatedFetch(\`/api/cluster/view-key?key=\${encodeURIComponent(key)}\`)
      const data = await response.json()
      setContent(data.value)
    } catch (error) {
      console.error('Error fetching content:', error)
      setContent(null)
    } finally {
      setIsLoading(false)
    }
  }
  
  return (
    <div>
      <button
        onClick={() => setIsOpen(true)}
        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Open Key Navigator
      </button>
      
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4">
          <KeyNavigator
            items={navigationItems}
            onNavigate={(item) => fetchContent(item.key)}
            onExit={() => setIsOpen(false)}
            navigationKeys={{
              previous: 'e',
              next: 'u',
              exit: 'Escape'
            }}
          >
            {(navProps) => (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
                {/* Custom header */}
                <div className="bg-gray-100 dark:bg-gray-700 p-4 flex items-center justify-between">
                  <h2 className="text-lg font-bold">{navProps.currentItem?.key}</h2>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={navProps.navigatePrevious}
                      disabled={!navProps.hasPrevious}
                      className="px-3 py-1 bg-gray-200 dark:bg-gray-600 rounded disabled:opacity-50"
                    >
                      Previous (E)
                    </button>
                    <span className="text-sm">
                      {navProps.currentIndex + 1} of {navProps.totalItems}
                    </span>
                    <button
                      onClick={navProps.navigateNext}
                      disabled={!navProps.hasNext}
                      className="px-3 py-1 bg-gray-200 dark:bg-gray-600 rounded disabled:opacity-50"
                    >
                      Next (U)
                    </button>
                    <button
                      onClick={navProps.exit}
                      className="ml-4 px-3 py-1 bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-200 rounded"
                    >
                      Close
                    </button>
                  </div>
                </div>
                
                {/* Content area */}
                <div className="flex-1 overflow-auto p-4">
                  {isLoading ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                    </div>
                  ) : content ? (
                    <pre className="bg-gray-50 dark:bg-gray-900 p-4 rounded overflow-auto">
                      {JSON.stringify(content, null, 2)}
                    </pre>
                  ) : (
                    <div className="text-center text-gray-500">
                      Select a key to view its content
                    </div>
                  )}
                </div>
                
                {/* Custom footer */}
                <div className="bg-gray-100 dark:bg-gray-700 p-2 text-center text-sm">
                  Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded">E</kbd> for previous, 
                  <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded ml-1">U</kbd> for next, 
                  <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded ml-1">Esc</kbd> to close
                </div>
              </div>
            )}
          </KeyNavigator>
        </div>
      )}
    </div>
  )
}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Integration with Key Cluster Visualization</h2>

        <p>
          This example shows how to integrate the key navigation components with the existing Key Cluster Visualization
          component.
        </p>

        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X, ZoomIn, ZoomOut, Eye, Key } from 'lucide-react'
import { KeyContentViewer } from '@/components/key-navigation'

interface KeyClusterVisualizationProps {
  term: string
  keys: string[]
}

export function KeyClusterVisualization({ term, keys }: KeyClusterVisualizationProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState(term)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [filteredKeys, setFilteredKeys] = useState<string[]>([])
  const [viewingKey, setViewingKey] = useState<string | null>(null)
  
  // Filter keys based on search term
  useEffect(() => {
    const filtered = keys.filter(key => 
      key.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredKeys(filtered)
  }, [keys, term])
  
  // Handle search form submission
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      router.push(\`/c/\${encodeURIComponent(searchTerm.trim())}\`)
    }
  }
  
  // Handle view content click
  const handleViewContent = (e: React.MouseEvent, key: string) => {
    e.stopPropagation()
    setViewingKey(key)
  }
  
  return (
    <div className="w-full">
      {/* Search form */}
      <form onSubmit={handleSearch} className="mb-4 flex gap-2">
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 px-4 py-2 border rounded"
          placeholder="Search keys..."
        />
        <button
          type="submit"
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Search
        </button>
      </form>
      
      {/* Key list */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-4">
        <h2 className="text-lg font-bold mb-4">Keys containing "{term}"</h2>
        
        {filteredKeys.length === 0 ? (
          <div className="text-center text-gray-500 py-4">
            No keys found
          </div>
        ) : (
          <ul className="space-y-2">
            {filteredKeys.map(key => (
              <li key={key} className="flex items-center justify-between">
                <span className="font-mono text-sm truncate">{key}</span>
                <button
                  onClick={(e) => handleViewContent(e, key)}
                  className="ml-2 p-1 text-blue-500 hover:text-blue-700"
                  title="View content"
                >
                  <Eye size={16} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      
      {/* Key content viewer with navigation */}
      {viewingKey && (
        <KeyContentViewer
          keys={filteredKeys}
          initialKey={viewingKey}
          onClose={() => setViewingKey(null)}
          navigationKeys={{
            previous: 'e',
            next: 'u',
            exit: 'Escape'
          }}
        />
      )}
    </div>
  )
}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Advanced Usage with Custom Content Fetching</h2>

        <p>This example shows how to use the KeyContentViewer with custom content fetching logic.</p>

        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState } from 'react'
import { KeyContentViewer } from '@/components/key-navigation'

export function AdvancedExample() {
  const [viewingKey, setViewingKey] = useState<string | null>(null)
  
  // Example list of keys
  const keys = [
    'redstones:example1',
    'redstones:example2',
    'lattices:example1'
  ]
  
  // Custom content fetching function
  const fetchContent = async (key: string) => {
    // Different fetching logic based on key type
    if (key.startsWith('redstones:')) {
      const response = await fetch(\`/api/redstones/\${key.substring(10)}\`)
      const data = await response.json()
      return data.value
    } else if (key.startsWith('lattices:')) {
      const response = await fetch(\`/api/lattices/\${key.substring(9)}\`)
      const data = await response.json()
      return data.value
    } else {
      // Default fetching for other key types
                const { authenticatedFetch } = await import('@/lib/client-auth')
          const response = await authenticatedFetch(\`/api/cluster/view-key?key=${encodeURIComponent(key)}\`)
      const data = await response.json()
      return data.value
    }
  }
  
  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Key List</h2>
      
      <ul className="space-y-2">
        {keys.map(key => (
          <li key={key}>
            <button
              onClick={() => setViewingKey(key)}
              className="px-3 py-1 bg-blue-100 dark:bg-blue-900 rounded hover:bg-blue-200 dark:hover:bg-blue-800"
            >
              {key}
            </button>
          </li>
        ))}
      </ul>
      
      {viewingKey && (
        <KeyContentViewer
          keys={keys}
          initialKey={viewingKey}
          onClose={() => setViewingKey(null)}
          fetchContent={fetchContent}
          navigationKeys={{
            previous: 'e',
            next: 'u',
            exit: 'Escape'
          }}
        />
      )}
    </div>
  )
}`}
        </pre>
      </div>
    </div>
  )
}
