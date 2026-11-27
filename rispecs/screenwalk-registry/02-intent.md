# 02 — Intent: a record of its own, episodes by relation

## Guillaume's words, 2026-11-27

"Screen walks at the root level should be stored not inside of an episode in itself but have a relationship with an episode. So at the beginning we designed something not the right way."

## Desired outcome

A screenwalk's record exists in the registry, in itself. It is created without naming any episode. It relates to zero, one or many episodes by reference. Episode 257 keeps its purpose and its gathered view of SharedSpark possibilities, read from relations, while holding no record.

## The five properties ("at the root" means these, not a place name)

- **P1.** A record's storage path contains no episode folder. Episodes are siblings of the registry's home, never its parents.
- **P2.** Creating a record requires no episode. No field makes an episode the record's keeper, and no field of that kind is required.
- **P3.** A record relates to episodes by reference only: zero, one or many. Changing a relation never moves the record. A walk's mention of an episode is a reference, a relation.
- **P4.** The `/screenwalks` pages read the registry itself, not any episode's notes or folder.
- **P5.** Renaming, renumbering or removing an episode cannot move, orphan or delete a record.

## Two acts, in order

1. **Register** centrally: the record is written in the registry home.
2. **Associate** afterwards: relations are written on the record. Episode 257 is associated only through SharedSpark relations (today `correlates` targeting miadi-chronicle://257, labelled "SharedSpark possibility: …"), gathered at read time, the pattern of the episode comments (jgwill/Miadi#1093).

An entry may carry relations when it registers. The check shows them as relations, never as a home.

## Current reality

`01-reverse-engineer.md`: one episode folder is the home, the right and the view of all 29 records.

## Structural tension

The design names a record that stands alone and relates outward. The store holds a record that stands inside one episode and reaches every other episode as an exception. The refactoring resolves it by moving the home and the rights out of the folder and leaving the relations exactly as written.

## Beloved qualities, kept

- The check answers before anything is written, and a refusal says the true reason in words.
- Every change is one revision, guarded by `expected_revision`, committed and shown with its commit.
- A person's acts on a record (decisions, verifications, settled names, relations) are kept exactly through any correction.
- Relations are written once, on the record, with labels and timeframes a hunter can use.
- The entry door, the amend route and `creative_title` of jgwill/Miadi#1102 stay. This refactoring changes the record's home, not the door.

## Held for Guillaume

- **Q1.** Whether a dedicated SharedSpark relation kind should be named. Today `correlates` carries them.
- **Q2.** The registry home's concrete form. Recommended in `03-record-and-home.spec.md`. The choice is his.
- **Q3.** Who reviews a record once no episode keeps it. Recommended in `05-pages-and-doors.spec.md`.
- **Q4.** The home folder's name. `miadi-screenwalks` is proposed.
