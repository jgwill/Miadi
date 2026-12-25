# Follow-up: can a session read a universe that is not its own?

Date: 2026-12-24
Written by the coordinating agent (Claude Opus 5.6) after the five fields returned.
Sources: 3, all opened (`reading-across-universes.sources.yaml`), and one measurement.

Two fields raised this and neither could test it. Separate folders do not stop a program that runs under an account able to open them all (`separation-identity-and-moving.md`, section 4). The draft guards writing and says nothing about reading (`places-readers-and-refusal.md`, X4, and `knowing-which-one-you-are-in.md`, section 6).

## Findings

**RA1. An agent's own rules do not close a folder.** Claude Code's rules that deny reading "apply to Claude's built-in file tools", and to the file commands it recognizes. They do not stop "a Python or Node script that opens files itself", nor a search run from the folder above. (RAS01)

**RA2. Its sandbox does not close reading by default.** With the sandbox on, "commands can read most of your files, including many credentials". Access to chosen files has to be denied one by one. (RAS02)

**RA3. In the factory today, nothing outside the agent would stop it.** Measured on 2026-12-24 on the installation that holds the first universe. A second universe placed beside the first, with the same rights on its folder, could be opened by a session working in the first.

**RA4. An identifier that two installations cannot choose alike needs no office to give it out.** A UUID "requires no central registration process". (RAS03) This answers SI7 and the main disagreement of that field.

## What it asks of a design

1. The rights on a universe's folder are set by the system, for the accounts that have a place in it. The agent's own rules come second (RA1, RA2).
2. This holds between accounts. Two people who share one system account cannot be kept apart this way (PR16). Each person with a universe has an account of their own on the machine.
3. The test is made by a script, not by asking an agent to try: from an account with no place, open one file of the other universe, and be refused (RA3).

## Not done

- Only one agent program was read about. Others may differ.
- No setting was changed, and no folder of a person was opened.
