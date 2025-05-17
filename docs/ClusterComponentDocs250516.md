# Cluster View Component Documentation

This document provides an overview of the Cluster View component, including how it works with Redis, Redstones, and Lattice, as well as the editing component.

## Cluster View Component

The Cluster View component is responsible for visualizing and interacting with clusters of keys in Redis. It provides a user-friendly interface to search, view, and navigate through keys and their associated data.

### Key Features

- **Search and Filter**: Users can search for keys based on a term, and the component filters and displays the matching keys.
- **Zoom Controls**: Users can zoom in and out to adjust the visualization scale.
- **Key Navigation**: Users can navigate to specific keys, such as Redstones and Lattice keys, by clicking on them.
- **Content Viewing**: Users can view the content of a key in an overlay.

### How the Scan in Redis Works

The scan functionality in Redis is used to search for keys matching a specific pattern. The `scanKeys` function in the `lib/scan-subkeys.ts` file is responsible for scanning keys in Redis.

#### Scan Keys Function

The `scanKeys` function takes a pattern as input and returns a list of keys matching the pattern. It uses the `kv.keys` method from the `@vercel/kv` package to perform the scan.

```typescript
import { kv } from "@vercel/kv"

export async function scanKeys(pattern: string): Promise<string[]> {
  try {
    const keys = await kv.keys(`*${pattern}*`)
    return keys
  } catch (error) {
    console.error("Error scanning keys:", error)
    return []
  }
}
```

### How the View Cluster Works with Redstones and Lattice

The Cluster View component supports navigating to specific keys, such as Redstones and Lattice keys. When a user clicks on a key, the component determines the key type and navigates to the appropriate page.

#### Key Type Determination

The `getKeyTypeClass` function in the `components/advanced-cluster-view.tsx` file is used to determine the key type for styling purposes. It checks the prefix of the key to identify whether it is a Redstones or Lattice key.

```typescript
const getKeyTypeClass = (key: string) => {
  if (key.startsWith("redstones:")) {
    return "bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800/50 hover:bg-red-200 dark:hover:bg-red-800/50"
  } else if (key.startsWith("lattices:") || key.startsWith("lattice:")) {
    return "bg-blue-100 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50 hover:bg-blue-200 dark:hover:bg-blue-800/50"
  }
  return "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700"
}
```

#### Key Navigation

The `handleKeyClick` function in the `components/advanced-cluster-view.tsx` file is responsible for handling key clicks and navigating to the appropriate page based on the key type.

```typescript
const handleKeyClick = (key: string) => {
  if (key.startsWith("redstones:")) {
    const cleanKey = key.substring("redstones:".length)
    router.push(`/redstones/${encodeURIComponent(cleanKey)}`)
  } else if (key.startsWith("lattices:")) {
    const cleanKey = key.substring("lattices:".length)
    router.push(`/lattices/${encodeURIComponent(cleanKey)}`)
  } else if (key.startsWith("lattice:")) {
    const cleanKey = key.substring("lattice:".length)
    router.push(`/lattice/${encodeURIComponent(cleanKey)}`)
  }
}
```

### How the Editing Component Works

The editing component allows users to edit the content of a key. It provides a user-friendly interface to modify the key's data and save the changes back to Redis.

#### Key Content Overlay

The `KeyContentOverlay` component in the `components/key-content-overlay.tsx` file is used to display the content of a key in an overlay. It allows users to view and edit the key's data.

```typescript
import { useState } from "react"

export function KeyContentOverlay({ keyName, onClose }) {
  const [content, setContent] = useState("")

  const handleSave = async () => {
    try {
      await fetch(`/api/cluster/update-key`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ key: keyName, content }),
      })
      onClose()
    } catch (error) {
      console.error("Error saving key content:", error)
    }
  }

  return (
    <div className="overlay">
      <textarea value={content} onChange={(e) => setContent(e.target.value)} />
      <button onClick={handleSave}>Save</button>
      <button onClick={onClose}>Close</button>
    </div>
  )
}
```

For more details, you can refer to the following files:
* `components/advanced-cluster-view.tsx`
* `components/key-content-overlay.tsx`
* `lib/scan-subkeys.ts`
