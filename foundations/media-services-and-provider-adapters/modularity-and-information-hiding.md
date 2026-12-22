# Software modularity and information hiding

## Canonical concepts

| concept | source | meaning |
|---|---|---|
| information hiding | Parnas 1972 [parnas-1972] | decompose a system so each module hides one design decision likely to change, behind an interface that does not reveal it |
| separation of concerns | Dijkstra 1974 [dijkstra-1974] | study one aspect of a problem in isolation, knowing the others exist |
| abstract data type | Liskov and Zilles 1974 [liskov-zilles-1974] | a type known only by its operations, its representation hidden |
| design by contract | Meyer 1992 [meyer-1992] | an interface states what a caller must give and what it may rely on |
| behavioural subtyping | Liskov and Wing 1994 [liskov-wing-1994] | an implementation may stand in for another only if every property callers rely on still holds |

## Findings for the media layer

- Parnas's criterion asks which decision is most likely to change. For media it is the vendor: R2 today, another tomorrow, Dropbox for one person and not another. The least likely to change is identity: the SHA-256 of the bytes. So the vendor is hidden in adapters, and identity is written into the contract.
- A module boundary drawn around steps of processing (upload, then store, then publish a URL) spreads the vendor through every step. Jerry's code in Gerico1007/gmtermux#221 is drawn that way, which is adequate for one house and one vendor. Moving it behind the port redraws it around the decision.
- Meyer's contract is what `MediaProvider`'s documentation states: `put` refuses a differing digest and keeps nothing, `delete` refuses any key that is not a digest key.
- Liskov and Wing's condition is what the conformance suite checks: an adapter that passes it can replace the host provider without the service noticing. Capabilities an adapter cannot offer are declared (`signedReadMaxSeconds: null`), never faked, because a faked capability breaks substitutability.

## Cautions

- Hiding the vendor does not mean pretending vendors are equal. Dropbox's temporary links last four hours. R2's presigned URLs last as long as the factory asks, up to seven days. The port declares the difference rather than hiding it.
- A contract that is only prose drifts. The suite makes it executable.
