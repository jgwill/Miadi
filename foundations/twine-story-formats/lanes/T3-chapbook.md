# T3. Chapbook

Lane question: what does Chapbook give a book that goes with a film, and what is left for us to make? Read on 2026-12-29.

## What it is

A format made for reading. Text is Markdown, commands are inserts in braces, and values sit at the top of a passage before a line of two hyphens.

| | |
|---|---|
| version in use | 2.3.1, 2026-04-08 [c-history] |
| licence | MIT [c-licence] |
| size | about 7,300 lines in its runtime. The published test book is 148 kB, the smallest of all |

## Findings

**C1. Access is its first stated goal.** "Every Chapbook feature should be accessible to as many authors and players as possible, with as little effort as possible required on the part of authors" [c-goals]. Measured: links are named, reached by Tab and followed by Enter, and the page region is `aria-live="polite"`.

**C2. Film is what it does not do yet.** "Chapbook doesn't yet support embedding your own video, but it will." It embeds YouTube, and "Accessibility features for video will be added to a future release" [c-video]. In its source, a YouTube film is drawn without its controls unless the author writes `controls: true` [c-youtube]. A film in plain HTML plays (measures).

**C3. Sound is simple and has words.** One ambient sound at a time and any number of effects, each with a written description shown to a reader who hears nothing. The guide asks for MP3 [c-audio].

**C4. It keeps the reader's place after the tab is closed.** It writes to local storage by itself [c-state]. Measured: a reload and a new tab both open where the reader stopped. It is the only one of the four that does so.

**C5. It has a documented way in.** `engine.extend('2.0.0', …)` adds an insert or a modifier, and an older engine gives a warning instead of a fault [c-inserts].

**C6. Two habits close a locked frame.** An insert's arguments and the values at the top of a passage are evaluated as code [c-eval], and the storage is read without asking whether it is allowed. In a sandboxed frame the first page is drawn, then covered by an error (measures).

## Cautions

- An insert cannot be used in the passage that defines it [c-inserts].
- The words of a link are escaped by Chapbook itself, so a character written as a reference shows its number.

## For our books (ours)

Chapbook is the base to keep. What it lacks for us is small and known: the film (C2) and the locked frame (C6). Both can be added from outside without changing its engine, which T5 shows twice.
