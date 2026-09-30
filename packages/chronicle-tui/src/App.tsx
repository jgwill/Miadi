/**
 * The terminal browser's screen. It draws the panes and routes keys; every
 * read goes through `data.ts`, every operation through the action registry.
 *
 * Keys are plain letters, arrows, Tab, Enter and Esc. No Ctrl chord is taken,
 * so tmux (C-b) and herdr (prefix+…) keep all of theirs.
 */

import React, { useEffect, useMemo, useRef, useState } from "react"
import { Box, Text, useApp, useInput, useStdout, type Key } from "ink"
import { osc8 } from "@miadi/inquiry-weave"
import type { SearchResult } from "@miadi/episode-vessel"
import { DEFAULT_ACTIONS, actionFor, type ActionContext, type ChronicleAction, type Overlay, type View } from "./actions.js"
import { loadChronicle, loadDetail, loadText, openUrl, qrLines, search, type Chronicle, type EpisodeDetail } from "./data.js"
import {
  clamp,
  fileView,
  filterRows,
  screenLineOf,
  windowOf,
  type EpisodeRow,
  type FileView,
  type Segment,
} from "./model.js"

export interface AppProps {
  root: string
  /** Start with this title filter. */
  query?: string
  /** Start in full-text mode with this query. */
  search?: string
  /** Start on this episode (number, epNNN or folder name). */
  episode?: string
  /** Operations beyond the built-in reading ones (phase 2 and on). */
  actions?: readonly ChronicleAction[]
}

interface OpenFile {
  name: string
  path: string
  view: FileView
  scroll: number
  refSel: number
  from: View
}

const DIRECTION_MARK: Record<string, string> = { east: "E", south: "S", west: "W", north: "N" }
const DIRECTION_COLOR: Record<string, string> = { east: "yellow", south: "red", west: "blue", north: "white" }

function Segments({ segments, selectedRef }: { segments: Segment[]; selectedRef: number }) {
  return (
    <Text wrap="truncate-end">
      {segments.map((segment, index) => {
        if (segment.style === "ref") {
          const selected = segment.ref === selectedRef
          return (
            <Text key={index} color="cyan" inverse={selected} bold={selected}>
              {segment.text}
            </Text>
          )
        }
        if (segment.style === "heading") return <Text key={index} bold color="yellow">{segment.text}</Text>
        if (segment.style === "code") return <Text key={index} color="gray">{segment.text}</Text>
        if (segment.style === "quote") return <Text key={index} italic>{segment.text}</Text>
        return <Text key={index}>{segment.text}</Text>
      })}
    </Text>
  )
}

function matchRow(rows: readonly EpisodeRow[], ref: string): number {
  const text = ref.trim().toLowerCase().replace(/^ep/, "")
  const exact = rows.findIndex((row) => row.name.toLowerCase() === ref.trim().toLowerCase())
  if (exact !== -1) return exact
  const number = Number(text)
  if (Number.isInteger(number)) {
    const byNumber = rows.findIndex((row) => row.number === number)
    if (byNumber !== -1) return byNumber
  }
  return rows.findIndex((row) => row.name.toLowerCase().includes(text))
}

export function App({ root, query: initialQuery = "", search: initialSearch, episode, actions: extra = [] }: AppProps) {
  const { exit } = useApp()
  const { stdout } = useStdout()
  const columns = stdout?.columns ?? 100
  const rows = stdout?.rows ?? 30

  const [chronicle, setChronicle] = useState<Chronicle | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [query, setQuery] = useState(initialSearch ?? initialQuery)
  const [inputMode, setInputMode] = useState(false)
  const [searchMode, setSearchMode] = useState<"title" | "full">(initialSearch ? "full" : "title")
  const [view, setView] = useState<View>(initialSearch ? "hits" : "list")
  const [listSel, setListSel] = useState(0)
  const [fileSel, setFileSel] = useState(0)
  const [hits, setHits] = useState<SearchResult | null>(null)
  const [hitSel, setHitSel] = useState(0)
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState<OpenFile | null>(null)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [status, setStatus] = useState("")
  const details = useRef(new Map<string, EpisodeDetail>())
  const searchTurn = useRef(0)

  const actions = useMemo(() => [...DEFAULT_ACTIONS, ...extra], [extra])

  useEffect(() => {
    loadChronicle(root).then(
      (loaded) => {
        setChronicle(loaded)
        if (episode) {
          const index = matchRow(loaded.rows, episode)
          if (index === -1) setStatus(`No episode matches ${episode}.`)
          else {
            setListSel(index)
            setView("files")
          }
        }
      },
      (error: Error) => setLoadError(error.message),
    )
  }, [root, episode])

  const filtered = useMemo(
    () => (chronicle ? (searchMode === "title" ? filterRows(chronicle.rows, query) : chronicle.rows) : []),
    [chronicle, query, searchMode],
  )

  // Full-text search runs a moment after typing stops, and only the latest answer is kept.
  useEffect(() => {
    if (!chronicle || searchMode !== "full") return
    const text = query.trim()
    if (text.length < 2) return
    const turn = ++searchTurn.current
    const timer = setTimeout(() => {
      setSearching(true)
      search(chronicle.root, text, chronicle.rows).then(
        (result) => {
          if (turn !== searchTurn.current) return
          setHits(result)
          setHitSel(0)
          setSearching(false)
          setView((current) => (current === "file" ? current : "hits"))
        },
        (error: Error) => {
          if (turn !== searchTurn.current) return
          setSearching(false)
          setStatus(error.message)
        },
      )
    }, 250)
    return () => clearTimeout(timer)
  }, [chronicle, query, searchMode])

  const rowByName = (name: string) => chronicle?.rows.find((row) => row.name === name)
  const hit = view === "hits" || open?.from === "hits" ? hits?.hits[hitSel] : undefined
  const currentRow: EpisodeRow | undefined =
    view === "file" && open
      ? rowByName(open.name)
      : view === "hits"
        ? hit && rowByName(hit.episodePath)
        : filtered[clamp(listSel, filtered.length)]

  const detailOf = (name: string): EpisodeDetail => {
    const cached = details.current.get(name)
    if (cached) return cached
    const loaded = loadDetail(chronicle!.root, name)
    details.current.set(name, loaded)
    return loaded
  }
  const detail = chronicle && currentRow ? detailOf(currentRow.name) : null
  const files = detail?.files ?? []

  const openFile = (name: string, path: string, from: View, line?: number) => {
    const text = loadText(chronicle!.root, name, path)
    if ("error" in text) return setStatus(text.error)
    const shaped = fileView(text.content, columns - 2)
    setOpen({ name, path, view: shaped, scroll: line ? Math.max(0, screenLineOf(shaped, line) - 2) : 0, refSel: -1, from })
    setView("file")
    setStatus(shaped.refs.length ? `${shaped.refs.length} reference(s): Tab moves between them, Enter follows.` : "")
  }

  const context: ActionContext | null = chronicle
    ? {
        view,
        chronicle,
        episode: currentRow,
        file: view === "file" ? open?.path : view === "files" ? files[clamp(fileSel, files.length)]?.relativePath : hit?.file,
        reference: view === "file" && open && open.refSel >= 0 ? open.view.refs[open.refSel] : undefined,
        hit,
        show: setOverlay,
        status: setStatus,
        jumpTo: (name) => {
          let index = filtered.findIndex((row) => row.name === name)
          if (index === -1) {
            setQuery("")
            setSearchMode("title")
            index = chronicle.rows.findIndex((row) => row.name === name)
          }
          setListSel(Math.max(0, index))
          setFileSel(0)
          setOpen(null)
          setView("files")
        },
      }
    : null

  const bodyHeight = Math.max(5, rows - 4)

  const move = (delta: number, key: Key) => {
    const step = key.pageDown || key.pageUp ? bodyHeight - 1 : 1
    const by = delta * step
    if (view === "list") setListSel((i) => clamp(i + by, filtered.length))
    else if (view === "files") setFileSel((i) => clamp(i + by, files.length))
    else if (view === "hits") setHitSel((i) => clamp(i + by, hits?.hits.length ?? 0))
    else if (view === "file")
      setOpen((file) =>
        file ? { ...file, scroll: clamp(file.scroll + by, Math.max(1, file.view.lines.length - bodyHeight + 1)) } : file,
      )
  }

  const back = () => {
    if (view === "file" && open) {
      setView(open.from)
      setOpen(null)
    } else if (view === "files" || view === "hits") setView("list")
  }

  const forward = () => {
    if (view === "list" && currentRow) {
      setFileSel(0)
      setView("files")
    } else if (view === "files" && currentRow && files[fileSel]) {
      const file = files[fileSel]!
      if (file.kind !== "text") return setStatus(`${file.relativePath} is ${file.kind}: press o for its doors.`)
      openFile(currentRow.name, file.relativePath, "files")
    } else if (view === "hits" && hit) openFile(hit.episodePath, hit.file, "hits", hit.line)
  }

  useInput((input, key) => {
    // A held or fast-typed key arrives as one chunk ("jjj"): outside the
    // filter, each character is its own key press.
    if (!inputMode && !key.ctrl && !key.meta && input.length > 1 && /^([jkgG])\1+$/.test(input)) {
      for (const char of input) handleKey(char, key)
      return
    }
    handleKey(input, key)
  })

  function handleKey(input: string, key: Key): void {
    if (!chronicle || !context) {
      if (input === "q" || key.escape) exit()
      return
    }

    if (overlay) {
      if (key.escape || input === "q" || input === "h" || key.backspace) return setOverlay(null)
      if (overlay.type === "doors") {
        const count = overlay.doors.doors.length
        if (key.downArrow || input === "j") return setOverlay({ ...overlay, selected: clamp(overlay.selected + 1, count) })
        if (key.upArrow || input === "k") return setOverlay({ ...overlay, selected: clamp(overlay.selected - 1, count) })
        const door = overlay.doors.doors[overlay.selected]
        if (door && key.return) {
          const used = openUrl(door.url)
          return setStatus(used ? `Opened ${door.label} with ${used}.` : `No opener here. The address is ${door.url}`)
        }
        if (door && input === "r") return setOverlay({ type: "qr", title: overlay.doors.title, door, invert: false })
      }
      if (overlay.type === "qr" && input === "i") return setOverlay({ ...overlay, invert: !overlay.invert })
      if (overlay.type === "help") return setOverlay(null)
      return
    }

    if (inputMode) {
      if (key.escape || key.return) return setInputMode(false)
      // A Tab typed fast or pasted can arrive inside the text chunk.
      if (key.tab || input.includes("\t")) setSearchMode((mode) => (mode === "title" ? "full" : "title"))
      input = input.replace(/[\u0000-\u001f\u007f]/g, "")
      if (key.tab && !input) return
      if (key.upArrow || key.downArrow) return move(key.downArrow ? 1 : -1, key)
      if (key.backspace || key.delete) {
        setListSel(0)
        return setQuery((text) => text.slice(0, -1))
      }
      if (input && !key.ctrl && !key.meta) {
        setListSel(0)
        setQuery((text) => text + input)
      }
      return
    }

    if (input === "/" && view !== "file") {
      if (view === "files") setView("list")
      return setInputMode(true)
    }
    if (key.tab && view === "file" && open) {
      const count = open.view.refs.length
      if (count === 0) return
      const refSel = key.shift ? (open.refSel <= 0 ? count - 1 : open.refSel - 1) : (open.refSel + 1) % count
      const ref = open.view.refs[refSel]!
      const line = open.view.lines.findIndex((screen) => screen.segments.some((s) => s.ref === refSel))
      const scroll = line < open.scroll || line >= open.scroll + bodyHeight ? Math.max(0, line - 2) : open.scroll
      setStatus(`${ref.kind} · ${ref.uri}`)
      return setOpen({ ...open, refSel, scroll })
    }
    if (key.tab && (view === "list" || view === "hits")) {
      const next = searchMode === "title" ? "full" : "title"
      setSearchMode(next)
      if (next === "title") setView("list")
      else if (hits && query.trim().length >= 2) setView("hits")
      return
    }

    const action = actionFor(actions, input, key, context)
    if (action) {
      Promise.resolve(action.run(context)).catch((error: Error) => setStatus(error.message))
      return
    }

    if (key.downArrow || input === "j" || key.pageDown) return move(1, key)
    if (key.upArrow || input === "k" || key.pageUp) return move(-1, key)
    if (key.home || input === "g") return move(-100000, { ...key, pageUp: false })
    if (key.end || input === "G") return move(100000, { ...key, pageDown: false })
    if (key.return || key.rightArrow || input === "l") return forward()
    if (key.escape || key.leftArrow || input === "h" || key.backspace) return back()
    if (input === "?") return setOverlay({ type: "help" })
    if (input === "q") exit()
  }

  if (loadError) return <Text color="red">miadi-chronicle: {loadError}</Text>
  if (!chronicle) return <Text>Reading the chronicle at {root}…</Text>

  const withManifest = chronicle.rows.filter((row) => row.structured).length
  const leftWidth = Math.max(30, Math.floor(columns * 0.45))
  const rightWidth = Math.max(20, columns - leftWidth - 2)
  const available = actions.filter((action) => action.available(context!))

  const selectedRow = clamp(listSel, filtered.length)
  const listWindow = windowOf(filtered, selectedRow, bodyHeight)
  const listPane = (
    <Box flexDirection="column" width={leftWidth}>
      {listWindow.items.map((row, index) => {
        const selected = listWindow.start + index === selectedRow
        return (
          <Text key={row.name} wrap="truncate-end" inverse={selected && view === "list"} bold={selected && view === "files"}>
            <Text color="yellow">{selected && view === "files" ? "›" : " "}{String(row.number ?? "—").padStart(4)}</Text>{" "}
            <Text color="gray">{row.date ?? "          "}</Text>{" "}
            <Text color={DIRECTION_COLOR[row.readings.direction]}>{DIRECTION_MARK[row.readings.direction]}</Text>{" "}
            {row.structured ? row.title : <Text italic color="gray">{row.name} · no manifest</Text>}
          </Text>
        )
      })}
      {filtered.length === 0 ? <Text color="gray">No episode matches “{query}”.</Text> : null}
    </Box>
  )

  const hitWindow = hits ? windowOf(hits.hits, hitSel, bodyHeight - 1) : null
  const hitsPane = (
    <Box flexDirection="column" width={leftWidth}>
      {searching ? <Text color="gray">Searching…</Text> : null}
      {hits ? (
        <Text color="gray" wrap="truncate-end">
          “{hits.query}”: {hits.hits.length}
          {hits.truncated ? "+" : ""} hits in {new Set(hits.hits.map((h) => h.episodePath)).size} episodes · {hits.engine}
        </Text>
      ) : null}
      {hitWindow?.items.map((item, index) => {
        const number = rowByName(item.episodePath)?.number
        return (
          <Text key={`${item.episodePath}/${item.file}:${item.line}`} wrap="truncate-end" inverse={hitWindow.start + index === hitSel}>
            <Text color="yellow">{String(number ?? "—").padStart(4)}</Text> <Text color="blue">{item.file}:{item.line}</Text> {item.text.trim()}
          </Text>
        )
      })}
    </Box>
  )

  const fileWindow = windowOf(files, clamp(fileSel, files.length), Math.max(3, bodyHeight - 7))
  const detailPane = (
    <Box flexDirection="column" width={rightWidth} paddingLeft={1}>
      {currentRow ? (
        <>
          <Text bold wrap="wrap">{currentRow.title}</Text>
          <Text color="gray" wrap="truncate-end">
            {[currentRow.number, currentRow.date, currentRow.status, currentRow.type].filter(Boolean).join(" · ")}
          </Text>
          <Text color="green" wrap="truncate-end">
            reading: {currentRow.readings.direction} · {currentRow.readings.theme} · {currentRow.readings.arc}
          </Text>
          {detail?.summary?.goal ? <Text wrap="wrap">{detail.summary.goal.replace(/^\s*(["'])([\s\S]*)\1\s*$/, "$2")}</Text> : null}
          {detail?.error ? <Text color="red">{detail.error}</Text> : null}
          <Text color="gray">
            {files.length} file{files.length === 1 ? "" : "s"}
            {view === "files" ? "" : " · Enter to browse"}
          </Text>
          {fileWindow.items.map((file, index) => {
            const selected = view === "files" && fileWindow.start + index === clamp(fileSel, files.length)
            return (
              <Text key={file.relativePath} wrap="truncate-end" inverse={selected} color={file.kind === "text" ? "blue" : "gray"}>
                {file.relativePath}
                {file.kind === "text" ? "" : ` (${file.kind})`}
              </Text>
            )
          })}
        </>
      ) : (
        <Text color="gray">Nothing selected.</Text>
      )}
    </Box>
  )

  const fileBody = open ? (
    <Box flexDirection="column">
      {open.view.lines.slice(open.scroll, open.scroll + bodyHeight).map((line, index) => (
        <Segments key={open.scroll + index} segments={line.segments} selectedRef={open.refSel} />
      ))}
    </Box>
  ) : null

  const overlayBody = (() => {
    if (!overlay) return null
    if (overlay.type === "doors") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1}>
          <Text bold wrap="truncate-end">Doors · {overlay.doors.title}</Text>
          {overlay.doors.note ? <Text color="gray" wrap="wrap">{overlay.doors.note}</Text> : null}
          {overlay.doors.doors.map((door, index) => (
            <Text key={`${door.label}-${index}`} wrap="truncate-end" inverse={index === overlay.selected}>
              <Text color="yellow">{door.label.padEnd(16)}</Text> {osc8(door.url, door.url)}
            </Text>
          ))}
          <Text color="gray">↑↓ choose · Enter opens · r QR · Esc back</Text>
        </Box>
      )
    }
    if (overlay.type === "qr") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1}>
          <Text bold wrap="truncate-end">QR · {overlay.door.label} · {overlay.title}</Text>
          {qrLines(overlay.door.url, overlay.invert).map((line, index) => (
            <Text key={index}>{line}</Text>
          ))}
          <Text wrap="truncate-end">{osc8(overlay.door.url, overlay.door.url)}</Text>
          {/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(overlay.door.url) || overlay.door.url.startsWith("file:") ? (
            <Text color="yellow" wrap="wrap">
              This address opens only on this machine. Set MIADI_URL_BASE_INTERNAL (tailnet) or MIADI_URL_BASE (public) for a room a phone can open.
            </Text>
          ) : null}
          <Text color="gray">i inverts for a light terminal · Esc back</Text>
        </Box>
      )
    }
    if (overlay.type === "proof") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1}>
          <Text bold>Five-stage proof · {overlay.episode}</Text>
          {!overlay.status && !overlay.error ? <Text color="gray">Asking git and the wheel…</Text> : null}
          {overlay.error ? <Text color="red" wrap="wrap">{overlay.error}</Text> : null}
          {overlay.status?.closing.map((stage) => (
            <Text key={stage.stage} wrap="truncate-end">
              <Text color={stage.state === "proven" ? "green" : stage.state === "owed" ? "yellow" : "red"}>
                {stage.state.padEnd(7)}
              </Text>{" "}
              {stage.stage.padEnd(17)} <Text color="gray">{stage.observed}</Text>
            </Text>
          ))}
          {overlay.status?.drift.map((line) => (
            <Text key={line} color="yellow" wrap="wrap">
              drift: {line}
            </Text>
          ))}
          <Text color="gray">Esc back</Text>
        </Box>
      )
    }
    return (
      <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingX={1}>
        <Text bold>Keys</Text>
        <Text>/ filter · Tab title | full text (in a file: next reference) · ↑↓ j k move · PgUp PgDn · g G ends</Text>
        <Text>Enter or l open · Esc h or ← back · ? this help · q quit</Text>
        {actions.map((action) => (
          <Text key={action.id}>
            <Text color="yellow">{action.key.padEnd(6)}</Text> {action.label}
            {action.effect === "write" ? <Text color="red"> (writes)</Text> : null}
          </Text>
        ))}
        <Text color="gray">Any key closes.</Text>
      </Box>
    )
  })()

  const where =
    view === "file" && open
      ? `${rowByName(open.name)?.number ?? ""} · ${open.path} · line ${open.view.lines[open.scroll]?.source ?? 1}`
      : `${chronicle.rows.length} episodes · ${withManifest} with episode.yaml`

  return (
    <Box flexDirection="column" height={rows}>
      <Text wrap="truncate-end">
        <Text bold color="yellow">miadi-chronicle</Text> <Text color="gray">{chronicle.root} · {where}</Text>
      </Text>
      <Text wrap="truncate-end">
        <Text color={inputMode ? "yellow" : "gray"}>/ </Text>
        {query}
        {inputMode ? <Text inverse> </Text> : null}{" "}
        <Text color="gray">[</Text>
        <Text color={searchMode === "title" ? "yellow" : "gray"}>title</Text>
        <Text color="gray"> | </Text>
        <Text color={searchMode === "full" ? "yellow" : "gray"}>full text</Text>
        <Text color="gray">]</Text>
        {view === "list" ? <Text color="gray"> {filtered.length} shown</Text> : null}
      </Text>
      <Box flexGrow={1} flexDirection="row" height={bodyHeight}>
        {overlayBody ?? (view === "file" ? fileBody : (
          <>
            {view === "hits" ? hitsPane : listPane}
            {detailPane}
          </>
        ))}
      </Box>
      <Text color="gray" wrap="truncate-end">{status}</Text>
      <Text wrap="truncate-end">
        {available.map((action) => (
          <Text key={action.id}>
            <Text color="yellow">{action.key}</Text> {action.label}
            {"  "}
          </Text>
        ))}
        <Text color="gray">/ filter  Tab mode  Enter open  Esc back  ? keys  q quit</Text>
      </Text>
    </Box>
  )
}
