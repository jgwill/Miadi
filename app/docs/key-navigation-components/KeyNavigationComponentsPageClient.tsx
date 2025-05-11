"use client"

export default function KeyNavigationComponentsPageClient() {
  return (
    <div className="container mx-auto py-8 px-4">
      <h1 className="text-3xl font-bold mb-6">Key Navigation Components</h1>

      <div className="prose dark:prose-invert max-w-none">
        <p className="lead text-xl mb-8">
          A comprehensive system for navigating between keys in the Narrative Group Database with keyboard shortcuts and
          UI controls.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Overview</h2>
        <p>
          The Key Navigation system provides a standardized way to navigate between keys in the database using both UI
          controls and keyboard shortcuts. It's designed to be flexible, reusable, and easy to integrate into existing
          components.
        </p>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Components</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyNavigator</h3>
        <p>
          The core component that manages navigation state and keyboard shortcuts. It doesn't render any UI itself but
          provides props to its children.
        </p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { KeyNavigator } from '@/components/key-navigation'

// Example usage
<KeyNavigator
  items={keys.map(key => ({ key }))}
  initialIndex={0}
  onNavigate={(item, index) => console.log("Navigated to " + item.key)}
  onExit={() => console.log("Navigation exited")}
  navigationKeys={{
    previous: 'e',
    next: 'u',
    exit: 'Escape'
  }}
>
  {(navProps) => (
    <div>
      <h2>{navProps.currentItem?.key}</h2>
      <button onClick={navProps.navigatePrevious} disabled={!navProps.hasPrevious}>
        Previous
      </button>
      <button onClick={navProps.navigateNext} disabled={!navProps.hasNext}>
        Next
      </button>
    </div>
  )}
</KeyNavigator>`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyNavigationControls</h3>
        <p>A UI component that renders navigation controls (previous/next buttons) and position indicators.</p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { KeyNavigationControls } from '@/components/key-navigation'

// Example usage with KeyNavigator
<KeyNavigator items={items}>
  {(navProps) => (
    <div>
      <KeyNavigationControls
        {...navProps}
        showPosition={true}
        showKeyboardShortcuts={true}
      />
      {/* Content */}
    </div>
  )}
</KeyNavigator>`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyNavigationShortcuts</h3>
        <p>A component that displays available keyboard shortcuts in a consistent format.</p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { KeyNavigationShortcuts } from '@/components/key-navigation'

// Example usage
<KeyNavigationShortcuts
  showNavigation={true}
  showCopy={true}
  navigationKeys={{
    previous: 'e',
    next: 'u',
    exit: 'Escape'
  }}
  copyKeys={{
    key: 'k',
    content: 'c'
  }}
/>`}
        </pre>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyContentViewer</h3>
        <p>
          A complete component that combines all the above to create a full key content viewing experience with
          navigation.
        </p>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { KeyContentViewer } from '@/components/key-navigation'

// Example usage
<KeyContentViewer
  keys={['key1', 'key2', 'key3']}
  initialKey="key2"
  onClose={() => setViewingKey(null)}
  navigationKeys={{
    previous: 'e',
    next: 'u',
    exit: 'Escape'
  }}
/>`}
        </pre>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Integration Guide</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">Basic Integration</h3>
        <p>To integrate the key navigation system into an existing component:</p>
        <ol className="list-decimal pl-6 space-y-2">
          <li>
            Import the necessary components from <code>@/components/key-navigation</code>
          </li>
          <li>
            Replace your existing key content overlay with <code>KeyContentViewer</code>
          </li>
          <li>Pass your list of keys and the initial key to view</li>
          <li>
            Provide an <code>onClose</code> handler to close the viewer
          </li>
        </ol>

        <h3 className="text-xl font-medium mt-6 mb-3">Advanced Integration</h3>
        <p>
          For more control over the UI, you can use the <code>KeyNavigator</code> component directly:
        </p>
        <ol className="list-decimal pl-6 space-y-2">
          <li>
            Import <code>KeyNavigator</code> from <code>@/components/key-navigation</code>
          </li>
          <li>Convert your keys to navigation items</li>
          <li>Use the render props pattern to access navigation state and functions</li>
          <li>Build your custom UI using the provided props</li>
        </ol>

        <h2 className="text-2xl font-semibold mt-8 mb-4">API Reference</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyNavigator Props</h3>
        <table className="min-w-full border-collapse">
          <thead>
            <tr className="border-b dark:border-gray-700">
              <th className="text-left py-2 px-4">Prop</th>
              <th className="text-left py-2 px-4">Type</th>
              <th className="text-left py-2 px-4">Description</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>items</code>
              </td>
              <td className="py-2 px-4">
                <code>KeyNavigationItem[]</code>
              </td>
              <td className="py-2 px-4">Array of items to navigate through</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>initialIndex</code>
              </td>
              <td className="py-2 px-4">
                <code>number</code>
              </td>
              <td className="py-2 px-4">Initial index to start navigation from</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>onNavigate</code>
              </td>
              <td className="py-2 px-4">
                <code>(item, index) =&gt; void</code>
              </td>
              <td className="py-2 px-4">Callback when navigation occurs</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>onExit</code>
              </td>
              <td className="py-2 px-4">
                <code>() =&gt; void</code>
              </td>
              <td className="py-2 px-4">Callback when navigation is exited</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>keyboardEnabled</code>
              </td>
              <td className="py-2 px-4">
                <code>boolean</code>
              </td>
              <td className="py-2 px-4">Whether keyboard navigation is enabled</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>navigationKeys</code>
              </td>
              <td className="py-2 px-4">
                <code>object</code>
              </td>
              <td className="py-2 px-4">Custom keyboard keys for navigation</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>children</code>
              </td>
              <td className="py-2 px-4">
                <code>(props) =&gt; ReactNode</code>
              </td>
              <td className="py-2 px-4">Render props function for UI</td>
            </tr>
          </tbody>
        </table>

        <h3 className="text-xl font-medium mt-6 mb-3">KeyNavigatorChildProps</h3>
        <table className="min-w-full border-collapse">
          <thead>
            <tr className="border-b dark:border-gray-700">
              <th className="text-left py-2 px-4">Prop</th>
              <th className="text-left py-2 px-4">Type</th>
              <th className="text-left py-2 px-4">Description</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>currentItem</code>
              </td>
              <td className="py-2 px-4">
                <code>KeyNavigationItem | null</code>
              </td>
              <td className="py-2 px-4">The currently selected item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>currentIndex</code>
              </td>
              <td className="py-2 px-4">
                <code>number</code>
              </td>
              <td className="py-2 px-4">Index of the current item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>totalItems</code>
              </td>
              <td className="py-2 px-4">
                <code>number</code>
              </td>
              <td className="py-2 px-4">Total number of items</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>hasPrevious</code>
              </td>
              <td className="py-2 px-4">
                <code>boolean</code>
              </td>
              <td className="py-2 px-4">Whether there's a previous item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>hasNext</code>
              </td>
              <td className="py-2 px-4">
                <code>boolean</code>
              </td>
              <td className="py-2 px-4">Whether there's a next item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>navigatePrevious</code>
              </td>
              <td className="py-2 px-4">
                <code>() =&gt; void</code>
              </td>
              <td className="py-2 px-4">Function to navigate to previous item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>navigateNext</code>
              </td>
              <td className="py-2 px-4">
                <code>() =&gt; void</code>
              </td>
              <td className="py-2 px-4">Function to navigate to next item</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>exit</code>
              </td>
              <td className="py-2 px-4">
                <code>() =&gt; void</code>
              </td>
              <td className="py-2 px-4">Function to exit navigation</td>
            </tr>
            <tr className="border-b dark:border-gray-700">
              <td className="py-2 px-4">
                <code>isNavigating</code>
              </td>
              <td className="py-2 px-4">
                <code>boolean</code>
              </td>
              <td className="py-2 px-4">Whether navigation is in progress</td>
            </tr>
          </tbody>
        </table>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Examples</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">Basic Usage</h3>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState } from 'react'
import { KeyContentViewer } from '@/components/key-navigation'

export function KeyClusterView({ keys }) {
  const [viewingKey, setViewingKey] = useState(null)
  
  return (
    <div>
      {/* Key list */}
      <ul>
        {keys.map(key => (
          <li key={key}>
            <button onClick={() => setViewingKey(key)}>
              {key}
            </button>
          </li>
        ))}
      </ul>
      
      {/* Key content viewer with navigation */}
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

        <h3 className="text-xl font-medium mt-6 mb-3">Custom UI</h3>
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
          {`import { useState } from 'react'
import { KeyNavigator, KeyNavigationControls } from '@/components/key-navigation'

export function CustomKeyViewer({ keys }) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedKey, setSelectedKey] = useState(null)
  
  // Find initial index
  const initialIndex = selectedKey ? keys.indexOf(selectedKey) : 0
  
  return (
    <div>
      <button onClick={() => setIsOpen(true)}>
        Open Viewer
      </button>
      
      {isOpen && (
        <div className="modal">
          <KeyNavigator
            items={keys.map(key => ({ key }))}
            initialIndex={initialIndex}
            onExit={() => setIsOpen(false)}
            navigationKeys={{
              previous: 'e',
              next: 'u',
              exit: 'Escape'
            }}
          >
            {(navProps) => (
              <div className="custom-viewer">
                <h2>{navProps.currentItem?.key}</h2>
                
                <KeyNavigationControls {...navProps} />
                
                <div className="content">
                  {/* Custom content rendering */}
                </div>
                
                <div className="footer">
                  <button onClick={navProps.exit}>Close</button>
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

        <h2 className="text-2xl font-semibold mt-8 mb-4">Troubleshooting</h2>

        <h3 className="text-xl font-medium mt-6 mb-3">Keyboard Shortcuts Not Working</h3>
        <p>If keyboard shortcuts aren't working, check the following:</p>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            Ensure <code>keyboardEnabled</code> is set to <code>true</code> (it's true by default)
          </li>
          <li>Check if any input elements are focused, as shortcuts are disabled when inputs have focus</li>
          <li>Verify that the navigation keys are correctly configured</li>
          <li>Make sure there are no conflicting keyboard event listeners in parent components</li>
        </ul>

        <h3 className="text-xl font-medium mt-6 mb-3">Navigation Not Updating Content</h3>
        <p>If navigation works but content doesn't update:</p>
        <ul className="list-disc pl-6 space-y-2">
          <li>
            Ensure the <code>onNavigate</code> callback is properly updating your state
          </li>
          <li>
            Check that the <code>currentItem</code> is being used to render content
          </li>
          <li>Verify that content fetching is triggered when the current item changes</li>
        </ul>

        <h2 className="text-2xl font-semibold mt-8 mb-4">Best Practices</h2>

        <ul className="list-disc pl-6 space-y-2">
          <li>Always provide clear visual indicators for keyboard shortcuts</li>
          <li>Use consistent keyboard shortcuts throughout the application</li>
          <li>Implement proper focus management for accessibility</li>
          <li>Provide fallback UI controls for users who don't use keyboard shortcuts</li>
          <li>Consider adding haptic or visual feedback when navigation occurs</li>
        </ul>
      </div>
    </div>
  )
}
