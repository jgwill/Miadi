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
import { DEFAULT_ACTIONS, actionFor, attentionOverlay, type ActionContext, type ChronicleAction, type Overlay, type View } from "./actions.js"
import { TOKEN_ENV, answerAttention, connectApi, type MiadiApi, type Reader } from "./api.js"
import { loadChronicle, loadDetail, loadText, openUrl, qrLines, search, type Chronicle, type EpisodeDetail } from "./data.js"
import {
  ageOf,
  clamp,
  fileView,
  formatDate,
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
  /** Operations beyond the built-in ones. */
  actions?: readonly ChronicleAction[]
  /** The Miadi app to act through. Default: the first of the known bases that answers. */
  url?: string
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

export function App({ root, query: initialQuery = "", search: initialSearch, episode, actions: extra = [], url }: AppProps) {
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
  const [api, setApi] = useState<MiadiApi | null>(null)
  const [reader, setReader] = useState<Reader | null>(null)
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

  // The app is found once. Reading the chronicle never waits for it.
  useEffect(() => {
    let live = true
    connectApi(url)
      .then(async (found) => {
        if (!live) return
        setApi(found)
        if (!found?.signed) return
        try {
          const me = await found.me()
          if (live) setReader(me)
        } catch (error) {
          if (live) setStatus(`${TOKEN_ENV} was refused by ${found.base}: ${(error as Error).message}`)
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [url])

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
        api,
        reader,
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

    if (overlay?.type === "input") {
      if (overlay.busy) return
      if (key.escape) return setOverlay(overlay.back ?? null)
      if (key.return) {
        const value = overlay.value
        if (!value.trim()) return setOverlay({ ...overlay, error: "Nothing to send yet." })
        setOverlay({ ...overlay, busy: true, error: undefined })
        overlay.submit(value).then(
          async (message) => {
            setStatus(message)
            setOverlay(null)
            await overlay.after?.()
          },
          (error: Error) => setOverlay({ ...overlay, busy: false, error: error.message }),
        )
        return
      }
      if (key.backspace || key.delete) return setOverlay({ ...overlay, value: overlay.value.slice(0, -1), error: undefined })
      const text = input.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\r?\n/g, " ")
      if (text && !key.ctrl && !key.meta) setOverlay({ ...overlay, value: overlay.value + text, error: undefined })
      return
    }

    if (overlay) {
      if (key.escape || input === "q" || input === "h" || key.backspace) return setOverlay(null)
      if (overlay.type === "attention") {
        const count = overlay.items.length
        if (key.downArrow || input === "j") return setOverlay({ ...overlay, selected: clamp(overlay.selected + 1, count) })
        if (key.upArrow || input === "k") return setOverlay({ ...overlay, selected: clamp(overlay.selected - 1, count) })
        const item = overlay.items[overlay.selected]
        if (item && key.return) {
          if (item.state !== "open") return setStatus(`Already answered${item.answered_at ? ` on ${item.answered_at.slice(0, 10)}` : ""}.`)
          if (!overlay.canAnswer || !api) return setStatus(`Answering needs the Miadi app and ${TOKEN_ENV} (or --env <file>).`)
          const back = overlay
          return setOverlay({
            type: "input",
            title: `Answer · ${item.id}`,
            back,
            hint: item.question,
            value: "",
            submit: async (value) => {
              await answerAttention(api, back.episode, item.id, value.trim())
              return `Answered ${item.id} in ${rowByName(back.episode)?.number ?? back.episode}.`
            },
            after: async () => {
              const fresh = await attentionOverlay(context, back.episode)
              setOverlay(fresh.type === "attention" ? { ...fresh, selected: back.selected } : fresh)
            },
          })
        }
        return
      }
      if (overlay.type === "card" && input === "o") return setOverlay({ type: "doors", doors: overlay.doors, selected: 0 })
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
  // Under 90 columns (a phone, a split pane) one pane shows at a time and the
  // list gives its whole width to titles. Wider, the list and the episode sit
  // side by side.
  const compact = columns < 90
  const leftWidth = compact ? columns : Math.min(64, Math.max(36, Math.floor(columns * 0.4)))
  const rightWidth = compact ? columns : Math.max(20, columns - leftWidth - 1)
  const available = actions.filter((action) => action.available(context!))
  const numberWidth = String(Math.max(0, ...chronicle.rows.map((row) => row.number ?? 0))).length
  const showAge = columns >= 44
  const ageWidth = Math.max(2, ...chronicle.rows.map((row) => ageOf(row.date).length))

  const rowLine = (row: EpisodeRow, selected: boolean, marked: boolean) => (
    <Text key={row.name} wrap="truncate-end" inverse={selected} bold={marked}>
      <Text color="yellow">{String(row.number ?? "·").padStart(numberWidth)}</Text>{" "}
      <Text color={DIRECTION_COLOR[row.readings.direction]}>{DIRECTION_MARK[row.readings.direction]}</Text>{" "}
      {showAge ? <Text color="gray">{ageOf(row.date).padStart(ageWidth)} </Text> : null}
      {row.structured ? row.title : <Text italic color="gray">{row.slug ?? row.name}</Text>}
    </Text>
  )

  const selectedRow = clamp(listSel, filtered.length)
  const selected = filtered[selectedRow]
  // A compact list ends with the selected episode's whole title, which the
  // rows above can only show cut.
  const peekLines = compact && selected ? 3 : 0
  const listWindow = windowOf(filtered, selectedRow, bodyHeight - peekLines)
  const listPane = (
    <Box flexDirection="column" width={leftWidth}>
      {listWindow.items.map((row, index) => {
        const isSelected = listWindow.start + index === selectedRow
        return rowLine(row, isSelected && view === "list", isSelected && view === "files")
      })}
      {filtered.length === 0 ? <Text color="gray">No episode matches “{query}”.</Text> : null}
      {peekLines && selected ? (
        <Box flexDirection="column" marginTop={Math.max(0, bodyHeight - peekLines - listWindow.items.length)}>
          <Box height={2} overflow="hidden">
            <Text bold wrap="wrap">{selected.title}</Text>
          </Box>
          <Text color="gray" wrap="truncate-end">
            <Text color="green">{selected.readings.direction} · {selected.readings.theme}</Text> · {formatDate(selected.date)}
            {selected.status ? ` · ${selected.status}` : ""}
          </Text>
        </Box>
      ) : null}
    </Box>
  )

  const hitRows = compact ? 2 : 1
  const hitWindow = hits ? windowOf(hits.hits, hitSel, Math.max(1, Math.floor((bodyHeight - 1) / hitRows))) : null
  const hitsPane = (
    <Box flexDirection="column" width={leftWidth}>
      {searching ? <Text color="gray">Searching…</Text> : null}
      {hits ? (
        <Text color="gray" wrap="truncate-end">
          “{hits.query}” {hits.hits.length}
          {hits.truncated ? "+" : ""} hits · {new Set(hits.hits.map((h) => h.episodePath)).size} episodes · {hits.engine}
        </Text>
      ) : null}
      {hitWindow?.items.map((item, index) => {
        const number = rowByName(item.episodePath)?.number
        const isSelected = hitWindow.start + index === hitSel
        const where = (
          <>
            <Text color="yellow">{String(number ?? "·").padStart(numberWidth)}</Text> <Text color="blue">{item.file}:{item.line}</Text>
          </>
        )
        return compact ? (
          <Box key={`${item.episodePath}/${item.file}:${item.line}`} flexDirection="column">
            <Text wrap="truncate-middle" inverse={isSelected}>{where}</Text>
            <Text wrap="truncate-end" color={isSelected ? undefined : "gray"}>  {item.text.trim()}</Text>
          </Box>
        ) : (
          <Text key={`${item.episodePath}/${item.file}:${item.line}`} wrap="truncate-end" inverse={isSelected}>
            {where} {item.text.trim()}
          </Text>
        )
      })}
    </Box>
  )

  const goal = detail?.summary?.goal?.replace(/^\s*(["'])([\s\S]*)\1\s*$/, "$2").replace(/\s+/g, " ").trim()
  // The goal gets the lines the file list does not need, and never all of them.
  const goalLines = goal ? Math.min(Math.ceil(goal.length / Math.max(20, rightWidth - 2)), compact ? 6 : 8) : 0
  const fileWindow = windowOf(files, clamp(fileSel, files.length), Math.max(3, bodyHeight - 5 - goalLines))
  const detailPane = (
    <Box flexDirection="column" width={rightWidth} paddingLeft={compact ? 0 : 1}>
      {currentRow ? (
        <>
          <Text bold wrap="wrap">
            <Text color="yellow">{currentRow.number ?? "·"}</Text> {currentRow.title}
          </Text>
          <Text color="gray" wrap="truncate-end">
            {[formatDate(currentRow.date), currentRow.status, currentRow.type].filter(Boolean).join(" · ")}
            {currentRow.structured ? "" : " · no episode.yaml"}
          </Text>
          <Text color="green" wrap="truncate-end">
            reading: {currentRow.readings.direction} · {currentRow.readings.theme} · {currentRow.readings.arc}
          </Text>
          {goal ? (
            <Box height={goalLines} overflow="hidden">
              <Text wrap="wrap">{goal}</Text>
            </Box>
          ) : null}
          {detail?.error ? <Text color="red">{detail.error}</Text> : null}
          <Text color="gray" wrap="truncate-end">
            {"── "}
            {files.length} file{files.length === 1 ? "" : "s"}
            {view === "files" ? "" : " · Enter"}
            {" ──"}
          </Text>
          {fileWindow.items.map((file, index) => {
            const isSelected = view === "files" && fileWindow.start + index === clamp(fileSel, files.length)
            return (
              <Text key={file.relativePath} wrap="truncate-start" inverse={isSelected} color={file.kind === "text" ? "blue" : "gray"}>
                {file.relativePath}
                {file.kind === "text" ? "" : ` · ${file.kind}`}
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
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1} flexGrow={1}>
          <Text bold wrap="truncate-end">Doors · {overlay.doors.title}</Text>
          {overlay.doors.note ? <Text color="gray" wrap="wrap">{overlay.doors.note}</Text> : null}
          {overlay.doors.doors.map((door, index) =>
            compact ? (
              <Box key={`${door.label}-${index}`} flexDirection="column">
                <Text inverse={index === overlay.selected} color="yellow">{door.label}</Text>
                <Text wrap="truncate-end">  {osc8(door.url, door.url)}</Text>
              </Box>
            ) : (
              <Text key={`${door.label}-${index}`} wrap="truncate-end" inverse={index === overlay.selected}>
                <Text color="yellow">{door.label.padEnd(16)}</Text> {osc8(door.url, door.url)}
              </Text>
            ),
          )}
          <Text color="gray">↑↓ · Enter opens · r QR · Esc</Text>
        </Box>
      )
    }
    if (overlay.type === "qr") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1}>
          <Text bold wrap="truncate-end">QR · {overlay.door.label}</Text>
          {qrLines(overlay.door.url, overlay.invert).map((line, index) => (
            <Text key={index}>{line}</Text>
          ))}
          <Text wrap="truncate-end">{osc8(overlay.door.url, overlay.door.url)}</Text>
          {/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(overlay.door.url) || overlay.door.url.startsWith("file:") ? (
            <Text color="yellow" wrap="wrap">
              This address opens only on this machine. Set MIADI_URL_BASE_INTERNAL (tailnet) or MIADI_URL_BASE (public) for a room a phone can open.
            </Text>
          ) : null}
          <Text color="gray">i inverts · Esc</Text>
        </Box>
      )
    }
    if (overlay.type === "input") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="cyan" paddingLeft={1} paddingRight={1} flexGrow={1}>
          <Text bold wrap="truncate-end">{overlay.title}</Text>
          {overlay.hint ? <Text color="gray" wrap="wrap">{overlay.hint}</Text> : null}
          <Text wrap="wrap">
            <Text color="cyan">› </Text>
            {overlay.value}
            {overlay.busy ? null : <Text inverse> </Text>}
          </Text>
          {overlay.busy ? <Text color="gray">Sending…</Text> : null}
          {overlay.error ? <Text color="red" wrap="wrap">{overlay.error}</Text> : null}
          <Text color="gray">Enter sends · Esc cancels</Text>
        </Box>
      )
    }
    if (overlay.type === "attention") {
      const itemWindow = windowOf(overlay.items, overlay.selected, Math.max(2, Math.floor((bodyHeight - 4) / 3)))
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1} flexGrow={1}>
          <Text bold wrap="truncate-end">
            Attention · {rowByName(overlay.episode)?.number ?? overlay.episode}{" "}
            <Text color="gray">
              {overlay.items.filter((item) => item.state === "open").length} open · {overlay.source === "app" ? "from the app" : "from disk"}
            </Text>
          </Text>
          {itemWindow.items.map((item, index) => {
            const selected = itemWindow.start + index === overlay.selected
            return (
              <Box key={item.id} flexDirection="column">
                <Text wrap="truncate-end" inverse={selected}>
                  <Text color={item.state === "open" ? "yellow" : "green"}>{item.state === "open" ? "?" : "✓"}</Text> {item.id}
                </Text>
                <Box height={compact ? 2 : 1} overflow="hidden">
                  <Text wrap="wrap" color={selected ? undefined : "gray"}>  {item.state === "open" ? item.question : item.answer ?? item.question}</Text>
                </Box>
              </Box>
            )
          })}
          <Text color="gray" wrap="truncate-end">
            ↑↓ · {overlay.canAnswer ? "Enter answers an open item" : `answering needs ${TOKEN_ENV}`} · Esc
          </Text>
        </Box>
      )
    }
    if (overlay.type === "card") {
      const card = overlay.card
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="magenta" paddingLeft={1} paddingRight={1} flexGrow={1}>
          {card.kind === "ceremony" ? (
            <>
              <Text bold wrap="truncate-end">
                ◆ {card.type ?? "ceremony"} · {card.direction ?? "no direction"} · {card.closed ? "closed" : "open"}
              </Text>
              {card.intentions.map((line, index) => (
                <Text key={index} wrap="wrap">{line}</Text>
              ))}
              {card.episode ? <Text color="cyan" wrap="truncate-end">↗ {rowByName(card.episode)?.number ?? ""} {rowByName(card.episode)?.title ?? card.episode}</Text> : null}
              {card.circle ? <Text color="gray" wrap="truncate-end">○ held in {card.circle}</Text> : <Text color="gray">held in no circle</Text>}
            </>
          ) : (
            <>
              <Text bold wrap="truncate-end">
                ○ {card.name} · {card.direction ?? "no direction"} · {card.active ? "active" : "inactive"}
              </Text>
              {card.intention ? <Text wrap="wrap">{card.intention}</Text> : null}
              <Text color="gray" wrap="truncate-end">
                {[card.type, card.facilitator ? `facilitated by ${card.facilitator}` : "", `${card.ceremonies} ceremon${card.ceremonies === 1 ? "y" : "ies"}`].filter(Boolean).join(" · ")}
              </Text>
            </>
          )}
          <Text color="green" wrap="truncate-end">your seat: {card.can.length ? card.can.join(", ") : "read"}</Text>
          <Text color="gray" wrap="truncate-end">o doors · Esc</Text>
        </Box>
      )
    }
    if (overlay.type === "proof") {
      return (
        <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1} flexGrow={1}>
          <Text bold wrap="truncate-end">Proof · {rowByName(overlay.episode)?.number ?? overlay.episode}</Text>
          {!overlay.status && !overlay.error ? <Text color="gray">Asking git and the wheel…</Text> : null}
          {overlay.error ? <Text color="red" wrap="wrap">{overlay.error}</Text> : null}
          {overlay.status?.closing.map((stage) => (
            <Box key={stage.stage} flexDirection="column">
              <Text wrap="truncate-end">
                <Text color={stage.state === "proven" ? "green" : stage.state === "owed" ? "yellow" : "red"}>
                  {stage.state === "proven" ? "✓" : stage.state === "owed" ? "…" : "✗"} {stage.stage}
                </Text>
                {compact ? null : <Text color="gray">  {stage.observed}</Text>}
              </Text>
              {compact ? <Text color="gray" wrap="truncate-end">  {stage.observed}</Text> : null}
            </Box>
          ))}
          {overlay.status?.drift.map((line) => (
            <Text key={line} color="yellow" wrap="wrap">
              drift: {line}
            </Text>
          ))}
          <Text color="gray">Esc</Text>
        </Box>
      )
    }
    return (
      <Box flexDirection="column" borderStyle="round" borderColor="yellow" paddingLeft={1} paddingRight={1} flexGrow={1}>
        <Text bold>Keys</Text>
        <Text wrap="wrap"><Text color="yellow">/</Text> filter · <Text color="yellow">Tab</Text> title or full text (in a file: next reference)</Text>
        <Text wrap="wrap"><Text color="yellow">↑↓ j k</Text> move · <Text color="yellow">PgUp PgDn g G</Text> jump</Text>
        <Text wrap="wrap"><Text color="yellow">Enter l →</Text> open · <Text color="yellow">Esc h ←</Text> back · <Text color="yellow">q</Text> quit</Text>
        {actions.map((action) => (
          <Text key={action.id} wrap="wrap">
            <Text color="yellow">{action.key}</Text> {action.description ?? action.label}
            {action.effect === "write" ? <Text color="red"> (writes)</Text> : null}
          </Text>
        ))}
        <Text color="gray">Any key closes.</Text>
      </Box>
    )
  })()

  const where =
    view === "file" && open
      ? `${rowByName(open.name)?.number ?? ""} · ${open.path} · l.${open.view.lines[open.scroll]?.source ?? 1}`
      : compact
        ? `${chronicle.rows.length} episodes`
        : `${chronicle.root} · ${chronicle.rows.length} episodes · ${withManifest} with episode.yaml`

  const body = (() => {
    if (overlayBody) return overlayBody
    if (view === "file") return fileBody
    if (compact) return view === "hits" ? hitsPane : view === "files" ? detailPane : listPane
    return (
      <>
        {view === "hits" ? hitsPane : listPane}
        {detailPane}
      </>
    )
  })()

  return (
    <Box flexDirection="column" height={rows}>
      <Text wrap="truncate-end">
        <Text bold color="yellow">miadi-chronicle</Text> <Text color="gray">{where}</Text>
        {api ? (
          <Text color={reader ? "green" : "gray"}>
            {" · "}
            {reader ? `as ${reader.name}` : "read-only"}
          </Text>
        ) : null}
      </Text>
      <Text wrap="truncate-end">
        <Text color={inputMode ? "yellow" : "gray"}>/ </Text>
        {query}
        {inputMode ? <Text inverse> </Text> : null}{" "}
        <Text color={searchMode === "title" ? "yellow" : "gray"}>title</Text>
        <Text color="gray">{compact ? "|" : " | "}</Text>
        <Text color={searchMode === "full" ? "yellow" : "gray"}>{compact ? "full" : "full text"}</Text>
        {view === "list" ? <Text color="gray"> · {filtered.length}</Text> : null}
      </Text>
      <Box flexGrow={1} flexDirection="row" height={bodyHeight}>
        {body}
      </Box>
      <Text color="gray" wrap="truncate-end">{status}</Text>
      <Text wrap="truncate-end">
        {available.map((action) => (
          <Text key={action.id}>
            <Text color="yellow">{action.key === "Enter" ? "⏎" : action.key}</Text> {action.label}
            {"  "}
          </Text>
        ))}
        <Text color="gray">{compact ? "/ Tab ? q" : "/ filter  Tab mode  ⏎ open  Esc back  ? keys  q quit"}</Text>
      </Text>
    </Box>
  )
}
