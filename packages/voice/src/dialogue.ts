// A dialogue publish: several personas, one ordered conversation, one track a
// person plays in one go (jgwill/Miadi#920, Episode 569). Each turn goes through
// `produce()` unchanged, so the return address is probed and the episode binding
// written exactly as for any voice. The body lives in `dialogue-run.ts`, which
// takes its collaborators as arguments; this file supplies the real ones.
import { getAudioStore } from "./audio-store";
import { getLedger } from "./ledger";
import { produce, MAX_TEXT_LENGTH, type ProduceDeps } from "./producer";
import { runDialogue, type DialogueResult, type ProduceDialogueOptions } from "./dialogue-run";

export {
  DialogueInputError,
  DialoguePartialError,
  runDialogue,
  type DialogueResult,
  type ProduceDialogueOptions,
  type ProduceOne,
  type RunDialogueDeps,
} from "./dialogue-run";

export interface ProduceDialogueDeps extends ProduceDeps {
  /** Test seam: runs ffmpeg with the given arguments. */
  join?: (args: string[]) => Promise<void>;
}

export async function produceDialogue(
  opts: ProduceDialogueOptions,
  deps: ProduceDialogueDeps = {},
): Promise<DialogueResult> {
  return runDialogue(opts, {
    produceOne: (o, d) => produce(o, { ...d, probeOrigin: deps.probeOrigin }),
    store: deps.store ?? getAudioStore(),
    ledger: deps.ledger ?? getLedger(),
    maxTextLength: MAX_TEXT_LENGTH,
    join: deps.join,
  });
}
