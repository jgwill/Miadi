"use client"

interface KeyNavigationShortcutsProps {
  navigationKeys?: {
    previous: string
    next: string
    exit: string
  }
  additionalShortcuts?: Array<{
    key: string
    description: string
  }>
}

/**
 * KeyNavigationShortcuts - Display available keyboard shortcuts
 *
 * This component shows a list of available keyboard shortcuts in a
 * user-friendly format.
 */
export function KeyNavigationShortcuts({
  navigationKeys = {
    previous: "e",
    next: "u",
    exit: "Escape",
  },
  additionalShortcuts = [
    { key: "K", description: "Copy key name" },
    { key: "C", description: "Copy content" },
    { key: "?", description: "Toggle shortcuts" },
  ],
}: KeyNavigationShortcutsProps) {
  return (
    <div className="bg-gray-100 dark:bg-gray-700 p-2 text-sm border-b border-gray-200 dark:border-gray-600">
      <div className="flex flex-wrap gap-4 justify-center">
        <div className="flex items-center gap-1">
          <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">{navigationKeys.previous.toUpperCase()}</kbd>
          <span>Previous key</span>
        </div>
        <div className="flex items-center gap-1">
          <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">{navigationKeys.next.toUpperCase()}</kbd>
          <span>Next key</span>
        </div>
        <div className="flex items-center gap-1">
          <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">{navigationKeys.exit}</kbd>
          <span>Close</span>
        </div>

        {additionalShortcuts.map((shortcut, index) => (
          <div key={index} className="flex items-center gap-1">
            <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">{shortcut.key}</kbd>
            <span>{shortcut.description}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
