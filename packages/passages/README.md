# Passages

Passages is the narrative formulation engine for the Miadi Chronicle. It transforms chronological events and branch-map data into interactive story formats (like Twine/Twee).

## Overview

In the Miadi platform, a **Passage** is a structured unit of narrative that represents a specific branch, chapter, or moment in time. This package provides the tools and wrappers to manage these formulations across the distributed ecosystem.

## Features

- **Chronicle to Form**: Transforms raw Miadi Chronicle episodes into structured narrative units.
- **Twine Integration**: Supports the promotion of episodes into interactive Twinery story worlds.
- **Narrative Motion**: Applies the RISE framework and structural tension to ensure meaningful story progression.

## Installation

### Python
```bash
pip install passages
```

### Node.js
```bash
npm install passages
```

## Usage

```bash
passages --help
```

### mkepisode — Chronicle episode vessel

Creates a minimal Chronicle episode vessel (one directory + one `episode.yaml`
carrying the goal and references) under the chronicle root. See
`rispecs/mkepisode.spec.md` for the full contract.

```bash
mkepisode \
  -n 133 \
  -t honcho-eval-adequate-memories \
  -g "Establish adequate memories for the honcho evaluation." \
  -r "https://example.test/reference-one" \
  -r "jgwill/Miadi#133"
```

Flags: `-n/--number` (required positive integer), `-t/--title` (required; kebab-case
preserved as slug, otherwise normalized), `-g/--goal` (required), `-r/--reference`
(required, repeatable, order preserved), `--chronicle-root` (explicit override;
defaults to `$MIADI_CHRONICLE_ROOT`). It never overwrites, merges into, or repairs an
existing episode, and fails without writing when the episode number already resolves.

Composition: passages owns creation and narration; directory allocation and
collision rules are consumed from `@miadi/inquiry-weave`'s `scaffoldEpisode` —
relating and syncing inquiries stays inquiry-weave behavior. The JavaScript
distribution is the canonical implementation; the Python distribution does not
expose `mkepisode` yet.

## Status

The npm distribution now ships the canonical `mkepisode` Chronicle vessel
command. Broader episode-to-passage narrative formulation remains early-stage.
The Python distribution remains a placeholder and does not expose `mkepisode`.

## License

MIT
