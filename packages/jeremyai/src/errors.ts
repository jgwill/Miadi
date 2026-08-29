/**
 * Named refusals for the render seat.
 *
 * Every failure this package can produce has a name and says what it was
 * reaching for. The one thing it must never emit is a raw `spawn` ENOENT — a
 * stack trace from `node:child_process` names the syscall, not the missing
 * tool, and a person reading it learns nothing about what to install.
 */

/** Root of everything this package throws, so a caller can catch one type. */
export class JeremyaiRenderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/**
 * A binary the seat needs is not on `PATH`.
 *
 * Carries WHICH binary, WHAT it is for, and HOW to install it — the shape
 * `atelier_render.sh`'s `need_bin` refuses with. A plugin that silently assumes
 * a binary misleads instead of refusing.
 */
export class MissingBinaryError extends JeremyaiRenderError {
  constructor(
    readonly binary: string,
    readonly purpose: string,
    readonly install: string,
  ) {
    super(
      `missing binary "${binary}" — needed for ${purpose}.\n` +
        `  Install it: ${install}\n` +
        `  This refuses rather than producing a partial artefact.`,
    );
  }
}

/** A tool exited non-zero. The log it wrote is carried, never summarised away. */
export class ToolFailedError extends JeremyaiRenderError {
  constructor(
    readonly binary: string,
    readonly code: number,
    readonly logPath: string,
    readonly log: string,
  ) {
    super(
      `${binary} failed (exit ${code}). What it said:\n` +
        indent(log) +
        `\n  Full log: ${logPath}`,
    );
  }
}

/**
 * RULE 1, paid for on 2026-08-16. `abc2midi` exits 0 while printing its errors.
 *
 * An exit status is not a verdict. This is thrown when a tool returned success
 * and its own output contradicts it.
 */
export class ToolReportedErrorError extends JeremyaiRenderError {
  constructor(
    readonly binary: string,
    readonly lines: readonly string[],
    readonly logPath: string,
    readonly log: string,
  ) {
    super(
      `${binary} printed errors and still returned 0 — which is exactly why ` +
        `this check exists:\n` +
        indent(lines.join("\n")) +
        `\n  Full log: ${logPath}`,
    );
  }
}

/**
 * A tool reported success and wrote nothing, or wrote zero bytes.
 *
 * This is the exact failure the seat exists to catch: an artefact that exists
 * on disk and is empty is worse than one that is absent, because the next step
 * consumes it happily.
 */
export class EmptyArtefactError extends JeremyaiRenderError {
  constructor(
    readonly binary: string,
    readonly path: string,
  ) {
    super(
      `${binary} reported success and left ${path} empty (0 bytes). ` +
        `An artefact that exists and is empty is worse than one that is absent.`,
    );
  }
}

/** No `.sf2` was given and none of the searched locations held one. */
export class SoundfontNotFoundError extends JeremyaiRenderError {
  constructor(readonly searched: readonly string[]) {
    super(
      `no soundfont found.\n` +
        `  Give one: MIADI_SOUNDFONT=/path/to/bank.sf2\n` +
        `  Or install one: apt install fluid-soundfont-gm\n` +
        `  Search list tried, in order:\n` +
        searched.map((p) => `    ${p}`).join("\n"),
    );
  }
}

/** A step produced no page at all where the tool's contract says it must. */
export class NoOutputError extends JeremyaiRenderError {
  constructor(
    readonly binary: string,
    readonly expected: string,
  ) {
    super(`${binary} produced nothing matching ${expected}`);
  }
}

function indent(text: string): string {
  return text
    .split("\n")
    .map((line) => `  | ${line}`)
    .join("\n");
}
