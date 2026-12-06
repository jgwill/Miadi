# The usage preference

> Part of `SPEC.md`. Rule G9. Ava's deliverable L8. Statuses are read as `README.md` says. Ava's glossary says "usage preference", and this file's name keeps its first wording.

## Desired outcome

A person says once what they want when a feeling rises during work, and can still choose otherwise in the moment.

## What is resolved

P stands for preference.

- **P1, given.** The preference belongs to the person. It is set in advance, and can be changed in the moment (G9).
- **P3, given.** **Stay**: the person goes on talking about it where they are, with the companion as witness, then resumes the work.
- **P4, given.** **Detour**: the person makes a detour to the hearth with their agent at the root, then comes back exactly where they were.
- **P5, given.** **Ask**: the agent at the root asks each time.
- **P6.** When the signal is the person's own decision, the person has already chosen, and nothing is asked.

## The record

Proposed. The drawing names it `UsagePreference`.

| field in the drawing | Ava's name (L8) | values | proposed default |
|---|---|---|---|
| `when_a_feeling_rises` | `quand_un_sentiment_monte` | `stay`, `detour`, `ask` (`rester`, `bifurquer`, `demander`) | `ask` |
| `signal_word` | `signaux_actifs.mot` | on, off | on |
| `signal_tone` | `signaux_actifs.ton` | on, off | off, until the person turns it on |
| `signal_drum` | `signaux_actifs.tambour` | on, off | off (exploration) |
| the decision | `signaux_actifs.decision` | always on | it cannot be turned off |
| `by_type` | `par_type` | one value per ceremony type | empty |
| `by_ceremony` | `par_ceremonie` | one value per ceremony | empty |

## The defaults

They wait on Guillaume's confirmation (Q17 in `STATUS.md`).

| default | Ava's reason (L8) | Mia's position |
|---|---|---|
| `ask` each time | It respects the choice most: nothing happens unless the person decides it. | The same. Each detour then holds a decision of the person. |
| the tone is off until the person turns it on | Reading the voice reads something the person did not say in words. The person has to have wanted it. | The same. |
| the word is on | not stated | On for a feeling the person names. A feeling the person lets show without naming it is read by an agent, as the tone is: off until the person turns it on. |
| the decision is never turned off | The person can always say "I am going to the hearth". | The same. |

## Scope

Proposed. From the strongest to the weakest:

1. the answer given in the moment
2. the value for this ceremony (`by_ceremony`)
3. the value for its type (`by_type`)
4. the general value

- **P2, proposed.** The answer given in the moment does not change the preference set in advance, unless the person says so.
- **P7.** An example Ava gives: `stay` in a talking circle one came to for that, `detour` in "build".

## Where the person changes it

Proposed.

- **P8.** On their `/me` page, in the section of the hearth. The person's own circle is where the person makes their gestures. The page exists today (`app/me/page.tsx`). It has no hearth section, because no hearth exists (jgwill/Miadi#1166).
- **P9.** In the moment, by answering the discreet offer: by voice ("stay here", "let us go to the hearth") or by a button.

## Who reads it

- **P10, proposed.** The agent at the root, and no one else. The companion of the ceremony does not need to know it. It sees only the result: the person stays and talks about it, or the person pauses. It does not know the reason for the pause.
