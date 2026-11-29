/**
 * The shared vocabulary. A frame is structurally the one `@miadi/movement-conductor`
 * conducts (`values`, `at`), so its frames are accepted without importing it.
 */

/** One instant of movement: nine channels by the conductor's contract, any width here. */
export interface FrameLike {
  readonly values: readonly number[]
  readonly at: Date
}

/** A demonstrated example: the input the person made and what they want it to give. */
export interface Example<Target> {
  input: readonly number[]
  target: Target
}

/** A demonstrated gesture: a sequence of inputs and its name. */
export interface GestureExample {
  label: string
  series: readonly (readonly number[])[]
}

/**
 * How fast an interpretation must come back.
 *
 * - `reflex`: milliseconds. A conductor's beat, a strike. Per frame, no model that cannot keep up.
 * - `phrase`: seconds. A gesture recognised over a window, a section that opens.
 * - `composition`: within a minute. A complex reading over a long window, by an agent.
 */
export type Tier = "reflex" | "phrase" | "composition"

/** What a provider says about the movement it was given. */
export interface Reading {
  /** The provider that produced it. */
  provider: string
  tier: Tier
  /** A class or gesture name, when the provider names one. */
  label?: string
  /** Named continuous outputs, when the provider gives them. */
  outputs?: Readonly<Record<string, number>>
  /** 0..1, how sure the provider is, when it can say. */
  confidence?: number
  /** The instant of the newest frame the reading was made from. */
  frameAt: Date
  /** The instant the reading was made. */
  at: Date
}

/**
 * A provider: one way of learning and answering. kNN and DTW are built in.
 * Wekinator, RapidLib, TensorFlow.js or a Python service are providers behind
 * the same seam; a provider that answers over the network is asynchronous.
 */
export interface Provider<Input> {
  readonly name: string
  readonly tier: Tier
  read(input: Input, frameAt: Date): Reading | null | Promise<Reading | null>
}
