# Digital preservation, custody and production stages

## Canonical concepts

| concept | source | meaning |
|---|---|---|
| OAIS information packages | CCSDS 650.0-M-2, ISO 14721 [oais-2012] | a submission package (SIP) arrives, an archival package (AIP) is kept, a dissemination package (DIP) is handed to a consumer |
| fixity | PREMIS Data Dictionary [premis-3] | a recorded digest checked over time proves the bytes did not change. Each check is an event with its agent |
| many independent copies | Maniatis et al. 2005, LOCKSS [lockss-2005] | durability comes from several independent custodians that audit one another, not from one perfect store |
| levels of preservation | NDSA Levels [ndsa-levels] | graded practice: how many copies, in how many places, with fixity checked how often |

## Stages read through OAIS

| stage in the specification | OAIS package | what lands where, in Guillaume's example of 2026-12-22 |
|---|---|---|
| `working` | submission (SIP): material as it arrives | iPhone takes referenced in Dropbox, project files under `/Apps/Miadi/episodes/<episode>/` |
| `produced` | archival (AIP): the kept master, with its identity and lineage | the rendered film held by the factory's R2 bucket under its digest key |
| `distributed` | dissemination (DIP): a copy shaped for its audience | a named copy under `/Medias/Miadi/<production>/`, which Plex indexes by its file names [plex-naming] |

This is a correspondence of roles, not a claim that the factory is an OAIS archive. OAIS describes an archive's responsibility. The stages describe a production's.

## Findings for the media layer

- A custody is OAIS's and PREMIS's custodian made concrete: one provider, one object, one state (pending, present, verified, lost), with the check that last verified it.
- "The last custody is never dropped by a cleanup" is the LOCKSS principle in one rule. Placement with several providers in `hold` mode is the NDSA practice of more than one copy in more than one place.
- Promotion copies and never moves, because a dissemination copy does not replace the archival one.
- The DIP is shaped for its consumer. Plex needs readable names, so the distributed stage uses a named layout. R2 needs nothing readable, so the produced stage keeps digest keys.

## Cautions

- R2 serving a bucket on a custom domain makes it public [r2-public-buckets]. The dissemination path for readers is the factory's door, which signs short R2 reads [r2-presigned], and not a public bucket.
- Fixity costs reads. Checking a large film often on a provider that bills reads is a choice of frequency, which NDSA's levels let a person set.
