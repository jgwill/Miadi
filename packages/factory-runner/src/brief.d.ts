export declare const BRIEF_ATTRIBUTES: Readonly<Record<"to" | "status" | "type" | "record" | "cwd" | "account" | "provider" | "launcher" | "remote_control" | "model" | "model_source", string>>;
export declare const STATUSES: readonly ["send", "ready", "draft", "consult"];
export declare const SESSION_NAME: RegExp;
export declare const MODEL_NAME: RegExp;
export declare function isOff(value: unknown): boolean;
/** An attribute value: no quote, angle bracket or newline can close the tag or open another. */
export declare function attr(value: unknown): string;
/** Text inside a block: a "<" that would open or close a tag becomes "‹". */
export declare function text(value: unknown): string;
/** One brief: `<input k="v" …>`, the body, `</input>`. Empty attributes are left out. */
export declare function formatBrief(attrs: Record<string, string | number | undefined | null>, body: string | string[]): string;
export declare function parseAttrs(source: string): Record<string, string>;
export interface BriefBlock {
  line: number;
  attrs: Record<string, string>;
  body: string;
}
export declare function parseBlocks(source: string): BriefBlock[];
export declare function validateBrief(attrs: Record<string, string>): {
  ok: boolean;
  errors: string[];
  target: { kind: "new" | "existing"; name: string } | null;
};
