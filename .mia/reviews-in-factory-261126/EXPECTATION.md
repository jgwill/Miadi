# What I expect the UI critic to say, written before it reads anything

jgwill/Miadi#961 · /reviews and /reviews/<id> · session c5ff8757-ab0e-4023-a04b-d124556bfc41

I expect it to raise:

1. A list row says "Open the review" twice, once on the title block and once on the arrow. Two controls for one act.
2. The review page is long on a phone, with eight cards and a row of jump links.
3. The transcript glyphs for "absent" and "unknown" are close in weight and read alike.
4. `Send` stands for the "Ask" section and for an open record, so one icon has two meanings.
5. `History` stands for "Versions" and for "Read it again".
6. Filters drawn as native `select` boxes do not match the signature's pills.

The fake-boundary check named here: the tests use a fake review service. The walk reads the real one, so a field
the fake invents (speakers, kind, transcript provenance, `diver_ready`) would show as empty on the preview.
