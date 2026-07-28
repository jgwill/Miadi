import {
  checkEmission,
  openSession,
  type Session,
} from "@medicine-wheel/brainstorming";
import {
  readOrientation,
  THE_QUESTION,
} from "@medicine-wheel/creative-problem-solving";

export interface PluginOrientationOptions {
  restores?: string | null;
  evidence?: string;
  id?: string;
  timestamp?: string;
}

export interface PluginOrientationReceipt {
  question: typeof THE_QUESTION;
  route: ReturnType<typeof readOrientation>["route"];
  session: Session;
  emission: ReturnType<typeof checkEmission>;
}

/** Read the intended plugin outcome before installation or extension begins. */
export function orientPluginWork(
  outcome: string,
  options: PluginOrientationOptions = {}
): PluginOrientationReceipt {
  const reading = readOrientation({
    outcome,
    restores: options.restores ?? null,
    evidence: options.evidence,
  });
  const session = openSession(outcome, options);

  return {
    question: THE_QUESTION,
    route: reading.route,
    session,
    emission: checkEmission(session, outcome),
  };
}
