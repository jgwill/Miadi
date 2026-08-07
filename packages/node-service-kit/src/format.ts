/**
 * Display formatting shared by services that render their own HTML.
 *
 * Consolidated from five gmtermux services that each carried a copy:
 * `formatBytes` was byte-identical in three, `formatDate` had diverged into
 * an absolute and a relative form (both kept here, named for what they do
 * rather than merged), and the HTML escaper existed in six copies that
 * disagreed about the apostrophe. The correct behaviour — escaping `'` —
 * is the one kept.
 */

const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB"] as const;

/**
 * Human-readable byte count, one decimal place, binary units.
 * Negative input is formatted by magnitude with the sign preserved.
 */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes)) return "—";
  if (bytes === 0) return "0 B";
  const sign = bytes < 0 ? "-" : "";
  const abs = Math.abs(bytes);
  const k = 1024;
  // Clamp both ends: sub-byte values (0 < |bytes| < 1) floor to -1 and would
  // otherwise index past the start of the unit table and scale *up*.
  const i = Math.max(0, Math.min(Math.floor(Math.log(abs) / Math.log(k)), BYTE_UNITS.length - 1));
  const value = parseFloat((abs / Math.pow(k, i)).toFixed(1));
  return `${sign}${value} ${BYTE_UNITS[i]}`;
}

/** Absolute short form: "Aug 5, 09:14". */
export function formatTimestampAbsolute(
  value: Date | string | number,
  locale = "en-US",
): string {
  return new Date(value).toLocaleString(locale, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Relative form: "Today 09:14", "Yesterday 22:03", "3 days ago", then an
 * absolute short date. `now` is injectable so the boundaries are testable.
 */
export function formatTimestampRelative(
  value: Date | string | number,
  options: { now?: Date; locale?: string } = {},
): string {
  const locale = options.locale ?? "en-US";
  const date = new Date(value);
  const now = options.now ?? new Date();
  const days = Math.floor((now.getTime() - date.getTime()) / 86_400_000);
  const time = date.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Yesterday ${time}`;
  if (days > 1 && days < 7) return `${days} days ago`;
  return date.toLocaleDateString(locale, { month: "short", day: "numeric" });
}

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escape text for interpolation into an HTML attribute or text node.
 * Includes the apostrophe — a single-quoted attribute is otherwise escapable.
 */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]!);
}
