"use client"

import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Key Navigation Integration Guide | Narrative Group Database",
  description: "Step-by-step guide for integrating the key navigation components",
}

export default function IntegrationGuidePage() {
  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-6">Key Navigation Integration Guide</h1>

      <div className="prose dark:prose-invert max-w-none">
        <p className="lead text-xl mb-8">
          A step-by-step guide for integrating the key navigation components into existing parts of the Narrative Group
          Database.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Integration with Key Cluster Visualization</h2>

        <p>
          This guide shows how to replace the existing key content overlay with the new key navigation system in the Key
          Cluster Visualization component.
        </p>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 1: Import the Components</h3>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`// In components/key-cluster-visualization.tsx
import { KeyContentViewer } from '@/components/key-navigation'`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 2: Replace the Existing Overlay</h3>
        <p>Find the section where the KeyContentOverlay is rendered and replace it with KeyContentViewer:</p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`// Before
{viewingKey && (
  <KeyContentOverlay
    keyName={viewingKey}
    onClose={handleCloseOverlay}
    onNavigate={navigateToKey}
    hasPrevious={viewingKeyIndex > 0}
    hasNext={viewingKeyIndex < filteredKeys.length - 1}
    totalKeys={filteredKeys.length}
    currentIndex={viewingKeyIndex}
  />
)}

// After
{viewingKey && (
  <KeyContentViewer
    keys={filteredKeys.map(k => k.fullKey)}
    initialKey={viewingKey}
    onClose={handleCloseOverlay}
    navigationKeys={{
      previous: 'e',
      next: 'u',
      exit: 'Escape'
    }}
  />
)}`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 3: Remove Redundant State and Functions</h3>
        <p>
          Since KeyContentViewer manages its own navigation state, you can remove the following from your component:
        </p>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            The <code>viewingKeyIndex</code> state
          </li>
          <li>
            The <code>navigateToKey</code> function
          </li>
          <li>The logic for tracking the current index</li>
        </ul>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 4: Update Event Handlers</h3>
        <p>Simplify your event handlers to just set the viewing key:</p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`// Before
const handleViewContent = (e: React.MouseEvent, key: string) => {
  e.stopPropagation();
  const keyIndex = filteredKeys.findIndex(k => k.fullKey === key);
  setViewingKeyIndex(keyIndex);
  setViewingKey(key);
}

// After
const handleViewContent = (e: React.MouseEvent, key: string) => {
  e.stopPropagation();
  setViewingKey(key);
}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Integration with Advanced Cluster View</h2>

        <p>The process is similar for the Advanced Cluster View component:</p>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 1: Import the Components</h3>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`// In components/advanced-cluster-view.tsx
import { KeyContentViewer } from '@/components/key-navigation'`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">Step 2: Replace the Existing Overlay</h3>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`// Before
{viewingKey && <KeyContentOverlay keyName={viewingKey} onClose={() => setViewingKey(null)} />}

// After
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
)}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Custom Integration</h2>

        <p>For more control over the UI and behavior, you can use the KeyNavigator component directly:</p>

        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState } from 'react'
import { KeyNavigator, KeyNavigationControls, KeyNavigationShortcuts } from '@/components/key-navigation'

export function CustomKeyViewer({ keys }) {
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [content, setContent] = useState(null)
  
  const fetchContent = async (key) => {
    // Your content fetching logic
            const { authenticatedFetch } = await import('@/lib/client-auth')
        const response = await authenticatedFetch(\`/api/cluster/view-key?key=\${encodeURIComponent(key)}\`)
    const data = await response.json()
    setContent(data.value)
  }
  
  return (
    <KeyNavigator
      items={keys.map(key => ({ key }))}
      onNavigate={(item) => fetchContent(item.key)}
      navigationKeys={{
        previous: 'e',
        next: 'u',
        exit: 'Escape'
      }}
    >
      {(navProps) => (
        <div className="custom-viewer">
          <div className="header">
            <h2>{navProps.currentItem?.key}</h2>
            <button onClick={() => setShowShortcuts(!showShortcuts)}>
              Show Shortcuts
            </button>
            <button onClick={navProps.exit}>Close</button>
          </div>
          
          <KeyNavigationControls {...navProps} />
          
          {showShortcuts && (
            <KeyNavigationShortcuts
              navigationKeys={{
                previous: 'e',
                next: 'u',
                exit: 'Escape'
              }}
            />
          )}
          
          <div className="content">
            {/* Your custom content rendering */}
            {content ? (
              <pre>{JSON.stringify(content, null, 2)}</pre>
            ) : (
              <div>Loading...</div>
            )}
          </div>
        </div>
      )}
    </KeyNavigator>
  )
}`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Testing the Integration</h2>

        <p>After integrating the key navigation components, test the following:</p>

        <ol className="list-decimal pl-6 space-y-2">
          <li>Opening a key content viewer by clicking on a key</li>
          <li>Navigating to the previous key using the "e" key</li>
          <li>Navigating to the next key using the "u" key</li>
          <li>Closing the viewer using the Escape key</li>
          <li>Using the UI buttons for navigation</li>
          <li>Checking that the content updates correctly when navigating</li>
          <li>Verifying that the position indicator shows the correct position</li>
        </ol>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Troubleshooting Common Issues</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">Keys Not Found in Array</h3>
        <p>
          If you see errors about keys not being found in the array, ensure that you're passing the correct array of
          keys to the KeyContentViewer. The keys should match exactly what you're setting as the initialKey.
        </p>

        <h3 className="text-xl font-medium mt-6 mb-3">Keyboard Shortcuts Not Working</h3>
        <p>
          If keyboard shortcuts aren't working, check for event conflicts in parent components or ensure that no input
          elements are focused.
        </p>

        <h3 className="text-xl font-medium mt-6 mb-3">Content Not Updating</h3>
        <p>
          If content doesn't update when navigating, ensure that the content fetching logic is triggered when the
          current key changes.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Conclusion</h2>

        <p>
          By following this guide, you should be able to successfully integrate the key navigation components into your
          existing codebase. The new components provide a more consistent and user-friendly way to navigate between
          keys, with support for keyboard shortcuts and clear visual indicators.
        </p>
      </div>
    </div>
  )
}
