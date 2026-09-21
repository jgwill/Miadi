// The stylesheet is authored once, in @miadi/attention-core. This package
// ships a copy at build time so `@miadi/attention-ui/styles.css` keeps working
// for every host that already imports it.
import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const source = require.resolve("@miadi/attention-core/styles.css");
await mkdir(new URL("../dist/", import.meta.url), { recursive: true });
await copyFile(source, new URL("../dist/attention-panel.css", import.meta.url));
