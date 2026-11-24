# Intent understanding

## Why this packet exists

Guillaume wrote to the factory on 2026-11-23, answering an email about comments left on an episode through the connector:

> Il peut y avoir aussi un complément à une recherche avancée profonde qui permet de comprendre les modèles qu'on peut prendre par exemple si on fait une suggestion d'amélioration, cela va être différent de si on demande l'ajout d'une nouvelle fonctionnalité. Évidemment son fait le rapport d'une erreur, c'est un autre modèle aussi. Ça peut aider d'avoir ces différents modèles pour être capable de savoir dans quelle catégorie d'issue dans le repo miadisabelle/mightyeagle on se situe.

The occasion is concrete. In the same email he calls comment tools for the connector "une bonne suggestion d'amélioration". The factory's reply to Gérico also named a defect (two written forms of one episode address do not match) and a missing page feature (an episode page does not show observations). Three kinds were on the table in one thread, with no shared way to tell them apart.

## Who it is for

- A person who files an issue in miadisabelle/mightyeagle, or in another Miadi repository.
- An agent that files one, which is the more frequent case here.
- A seat that reads new issues and confirms their kind.
- The person who decides which templates and labels the repository gets.

## Desired outcome

Each issue in miadisabelle/mightyeagle states its kind, and carries what a reader of that kind needs to act without asking the author again.

## Current reality

Measured on 2026-11-23:

- miadisabelle/mightyeagle has 27 issues. 25 of them have no label.
- The repository has no `.github/ISSUE_TEMPLATE` folder.
- Its labels are GitHub's nine defaults and `v0`. `enhancement` reads "New feature or request".
- Its issue types are Task, Bug and Feature, GitHub's defaults. None is set on any issue.
- The house skill `structural-issue-authoring` gives every issue five sections (Context, Desired State, Action Steps, Structural Tension, Related). It does not say what kind an issue is.
- `packages/inquiry-weave` opens an inquiry issue labelled `inquiry` and an actions issue that must carry "the label naming the actions issue's type (e.g. enhancement)". The type is asked for, and nothing says how to choose it.

## Structural tension

Every issue here has a careful shape and no kind. The desired state adds the kind, with a model per kind, and keeps the shape. The tension resolves when the kind decides what goes into the five sections the issues already have.

## Decisions this packet supports

- Which kinds the repository distinguishes, and whether "improvement" is kept apart from "feature".
- What each kind's template asks for, and what it leaves out.
- Whether the kind is carried by a label, an issue type, a line in the body, or all three.
- Who confirms a kind, and when it is corrected.

## What success makes easier

- A triage seat can route an issue from its kind alone: a bug to whoever can reproduce it, a feature to whoever holds the product decision, an improvement to whoever owns the measure.
- An agent filing an issue has a short test to run before writing, and knows which facts to gather.
- Counting issues by kind later means something, because the kind was confirmed and corrected.
