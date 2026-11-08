"use client"

import type React from "react"
import { DragSheet, DRAG_SHEET_CSS } from "@/components/sheet/drag-sheet"

/**
 * A bottom sheet in the studio's own light.
 *
 * The gesture, scroll lock, scrim and keyboard path are the shared DragSheet
 * (components/sheet, jgwill/Miadi#381); this file carries only what the sheet
 * looks like here — slate ground, an indigo grabber, the safe-area inset under
 * the last row so an iPhone's home indicator does not sit on a button.
 *
 * `tall` fixes the height (a chat needs its input pinned to the bottom whatever
 * the transcript holds); otherwise the sheet is as tall as its content, up to
 * most of the screen.
 */
const STUDIO_SHEET_CSS = `
.ncp-sheet {
  position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
  display: flex; flex-direction: column;
  max-height: 88vh; max-height: 88dvh;
  background: #020617; color: #e2e8f0;
  border-top: 1px solid #1e293b; border-radius: 18px 18px 0 0;
  box-shadow: 0 -18px 48px rgba(0, 0, 0, .6), 0 -1px 0 rgba(99, 102, 241, .25);
  padding-bottom: env(safe-area-inset-bottom);
  animation: ncp-sheet-in .22s cubic-bezier(.22, .61, .36, 1);
}
.ncp-sheet--tall { height: 88vh; height: 88dvh; }
.ncp-sheet-body { min-height: 0; flex: 1 1 auto; overflow-y: auto; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
.ncp-sheet--tall .ncp-sheet-body { overflow: hidden; display: flex; flex-direction: column; }
.ncp-scrim {
  position: fixed; inset: 0; z-index: 55; border: 0; padding: 0;
  background: rgba(2, 6, 23, .72);
  animation: ncp-fade .2s ease-out;
}
.ncp-sheet-handle {
  display: flex; align-items: center; justify-content: center; flex: none;
  width: 100%; height: 30px; padding: 0; border: 0; background: transparent;
  cursor: grab; touch-action: none; -webkit-tap-highlight-color: transparent;
}
.ncp-sheet-handle:active { cursor: grabbing; }
.ncp-sheet:focus { outline: none; }
.ncp-sheet-handle:focus-visible { outline: 2px solid #818cf8; outline-offset: -4px; border-radius: 10px; }
.ncp-sheet-handle span {
  width: 44px; height: 5px; border-radius: 3px;
  background: linear-gradient(90deg, #6366f1, #a855f7, #ec4899); opacity: .55;
  transition: opacity .15s ease, width .15s ease;
}
.ncp-sheet-handle:active span { opacity: .9; width: 56px; }
html.ncp-sheet-open, html.ncp-sheet-open body { overflow: hidden; overscroll-behavior: none; }
@keyframes ncp-sheet-in { from { transform: translateY(24px); opacity: .4 } to { transform: none; opacity: 1 } }
@keyframes ncp-fade { from { opacity: 0 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .ncp-sheet, .ncp-scrim { animation: none; } }
`

/** A short sheet should not need most of its own height dragged to let go. */
const SHORT_SHEET_GESTURE = { dismissDistance: 80 }

/**
 * The sheet's stylesheet, mounted once by the page that opens sheets rather than
 * with each sheet: WebKit kept 2.5–3.6 MB per open and close when every opening
 * brought its own <style> and a backdrop blur behind the scrim.
 */
export function StudioSheetStyles() {
  return <style>{`${DRAG_SHEET_CSS}\n${STUDIO_SHEET_CSS}`}</style>
}

export function StudioSheet({
  label,
  onClose,
  tall = false,
  children,
}: {
  /** What the sheet is, for the grabber's and scrim's accessible names. */
  label: string
  onClose: () => void
  tall?: boolean
  children: React.ReactNode
}) {
  return (
    <>
      <DragSheet
        onClose={onClose}
        className={tall ? "ncp-sheet ncp-sheet--tall" : "ncp-sheet"}
        scrimClassName="ncp-scrim"
        handleClassName="ncp-sheet-handle"
        handleLabel={`Drag down or press to close ${label}`}
        scrimLabel={`Close ${label}`}
        lockClassName="ncp-sheet-open"
        gesture={tall ? undefined : SHORT_SHEET_GESTURE}
        modal
        label={label}
      >
        <div className="ncp-sheet-body">
          {children}
        </div>
      </DragSheet>
    </>
  )
}
