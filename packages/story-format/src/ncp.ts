/**
 * From an NCP Studio project to a story document, with a report of what was carried and what stays in NCP Studio.
 * The mapping runs one way. A story and the project it came from are two records that name each other:
 * the story names its project in `links.project`.
 */
import type { StoryDocument, StoryLevel } from "./schema.js";
import * as converter from "./ncp-convert.js";

export interface ConvertOptions {
  /** The id of the NCP Studio project, when the input is a bare document. A stored project carries its own. */
  projectId?: string;
  /** Which narrative of the story to convert. The first one when absent. */
  narrativeId?: string;
  /** Where the project came from, in words or as an address. The project's own `meta.source` when absent. */
  source?: string;
  /** The sha256 of the bytes that were read, kept in the report. */
  sourceSha256?: string;
  /** The telling, only as a person states it. Nothing is filled from the project. */
  teller?: string;
  when?: string;
  where?: string;
  level?: StoryLevel | null;
  retoldFrom?: string;
}

export interface ConversionReport {
  converter: string;
  version: number;
  source: {
    tool: string;
    format?: string;
    ref: { projectId?: string; storyId?: string; narrativeId?: string; episode?: string };
    source?: string;
    sha256?: string;
  };
  carried: {
    acts: number;
    components: number;
    componentsFromStorybeats: number;
    componentsFromStoryDrivers: number;
    componentsPerAct: number[];
    characters: number;
    subplots: number;
    plotPoints: number;
    worldElements: number;
  };
  telling: string;
  left: { what: string; id: string; why: string }[];
  notes: string[];
}

export type ImportAnswer =
  | { accepted: true; version: number; upgraded: boolean; needsTelling: boolean }
  | { accepted: false; message: string };

/** The name and version of the mapping, written in every report. */
export const CONVERTER: string = converter.CONVERTER;

/** Convert a stored NCP project (`{ project_id, document, meta }`), an NCP document, or a bare story with narratives. Throws a TypeError on anything else. */
export function convertNcpProject(input: unknown, options: ConvertOptions = {}): { story: StoryDocument; report: ConversionReport } {
  return converter.convertNcpProject(input, options) as { story: StoryDocument; report: ConversionReport };
}

/** Hold a document to `storySchema`. Answers [] when it is one, else each issue with its path. */
export function checkStory(document: unknown): Promise<{ path: string; message: string }[]> {
  return converter.checkStory(document) as Promise<{ path: string; message: string }[]>;
}

/** What `readStory` answers for a file: accepted with the version it was upgraded to, or refused with the reason. */
export function importAnswer(raw: unknown): Promise<ImportAnswer> {
  return converter.importAnswer(raw) as Promise<ImportAnswer>;
}
